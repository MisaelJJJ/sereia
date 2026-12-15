import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { supabase } from '../lib/supabase'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [sesion, setSesion] = useState(null)
  const [perfil, setPerfil] = useState(null)
  const [cargando, setCargando] = useState(true)

  const cargarPerfil = useCallback(async (user) => {
    if (!user) {
      setPerfil(null)
      return
    }
    const { data } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle()
    setPerfil(data || null)
  }, [])

  useEffect(() => {
    let activo = true
    supabase.auth.getSession().then(async ({ data }) => {
      if (!activo) return
      setSesion(data.session)
      await cargarPerfil(data.session?.user)
      setCargando(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_evento, s) => {
      setSesion(s)
      // Se difiere para no bloquear el callback de Supabase
      setTimeout(() => cargarPerfil(s?.user), 0)
    })
    return () => {
      activo = false
      sub.subscription.unsubscribe()
    }
  }, [cargarPerfil])

  const ingresar = (email, password) => supabase.auth.signInWithPassword({ email, password })
  const salir = () => supabase.auth.signOut()

  const valor = {
    sesion,
    usuario: sesion?.user || null,
    perfil,
    cargando,
    esAdmin: perfil?.rol === 'admin' && perfil?.activo,
    activo: Boolean(perfil?.activo),
    ingresar,
    salir,
    recargarPerfil: () => cargarPerfil(sesion?.user),
  }
  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
