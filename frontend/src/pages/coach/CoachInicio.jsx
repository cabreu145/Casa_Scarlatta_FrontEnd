import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CalendarDays, ChevronLeft, ChevronRight, Gift, Ticket, TrendingUp, Users } from 'lucide-react'
import { getMyCoachAgendaApi } from '@/services/coachAgendaApiService'
import { getClassDisplayTime } from '@/utils/classSchedule'
import { mapAgendaToCoachClassRows } from './coachAgendaUtils'
import st from './CoachInicio.module.css'

const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const DIAS_ATRAS = 30
const DIAS_ADELANTE = 60

function iso(fecha) {
  return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`
}

function fechaConDesfase(desfase) {
  const d = new Date()
  d.setHours(12, 0, 0, 0)
  d.setDate(d.getDate() + desfase)
  return d
}

/** Encabezado de bienvenida del coach, estilo «Mi panel». */
export function HeroCoach({ nombre, clasesHoy, onVerClases, onDarCortesia }) {
  const hoy = new Date()
  return (
    <section className={st.hero} aria-label="Bienvenida">
      <div className={st.heroTexto}>
        <span className={st.etiqueta}>Mi panel</span>
        <h2 className={st.heroTitulo}>Hola, {nombre} <span aria-hidden="true">👋</span></h2>
        <p className={st.heroSub}>
          {clasesHoy === 0
            ? 'Hoy no tienes clases.'
            : <>Hoy tienes <strong>{clasesHoy} {clasesHoy === 1 ? 'clase' : 'clases'}</strong>.</>}
          {' '}{DIAS[hoy.getDay()]} {hoy.getDate()} de {MESES[hoy.getMonth()]}.
        </p>
      </div>
      <div className={st.heroAcciones}>
        <button type="button" className={st.btnPrincipal} onClick={onVerClases}>
          <CalendarDays size={16} aria-hidden="true" /> Ver mis clases
        </button>
        {onDarCortesia && (
          <button type="button" className={st.btnSecundario} onClick={onDarCortesia}>
            <Gift size={16} aria-hidden="true" /> Dar cortesía
          </button>
        )}
      </div>
    </section>
  )
}

/** Fila de 4 tarjetas con los números de la semana. */
export function StatsSemanaCoach({ clases, inscritos, capacidad, libres, cargando }) {
  const ocupacion = capacidad > 0 ? Math.round((inscritos / capacidad) * 100) : 0
  const valor = (v) => (cargando ? '…' : v)
  const tarjetas = [
    { clave: 'clases', icono: CalendarDays, tono: st.tonoRosa, etiqueta: 'Clases de la semana', numero: valor(clases), sub: clases === 1 ? 'clase asignada' : 'clases asignadas' },
    { clave: 'inscritos', icono: Users, tono: st.tonoVerde, etiqueta: 'Alumnos inscritos', numero: valor(inscritos), sub: `de ${capacidad} lugares` },
    { clave: 'ocupacion', icono: TrendingUp, tono: st.tonoAmbar, etiqueta: 'Ocupación', numero: valor(`${ocupacion}%`), sub: 'promedio de tus clases' },
    { clave: 'libres', icono: Ticket, tono: st.tonoAzul, etiqueta: 'Lugares libres', numero: valor(libres), sub: 'todavía disponibles' },
  ]
  return (
    <section className={st.stats} aria-label="Resumen de la semana">
      {tarjetas.map((t) => {
        const Icono = t.icono
        return (
          <div key={t.clave} className={`${st.stat} ${t.tono}`}>
            <span className={st.statIcono} aria-hidden="true"><Icono size={17} /></span>
            <span className={st.statEtiqueta}>{t.etiqueta}</span>
            <span className={st.statNumero}>{t.numero}</span>
            <span className={st.statSub}>{t.sub}</span>
          </div>
        )
      })}
    </section>
  )
}

/**
 * «Mis clases del día» con flechas para moverse entre días y botón «Hoy».
 * En modo API consulta la agenda del día; si no, filtra `clasesRespaldo`.
 */
export function ClasesDelDiaCoach({ usarApi, nombreCoach, clasesRespaldo = [], onAbrir, etiquetaDisciplina }) {
  const [desfase, setDesfase] = useState(0)
  const fecha = useMemo(() => fechaConDesfase(desfase), [desfase])
  const fechaIso = iso(fecha)

  const agendaQuery = useQuery({
    queryKey: ['coachAgendaDia', fechaIso],
    queryFn: () => getMyCoachAgendaApi({ from: fechaIso, to: fechaIso }),
    enabled: Boolean(usarApi),
    staleTime: 30_000,
  })

  const clases = useMemo(() => {
    if (usarApi) return mapAgendaToCoachClassRows(agendaQuery.data?.occurrences ?? [], nombreCoach)
    const dia = DIAS[fecha.getDay()]
    return clasesRespaldo.filter((c) => (c.fecha ? c.fecha === fechaIso : c.dia === dia))
  }, [usarApi, agendaQuery.data, nombreCoach, clasesRespaldo, fecha, fechaIso])

  const titulo = desfase === 0 ? 'Mis clases de hoy' : desfase === 1 ? 'Mis clases de mañana' : desfase === -1 ? 'Mis clases de ayer' : 'Mis clases del día'
  const cargando = usarApi && agendaQuery.isLoading
  const error = usarApi && agendaQuery.isError

  return (
    <section className={st.panel} aria-label={titulo}>
      <header className={st.panelCabecera}>
        <div className={st.panelTitulos}>
          <h3 className={st.panelTitulo}>{titulo}</h3>
          <p className={st.panelSub}>{DIAS[fecha.getDay()]} {fecha.getDate()} de {MESES[fecha.getMonth()]}</p>
        </div>
        <div className={st.navDia}>
          <button type="button" className={st.flecha} aria-label="Día anterior" onClick={() => setDesfase((d) => d - 1)} disabled={desfase <= -DIAS_ATRAS}>
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
          <button type="button" className={st.btnHoy} onClick={() => setDesfase(0)} disabled={desfase === 0}>Hoy</button>
          <button type="button" className={st.flecha} aria-label="Día siguiente" onClick={() => setDesfase((d) => d + 1)} disabled={desfase >= DIAS_ADELANTE}>
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        </div>
      </header>

      {cargando && <p className={st.vacio}>Cargando tus clases…</p>}
      {error && <p className={st.error}>No se pudieron cargar tus clases. Revisa tu conexión y vuelve a intentarlo.</p>}
      {!cargando && !error && clases.length === 0 && (
        <p className={st.vacio}>No tienes clases este día. Usa las flechas para ver otros días.</p>
      )}

      {!cargando && !error && clases.length > 0 && (
        <ul className={st.lista}>
          {clases.map((c) => {
            const max = Number(c.cupoMax) || 0
            const actual = Number(c.cupoActual) || 0
            const pct = max > 0 ? Math.min(100, Math.round((actual / max) * 100)) : 0
            const cancelada = String(c.estado ?? '').toLowerCase() === 'cancelada'
            return (
              <li key={c.occurrenceId ?? c.id ?? `${c.fecha}-${c.hora}`}>
                <button type="button" className={st.clase} onClick={() => onAbrir?.(c)}>
                  <span className={st.claseHora}>{getClassDisplayTime(c)}</span>
                  <span className={st.claseInfo}>
                    <span className={st.claseNombre}>{c.nombre}</span>
                    <span className={st.claseMeta}>
                      {etiquetaDisciplina ? etiquetaDisciplina(c.discipline ?? c.classDiscipline ?? c.tipo) : null}
                      {cancelada && <span className={st.cancelada}>Cancelada</span>}
                    </span>
                  </span>
                  <span className={st.claseCupo}>
                    <span className={st.cupoNumero}>{actual}<span>/{max}</span></span>
                    <span className={st.cupoBarra} aria-hidden="true"><span style={{ width: `${pct}%` }} /></span>
                    <span className={st.cupoTexto}>inscritos</span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
