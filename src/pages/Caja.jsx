import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase, traerTodo, mensajeError } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useConfig } from '../context/ConfigContext'
import { useUi } from '../context/UiContext'
import { FiltroMes, Modal, Tarjeta, Cargando, Vacio, Carrusel } from '../components/Comunes'
import {
  pesos, fecha, hoyISO, mesActual, rangoMes, nombreMes,
  MEDIOS_PAGO, CATEGORIAS_INGRESO, CATEGORIAS_EGRESO,
} from '../lib/formato'
import { exportarExcel } from '../lib/excel'

const VACIO = { fecha: hoyISO(), tipo: 'ingreso', categoria: 'Ventas', detalle: '', medio_pago: 'Efectivo', monto: '' }

export default function Caja() {
  const { esAdmin } = useAuth()
  const { config, carrusel } = useConfig()
  const { confirmar, avisar } = useUi()
  const [mes, setMes] = useState(mesActual())
  const [movs, setMovs] = useState([])
  const [resumen, setResumen] = useState({ ingresos: 0, egresos: 0, saldo_total: 0 })
  const [cargando, setCargando] = useState(true)
  const [editando, setEditando] = useState(null)
  const [busqueda, setBusqueda] = useState('')
  const [tipoFiltro, setTipoFiltro] = useState('todos')

  const cargar = useCallback(async () => {
    setCargando(true)
    try {
      const { desde, hasta } = rangoMes(mes)
      const filas = await traerTodo(() => {
        let q = supabase.from('caja_movimientos').select('*')
          .order('fecha', { ascending: false }).order('created_at', { ascending: false })
        if (desde) q = q.gte('fecha', desde).lt('fecha', hasta)
        return q
      })
      setMovs(filas)
      const { data, error } = await supabase.rpc('resumen_caja', { p_desde: desde, p_hasta: hasta })
      if (error) throw error
      setResumen(data?.[0] || { ingresos: 0, egresos: 0, saldo_total: 0 })
    } catch (e) {
      avisar(mensajeError(e), 'error')
    }
    setCargando(false)
  }, [mes, avisar])

  useEffect(() => { cargar() }, [cargar])

  const filtrados = useMemo(() => {
    const t = busqueda.trim().toLowerCase()
    return movs.filter((m) =>
      (tipoFiltro === 'todos' || m.tipo === tipoFiltro) &&
      (!t || `${m.categoria} ${m.detalle || ''} ${m.medio_pago}`.toLowerCase().includes(t)))
  }, [movs, busqueda, tipoFiltro])

  const borrar = async (m) => {
    if (!(await confirmar(`¿Borrar el movimiento "${m.categoria}" de ${pesos(m.monto)} del ${fecha(m.fecha)}?`))) return
    const { error } = await supabase.from('caja_movimientos').delete().eq('id', m.id)
    if (error) return avisar(mensajeError(error), 'error')
    avisar('Movimiento borrado')
    cargar()
  }

  const exportar = () => {
    exportarExcel(`Caja - ${nombreMes(mes)}`, [{
      nombre: 'Caja',
      filas: filtrados.map((m) => ({
        Fecha: fecha(m.fecha),
        Tipo: m.tipo === 'ingreso' ? 'Ingreso' : 'Egreso',
        Categoría: m.categoria,
        Detalle: m.detalle || '',
        'Medio de pago': m.medio_pago,
        Monto: Number(m.monto) * (m.tipo === 'egreso' ? -1 : 1),
      })),
    }])
  }

  return (
    <div className="pagina">
      {!esAdmin && config.carrusel.activo && <Carrusel imagenes={carrusel} segundos={config.carrusel.segundos} />}

      <div className="pagina-cabecera">
        <h1>Caja</h1>
        <div className="acciones">
          <FiltroMes valor={mes} onCambiar={setMes} />
          <button className="btn btn-secundario" onClick={exportar}>⬇ Excel</button>
          <button className="btn" onClick={() => setEditando({ ...VACIO, fecha: hoyISO() })}>+ Movimiento</button>
        </div>
      </div>

      <div className="kpis">
        <Tarjeta titulo={`Ingresos · ${nombreMes(mes)}`} valor={pesos(resumen.ingresos)} tono="verde" />
        <Tarjeta titulo={`Egresos · ${nombreMes(mes)}`} valor={pesos(resumen.egresos)} tono="rojo" />
        <Tarjeta titulo="Saldo de caja (acumulado)" valor={pesos(resumen.saldo_total)} tono="principal" />
      </div>

      <div className="tarjeta">
        <div className="filtros">
          <input type="search" placeholder="Buscar por categoría, detalle o medio…" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
          <select value={tipoFiltro} onChange={(e) => setTipoFiltro(e.target.value)}>
            <option value="todos">Ingresos y egresos</option>
            <option value="ingreso">Solo ingresos</option>
            <option value="egreso">Solo egresos</option>
          </select>
        </div>

        {cargando ? <Cargando /> : !filtrados.length ? <Vacio texto="No hay movimientos en este período." /> : (
          <div className="tabla-envoltura">
            <table className="tabla">
              <thead>
                <tr><th>Fecha</th><th>Tipo</th><th>Categoría</th><th>Detalle</th><th>Medio</th><th className="der">Monto</th><th></th></tr>
              </thead>
              <tbody>
                {filtrados.map((m) => (
                  <tr key={m.id}>
                    <td data-label="Fecha">{fecha(m.fecha)}</td>
                    <td data-label="Tipo"><span className={`etiqueta ${m.tipo}`}>{m.tipo === 'ingreso' ? 'Ingreso' : 'Egreso'}</span></td>
                    <td data-label="Categoría">{m.categoria}</td>
                    <td data-label="Detalle">{m.detalle || '—'}{m.pago_id && <span className="mini"> · automático</span>}</td>
                    <td data-label="Medio">{m.medio_pago}</td>
                    <td data-label="Monto" className={`der monto ${m.tipo}`}>{m.tipo === 'egreso' ? '−' : ''}{pesos(m.monto)}</td>
                    <td className="celda-acciones">
                      {!m.pago_id && <button className="btn-icono" title="Editar" onClick={() => setEditando(m)}>✏️</button>}
                      {!m.pago_id && esAdmin && <button className="btn-icono" title="Borrar" onClick={() => borrar(m)}>🗑️</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {filtrados.some((m) => m.pago_id) && (
          <p className="nota">Los movimientos “automático” vienen de cobros o pagos de Cuentas: se corrigen desde Cuentas.</p>
        )}
      </div>

      {editando && (
        <FormMovimiento inicial={editando} onCerrar={() => setEditando(null)}
          onGuardado={() => { setEditando(null); cargar() }} />
      )}
    </div>
  )
}

function FormMovimiento({ inicial, onCerrar, onGuardado }) {
  const { avisar } = useUi()
  const [f, setF] = useState({ ...inicial, monto: inicial.monto ?? '' })
  const [guardando, setGuardando] = useState(false)
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }))
  const categorias = f.tipo === 'ingreso' ? CATEGORIAS_INGRESO : CATEGORIAS_EGRESO

  const guardar = async (e) => {
    e.preventDefault()
    const monto = Number(String(f.monto).replace(',', '.'))
    if (!(monto > 0)) return avisar('Ingresá un monto mayor a cero', 'error')
    setGuardando(true)
    const fila = { fecha: f.fecha, tipo: f.tipo, categoria: f.categoria.trim() || 'Otros', detalle: (f.detalle || '').trim() || null, medio_pago: f.medio_pago, monto }
    const { error } = f.id
      ? await supabase.from('caja_movimientos').update(fila).eq('id', f.id)
      : await supabase.from('caja_movimientos').insert(fila)
    setGuardando(false)
    if (error) return avisar(mensajeError(error), 'error')
    avisar(f.id ? 'Movimiento actualizado' : 'Movimiento cargado')
    onGuardado()
  }

  return (
    <Modal titulo={f.id ? 'Editar movimiento' : 'Nuevo movimiento'} onCerrar={onCerrar}>
      <form onSubmit={guardar} className="form">
        <div className="selector-tipo">
          <button type="button" className={f.tipo === 'ingreso' ? 'activo ingreso' : ''}
            onClick={() => setF((x) => ({ ...x, tipo: 'ingreso', categoria: 'Ventas' }))}>Ingreso</button>
          <button type="button" className={f.tipo === 'egreso' ? 'activo egreso' : ''}
            onClick={() => setF((x) => ({ ...x, tipo: 'egreso', categoria: 'Compras de mercadería' }))}>Egreso</button>
        </div>
        <div className="fila-campos">
          <label className="campo"><span>Fecha</span>
            <input type="date" value={f.fecha} onChange={(e) => set('fecha', e.target.value)} required /></label>
          <label className="campo"><span>Monto ($)</span>
            <input type="number" inputMode="decimal" step="0.01" min="0.01" value={f.monto} onChange={(e) => set('monto', e.target.value)} required autoFocus /></label>
        </div>
        <label className="campo"><span>Categoría</span>
          <input list="categorias-caja" value={f.categoria} onChange={(e) => set('categoria', e.target.value)} required />
          <datalist id="categorias-caja">{categorias.map((c) => <option key={c} value={c} />)}</datalist>
        </label>
        <label className="campo"><span>Detalle</span>
          <input value={f.detalle || ''} onChange={(e) => set('detalle', e.target.value)} placeholder="Ej: venta mostrador, 10 kg pollo" /></label>
        <label className="campo"><span>Medio de pago</span>
          <select value={f.medio_pago} onChange={(e) => set('medio_pago', e.target.value)}>
            {MEDIOS_PAGO.map((m) => <option key={m}>{m}</option>)}
          </select></label>
        <div className="modal-acciones">
          <button type="button" className="btn btn-secundario" onClick={onCerrar}>Cancelar</button>
          <button className="btn" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </form>
    </Modal>
  )
}
