import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase, traerTodo, mensajeError } from '../lib/supabase'
import { useConfig } from '../context/ConfigContext'
import { useUi } from '../context/UiContext'
import { FiltroMes, Tarjeta, Cargando, Carrusel } from '../components/Comunes'
import { pesos, mesActual, rangoMes, nombreMes, numero } from '../lib/formato'
import { alertasDeProducto } from './Stock'

export default function Panel() {
  const { config, carrusel } = useConfig()
  const { avisar } = useUi()
  const [mes, setMes] = useState(mesActual())
  const [datos, setDatos] = useState(null)

  const cargar = useCallback(async () => {
    try {
      const { desde, hasta } = rangoMes(mes)
      const [{ data: res, error: e1 }, cuentas, { data: stock, error: e2 }] = await Promise.all([
        supabase.rpc('resumen_caja', { p_desde: desde, p_hasta: hasta }),
        traerTodo(() => {
          let q = supabase.from('cuentas_saldo').select('tipo, saldo, estado, fecha').gt('saldo', 0)
          if (desde) q = q.gte('fecha', desde).lt('fecha', hasta)
          return q
        }),
        supabase.from('stock_productos').select('*').order('nombre'),
      ])
      if (e1) throw e1
      if (e2) throw e2
      const r = res?.[0] || { ingresos: 0, egresos: 0, saldo_total: 0 }
      const suma = (tipo) => cuentas.filter((c) => c.tipo === tipo).reduce((s, c) => s + Number(c.saldo), 0)
      setDatos({
        ingresos: Number(r.ingresos),
        egresos: Number(r.egresos),
        saldo: Number(r.saldo_total),
        porCobrar: suma('cobrar'),
        porPagar: suma('pagar'),
        vencidasCobrar: cuentas.filter((c) => c.tipo === 'cobrar' && c.estado === 'vencida').length,
        vencidasPagar: cuentas.filter((c) => c.tipo === 'pagar' && c.estado === 'vencida').length,
        alertas: (stock || []).map((p) => ({ ...p, alertas: alertasDeProducto(p) })).filter((p) => p.alertas.length),
      })
    } catch (e) {
      avisar(mensajeError(e), 'error')
    }
  }, [mes, avisar])

  useEffect(() => { cargar() }, [cargar])

  return (
    <div className="pagina">
      {config.carrusel.activo && <Carrusel imagenes={carrusel} segundos={config.carrusel.segundos} />}

      <div className="pagina-cabecera">
        <h1>Panel</h1>
        <div className="acciones"><FiltroMes valor={mes} onCambiar={setMes} /></div>
      </div>

      {!datos ? <Cargando /> : (
        <>
          <div className="kpis">
            <Tarjeta titulo={`Ingresos · ${nombreMes(mes)}`} valor={pesos(datos.ingresos)} tono="verde" />
            <Tarjeta titulo={`Egresos · ${nombreMes(mes)}`} valor={pesos(datos.egresos)} tono="rojo" />
            <Tarjeta titulo="Resultado del período" valor={pesos(datos.ingresos - datos.egresos)} tono={datos.ingresos - datos.egresos >= 0 ? 'verde' : 'rojo'} />
            <Tarjeta titulo="Saldo de caja (acumulado)" valor={pesos(datos.saldo)} tono="principal" />
            <Tarjeta titulo="Total por cobrar" valor={pesos(datos.porCobrar)} detalle={datos.vencidasCobrar ? `${datos.vencidasCobrar} vencidas` : 'Sin vencidas'} tono="verde" />
            <Tarjeta titulo="Total por pagar" valor={pesos(datos.porPagar)} detalle={datos.vencidasPagar ? `${datos.vencidasPagar} vencidas` : 'Sin vencidas'} tono="rojo" />
          </div>

          <div className="tarjeta">
            <div className="tarjeta-cabecera">
              <h2>Alertas de stock</h2>
              <Link to="/stock" className="enlace">Ver stock →</Link>
            </div>
            {!datos.alertas.length ? <p className="ok-texto">✔ Todo en orden: sin productos en el mínimo ni por vencer.</p> : (
              <ul className="lista-alertas">
                {datos.alertas.map((p) => (
                  <li key={p.id}>
                    <strong>{p.nombre}</strong> — {numero(p.cantidad)} {p.unidad}
                    {p.alertas.map((a) => <span key={a.tipo} className={`etiqueta ${a.tipo === 'minimo' ? 'alerta' : 'egreso'}`}>{a.texto}</span>)}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  )
}
