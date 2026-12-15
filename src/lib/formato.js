const fmtPesos = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
const fmtNumero = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 })

export const pesos = (n) => fmtPesos.format(Number(n) || 0)
export const numero = (n) => fmtNumero.format(Number(n) || 0)

// 'YYYY-MM-DD' -> 'dd/mm/aaaa' (sin pasar por Date para evitar corrimientos de zona horaria)
export function fecha(iso) {
  if (!iso) return '—'
  const [a, m, d] = String(iso).slice(0, 10).split('-')
  return `${d}/${m}/${a}`
}

export function hoyISO() {
  const d = new Date()
  const p = (x) => String(x).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export function sumarDiasISO(iso, dias) {
  const [a, m, d] = iso.split('-').map(Number)
  const f = new Date(a, m - 1, d + dias)
  const p = (x) => String(x).padStart(2, '0')
  return `${f.getFullYear()}-${p(f.getMonth() + 1)}-${p(f.getDate())}`
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto',
  'septiembre', 'octubre', 'noviembre', 'diciembre']

// 'YYYY-MM' -> 'Diciembre 2026'
export function nombreMes(ym) {
  if (!ym || ym === 'todos') return 'Todos los meses'
  const [a, m] = ym.split('-').map(Number)
  const n = MESES[m - 1]
  return `${n.charAt(0).toUpperCase()}${n.slice(1)} ${a}`
}

export function mesActual() {
  return hoyISO().slice(0, 7)
}

// Rango [desde, hasta) para filtrar por mes. null = sin filtro
export function rangoMes(ym) {
  if (!ym || ym === 'todos') return { desde: null, hasta: null }
  const [a, m] = ym.split('-').map(Number)
  const p = (x) => String(x).padStart(2, '0')
  const sigA = m === 12 ? a + 1 : a
  const sigM = m === 12 ? 1 : m + 1
  return { desde: `${a}-${p(m)}-01`, hasta: `${sigA}-${p(sigM)}-01` }
}

// Últimos N meses (del más reciente al más viejo)
export function ultimosMeses(n = 24) {
  const d = new Date()
  const lista = []
  for (let i = 0; i < n; i++) {
    const f = new Date(d.getFullYear(), d.getMonth() - i, 1)
    lista.push(`${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}`)
  }
  return lista
}

export function diasHasta(iso) {
  if (!iso) return null
  const [a, m, d] = iso.split('-').map(Number)
  const objetivo = new Date(a, m - 1, d)
  const h = new Date()
  const hoy = new Date(h.getFullYear(), h.getMonth(), h.getDate())
  return Math.round((objetivo - hoy) / 86400000)
}

export const MEDIOS_PAGO = ['Efectivo', 'Transferencia', 'Mercado Pago', 'Tarjeta de débito',
  'Tarjeta de crédito', 'Cheque', 'Otro']

export const CATEGORIAS_INGRESO = ['Ventas', 'Cobro de cuenta', 'Aporte', 'Otros ingresos']
export const CATEGORIAS_EGRESO = ['Compras de mercadería', 'Pago de cuenta', 'Sueldos', 'Alquiler',
  'Servicios', 'Impuestos', 'Fletes', 'Retiros', 'Otros gastos']

export const UNIDADES = ['kg', 'unidad', 'maple', 'cajón']
export const PRODUCTOS_SUGERIDOS = ['Pollo', 'Huevo', 'Pollo trozado', 'Pechuga', 'Muslo', 'Alitas']
