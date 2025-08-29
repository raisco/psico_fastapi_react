import React, { useEffect, useState } from 'react'
import { Routes, Route, Link, useNavigate } from 'react-router-dom'
import api from './api'

function Nav({ user, setUser }){
  const nav = useNavigate()
  function doLogout(){
    api.logout()
    setUser(null)
    nav('/login')
  }
  return (
    <div className="nav">
      <div className="container">
        <div className="brand"><Link to="/" style={{color:'#fff', textDecoration:'none'}}>Karla Burgos – Psicóloga</Link></div>
        <div>
          {user ? (<>
            <Link to="/dashboard">Mi Panel</Link>
            <Link to="/book">Reservar turno</Link>
            <button className="btn outline" onClick={doLogout} style={{marginLeft:12}}>Salir</button>
          </>) : (<>
            <Link to="/login">Ingresar</Link>
            <Link to="/register">Crear cuenta</Link>
          </>)}
        </div>
      </div>
    </div>
  )
}

function Home(){
  return (
    <div className="container">
      <section className="card">
        <h1>Psicoterapia breve y efectiva</h1>
        <p>Atención a adolescentes y adultos. Enfoque estratégico e Hipnosis Ericksoniana.</p>
        <p>Recordatorios por WhatsApp 24 h y 2 h antes del turno.</p>
        <Link to="/register" className="btn">Creá tu usuario</Link>
        <Link to="/login" className="btn outline" style={{marginLeft:8}}>Iniciá sesión</Link>
      </section>
      <section className="grid">
        <div className="card"><h3>Experiencia</h3><p>Más de 10 años en consulta particular y programas comunitarios.</p></div>
        <div className="card"><h3>Formación</h3><ul><li>Máster en Psicoterapia Breve (Arezzo)</li><li>Problem Solving y Coaching Estratégico</li><li>Hipnosis Ericksoniana</li><li>Psicóloga – UNIACC</li></ul></div>
        <div className="card"><h3>Reserva online</h3><p>Elegí día y hora (09:00–19:00 BA).</p></div>
      </section>
    </div>
  )
}

function Login({ setUser }){
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [err, setErr] = useState('')
  const nav = useNavigate()

  async function submit(e){
    e.preventDefault()
    setErr('')
    try{
      const u = await api.login(email, password)
      setUser(u)
      nav('/dashboard')
    }catch(e){ setErr(e.message) }
  }

  return (<div className="container">
    <div className="card">
      <h2>Ingresar</h2>
      {err && <div className="flash">{err}</div>}
      <form onSubmit={submit} className="form">
        <label>Email<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required /></label>
        <label>Contraseña<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required /></label>
        <button className="btn" type="submit">Entrar</button>
      </form>
      <p>Admin demo: karla@clinic.example / admin1234</p>
    </div>
  </div>)
}

function Register(){
  const [form, setForm] = useState({ name:'', email:'', phone:'', password:'' })
  const [ok, setOk] = useState(false)
  const [err, setErr] = useState('')

  async function submit(e){
    e.preventDefault()
    setErr('')
    try{
      await api.register(form)
      setOk(true)
    }catch(e){ setErr(e.message) }
  }

  return (<div className="container">
    <div className="card">
      <h2>Crear cuenta</h2>
      {ok ? <div className="flash">Cuenta creada. Ya podés <a href="/login">iniciar sesión</a>.</div> : (
      <form onSubmit={submit} className="form">
        <label>Nombre y Apellido<input value={form.name} onChange={e=>setForm({...form, name:e.target.value})} required/></label>
        <label>Email<input type="email" value={form.email} onChange={e=>setForm({...form, email:e.target.value})} required/></label>
        <label>Teléfono<input value={form.phone} onChange={e=>setForm({...form, phone:e.target.value})} /></label>
        <label>Contraseña<input type="password" value={form.password} onChange={e=>setForm({...form, password:e.target.value})} required minLength={6}/></label>
        <button className="btn" type="submit">Registrarme</button>
      </form>)}
    </div>
  </div>)
}

function Dashboard(){
  const [rows, setRows] = useState([])
  useEffect(()=>{ api.myAppointments().then(setRows).catch(()=>{}) }, [])
  const me = JSON.parse(localStorage.getItem('me')||'{}')
  return (<div className="container">
    <div className="card">
      <h2>Hola, {me.name?.split(' ')[0]}</h2>
      <p>Desde acá podés ver tu historial y reservar nuevos turnos.</p>
      <Link className="btn" to="/book">Reservar nuevo turno</Link>
    </div>
    <div className="card">
      <h3>Mis turnos</h3>
      <table className="table">
        <thead><tr><th>Fecha y hora (BA)</th><th>Duración</th><th>Estado</th><th>Notas</th></tr></thead>
        <tbody>
          {rows.length ? rows.map(r => (
            <tr key={r.id}><td>{r.start_ba}</td><td>{r.duration_min} min</td><td>{r.status}</td><td>{r.notes}</td></tr>
          )) : <tr><td colSpan="4">Sin turnos aún.</td></tr>}
        </tbody>
      </table>
    </div>
  </div>)
}

function Book(){
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [duration, setDuration] = useState(60)
  const [notes, setNotes] = useState('')
  const [msg, setMsg] = useState('')
  async function submit(e){
    e.preventDefault()
    setMsg('')
    try{
      await api.createAppointment({ date, time, duration_min: Number(duration), notes })
      setMsg('Turno reservado.')
      setDate(''); setTime(''); setDuration(60); setNotes('')
    }catch(e){ setMsg(e.message) }
  }
  return (<div className="container">
    <div className="card">
      <h2>Reservar turno</h2>
      {msg && <div className="flash">{msg}</div>}
      <form onSubmit={submit} className="form">
        <label>Fecha<input type="date" value={date} onChange={e=>setDate(e.target.value)} required/></label>
        <label>Hora (BA)<input type="time" value={time} onChange={e=>setTime(e.target.value)} required/></label>
        <label>Duración
          <select value={duration} onChange={e=>setDuration(e.target.value)}>
            <option value="60">60 minutos</option>
            <option value="90">90 minutos</option>
          </select>
        </label>
        <label>Notas<textarea value={notes} onChange={e=>setNotes(e.target.value)} rows="3"/></label>
        <button className="btn" type="submit">Confirmar reserva</button>
      </form>
    </div>
  </div>)
}

function Admin(){
  const [rows, setRows] = useState([])
  const [err, setErr] = useState('')
  useEffect(()=>{ api.adminAppointments().then(setRows).catch(e=>setErr(e.message)) }, [])
  async function changeStatus(id, status){
    try{
      await api.adminUpdateStatus(id, status)
      setRows(rows.map(r=> r.id===id ? {...r, status} : r))
    }catch(e){ alert(e.message) }
  }
  return (<div className="container">
    <div className="card"><h2>Agenda (Profesional)</h2></div>
    {err && <div className="flash">{err}</div>}
    <div className="card">
      <table className="table">
        <thead><tr><th>Paciente</th><th>Contacto</th><th>Inicio (BA)</th><th>Duración</th><th>Estado</th><th>Notas</th><th>Acciones</th></tr></thead>
        <tbody>
          {rows.length ? rows.map(r => (
            <tr key={r.id}>
              <td>{r.user}</td><td>{r.email} / {r.phone}</td><td>{r.start_ba}</td><td>{r.duration_min} min</td><td>{r.status}</td><td>{r.notes}</td>
              <td>
                <select defaultValue={r.status} onChange={e=>changeStatus(r.id, e.target.value)}>
                  <option value="scheduled">Programado</option>
                  <option value="completed">Completado</option>
                  <option value="canceled">Cancelado</option>
                </select>
              </td>
            </tr>
          )) : <tr><td colSpan="7">Sin turnos.</td></tr>}
        </tbody>
      </table>
    </div>
  </div>)
}

export default function App(){
  const [user, setUser] = useState(null)
  useEffect(()=>{ try{ const u = JSON.parse(localStorage.getItem('me')); setUser(u) }catch{} }, [])

  return (<>
    <Nav user={user} setUser={setUser} />
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login setUser={setUser} />} />
      <Route path="/register" element={<Register />} />
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/book" element={<Book />} />
      <Route path="/admin" element={<Admin />} />
    </Routes>
    <div className="footer"><div className="container">© 2025 Karla Burgos | Psicoterapia Breve • Hipnosis Ericksoniana</div></div>
  </>)
}
