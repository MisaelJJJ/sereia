import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { useConfig } from '../context/ConfigContext'
import { mensajeError } from '../lib/supabase'
import './Login.css'

export default function Login() {
  const { ingresar } = useAuth()
  const { config } = useConfig()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [verClave, setVerClave] = useState(false)

  const enviar = async (e) => {
    e.preventDefault()
    setError('')
    setEnviando(true)
    const { error } = await ingresar(email.trim(), password)
    if (error) setError(mensajeError(error))
    setEnviando(false)
  }

  const fondo = config.login.imagen_url
    ? { backgroundImage: `url("${config.login.imagen_url}")` }
    : undefined

  return (
    <div className="login" style={fondo}>
      <div className="login-velo" />
      <form className="login-caja" onSubmit={enviar}>
        <div className="login-marca">
          {config.logo_url
            ? <img src={config.logo_url} alt={config.nombre} />
            : <span className="marca-inicial grande">{(config.nombre || 'S').charAt(0)}</span>}
          <h1>{config.nombre}</h1>
        </div>
        {config.login.mensaje && <p className="login-mensaje">{config.login.mensaje}</p>}

        <label className="campo">
          <span>Email</span>
          <input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label className="campo">
          <span>Contraseña</span>
          <div className="campo-clave">
            <input type={verClave ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            <button type="button" className="ver-clave" onClick={() => setVerClave((v) => !v)}
              aria-label={verClave ? 'Ocultar contraseña' : 'Mostrar contraseña'} aria-pressed={verClave}>
              {verClave ? '🙈 Ocultar' : '👁️ Mostrar'}
            </button>
          </div>
        </label>
        {error && <div className="error">{error}</div>}
        <button className="btn btn-bloque" disabled={enviando}>{enviando ? 'Ingresando…' : 'Ingresar'}</button>
        <p className="login-nota">¿No tenés usuario? Pedíselo al Administrador.</p>
      </form>
    </div>
  )
}
