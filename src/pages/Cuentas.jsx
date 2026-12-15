import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase, traerTodo, mensajeError } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useUi } from '../context/UiContext'
import { FiltroMes, Modal, Tarjeta, Cargando, Vacio } from '../components/Comunes'
import { pesos, fecha, hoyISO, mesActual, rangoMes, nombreMes, MEDIOS_PAGO, diasHasta } from '../lib/formato'
import { exportarExcel } from '../lib/excel'

const PESTANAS = [
  { id: 'cobrar', texto: 'Por cobrar' },
  { id: 'pagar', texto: 'Por pagar' },
  { id: 'historial', texto: 'Historial (saldadas)' },
]

export default function Cuentas() {
  const { esAdmin } = useAuth()
  const { confirmar, avisar } = useUi()
  const [pestana, setPestana] = useState('cobrar')
  const [mes, setMes] = useState('todos')
  const [cuentas, setCuentas] = useState([])
  const [cargando, setCargando] = useState(true)
  const [busqueda, setBusqueda] = useState('')
  const [editando, setEditando] = useState(null)
  const [pagando, setPagando] = useState(null)
  const [viendoPagos, setViendoPagos] = useState(null)

  const cargar = useCallback(async () => {
    setCargando(true)
    try {
      const { desde, hasta } = rangoMes(mes)
      const filas = await traerTodo(() => {
        let q = supabase.from('cuentas_saldo').select('*')
          .order('fecha', { ascending: false }).order('created_at', { ascending: false })
        if (desde) q = q.gte('fecha', desde).lt('fecha', hasta)
        return q
      })
      setCuentas(filas)
    } catch (e) {
      avisar(mensajeError(e), 'error')
    }
    setCargando(false)
  }, [mes, avisar])

  useEffect(() => { cargar() }, [cargar])

  const lista = useMemo(() => {
    const t = busqueda.trim().toLowerCase()
    return cuentas
      .filter((c) => pestana === 'historial' ? c.estado === 'saldada' : c.tipo === pestana && c.estado !== 'saldada')
      .filter((c) => !t || `${c.contraparte} ${c.descripcion || ''}`.toLowerCase().includes(t))
  }, [cuentas, pestana, busqueda])

  const pendientes = (tipo) => cuentas.filter((c) => c.tipo === tipo && c.estado !== 'saldada')
  const totalCobrar = pendientes('cobrar').reduce((s, c) => s + Number(c.saldo), 0)
  const totalPagar = pendientes('pagar').reduce((s, c) => s + Number(c.saldo), 0)
  const vencidas = cuentas.filter((c) => c.estado === 'vencida').length

  const borrar = async (c) => {
    if (Number(c.pagado) > 0) return avisar('No se puede borrar una cuenta con cobros o pagos registrados.', 'error')
    if (!(await confirmar(`¿Borrar la cuenta de ${c.contraparte} por ${pesos(c.monto)}?`))) return
    const { error } = await supabase.from('cuentas').delete().eq('id', c.id)
    if (error) return avisar(mensajeError(error), 'error')
    avisar('Cuenta borrada')
    cargar()
  }

  const exportar = async () => {
    try {
      const ids = lista.map((c) => c.id)
      const pagos = ids.length
        ? await traerTodo(() => supabase.from('pagos_cuenta').select('*').in('cuenta_id', ids).order('fecha'))
        : []
      const porId = Object.fromEntries(lista.map((c) => [c.id, c]))
      exportarExcel(`Cuentas ${PESTANAS.find((p) => p.id === pestana).texto} - ${nombreMes(mes)}`, [
        {
          nombre: 'Cuentas',
          filas: lista.map((c) => ({
            Tipo: c.tipo === 'cobrar' ? 'Por cobrar' : 'Por pagar',
            'Cliente / Proveedor': c.contraparte,
            Descripción: c.descripcion || '',
            'Fecha operación': fecha(c.fecha),
            Vencimiento: fecha(c.vencimiento),
            Monto: Number(c.monto),
            Pagado: Number(c.pagado),
            Saldo: Number(c.saldo),
            Estado: c.estado,
          })),
        },
        {
          nombre: 'Pagos',
          filas: pagos.map((p) => ({
            'Cliente / Proveedor': porId[p.cuenta_id]?.contraparte || '',
            Fecha: fecha(p.fecha),
            Monto: Number(p.monto),
            'Medio de pago': p.medio_pago,
            Nota: p.nota || '',
          })),
        },
      ])
    } catch (e) {
      avisar(mensajeError(e), 'error')
    }
  }

  return (
    <div className="pagina">
      <div className="pagina-cabecera">
        <h1>Cuentas</h1>
        <div className="acciones">
          <FiltroMes valor={mes} onCambiar={setMes} />
          <button className="btn btn-secundario" onClick={exportar}>⬇ Excel</button>
          <button className="btn" onClick={() => setEditando({ tipo: pestana === 'pagar' ? 'pagar' : 'cobrar', contraparte: '', descripcion: '', fecha: hoyISO(), vencimiento: '', monto: '' })}>+ Cuenta</button>
        </div>
      </div>

      <div className="kpis">
        <Tarjeta titulo="Total por cobrar" valor={pesos(totalCobrar)} detalle={`${pendientes('cobrar').length} cuentas`} tono="verde" />
        <Tarjeta titulo="Total por pagar" valor={pesos(totalPagar)} detalle={`${pendientes('pagar').length} cuentas`} tono="rojo" />
        <Tarjeta titulo="Vencidas" valor={vencidas} detalle={nombreMes(mes)} tono={vencidas ? 'alerta' : ''} />
      </div>

      <div className="pestanas">
        {PESTANAS.map((p) => (
          <button key={p.id} className={pestana === p.id ? 'activo' : ''} onClick={() => setPestana(p.id)}>{p.texto}</button>
        ))}
      </div>

      <div className="tarjeta">
        <div className="filtros">
          <input type="search" placeholder="Buscar cliente, proveedor o descripción…" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        </div>
        {cargando ? <Cargando /> : !lista.length ? <Vacio texto="No hay cuentas para mostrar." /> : (
          <div className="tabla-envoltura">
            <table className="tabla">
              <thead>
                <tr>
                  {pestana === 'historial' && <th>Tipo</th>}
                  <th>{pestana === 'pagar' ? 'Proveedor' : pestana === 'cobrar' ? 'Cliente' : 'Cliente / Proveedor'}</th>
                  <th>Operación</th><th>Vencimiento</th>
                  <th className="der">Monto</th><th className="der">Pagado</th><th className="der">Saldo</th><th></th>
                </tr>
              </thead>
              <tbody>
                {lista.map((c) => {
                  const dias = diasHasta(c.vencimiento)
                  return (
                    <tr key={c.id}>
                      {pestana === 'historial' && <td data-label="Tipo">{c.tipo === 'cobrar' ? 'Por cobrar' : 'Por pagar'}</td>}
                      <td data-label="Nombre"><strong>{c.contraparte}</strong>{c.descripcion && <div className="mini">{c.descripcion}</div>}</td>
                      <td data-label="Operación">{fecha(c.fecha)}</td>
                      <td data-label="Vencimiento">
                        {fecha(c.vencimiento)}
                        {c.estado === 'vencida' && <span className="etiqueta egreso">Vencida</span>}
                        {c.estado === 'pendiente' && dias !== null && dias <= 7 && <span className="etiqueta alerta">{dias === 0 ? 'Hoy' : `${dias} d`}</span>}
                      </td>
                      <td data-label="Monto" className="der">{pesos(c.monto)}</td>
                      <td data-label="Pagado" className="der">{pesos(c.pagado)}</td>
                      <td data-label="Saldo" className="der"><strong>{pesos(c.saldo)}</strong></td>
                      <td className="celda-acciones">
                        {c.estado !== 'saldada' && (
                          <button className="btn btn-chico" onClick={() => setPagando(c)}>{c.tipo === 'cobrar' ? 'Cobrar' : 'Pagar'}</button>
                        )}
                        <button className="btn-icono" title="Ver pagos" onClick={() => setViendoPagos(c)}>🧾</button>
                        {c.estado !== 'saldada' && <button className="btn-icono" title="Editar" onClick={() => setEditando(c)}>✏️</button>}
                        {esAdmin && Number(c.pagado) === 0 && <button className="btn-icono" title="Borrar" onClick={() => borrar(c)}>🗑️</button>}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editando && <FormCuenta inicial={editando} onCerrar={() => setEditando(null)} onGuardado={() => { setEditando(null); cargar() }} />}
      {pagando && <FormPago cuenta={pagando} onCerrar={() => setPagando(null)} onGuardado={() => { setPagando(null); cargar() }} />}
      {viendoPagos && <ListaPagos cuenta={viendoPagos} onCerrar={() => setViendoPagos(null)} onCambio={cargar} />}
    </div>
  )
}

function FormCuenta({ inicial, onCerrar, onGuardado }) {
  const { avisar } = useUi()
  const [f, setF] = useState({ ...inicial, vencimiento: inicial.vencimiento || '', descripcion: inicial.descripcion || '' })
  const [guardando, setGuardando] = useState(false)
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }))
  const tienePagos = Number(inicial.pagado) > 0

  const guardar = async (e) => {
    e.preventDefault()
    const monto = Number(String(f.monto).replace(',', '.'))
    if (!(monto > 0)) return avisar('Ingresá un monto mayor a cero', 'error')
    if (f.vencimiento && f.vencimiento < f.fecha) return avisar('El vencimiento no puede ser anterior a la fecha de operación', 'error')
    setGuardando(true)
    const fila = {
      tipo: f.tipo, contraparte: f.contraparte.trim(), descripcion: f.descripcion.trim() || null,
      fecha: f.fecha, vencimiento: f.vencimiento || null, monto,
    }
    const { error } = f.id
      ? await supabase.from('cuentas').update(fila).eq('id', f.id)
      : await supabase.from('cuentas').insert(fila)
    setGuardando(false)
    if (error) return avisar(mensajeError(error), 'error')
    avisar(f.id ? 'Cuenta actualizada' : 'Cuenta creada')
    onGuardado()
  }

  return (
    <Modal titulo={f.id ? 'Editar cuenta' : 'Nueva cuenta'} onCerrar={onCerrar}>
      <form onSubmit={guardar} className="form">
        <div className="selector-tipo">
          <button type="button" disabled={tienePagos} className={f.tipo === 'cobrar' ? 'activo ingreso' : ''} onClick={() => set('tipo', 'cobrar')}>Por cobrar (me deben)</button>
          <button type="button" disabled={tienePagos} className={f.tipo === 'pagar' ? 'activo egreso' : ''} onClick={() => set('tipo', 'pagar')}>Por pagar (debo)</button>
        </div>
        <label className="campo"><span>{f.tipo === 'cobrar' ? 'Cliente' : 'Proveedor'}</span>
          <input value={f.contraparte} onChange={(e) => set('contraparte', e.target.value)} required autoFocus /></label>
        <label className="campo"><span>Descripción</span>
          <input value={f.descripcion} onChange={(e) => set('descripcion', e.target.value)} placeholder="Ej: 3 cajones de pollo" /></label>
        <div className="fila-campos">
          <label className="campo"><span>Fecha de operación</span>
            <input type="date" value={f.fecha} onChange={(e) => set('fecha', e.target.value)} required /></label>
          <label className="campo"><span>Vencimiento</span>
            <input type="date" value={f.vencimiento} onChange={(e) => set('vencimiento', e.target.value)} /></label>
        </div>
        <label className="campo"><span>Monto total ($)</span>
          <input type="number" inputMode="decimal" step="0.01" min="0.01" value={f.monto} onChange={(e) => set('monto', e.target.value)} required /></label>
        {tienePagos && <p className="nota">Ya tiene {pesos(inicial.pagado)} pagado: el monto no puede ser menor.</p>}
        <div className="modal-acciones">
          <button type="button" className="btn btn-secundario" onClick={onCerrar}>Cancelar</button>
          <button className="btn" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </form>
    </Modal>
  )
}

function FormPago({ cuenta, onCerrar, onGuardado }) {
  const { avisar } = useUi()
  const [f, setF] = useState({ fecha: hoyISO(), monto: String(cuenta.saldo), medio_pago: 'Efectivo', nota: '' })
  const [guardando, setGuardando] = useState(false)
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }))
  const esCobro = cuenta.tipo === 'cobrar'

  const guardar = async (e) => {
    e.preventDefault()
    const monto = Number(String(f.monto).replace(',', '.'))
    if (!(monto > 0)) return avisar('Ingresá un monto mayor a cero', 'error')
    if (monto > Number(cuenta.saldo) + 0.001) return avisar(`El monto supera el saldo (${pesos(cuenta.saldo)})`, 'error')
    setGuardando(true)
    const { error } = await supabase.from('pagos_cuenta').insert({
      cuenta_id: cuenta.id, fecha: f.fecha, monto, medio_pago: f.medio_pago, nota: f.nota.trim() || null,
    })
    setGuardando(false)
    if (error) return avisar(mensajeError(error), 'error')
    avisar(`${esCobro ? 'Cobro' : 'Pago'} registrado y cargado en Caja`)
    onGuardado()
  }

  return (
    <Modal titulo={`${esCobro ? 'Registrar cobro' : 'Registrar pago'} · ${cuenta.contraparte}`} onCerrar={onCerrar}>
      <form onSubmit={guardar} className="form">
        <div className="resumen-cuenta">
          <span>Monto: <strong>{pesos(cuenta.monto)}</strong></span>
          <span>Pagado: <strong>{pesos(cuenta.pagado)}</strong></span>
          <span>Saldo: <strong>{pesos(cuenta.saldo)}</strong></span>
        </div>
        <div className="fila-campos">
          <label className="campo"><span>Fecha</span>
            <input type="date" value={f.fecha} onChange={(e) => set('fecha', e.target.value)} required /></label>
          <label className="campo"><span>Monto ($)</span>
            <input type="number" inputMode="decimal" step="0.01" min="0.01" max={cuenta.saldo} value={f.monto} onChange={(e) => set('monto', e.target.value)} required autoFocus /></label>
        </div>
        <label className="campo"><span>Medio de pago</span>
          <select value={f.medio_pago} onChange={(e) => set('medio_pago', e.target.value)}>
            {MEDIOS_PAGO.map((m) => <option key={m}>{m}</option>)}
          </select></label>
        <label className="campo"><span>Nota</span>
          <input value={f.nota} onChange={(e) => set('nota', e.target.value)} placeholder="Opcional" /></label>
        <p className="nota">Se registrará automáticamente como {esCobro ? 'ingreso' : 'egreso'} en Caja. Podés cargar un pago parcial.</p>
        <div className="modal-acciones">
          <button type="button" className="btn btn-secundario" onClick={onCerrar}>Cancelar</button>
          <button className="btn" disabled={guardando}>{guardando ? 'Guardando…' : 'Registrar'}</button>
        </div>
      </form>
    </Modal>
  )
}

function ListaPagos({ cuenta, onCerrar, onCambio }) {
  const { esAdmin } = useAuth()
  const { confirmar, avisar } = useUi()
  const [pagos, setPagos] = useState(null)

  const cargar = useCallback(async () => {
    const { data, error } = await supabase.from('pagos_cuenta').select('*').eq('cuenta_id', cuenta.id).order('fecha')
    if (error) avisar(mensajeError(error), 'error')
    setPagos(data || [])
  }, [cuenta.id, avisar])

  useEffect(() => { cargar() }, [cargar])

  const borrar = async (p) => {
    if (!(await confirmar(`¿Borrar el ${cuenta.tipo === 'cobrar' ? 'cobro' : 'pago'} de ${pesos(p.monto)} del ${fecha(p.fecha)}? También se quitará de Caja.`))) return
    const { error } = await supabase.from('pagos_cuenta').delete().eq('id', p.id)
    if (error) return avisar(mensajeError(error), 'error')
    avisar('Pago borrado y quitado de Caja')
    cargar()
    onCambio()
  }

  const total = (pagos || []).reduce((s, p) => s + Number(p.monto), 0)

  return (
    <Modal titulo={`Pagos · ${cuenta.contraparte}`} onCerrar={onCerrar}>
      <div className="resumen-cuenta">
        <span>Monto: <strong>{pesos(cuenta.monto)}</strong></span>
        <span>Pagado: <strong>{pesos(total)}</strong></span>
        <span>Saldo: <strong>{pesos(Number(cuenta.monto) - total)}</strong></span>
      </div>
      {!pagos ? <Cargando /> : !pagos.length ? <Vacio texto="Todavía no hay pagos registrados." /> : (
        <table className="tabla compacta">
          <thead><tr><th>Fecha</th><th>Medio</th><th className="der">Monto</th><th></th></tr></thead>
          <tbody>
            {pagos.map((p) => (
              <tr key={p.id}>
                <td>{fecha(p.fecha)}{p.nota && <div className="mini">{p.nota}</div>}</td>
                <td>{p.medio_pago}</td>
                <td className="der">{pesos(p.monto)}</td>
                <td className="celda-acciones">{esAdmin && <button className="btn-icono" onClick={() => borrar(p)} title="Borrar">🗑️</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Modal>
  )
}
