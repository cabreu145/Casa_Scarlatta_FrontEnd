import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import {
  BookOpen,
  CalendarClock,
  CheckCircle2,
  CircleHelp,
  MessageCircle,
  MousePointerClick,
  PencilLine,
  Search,
  UserRound,
  Users,
} from 'lucide-react'
import PestanasGrandes, { PanelPestana } from '@/components/ui/PestanasGrandes'
import TourGuiado from '@/components/ui/TourGuiado'
import { tourYaVisto } from '@/components/ui/tourStorage'
import {
  createReminderTemplate,
  deactivateReminderTemplate,
  listReminderClients,
  listReminderReservations,
  listReminderTemplates,
  updateReminderTemplate,
} from '@/services/teamApiService'
import {
  VARIABLES_RECORDATORIO,
  buildWhatsAppLink,
  renderPlantilla,
  revisarMensaje,
  valoresDestinatario,
} from './recordatoriosUtils'
import styles from '@/features/equipo/PagoEquipo.module.css'
import reco from './RecordatoriosSection.module.css'

const TOUR_KEY = 'tour-recordatorios-v1'

// Mismo recorrido que Barberclub: a quién, qué mensaje, revisar y enviar, y las plantillas.
const TOUR_STEPS = [
  { target: 'reco-tipo', title: '1. ¿A quién avisas?', text: '«Clases próximas» para recordar o confirmar una clase. «Clientes» para promociones o invitar a volver.' },
  { target: 'reco-paso1', title: 'Elige a la persona', text: 'Busca la reserva o el cliente. Si dejas «todos los de la lista», podrás avisar uno por uno.' },
  { target: 'reco-paso2', title: 'Elige el mensaje', text: 'Toca una plantilla. El nombre, la clase, la fecha y la hora se llenan solos. Si quieres, cambia el texto solo para este envío.' },
  { target: 'reco-paso3', title: 'Revisa y envía', text: 'Así le llegará el mensaje. «Abrir WhatsApp» abre el chat con el texto listo: ahí solo tocas enviar.' },
  { target: 'reco-plantillas', title: 'Tus plantillas', text: 'Aquí creas o editas los mensajes que usas seguido.' },
]

function mananaIso() {
  const date = new Date()
  date.setDate(date.getDate() + 1)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

const EMPTY_TEMPLATE = { id: null, name: '', groupKey: 'reservas', body: '' }

export function PlantillasEditor({ templates, onSaved }) {
  const queryClient = useQueryClient()
  const [form, setForm] = useState(EMPTY_TEMPLATE)
  const saveMutation = useMutation({
    mutationFn: (values) => (values.id ? updateReminderTemplate(values.id, values) : createReminderTemplate(values)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['reminders', 'templates'] }),
  })
  const removeMutation = useMutation({
    mutationFn: (id) => deactivateReminderTemplate(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['reminders', 'templates'] }),
  })

  const guardar = async () => {
    if (!form.name.trim()) { toast.error('Ponle un nombre a la plantilla.'); return }
    if (form.body.trim().length < 5) { toast.error('Escribe el mensaje de la plantilla.'); return }
    try {
      const saved = await saveMutation.mutateAsync(form)
      toast.success(form.id ? 'Plantilla actualizada' : 'Plantilla creada')
      setForm(EMPTY_TEMPLATE)
      onSaved?.(saved)
    } catch (error) {
      toast.error(error?.message || 'No se pudo guardar la plantilla.')
    }
  }

  const quitar = async (template) => {
    try {
      await removeMutation.mutateAsync(template.id)
      toast.success(`Plantilla «${template.name}» desactivada`)
      if (form.id === template.id) setForm(EMPTY_TEMPLATE)
    } catch (error) {
      toast.error(error?.message || 'No se pudo desactivar la plantilla.')
    }
  }

  const insertarVariable = (key) => setForm((current) => ({ ...current, body: `${current.body}{${key}}` }))

  return (
    <div style={{ display: 'grid', gap: 12, marginTop: 12 }}>
      <div style={{ display: 'grid', gap: 8 }}>
        {templates.length === 0 && <div className={styles.muted}>Todavía no tienes plantillas.</div>}
        {templates.map((template) => (
          <div key={template.id} className={styles.historyItem}>
            <div style={{ minWidth: 0, flex: '1 1 200px' }}>
              <div className={styles.name}>{template.name}</div>
              <div className={styles.muted}>{template.groupKey === 'reservas' ? 'Reservas' : 'Clientes'} · {template.body}</div>
            </div>
            <div className={styles.actions}>
              <button type="button" className={styles.btn} onClick={() => setForm({ id: template.id, name: template.name, groupKey: template.groupKey, body: template.body })}>Editar</button>
              <button type="button" className={styles.btnDanger} onClick={() => quitar(template)} disabled={removeMutation.isPending}>Desactivar</button>
            </div>
          </div>
        ))}
      </div>

      <div className={styles.card}>
        <div className={styles.name}>{form.id ? 'Editar plantilla' : 'Nueva plantilla'}</div>
        <label className={styles.field}>
          <span className={styles.label}>Nombre</span>
          <input className={styles.input} value={form.name} maxLength={120} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} placeholder="Recordatorio de clase" />
        </label>
        <div className={styles.field}>
          <span className={styles.label}>Para</span>
          <div className={styles.methods} role="radiogroup" aria-label="Grupo de la plantilla">
            {[{ id: 'reservas', label: 'Reservas' }, { id: 'clientes', label: 'Clientes' }].map((group) => (
              <button
                key={group.id}
                type="button"
                role="radio"
                aria-checked={form.groupKey === group.id}
                className={`${styles.method}${form.groupKey === group.id ? ` ${styles.methodActive}` : ''}`}
                onClick={() => setForm((current) => ({ ...current, groupKey: group.id }))}
              >
                {group.label}
              </button>
            ))}
          </div>
        </div>
        <label className={styles.field}>
          <span className={styles.label}>Mensaje</span>
          <textarea
            className={styles.input}
            style={{ minHeight: 110, padding: 12, resize: 'vertical' }}
            value={form.body}
            maxLength={2000}
            onChange={(event) => setForm((current) => ({ ...current, body: event.target.value }))}
            placeholder="Hola {nombre}, te recordamos tu clase de {clase} el {fecha} a las {hora}."
          />
        </label>
        <div className={styles.actions} aria-label="Insertar variable">
          {VARIABLES_RECORDATORIO.map((variable) => (
            <button key={variable.key} type="button" className={styles.btn} title={variable.label} onClick={() => insertarVariable(variable.key)}>
              {`{${variable.key}}`}
            </button>
          ))}
        </div>
        <div className={styles.actions}>
          {form.id && <button type="button" className={styles.btn} onClick={() => setForm(EMPTY_TEMPLATE)}>Cancelar edición</button>}
          <button type="button" className={styles.btnPrimary} onClick={guardar} disabled={saveMutation.isPending}>
            {saveMutation.isPending ? 'Guardando...' : form.id ? 'Guardar cambios' : 'Crear plantilla'}
          </button>
        </div>
      </div>
    </div>
  )
}

const MODOS = [
  { id: 'reservas', icon: <CalendarClock size={20} />, label: 'Clases próximas', description: 'Recordar o confirmar una clase', tourId: 'reco-tipo' },
  { id: 'clientes', icon: <Users size={20} />, label: 'Clientes', description: 'Promos o invitar a volver' },
]

const TODOS = 'todos'

// Un paso numerado: número grande, título corto y una ayuda de una línea (igual que Barberclub).
function Paso({ numero, titulo, ayuda, tour, listo, extra, children }) {
  return (
    <section className={`${reco.paso} ${listo ? reco.pasoListo : ''}`} data-tour={tour} aria-label={`Paso ${numero}: ${titulo}`}>
      <div className={reco.pasoCabeza}>
        <span className={reco.pasoNumero} aria-hidden="true">{listo ? <CheckCircle2 size={20} /> : numero}</span>
        <div className={reco.pasoTexto}>
          <h2>{titulo}</h2>
          {ayuda && <p>{ayuda}</p>}
        </div>
        {extra}
      </div>
      <div className={reco.pasoCuerpo}>{children}</div>
    </section>
  )
}

// Plantillas como tarjetas para elegir de un toque.
function SelectorPlantilla({ plantillas, valor, onCambiar, vacio }) {
  if (!plantillas.length) return <p className={reco.empty}>{vacio}</p>
  return (
    <div className={reco.plantillas} role="radiogroup" aria-label="Plantilla">
      {plantillas.map((item) => (
        <button
          key={item.id}
          type="button"
          role="radio"
          aria-checked={String(valor) === String(item.id)}
          className={reco.plantilla}
          onClick={() => onCambiar(String(item.id))}
        >
          <strong>{item.name}</strong>
          <span>{item.body}</span>
        </button>
      ))}
    </div>
  )
}

// Editar el texto es opcional: queda plegado para no llenar la pantalla.
function Personalizar({ texto, onChange }) {
  return (
    <details className={reco.personalizar}>
      <summary><PencilLine size={16} aria-hidden="true" /> Cambiar el texto solo para este envío</summary>
      <div className={reco.personalizarCuerpo}>
        <textarea
          className={reco.textarea}
          value={texto}
          maxLength={2000}
          onChange={(event) => onChange(event.target.value)}
          aria-label="Texto del mensaje para este envío"
        />
        <div className={reco.variables} aria-label="Insertar variable">
          {VARIABLES_RECORDATORIO.map((variable) => (
            <button key={variable.key} type="button" className={reco.variable} title={variable.label} onClick={() => onChange(`${texto}{${variable.key}}`)}>
              {`{${variable.key}}`}
            </button>
          ))}
        </div>
      </div>
    </details>
  )
}

// Cómo le llegará el mensaje al cliente (globo de WhatsApp).
function VistaWhatsApp({ nombre, nota, mensaje, avisos }) {
  return (
    <div className={reco.whatsapp}>
      <div className={reco.whatsappCabeza}>
        <span className={reco.whatsappAvatar} aria-hidden="true">{String(nombre || '?').trim().charAt(0).toUpperCase()}</span>
        <div>
          <strong>{nombre || 'Elige a quién avisar'}</strong>
          {nota && <span>{nota}</span>}
        </div>
      </div>
      <div className={reco.globo}>
        <p>{mensaje || 'Aquí verás el mensaje tal como le llegará.'}</p>
      </div>
      {avisos?.length > 0 && <p className={reco.aviso} role="status">{avisos.join(' ')}</p>}
    </div>
  )
}

function notaPersona(persona) {
  if (!persona) return null
  const partes = []
  if (persona.className) partes.push(`${persona.className}${persona.time ? ` · ${persona.time}` : ''}`)
  if (persona.creditsBalance !== undefined && persona.creditsBalance !== null) partes.push(`${persona.creditsBalance} créditos`)
  return partes.join(' · ') || null
}

export default function RecordatoriosSection({ isActive = true }) {
  const [grupo, setGrupo] = useState('reservas')
  const [fecha, setFecha] = useState(mananaIso)
  const [busqueda, setBusqueda] = useState('')
  const [busquedaAplicada, setBusquedaAplicada] = useState('')
  const [personaId, setPersonaId] = useState('')
  const [plantillaId, setPlantillaId] = useState('')
  // Texto editado solo para este envío; null = se usa la plantilla tal cual.
  const [textoEditado, setTextoEditado] = useState(null)
  const [telefonoEditado, setTelefonoEditado] = useState(null)
  const [enviados, setEnviados] = useState(() => new Set())
  const [tourOpen, setTourOpen] = useState(false)

  // La primera vez que se entra a la sección se muestra el tutorial (ajuste de estado durante el render).
  const [tourRevisado, setTourRevisado] = useState(false)
  if (isActive && !tourRevisado) {
    setTourRevisado(true)
    if (!tourYaVisto(TOUR_KEY)) setTourOpen(true)
  }

  const templatesQuery = useQuery({
    queryKey: ['reminders', 'templates'],
    queryFn: listReminderTemplates,
    enabled: isActive,
  })
  const reservasQuery = useQuery({
    queryKey: ['reminders', 'reservas', fecha],
    queryFn: () => listReminderReservations({ date: fecha }),
    enabled: isActive && grupo === 'reservas' && Boolean(fecha),
  })
  const clientesQuery = useQuery({
    queryKey: ['reminders', 'clientes', busquedaAplicada],
    queryFn: () => listReminderClients({ search: busquedaAplicada }),
    enabled: isActive && grupo === 'clientes',
  })

  const plantillas = useMemo(() => templatesQuery.data ?? [], [templatesQuery.data])
  const plantillasGrupo = useMemo(() => plantillas.filter((item) => item.groupKey === grupo), [plantillas, grupo])
  const plantilla = plantillasGrupo.find((item) => String(item.id) === String(plantillaId)) ?? plantillasGrupo[0] ?? null
  const texto = textoEditado ?? plantilla?.body ?? ''

  const activeQuery = grupo === 'reservas' ? reservasQuery : clientesQuery
  const personas = useMemo(
    () => (grupo === 'reservas' ? (reservasQuery.data?.items ?? []) : (clientesQuery.data ?? [])),
    [grupo, reservasQuery.data, clientesQuery.data],
  )
  const esTodos = personaId === TODOS
  const persona = personas.find((item) => String(item.id) === String(personaId)) ?? null
  const telefono = telefonoEditado ?? persona?.phone ?? ''

  const reiniciarEnvio = () => { setPersonaId(''); setTelefonoEditado(null); setEnviados(new Set()) }
  const cambiarGrupo = (value) => { setGrupo(value); setPlantillaId(''); setTextoEditado(null); reiniciarEnvio() }
  const cambiarPlantilla = (id) => { setPlantillaId(id); setTextoEditado(null); setEnviados(new Set()) }

  const generar = (item) => {
    const valores = valoresDestinatario(item)
    const mensaje = renderPlantilla(texto, valores)
    return { mensaje, avisos: revisarMensaje(texto, valores) }
  }
  const resultado = persona ? generar(persona) : { mensaje: '', avisos: [] }
  const linkUno = persona && plantilla ? buildWhatsAppLink(telefono, resultado.mensaje) : null

  const abrir = (link, clave) => {
    if (!link) return
    window.open(link, '_blank', 'noopener,noreferrer')
    if (clave !== undefined) setEnviados((current) => new Set(current).add(clave))
  }

  const listosPaso1 = Boolean(persona || (esTodos && personas.length))
  const listadoVacio = !activeQuery.isLoading && !activeQuery.error && personas.length === 0

  return (
    <div className={reco.panel}>
      <section className={reco.intro} aria-label="Cómo funciona">
        <div className={reco.introTexto}>
          <span className={reco.introIcono} aria-hidden="true"><MessageCircle size={22} /></span>
          <div>
            <h2>Avisa por WhatsApp en 3 pasos</h2>
            <p>Elige a quién, elige el mensaje y abre WhatsApp con todo escrito.</p>
          </div>
        </div>
        <ol className={reco.introPasos}>
          <li><UserRound size={16} aria-hidden="true" /> A quién</li>
          <li><BookOpen size={16} aria-hidden="true" /> Qué mensaje</li>
          <li><MousePointerClick size={16} aria-hidden="true" /> Enviar</li>
        </ol>
        <button type="button" className={reco.botonFantasma} onClick={() => setTourOpen(true)}>
          <CircleHelp size={16} aria-hidden="true" /> Ver tutorial
        </button>
      </section>

      <div className={reco.modos}>
        <PestanasGrandes tabs={MODOS} value={grupo} onChange={cambiarGrupo} ariaLabel="A quién avisar" idPrefix="recordatorios" />
      </div>

      <PanelPestana id={grupo} idPrefix="recordatorios" active>
        <div className={reco.pasos}>
          <Paso
            numero={1}
            titulo={grupo === 'reservas' ? '¿A quién le recuerdas?' : '¿A quién le escribes?'}
            ayuda={grupo === 'reservas'
              ? 'Elige el día y la reserva. Puedes avisar a una persona o a todas las de la lista.'
              : 'Busca y elige un cliente, o deja «todos los de la lista» para avisar uno por uno.'}
            tour="reco-paso1"
            listo={listosPaso1}
          >
            <div className={reco.formRow}>
              {grupo === 'reservas' ? (
                <div className={reco.field}>
                  <label htmlFor="reco-fecha">Día de la clase</label>
                  <input id="reco-fecha" type="date" value={fecha} onChange={(event) => { setFecha(event.target.value); reiniciarEnvio() }} />
                </div>
              ) : (
                <form
                  className={`${reco.field} ${reco.buscar}`}
                  onSubmit={(event) => { event.preventDefault(); setBusquedaAplicada(busqueda.trim()); reiniciarEnvio() }}
                >
                  <label htmlFor="reco-buscar">Buscar cliente</label>
                  <div className={reco.buscarFila}>
                    <input id="reco-buscar" value={busqueda} onChange={(event) => setBusqueda(event.target.value)} placeholder="Nombre, correo o teléfono" />
                    <button type="submit" className={reco.botonSecundario}><Search size={16} aria-hidden="true" /> Buscar</button>
                  </div>
                </form>
              )}
              <div className={`${reco.field} ${reco.fieldAncho}`}>
                <label htmlFor="reco-persona">{grupo === 'reservas' ? 'Reserva' : 'Cliente'}</label>
                {activeQuery.isLoading ? (
                  <p className={reco.empty}>{grupo === 'reservas' ? 'Cargando reservas…' : 'Cargando clientes…'}</p>
                ) : activeQuery.error ? (
                  <p className={reco.aviso} role="alert">
                    No pudimos cargar la lista. Revisa tu conexión y{' '}
                    <button type="button" className={reco.enlace} onClick={() => activeQuery.refetch()}>vuelve a intentarlo</button>.
                  </p>
                ) : listadoVacio ? (
                  <p className={reco.empty}>{grupo === 'reservas' ? 'No hay reservas confirmadas ese día. Prueba con otra fecha.' : 'No encontramos clientes con esa búsqueda.'}</p>
                ) : (
                  <select id="reco-persona" value={personaId} onChange={(event) => { setPersonaId(event.target.value); setTelefonoEditado(null) }}>
                    <option value="">{grupo === 'reservas' ? 'Selecciona una reserva' : 'Selecciona un cliente'}</option>
                    <option value={TODOS}>Todos los de la lista ({personas.length})</option>
                    {personas.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}{item.className ? ` · ${item.className}` : ''}{item.time ? ` · ${item.time}` : ''}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>
          </Paso>

          <Paso
            numero={2}
            titulo="¿Qué mensaje le mandas?"
            ayuda={grupo === 'reservas' ? 'Toca una plantilla. Los datos de la clase se llenan solos.' : 'Toca una plantilla. El nombre y los datos del cliente se llenan solos.'}
            tour="reco-paso2"
            listo={Boolean(plantilla)}
          >
            {templatesQuery.error && <p className={reco.aviso} role="alert">No pudimos cargar tus plantillas. Recarga la página para intentarlo de nuevo.</p>}
            <SelectorPlantilla
              plantillas={plantillasGrupo}
              valor={plantilla?.id}
              onCambiar={cambiarPlantilla}
              vacio={`No hay plantillas para ${grupo === 'reservas' ? 'clases' : 'clientes'}. Crea una abajo, en «Mis plantillas».`}
            />
            {plantilla && <Personalizar texto={texto} onChange={(value) => { setTextoEditado(value); setEnviados(new Set()) }} />}
          </Paso>

          <Paso
            numero={3}
            titulo="Revisa y envía"
            ayuda="Se abre WhatsApp con el mensaje escrito; ahí solo tocas enviar."
            tour="reco-paso3"
          >
            {esTodos ? (
              <>
                <p className={reco.progreso}>{enviados.size} de {personas.length} abiertos en WhatsApp</p>
                <ul className={reco.listaBulk}>
                  {personas.map((item) => {
                    const r = generar(item)
                    const link = plantilla ? buildWhatsAppLink(item.phone, r.mensaje) : null
                    const abierto = enviados.has(item.id)
                    return (
                      <li key={item.id} className={`${reco.filaBulk} ${abierto ? reco.filaEnviada : ''}`}>
                        <div className={reco.filaBulkInfo}>
                          <span className={reco.filaBulkNombre}>{item.name}</span>
                          <span className={reco.filaBulkMeta}>{[item.phone || 'Sin teléfono', notaPersona(item)].filter(Boolean).join(' · ')}</span>
                          {plantilla && <p className={reco.mensajeBulk}>{r.mensaje}</p>}
                          {r.avisos.length > 0 && plantilla && <p className={reco.aviso}>{r.avisos.join(' ')}</p>}
                        </div>
                        <button
                          type="button"
                          className={abierto ? reco.botonSecundario : reco.botonWhatsAppChico}
                          onClick={() => abrir(link, item.id)}
                          disabled={!link}
                          title={!plantilla ? 'Elige una plantilla' : !link ? 'Este cliente no tiene un teléfono válido' : undefined}
                        >
                          {abierto ? <CheckCircle2 size={16} aria-hidden="true" /> : <MessageCircle size={16} aria-hidden="true" />}
                          {abierto ? 'Abierto' : link ? 'Abrir WhatsApp' : 'Sin teléfono válido'}
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </>
            ) : (
              <div className={reco.envio}>
                <VistaWhatsApp
                  nombre={persona?.name}
                  nota={notaPersona(persona)}
                  mensaje={persona && plantilla ? resultado.mensaje : ''}
                  avisos={persona && plantilla ? resultado.avisos : []}
                />
                <div className={reco.envioAcciones}>
                  <div className={reco.field}>
                    <label htmlFor="reco-telefono">Teléfono</label>
                    <input id="reco-telefono" inputMode="tel" value={telefono} onChange={(event) => setTelefonoEditado(event.target.value)} disabled={!persona} placeholder="10 dígitos" />
                  </div>
                  <button
                    type="button"
                    className={reco.botonWhatsApp}
                    onClick={() => abrir(linkUno, persona?.id)}
                    disabled={!linkUno}
                  >
                    <MessageCircle size={18} aria-hidden="true" />
                    {persona && plantilla && !linkUno ? 'Revisa el teléfono' : 'Abrir WhatsApp'}
                  </button>
                </div>
              </div>
            )}
          </Paso>
        </div>
      </PanelPestana>

      <details className={reco.misPlantillas} data-tour="reco-plantillas">
        <summary>
          <span className={reco.introIcono} aria-hidden="true"><BookOpen size={18} /></span>
          <span>
            <strong>Mis plantillas</strong>
            <small>Crea, edita o desactiva los mensajes que usas seguido</small>
          </span>
        </summary>
        <div className={reco.misPlantillasCuerpo}>
          <PlantillasEditor templates={plantillas} onSaved={(saved) => { if (saved?.groupKey === grupo) cambiarPlantilla(String(saved.id)) }} />
        </div>
      </details>

      <TourGuiado steps={TOUR_STEPS} open={tourOpen && isActive} onClose={() => setTourOpen(false)} storageKey={TOUR_KEY} />
    </div>
  )
}
