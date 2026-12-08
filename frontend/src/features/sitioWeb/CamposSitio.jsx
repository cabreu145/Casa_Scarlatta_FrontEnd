import { useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { ArrowDown, ArrowUp, Image as ImageIcon, Plus, Trash2, Upload } from 'lucide-react'
import { isVideoMediaUrl, resolveSiteMediaUrl } from '@/adapters/siteConfigurationAdapter'
import styles from './SitioWeb.module.css'

// Campos del editor «Sitio web». Todos reciben `value` y `onChange(nuevoValor)`.
// `subir({ field, file })` sube el archivo y devuelve la URL pública (o lanza un error con mensaje amigable).

export function CampoTexto({ id, label, hint, value, onChange, placeholder, disabled }) {
  return (
    <div className={styles.campo}>
      <label htmlFor={id}>{label}</label>
      <input id={id} className={styles.input} value={value ?? ''} placeholder={placeholder} disabled={disabled} onChange={(event) => onChange(event.target.value)} />
      {hint && <p className={styles.ayuda}>{hint}</p>}
    </div>
  )
}

export function CampoTextoLargo({ id, label, hint, value, onChange, placeholder, rows = 3, disabled }) {
  return (
    <div className={styles.campo}>
      <label htmlFor={id}>{label}</label>
      <textarea id={id} className={styles.input} rows={rows} value={value ?? ''} placeholder={placeholder} disabled={disabled} onChange={(event) => onChange(event.target.value)} />
      {hint && <p className={styles.ayuda}>{hint}</p>}
    </div>
  )
}

function Vista({ url, tipo }) {
  const src = resolveSiteMediaUrl(url)
  if (tipo === 'youtube') {
    return url
      ? <img className={styles.vista} src={`https://img.youtube.com/vi/${encodeURIComponent(url)}/mqdefault.jpg`} alt="" />
      : <span className={styles.vistaVacia} aria-hidden="true"><ImageIcon size={20} /></span>
  }
  if (!src) return <span className={styles.vistaVacia} aria-hidden="true"><ImageIcon size={20} /></span>
  if (tipo === 'video' || isVideoMediaUrl(src)) return <video className={styles.vista} src={src} muted playsInline preload="metadata" />
  return <img className={styles.vista} src={src} alt="" />
}

/** Botón «Subir» con su input oculto. `acepta` = atributo accept del input. */
function BotonSubir({ subir, field, acepta, onSubido, disabled, etiqueta }) {
  const input = useRef(null)
  const [subiendo, setSubiendo] = useState(false)

  const elegir = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setSubiendo(true)
    try {
      const url = await subir({ field, file })
      if (!url) throw new Error('No se pudo subir el archivo. Intenta de nuevo.')
      onSubido(url, file)
      toast.success('Archivo subido. Presiona «Guardar» para publicarlo.')
    } catch (error) {
      toast.error(error?.message || 'No se pudo subir el archivo. Intenta de nuevo.')
    } finally {
      setSubiendo(false)
    }
  }

  return (
    <>
      <button type="button" className={styles.btn} disabled={disabled || subiendo} onClick={() => input.current?.click()} aria-label={etiqueta}>
        <Upload size={15} aria-hidden="true" /> {subiendo ? 'Subiendo…' : 'Subir'}
      </button>
      <input ref={input} type="file" accept={acepta} hidden onChange={elegir} />
    </>
  )
}

export function CampoImagen({ id, label, hint, value, onChange, subir, field, disabled }) {
  const url = typeof value === 'object' && value ? (value.secureUrl ?? value.url ?? '') : (value ?? '')
  return (
    <div className={styles.campo}>
      <label htmlFor={id}>{label}</label>
      <div className={styles.filaMedia}>
        <Vista url={url} tipo="image" />
        <input id={id} className={`${styles.input} ${styles.inputUrl}`} value={url} placeholder="https://… o sube una foto" disabled={disabled} onChange={(event) => onChange(event.target.value)} />
        <div className={styles.botones}>
          <BotonSubir subir={subir} field={field} acepta="image/*" disabled={disabled} etiqueta={`Subir foto: ${label}`} onSubido={(nueva) => onChange(nueva)} />
          {url && (
            <button type="button" className={styles.btnFantasma} disabled={disabled} onClick={() => onChange('')} aria-label={`Quitar foto: ${label}`}>
              <Trash2 size={15} aria-hidden="true" /> Quitar
            </button>
          )}
        </div>
      </div>
      {hint && <p className={styles.ayuda}>{hint}</p>}
      {!url && <p className={styles.ayuda}>Sin foto propia: se usará la foto predeterminada.</p>}
    </div>
  )
}

function mover(lista, desde, hacia) {
  if (hacia < 0 || hacia >= lista.length) return lista
  const copia = [...lista]
  const [item] = copia.splice(desde, 1)
  copia.splice(hacia, 0, item)
  return copia
}

function BotonesOrden({ index, total, onMover, disabled, nombre }) {
  return (
    <div className={styles.orden}>
      <button type="button" className={styles.btnIcono} disabled={disabled || index === 0} onClick={() => onMover(index, index - 1)} aria-label={`Subir ${nombre} ${index + 1}`}>
        <ArrowUp size={16} aria-hidden="true" />
      </button>
      <button type="button" className={styles.btnIcono} disabled={disabled || index === total - 1} onClick={() => onMover(index, index + 1)} aria-label={`Bajar ${nombre} ${index + 1}`}>
        <ArrowDown size={16} aria-hidden="true" />
      </button>
    </div>
  )
}

const TIPOS_SLIDE = [
  { value: 'imagen', label: 'Foto' },
  { value: 'videolocal', label: 'Video subido' },
  { value: 'video', label: 'Video de YouTube' },
]

/** Carrusel del banner de Inicio: `[{ tipo: 'imagen'|'videolocal'|'video', url, videoId, start }]`, máx. 6. */
export function CampoSlidesHero({ label, value, onChange, subir, disabled, max = 6 }) {
  const slides = Array.isArray(value) ? value : []
  const cambiar = (index, cambios) => onChange(slides.map((slide, i) => (i === index ? { ...slide, ...cambios } : slide)))

  return (
    <div className={styles.campo}>
      <span className={styles.etiqueta}>{label}</span>
      <p className={styles.ayuda}>Máximo {max}. Pasan solos en este orden. Para YouTube pega solo el código del video (ej. djp5ZQQ7WXA).</p>
      <ol className={styles.lista}>
        {slides.map((slide, index) => {
          const tipo = slide.tipo ?? 'imagen'
          const esYoutube = tipo === 'video'
          return (
            <li key={index} className={styles.itemLista}>
              <span className={styles.numero} aria-hidden="true">{index + 1}</span>
              <Vista url={esYoutube ? slide.videoId : slide.url} tipo={esYoutube ? 'youtube' : tipo === 'videolocal' ? 'video' : 'image'} />
              <div className={styles.itemCampos}>
                <select
                  className={styles.input}
                  value={tipo}
                  disabled={disabled}
                  aria-label={`Tipo del elemento ${index + 1} del banner`}
                  onChange={(event) => cambiar(index, { tipo: event.target.value })}
                >
                  {TIPOS_SLIDE.map((opcion) => <option key={opcion.value} value={opcion.value}>{opcion.label}</option>)}
                </select>
                {esYoutube ? (
                  <input
                    className={styles.input}
                    value={slide.videoId ?? ''}
                    disabled={disabled}
                    placeholder="Código del video de YouTube"
                    aria-label={`Código de YouTube del elemento ${index + 1}`}
                    onChange={(event) => cambiar(index, { videoId: event.target.value.trim() })}
                  />
                ) : (
                  <div className={styles.filaUrl}>
                    <input
                      className={`${styles.input} ${styles.inputUrl}`}
                      value={slide.url ?? ''}
                      disabled={disabled}
                      placeholder={tipo === 'videolocal' ? 'https://… o sube un video' : 'https://… o sube una foto'}
                      aria-label={`Enlace del elemento ${index + 1} del banner`}
                      onChange={(event) => cambiar(index, { url: event.target.value })}
                    />
                    <BotonSubir
                      subir={subir}
                      field="carouselHero"
                      acepta={tipo === 'videolocal' ? 'video/mp4,video/webm' : 'image/*'}
                      disabled={disabled}
                      etiqueta={`Subir archivo para el elemento ${index + 1} del banner`}
                      onSubido={(url) => cambiar(index, { url })}
                    />
                  </div>
                )}
              </div>
              <div className={styles.accionesItem}>
                <BotonesOrden index={index} total={slides.length} disabled={disabled} nombre="elemento" onMover={(desde, hacia) => onChange(mover(slides, desde, hacia))} />
                <button type="button" className={styles.btnIconoPeligro} disabled={disabled} onClick={() => onChange(slides.filter((_, i) => i !== index))} aria-label={`Quitar elemento ${index + 1} del banner`}>
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </div>
            </li>
          )
        })}
      </ol>
      {slides.length < max && (
        <button type="button" className={styles.btnAgregar} disabled={disabled} onClick={() => onChange([...slides, { tipo: 'imagen', url: '' }])}>
          <Plus size={15} aria-hidden="true" /> Agregar foto o video
        </button>
      )}
    </div>
  )
}

/** Carrusel simple de fotos o videos: lista de URLs. */
export function CampoListaMedia({ label, value, onChange, subir, field, disabled, max = 8 }) {
  const lista = Array.isArray(value) ? value : []
  return (
    <div className={styles.campo}>
      <span className={styles.etiqueta}>{label}</span>
      <p className={styles.ayuda}>Máximo {max}. Puedes subir fotos o videos cortos (MP4).</p>
      <ol className={styles.lista}>
        {lista.map((url, index) => (
          <li key={index} className={styles.itemLista}>
            <span className={styles.numero} aria-hidden="true">{index + 1}</span>
            <Vista url={url} tipo={isVideoMediaUrl(url) ? 'video' : 'image'} />
            <div className={styles.itemCampos}>
              <div className={styles.filaUrl}>
                <input
                  className={`${styles.input} ${styles.inputUrl}`}
                  value={url ?? ''}
                  disabled={disabled}
                  placeholder="https://… o sube un archivo"
                  aria-label={`Enlace de la foto ${index + 1}`}
                  onChange={(event) => onChange(lista.map((item, i) => (i === index ? event.target.value : item)))}
                />
                <BotonSubir
                  subir={subir}
                  field={field}
                  acepta="image/*,video/mp4,video/webm"
                  disabled={disabled}
                  etiqueta={`Subir archivo para la foto ${index + 1}`}
                  onSubido={(nueva) => onChange(lista.map((item, i) => (i === index ? nueva : item)))}
                />
              </div>
            </div>
            <div className={styles.accionesItem}>
              <BotonesOrden index={index} total={lista.length} disabled={disabled} nombre="foto" onMover={(desde, hacia) => onChange(mover(lista, desde, hacia))} />
              <button type="button" className={styles.btnIconoPeligro} disabled={disabled} onClick={() => onChange(lista.filter((_, i) => i !== index))} aria-label={`Quitar foto ${index + 1}`}>
                <Trash2 size={16} aria-hidden="true" />
              </button>
            </div>
          </li>
        ))}
      </ol>
      {lista.length < max && (
        <button type="button" className={styles.btnAgregar} disabled={disabled} onClick={() => onChange([...lista, ''])}>
          <Plus size={15} aria-hidden="true" /> Agregar foto o video
        </button>
      )}
    </div>
  )
}

export function BloquePlegable({ label, hint, abierto = false, children }) {
  return (
    <details className={styles.bloque} open={abierto}>
      <summary className={styles.bloqueTitulo}>{label}</summary>
      {hint && <p className={styles.bloqueAyuda}>{hint}</p>}
      <div className={styles.bloqueCuerpo}>{children}</div>
    </details>
  )
}
