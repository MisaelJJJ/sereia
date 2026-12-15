import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabaseConfigurado = Boolean(url && key)

export const supabase = createClient(url || 'https://sin-configurar.supabase.co', key || 'sin-clave', {
  auth: { persistSession: true, autoRefreshToken: true },
})

// Trae todas las filas de una consulta, en bloques de 1000 (límite de Supabase)
export async function traerTodo(construirConsulta) {
  const tam = 1000
  let desde = 0
  let todo = []
  for (;;) {
    const { data, error } = await construirConsulta().range(desde, desde + tam - 1)
    if (error) throw error
    todo = todo.concat(data || [])
    if (!data || data.length < tam) break
    desde += tam
  }
  return todo
}

// Traduce errores frecuentes a mensajes entendibles
export function mensajeError(error) {
  const m = error?.message || String(error || 'Error desconocido')
  if (m.includes('Invalid login credentials')) return 'Email o contraseña incorrectos.'
  if (m.includes('row-level security')) return 'No tenés permiso para hacer esta acción.'
  if (m.includes('violates foreign key') && m.includes('pagos_cuenta'))
    return 'No se puede borrar: la cuenta tiene cobros o pagos registrados.'
  if (m.includes('Failed to fetch')) return 'Sin conexión con el servidor. Revisá tu internet.'
  return m
}
