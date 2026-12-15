import { createContext, useContext, useState, useCallback, useRef } from 'react'

const UiContext = createContext(null)

export function UiProvider({ children }) {
  const [confirmacion, setConfirmacion] = useState(null)
  const [avisos, setAvisos] = useState([])
  const resolver = useRef(null)

  // Uso: if (await confirmar('¿Borrar?')) { ... }
  const confirmar = useCallback((mensaje, opciones = {}) => {
    return new Promise((resolve) => {
      resolver.current = resolve
      setConfirmacion({
        mensaje,
        titulo: opciones.titulo || 'Confirmar',
        textoAceptar: opciones.textoAceptar || 'Sí, borrar',
        peligro: opciones.peligro !== false,
      })
    })
  }, [])

  const cerrar = (resultado) => {
    resolver.current?.(resultado)
    resolver.current = null
    setConfirmacion(null)
  }

  const avisar = useCallback((texto, tipo = 'ok') => {
    const id = Math.random().toString(36).slice(2)
    setAvisos((a) => [...a, { id, texto, tipo }])
    setTimeout(() => setAvisos((a) => a.filter((x) => x.id !== id)), tipo === 'error' ? 6000 : 3500)
  }, [])

  return (
    <UiContext.Provider value={{ confirmar, avisar }}>
      {children}
      {confirmacion && (
        <div className="modal-fondo" onClick={() => cerrar(false)}>
          <div className="modal modal-chico" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <h3>{confirmacion.titulo}</h3>
            <p>{confirmacion.mensaje}</p>
            <div className="modal-acciones">
              <button className="btn btn-secundario" onClick={() => cerrar(false)}>Cancelar</button>
              <button className={`btn ${confirmacion.peligro ? 'btn-peligro' : ''}`} onClick={() => cerrar(true)} autoFocus>
                {confirmacion.textoAceptar}
              </button>
            </div>
          </div>
        </div>
      )}
      <div className="avisos" aria-live="polite">
        {avisos.map((a) => (
          <div key={a.id} className={`aviso aviso-${a.tipo}`}>{a.texto}</div>
        ))}
      </div>
    </UiContext.Provider>
  )
}

export const useUi = () => useContext(UiContext)
