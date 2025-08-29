import os
from datetime import datetime, timedelta
from typing import Optional, List

import pytz
from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import create_engine, Column, Integer, String, Boolean, DateTime, ForeignKey
from sqlalchemy.orm import sessionmaker, declarative_base, relationship, Session
from passlib.hash import bcrypt
import jwt

from apscheduler.schedulers.background import BackgroundScheduler
from twilio.rest import Client as TwilioClient

# --------- Config ---------
BA_TZ = pytz.timezone("America/Argentina/Buenos_Aires")
SECRET_KEY = os.environ.get("SECRET_KEY", "change-me")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MIN = int(os.environ.get("ACCESS_TOKEN_EXPIRE_MIN", "43200"))  # 30 days
DATABASE_URL = os.environ.get("DATABASE_URL", "sqlite:///./data.db")

ENABLE_REMINDERS = os.environ.get("ENABLE_REMINDERS", "1") == "1"
REMINDER_HOURS_BEFORE = [int(x.strip()) for x in os.environ.get("REMINDER_HOURS_BEFORE", "24,2").split(",") if x.strip().isdigit()]

TWILIO_SID = os.environ.get("TWILIO_ACCOUNT_SID")
TWILIO_TOKEN = os.environ.get("TWILIO_AUTH_TOKEN")
TWILIO_WHATSAPP_FROM = os.environ.get("TWILIO_WHATSAPP_FROM", "whatsapp:+14155238886")

origins = [o.strip() for o in os.environ.get("CORS_ORIGINS", "http://localhost:5173").split(",")]

# DB engine
engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

# --------- Models ---------
class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    email = Column(String(120), unique=True, index=True, nullable=False)
    phone = Column(String(40), default="")
    password_hash = Column(String(255), nullable=False)
    is_admin = Column(Boolean, default=False)

    appointments = relationship("Appointment", back_populates="user")

class Appointment(Base):
    __tablename__ = "appointments"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    start_utc = Column(DateTime, nullable=False)
    duration_min = Column(Integer, default=60)
    notes = Column(String, default="")
    status = Column(String(20), default="scheduled")

    user = relationship("User", back_populates="appointments")

Base.metadata.create_all(bind=engine)

# --------- Schemas ---------
class UserOut(BaseModel):
    id: int
    name: str
    email: EmailStr
    phone: str = ""
    is_admin: bool
    class Config:
        from_attributes = True

class RegisterIn(BaseModel):
    name: str = Field(..., min_length=2)
    email: EmailStr
    phone: str = ""
    password: str = Field(..., min_length=6)

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut

class AppointmentOut(BaseModel):
    id: int
    start_ba: str
    duration_min: int
    status: str
    notes: str
    class Config:
        from_attributes = True

class AppointmentCreate(BaseModel):
    date: str  # YYYY-MM-DD
    time: str  # HH:MM
    duration_min: int = 60
    notes: str = ""

class StatusUpdate(BaseModel):
    status: str

# --------- Auth helpers ---------
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    to_encode = data.copy()
    expire = datetime.utcnow() + (expires_delta or timedelta(minutes=ACCESS_TOKEN_EXPIRE_MIN))
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def get_user_by_email(db: Session, email: str) -> Optional[User]:
    return db.query(User).filter(User.email == email).first()

def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)) -> User:
    credentials_exception = HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Could not validate credentials")
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        uid: int = int(payload.get("sub"))
        if uid is None:
            raise credentials_exception
    except Exception:
        raise credentials_exception
    user = db.query(User).get(uid)
    if user is None:
        raise credentials_exception
    return user

def admin_required(user: User = Depends(get_current_user)) -> User:
    if not user.is_admin:
        raise HTTPException(status_code=403, detail="Admin only")
    return user

def ba_to_utc(dt_local: datetime) -> datetime:
    aware = BA_TZ.localize(dt_local)
    return aware.astimezone(pytz.utc).replace(tzinfo=None)

def utc_to_ba(dt_utc: datetime) -> datetime:
    return pytz.utc.localize(dt_utc).astimezone(BA_TZ)

def slot_is_free(db: Session, start_utc: datetime, end_utc: datetime, exclude_id: Optional[int] = None) -> bool:
    items = db.query(Appointment).filter(Appointment.status != "canceled").all()
    for a in items:
        if exclude_id and a.id == exclude_id:
            continue
        a_end = a.start_utc + timedelta(minutes=a.duration_min)
        if (a.start_utc < end_utc) and (a_end > start_utc):
            return False
    return True

def send_whatsapp(to_phone: str, body: str):
    if not (TWILIO_SID and TWILIO_TOKEN and to_phone):
        print(f"[whatsapp disabled] To: {to_phone} | {body}")
        return
    try:
        client = TwilioClient(TWILIO_SID, TWILIO_TOKEN)
        client.messages.create(from_=TWILIO_WHATSAPP_FROM, to=f"whatsapp:{to_phone}", body=body)
        print(f"WhatsApp sent to {to_phone}")
    except Exception as e:
        print("WhatsApp error", e)

# --------- App ---------
app = FastAPI(title="Psico Agenda API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --------- Scheduler (startup) ---------
scheduler = None
@app.on_event("startup")
def on_startup():
    global scheduler
    if ENABLE_REMINDERS and scheduler is None:
        scheduler = BackgroundScheduler(timezone=str(BA_TZ))
        def send_reminders():
            db = SessionLocal()
            try:
                now_utc = datetime.utcnow()
                appts = db.query(Appointment).filter(Appointment.status=="scheduled").all()
                for a in appts:
                    for offset in REMINDER_HOURS_BEFORE:
                        target = a.start_utc - timedelta(hours=offset)
                        # dentro de +/-5 min del target
                        if abs((target - now_utc).total_seconds()) <= 300:
                            u = db.query(User).get(a.user_id)
                            if u and u.phone:
                                start_local = utc_to_ba(a.start_utc).strftime("%d/%m/%Y %H:%M")
                                body = f"Hola {u.name}, te recordamos tu turno el {start_local} con Karla Burgos – Psicóloga."
                                send_whatsapp(u.phone, body)
            finally:
                db.close()
        scheduler.add_job(send_reminders, "interval", minutes=5, id="reminders")
        scheduler.start()

# --------- Routes ---------
@app.get("/api/health")
def health():
    return {"ok": True}

# Auth
@app.post("/api/auth/register", response_model=UserOut)
def register(item: RegisterIn, db: Session = Depends(get_db)):
    if get_user_by_email(db, item.email):
        raise HTTPException(400, "Email ya registrado")
    user = User(
        name=item.name,
        email=item.email.lower(),
        phone=item.phone or "",
        password_hash=bcrypt.hash(item.password),
        is_admin=False
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user

@app.post("/api/auth/login", response_model=Token)
def login(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = get_user_by_email(db, form_data.username.lower())
    if not user or not bcrypt.verify(form_data.password, user.password_hash):
        raise HTTPException(status_code=400, detail="Credenciales inválidas")
    token = create_access_token({"sub": str(user.id)})
    return {"access_token": token, "user": user}

@app.get("/api/users/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user

# Appointments
@app.get("/api/appointments/my", response_model=list[AppointmentOut])
def my_appointments(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    items = db.query(Appointment).filter(Appointment.user_id == user.id).order_by(Appointment.start_utc.desc()).all()
    out = []
    for a in items:
        out.append(AppointmentOut(
            id=a.id,
            start_ba=utc_to_ba(a.start_utc).strftime("%d/%m/%Y %H:%M"),
            duration_min=a.duration_min,
            status=a.status,
            notes=a.notes or ""
        ))
    return out

@app.post("/api/appointments", response_model=AppointmentOut)
def create_appointment(data: AppointmentCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    # parse date/time in BA
    from datetime import datetime as dt
    try:
        dt_local = dt.strptime(f"{data.date} {data.time}", "%Y-%m-%d %H:%M")
    except Exception:
        raise HTTPException(400, "Fecha u hora inválidas")
    start_utc = ba_to_utc(dt_local)
    end_utc = start_utc + timedelta(minutes=data.duration_min)

    if dt_local.hour < 9 or dt_local.hour > 19:
        raise HTTPException(400, "Seleccioná un horario entre 09:00 y 19:00 (Buenos Aires)")
    if not slot_is_free(db, start_utc, end_utc):
        raise HTTPException(409, "Ese horario ya está ocupado")

    a = Appointment(
        user_id=user.id,
        start_utc=start_utc,
        duration_min=data.duration_min,
        notes=data.notes or "",
        status="scheduled"
    )
    db.add(a); db.commit(); db.refresh(a)
    return AppointmentOut(
        id=a.id,
        start_ba=utc_to_ba(a.start_utc).strftime("%d/%m/%Y %H:%M"),
        duration_min=a.duration_min,
        status=a.status,
        notes=a.notes or ""
    )

# Admin
@app.get("/api/admin/appointments")
def admin_list(_admin: User = Depends(admin_required), db: Session = Depends(get_db)):
    items = db.query(Appointment).order_by(Appointment.start_utc.asc()).all()
    out = []
    for a in items:
        u = db.query(User).get(a.user_id)
        out.append({
            "id": a.id,
            "user": u.name if u else "",
            "email": u.email if u else "",
            "phone": u.phone if u else "",
            "start_ba": utc_to_ba(a.start_utc).strftime("%d/%m/%Y %H:%M"),
            "duration_min": a.duration_min,
            "status": a.status,
            "notes": a.notes or ""
        })
    return out

@app.patch("/api/admin/appointments/{aid}/status")
def admin_update_status(aid: int, data: StatusUpdate, _admin: User = Depends(admin_required), db: Session = Depends(get_db)):
    a = db.query(Appointment).get(aid)
    if not a:
        raise HTTPException(404, "Turno no encontrado")
    if data.status not in ["scheduled", "completed", "canceled"]:
        raise HTTPException(400, "Estado inválido")
    a.status = data.status
    db.commit()
    return {"ok": True}

# CLI-ish util to init DB & admin
@app.on_event("startup")
def ensure_admin():
    db = SessionLocal()
    try:
        if not get_user_by_email(db, "karla@clinic.example"):
            user = User(
                name="Karla Graciela Burgos Pereira",
                email="karla@clinic.example",
                phone="+34 613121822",
                password_hash=bcrypt.hash("admin1234"),
                is_admin=True
            )
            db.add(user); db.commit()
    finally:
        db.close()
