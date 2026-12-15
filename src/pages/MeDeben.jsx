import { useEffect, useMemo, useState } from 'react'
import { supabase, traerTodo, mensajeError } from '../lib/supabase'
import { useUi } from '../context/UiContext'
import { Cargando, Vacio, Tarjeta } from '../components/Comunes'
import { pesos, fecha, nombreMes } from '../lib/formato'

export default function MeDeben() {
  const { avisar } = useUi()
  const [cuentas, setCuentas] = useState(null)
  const [mesAbierto, setMesAbierto] = useState(null)

  useEffect(() => {
    traerTodo(() => supabase.from('cuentas_saldo').select('*').eq('tipo', 'cobrar').gt('saldo', 0).order('fecha'))
      .then(setCuentas)
      .catch((e) => { avisar(mensajeError(e), 'error'); setCuentas([]) })
  }, [avisar])

  // Agrupa por mes de la operación
  const meses = useMemo(() => {
    const grupos = {}
    for (const c of cuentas || []) {
      const ym = c.fecha.slice(0, 7)
      grupos[ym] ??= { ym, total: 0, cantidad: 0, cuentas: [] }
      grupos[ym].total += Number(c.saldo)
      grupos[ym].cantidad += 1
      grupos[ym].cuentas.push(c)
    }
    return Object.values(grupos).sort((a, b) => b.ym.localeCompare(a.ym))
  }, [cuentas])

  const totalGeneral = meses.reduce((s, m) => s + m.total, 0)

  if (!cuentas) return <div className="pagina"><Cargando /></div>

  return (
    <div className="pagina">
      <div className="pagina-cabecera"><h1>Me deben por mes</h1></div>
      <div className="kpis">
        <Tarjeta titulo="Total pendiente de cobro" valor={pesos(totalGeneral)} detalle={`${cuentas.length} cuentas · ${meses.length} meses`} tono="verde" />
      </div>

      {!meses.length ? <div className="tarjeta"><Vacio texto="¡No hay cobros pendientes!" /></div> : (
        <div className="lista-meses">
          {meses.map((m) => (
            <div key={m.ym} className={`tarjeta mes ${mesAbierto === m.ym ? 'abierto' : ''}`}>
              <button className="mes-cabecera" onClick={() => setMesAbierto(mesAbierto === m.ym ? null : m.ym)} aria-expanded={mesAbierto === m.ym}>
                <span>
                  <strong>{nombreMes(m.ym)}</strong>
                  <span className="mini"> · {m.cantidad} {m.cantidad === 1 ? 'cuenta' : 'cuentas'}</span>
                </span>
                <span className="mes-total">{pesos(m.total)} <span className="flecha">{mesAbierto === m.ym ? '▲' : '▼'}</span></span>
              </button>
              {mesAbierto === m.ym && <DetalleMes cuentas={m.cuentas} />}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function DetalleMes({ cuentas }) {
  // Agrupa por cliente
  const clientes = {}
  for (const c of cuentas) {
    const k = c.contraparte.trim().toLowerCase()
    clientes[k] ??= { nombre: c.contraparte, filas: [], saldo: 0 }
    clientes[k].filas.push(c)
    clientes[k].saldo += Number(c.saldo)
  }
  const lista = Object.values(clientes).sort((a, b) => b.saldo - a.saldo)

  return (
    <div className="tabla-envoltura">
      <table className="tabla">
        <thead><tr><th>Cliente</th><th>Fecha</th><th className="der">Monto</th><th className="der">Pagado</th><th className="der">Saldo</th></tr></thead>
        <tbody>
          {lista.map((cl) => cl.filas.map((c, i) => (
            <tr key={c.id} className={i === 0 ? 'inicio-grupo' : ''}>
              <td data-label="Cliente">{i === 0 ? <strong>{cl.nombre}</strong> : ''}{c.descripcion && <div className="mini">{c.descripcion}</div>}</td>
              <td data-label="Fecha">{fecha(c.fecha)}{c.estado === 'vencida' && <span className="etiqueta egreso">Vencida</span>}</td>
              <td data-label="Monto" className="der">{pesos(c.monto)}</td>
              <td data-label="Pagado" className="der">{pesos(c.pagado)}</td>
              <td data-label="Saldo" className="der"><strong>{pesos(c.saldo)}</strong></td>
            </tr>
          )).concat(cl.filas.length > 1 ? [
            <tr key={`${cl.nombre}-sub`} className="subtotal">
              <td colSpan={4}>Subtotal {cl.nombre}</td>
              <td className="der"><strong>{pesos(cl.saldo)}</strong></td>
            </tr>,
          ] : []))}
        </tbody>
      </table>
    </div>
  )
}
