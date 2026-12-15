// ---------- Diseño original ----------
export const DISENO_ORIGINAL = {
  nombre: 'SEREIA',
  logo_url: '',
  favicon_url: '',
  colores: {
    principal: '#0e7490',
    secundario: '#f59e0b',
    botones: '#0e7490',
    texto: '#1f2937',
    menu: '#0f2f3a',
    tarjetas: '#ffffff',
  },
  fuente: 'Inter',
  tamano: 'mediano',
  fondo: {
    tipo: 'solido', // solido | degradado | imagen
    color: '#eef3f6',
    color2: '#cfe8ef',
    angulo: 135,
    imagen_url: '',
    opacidad: 100,
  },
  carrusel: { activo: true, segundos: 5 },
  login: { imagen_url: '', mensaje: 'Bienvenido. Ingresá con tu usuario para continuar.' },
}

export const FUENTES = ['Inter', 'Poppins', 'Montserrat', 'Roboto', 'Lato', 'Open Sans', 'Nunito',
  'Raleway', 'Quicksand', 'Playfair Display', 'Merriweather', 'Source Sans 3']

export const TAMANOS = { chico: 14, mediano: 16, grande: 18 }

// Une la configuración guardada con los valores por defecto
export function completarConfig(data) {
  const d = data || {}
  return {
    ...DISENO_ORIGINAL,
    ...d,
    colores: { ...DISENO_ORIGINAL.colores, ...(d.colores || {}) },
    fondo: { ...DISENO_ORIGINAL.fondo, ...(d.fondo || {}) },
    carrusel: { ...DISENO_ORIGINAL.carrusel, ...(d.carrusel || {}) },
    login: { ...DISENO_ORIGINAL.login, ...(d.login || {}) },
  }
}

// ---------- Contraste (WCAG) ----------
function hexARgb(hex) {
  let h = String(hex || '').replace('#', '')
  if (h.length === 3) h = h.split('').map((c) => c + c).join('')
  const n = parseInt(h, 16)
  if (Number.isNaN(n) || h.length !== 6) return [0, 0, 0]
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function luminancia(hex) {
  const [r, g, b] = hexARgb(hex).map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contraste(a, b) {
  const l1 = luminancia(a)
  const l2 = luminancia(b)
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
}

// Blanco o negro, lo que se lea mejor sobre el color dado
export function textoSobre(fondo) {
  return contraste(fondo, '#ffffff') >= contraste(fondo, '#111827') ? '#ffffff' : '#111827'
}

export function avisosContraste(c) {
  const avisos = []
  const r1 = contraste(c.texto, c.tarjetas)
  if (r1 < 4.5) avisos.push(`El color de texto sobre las tarjetas se lee con dificultad (contraste ${r1.toFixed(1)}:1, se recomienda 4.5:1 o más).`)
  const r2 = contraste(textoSobre(c.botones), c.botones)
  if (r2 < 3) avisos.push(`El texto de los botones puede costar leerse (contraste ${r2.toFixed(1)}:1).`)
  const r3 = contraste(textoSobre(c.menu), c.menu)
  if (r3 < 4.5) avisos.push(`Los textos del menú pueden costar leerse (contraste ${r3.toFixed(1)}:1).`)
  const r4 = contraste(c.principal, c.tarjetas)
  if (r4 < 3) avisos.push(`El color principal casi no se distingue sobre las tarjetas (contraste ${r4.toFixed(1)}:1).`)
  return avisos
}

// ---------- Variables CSS ----------
export function variablesCSS(cfg) {
  const c = cfg.colores
  const f = cfg.fondo
  let fondo = f.color
  if (f.tipo === 'degradado') fondo = `linear-gradient(${f.angulo || 135}deg, ${f.color}, ${f.color2})`
  if (f.tipo === 'imagen' && f.imagen_url) fondo = `url("${f.imagen_url}") center / cover no-repeat`
  return {
    '--color-principal': c.principal,
    '--color-secundario': c.secundario,
    '--color-botones': c.botones,
    '--color-botones-texto': textoSobre(c.botones),
    '--color-texto': c.texto,
    '--color-menu': c.menu,
    '--color-menu-texto': textoSobre(c.menu),
    '--color-tarjetas': c.tarjetas,
    '--color-principal-texto': textoSobre(c.principal),
    '--fuente': `'${cfg.fuente}', system-ui, -apple-system, 'Segoe UI', sans-serif`,
    '--tamano-base': `${TAMANOS[cfg.tamano] || 16}px`,
    '--fondo': fondo,
    '--fondo-base': f.tipo === 'imagen' ? '#ffffff' : f.color,
    '--fondo-opacidad': String(Number.isFinite(Number(f.opacidad)) ? Number(f.opacidad) / 100 : 1),
  }
}

export function aplicarTema(cfg) {
  const root = document.documentElement
  const vars = variablesCSS(cfg)
  Object.entries(vars).forEach(([k, v]) => root.style.setProperty(k, v))
  cargarFuente(cfg.fuente)
  document.title = cfg.nombre || 'SEREIA'
  const fav = document.getElementById('favicon')
  if (fav) {
    if (cfg.favicon_url) {
      fav.removeAttribute('type')
      fav.href = cfg.favicon_url
    } else {
      fav.type = 'image/svg+xml'
      fav.href = './favicon.svg'
    }
  }
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', cfg.colores.menu)
}

const fuentesCargadas = new Set()
export function cargarFuente(nombre) {
  if (!nombre || fuentesCargadas.has(nombre)) return
  fuentesCargadas.add(nombre)
  const link = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(nombre).replace(/%20/g, '+')}:wght@400;500;600;700&display=swap`
  document.head.appendChild(link)
}

// ---------- Validación de imágenes ----------
export const LIMITES_IMAGEN = {
  logo: { mb: 1, tipos: ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'] },
  favicon: { mb: 0.2, tipos: ['image/png', 'image/svg+xml', 'image/x-icon', 'image/vnd.microsoft.icon'] },
  fondo: { mb: 3, tipos: ['image/png', 'image/jpeg', 'image/webp'] },
  carrusel: { mb: 3, tipos: ['image/png', 'image/jpeg', 'image/webp', 'image/gif'] },
}

export function validarImagen(archivo, clase) {
  const lim = LIMITES_IMAGEN[clase]
  if (!archivo) return 'No se eligió ningún archivo.'
  if (!lim.tipos.includes(archivo.type)) {
    const ext = lim.tipos.map((t) => t.split('/')[1].replace('svg+xml', 'svg').replace('vnd.microsoft.icon', 'ico').replace('x-icon', 'ico'))
    return `Formato no permitido. Usá: ${[...new Set(ext)].join(', ').toUpperCase()}.`
  }
  if (archivo.size > lim.mb * 1024 * 1024) {
    const max = lim.mb >= 1 ? `${lim.mb} MB` : `${Math.round(lim.mb * 1024)} KB`
    return `La imagen pesa ${(archivo.size / 1024 / 1024).toFixed(2)} MB. El máximo es ${max}.`
  }
  return null
}
