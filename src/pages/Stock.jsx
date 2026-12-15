import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase, mensajeError } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useUi } from '../context/UiContext'
import { Modal, Cargando, Vacio } from '../components/Comunes'
import { fecha, numero, diasHasta, UNIDADES, PRODUCTOS_SUGERIDOS } from '../lib/formato'

export const DIAS_AVISO_VENCIMIENTO = 15

export function alertasDeProducto(p) {
  const alertas = []
  if (Number(p.cantidad) <= Number(p.stock_minimo)) alertas.push({ tipo: 'minimo', texto: 'Stock en el mínimo' })
  const d = diasHasta(p.vencimiento)
  if (d !== null && d < 0) alertas.push({ tipo: 'vencido', texto: `Vencido hace ${-d} ${-d === 1 ? 'día' : 'días'}` })
  else if (d !== null && d <= DIAS_AVISO_VENCIMIENTO) alertas.push({ tipo: 'vence', texto: d === 0 ? 'Vence hoy' : `Vence en ${d} ${d === 1 ? 'día' : 'días'}` })
  return alertas
}

export default function Stock() {
  const { esAdmin } = useAuth()
  const { confirmar, avisar } = useUi()
  const [productos, setProductos] = useState(null)
  const [editando, setEditando] = useState(null)
  const [ajustando, setAjustando] = useState(null)
  const [soloAlertas, setSoloAlertas] = useState(false)

  const cargar = useCallback(async () => {
    const { data, error } = await supabase.from('stock_productos').select('*').order('nombre')
    if (error) avisar(mensajeError(error), 'error')
    setProductos(data || [])
  }, [avisar])

  useEffect(() => { cargar() }, [cargar])

  const lista = useMemo(() => (productos || [])
    .map((p) => ({ ...p, alertas: alertasDeProducto(p) }))
    .filter((p) => !soloAlertas || p.alertas.length), [productos, soloAlertas])

  const conAlerta = (productos || []).filter((p) => alertasDeProducto(p).length).length

  const borrar = async (p) => {
    if (!(await confirmar(`¿Borrar el producto "${p.nombre}" del stock?`))) return
    const { error } = await supabase.from('stock_productos').delete().eq('id', p.id)
    if (error) return avisar(mensajeError(error), 'error')
    avisar('Producto borrado')
    cargar()
  }

  return (
    <div className="pagina">
      <div className="pagina-cabecera">
        <h1>Stock</h1>
        <div className="acciones">
          <label className="check">
            <input type="checkbox" checked={soloAlertas} onChange={(e) => setSoloAlertas(e.target.checked)} />
            Solo con alertas ({conAlerta})
          </label>
          <button className="btn" onClick={() => setEditando({ nombre: '', unidad: 'kg', cantidad: '', stock_minimo: '', vencimiento: '', notas: '' })}>+ Producto</button>
        </div>
      </div>

      {!productos ? <Cargando /> : !lista.length ? <div className="tarjeta"><Vacio texto={soloAlertas ? 'No hay alertas de stock.' : 'Todavía no cargaste productos.'} /></div> : (
        <div className="grilla-stock">
          {lista.map((p) => (
            <div key={p.id} className={`tarjeta producto ${p.alertas.length ? 'con-alerta' : ''}`}>
              <div className="producto-cabecera">
                <h3>{p.nombre}</h3>
                <div>
                  <button className="btn-icono" title="Editar" onClick={() => setEditando(p)}>✏️</button>
                  {esAdmin && <button className="btn-icono" title="Borrar" onClick={() => borrar(p)}>🗑️</button>}
                </div>
              </div>
              <div className="producto-cantidad">
                <strong>{numero(p.cantidad)}</strong> <span>{p.unidad}</span>
              </div>
              <div className="mini">Mínimo: {numero(p.stock_minimo)} {p.unidad} · Vence: {fecha(p.vencimiento)}</div>
              {p.notas && <div className="mini">{p.notas}</div>}
              {p.alertas.length > 0 && (
                <div className="producto-alertas">
                  {p.alertas.map((a) => <span key={a.tipo} className={`etiqueta ${a.tipo === 'minimo' ? 'alerta' : 'egreso'}`}>⚠ {a.texto}</span>)}
                </div>
              )}
              <div className="producto-acciones">
                <button className="btn btn-secundario btn-chico" onClick={() => setAjustando({ producto: p, signo: 1 })}>+ Entrada</button>
                <button className="btn btn-secundario btn-chico" onClick={() => setAjustando({ producto: p, signo: -1 })}>− Salida</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {editando && <FormProducto inicial={editando} onCerrar={() => setEditando(null)} onGuardado={() => { setEditando(null); cargar() }} />}
      {ajustando && <FormAjuste {...ajustando} onCerrar={() => setAjustando(null)} onGuardado={() => { setAjustando(null); cargar() }} />}
    </div>
  )
}

function FormProducto({ inicial, onCerrar, onGuardado }) {
  const { avisar } = useUi()
  const [f, setF] = useState({ ...inicial, vencimiento: inicial.vencimiento || '', notas: inicial.notas || '' })
  const [guardando, setGuardando] = useState(false)
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }))

  const guardar = async (e) => {
    e.preventDefault()
    const cantidad = Number(String(f.cantidad || 0).replace(',', '.'))
    const minimo = Number(String(f.stock_minimo || 0).replace(',', '.'))
    if (cantidad < 0 || minimo < 0) return avisar('Las cantidades no pueden ser negativas', 'error')
    setGuardando(true)
    const fila = { nombre: f.nombre.trim(), unidad: f.unidad, cantidad, stock_minimo: minimo, vencimiento: f.vencimiento || null, notas: f.notas.trim() || null }
    const { error } = f.id
      ? await supabase.from('stock_productos').update(fila).eq('id', f.id)
      : await supabase.from('stock_productos').insert(fila)
    setGuardando(false)
    if (error) return avisar(mensajeError(error), 'error')
    avisar(f.id ? 'Producto actualizado' : 'Producto agregado')
    onGuardado()
  }

  return (
    <Modal titulo={f.id ? 'Editar producto' : 'Nuevo producto'} onCerrar={onCerrar}>
      <form className="form" onSubmit={guardar}>
        <label className="campo"><span>Producto</span>
          <input list="productos-sugeridos" value={f.nombre} onChange={(e) => set('nombre', e.target.value)} required autoFocus />
          <datalist id="productos-sugeridos">{PRODUCTOS_SUGERIDOS.map((p) => <option key={p} value={p} />)}</datalist>
        </label>
        <div className="fila-campos">
          <label className="campo"><span>Unidad</span>
            <select value={f.unidad} onChange={(e) => set('unidad', e.target.value)}>
              {UNIDADES.map((u) => <option key={u}>{u}</option>)}
            </select></label>
          <label className="campo"><span>Cantidad</span>
            <input type="number" inputMode="decimal" step="0.01" min="0" value={f.cantidad} onChange={(e) => set('cantidad', e.target.value)} required /></label>
        </div>
        <div className="fila-campos">
          <label className="campo"><span>Stock mínimo</span>
            <input type="number" inputMode="decimal" step="0.01" min="0" value={f.stock_minimo} onChange={(e) => set('stock_minimo', e.target.value)} /></label>
          <label className="campo"><span>Vencimiento</span>
            <input type="date" value={f.vencimiento} onChange={(e) => set('vencimiento', e.target.value)} /></label>
        </div>
        <label className="campo"><span>Notas</span>
          <input value={f.notas} onChange={(e) => set('notas', e.target.value)} placeholder="Opcional" /></label>
        <div className="modal-acciones">
          <button type="button" className="btn btn-secundario" onClick={onCerrar}>Cancelar</button>
          <button className="btn" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </form>
    </Modal>
  )
}

function FormAjuste({ producto, signo, onCerrar, onGuardado }) {
  const { avisar } = useUi()
  const [cantidad, setCantidad] = useState('')
  const [guardando, setGuardando] = useState(false)

  const guardar = async (e) => {
    e.preventDefault()
    const n = Number(String(cantidad).replace(',', '.'))
    if (!(n > 0)) return avisar('Ingresá una cantidad mayor a cero', 'error')
    // Se relee la cantidad actual para no pisar cambios de otro usuario
    const { data: actual, error: e1 } = await supabase.from('stock_productos').select('cantidad').eq('id', producto.id).single()
    if (e1) return avisar(mensajeError(e1), 'error')
    const nueva = Number(actual.cantidad) + signo * n
    if (nueva < 0) return avisar(`No hay suficiente stock (hay ${numero(actual.cantidad)} ${producto.unidad})`, 'error')
    setGuardando(true)
    const { error } = await supabase.from('stock_productos').update({ cantidad: nueva }).eq('id', producto.id)
    setGuardando(false)
    if (error) return avisar(mensajeError(error), 'error')
    avisar(`Stock actualizado: ${numero(nueva)} ${producto.unidad}`)
    onGuardado()
  }

  return (
    <Modal titulo={`${signo > 0 ? 'Entrada' : 'Salida'} de ${producto.nombre}`} onCerrar={onCerrar}>
      <form className="form" onSubmit={guardar}>
        <p>Stock actual: <strong>{numero(producto.cantidad)} {producto.unidad}</strong></p>
        <label className="campo"><span>Cantidad ({producto.unidad})</span>
          <input type="number" inputMode="decimal" step="0.01" min="0.01" value={cantidad} onChange={(e) => setCantidad(e.target.value)} required autoFocus /></label>
        <div className="modal-acciones">
          <button type="button" className="btn btn-secundario" onClick={onCerrar}>Cancelar</button>
          <button className="btn" disabled={guardando}>Confirmar</button>
        </div>
      </form>
    </Modal>
  )
}
