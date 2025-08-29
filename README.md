# Psico Agenda — FastAPI + React (WhatsApp reminders, sin pagos)

## Estructura
```
psico_fastapi_react/
  backend/  # FastAPI + SQLite + JWT + APScheduler + Twilio
  frontend/ # React + Vite
```

## Cómo correr en local

### 1) Backend
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux:
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
El admin demo se crea solo:
- Email: `karla@clinic.example`
- Password: `admin1234`

### 2) Frontend
En otra terminal:
```bash
cd frontend
npm install
npm run dev
```
Abrí: http://localhost:5173

> Si necesitás cambiar la URL del API, define `VITE_API_URL` en un `.env` del frontend.

### WhatsApp (Twilio)
Seteá estas variables en el **backend** (o en `.env`):
- `TWILIO_ACCOUNT_SID`
- `TWILIO_AUTH_TOKEN`
- `TWILIO_WHATSAPP_FROM` (por ej. `whatsapp:+14155238886`)

Los recordatorios se envían 24 h y 2 h antes (configurable con `REMINDER_HOURS_BEFORE`).

## Deploy (visión general)
- **Backend**: Render/Fly (Uvicorn/Gunicorn). Agregar variables de entorno y, si querés, Postgres (cambiando `DATABASE_URL`).
- **Frontend**: Netlify/Vercel/Render static (build con `npm run build`).

