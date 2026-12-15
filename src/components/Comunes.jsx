import { useEffect, useState } from 'react'
import { nombreMes, ultimosMeses } from '../lib/formato'

export function Modal({ titulo, onCerrar, children, ancho }) {
  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && onCerrar()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [onCerrar])
  return (
    <div className="modal-fondo" onClick={onCerrar}>
      <div className="modal" style={ancho ? { maxWidth: ancho } : undefined} role="dialog" aria-modal="true"
        onClick={(e) => e.stopPropagation()}>
        <div className="modal-cabecera">
          <h3>{titulo}</h3>
          <button className="btn-icono" onClick={onCerrar} aria-label="Cerrar">✕</button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function FiltroMes({ valor, onCambiar }) {
  return (
    <label className="filtro-mes">
      <span>Mes</span>
      <select value={valor} onChange={(e) => onCambiar(e.target.value)}>
        <option value="todos">Todos los meses</option>
        {ultimosMeses(36).map((m) => (
          <option key={m} value={m}>{nombreMes(m)}</option>
        ))}
      </select>
    </label>
  )
}

export function Tarjeta({ titulo, valor, detalle, tono }) {
  return (
    <div className={`kpi ${tono ? `kpi-${tono}` : ''}`}>
      <span className="kpi-titulo">{titulo}</span>
      <strong className="kpi-valor">{valor}</strong>
      {detalle && <span className="kpi-detalle">{detalle}</span>}
    </div>
  )
}

export function Cargando({ texto = 'Cargando…' }) {
  return <div className="cargando"><span className="spinner" />{texto}</div>
}

export function Vacio({ texto }) {
  return <div className="vacio">{texto}</div>
}

export function Carrusel({ imagenes, segundos = 5 }) {
  const visibles = imagenes.filter((i) => i.visible)
  const [actual, setActual] = useState(0)

  useEffect(() => {
    if (visibles.length < 2) return
    const t = setInterval(() => setActual((a) => (a + 1) % visibles.length), Math.max(2, segundos) * 1000)
    return () => clearInterval(t)
  }, [visibles.length, segundos])

  useEffect(() => {
    if (actual >= visibles.length) setActual(0)
  }, [visibles.length, actual])

  if (!visibles.length) return null
  const ir = (i) => setActual((i + visibles.length) % visibles.length)

  return (
    <div className="carrusel">
      {visibles.map((img, i) => (
        <div key={img.id} className={`carrusel-slide ${i === actual ? 'activo' : ''}`} aria-hidden={i !== actual}>
          <img src={img.imagen_url} alt={img.titulo || ''} />
          {(img.titulo || img.texto) && (
            <div className="carrusel-texto">
              {img.titulo && <h3>{img.titulo}</h3>}
              {img.texto && <p>{img.texto}</p>}
            </div>
          )}
        </div>
      ))}
      {visibles.length > 1 && (
        <>
          <button className="carrusel-flecha izq" onClick={() => ir(actual - 1)} aria-label="Anterior">‹</button>
          <button className="carrusel-flecha der" onClick={() => ir(actual + 1)} aria-label="Siguiente">›</button>
          <div className="carrusel-puntos">
            {visibles.map((img, i) => (
              <button key={img.id} className={i === actual ? 'activo' : ''} onClick={() => ir(i)} aria-label={`Imagen ${i + 1}`} />
            ))}
          </div>
        </>
      )}
    </div>
  )
}
