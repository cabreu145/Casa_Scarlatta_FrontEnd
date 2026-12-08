import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarDays, ChevronDown, Gift, Info } from 'lucide-react'
import { getMyCoachAgendaApi } from '@/services/coachAgendaApiService'
import { getCortesiaCoachResumenApi } from '@/services/reservasApiService'
import { mapAgendaToCoachClassRows } from '@/pages/coach/coachAgendaUtils'
import CortesiaCoach from './CortesiaCoach'
import styles from './CortesiasCoachSeccion.module.css'

const DIAS_ADELANTE = 14
const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

function iso(fecha) {
  return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`
}

function fechaLarga(fechaIso) {
  const d = new Date(`${fechaIso}T12:00:00`)
  return `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}`
}

function yaEmpezo(clase, ahora) {
  if (!clase.fecha) return true
  const [h, m] = String(clase.hora ?? '00:00').split(':').map(Number)
  const inicio = new Date(`${clase.fecha}T00:00:00`)
  inicio.setHours(h || 0, m || 0, 0, 0)
  return inicio <= ahora
}

/** Sección «Cortesías» del panel del coach: cuántas le quedan y en qué clase darlas. */
export default function CortesiasCoachSeccion({ nombreCoach = 'Coach' }) {
  const queryClient = useQueryClient()
  const [abierta, setAbierta] = useState(null)
  const rango = useMemo(() => {
    const hoy = new Date()
    const fin = new Date(hoy)
    fin.setDate(hoy.getDate() + DIAS_ADELANTE - 1)
    return { from: iso(hoy), to: iso(fin) }
  }, [])

  const resumenQuery = useQuery({ queryKey: ['cortesiaCoach', 'resumen'], queryFn: getCortesiaCoachResumenApi, staleTime: 30_000 })
  const agendaQuery = useQuery({
    queryKey: ['cortesiaCoach', 'agenda', rango.from, rango.to],
    queryFn: () => getMyCoachAgendaApi(rango),
    staleTime: 30_000,
  })

  const clases = useMemo(() => {
    const ahora = new Date()
    return mapAgendaToCoachClassRows(agendaQuery.data?.occurrences ?? [], nombreCoach)
      .filter((c) => c.occurrenceId && !yaEmpezo(c, ahora) && String(c.estado).toLowerCase() !== 'cancelada')
  }, [agendaQuery.data, nombreCoach])

  const resumen = resumenQuery.data
  const porcentaje = resumen && resumen.limit > 0 ? Math.round((resumen.used / resumen.limit) * 100) : 0

  return (
    <div className={styles.wrap}>
      <section className={styles.resumen} aria-label="Tus cortesías del mes">
        <span className={styles.icono} aria-hidden="true"><Gift size={22} /></span>
        <div className={styles.resumenTexto}>
          <p className={styles.etiqueta}>Tus cortesías de este mes</p>
          {resumenQuery.isLoading && <p className={styles.numero}>…</p>}
          {resumenQuery.isError && <p className={styles.error}>No se pudo revisar cuántas te quedan. Recarga la página.</p>}
          {resumen && (
            <>
              <p className={styles.numero}><strong>{resumen.remaining}</strong> de {resumen.limit} disponibles</p>
              <div className={styles.barra} role="progressbar" aria-label="Cortesías usadas" aria-valuemin={0} aria-valuemax={resumen.limit} aria-valuenow={resumen.used}>
                <span style={{ width: `${porcentaje}%` }} />
              </div>
              <p className={styles.ayuda}>
                {resumen.limit === 0
                  ? 'El estudio no tiene habilitadas las cortesías de coach. Pídele al administrador que las active.'
                  : `Has usado ${resumen.used}. Se reinician el día 1 de cada mes.`}
              </p>
            </>
          )}
        </div>
      </section>

      <details className={styles.comoFunciona}>
        <summary><Info size={16} aria-hidden="true" />¿Cómo funcionan?</summary>
        <ul>
          <li>Solo puedes darlas en <strong>tus propias clases</strong>, por ejemplo cuando no hay recepción.</li>
          <li>El cliente recibe un lugar sin costo; <strong>no cuenta para tu pago</strong>.</li>
          <li>Si la reserva se cancela, la cortesía vuelve a estar disponible.</li>
          <li>Queda registrada en la actividad del estudio.</li>
        </ul>
      </details>

      <section className={styles.clases} aria-label="Elige la clase">
        <h3 className={styles.subtitulo}><CalendarDays size={16} aria-hidden="true" />Elige la clase (próximos {DIAS_ADELANTE} días)</h3>
        {agendaQuery.isLoading && <p className={styles.vacio}>Cargando tus clases…</p>}
        {agendaQuery.isError && <p className={styles.error}>No se pudieron cargar tus clases. Recarga la página.</p>}
        {!agendaQuery.isLoading && !agendaQuery.isError && clases.length === 0 && (
          <p className={styles.vacio}>No tienes clases en los próximos {DIAS_ADELANTE} días.</p>
        )}
        <ul className={styles.lista}>
          {clases.map((c) => {
            const libres = Math.max(0, (c.cupoMax ?? 0) - (c.cupoActual ?? 0))
            const estaAbierta = abierta === c.occurrenceId
            return (
              <li key={c.occurrenceId} className={`${styles.clase} ${estaAbierta ? styles.claseAbierta : ''}`}>
                <button type="button" className={styles.claseBoton} aria-expanded={estaAbierta} onClick={() => setAbierta(estaAbierta ? null : c.occurrenceId)}>
                  <span className={styles.claseHora}>{c.hora}</span>
                  <span className={styles.claseInfo}>
                    <span className={styles.claseNombre}>{c.nombre}</span>
                    <span className={styles.claseFecha}>{fechaLarga(c.fecha)}</span>
                  </span>
                  <span className={`${styles.libres} ${libres === 0 ? styles.llena : ''}`}>{libres === 0 ? 'Llena' : `${libres} ${libres === 1 ? 'libre' : 'libres'}`}</span>
                  <ChevronDown size={16} className={`${styles.flecha} ${estaAbierta ? styles.flechaAbierta : ''}`} aria-hidden="true" />
                </button>
                {estaAbierta && (
                  <div className={styles.claseCuerpo}>
                    <CortesiaCoach
                      occurrenceId={c.occurrenceId}
                      lugaresLibres={libres}
                      titulo="Dar lugar de cortesía"
                      mostrarResumen={false}
                      onAsignada={() => queryClient.invalidateQueries({ queryKey: ['cortesiaCoach', 'agenda'] })}
                    />
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}

/** Tarjeta corta para el Dashboard del coach: cuántas cortesías le quedan y botón para darlas. */
export function TarjetaCortesiasCoach({ onAbrir }) {
  const resumenQuery = useQuery({ queryKey: ['cortesiaCoach', 'resumen'], queryFn: getCortesiaCoachResumenApi, staleTime: 30_000 })
  const resumen = resumenQuery.data
  if (resumenQuery.isError) return null
  return (
    <section className={styles.tarjeta} aria-label="Cortesías del mes">
      <span className={styles.icono} aria-hidden="true"><Gift size={20} /></span>
      <div className={styles.resumenTexto}>
        <p className={styles.etiqueta}>Cortesías del mes</p>
        <p className={styles.numero}>
          {resumen ? <><strong>{resumen.remaining}</strong> de {resumen.limit} disponibles</> : 'Revisando…'}
        </p>
        <p className={styles.ayuda}>Regala un lugar en tus clases, por ejemplo cuando no hay recepción.</p>
      </div>
      <button type="button" className={styles.tarjetaBoton} onClick={onAbrir} disabled={!resumen || resumen.limit === 0}>
        Dar cortesía
      </button>
    </section>
  )
}
