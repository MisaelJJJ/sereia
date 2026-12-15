import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase, mensajeError } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useConfig } from '../context/ConfigContext'
import { useUi } from '../context/UiContext'
import { Modal, Cargando, Vacio } from '../components/Comunes'
import {
  DISENO_ORIGINAL, FUENTES, completarConfig, avisosContraste, variablesCSS, cargarFuente, validarImagen,
} from '../lib/tema'

const PESTANAS = ['Identidad', 'Colores', 'Tipografía', 'Fondo', 'Carrusel', 'Inicio de sesión', 'Usuarios']

const NOMBRES_COLOR = {
  principal: 'Principal', secundario: 'Secundario', botones: 'Botones',
  texto: 'Texto', menu: 'Menú', tarjetas: 'Tarjetas',
}

async function subirImagen(archivo, carpeta) {
  const ext = (archivo.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '')
  const ruta = `${carpeta}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
  const { error } = await supabase.storage.from('branding').upload(ruta, archivo, {
    cacheControl: '31536000', contentType: archivo.type, upsert: false,
  })
  if (error) throw error
  const { data } = supabase.storage.from('branding').getPublicUrl(ruta)
  return { url: data.publicUrl, ruta }
}

export default function Configuracion() {
  const { usuario } = useAuth()
  const { config, cargarConfig } = useConfig()
  const { confirmar, avisar } = useUi()
  const [pestana, setPestana] = useState('Identidad')
  const [borrador, setBorrador] = useState(config)
  const [guardando, setGuardando] = useState(false)

  useEffect(() => { setBorrador(config) }, [config])
  useEffect(() => { cargarFuente(borrador.fuente) }, [borrador.fuente])

  const cambios = JSON.stringify(borrador) !== JSON.stringify(config)
  const avisos = useMemo(() => avisosContraste(borrador.colores), [borrador.colores])

  const set = (ruta, valor) => {
    setBorrador((b) => {
      const copia = structuredClone(b)
      const partes = ruta.split('.')
      let obj = copia
      partes.slice(0, -1).forEach((p) => { obj = obj[p] })
      obj[partes.at(-1)] = valor
      return copia
    })
  }

  const guardar = async (datos = borrador) => {
    setGuardando(true)
    const { error } = await supabase.from('configuracion')
      .upsert({ id: 1, data: datos, updated_at: new Date().toISOString(), updated_by: usuario.id })
    setGuardando(false)
    if (error) return avisar(mensajeError(error), 'error')
    await cargarConfig()
    avisar('Cambios guardados: ya se ven en todos los dispositivos')
  }

  const restaurar = async () => {
    if (!(await confirmar('Se volverá al diseño original (colores, fuente, fondo, logo y textos). Las imágenes del carrusel no se borran. ¿Continuar?', { titulo: 'Restaurar diseño original', textoAceptar: 'Restaurar' }))) return
    const original = completarConfig(DISENO_ORIGINAL)
    setBorrador(original)
    guardar(original)
  }

  const imagen = async (e, clase, carpeta, ruta) => {
    const archivo = e.target.files?.[0]
    e.target.value = ''
    if (!archivo) return
    const problema = validarImagen(archivo, clase)
    if (problema) return avisar(problema, 'error')
    try {
      const { url } = await subirImagen(archivo, carpeta)
      set(ruta, url)
      avisar('Imagen subida. Tocá “Guardar cambios” para aplicarla.')
    } catch (err) {
      avisar(mensajeError(err), 'error')
    }
  }

  return (
    <div className="pagina">
      <div className="pagina-cabecera">
        <h1>Configuración</h1>
        {pestana !== 'Usuarios' && pestana !== 'Carrusel' && (
          <div className="acciones">
            <button className="btn btn-secundario" onClick={restaurar} disabled={guardando}>Restaurar diseño original</button>
            <button className="btn btn-secundario" onClick={() => setBorrador(config)} disabled={!cambios || guardando}>Descartar</button>
            <button className="btn" onClick={() => guardar()} disabled={!cambios || guardando}>{guardando ? 'Guardando…' : 'Guardar cambios'}</button>
          </div>
        )}
      </div>

      <div className="pestanas desplazable">
        {PESTANAS.map((p) => <button key={p} className={pestana === p ? 'activo' : ''} onClick={() => setPestana(p)}>{p}</button>)}
      </div>

      {pestana === 'Usuarios' ? <Usuarios /> : pestana === 'Carrusel' ? <AdminCarrusel borrador={borrador} set={set} guardar={guardar} cambios={cambios} /> : (
        <div className="config-grilla">
          <div className="tarjeta form">
            {pestana === 'Identidad' && (
              <>
                <label className="campo"><span>Nombre del negocio</span>
                  <input value={borrador.nombre} maxLength={40} onChange={(e) => set('nombre', e.target.value)} /></label>
                <CampoImagen titulo="Logo" ayuda="PNG, JPG, WEBP o SVG · máx. 1 MB" url={borrador.logo_url}
                  onElegir={(e) => imagen(e, 'logo', 'logo', 'logo_url')} onQuitar={() => set('logo_url', '')} />
                <CampoImagen titulo="Favicon (ícono de la pestaña)" ayuda="PNG, SVG o ICO · máx. 200 KB · ideal cuadrado" url={borrador.favicon_url}
                  onElegir={(e) => imagen(e, 'favicon', 'favicon', 'favicon_url')} onQuitar={() => set('favicon_url', '')} chico />
              </>
            )}

            {pestana === 'Colores' && (
              <>
                <div className="grilla-colores">
                  {Object.keys(NOMBRES_COLOR).map((k) => (
                    <label key={k} className="campo-color">
                      <input type="color" value={borrador.colores[k]} onChange={(e) => set(`colores.${k}`, e.target.value)} />
                      <span>{NOMBRES_COLOR[k]}<small>{borrador.colores[k]}</small></span>
                    </label>
                  ))}
                </div>
                {avisos.length > 0 && (
                  <div className="advertencia">
                    <strong>⚠ Atención con la lectura</strong>
                    <ul>{avisos.map((a) => <li key={a}>{a}</li>)}</ul>
                  </div>
                )}
              </>
            )}

            {pestana === 'Tipografía' && (
              <>
                <label className="campo"><span>Fuente</span>
                  <select value={borrador.fuente} onChange={(e) => set('fuente', e.target.value)}>
                    {FUENTES.map((f) => <option key={f} value={f}>{f}</option>)}
                  </select></label>
                <div className="campo"><span>Tamaño de letra</span>
                  <div className="selector-tipo">
                    {['chico', 'mediano', 'grande'].map((t) => (
                      <button key={t} type="button" className={borrador.tamano === t ? 'activo ingreso' : ''} onClick={() => set('tamano', t)}>
                        {t.charAt(0).toUpperCase() + t.slice(1)}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {pestana === 'Fondo' && (
              <>
                <div className="campo"><span>Tipo de fondo</span>
                  <div className="selector-tipo">
                    {[['solido', 'Color sólido'], ['degradado', 'Degradado'], ['imagen', 'Imagen']].map(([v, t]) => (
                      <button key={v} type="button" className={borrador.fondo.tipo === v ? 'activo ingreso' : ''} onClick={() => set('fondo.tipo', v)}>{t}</button>
                    ))}
                  </div>
                </div>
                {borrador.fondo.tipo !== 'imagen' && (
                  <div className="grilla-colores">
                    <label className="campo-color"><input type="color" value={borrador.fondo.color} onChange={(e) => set('fondo.color', e.target.value)} />
                      <span>{borrador.fondo.tipo === 'degradado' ? 'Color inicial' : 'Color'}</span></label>
                    {borrador.fondo.tipo === 'degradado' && (
                      <label className="campo-color"><input type="color" value={borrador.fondo.color2} onChange={(e) => set('fondo.color2', e.target.value)} />
                        <span>Color final</span></label>
                    )}
                  </div>
                )}
                {borrador.fondo.tipo === 'degradado' && (
                  <label className="campo"><span>Dirección: {borrador.fondo.angulo}°</span>
                    <input type="range" min="0" max="360" step="15" value={borrador.fondo.angulo} onChange={(e) => set('fondo.angulo', Number(e.target.value))} /></label>
                )}
                {borrador.fondo.tipo === 'imagen' && (
                  <CampoImagen titulo="Imagen de fondo" ayuda="PNG, JPG o WEBP · máx. 3 MB" url={borrador.fondo.imagen_url}
                    onElegir={(e) => imagen(e, 'fondo', 'fondo', 'fondo.imagen_url')} onQuitar={() => set('fondo.imagen_url', '')} />
                )}
                <label className="campo"><span>Opacidad del fondo: {borrador.fondo.opacidad}%</span>
                  <input type="range" min="10" max="100" step="5" value={borrador.fondo.opacidad} onChange={(e) => set('fondo.opacidad', Number(e.target.value))} /></label>
              </>
            )}

            {pestana === 'Inicio de sesión' && (
              <>
                <CampoImagen titulo="Imagen de fondo del inicio de sesión" ayuda="PNG, JPG o WEBP · máx. 3 MB" url={borrador.login.imagen_url}
                  onElegir={(e) => imagen(e, 'fondo', 'login', 'login.imagen_url')} onQuitar={() => set('login.imagen_url', '')} />
                <label className="campo"><span>Mensaje de bienvenida</span>
                  <textarea rows={3} maxLength={200} value={borrador.login.mensaje} onChange={(e) => set('login.mensaje', e.target.value)} /></label>
              </>
            )}
          </div>

          <VistaPrevia cfg={borrador} pestana={pestana} />
        </div>
      )}
      {cambios && pestana !== 'Usuarios' && <div className="barra-cambios">Tenés cambios sin guardar</div>}
    </div>
  )
}

function CampoImagen({ titulo, ayuda, url, onElegir, onQuitar, chico }) {
  return (
    <div className="campo">
      <span>{titulo}</span>
      <div className="campo-imagen">
        {url ? <img src={url} alt="" className={chico ? 'chico' : ''} /> : <div className={`sin-imagen ${chico ? 'chico' : ''}`}>Sin imagen</div>}
        <div className="campo-imagen-acciones">
          <label className="btn btn-secundario btn-chico">
            Elegir imagen<input type="file" accept="image/*" hidden onChange={onElegir} />
          </label>
          {url && <button type="button" className="btn btn-secundario btn-chico" onClick={onQuitar}>Quitar</button>}
          <small>{ayuda}</small>
        </div>
      </div>
    </div>
  )
}

function VistaPrevia({ cfg, pestana }) {
  const estilo = variablesCSS(cfg)
  if (pestana === 'Inicio de sesión') {
    return (
      <div className="tarjeta vista-previa-envoltura">
        <h3>Vista previa</h3>
        <div className="vista-previa vp-login" style={{ ...estilo, backgroundImage: cfg.login.imagen_url ? `url("${cfg.login.imagen_url}")` : undefined }}>
          <div className="vp-login-caja">
            {cfg.logo_url ? <img src={cfg.logo_url} alt="" /> : <span className="marca-inicial">{cfg.nombre.charAt(0)}</span>}
            <strong>{cfg.nombre}</strong>
            <p>{cfg.login.mensaje}</p>
            <div className="vp-input" /><div className="vp-input" />
            <div className="vp-boton">Ingresar</div>
          </div>
        </div>
      </div>
    )
  }
  return (
    <div className="tarjeta vista-previa-envoltura">
      <h3>Vista previa</h3>
      <div className="vista-previa" style={estilo}>
        <div className="vp-fondo" />
        <div className="vp-menu">
          <div className="marca">{cfg.logo_url ? <img src={cfg.logo_url} alt="" /> : <span className="marca-inicial">{cfg.nombre.charAt(0)}</span>}<span>{cfg.nombre}</span></div>
          <div className="vp-item activo">📊 Panel</div>
          <div className="vp-item">💵 Caja</div>
          <div className="vp-item">📒 Cuentas</div>
        </div>
        <div className="vp-contenido">
          <h2>Panel</h2>
          <div className="vp-kpis">
            <div className="kpi kpi-principal"><span className="kpi-titulo">Saldo de caja</span><strong className="kpi-valor">$ 1.250.000,00</strong></div>
            <div className="kpi"><span className="kpi-titulo">Por cobrar</span><strong className="kpi-valor">$ 380.500,00</strong><span className="kpi-detalle" style={{ color: 'var(--color-secundario)' }}>3 vencidas</span></div>
          </div>
          <p>Así se ve el texto normal de la aplicación.</p>
          <button className="btn" type="button">Botón de ejemplo</button>
        </div>
      </div>
    </div>
  )
}

// ---------- Carrusel ----------
function AdminCarrusel({ borrador, set, guardar, cambios }) {
  const { carrusel, cargarCarrusel } = useConfig()
  const { confirmar, avisar } = useUi()
  const [subiendo, setSubiendo] = useState(false)
  const [editando, setEditando] = useState(null)

  const subir = async (e) => {
    const archivos = Array.from(e.target.files || [])
    e.target.value = ''
    if (!archivos.length) return
    setSubiendo(true)
    let orden = carrusel.reduce((m, i) => Math.max(m, i.orden), 0)
    for (const archivo of archivos) {
      const problema = validarImagen(archivo, 'carrusel')
      if (problema) { avisar(`${archivo.name}: ${problema}`, 'error'); continue }
      try {
        const { url, ruta } = await subirImagen(archivo, 'carrusel')
        orden += 1
        const { error } = await supabase.from('carrusel').insert({ imagen_url: url, imagen_path: ruta, orden, visible: true })
        if (error) throw error
      } catch (err) {
        avisar(mensajeError(err), 'error')
      }
    }
    setSubiendo(false)
    cargarCarrusel()
  }

  const mover = async (i, dir) => {
    const j = i + dir
    if (j < 0 || j >= carrusel.length) return
    const a = carrusel[i]
    const b = carrusel[j]
    // Reasigna el orden de toda la lista para evitar empates
    const lista = [...carrusel]
    lista[i] = b
    lista[j] = a
    const res = await Promise.all(lista.map((img, idx) => supabase.from('carrusel').update({ orden: idx + 1 }).eq('id', img.id)))
    const err = res.find((r) => r.error)
    if (err) avisar(mensajeError(err.error), 'error')
    cargarCarrusel()
  }

  const alternar = async (img) => {
    const { error } = await supabase.from('carrusel').update({ visible: !img.visible }).eq('id', img.id)
    if (error) return avisar(mensajeError(error), 'error')
    cargarCarrusel()
  }

  const borrar = async (img) => {
    if (!(await confirmar('¿Borrar esta imagen del carrusel?'))) return
    const { error } = await supabase.from('carrusel').delete().eq('id', img.id)
    if (error) return avisar(mensajeError(error), 'error')
    if (img.imagen_path) await supabase.storage.from('branding').remove([img.imagen_path])
    avisar('Imagen borrada')
    cargarCarrusel()
  }

  return (
    <div className="tarjeta form">
      <div className="fila-campos alinear">
        <label className="check">
          <input type="checkbox" checked={borrador.carrusel.activo} onChange={(e) => set('carrusel.activo', e.target.checked)} />
          Mostrar carrusel (arriba del Panel; para Empleados, arriba de Caja)
        </label>
        <label className="campo"><span>Cambiar cada (segundos)</span>
          <input type="number" min="2" max="60" value={borrador.carrusel.segundos} onChange={(e) => set('carrusel.segundos', Math.min(60, Math.max(2, Number(e.target.value) || 5)))} /></label>
        <button className="btn" onClick={() => guardar()} disabled={!cambios}>Guardar ajustes</button>
      </div>

      <label className={`btn ${subiendo ? 'deshabilitado' : ''}`}>
        {subiendo ? 'Subiendo…' : '+ Subir imágenes'}
        <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple hidden onChange={subir} disabled={subiendo} />
      </label>
      <small className="nota">PNG, JPG, WEBP o GIF · máx. 3 MB cada una · ideal horizontal (1600×500).</small>

      {!carrusel.length ? <Vacio texto="Todavía no hay imágenes en el carrusel." /> : (
        <ul className="lista-carrusel">
          {carrusel.map((img, i) => (
            <li key={img.id} className={img.visible ? '' : 'oculta'}>
              <img src={img.imagen_url} alt="" />
              <div className="lista-carrusel-info">
                <strong>{img.titulo || 'Sin título'}</strong>
                <span className="mini">{img.texto || 'Sin texto'}</span>
                {!img.visible && <span className="etiqueta alerta">Oculta</span>}
              </div>
              <div className="celda-acciones">
                <button className="btn-icono" onClick={() => mover(i, -1)} disabled={i === 0} title="Subir">⬆️</button>
                <button className="btn-icono" onClick={() => mover(i, 1)} disabled={i === carrusel.length - 1} title="Bajar">⬇️</button>
                <button className="btn-icono" onClick={() => setEditando(img)} title="Título y texto">✏️</button>
                <button className="btn-icono" onClick={() => alternar(img)} title={img.visible ? 'Ocultar' : 'Mostrar'}>{img.visible ? '🙈' : '👁️'}</button>
                <button className="btn-icono" onClick={() => borrar(img)} title="Borrar">🗑️</button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {editando && (
        <TextoCarrusel img={editando} onCerrar={() => setEditando(null)} onGuardado={() => { setEditando(null); cargarCarrusel() }} />
      )}
    </div>
  )
}

function TextoCarrusel({ img, onCerrar, onGuardado }) {
  const { avisar } = useUi()
  const [titulo, setTitulo] = useState(img.titulo || '')
  const [texto, setTexto] = useState(img.texto || '')
  const guardar = async (e) => {
    e.preventDefault()
    const { error } = await supabase.from('carrusel').update({ titulo: titulo.trim() || null, texto: texto.trim() || null }).eq('id', img.id)
    if (error) return avisar(mensajeError(error), 'error')
    onGuardado()
  }
  return (
    <Modal titulo="Título y texto de la imagen" onCerrar={onCerrar}>
      <form className="form" onSubmit={guardar}>
        <img src={img.imagen_url} alt="" className="previa-carrusel" />
        <label className="campo"><span>Título</span><input value={titulo} maxLength={60} onChange={(e) => setTitulo(e.target.value)} /></label>
        <label className="campo"><span>Texto</span><textarea rows={2} maxLength={160} value={texto} onChange={(e) => setTexto(e.target.value)} /></label>
        <div className="modal-acciones">
          <button type="button" className="btn btn-secundario" onClick={onCerrar}>Cancelar</button>
          <button className="btn">Guardar</button>
        </div>
      </form>
    </Modal>
  )
}

// ---------- Usuarios ----------
function Usuarios() {
  const { usuario } = useAuth()
  const { confirmar, avisar } = useUi()
  const [lista, setLista] = useState(null)
  const [creando, setCreando] = useState(false)
  const [claveDe, setClaveDe] = useState(null)

  const cargar = useCallback(async () => {
    const { data, error } = await supabase.from('profiles').select('*').order('created_at')
    if (error) avisar(mensajeError(error), 'error')
    setLista(data || [])
  }, [avisar])

  useEffect(() => { cargar() }, [cargar])

  const actualizar = async (p, cambios, mensaje) => {
    const { error } = await supabase.from('profiles').update(cambios).eq('id', p.id)
    if (error) return avisar(mensajeError(error), 'error')
    avisar(mensaje)
    cargar()
  }

  const cambiarActivo = async (p) => {
    if (p.activo && !(await confirmar(`¿Desactivar a ${p.nombre || p.email}? No podrá entrar a la app hasta que lo vuelvas a activar.`, { titulo: 'Desactivar usuario', textoAceptar: 'Desactivar' }))) return
    actualizar(p, { activo: !p.activo }, p.activo ? 'Usuario desactivado' : 'Usuario activado')
  }

  return (
    <div className="tarjeta">
      <div className="tarjeta-cabecera">
        <h2>Usuarios</h2>
        <button className="btn" onClick={() => setCreando(true)}>+ Nuevo usuario</button>
      </div>
      {!lista ? <Cargando /> : (
        <div className="tabla-envoltura">
          <table className="tabla">
            <thead><tr><th>Nombre</th><th>Email</th><th>Rol</th><th>Estado</th><th></th></tr></thead>
            <tbody>
              {lista.map((p) => {
                const yo = p.id === usuario.id
                return (
                  <tr key={p.id}>
                    <td data-label="Nombre">{p.nombre}{yo && <span className="mini"> (vos)</span>}</td>
                    <td data-label="Email">{p.email}</td>
                    <td data-label="Rol">
                      <select value={p.rol} disabled={yo} onChange={(e) => actualizar(p, { rol: e.target.value }, 'Rol actualizado')}>
                        <option value="admin">Administrador</option>
                        <option value="empleado">Empleado</option>
                      </select>
                    </td>
                    <td data-label="Estado"><span className={`etiqueta ${p.activo ? 'ingreso' : 'egreso'}`}>{p.activo ? 'Activo' : 'Desactivado'}</span></td>
                    <td className="celda-acciones">
                      <button className="btn btn-secundario btn-chico" onClick={() => setClaveDe(p)}>Contraseña</button>
                      {!yo && <button className="btn btn-secundario btn-chico" onClick={() => cambiarActivo(p)}>{p.activo ? 'Desactivar' : 'Activar'}</button>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="nota">No hay registro público: solo el Administrador crea usuarios. Para quitar el acceso a alguien, desactivalo.</p>
      {creando && <FormUsuario onCerrar={() => setCreando(false)} onGuardado={() => { setCreando(false); cargar() }} />}
      {claveDe && <FormClave perfil={claveDe} onCerrar={() => setClaveDe(null)} />}
    </div>
  )
}

async function llamarFuncion(body) {
  const { data, error } = await supabase.functions.invoke('gestionar-usuarios', { body })
  if (error) {
    let msg = error.message
    try {
      const det = await error.context?.json?.()
      if (det?.error) msg = det.error
    } catch { /* sin detalle */ }
    if (/Failed to send|not found|404/i.test(msg)) msg = 'La función "gestionar-usuarios" no está publicada en Supabase. Mirá el paso 4 del README.'
    throw new Error(msg)
  }
  if (data?.error) throw new Error(data.error)
  return data
}

function FormUsuario({ onCerrar, onGuardado }) {
  const { avisar } = useUi()
  const [f, setF] = useState({ nombre: '', email: '', password: '', rol: 'empleado' })
  const [guardando, setGuardando] = useState(false)
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }))

  const guardar = async (e) => {
    e.preventDefault()
    if (f.password.length < 8) return avisar('La contraseña debe tener al menos 8 caracteres', 'error')
    setGuardando(true)
    try {
      await llamarFuncion({ accion: 'crear', ...f })
      avisar('Usuario creado. Ya puede iniciar sesión.')
      onGuardado()
    } catch (err) {
      avisar(err.message, 'error')
    }
    setGuardando(false)
  }

  return (
    <Modal titulo="Nuevo usuario" onCerrar={onCerrar}>
      <form className="form" onSubmit={guardar}>
        <label className="campo"><span>Nombre</span><input value={f.nombre} onChange={(e) => set('nombre', e.target.value)} required autoFocus /></label>
        <label className="campo"><span>Email</span><input type="email" value={f.email} onChange={(e) => set('email', e.target.value)} required /></label>
        <label className="campo"><span>Contraseña inicial (mín. 8 caracteres)</span>
          <input type="text" value={f.password} onChange={(e) => set('password', e.target.value)} required minLength={8} autoComplete="new-password" /></label>
        <label className="campo"><span>Rol</span>
          <select value={f.rol} onChange={(e) => set('rol', e.target.value)}>
            <option value="empleado">Empleado</option>
            <option value="admin">Administrador</option>
          </select></label>
        <div className="modal-acciones">
          <button type="button" className="btn btn-secundario" onClick={onCerrar}>Cancelar</button>
          <button className="btn" disabled={guardando}>{guardando ? 'Creando…' : 'Crear usuario'}</button>
        </div>
      </form>
    </Modal>
  )
}

function FormClave({ perfil, onCerrar }) {
  const { avisar } = useUi()
  const [clave, setClave] = useState('')
  const [guardando, setGuardando] = useState(false)
  const guardar = async (e) => {
    e.preventDefault()
    if (clave.length < 8) return avisar('La contraseña debe tener al menos 8 caracteres', 'error')
    setGuardando(true)
    try {
      await llamarFuncion({ accion: 'cambiar_password', id: perfil.id, password: clave })
      avisar('Contraseña actualizada')
      onCerrar()
    } catch (err) {
      avisar(err.message, 'error')
    }
    setGuardando(false)
  }
  return (
    <Modal titulo={`Nueva contraseña · ${perfil.nombre || perfil.email}`} onCerrar={onCerrar}>
      <form className="form" onSubmit={guardar}>
        <label className="campo"><span>Nueva contraseña (mín. 8 caracteres)</span>
          <input type="text" value={clave} onChange={(e) => setClave(e.target.value)} required minLength={8} autoFocus autoComplete="new-password" /></label>
        <div className="modal-acciones">
          <button type="button" className="btn btn-secundario" onClick={onCerrar}>Cancelar</button>
          <button className="btn" disabled={guardando}>Guardar</button>
        </div>
      </form>
    </Modal>
  )
}
