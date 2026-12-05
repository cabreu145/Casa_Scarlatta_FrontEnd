import { useState, useEffect, useMemo } from 'react'
import { useClasesStore } from '@/stores/clasesStore'
import { useCoachesStore } from '@/stores/coachesStore'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { getMyCoachAgendaApi } from '@/services/coachAgendaApiService'
import { buildCoachMetricsFromOccurrences, getTodayOccurrences, mapAgendaToCoachClassRows } from './coachAgendaUtils'
import {
  LayoutDashboard, CalendarDays,
  LogOut, ArrowLeft, X, ChevronLeft, ChevronRight, Menu
} from 'lucide-react'
import { useReservasStore } from '@/stores/reservasStore'
import { useUsuariosStore } from '@/stores/usuariosStore'
import { useOccurrenceRosterQuery, usePublicCoachesQuery } from '@/hooks/useApiQueries'
import CoachAvatar from '@/components/common/CoachAvatar'
import { normalizeDiscipline } from '@/utils/discipline'
import { getClassDisplayTime, getClassTimeToken } from '@/utils/classSchedule'
import SeatMapViewer from '@/features/clases/SeatMapViewer'
import WaitlistModal from '@/components/shared/WaitlistModal'
import CortesiaCoach from '@/features/cortesias/CortesiaCoach'
import s from './CoachPanel.module.css'

// â”€â”€ Data â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const DAY_KEY_TO_NAME = {
  lun: 'Lunes', mar: 'Martes', mie: 'Miércoles',
  jue: 'Jueves', vie: 'Viernes', sab: 'Sábado', dom: 'Domingo',
}

const PERF_BARS = [
  { label: 'Stride Power',   pct: 90 },
  { label: 'Stride HIIT',    pct: 75 },
  { label: 'Stride Fuerza',  pct: 55 },
  { label: 'Stride Weekend', pct: 30 },
]

const hoyFecha = new Date()
const MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre']
const DIAS_SEMANA = ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado']

const SECTION_META = {
  dashboard:    {
    title: 'Dashboard',
    sub: `${DIAS_SEMANA[hoyFecha.getDay()]}, ${hoyFecha.getDate()} de ${MESES[hoyFecha.getMonth()]} · Casa Scarlatta`
  },
  'mis-clases': { title: 'Mis Clases', sub: '' },
}

const getDisciplineLabel = (value) => {
  const normalized = normalizeDiscipline(value)
  if (normalized === 'slow') return 'SLOW'
  if (normalized === 'stryde') return 'STRYDE X'
  return 'Sin tipo'
}

const isSlowDiscipline = (value) => normalizeDiscipline(value) === 'slow'

// Helper: inicio de semana (lunes) dado un offset en semanas
function calcInicioSemana(offsetSemanas) {
  const base = new Date()
  base.setDate(base.getDate() - (base.getDay() === 0 ? 6 : base.getDay() - 1) + offsetSemanas * 7)
  base.setHours(0, 0, 0, 0)
  return base
}

// â”€â”€ Helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function availColor(booked, cap) {
  const ratio = booked / cap
  if (ratio >= 0.9) return 'red'
  if (ratio >= 0.6) return 'orange'
  return 'green'
}

function classStatusLabel(booked, cap) {
  const ratio = booked / cap
  if (ratio >= 1)   return { label: 'Clase llena',  cls: 'danger'  }
  if (ratio >= 0.8) return { label: 'Casi llena',   cls: 'warning' }
  return              { label: 'Con espacio',   cls: 'success' }
}

function isClasePasada(c) {
  if (c.fecha) {
    const timeToken = getClassTimeToken(c)
    if (!timeToken) return false
    const [h, m] = timeToken.split(':').map(Number)
    const fin = new Date(c.fecha + 'T00:00:00')
    fin.setHours(h, m, 0, 0)
    return fin <= new Date()
  }
  const today = new Date()
  const DIAS = ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado']
  const targetDow = DIAS.indexOf(c.dia)
  if (targetDow === -1) return false
  const diff = targetDow - today.getDay()
  const occurrence = new Date(today)
  occurrence.setDate(today.getDate() + diff)
  const timeToken = getClassTimeToken(c)
  if (!timeToken) return false
  const [h, m] = timeToken.split(':').map(Number)
  occurrence.setHours(h, m, 0, 0)
  return occurrence <= today
}

function statusColor(cls) {
  if (cls === 'danger')  return { background:'rgba(232,90,90,0.12)',  color:'#E85A5A', border:'1px solid rgba(232,90,90,0.2)' }
  if (cls === 'warning') return { background:'rgba(232,146,74,0.12)', color:'#E8924A', border:'1px solid rgba(232,146,74,0.2)' }
  return                        { background:'rgba(92,185,122,0.12)', color:'#5CB97A', border:'1px solid rgba(92,185,122,0.2)' }
}

// â”€â”€ Component â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export default function CoachPanel() {
  const navigate = useNavigate()
  const [activeSection, setActiveSection] = useState('dashboard')
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const KEYS = ['dom','lun','mar','mie','jue','vie','sab']
  const [selectedDay, setSelectedDay] = useState(KEYS[new Date().getDay()])
  const [weekOffset, setWeekOffset]   = useState(0)
  const [modalClass, setModalClass]       = useState(null)  // class object | null
  const [waitlistClass, setWaitlistClass] = useState(null)  // class object | null
  const [viewMapClass, setViewMapClass]   = useState(null)  // { cls, occurrenceId } | null
  const { usuario, logout } = useAuth()
  const { clases } = useClasesStore()
  const { coaches } = useCoachesStore()
  const useApiMode = (
    import.meta.env.VITE_USE_API_AUTH === 'true' &&
    import.meta.env.VITE_USE_API_CLASSES === 'true' &&
    import.meta.env.VITE_USE_API_RESERVATIONS === 'true' &&
    import.meta.env.VITE_USE_API_WAITLIST === 'true'
  )
  const publicCoachesQuery = usePublicCoachesQuery({ enabled: useApiMode && usuario?.rol === 'coach' })
  const [agendaLoading, setAgendaLoading] = useState(false)
  const [agendaError, setAgendaError] = useState(null)
  const [agendaOccurrences, setAgendaOccurrences] = useState([])
  const coachDirectory = useApiMode ? (publicCoachesQuery.data ?? []) : coaches
  const coachData = coachDirectory.find((c) =>
    String(c.userId ?? c.user_id ?? '') === String(usuario?.id ?? '') ||
    c.email === usuario?.email ||
    String(c.coachId ?? c.id ?? '') === String(usuario?.coachId ?? '') ||
    c.nombre === usuario?.nombre ||
    c.name === usuario?.nombre
  )
  const misClasesFallback = clases.filter(c =>
    (coachData && (String(c.coachId) === String(coachData.id) || c.coachNombre === coachData.nombre)) ||
    c.coachNombre === usuario?.nombre
  )
  const misClases = useApiMode
    ? mapAgendaToCoachClassRows(agendaOccurrences, usuario?.nombre ?? 'Coach')
    : misClasesFallback
  const hoy = new Date()
  const DIAS = ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado']
  const diaHoy = DIAS[hoy.getDay()]
  const hoyISO = `${hoy.getFullYear()}-${String(hoy.getMonth()+1).padStart(2,'0')}-${String(hoy.getDate()).padStart(2,'0')}`
  const clasesHoy = useMemo(() => {
    if (useApiMode) {
  const todayOccurrences = getTodayOccurrences(agendaOccurrences, hoy)
  return mapAgendaToCoachClassRows(todayOccurrences, usuario?.nombre ?? 'Coach')
}
    return misClases.filter(c => c.fecha ? c.fecha === hoyISO : c.dia === diaHoy)
  }, [agendaOccurrences, diaHoy, hoy, hoyISO, misClases, useApiMode, usuario?.nombre])
  const coachMetricsApi = useMemo(
    () => buildCoachMetricsFromOccurrences(agendaOccurrences, hoy),
    [agendaOccurrences, hoy]
  )
  const perfBars = useMemo(() => {
    if (!useApiMode) return PERF_BARS
    const cuposPct = coachMetricsApi.capacidadTotal > 0
      ? Math.round((coachMetricsApi.cuposDisponibles / coachMetricsApi.capacidadTotal) * 100)
      : 0
    return [
      { label: 'Clases semana', pct: Math.max(0, Math.min(100, coachMetricsApi.totalClasesSemana * 10)) },
      { label: 'Clases hoy', pct: Math.max(0, Math.min(100, coachMetricsApi.clasesHoy * 20)) },
      { label: 'Ocupacion promedio', pct: Math.max(0, Math.min(100, coachMetricsApi.ocupacionPromedioPct)) },
      { label: 'Cupos libres', pct: Math.max(0, Math.min(100, cuposPct)) },
    ]
  }, [coachMetricsApi, useApiMode])

  // â”€â”€ Semana dinÃ¡mica â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const inicioSem = useMemo(() => calcInicioSemana(weekOffset), [weekOffset])
  const finSem = useMemo(() => {
    const d = new Date(inicioSem)
    d.setDate(inicioSem.getDate() + 6)
    return d
  }, [inicioSem])
  useEffect(() => {
    if (!useApiMode || usuario?.rol !== 'coach') return
    const from = `${inicioSem.getFullYear()}-${String(inicioSem.getMonth() + 1).padStart(2, '0')}-${String(inicioSem.getDate()).padStart(2, '0')}`
    const to = `${finSem.getFullYear()}-${String(finSem.getMonth() + 1).padStart(2, '0')}-${String(finSem.getDate()).padStart(2, '0')}`
    let active = true
    setAgendaLoading(true)
    setAgendaError(null)
    getMyCoachAgendaApi({ from, to })
      .then((agenda) => {
        if (!active) return
        setAgendaOccurrences(agenda?.occurrences ?? [])
      })
      .catch((err) => {
        if (!active) return
        setAgendaOccurrences([])
        setAgendaError(err?.message ?? 'No se pudo cargar agenda de coach')
      })
      .finally(() => {
        if (active) setAgendaLoading(false)
      })
    return () => { active = false }
  }, [finSem, inicioSem, useApiMode, usuario?.rol])
  const semanaLabel = inicioSem.getMonth() === finSem.getMonth()
    ? `Semana del ${inicioSem.getDate()} al ${finSem.getDate()} de ${MESES[finSem.getMonth()]}`
    : `Semana del ${inicioSem.getDate()} de ${MESES[inicioSem.getMonth()]} al ${finSem.getDate()} de ${MESES[finSem.getMonth()]}`

  const WEEK_DAY_KEYS  = ['lun','mar','mie','jue','vie','sab','dom']
  const WEEK_DAY_NAMES = ['Lun','Mar','Mié','Jue','Vie','Sáb','Dom']
  const WEEK_DAYS = Array.from({ length: 7 }, (_, i) => {
    const d    = new Date(inicioSem)
    d.setDate(inicioSem.getDate() + i)
    const diaNombre = DIAS_SEMANA[d.getDay()]
    const y  = d.getFullYear()
    const m  = String(d.getMonth() + 1).padStart(2, '0')
    const dd = String(d.getDate()).padStart(2, '0')
    const isoDate = `${y}-${m}-${dd}`
    const clasesDelDia = misClases.filter(c =>
      c.fecha ? c.fecha === isoDate : c.dia === diaNombre
    )
    return {
      key:       WEEK_DAY_KEYS[i],
      name:      WEEK_DAY_NAMES[i],
      num:       d.getDate(),
      isoDate,
      isToday:   d.toDateString() === hoy.toDateString(),
      hasClases: clasesDelDia.length > 0,
    }
  })
  // ESC closes modal
  useEffect(() => {
    function onKey(e) { if (e.key === 'Escape') setModalClass(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    document.body.style.overflow = isSidebarOpen ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [isSidebarOpen])

  const meta = SECTION_META[activeSection]

  function openModal(cls) { setModalClass(cls) }
  function closeModal()   { setModalClass(null) }

  const navLinks = [
    { key: 'dashboard',  icon: LayoutDashboard, label: 'Dashboard',  badge: null },
    { key: 'mis-clases', icon: CalendarDays, label: 'Mis Clases', badge: misClases.length > 0 ? String(misClases.length) : null },
  ]

  return (
    <div className={s.root}>
      {/* â”€â”€ SIDEBAR â”€â”€ */}
      <aside id="coach-sidebar" className={`${s.sidebar} ${isSidebarOpen ? s.sidebarOpen : ''}`}>
        <div className={s.sidebarLogo}>
          <span className={s.logoBrand}>casa</span>
          <span className={s.logoStudio}>Scarlatta</span>
          <span className={s.logoBadge}>Coach</span>
        </div>

        <nav className={s.navSection}>
          <div className={s.navLabel}>Principal</div>
          {navLinks.map(({ key, icon: Icon, label, badge }) => (
            <button
              key={key}
              className={`${s.navItem} ${activeSection === key ? s.active : ''}`}
              onClick={() => { setActiveSection(key); setIsSidebarOpen(false) }}
            >
              <span className={s.navIcon}><Icon size={16} strokeWidth={1.8} /></span>
              {label}
              {badge && <span className={s.badgeCount}>{badge}</span>}
            </button>
          ))}
        </nav>

        <div className={s.sidebarFooter}>
          <button className={s.logoutBtn} onClick={() => { logout(); navigate('/') }}>
            <LogOut size={14} strokeWidth={2} />
            Cerrar sesión
          </button>
          <button className={s.backBtn} onClick={() => navigate('/')}>
            <ArrowLeft size={13} /> Volver al sitio
          </button>
        </div>
      </aside>

      {/* â”€â”€ MAIN â”€â”€ */}
      <main className={s.main}>
        {/* TOPBAR */}
        <div className={s.topbar}>
          <div className={s.topbarLeft}>
            <button
              className={s.menuBtn}
              onClick={() => setIsSidebarOpen((v) => !v)}
              aria-label="Abrir menu"
              aria-expanded={isSidebarOpen}
              aria-controls="coach-sidebar"
            >
              <Menu size={18} strokeWidth={2} />
            </button>
            <div className={s.topbarHeading}>
              <h1>{meta.title}</h1>
              <p>{activeSection === 'mis-clases' ? semanaLabel : meta.sub}</p>
            </div>
          </div>
          <div className={s.topbarRight}>
            <div className={s.topbarProfile}>
              <div>
                <div className={s.coachName}>Coach · {usuario?.nombre ?? 'Coach'}</div>
                <div className={s.coachRole}>{usuario?.especialidad ?? ''}</div>
              </div>
              <CoachAvatar
                name={usuario?.nombre}
                avatarUrl={coachData?.avatarUrl ?? coachData?.foto}
                size={36}
                className={s.coachAvatar}
                objectPosition="top center"
              />
            </div>
          </div>
        </div>

        {/* CONTENT */}
        <div className={s.content}>

          {/* â•â•â• DASHBOARD â•â•â• */}
          <div className={`${s.section} ${activeSection === 'dashboard' ? s.active : ''}`}>
            {/* Greeting */}
            <div className={s.greeting}>
              <h1 className={s.greetingTitle}>Hola, {usuario?.nombre?.split(' ')[0] ?? 'Coach'} 👋</h1>
              <p className={s.greetingSub}>
                Tienes <strong style={{ color:'var(--blush)' }}>{clasesHoy.length} {clasesHoy.length === 1 ? 'clase' : 'clases'}</strong> hoy · {diaHoy}, {hoy.getDate()} de {['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'][hoy.getMonth()]}
              </p>
            </div>

            {/* Today + Quick perf */}
            <div className={s.grid3}>
              <div className={s.card}>
                <div className={s.cardHeader}>
                  <div>
                    <div className={s.cardTitle}>Clases de hoy</div>
                    <div className={s.cardSubtitle}>{diaHoy}, {hoy.getDate()} de {['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'][hoy.getMonth()]}</div>
                  </div>
                  <span className={`${s.pill} ${s.pillStride}`}>{clasesHoy.length} {clasesHoy.length === 1 ? 'clase' : 'clases'}</span>
                </div>
                <div className={s.cardBody}>
                  {useApiMode && agendaLoading ? (
                    <p style={{ textAlign:'center', color:'var(--muted)', fontSize:13, padding:'20px 0' }}>
                      Cargando clases de hoy...
                    </p>
                  ) : useApiMode && agendaError ? (
                    <p style={{ textAlign:'center', color:'#e85a5a', fontSize:13, padding:'20px 0' }}>
                      No se pudieron cargar las clases de hoy.
                    </p>
                  ) : useApiMode && clasesHoy.length === 0 ? (
                    <p style={{ textAlign:'center', color:'var(--muted)', fontSize:13, padding:'20px 0' }}>
                      No tienes clases asignadas hoy.
                    </p>
                  ) : clasesHoy.map(cls => {
                    const booked = cls.cupoActual
                    const cap = cls.cupoMax
                    const color = availColor(booked, cap)
                    return (
                      <div key={cls.id} className={s.classCardToday} onClick={() => openModal(cls)}>
                        <div className={s.classTimeBlock}>
                          <div className={s.classTime}>{getClassDisplayTime(cls)}</div>
                          <div className={s.classDuration}>60 min</div>
                        </div>
                        <div className={s.classDivider} />
                        <div className={s.classInfo}>
                          <div className={s.className}>{cls.nombre}</div>
                          <div className={s.classMeta}>
                            <span className={`${s.pill} ${isSlowDiscipline(cls.discipline ?? cls.classDiscipline ?? cls.tipo) ? s.pillSlow : s.pillStride}`}>
                              {getDisciplineLabel(cls.discipline ?? cls.classDiscipline ?? cls.tipo)}
                            </span>
                            <span className={s.classLocation}>Sala Principal</span>
                          </div>
                        </div>
                        <div className={s.classAvailability}>
                          <div className={`${s.availCount} ${s[color]}`}>{cls.cupoActual} / {cls.cupoMax}</div>
                          <div className={s.availBar}>
                            <div className={`${s.availFill} ${s[color]}`} style={{ width: `${cls.cupoActual / cls.cupoMax * 100}%` }} />
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Quick performance */}
              <div className={s.card}>
                <div className={s.cardHeader}>
                  <div>
                    <div className={s.cardTitle}>Esta semana</div>
                    <div className={s.cardSubtitle}>
                      {useApiMode
                        ? `${coachMetricsApi.totalClasesSemana} clases · ${coachMetricsApi.alumnosTotales}/${coachMetricsApi.capacidadTotal} inscritos`
                        : 'Ocupación por clase'}
                    </div>
                  </div>
                </div>
                <div className={s.cardBody}>
                  {useApiMode && agendaLoading ? (
                    <p style={{ textAlign:'center', color:'var(--muted)', fontSize:13, padding:'20px 0' }}>
                      Cargando métricas semanales...
                    </p>
                  ) : useApiMode && agendaError ? (
                    <p style={{ textAlign:'center', color:'#e85a5a', fontSize:13, padding:'20px 0' }}>
                      No se pudieron calcular métricas de agenda.
                    </p>
                  ) : (
                    perfBars.map(({ label, pct }) => (
                      <div key={label} className={s.perfRow}>
                        <div className={s.perfLabel}>{label}</div>
                        <div className={s.perfBar}><div className={s.perfFill} style={{ width: `${pct}%` }} /></div>
                        <div className={s.perfPct}>{pct}%</div>
                      </div>
                    ))
                  )}
	                </div>
	              </div>
	            </div>
	            {/* Full week table */}
	            <div className={s.card}>
              <div className={s.cardHeader}>
                <div>
                  <div className={s.cardTitle}>Todas mis clases esta semana</div>
                  <div className={s.cardSubtitle}>{semanaLabel}</div>
                </div>
              </div>
              {useApiMode && agendaLoading ? (
                <div style={{ textAlign:'center', color:'var(--muted)', fontSize:13, padding:'20px 0' }}>
                  Cargando agenda semanal...
                </div>
              ) : useApiMode && !agendaLoading && !agendaError && misClases.length === 0 ? (
                <div style={{ textAlign:'center', color:'var(--muted)', fontSize:13, padding:'20px 0' }}>
                  No tienes clases asignadas esta semana.
                </div>
              ) : (
                <WeekTable classes={misClases} onOpen={openModal} onOpenWaitlist={setWaitlistClass} onViewMap={cls => { const oId = cls.occurrenceId ?? cls.occurrence_id ?? null; if (oId) setViewMapClass({ cls, occurrenceId: oId, fecha: cls.fecha ? new Date(cls.fecha + 'T12:00:00') : null }) }} />
              )}
            </div>
          </div>

          {/* â•â•â• MIS CLASES â•â•â• */}
          <div className={`${s.section} ${activeSection === 'mis-clases' ? s.active : ''}`}>
            <div style={{ marginBottom: 24 }}>
              <h1 style={{ fontFamily:'var(--font-display)', fontSize:30, fontStyle:'italic', fontWeight:400 }}>Mis Clases</h1>
              <p style={{ fontSize:13, color:'var(--muted)', marginTop:4 }}>Alumnos inscritos en tus clases</p>
            </div>

            {/* Week navigation header */}
            <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:12 }}>
              <button
                onClick={() => { setWeekOffset(w => w - 1); setSelectedDay('lun') }}
                style={{
                  background:'rgba(255,255,255,0.06)', border:'1px solid rgba(255,255,255,0.1)',
                  borderRadius:8, width:32, height:32, display:'flex', alignItems:'center',
                  justifyContent:'center', cursor:'pointer', color:'var(--blush)', flexShrink:0,
                  transition:'background 0.2s',
                }}
                onMouseEnter={e => e.currentTarget.style.background='rgba(255,255,255,0.12)'}
                onMouseLeave={e => e.currentTarget.style.background='rgba(255,255,255,0.06)'}
              >
                <ChevronLeft size={16} strokeWidth={2} />
              </button>

              <span style={{
                flex:1, textAlign:'center', fontFamily:'var(--font-body)',
                fontSize:12, fontWeight:600, color:'rgba(255,255,255,0.45)',
                letterSpacing:'0.1em', textTransform:'uppercase',
              }}>
                {semanaLabel}
              </span>

              <button
                onClick={() => { setWeekOffset(w => w + 1); setSelectedDay('lun') }}
                style={{
                  background:'rgba(255,255,255,0.06)', border:'1px solid rgba(255,255,255,0.1)',
                  borderRadius:8, width:32, height:32, display:'flex', alignItems:'center',
                  justifyContent:'center', cursor:'pointer', color:'var(--blush)', flexShrink:0,
                  transition:'background 0.2s',
                }}
                onMouseEnter={e => e.currentTarget.style.background='rgba(255,255,255,0.12)'}
                onMouseLeave={e => e.currentTarget.style.background='rgba(255,255,255,0.06)'}
              >
                <ChevronRight size={16} strokeWidth={2} />
              </button>
            </div>

            {/* Week day tabs */}
            <div className={s.weekNav}>
              {WEEK_DAYS.map(d => (
                <button
                  key={d.key}
                  className={`${s.weekDayBtn} ${selectedDay === d.key ? s.active : ''}`}
                  onClick={() => setSelectedDay(d.key)}
                  style={d.isToday && selectedDay !== d.key ? { outline:'1px solid rgba(194,107,122,0.4)' } : undefined}
                >
                  <div className={s.wdbName}>{d.name}</div>
                  <div className={s.wdbNum}>{d.num}</div>
                  <span className={s.wdbDot} style={{ visibility: d.hasClases ? 'visible' : 'hidden' }} />
                </button>
              ))}
            </div>

            {/* All classes table */}
            {(() => {
              const dayName  = DAY_KEY_TO_NAME[selectedDay]
              const dayData  = WEEK_DAYS.find(d => d.key === selectedDay)
              const filtered = misClases.filter(c =>
                c.fecha ? c.fecha === dayData?.isoDate : c.dia === dayName
              )
              return filtered.length > 0 ? (
                <div className={s.card}>
                  <MisClasesTable classes={filtered} onOpen={openModal} onOpenWaitlist={setWaitlistClass} onViewMap={cls => { const oId = cls.occurrenceId ?? cls.occurrence_id ?? null; if (oId) setViewMapClass({ cls, occurrenceId: oId, fecha: cls.fecha ? new Date(cls.fecha + 'T12:00:00') : null }) }} />
                </div>
              ) : (
                <div className={s.card}>
                  <div style={{ textAlign:'center', padding:'48px 24px' }}>
                    <div style={{ fontSize:32, marginBottom:12, opacity:0.4 }}>📅</div>
                    <p style={{ fontFamily:'var(--font-display)', fontSize:18, fontStyle:'italic', color:'rgba(255,255,255,0.5)', marginBottom:6 }}>Sin clases este día</p>
                    <p style={{ fontSize:12, color:'var(--muted)' }}>No tienes clases programadas para el {dayName.toLowerCase()}</p>
                  </div>
                </div>
              )
            })()}
          </div>

        </div>{/* /content */}
      </main>

      <div
        className={`${s.sidebarBackdrop} ${isSidebarOpen ? s.open : ''}`}
        onClick={() => setIsSidebarOpen(false)}
      />

      {/* â”€â”€ MODAL â”€â”€ */}
      <div
        className={`${s.modalOverlay} ${modalClass ? s.open : ''}`}
        onClick={e => { if (e.target === e.currentTarget) closeModal() }}
      >
        {modalClass && <ClassModal cls={modalClass} onClose={closeModal} useApiMode={useApiMode} />}
      </div>

      {waitlistClass && (
        <WaitlistModal
          occurrenceId={waitlistClass.occurrenceId ?? waitlistClass.occurrence_id ?? null}
          claseNombre={waitlistClass.nombre}
          dayLabel={`${waitlistClass.dia ?? ''} · ${getClassDisplayTime(waitlistClass)}`}
          onClose={() => setWaitlistClass(null)}
        />
      )}

      {viewMapClass && (
        <SeatMapViewer
          cls={viewMapClass.cls}
          occurrenceId={viewMapClass.occurrenceId}
          fecha={viewMapClass.fecha}
          onClose={() => setViewMapClass(null)}
        />
      )}
    </div>
  )
}

// â”€â”€ Sub-components â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function WeekTable({ classes, onOpen, onOpenWaitlist, onViewMap }) {
  const s2 = s
  const hoy = new Date()
  const DIAS = ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado']
  const diaHoy = DIAS[hoy.getDay()]
  return (
    <div className={s2.tableContainer}>
    <table className={s2.weekTable}>
      <thead>
        <tr>
          <th>Día</th>
          <th>Hora</th>
          <th>Clase</th>
          <th>Tipo</th>
          <th>Alumnos</th>
          <th>Ocupación</th>
          <th></th>
        </tr>
      </thead>
      <tbody>
        {classes.map(cls => {
          const color = availColor(cls.cupoActual, cls.cupoMax)
          const esHoy = cls.dia === diaHoy
          const isMapCls = ['slow','stryde'].includes(normalizeDiscipline(cls.discipline ?? cls.classDiscipline ?? cls.tipo))
          const hasOcc = Boolean(cls.occurrenceId ?? cls.occurrence_id)
          return (
            <tr
              key={cls.id}
              className={esHoy ? s2.todayRow : ''}
              style={{ cursor:'pointer' }}
              onClick={() => onOpen(cls)}
            >
              <td>
                {esHoy
                   ? <strong style={{ color:'var(--blush)' }}>{cls.dia} · hoy</strong>
                  : (() => {
                    const MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre']
                    if (cls.fecha) {
                      const d = new Date(cls.fecha + 'T12:00:00')
                      return `${cls.dia} ${d.getDate()} de ${MESES[d.getMonth()]}`
                    }
                    const idx = ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'].indexOf(cls.dia)
                    const d = new Date()
                    const diff = idx - d.getDay()
                    const fecha = new Date(d)
                    fecha.setDate(d.getDate() + (diff >= 0 ? diff : diff + 7))
                    return `${cls.dia} ${fecha.getDate()} de ${MESES[fecha.getMonth()]}`
                  })()
                }
              </td>
              <td><span className={s2.mono} style={{ color:'var(--blush)' }}>{getClassDisplayTime(cls)}</span></td>
              <td style={{ fontWeight:500, color:'#fff' }}>{cls.nombre}</td>
              <td><span className={`${s2.pill} ${isSlowDiscipline(cls.discipline ?? cls.classDiscipline ?? cls.tipo) ? s2.pillSlow : s2.pillStride}`}>{getDisciplineLabel(cls.discipline ?? cls.classDiscipline ?? cls.tipo)}</span></td>
              <td><span className={`${s2.mono} ${s2[color]}`} style={{ fontSize:13 }}>{cls.cupoActual} / {cls.cupoMax}</span></td>
              <td>
                {isClasePasada(cls) ? (
                  <span className={s2.pill} style={{ background:'rgba(120,120,120,0.15)', color:'#888', border:'1px solid rgba(120,120,120,0.2)' }}>Finalizada</span>
                ) : cls.cupoActual >= cls.cupoMax ? (
                  <span className={s2.pill} style={{ background:'rgba(232,90,90,0.12)', color:'#E85A5A', border:'1px solid rgba(232,90,90,0.2)' }}>Llena</span>
                ) : (
                  <div className={s2.availBar} style={{ width:60 }}>
                    <div className={`${s2.availFill} ${s2[color]}`} style={{ width:`${cls.cupoActual/cls.cupoMax*100}%` }} />
                  </div>
                )}
              </td>
              <td>
                <div style={{ display:'flex', gap:6 }}>
                  <button className={s2.btnSm} onClick={e => { e.stopPropagation(); onOpen(cls) }}>
                    Ver alumnos
                  </button>
                  {cls.cupoActual >= cls.cupoMax && (
                    <button className={s2.btnSm} style={{ background: 'rgba(245,158,11,0.12)', color: '#F59E0B', borderColor: 'rgba(245,158,11,0.25)' }} onClick={e => { e.stopPropagation(); onOpenWaitlist(cls) }}>
                      ⏳ Espera
                    </button>
                  )}
                  {isMapCls && hasOcc && (
                    <button className={s2.btnSm} style={{ background:'rgba(232,164,173,0.12)', color:'var(--blush)', borderColor:'rgba(232,164,173,0.25)' }} onClick={e => { e.stopPropagation(); onViewMap(cls) }}>
                      Ver mapa
                    </button>
                  )}
                </div>
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
    </div>
  )
}

function MisClasesTable({ classes, onOpen, onOpenWaitlist, onViewMap }) {
  const s2 = s
  const hoy = new Date()
  const DIAS = ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado']
  const diaHoy = DIAS[hoy.getDay()]
  return (
    <div className={s2.tableContainer}>
    <table className={s2.weekTable}>
      <thead>
        <tr>
          <th>Día</th>
          <th>Hora</th>
          <th>Clase</th>
          <th>Tipo</th>
          <th>Inscritos</th>
          <th>Estado</th>
          <th></th>
        </tr>
      </thead>
      <tbody>
        {classes.map(cls => {
          const color = availColor(cls.cupoActual, cls.cupoMax)
          const { label, cls: stCls } = classStatusLabel(cls.cupoActual, cls.cupoMax)
          const stStyle = statusColor(stCls)
          const esHoy = cls.dia === diaHoy
          const isMapCls2 = ['slow','stryde'].includes(normalizeDiscipline(cls.discipline ?? cls.classDiscipline ?? cls.tipo))
          const hasOcc2 = Boolean(cls.occurrenceId ?? cls.occurrence_id)
          return (
            <tr
              key={cls.id}
              className={esHoy ? s2.todayRow : ''}
              style={{ cursor:'pointer' }}
              onClick={() => onOpen(cls)}
            >
              <td>
                {esHoy
                  ? <strong style={{ color: 'var(--blush)' }}>{cls.dia} · hoy</strong>
                  : (() => {
                  const MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre']
                  if (cls.fecha) {
                    const d = new Date(cls.fecha + 'T12:00:00')
                    return `${cls.dia} ${d.getDate()} de ${MESES[d.getMonth()]}`
                  }
                  const idx = ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'].indexOf(cls.dia)
                  const d = new Date()
                  const diff = idx - d.getDay()
                  const fecha = new Date(d)
                  fecha.setDate(d.getDate() + (diff >= 0 ? diff : diff + 7))
                  return `${cls.dia} ${fecha.getDate()} de ${MESES[fecha.getMonth()]}`
                })()
                }
              </td>
              <td><span className={s2.mono} style={{ color: 'var(--blush)' }}>{getClassDisplayTime(cls)}</span></td>
              <td style={{ fontWeight:500, color:'#fff' }}>{cls.nombre}</td>
              <td><span className={`${s2.pill} ${isSlowDiscipline(cls.discipline ?? cls.classDiscipline ?? cls.tipo) ? s2.pillSlow : s2.pillStride}`}>{getDisciplineLabel(cls.discipline ?? cls.classDiscipline ?? cls.tipo)}</span></td>
              <td><span className={s2.mono} style={{ color: color === 'red' ? '#E85A5A' : color === 'orange' ? '#E8924A' : '#5CB97A', fontSize:13 }}>{cls.cupoActual} / {cls.cupoMax}</span></td>
              <td>
                {isClasePasada(cls)
                  ? <span className={s2.pill} style={{ background:'rgba(120,120,120,0.15)', color:'#888', border:'1px solid rgba(120,120,120,0.2)' }}>Finalizada</span>
                  : <span className={s2.pill} style={stStyle}>{label}</span>
                }
              </td>
              <td>
                <div style={{ display:'flex', gap:6 }}>
                  <button className={s2.btnSm} onClick={e => { e.stopPropagation(); onOpen(cls) }}>
                    Ver alumnos
                  </button>
                  {cls.cupoActual >= cls.cupoMax && (
                    <button className={s2.btnSm} style={{ background: 'rgba(245,158,11,0.12)', color: '#F59E0B', borderColor: 'rgba(245,158,11,0.25)' }} onClick={e => { e.stopPropagation(); onOpenWaitlist(cls) }}>
                      ⏳ Espera
                    </button>
                  )}
                  {isMapCls2 && hasOcc2 && (
                    <button className={s2.btnSm} style={{ background:'rgba(232,164,173,0.12)', color:'var(--blush)', borderColor:'rgba(232,164,173,0.25)' }} onClick={e => { e.stopPropagation(); onViewMap(cls) }}>
                      Ver mapa
                    </button>
                  )}
                </div>
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
    </div>
  )
}

function ClassModal({ cls, onClose, useApiMode = false }) {
  const s2 = s
  const { reservas } = useReservasStore()
  const { usuarios }           = useUsuariosStore()
  const occurrenceId = cls.occurrenceId ?? cls.occurrence_id ?? null
  const rosterQuery = useOccurrenceRosterQuery(occurrenceId, {
    includeCanceled: false,
    enabled: useApiMode && Boolean(occurrenceId),
    refetchInterval: occurrenceId ? 10_000 : false,
  })
  const reservasClase = (Array.isArray(reservas) ? reservas : []).filter((r) => {
    const matchesOccurrence = occurrenceId
      ? String(r.occurrenceId ?? '') === String(occurrenceId)
      : String(r.claseId ?? '') === String(cls.id)
    return matchesOccurrence && (r.estado === 'confirmada' || r.estado === 'no_asistio')
  })
  const alumnos = useApiMode
    ? (rosterQuery.data?.students ?? []).map((r) => ({
        ...r,
        nombreUsuario: r.name ?? `Usuario #${r.userId ?? r.user_id}`,
      }))
    : reservasClase.map(r => ({
        ...r,
        nombreUsuario: usuarios.find(u => u.id === r.userId)?.nombre ?? `Usuario #${r.userId}`,
      }))
  const currentCount = useApiMode ? (rosterQuery.data?.capacityCurrent ?? cls.cupoActual ?? 0) : (cls.cupoActual ?? 0)
  const avail = cls.cupoMax - currentCount
  const availColor2 = avail === 0 ? 'var(--danger)' : avail <= cls.cupoMax * 0.5 ? 'var(--warning)' : 'var(--success)'
  const pasada = isClasePasada(cls)
  const { label: statusLabel, cls: stCls } = pasada
    ? { label: 'Finalizada', cls: 'gray' }
    : classStatusLabel(currentCount, cls.cupoMax)
  const statusClr = pasada ? '#888' : stCls === 'danger' ? 'var(--danger)' : stCls === 'warning' ? 'var(--warning)' : 'var(--success)'
  const dayInfo = `${cls.dia} · ${getClassDisplayTime(cls)} · ${currentCount}/${cls.cupoMax} inscritos`

  return (
    <div className={s2.modal}>
      <div className={s2.modalHeader}>
        <div>
          <div className={s2.modalTitle}>{cls.nombre}</div>
          <div className={s2.modalSub}>{dayInfo}</div>
        </div>
        <button className={s2.modalClose} onClick={onClose}><X size={14} strokeWidth={2} /></button>
      </div>
      <div className={s2.modalStats}>
        <div className={s2.modalStat}>Capacidad: <strong>{cls.cupoMax}</strong></div>
        <div className={s2.modalStat}>Inscritos: <strong>{currentCount}</strong></div>
        <div className={s2.modalStat}>Disponibles: <strong style={{ color: availColor2 }}>{avail}</strong></div>
        <div className={s2.modalStat}>Estado: <strong style={{ color: statusClr }}>{statusLabel}</strong></div>
      </div>
      <div className={s2.modalBody}>
        {useApiMode && rosterQuery.isLoading ? (
          <p style={{ textAlign:'center', color:'var(--muted)', fontSize:13, padding:'20px 0' }}>
            Cargando roster de alumnos...
          </p>
        ) : useApiMode && rosterQuery.error ? (
          <p style={{ textAlign:'center', color:'var(--muted)', fontSize:13, padding:'20px 0' }}>
            {rosterQuery.error?.status === 403
              ? 'No tienes permisos para ver alumnos de esta clase.'
              : rosterQuery.error?.status === 404
                ? 'Ocurrencia no encontrada.'
                : rosterQuery.error?.status === 401
                  ? 'Sesión expirada o no autenticado.'
                  : 'No se pudo cargar roster de alumnos.'}
          </p>
        ) : alumnos.length === 0 ? (
          <p style={{ textAlign:'center', color:'var(--muted)', fontSize:13, padding:'20px 0' }}>
            {useApiMode && Number(currentCount ?? 0) > 0
              ? 'Hay inscritos, pero el listado detallado aún no está disponible.'
              : 'No hay alumnos inscritos aún'}
          </p>
        ) : alumnos.map(r => (
          <div key={r.reservationId ?? r.id ?? `${r.userId ?? r.user_id}-${r.nombreUsuario}`} className={s2.studentRow}>
            <div className={s2.studentAvatar}>{r.nombreUsuario?.charAt(0) ?? '?'}</div>
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span className={s2.studentName}>{r.nombreUsuario ?? `Usuario #${r.userId}`}</span>
                {r.isCourtesy && (
                  <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 20, background: 'rgba(168,85,247,0.15)', color: '#a855f7', letterSpacing: '0.06em' }}>
                    CORTESÍA
                  </span>
                )}
              </div>
              <div className={s2.studentSub}>
                {r.email ?? r.phone ?? 'Sin contacto'}
                {' · '}
                {r.equipmentLabel ?? r.equipment_type ?? r.equipmentType ?? r.spotLabel ?? r.spot_label ?? '—'}
              </div>
            </div>
            <span className={`${s2.statusBadge} ${s2.statusConfirmed}`}>
              {String(r.status ?? r.estado ?? '').toLowerCase() === 'no_asistio'
                ? 'No asistió'
                : String(r.status ?? r.estado ?? '').toLowerCase() === 'completada'
                  ? 'Completado'
                  : 'Confirmado'}
            </span>
          </div>
        ))}
        {useApiMode && occurrenceId && !pasada && (
          <CortesiaCoach occurrenceId={occurrenceId} lugaresLibres={avail} />
        )}
      </div>
      <div className={s2.modalFooter}>
        <span style={{ fontSize:12, color:'var(--muted)' }}>{currentCount} alumnos inscritos</span>
        <button className={`${s2.btn} ${s2.btnGhost}`} onClick={onClose}>Cerrar</button>
      </div>
    </div>
  )
}
