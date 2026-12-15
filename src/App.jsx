import { HashRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { ConfigProvider } from './context/ConfigContext'
import { UiProvider } from './context/UiContext'
import { supabaseConfigurado } from './lib/supabase'
import { Cargando } from './components/Comunes'
import Layout from './components/Layout'
import Login from './pages/Login'
import Panel from './pages/Panel'
import Caja from './pages/Caja'
import Cuentas from './pages/Cuentas'
import MeDeben from './pages/MeDeben'
import Stock from './pages/Stock'
import Configuracion from './pages/Configuracion'

export default function App() {
  if (!supabaseConfigurado) return <FaltaConfiguracion />
  return (
    <AuthProvider>
      <ConfigProvider>
        <UiProvider>
          {/* HashRouter: funciona en GitHub Pages sin configuración extra */}
          <HashRouter>
            <Rutas />
          </HashRouter>
        </UiProvider>
      </ConfigProvider>
    </AuthProvider>
  )
}

function Rutas() {
  const { sesion, perfil, cargando, esAdmin, salir } = useAuth()

  if (cargando) return <div className="pantalla-centro"><Cargando /></div>
  if (!sesion) return <Login />
  if (!perfil) return <div className="pantalla-centro"><Cargando texto="Cargando tu perfil…" /></div>
  if (!perfil.activo) {
    return (
      <div className="pantalla-centro">
        <div className="tarjeta" style={{ maxWidth: 420, textAlign: 'center' }}>
          <h2>Usuario desactivado</h2>
          <p>Tu usuario fue desactivado. Pedile al Administrador que lo vuelva a habilitar.</p>
          <button className="btn" onClick={salir}>Cerrar sesión</button>
        </div>
      </div>
    )
  }

  const inicio = esAdmin ? '/panel' : '/caja'
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/panel" element={esAdmin ? <Panel /> : <Navigate to="/caja" replace />} />
        <Route path="/caja" element={<Caja />} />
        <Route path="/cuentas" element={<Cuentas />} />
        <Route path="/me-deben" element={<MeDeben />} />
        <Route path="/stock" element={<Stock />} />
        <Route path="/configuracion" element={esAdmin ? <Configuracion /> : <Navigate to="/caja" replace />} />
        <Route path="*" element={<Navigate to={inicio} replace />} />
      </Route>
    </Routes>
  )
}

function FaltaConfiguracion() {
  return (
    <div className="pantalla-centro">
      <div className="tarjeta" style={{ maxWidth: 520 }}>
        <h2>Falta conectar Supabase</h2>
        <p>
          Creá el archivo <code>.env</code> (copiando <code>.env.example</code>) con
          <code> VITE_SUPABASE_URL</code> y <code>VITE_SUPABASE_ANON_KEY</code>. Si la app está publicada en
          GitHub Pages, cargá esos dos valores como <em>secrets</em> del repositorio y volvé a publicar.
        </p>
      </div>
    </div>
  )
}
