import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useConfig } from '../context/ConfigContext'

const MENU = [
  { a: '/panel', texto: 'Panel', icono: '📊', soloAdmin: true },
  { a: '/caja', texto: 'Caja', icono: '💵' },
  { a: '/cuentas', texto: 'Cuentas', icono: '📒' },
  { a: '/me-deben', texto: 'Me deben', icono: '🗓️' },
  { a: '/stock', texto: 'Stock', icono: '📦' },
  { a: '/configuracion', texto: 'Configuración', icono: '⚙️', soloAdmin: true },
]

export default function Layout() {
  const { perfil, esAdmin, salir } = useAuth()
  const { config } = useConfig()
  const [abierto, setAbierto] = useState(false)
  const items = MENU.filter((m) => !m.soloAdmin || esAdmin)

  return (
    <div className="app">
      <div className="app-fondo" aria-hidden="true" />
      <header className="barra-movil">
        <button className="btn-icono claro" onClick={() => setAbierto(true)} aria-label="Abrir menú">☰</button>
        <Marca config={config} />
        <span style={{ width: 40 }} />
      </header>

      {abierto && <div className="menu-sombra" onClick={() => setAbierto(false)} />}
      <aside className={`menu ${abierto ? 'abierto' : ''}`}>
        <div className="menu-marca"><Marca config={config} /></div>
        <nav>
          {items.map((m) => (
            <NavLink key={m.a} to={m.a} onClick={() => setAbierto(false)}
              className={({ isActive }) => `menu-item ${isActive ? 'activo' : ''}`}>
              <span className="menu-icono">{m.icono}</span>{m.texto}
            </NavLink>
          ))}
        </nav>
        <div className="menu-pie">
          <div className="menu-usuario">
            <strong>{perfil?.nombre || perfil?.email}</strong>
            <span>{esAdmin ? 'Administrador' : 'Empleado'}</span>
          </div>
          <button className="btn btn-menu" onClick={salir}>Cerrar sesión</button>
        </div>
      </aside>

      <main className="contenido">
        <Outlet />
      </main>
    </div>
  )
}

function Marca({ config }) {
  return (
    <div className="marca">
      {config.logo_url ? <img src={config.logo_url} alt="" /> : <span className="marca-inicial">{(config.nombre || 'S').charAt(0)}</span>}
      <span>{config.nombre}</span>
    </div>
  )
}
