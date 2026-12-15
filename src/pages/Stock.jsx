import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase, mensajeError } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useUi } from '../context/UiContext'
import { Modal, Cargando, Vacio } from '../components/Comunes'
import { fecha, numero, diasHasta, UNIDADES, PRODUCTOS_SUGERIDOS } from '../lib/formato'
import './Stock.css'

export const DIAS_AVISO_VENCIMIENTO = 15

const TIPOS_FOTO = ['image/png', 'image/jpeg', 'image/webp']
const MAX_FOTO_MB = 3

export function alertasDeProducto(p) {
  const alertas = []
  if (p.disponible !== false && Number(p.cantidad) <= Number(p.stock_minimo)) {
    alertas.push({ tipo: 'minimo', texto: 'Stock en el mínimo' })
  }
  const d = diasHasta(p.vencimiento)
  if (d !== null && d < 0) alertas.push({ tipo: 'vencido', texto: `Vencido hace ${-d} ${-d === 1 ? 'día' : 'días'}` })
  else if (d !== null && d <= DIAS_AVISO_VENCIMIENTO) alertas.push({ tipo: 'vence', texto: d === 0 ? 'Vence hoy' : `Vence en ${d} ${d === 1 ? 'día' : 'días'}` })
  return alertas
}

function validarFoto(archivo) {
  if (!TIPOS_FOTO.includes(archivo.type)) return 'Formato no permitido. Usá JPG, PNG o WEBP.'
  if (archivo.size > MAX_FOTO_MB * 1024 * 1024) {
    return `La foto pesa ${(archivo.size / 1024 / 1024).toFixed(1)} MB. El máximo es ${MAX_FOTO_MB} MB.`
  }
  return null
}

async function subirFoto(archivo) {
  const ext = (archivo.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '')
  const ruta = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
  const { error } = await supabase.storage.from('productos').upload(ruta, archivo, {
    cacheControl: '31536000', contentType: archivo.type, upsert: false,
  })
  if (error) throw error
  const { data } = supabase.storage.from('productos').getPublicUrl(ruta)
  return { url: data.publicUrl, ruta }
}

const FILTROS = [
  { id: 'todos', texto: 'Todos' },
  { id: 'con', texto: 'Con stock' },
  { id: 'sin', texto: 'Sin stock' },
  { id: 'alertas', texto: 'Con alertas' },
]

export default function Stock() {
  const { esAdmin } = useAuth()
  const { confirmar, avisar } = useUi()
  const [productos, setProductos] = useState(null)
  const [editando, setEditando] = useState(null)
  const [ajustando, setAjustando] = useState(null)
  const [verFoto, setVerFoto] = useState(null)
  const [filtro, setFiltro] = useState('todos')
  const [busqueda, setBusqueda] = useState('')

  const cargar = useCallback(async () => {
    const { data, error } = await supabase.from('stock_productos').select('*')
      .order('disponible', { ascending: false }).order('nombre')
    if (error) avisar(mensajeError(error), 'error')
    setProductos(data || [])
  }, [avisar])

  useEffect(() => { cargar() }, [cargar])

  const conAlertas = useMemo(() => (productos || []).map((p) => ({ ...p, alertas: alertasDeProducto(p) })), [productos])

  const cuenta = {
    todos: conAlertas.length,
    con: conAlertas.filter((p) => p.disponible !== false).length,
    sin: conAlertas.filter((p) => p.disponible === false).length,
    alertas: conAlertas.filter((p) => p.alertas.length).length,
  }

  const lista = useMemo(() => {
    const t = busqueda.trim().toLowerCase()
    return conAlertas
      .filter((p) => filtro === 'todos'
        || (filtro === 'con' && p.disponible !== false)
        || (filtro === 'sin' && p.disponible === false)
        || (filtro === 'alertas' && p.alertas.length))
      .filter((p) => !t || `${p.nombre} ${p.notas || ''}`.toLowerCase().includes(t))
  }, [conAlertas, filtro, busqueda])

  const cambiarDisponible = async (p) => {
    const nuevo = p.disponible === false
    const { error } = await supabase.from('stock_productos').update({ disponible: nuevo }).eq('id', p.id)
    if (error) return avisar(mensajeError(error), 'error')
    avisar(`${p.nombre}: ${nuevo ? 'con stock' : 'sin stock'}`)
    cargar()
  }

  const borrar = async (p) => {
    if (!(await confirmar(`¿Borrar el producto "${p.nombre}" del stock?`))) return
    const { error } = await supabase.from('stock_productos').delete().eq('id', p.id)
    if (error) return avisar(mensajeError(error), 'error')
    if (p.foto_path) await supabase.storage.from('productos').remove([p.foto_path])
    avisar('Producto borrado')
    cargar()
  }

  return (
    <div className="pagina">
      <div className="pagina-cabecera">
        <h1>Stock</h1>
        <div className="acciones">
          <button className="btn" onClick={() => setEditando({ nombre: '', unidad: 'kg', cantidad: '', stock_minimo: '', vencimiento: '', notas: '', disponible: true })}>+ Producto</button>
        </div>
      </div>

      <div className="pestanas desplazable">
        {FILTROS.map((f) => (
          <button key={f.id} className={filtro === f.id ? 'activo' : ''} onClick={() => setFiltro(f.id)}>
            {f.texto} ({cuenta[f.id]})
          </button>
        ))}
      </div>

      <div className="filtros">
        <input type="search" placeholder="Buscar producto…" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
      </div>

      {!productos ? <Cargando /> : !lista.length ? (
        <div className="tarjeta"><Vacio texto={productos.length ? 'No hay productos con este filtro.' : 'Todavía no cargaste productos.'} /></div>
      ) : (
        <div className="grilla-stock">
          {lista.map((p) => {
            const hay = p.disponible !== false
            return (
              <div key={p.id} className={`tarjeta producto ${p.alertas.length ? 'con-alerta' : ''} ${hay ? '' : 'agotado'}`}>
                <button type="button" className="producto-foto" onClick={() => p.foto_url && setVerFoto(p)} aria-label={p.foto_url ? `Ver foto de ${p.nombre}` : 'Sin foto'}>
                  {p.foto_url ? <img src={p.foto_url} alt={p.nombre} loading="lazy" /> : <span>📷<small>Sin foto</small></span>}
                  <span className={`estado-stock ${hay ? 'con' : 'sin'}`}>{hay ? 'Con stock' : 'Sin stock'}</span>
                </button>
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
                <button type="button" className={`interruptor ${hay ? 'si' : 'no'}`} onClick={() => cambiarDisponible(p)} aria-pressed={hay}>
                  <span className="interruptor-bola" />
                  {hay ? 'Con stock · tocar para marcar sin stock' : 'Sin stock · tocar para marcar con stock'}
                </button>
                <div className="producto-acciones">
                  <button className="btn btn-secundario btn-chico" onClick={() => setAjustando({ producto: p, signo: 1 })}>+ Entrada</button>
                  <button className="btn btn-secundario btn-chico" onClick={() => setAjustando({ producto: p, signo: -1 })}>− Salida</button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {editando && <FormProducto inicial={editando} onCerrar={() => setEditando(null)} onGuardado={() => { setEditando(null); cargar() }} />}
      {ajustando && <FormAjuste {...ajustando} onCerrar={() => setAjustando(null)} onGuardado={() => { setAjustando(null); cargar() }} />}
      {verFoto && (
        <Modal titulo={verFoto.nombre} onCerrar={() => setVerFoto(null)}>
          <img src={verFoto.foto_url} alt={verFoto.nombre} className="foto-grande" />
        </Modal>
      )}
    </div>
  )
}

function FormProducto({ inicial, onCerrar, onGuardado }) {
  const { avisar } = useUi()
  const [f, setF] = useState({
    ...inicial,
    vencimiento: inicial.vencimiento || '',
    notas: inicial.notas || '',
    disponible: inicial.disponible !== false,
  })
  const [foto, setFoto] = useState(null) // archivo nuevo elegido
  const [previa, setPrevia] = useState(inicial.foto_url || '')
  const [quitarFoto, setQuitarFoto] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }))

  useEffect(() => () => { if (previa.startsWith('blob:')) URL.revokeObjectURL(previa) }, [previa])

  const elegirFoto = (e) => {
    const archivo = e.target.files?.[0]
    e.target.value = ''
    if (!archivo) return
    const problema = validarFoto(archivo)
    if (problema) return avisar(problema, 'error')
    setFoto(archivo)
    setQuitarFoto(false)
    setPrevia(URL.createObjectURL(archivo))
  }

  const guardar = async (e) => {
    e.preventDefault()
    const cantidad = Number(String(f.cantidad || 0).replace(',', '.'))
    const minimo = Number(String(f.stock_minimo || 0).replace(',', '.'))
    if (cantidad < 0 || minimo < 0) return avisar('Las cantidades no pueden ser negativas', 'error')
    setGuardando(true)
    try {
      const fila = {
        nombre: f.nombre.trim(), unidad: f.unidad, cantidad, stock_minimo: minimo,
        vencimiento: f.vencimiento || null, notas: f.notas.trim() || null, disponible: f.disponible,
      }
      if (foto) {
        const { url, ruta } = await subirFoto(foto)
        fila.foto_url = url
        fila.foto_path = ruta
      } else if (quitarFoto) {
        fila.foto_url = null
        fila.foto_path = null
      }
      const { error } = f.id
        ? await supabase.from('stock_productos').update(fila).eq('id', f.id)
        : await supabase.from('stock_productos').insert(fila)
      if (error) throw error
      // Borra la foto anterior si se reemplazó o se quitó
      if (f.id && inicial.foto_path && (foto || quitarFoto)) {
        await supabase.storage.from('productos').remove([inicial.foto_path])
      }
      avisar(f.id ? 'Producto actualizado' : 'Producto agregado')
      onGuardado()
    } catch (err) {
      avisar(mensajeError(err), 'error')
    }
    setGuardando(false)
  }

  return (
    <Modal titulo={f.id ? 'Editar producto' : 'Nuevo producto'} onCerrar={onCerrar}>
      <form className="form" onSubmit={guardar}>
        <div className="campo">
          <span>Foto del producto</span>
          <div className="campo-imagen">
            {previa ? <img src={previa} alt="" className="foto-producto-previa" /> : <div className="sin-imagen">Sin foto</div>}
            <div className="campo-imagen-acciones">
              <label className="btn btn-secundario btn-chico">
                {previa ? 'Cambiar foto' : 'Agregar foto'}
                <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={elegirFoto} />
              </label>
              {previa && (
                <button type="button" className="btn btn-secundario btn-chico" onClick={() => { setFoto(null); setPrevia(''); setQuitarFoto(true) }}>Quitar foto</button>
              )}
              <small>JPG, PNG o WEBP · máx. {MAX_FOTO_MB} MB</small>
            </div>
          </div>
        </div>

        <label className="campo"><span>Producto</span>
          <input list="productos-sugeridos" value={f.nombre} onChange={(e) => set('nombre', e.target.value)} required />
          <datalist id="productos-sugeridos">{PRODUCTOS_SUGERIDOS.map((p) => <option key={p} value={p} />)}</datalist>
        </label>

        <div className="campo"><span>Disponibilidad</span>
          <div className="selector-tipo">
            <button type="button" className={f.disponible ? 'activo ingreso' : ''} onClick={() => set('disponible', true)}>Con stock</button>
            <button type="button" className={!f.disponible ? 'activo egreso' : ''} onClick={() => set('disponible', false)}>Sin stock</button>
          </div>
        </div>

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
