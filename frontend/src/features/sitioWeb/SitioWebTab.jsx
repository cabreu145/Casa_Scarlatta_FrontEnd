import { useCallback, useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { ExternalLink, RotateCcw } from 'lucide-react'
import { CONFIG_DEFAULTS } from '@/stores/configuracionStore'
import {
  createDefaultFlowConfig,
  createDefaultFooterConfig,
  createDefaultSuetConfig,
  createDefaultTerminosConfig,
  createDefaultYogaConfig,
} from '@/constants/siteConfigurationDefaults'
import PageContentEditor from '@/components/admin/site/PageContentEditor'
import FooterEditor from '@/components/admin/site/FooterEditor'
import TerminosEditor from '@/components/admin/site/TerminosEditor'
import { CONTENIDO_DEFAULTS, contenidoDePagina } from './contenidoSitio'
import { PAGINAS_SITIO } from './sitioWebSchema'
import {
  BloquePlegable,
  CampoImagen,
  CampoListaMedia,
  CampoSlidesHero,
  CampoTexto,
  CampoTextoLargo,
} from './CamposSitio'
import styles from './SitioWeb.module.css'

const MENSAJES_ERROR = {
  SITE_CONFIG_MAX_HERO_SLIDES_EXCEEDED: 'El banner de Inicio admite máximo 6 fotos o videos.',
  SITE_CONFIG_MAX_NOSOTROS_ITEMS_EXCEEDED: 'El carrusel de Nosotros admite máximo 8 fotos o videos.',
  SITE_MEDIA_INVALID_TYPE: 'Formato no permitido. Usa JPG, PNG o WEBP.',
  SITE_MEDIA_TOO_LARGE: 'El archivo es demasiado pesado. Usa uno más ligero.',
  SITE_VIDEO_UPLOAD_NOT_SUPPORTED: 'No se pudo subir el video. Prueba con un MP4 más ligero o usa un video de YouTube.',
  SITE_CONFIG_INVALID_INSTAGRAM_URL: 'El enlace de Instagram debe empezar con https://',
  SITE_CONFIG_INVALID_WHATSAPP: 'El número de WhatsApp debe llevar solo números (con lada del país).',
}

function mensajeError(error, respaldo) {
  return MENSAJES_ERROR[error?.code] ?? error?.message ?? respaldo
}

const PAGINAS_EDITOR = {
  suet: { titulo: 'Stryde X', defaults: createDefaultSuetConfig },
  flow: { titulo: 'Slow', defaults: createDefaultFlowConfig },
  yoga: { titulo: 'Yoga', defaults: createDefaultYogaConfig },
}

function clonar(valor) {
  if (valor === undefined) return undefined
  if (typeof structuredClone === 'function') return structuredClone(valor)
  return JSON.parse(JSON.stringify(valor))
}

function leer(objeto, path) {
  return path.reduce((actual, llave) => (actual == null ? undefined : actual[llave]), objeto)
}

function escribir(objeto, path, valor) {
  const [llave, ...resto] = path
  const base = objeto && typeof objeto === 'object' ? objeto : {}
  if (!resto.length) return { ...base, [llave]: valor }
  return { ...base, [llave]: escribir(base[llave], resto, valor) }
}

/** Borrador editable: toda la configuración + contenido de Inicio/Nosotros/Contacto ya unido con sus predeterminados. */
function construirBorrador(config = {}) {
  const borrador = clonar(config) ?? {}
  borrador.pages = {
    ...(borrador.pages ?? {}),
    inicio: contenidoDePagina(config, 'inicio'),
    nosotros: contenidoDePagina(config, 'nosotros'),
    contacto: contenidoDePagina(config, 'contacto'),
    terminos: borrador.pages?.terminos ?? createDefaultTerminosConfig(),
  }
  borrador.footer = borrador.footer ?? createDefaultFooterConfig()
  return borrador
}

/** Llaves que pertenecen a una página del editor: { guarda: [...primer nivel], paginas: [...pages.*] } */
function llavesDe(pagina) {
  if (pagina.editorPagina) return { guarda: [], paginas: [pagina.editorPagina] }
  return { guarda: pagina.guarda ?? [], paginas: pagina.paginas ?? [] }
}

/** Copia en `destino` solo lo que le pertenece a la página `pagina` desde `origen`. */
function copiarPagina(destino, origen, pagina) {
  const { guarda, paginas } = llavesDe(pagina)
  const resultado = { ...destino, pages: { ...(destino.pages ?? {}) } }
  guarda.forEach((llave) => { resultado[llave] = clonar(origen[llave]) })
  paginas.forEach((llave) => { resultado.pages[llave] = clonar(origen.pages?.[llave]) })
  return resultado
}

/** Valores predeterminados de una página (el formulario se llena; se publica hasta «Guardar»). */
function predeterminadosDe(pagina, borradorActual) {
  if (pagina.editorPagina) {
    return { pages: { [pagina.editorPagina]: PAGINAS_EDITOR[pagina.editorPagina].defaults() } }
  }
  if (pagina.id === 'inicio') {
    return {
      carouselHero: clonar(CONFIG_DEFAULTS.carouselHero),
      imagenStryde: CONFIG_DEFAULTS.imagenStryde,
      imagenSlow: CONFIG_DEFAULTS.imagenSlow,
      imagenCoachesBanner: CONFIG_DEFAULTS.imagenCoachesBanner,
      pages: { inicio: clonar(CONTENIDO_DEFAULTS.inicio) },
    }
  }
  if (pagina.id === 'nosotros') {
    return {
      carouselNosotros: clonar(CONFIG_DEFAULTS.carouselNosotros),
      nosotrosTexto1: CONFIG_DEFAULTS.nosotrosTexto1,
      nosotrosTexto2: CONFIG_DEFAULTS.nosotrosTexto2,
      nosotrosReglamento: borradorActual.nosotrosReglamento,
      pages: { nosotros: clonar(CONTENIDO_DEFAULTS.nosotros) },
    }
  }
  // Contacto: teléfono, redes, dirección y datos del estudio son datos reales; no se reemplazan por ejemplos.
  return {
    ...Object.fromEntries(['telefono', 'whatsapp', 'instagram', 'instagramHandle', 'direccion', 'nombreEstudio', 'ciudad'].map((llave) => [llave, borradorActual[llave]])),
    footer: createDefaultFooterConfig(),
    pages: { contacto: clonar(CONTENIDO_DEFAULTS.contacto), terminos: createDefaultTerminosConfig() },
  }
}

export default function SitioWebTab({ sitio, actualizar, subirArchivo, canEdit = true }) {
  const [paginaId, setPaginaId] = useState('inicio')
  const [borrador, setBorrador] = useState(() => construirBorrador(sitio.config))
  const [sucias, setSucias] = useState({})
  const [guardando, setGuardando] = useState(false)

  // Cuando llega una versión nueva del servidor, se actualizan solo las páginas sin cambios pendientes.
  const [configVista, setConfigVista] = useState(sitio.config)
  if (sitio.config !== configVista) {
    setConfigVista(sitio.config)
    const nuevo = construirBorrador(sitio.config)
    setBorrador((actual) => PAGINAS_SITIO.reduce(
      (acumulado, pagina) => (sucias[pagina.id] ? acumulado : copiarPagina(acumulado, nuevo, pagina)),
      actual,
    ))
  }

  const pagina = PAGINAS_SITIO.find((item) => item.id === paginaId) ?? PAGINAS_SITIO[0]
  const haySinGuardar = Object.values(sucias).some(Boolean)

  // Avisa antes de cerrar o recargar la pestaña con cambios sin publicar.
  useEffect(() => {
    if (!haySinGuardar) return undefined
    const avisar = (event) => { event.preventDefault(); event.returnValue = '' }
    window.addEventListener('beforeunload', avisar)
    return () => window.removeEventListener('beforeunload', avisar)
  }, [haySinGuardar])

  const marcar = useCallback((id, valor = true) => setSucias((actual) => ({ ...actual, [id]: valor })), [])

  const cambiarCampo = (path, valor) => {
    setBorrador((actual) => escribir(actual, path, valor))
    marcar(pagina.id)
  }

  // Sube un archivo y devuelve su URL pública.
  const subir = useCallback(async ({ field, file }) => {
    try {
      const resultado = await subirArchivo({ field, file })
      return resultado?.secureUrl ?? resultado?.secure_url ?? resultado?.url ?? ''
    } catch (error) {
      throw new Error(mensajeError(error, 'No se pudo subir el archivo. Intenta de nuevo.'))
    }
  }, [subirArchivo])

  // Los editores de Stryde X / Slow / Yoga / Footer / Términos esperan el objeto completo del archivo subido.
  const subirParaEditores = useCallback(async ({ file, field, publicIdPrefix }) => {
    const url = await subir({ field: field ?? publicIdPrefix ?? 'site', file })
    const esVideo = String(file?.type ?? '').startsWith('video/')
    return { type: esVideo ? 'video' : 'image', resourceType: esVideo ? 'video' : 'image', url, secureUrl: url, alt: '' }
  }, [subir])

  const guardar = async () => {
    if (!canEdit) return
    const { guarda, paginas } = llavesDe(pagina)
    const payload = {}
    guarda.forEach((llave) => { payload[llave] = borrador[llave] })
    const propias = Object.fromEntries(paginas.map((llave) => [llave, borrador.pages?.[llave]]))
    // El servidor une `pages` con lo guardado; el modo local reemplaza, así que ahí se manda todo.
    payload.pages = sitio.apiMode ? propias : { ...(sitio.config?.pages ?? {}), ...propias }
    setGuardando(true)
    try {
      await actualizar(payload)
      marcar(pagina.id, false)
      toast.success(`${pagina.label} publicado. Ya se ve en el sitio.`)
    } catch (error) {
      toast.error(mensajeError(error, `No se pudo guardar ${pagina.label}. Intenta de nuevo.`))
    } finally {
      setGuardando(false)
    }
  }

  const descartar = () => {
    if (!window.confirm(`¿Descartar los cambios sin guardar de «${pagina.label}»?`)) return
    setBorrador((actual) => copiarPagina(actual, construirBorrador(sitio.config), pagina))
    marcar(pagina.id, false)
  }

  const restaurar = () => {
    const aviso = pagina.id === 'contacto'
      ? '¿Volver a los textos, pie de página y términos predeterminados? Tu teléfono, redes y dirección no se cambian. Revisa y presiona «Guardar» para publicarlo.'
      : `¿Volver a los textos y fotos predeterminados de «${pagina.label}»? Revisa y presiona «Guardar» para publicarlo.`
    if (!window.confirm(aviso)) return
    const valores = predeterminadosDe(pagina, borrador)
    setBorrador((actual) => copiarPagina(actual, { ...actual, ...valores, pages: { ...actual.pages, ...valores.pages } }, pagina))
    marcar(pagina.id)
  }

  const renderCampo = (campo, index) => {
    if (campo.grupo) return <h4 key={`grupo-${index}`} className={styles.grupo}>{campo.grupo}</h4>
    const id = `sitio-${pagina.id}-${campo.path.join('-')}`
    const valor = leer(borrador, campo.path)
    const onChange = (nuevo) => cambiarCampo(campo.path, nuevo)
    const comun = { key: id, id, label: campo.label, hint: campo.hint, value: valor, onChange, disabled: !canEdit }
    switch (campo.type) {
      case 'textarea':
        return <CampoTextoLargo {...comun} rows={campo.rows} placeholder={campo.placeholder} />
      case 'image':
        return <CampoImagen {...comun} subir={subir} field={campo.campoSubida ?? campo.path[campo.path.length - 1]} />
      case 'slidesHero':
        return <CampoSlidesHero {...comun} subir={subir} />
      case 'listaMedia':
        return <CampoListaMedia {...comun} subir={subir} field={campo.path[campo.path.length - 1]} max={campo.max} />
      case 'footer':
        return <FooterEditor key={id} value={valor ?? createDefaultFooterConfig()} onChange={onChange} onUploadFile={subirParaEditores} canEdit={canEdit} />
      case 'terminos':
        return <TerminosEditor key={id} value={valor ?? createDefaultTerminosConfig()} onChange={onChange} onUploadFile={subirParaEditores} canEdit={canEdit} />
      default:
        return <CampoTexto {...comun} placeholder={campo.placeholder} />
    }
  }

  const contenido = useMemo(() => {
    if (pagina.editorPagina) {
      const llave = pagina.editorPagina
      return (
        <div className={styles.editorExistente}>
        <PageContentEditor
          pageKey={llave}
          title={PAGINAS_EDITOR[llave].titulo}
          value={borrador.pages?.[llave] ?? PAGINAS_EDITOR[llave].defaults()}
          onChange={(siguiente) => cambiarCampo(['pages', llave], siguiente)}
          onUploadFile={subirParaEditores}
          canEdit={canEdit}
        />
        </div>
      )
    }
    return pagina.bloques.map((bloque, index) => (
      <BloquePlegable key={bloque.key} label={bloque.label} hint={bloque.hint} abierto={index === 0}>
        {bloque.campos.map(renderCampo)}
      </BloquePlegable>
    ))
    // renderCampo/cambiarCampo dependen de borrador y pagina, que ya están en la lista.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pagina, borrador, canEdit, subir, subirParaEditores])

  return (
    <div className={styles.wrap}>
      <div className={styles.subPestanas} role="tablist" aria-label="Páginas del sitio">
        {PAGINAS_SITIO.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={item.id === pagina.id}
            className={`${styles.subPestana} ${item.id === pagina.id ? styles.subPestanaActiva : ''}`}
            onClick={() => setPaginaId(item.id)}
          >
            {item.label}
            {sucias[item.id] && <span className={styles.puntoSinGuardar} aria-label="Cambios sin guardar" />}
          </button>
        ))}
      </div>

      <div className={styles.cabecera}>
        <div style={{ minWidth: 0 }}>
          <h3 className={styles.titulo}>{pagina.label}</h3>
          <p className={styles.descripcion}>{pagina.descripcion} Abre cada parte, cambia lo que necesites y presiona «Guardar».</p>
        </div>
        <a className={styles.btn} href={pagina.ruta} target="_blank" rel="noreferrer">
          <ExternalLink size={15} aria-hidden="true" /> Ver página
        </a>
      </div>

      {!canEdit && <p className={styles.aviso}>Puedes ver el contenido, pero no tienes permiso para cambiarlo.</p>}

      <div className={styles.bloques}>{contenido}</div>

      {canEdit && (
        <div className={`${styles.barraGuardar} ${sucias[pagina.id] ? styles.barraActiva : ''}`}>
          <span className={styles.estadoGuardar} aria-live="polite">
            {sucias[pagina.id] ? 'Tienes cambios sin guardar' : 'Todo está publicado'}
          </span>
          <div className={styles.botones}>
            <button type="button" className={styles.btnFantasma} onClick={restaurar} disabled={guardando} aria-label="Volver a los predeterminados" title="Volver a los predeterminados">
              <RotateCcw size={15} aria-hidden="true" /> <span className={styles.botonTexto}>Predeterminados</span>
            </button>
            {sucias[pagina.id] && (
              <button type="button" className={styles.btn} onClick={descartar} disabled={guardando}>Descartar</button>
            )}
            <button type="button" className={styles.btnPrimario} onClick={guardar} disabled={guardando || !sucias[pagina.id]}>
              {guardando ? 'Guardando…' : `Guardar ${pagina.label}`}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
