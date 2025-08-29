const API = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'

function getToken(){
  return localStorage.getItem('token') || ''
}

async function login(email, password){
  const body = new URLSearchParams({ username: email, password })
  const res = await fetch(`${API}/api/auth/login`, { method:'POST', body })
  if(!res.ok) throw new Error('Credenciales inválidas')
  const data = await res.json()
  localStorage.setItem('token', data.access_token)
  localStorage.setItem('me', JSON.stringify(data.user))
  return data.user
}

async function register(payload){
  const res = await fetch(`${API}/api/auth/register`, {
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body: JSON.stringify(payload)
  })
  if(!res.ok) throw new Error('No se pudo registrar')
  return await res.json()
}

async function me(){
  const res = await fetch(`${API}/api/users/me`, { headers:{ Authorization: `Bearer ${getToken()}` } })
  if(!res.ok) throw new Error('Sin sesión')
  return await res.json()
}

async function myAppointments(){
  const res = await fetch(`${API}/api/appointments/my`, { headers:{ Authorization: `Bearer ${getToken()}` } })
  if(!res.ok) throw new Error('Error')
  return await res.json()
}

async function createAppointment(payload){
  const res = await fetch(`${API}/api/appointments`, {
    method:'POST',
    headers:{ 'Authorization': `Bearer ${getToken()}`, 'Content-Type':'application/json' },
    body: JSON.stringify(payload)
  })
  if(!res.ok) throw new Error('No se pudo reservar')
  return await res.json()
}

async function adminAppointments(){
  const res = await fetch(`${API}/api/admin/appointments`, { headers:{ Authorization: `Bearer ${getToken()}` } })
  if(!res.ok) throw new Error('No autorizado')
  return await res.json()
}

async function adminUpdateStatus(id, status){
  const res = await fetch(`${API}/api/admin/appointments/${id}/status`, {
    method:'PATCH',
    headers:{ 'Authorization': `Bearer ${getToken()}`, 'Content-Type':'application/json' },
    body: JSON.stringify({ status })
  })
  if(!res.ok) throw new Error('No se pudo actualizar')
  return await res.json()
}

function logout(){
  localStorage.removeItem('token')
  localStorage.removeItem('me')
}

export default { login, register, me, myAppointments, createAppointment, adminAppointments, adminUpdateStatus, logout }
