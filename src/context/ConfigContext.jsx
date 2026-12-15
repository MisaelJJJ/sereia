import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import { aplicarTema, completarConfig, DISENO_ORIGINAL } from '../lib/tema'
import { useAuth } from './AuthContext'

const ConfigContext = createContext(null)

export function ConfigProvider({ children }) {
  const { usuario } = useAuth()
  const [config, setConfig] = useState(completarConfig(DISENO_ORIGINAL))
  const [carrusel, setCarrusel] = useState([])

  const cargarConfig = useCallback(async () => {
    const { data } = await supabase.from('configuracion').select('data').eq('id', 1).maybeSingle()
    const cfg = completarConfig(data?.data)
    setConfig(cfg)
    aplicarTema(cfg)
  }, [])

  const cargarCarrusel = useCallback(async () => {
    if (!usuario) {
      setCarrusel([])
      return
    }
    const { data } = await supabase.from('carrusel').select('*').order('orden', { ascending: true })
    setCarrusel(data || [])
  }, [usuario])

  useEffect(() => {
    aplicarTema(config)
    cargarConfig()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cargarConfig])

  useEffect(() => {
    cargarCarrusel()
  }, [cargarCarrusel])

  // Tiempo real: si el admin guarda cambios, se aplican en todos los dispositivos
  useEffect(() => {
    const canal = supabase
      .channel('cambios-diseno')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'configuracion' }, () => cargarConfig())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'carrusel' }, () => cargarCarrusel())
      .subscribe()
    // Respaldo: al volver a la pestaña se recarga
    const alVolver = () => {
      if (document.visibilityState === 'visible') {
        cargarConfig()
        cargarCarrusel()
      }
    }
    document.addEventListener('visibilitychange', alVolver)
    return () => {
      supabase.removeChannel(canal)
      document.removeEventListener('visibilitychange', alVolver)
    }
  }, [cargarConfig, cargarCarrusel])

  return (
    <ConfigContext.Provider value={{ config, carrusel, cargarConfig, cargarCarrusel }}>
      {children}
    </ConfigContext.Provider>
  )
}

export const useConfig = () => useContext(ConfigContext)
