import { useState, useMemo, useRef, useEffect, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { useQueryClient } from '@tanstack/react-query'
import * as XLSX from 'xlsx'
import toast from 'react-hot-toast'
import { eliminarClaseConReservas } from '@/services/reservasService'
import { logClaseEliminada, logClaseCreada } from '@/services/actividadService'
import { useListaEsperaStore } from '@/stores/listaEsperaStore'
import { useAuthStore } from '@/stores/authStore'
import DateNavigator from '@/components/ui/DateNavigator'
import InfiniteList  from '@/components/ui/InfiniteList'
import PaginationControls from '@/components/ui/PaginationControls'
import { useClasses } from '@/hooks/useClasses'
import { useClasesStore } from '@/stores/clasesStore'
import { diaDesdefecha } from '@/utils/formatters'
import { normalizeDiscipline } from '@/utils/discipline'
import { getClassDisplayTime, getClassTimeToken } from '@/utils/classSchedule'
import { clampPage, paginateArray } from '@/utils/paginationUtils'
import { cancelOccurrenceApi, createClaseApi, createClassOccurrenceApi, deleteClaseApi, getClasesPaginatedApi } from '@/services/clasesApiService'
import { getOccurrencesForDateRangeApi } from '@/services/occurrencesApiService'
import { invalidateClassSideEffects } from '@/hooks/useApiQueries'
import { hasAnyPermission, hasPermission } from '@/auth/permissions'
import { buildClaseApiPayload } from '../classApiPayload'
import { buildAdminClasesApiQuery } from '../adminClassesApiUtils'
import {
  buildAdminClassOccurrenceRows,
  filterAdminClassRows,
} from '../adminClassOccurrenceUtils'
import styles from '../AdminPanel.module.css'
import cal from './ClasesCalendario.module.css'

const ABBR_DIA = {
  Lunes: 'LUN',
  Martes: 'MAR',
  Miercoles: 'MIE',
  Jueves: 'JUE',
  Viernes: 'VIE',
  Sabado: 'SAB',
  Domingo: 'DOM',
}

const isSlowDiscipline = (value) => normalizeDiscipline(value) === 'slow'

function resolveClassActionId(row) {
  return row?.claseId ?? row?.classId ?? row?.id ?? null
}

function Tag({ color, children }) {
  const cls = {
    green:  styles.tagGreen,
    red:    styles.tagRed,
    yellow: styles.tagYellow,
    blue:   styles.tagBlue,
    pink:   styles.tagPink,
    gray:   styles.tagGray,
  }[color] || styles.tagGreen
  return <span className={`${styles.miniTag} ${cls}`}>{children}</span>
}

function buildOccurrencePayloadFromImportedClass(clase, classPayload = {}) {
  const occurrenceDate = String(clase?.fecha ?? '').trim()
  const startTime = String(clase?.hora ?? classPayload?.start_time ?? '07:00').trim() || '07:00'
  const durationMin = Number(clase?.duracion ?? classPayload?.duration_minutes ?? 50) || 50
  const capacityMax = Number(clase?.cupoMax ?? classPayload?.capacity_max ?? 15) || 15
  const startDate = new Date(`${occurrenceDate}T${startTime}:00`)
  const endDate = new Date(startDate)
  endDate.setMinutes(endDate.getMinutes() + durationMin)
  const pad2 = (value) => String(value).padStart(2, '0')
  const endAt = `${endDate.getFullYear()}-${pad2(endDate.getMonth() + 1)}-${pad2(endDate.getDate())}T${pad2(endDate.getHours())}:${pad2(endDate.getMinutes())}:00`
  return {
    occurrence_date: occurrenceDate,
    start_at: `${occurrenceDate}T${startTime}:00`,
    end_at: endAt,
    duration_min: durationMin,
    capacity_max: capacityMax,
    coach_id: classPayload?.coach_id ?? null,
    status: 'programada',
  }
}

// Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬ Import Excel modal Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
function ModalImportarClases({ coaches, onImportar, onClose }) {
  const [clasesParseadas, setClasesParseadas] = useState([])
  const [errores,         setErrores]         = useState([])
  const [autoPublicarEn,  setAutoPublicarEn]  = useState(null)   // sugerencia automÃƒÂ¡tica
  const [modoPublicacion, setModoPublicacion] = useState('inmediato') // 'inmediato' | 'automatico' | 'personalizado'
  const [publicarEnCustom, setPublicarEnCustom] = useState('')   // datetime-local string
  const [cargando,        setCargando]        = useState(false)
  const [importando,      setImportando]      = useState(false)
  const [importProgress,  setImportProgress]  = useState({ done: 0, total: 0 })
  const fileInputRef = useRef(null)

  // Fecha/hora de publicaciÃƒÂ³n efectiva segÃƒÂºn el modo seleccionado
  const publicarEnFinal = (() => {
    if (modoPublicacion === 'inmediato') return null
    if (modoPublicacion === 'automatico') return autoPublicarEn
    if (modoPublicacion === 'personalizado' && publicarEnCustom) return publicarEnCustom
    return null
  })()

  const normalizar = (s) => String(s ?? '').toLowerCase().trim()
    .replace(/[ÃƒÂ¡ÃƒÂ ÃƒÂ¤]/g,'a').replace(/[ÃƒÂ©ÃƒÂ¨ÃƒÂ«]/g,'e').replace(/[ÃƒÂ­ÃƒÂ¬ÃƒÂ¯]/g,'i')
    .replace(/[ÃƒÂ³ÃƒÂ²ÃƒÂ¶]/g,'o').replace(/[ÃƒÂºÃƒÂ¹ÃƒÂ¼]/g,'u').replace(/ÃƒÂ±/g,'n')
    .replace(/[\s_\-()']/g,'')

  const descargarPlantilla = () => {
    const hoy = new Date()
    const lunes = new Date(hoy)
    lunes.setDate(hoy.getDate() + (7 - hoy.getDay() + 1) % 7 || 7) // prÃƒÂ³ximo lunes
    const fmtFecha = (d) => d.toISOString().split('T')[0]
    const addDias  = (d, n) => { const r = new Date(d); r.setDate(d.getDate() + n); return r }

    const muestra = [
      { Nombre: 'Stride Power',  Tipo: 'Stryde X', Coach: coaches[0]?.nombre ?? 'Coach', Fecha: fmtFecha(addDias(lunes,0)), Hora: '07:00', 'Duracion (min)': 50, Descripcion: 'Clase de potencia y cardio' },
      { Nombre: 'Slow Pilates',  Tipo: 'Slow',     Coach: coaches[1]?.nombre ?? coaches[0]?.nombre ?? 'Coach', Fecha: fmtFecha(addDias(lunes,0)), Hora: '09:00', 'Duracion (min)': 60, Descripcion: 'Pilates consciente' },
      { Nombre: 'Stride HIIT',   Tipo: 'Stryde X', Coach: coaches[0]?.nombre ?? 'Coach', Fecha: fmtFecha(addDias(lunes,1)), Hora: '19:00', 'Duracion (min)': 50, Descripcion: 'Alta intensidad' },
      { Nombre: 'Slow Stretch',  Tipo: 'Slow',     Coach: coaches[1]?.nombre ?? coaches[0]?.nombre ?? 'Coach', Fecha: fmtFecha(addDias(lunes,2)), Hora: '07:30', 'Duracion (min)': 55, Descripcion: 'Stretching profundo' },
    ]
    const ws = XLSX.utils.json_to_sheet(muestra)
    // Columnas con ancho ÃƒÂ³ptimo
    ws['!cols'] = [
      { wch: 20 }, // Nombre
      { wch: 12 }, // Tipo
      { wch: 22 }, // Coach
      { wch: 14 }, // Fecha
      { wch: 8  }, // Hora
      { wch: 16 }, // Duracion (min)
      { wch: 35 }, // Descripcion
    ]
    // Encabezado fijo al hacer scroll
    ws['!freeze'] = { xSplit: 0, ySplit: 1 }
    // Filtros automÃƒÂ¡ticos en encabezados
    const range = XLSX.utils.decode_range(ws['!ref'])
    ws['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r:0, c:0 }, e: { r:0, c: range.e.c } }) }
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Clases')
    XLSX.writeFile(wb, 'plantilla_clases_casa_scarlatta.xlsx')
    toast.success('Plantilla descargada')
  }

  const parsearFecha = (val) => {
    if (!val && val !== 0) return null
    const s = String(val).trim()
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s
    if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(s)) {
      const [d, m, y] = s.split('/'); return `${y}-${m.padStart(2,'0')}-${d.padStart(2,'0')}`
    }
    if (!isNaN(val) && Number(val) > 1000) {
      try {
        const info = XLSX.SSF.parse_date_code(Number(val))
        if (info) return `${info.y}-${String(info.m).padStart(2,'0')}-${String(info.d).padStart(2,'0')}`
      } catch { /* El contenido inválido se informa con la validación posterior. */ }
    }
    return null
  }

  const parsearHora = (val) => {
    if (!val && val !== 0) return '07:00'
    const s = String(val).trim()
    const match = s.match(/^(\d{1,2}):(\d{2}).*?(AM|PM)?$/i)
    if (match) {
      let h = parseInt(match[1]); const m = match[2]; const ampm = match[3]?.toUpperCase()
      if (ampm === 'PM' && h < 12) h += 12
      if (ampm === 'AM' && h === 12) h = 0
      return `${String(h).padStart(2,'0')}:${m}`
    }
    if (!isNaN(val) && Number(val) > 0 && Number(val) < 1) {
      const totalMins = Math.round(Number(val) * 24 * 60)
      return `${String(Math.floor(totalMins/60)).padStart(2,'0')}:${String(totalMins%60).padStart(2,'0')}`
    }
    return '07:00'
  }

  const calcPublicarEnAuto = (clases) => {
    const fechas = clases.map(c => c.fecha).filter(Boolean).sort()
    if (!fechas.length) return null
    const primeraFecha = new Date(fechas[0] + 'T00:00:00')
    const hoy = new Date(); hoy.setHours(0,0,0,0)
    if (primeraFecha <= hoy) return null
    const dow = primeraFecha.getDay()
    const daysToMon = dow === 0 ? 6 : dow - 1
    const lunes = new Date(primeraFecha); lunes.setDate(primeraFecha.getDate() - daysToMon)
    const domingo = new Date(lunes); domingo.setDate(lunes.getDate() - 1); domingo.setHours(23,59,59,0)
    return domingo.getTime() > Date.now() ? domingo.toISOString().split('.')[0] : null
  }

  const handleFile = async (file) => {
    if (!file) return
    setCargando(true); setClasesParseadas([]); setErrores([]); setAutoPublicarEn(null)
    try {
      const buffer = await file.arrayBuffer()
      const wb    = XLSX.read(buffer, { type: 'array', cellDates: false })
      const ws    = wb.Sheets[wb.SheetNames[0]]
      const raw   = XLSX.utils.sheet_to_json(ws, { defval: '' })
      if (!raw.length) { setErrores(['El archivo está vacío.']); setCargando(false); return }

      const errs = []
      const parsed = raw.map((row, i) => {
        const keys = Object.keys(row)
        const get  = (...cands) => { const k = keys.find(k => cands.includes(normalizar(k))); return k !== undefined ? row[k] : '' }

        const nombre  = String(get('nombre','name','clase','class')).trim()
        const tipo    = isSlowDiscipline(get('tipo','type','disciplina')) ? 'Slow' : 'Stryde X'
        const coachRaw = String(get('coach','instructor','entrenador')).trim()
        const coachMatch = coaches.find(c => coachRaw && (c.nombre.toLowerCase().includes(coachRaw.toLowerCase()) || coachRaw.toLowerCase().includes(c.nombre.toLowerCase())))
        const fecha   = parsearFecha(get('fecha','date','dia','fechaespecifica'))
        const hora    = parsearHora(get('hora','time','horario','horainicio'))
        const duracion  = Number(get('duracion','duration','duracionmin','minutos')) || 50
        const cupoMax   = tipo === 'Slow' ? 9 : 15
        const descripcion = String(get('descripcion','descripcion','description','desc')).trim()

        if (!nombre) errs.push(`Fila ${i+2}: Nombre vacío — se omitirá`)
        if (!fecha)  errs.push(`Fila ${i+2}: Fecha inválida — se omitirá`)

        return { _ok: !!nombre && !!fecha, nombre, tipo, coachId: coachMatch?.id ?? '', coachNombre: coachMatch?.nombre ?? coachRaw, fecha, dia: fecha ? diaDesdefecha(fecha) : '', hora, duracion, cupoMax, cupoActual: 0, descripcion }
      }).filter(c => c._ok).map(({  ...c }) => c)

      setErrores(errs)
      setClasesParseadas(parsed)

      const auto = calcPublicarEnAuto(parsed)
      setAutoPublicarEn(auto)
      // Si hay una sugerencia automÃ¡tica vÃ¡lida, seleccionarla por default
      setModoPublicacion(auto ? 'automatico' : 'inmediato')
      // Precargar el campo personalizado con la misma fecha auto para facilitar ediciÃƒÂ³n
      if (auto) setPublicarEnCustom(auto)
    } catch (e) { setErrores([`Error leyendo el archivo: ${e.message}`]) }
    finally { setCargando(false) }
  }

  const confirmar = async () => {
    if (modoPublicacion === 'personalizado' && !publicarEnCustom) {
      toast.error('Selecciona la fecha y hora de publicación')
      return
    }
    setImportando(true)
    setImportProgress({ done: 0, total: clasesParseadas.length })
    try {
      await onImportar(
        clasesParseadas.map(c => ({ ...c, ...(publicarEnFinal ? { publicarEn: publicarEnFinal } : {}) })),
        { onProgress: (done, total) => setImportProgress({ done, total }) }
      )
      const msg = publicarEnFinal
        ? `${clasesParseadas.length} clase${clasesParseadas.length !== 1 ? 's' : ''} programadas para ${new Date(publicarEnFinal).toLocaleString('es-MX', { weekday:'short', day:'2-digit', month:'short', hour:'2-digit', minute:'2-digit' })}`
        : `${clasesParseadas.length} clase${clasesParseadas.length !== 1 ? 's' : ''} publicadas inmediatamente`
      toast.success(msg)
      onClose()
    } finally {
      setImportando(false)
    }
  }

  return (
    <div className={styles.modalOverlay} style={{ display: 'flex' }} onClick={importando ? undefined : onClose}>
      <div className={styles.modal} style={{ maxWidth: 680, maxHeight: '90vh', overflowY: 'auto' }} onClick={e => e.stopPropagation()}>
        <h2 className={styles.modalTitle}>Importar clases desde Excel</h2>
        {importando && (
          <div style={{
            display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16,
            padding: '12px 16px', borderRadius: 10,
            background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)',
          }}>
            <span style={{ fontSize: 22, display: 'inline-block', animation: 'spin 1.2s linear infinite' }}>🕐</span>
            <div>
              <div style={{ fontFamily: 'var(--font-body)', fontWeight: 600, color: 'rgba(255,255,255,0.92)' }}>
                Subiendo clases... {importProgress.done} de {importProgress.total}
              </div>
              <div style={{ fontFamily: 'var(--font-body)', fontSize: 12, color: 'rgba(255,255,255,0.6)', marginTop: 2 }}>
                No cierres esta ventana, espera a que termine de subir todas las clases.
              </div>
            </div>
          </div>
        )}
        <style>{'@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }'}</style>

        {/* Ã¢â€â‚¬Ã¢â€â‚¬ Botones de acciÃƒÂ³n Ã¢â€â‚¬Ã¢â€â‚¬ */}
        <div style={{ display: 'flex', gap: 10, marginBottom: 20 }}>
          <button
            onClick={descargarPlantilla}
            style={{
              flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7,
              padding: '11px 16px', borderRadius: 10,
              border: '1px solid rgba(34,197,94,0.35)', background: 'rgba(34,197,94,0.08)',
              color: '#4ade80', fontFamily: 'var(--font-body)', fontSize: 13, fontWeight: 600,
              cursor: 'pointer', transition: 'all 0.15s',
            }}
          >
            <span style={{ fontSize: 16 }}>📥</span> Descargar plantilla
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            style={{
              flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7,
              padding: '11px 16px', borderRadius: 10,
              border: '1px solid rgba(232,164,173,0.35)', background: 'rgba(232,164,173,0.07)',
              color: '#E8A4AD', fontFamily: 'var(--font-body)', fontSize: 13, fontWeight: 600,
              cursor: 'pointer', transition: 'all 0.15s',
            }}
          >
            <span style={{ fontSize: 16 }}>📂</span> Seleccionar archivo
          </button>
          <input ref={fileInputRef} type="file" accept=".xlsx,.xls,.csv" style={{ display: 'none' }} onChange={e => { handleFile(e.target.files?.[0]); e.target.value = '' }} />
        </div>

        {cargando && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 14px', background: 'rgba(255,255,255,0.04)', borderRadius: 8, marginBottom: 14, fontFamily: 'var(--font-body)', fontSize: 13, color: 'var(--text-muted)' }}>
            <span style={{ animation: 'spin 1s linear infinite', display: 'inline-block' }}>⏳</span> Procesando archivo…
          </div>
        )}

        {errores.length > 0 && (
          <div style={{ padding: '10px 14px', background: 'rgba(239,68,68,0.07)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 10, marginBottom: 16 }}>
            {errores.map((e, i) => <div key={i} style={{ fontFamily: 'var(--font-body)', fontSize: 12, color: '#f87171', lineHeight: 1.8 }}>⚠ {e}</div>)}
          </div>
        )}

        {/* Ã¢â€â‚¬Ã¢â€â‚¬ ConfiguraciÃƒÂ³n de publicaciÃƒÂ³n Ã¢â€â‚¬Ã¢â€â‚¬ */}
        {clasesParseadas.length > 0 && (
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontFamily: 'var(--font-body)', fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 12 }}>
              ¿Cuándo se publican las clases?
            </div>

            {/* Cards de modo */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 10, marginBottom: 14 }}>
              {/* Inmediato */}
              {[
                {
                  key: 'inmediato',
                  icon: '⚡',
                  label: 'Inmediato',
                  sub: 'Visible al instante',
                  available: true,
                  accent: '#4ade80',
                  accentBg: 'rgba(74,222,128,0.08)',
                  accentBorder: 'rgba(74,222,128,0.3)',
                },
                {
                  key: 'automatico',
                  icon: '📅',
                  label: 'Automático',
                  sub: autoPublicarEn
                    ? `Dom ${new Date(autoPublicarEn).toLocaleDateString('es-MX',{day:'2-digit',month:'short'})} · 23:59`
                    : 'No disponible',
                  available: !!autoPublicarEn,
                  accent: '#60a5fa',
                  accentBg: 'rgba(96,165,250,0.08)',
                  accentBorder: 'rgba(96,165,250,0.3)',
                },
                {
                  key: 'personalizado',
                  icon: '🕐',
                  label: 'Personalizado',
                  sub: 'Elige fecha y hora',
                  available: true,
                  accent: '#fbbf24',
                  accentBg: 'rgba(251,191,36,0.08)',
                  accentBorder: 'rgba(251,191,36,0.3)',
                },
              ].map(({ key, icon, label, sub, available, accent, accentBg, accentBorder }) => {
                const active = modoPublicacion === key
                return (
                  <button
                    key={key}
                    onClick={() => available && setModoPublicacion(key)}
                    title={!available ? 'No disponible para clases de hoy o pasadas' : ''}
                    style={{
                      padding: '14px 12px', borderRadius: 12, cursor: available ? 'pointer' : 'default',
                      border: `1.5px solid ${active ? accentBorder : 'rgba(255,255,255,0.08)'}`,
                      background: active ? accentBg : 'rgba(255,255,255,0.03)',
                      opacity: available ? 1 : 0.35,
                      textAlign: 'center', transition: 'all 0.15s',
                      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5,
                    }}
                  >
                    <span style={{ fontSize: 22 }}>{icon}</span>
                    <span style={{
                      fontFamily: 'var(--font-body)', fontSize: 13, fontWeight: 700,
                      color: active ? accent : 'rgba(255,255,255,0.75)',
                    }}>
                      {label}
                    </span>
                    <span style={{
                      fontFamily: 'var(--font-body)', fontSize: 11,
                      color: active ? 'rgba(255,255,255,0.6)' : 'rgba(255,255,255,0.35)',
                      lineHeight: 1.4, textAlign: 'center',
                    }}>
                      {sub}
                    </span>
                  </button>
                )
              })}
            </div>

            {/* Selector de fecha/hora personalizado */}
            {modoPublicacion === 'personalizado' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px', background: 'rgba(251,191,36,0.06)', border: '1px solid rgba(251,191,36,0.25)', borderRadius: 10, marginBottom: 10 }}>
                <span style={{ fontFamily: 'var(--font-body)', fontSize: 13, color: 'rgba(255,255,255,0.55)', whiteSpace: 'nowrap' }}>
                  Publicar el:
                </span>
                <input
                  type="datetime-local"
                  value={publicarEnCustom}
                  min={new Date().toISOString().slice(0,16)}
                  onChange={e => setPublicarEnCustom(e.target.value)}
                  style={{
                    flex: 1, padding: '8px 12px', borderRadius: 8,
                    border: '1px solid rgba(251,191,36,0.3)',
                    background: 'rgba(0,0,0,0.3)', color: '#fff',
                    fontFamily: 'var(--font-body)', fontSize: 13,
                    colorScheme: 'dark',
                  }}
                />
              </div>
            )}

            {/* Resumen */}
            {modoPublicacion === 'inmediato' && (
              <div style={{ padding: '10px 14px', background: 'rgba(74,222,128,0.07)', border: '1px solid rgba(74,222,128,0.2)', borderRadius: 10, fontFamily: 'var(--font-body)', fontSize: 12, color: '#86efac' }}>
                ✓ Los usuarios verán estas clases en cuanto confirmes la carga.
              </div>
            )}
            {modoPublicacion === 'automatico' && autoPublicarEn && (
              <div style={{ padding: '10px 14px', background: 'rgba(96,165,250,0.07)', border: '1px solid rgba(96,165,250,0.2)', borderRadius: 10, fontFamily: 'var(--font-body)', fontSize: 12, color: '#93c5fd' }}>
                🗓 Se publicarán automáticamente el <strong>{new Date(autoPublicarEn).toLocaleString('es-MX',{weekday:'long',day:'2-digit',month:'long',hour:'2-digit',minute:'2-digit'})}</strong>
              </div>
            )}
            {modoPublicacion === 'personalizado' && publicarEnCustom && (
              <div style={{ padding: '10px 14px', background: 'rgba(251,191,36,0.07)', border: '1px solid rgba(251,191,36,0.2)', borderRadius: 10, fontFamily: 'var(--font-body)', fontSize: 12, color: '#fbbf24' }}>
                🕒 Se publicarán el <strong>{new Date(publicarEnCustom).toLocaleString('es-MX',{weekday:'long',day:'2-digit',month:'long',hour:'2-digit',minute:'2-digit'})}</strong>
              </div>
            )}
          </div>
        )}

        {/* Tabla de clases parseadas */}
        {clasesParseadas.length > 0 && (
          <>
            <div style={{ fontFamily: 'var(--font-body)', fontSize: 13, color: 'rgba(255,255,255,0.55)', marginBottom: 8 }}>
              {clasesParseadas.length} clase{clasesParseadas.length !== 1 ? 's' : ''} detectadas:
            </div>
            <div style={{ overflowX: 'auto', marginBottom: 18 }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12, fontFamily: 'var(--font-body)' }}>
                <thead>
                  <tr>
                    {['Nombre','Tipo','Coach','Fecha','Hora'].map(h => (
                      <th key={h} style={{ padding: '7px 10px', borderBottom: '1px solid rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.45)', textAlign: 'left', textTransform: 'uppercase', fontSize: 10, letterSpacing: '0.05em', whiteSpace: 'nowrap' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {clasesParseadas.slice(0, 20).map((c, i) => (
                    <tr key={i} style={{ borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
                      <td style={{ padding: '7px 10px', color: 'rgba(255,255,255,0.9)', fontWeight: 500 }}>{c.nombre}</td>
                      <td style={{ padding: '7px 10px' }}>
                        <span style={{ fontSize: 10, padding: '2px 7px', borderRadius: 20, background: c.tipo === 'Stryde X' ? 'rgba(239,68,68,0.2)' : 'rgba(59,130,246,0.2)', color: c.tipo === 'Stryde X' ? '#f87171' : '#60a5fa' }}>{c.tipo}</span>
                      </td>
                      <td style={{ padding: '7px 10px', color: c.coachId ? 'rgba(255,255,255,0.85)' : '#fbbf24' }}>{c.coachNombre || '—'}{!c.coachId && c.coachNombre ? ' ⚠' : ''}</td>
                      <td style={{ padding: '7px 10px', color: 'rgba(255,255,255,0.85)', whiteSpace: 'nowrap' }}>{c.fecha}</td>
                      <td style={{ padding: '7px 10px', color: 'rgba(255,255,255,0.85)' }}>{getClassDisplayTime(c)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {clasesParseadas.length > 20 && (
                <div style={{ padding: '8px 10px', fontFamily: 'var(--font-body)', fontSize: 12, color: 'rgba(255,255,255,0.45)', textAlign: 'center' }}>… y {clasesParseadas.length - 20} más</div>
              )}
            </div>
          </>
        )}

        <div className={styles.modalActions}>
          <button
            className={`${styles.btn} ${styles.btnGhost}`}
            onClick={onClose}
            disabled={importando}
            style={{
              background: 'rgba(255,255,255,0.14)',
              border: '1px solid rgba(255,255,255,0.28)',
              color: '#fff',
              fontWeight: 600,
              opacity: importando ? 0.5 : 1,
              cursor: importando ? 'not-allowed' : 'pointer',
            }}
          >
            Cancelar
          </button>
          {clasesParseadas.length > 0 && (
            <button
              className={`${styles.btn} ${styles.btnPrimary}`}
              onClick={confirmar}
              disabled={importando}
              style={{
                background: 'linear-gradient(135deg, #b3232e, #d6303c)',
                border: '1px solid rgba(255,255,255,0.15)',
                color: '#fff',
                fontWeight: 700,
                boxShadow: '0 2px 10px rgba(214,48,60,0.45)',
                opacity: importando ? 0.7 : 1,
                cursor: importando ? 'not-allowed' : 'pointer',
              }}
            >
              {importando
                ? `🕐 Subiendo ${importProgress.done}/${importProgress.total}...`
                : `${publicarEnFinal ? '🕐 ' : '⚡ '}Cargar ${clasesParseadas.length} clase${clasesParseadas.length !== 1 ? 's' : ''}`}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

export default function ClasesSection({
  clases,
  clasesFilter,
  setClasesFilter,
  selectMode,
  setSelectMode,
  selectedIds,
  setSelectedIds,
  coaches,
  openModal,
  setModalAlumnosClase,
  setModalWaitlistClase,
  setAlumnoAgregarId,
  setModalEditClase,
  setEditClaseForm,
  refreshToken = 0,
  onViewMap,
}) {
  const { usuario } = useAuthStore()
  const [fechaSeleccionada, setFechaSeleccionada] = useState(() => {
    const hoy = new Date()
    hoy.setHours(0, 0, 0, 0)
    return hoy
  })
  const [modalImport, setModalImport] = useState(false)
  const [vistaMode, setVistaMode]     = useState('semana') // 'dia' | 'semana' | 'lista'
  const vistaLista = vistaMode === 'lista'
  const [semanaWeekOff, setSemanaWeekOff] = useState(0)
  const [semanaOccurrencesByClass, setSemanaOccurrencesByClass] = useState({})
  const [semanaOccurrencesLoading, setSemanaOccurrencesLoading] = useState(false)
  const [clasesListPage, setClasesListPage] = useState(1)
  const [clasesSearch, setClasesSearch] = useState('')
  const [clasesStatusFilter, setClasesStatusFilter] = useState('Todas')
  const [clasesCoachFilter, setClasesCoachFilter] = useState('Todos')
  const [apiListState, setApiListState] = useState({
    items: [],
    page: 1,
    pageSize: 12,
    total: 0,
    totalPages: 1,
    isLoading: false,
    error: null,
    isPaginated: false,
  })
  const [apiOccurrencesByClass, setApiOccurrencesByClass] = useState({})
  const [apiOccurrencesLoading, setApiOccurrencesLoading] = useState(false)
  const [apiOccurrencesError, setApiOccurrencesError] = useState('')
  const skipNextPageFetchRef = useRef(false)
  const { agregarClase } = useClasesStore()
  const { getPorClase }  = useListaEsperaStore()
  const useApiClasses = import.meta.env.VITE_USE_API_CLASSES === 'true'
  const useBackendPaginationInList = useApiClasses
  const queryClient = useQueryClient()
  const canCreateClass = hasPermission(usuario, 'classes.create')
  const canUpdateClass = hasPermission(usuario, 'classes.update')
  const canDeleteClass = hasPermission(usuario, 'classes.delete')
  const canReadRoster = hasAnyPermission(usuario, ['classes.roster.read', 'classes.roster.manage'])
  const selectedDiscipline = useMemo(() => {
    if (clasesFilter === 'Slow') return 'slow'
    if (clasesFilter === 'Stryde X') return 'stryde'
    return undefined
  }, [clasesFilter])
  const selectedDateIso = useMemo(() => {
    const y = fechaSeleccionada.getFullYear()
    const m = String(fechaSeleccionada.getMonth() + 1).padStart(2, '0')
    const d = String(fechaSeleccionada.getDate()).padStart(2, '0')
    return `${y}-${m}-${d}`
  }, [fechaSeleccionada])

  const fetchApiClasesPage = useCallback(async (page = clasesListPage) => {
    setApiListState((prev) => ({ ...prev, isLoading: true, error: null }))
    const query = buildAdminClasesApiQuery({
      page,
      pageSize: 12,
      search: clasesSearch,
      discipline: selectedDiscipline,
      status: clasesStatusFilter,
      coachId: clasesCoachFilter !== 'Todos' ? clasesCoachFilter : undefined,
    })
    const result = await getClasesPaginatedApi({
      page: query.page,
      pageSize: query.pageSize,
      search: query.search,
      discipline: query.discipline,
      status: query.status,
      coachId: query.coachId,
    })
    const totalPages = Math.max(1, Math.ceil((result.total ?? 0) / (result.pageSize || 12)))
    setApiListState({
      items: result.items ?? [],
      page: result.page ?? page,
      pageSize: result.pageSize ?? 12,
      total: result.total ?? (result.items?.length ?? 0),
      totalPages,
      isLoading: false,
      error: null,
      isPaginated: result.isPaginated === true,
    })
    return result
  }, [clasesCoachFilter, clasesListPage, clasesSearch, clasesStatusFilter, selectedDiscipline])

  const handleDeleteClase = useCallback(async (claseId, { refetch = true } = {}) => {
    if (!canDeleteClass) {
      toast.error('No tienes permisos para eliminar clases.')
      return
    }
    if (useApiClasses) {
      await deleteClaseApi(claseId)
      useListaEsperaStore.getState().limpiarClase(claseId)
      await invalidateClassSideEffects(queryClient, { classId: claseId })
      if (refetch) {
        await useClasesStore.getState().loadClasesFromApi({ force: true, status: 'programada' })
        await fetchApiClasesPage(clasesListPage)
      }
      return
    }
    eliminarClaseConReservas(claseId)
  }, [canDeleteClass, clasesListPage, fetchApiClasesPage, queryClient, useApiClasses])

  const handleCancelOccurrence = useCallback(async (classId, occurrenceId) => {
    if (!canUpdateClass) {
      throw new Error('No tienes permisos para cancelar clases.')
    }
    if (!useApiClasses) {
      throw new Error('Cancelar clase con reembolso solo esta disponible en modo API.')
    }
    const result = await cancelOccurrenceApi(classId, occurrenceId)
    await invalidateClassSideEffects(queryClient, { classId, occurrenceId })
    await useClasesStore.getState().loadClasesFromApi({ force: true, status: 'programada' })
    await fetchApiClasesPage(clasesListPage)
    return result
  }, [canUpdateClass, clasesListPage, fetchApiClasesPage, queryClient, useApiClasses])

  const handleImportar = async (clases, { onProgress } = {}) => {
    if (!canCreateClass) {
      toast.error('No tienes permisos para crear clases.')
      return
    }
    if (useApiClasses) {
      try {
        let done = 0
        for (const clase of clases) {
          const payload = buildClaseApiPayload({
            form: {
              ...clase,
              coach: clase.coachNombre ?? clase.coach ?? '',
            },
            coaches,
            fallbackCoachId: clase.coachId ?? null,
          })
          const createdClase = await createClaseApi(payload)
          if (clase.fecha) {
            const occurrencePayload = buildOccurrencePayloadFromImportedClass(clase, payload)
            await createClassOccurrenceApi(createdClase?.id, occurrencePayload)
          }
          done += 1
          onProgress?.(done, clases.length)
        }
        // Una sola invalidación de cache al final, en vez de una por cada clase importada
        // (hacerlo dentro del loop disparaba ~20 refetches por clase y volvía la importación muy lenta).
        await invalidateClassSideEffects(queryClient, {})
        await useClasesStore.getState().loadClasesFromApi({ force: true })
        await fetchApiClasesPage(clasesListPage)
        toast.success(`${clases.length} clase${clases.length !== 1 ? 's' : ''} importadas correctamente`)
      } catch (err) {
        toast.error(err?.message ?? 'No se pudieron importar clases en API mode')
      }
      return
    }

    clases.forEach(c => agregarClase(c))
    logClaseCreada({ nombre: `Importación masiva: ${clases.length} clases` })
    toast.success(`${clases.length} clase${clases.length !== 1 ? 's' : ''} importadas correctamente`)
  }

  const { classes: clasesDelDiaLegacy } = useClasses(fechaSeleccionada)
  const clasesBaseApi = useMemo(() => (useApiClasses ? clases : []), [clases, useApiClasses])
  const clasesApiFiltradasBase = useMemo(() => {
    if (!useApiClasses) return []
    return clasesBaseApi.filter((row) => {
      const searchTerm = String(clasesSearch ?? '').trim().toLowerCase()
      const matchesSearch = !searchTerm || [
        row.nombre,
        row.name,
        row.descripcion,
        row.description,
        row.coachNombre,
        row.coach_name,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(searchTerm))
      const statusValue = String(clasesStatusFilter ?? '').trim().toLowerCase()
      const rowStatus = String(row.status ?? row.estado ?? '').trim().toLowerCase()
      // "Cancelada"/"Finalizada" son estados de la ocurrencia, no de la clase base:
      // no se debe excluir la clase aquí, el filtro real ocurre a nivel de ocurrencia.
      const matchesStatus = !statusValue || statusValue === 'todas'
        || statusValue === 'cancelada' || statusValue === 'finalizada'
        || (statusValue === 'activa' && ['programada', 'activa', 'active'].includes(rowStatus))
        || rowStatus === statusValue
      const matchesDiscipline = !selectedDiscipline
        || normalizeDiscipline(row.discipline ?? row.tipo) === selectedDiscipline
      return matchesSearch && matchesStatus && matchesDiscipline
    })
  }, [clasesBaseApi, clasesSearch, clasesStatusFilter, selectedDiscipline, useApiClasses])

  const DAYS_ABBR_ADMIN = ['DOM','LUN','MAR','MIÉ','JUE','VIE','SÁB']
  const MONTHS_ES_ADMIN = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre']

  const semanaWeekDays = useMemo(() => {
    const hoy = new Date(); hoy.setHours(0,0,0,0)
    const dow = hoy.getDay()
    const lunes = new Date(hoy)
    lunes.setDate(hoy.getDate() - (dow === 0 ? 6 : dow - 1) + semanaWeekOff * 7)
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(lunes); d.setDate(lunes.getDate() + i)
      const y = d.getFullYear()
      const m = String(d.getMonth()+1).padStart(2,'0')
      const day = String(d.getDate()).padStart(2,'0')
      return { date: d, isoDate: `${y}-${m}-${day}`, abbr: DAYS_ABBR_ADMIN[d.getDay()], num: d.getDate(), month: MONTHS_ES_ADMIN[d.getMonth()], year: y }
    })
  }, [semanaWeekOff])

  const semanaMonthLabel = useMemo(() => {
    const a = semanaWeekDays[0], b = semanaWeekDays[6]
    if (a.month === b.month) return `${a.month.toUpperCase()} ${b.year}`
    return `${a.month.toUpperCase()} — ${b.month.toUpperCase()} ${b.year}`
  }, [semanaWeekDays])

  useEffect(() => {
    let cleanup
    const timer = window.setTimeout(() => {
      const start = () => {
        if (!useApiClasses || vistaMode !== 'semana' || !clasesApiFiltradasBase.length) {
          setSemanaOccurrencesByClass({})
          setSemanaOccurrencesLoading(false)
          return
        }
        const classIds = clasesApiFiltradasBase.map(c => c.id).filter(Boolean)
        if (!classIds.length) {
          setSemanaOccurrencesByClass({})
          setSemanaOccurrencesLoading(false)
          return
        }
        setSemanaOccurrencesLoading(true)
        let active = true
        const from = semanaWeekDays[0].isoDate
        const to   = semanaWeekDays[6].isoDate
        getOccurrencesForDateRangeApi(classIds, { from, to })
          .then(data => { if (active) { setSemanaOccurrencesByClass(data ?? {}); setSemanaOccurrencesLoading(false) } })
          .catch(() => { if (active) setSemanaOccurrencesLoading(false) })
        return () => { active = false }
      }
      cleanup = start()
    }, 0)
    return () => {
      window.clearTimeout(timer)
      cleanup?.()
    }
  }, [clasesApiFiltradasBase, semanaWeekDays, useApiClasses, vistaMode, refreshToken])

  const semanaClasesByDay = useMemo(() => {
    if (vistaMode !== 'semana') return {}
    const merged = buildAdminClassOccurrenceRows(clasesApiFiltradasBase, semanaOccurrencesByClass)
    const filtered = filterAdminClassRows(merged, { search: clasesSearch, discipline: clasesFilter, status: clasesStatusFilter, coachId: clasesCoachFilter })
    const result = {}
    for (const day of semanaWeekDays) {
      result[day.isoDate] = filtered.filter(c => c.fecha === day.isoDate).sort((a, b) => (a.hora ?? '').localeCompare(b.hora ?? ''))
    }
    return result
  }, [clasesApiFiltradasBase, clasesCoachFilter, clasesFilter, clasesSearch, clasesStatusFilter, semanaOccurrencesByClass, semanaWeekDays, vistaMode])



  useEffect(() => {
    let cleanup
    const timer = window.setTimeout(() => {
      const start = () => {
        if (!useApiClasses || vistaMode !== 'dia') {
          setApiOccurrencesByClass({})
          setApiOccurrencesError('')
          setApiOccurrencesLoading(false)
          return
        }
        const classIds = clasesApiFiltradasBase.map((row) => row.id).filter((id) => id !== null && id !== undefined)
        if (!classIds.length) {
          setApiOccurrencesByClass({})
          setApiOccurrencesError('')
          setApiOccurrencesLoading(false)
          return
        }
        let active = true
        setApiOccurrencesLoading(true)
        setApiOccurrencesError('')
        getOccurrencesForDateRangeApi(classIds, { from: selectedDateIso, to: selectedDateIso })
          .then((payload) => {
            if (!active) return
            setApiOccurrencesByClass(payload ?? {})
          })
          .catch((error) => {
            if (!active) return
            setApiOccurrencesByClass({})
            setApiOccurrencesError(error?.message ?? 'No se pudieron cargar ocurrencias')
          })
          .finally(() => {
            if (active) setApiOccurrencesLoading(false)
          })
        return () => {
          active = false
        }
      }
      cleanup = start()
    }, 0)
    return () => {
      window.clearTimeout(timer)
      cleanup?.()
    }
  }, [clasesApiFiltradasBase, selectedDateIso, useApiClasses, vistaMode])

  const clasesDelDia = useMemo(() => {
    if (!useApiClasses) return clasesDelDiaLegacy
    const merged = buildAdminClassOccurrenceRows(clasesApiFiltradasBase, apiOccurrencesByClass)
    return filterAdminClassRows(merged, {
      search: clasesSearch,
      discipline: clasesFilter,
      status: clasesStatusFilter,
      coachId: clasesCoachFilter,
    }).sort((a, b) => {
      const left = `${a.fecha ?? ''} ${a.hora ?? ''}`.trim()
      const right = `${b.fecha ?? ''} ${b.hora ?? ''}`.trim()
      return left.localeCompare(right)
    })
  }, [
    apiOccurrencesByClass,
    clasesApiFiltradasBase,
    clasesCoachFilter,
    clasesDelDiaLegacy,
    clasesFilter,
    clasesSearch,
    clasesStatusFilter,
    useApiClasses,
  ])

  const clasesFiltradas = useMemo(() => {
    if (clasesFilter === 'Stryde X')
      return clasesDelDia.filter(c => !isSlowDiscipline(c.discipline ?? c.classDiscipline ?? c.tipo))
    if (clasesFilter === 'Slow')
      return clasesDelDia.filter(c => isSlowDiscipline(c.discipline ?? c.classDiscipline ?? c.tipo))
    return clasesDelDia
  }, [clasesDelDia, clasesFilter])

  const [resetInputs1, setResetInputs1] = useState([clasesFilter, vistaLista, clasesSearch, clasesStatusFilter, clasesCoachFilter])
  if (!Object.is(resetInputs1[0], clasesFilter) || !Object.is(resetInputs1[1], vistaLista) || !Object.is(resetInputs1[2], clasesSearch) || !Object.is(resetInputs1[3], clasesStatusFilter) || !Object.is(resetInputs1[4], clasesCoachFilter)) {
    setResetInputs1([clasesFilter, vistaLista, clasesSearch, clasesStatusFilter, clasesCoachFilter])
    setClasesListPage(1)
  }

  useEffect(() => {
    if (!useBackendPaginationInList || !vistaLista) return
    if (skipNextPageFetchRef.current) {
      skipNextPageFetchRef.current = false
      return
    }
    let active = true
    fetchApiClasesPage(clasesListPage)
      .then(() => {
        if (!active) return
      })
      .catch((err) => {
        if (!active) return
        setApiListState((prev) => ({
          ...prev,
          isLoading: false,
          error: err?.message ?? 'No se pudo cargar clases paginadas',
        }))
      })
    return () => { active = false }
  }, [clasesListPage, fetchApiClasesPage, useBackendPaginationInList, vistaLista])

  useEffect(() => {
    let cleanup
    const timer = window.setTimeout(() => {
      const start = () => {
        if (!useApiClasses || !refreshToken) return
        setClasesListPage(1)
        if (vistaLista) {
          skipNextPageFetchRef.current = true
          fetchApiClasesPage(1).catch(() => {})
        }
      }
      cleanup = start()
    }, 0)
    return () => {
      window.clearTimeout(timer)
      cleanup?.()
    }
  }, [fetchApiClasesPage, refreshToken, useApiClasses, vistaLista])

  return (
    <>
      <div className={cal.toolbar}>
        <div className={cal.toolbarFila}>
          <div className={cal.chips} role="group" aria-label="Disciplina">
            {['Todas', 'Stryde X', 'Slow'].map((opcion) => (
              <button
                key={opcion}
                type="button"
                aria-pressed={clasesFilter === opcion}
                className={`${cal.chip}${clasesFilter === opcion ? ' ' + cal.chipActivo : ''}`}
                onClick={() => setClasesFilter(opcion)}
              >
                {opcion}
              </button>
            ))}
          </div>
          <div className={cal.toolbarAcciones}>
          {canDeleteClass && selectMode && selectedIds.size > 0 && (
              <button
                className={`${styles.btn} ${styles.btnPrimary}`}
                style={{ background: '#ef4444', borderColor: '#ef4444' }}
                onClick={async () => {
                  if (!window.confirm(`¿Eliminar ${selectedIds.size} clase${selectedIds.size > 1 ? 's' : ''}?`)) return
                  const selectedRows = clasesFiltradas.filter((c) => selectedIds.has(c.id))
                  const classIdsToDelete = [...new Set(selectedRows.map((c) => resolveClassActionId(c)).filter(Boolean))]
                  if (classIdsToDelete.length === 0) {
                    toast.error('No se pudo identificar la clase a eliminar.')
                    return
                  }
                  const results = await Promise.allSettled(
                    classIdsToDelete.map((id) => handleDeleteClase(id, { refetch: false }))
                  )
                  const failed = results.filter((r) => r.status === 'rejected')
                  if (useApiClasses) {
                    await useClasesStore.getState().loadClasesFromApi({ force: true })
                    await fetchApiClasesPage(clasesListPage)
                  }
                  const succeededCount = classIdsToDelete.length - failed.length
                  if (failed.length > 0) {
                    toast.error(
                      succeededCount > 0
                        ? `${succeededCount} clase${succeededCount > 1 ? 's' : ''} eliminada${succeededCount > 1 ? 's' : ''}, ${failed.length} fallaron`
                        : `No se pudo eliminar ${failed.length > 1 ? 'las clases' : 'la clase'}`
                    )
                  } else {
                    toast.success(`${succeededCount} clase${succeededCount > 1 ? 's eliminadas' : ' eliminada'}`)
                  }
                  setSelectedIds(new Set())
                  setSelectMode(false)
                }}
              >
                 🗑 Eliminar ({selectedIds.size})
              </button>
            )}
            <button
              className={`${styles.btn} ${selectMode ? styles.btnSecondary : styles.btnGhost}`}
              onClick={async () => {
                if (!canDeleteClass && !selectMode) {
                  toast.error('No tienes permisos para eliminar clases.')
                  return
                }
                setSelectMode(v => !v)
                setSelectedIds(new Set())
              }}
            >
              {selectMode ? '✕ Cancelar' : '☑ Seleccionar'}
            </button>
            {!selectMode && (
              <>
              <div className={cal.vistaToggle} role="group" aria-label="Vista">
                  {[
                    { key: 'semana', label: '📅 Calendario' },
                    { key: 'dia',    label: '⬛ Semana' },
                  ].map(({ key, label }) => (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={vistaMode === key}
                      onClick={() => setVistaMode(key)}
                      className={`${cal.vistaBtn}${vistaMode === key ? ' ' + cal.vistaBtnActivo : ''}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              {canCreateClass && (
                  <>
                    <button className={`${styles.btn} ${styles.btnGhost}`} onClick={() => setModalImport(true)}>
                      📊 Importar Excel
                    </button>
                    <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => openModal('clase')}>
                      + Nueva Clase
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        </div>
        <div className={cal.filtros}>
            <input
              className={cal.filtro}
              aria-label="Buscar clase"
              type="search"
              placeholder="Buscar clase"
              value={clasesSearch}
              onChange={(e) => setClasesSearch(e.target.value)}
            />
            <select
              className={cal.filtro}
              aria-label="Filtrar por estado"
              value={clasesStatusFilter}
              onChange={(e) => setClasesStatusFilter(e.target.value)}
            >
              <option value="Todas">Todos los estados</option>
              <option value="activa">Activa</option>
              <option value="cancelada">Cancelada</option>
              <option value="finalizada">Finalizada</option>
            </select>
            <select
              className={cal.filtro}
              aria-label="Filtrar por coach"
              value={clasesCoachFilter}
              onChange={(e) => setClasesCoachFilter(e.target.value)}
            >
              <option value="Todos">Todos los coaches</option>
              {coaches.map((coach) => (
                <option key={coach.id ?? coach.coach_id ?? coach.name ?? coach.nombre} value={coach.id ?? coach.coach_id}>
                  {coach.nombre ?? coach.name ?? `Coach #${coach.id ?? coach.coach_id}`}
                </option>
              ))}
            </select>
        </div>
      </div>

      {/* Ã¢â€â‚¬Ã¢â€â‚¬ Vista Calendario Ã¢â€â‚¬Ã¢â€â‚¬ */}
      {vistaMode === 'dia' && (
        <>
          {/* Toolbar de selecciÃƒÂ³n */}
          {selectMode && (() => {
            const todosSeleccionados = clasesFiltradas.length > 0 && clasesFiltradas.every(c => selectedIds.has(c.id))
            return (
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 16px', background: 'rgba(239,68,68,0.07)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 'var(--radius-md)', marginBottom: 8, fontFamily: 'var(--font-body)', fontSize: 13 }}>
                <input
                  type="checkbox"
                  checked={todosSeleccionados}
                  onChange={() => {
                    if (todosSeleccionados) {
                      setSelectedIds(new Set())
                    } else {
                      setSelectedIds(new Set(clasesFiltradas.map(c => c.id)))
                    }
                  }}
                  style={{ width: 16, height: 16, cursor: 'pointer', accentColor: '#ef4444' }}
                />
                <span style={{ color: 'var(--muted)' }}>
                  {selectedIds.size === 0
                    ? 'Selecciona las clases que deseas eliminar'
                    : `${selectedIds.size} de ${clasesFiltradas.length} seleccionada${selectedIds.size > 1 ? 's' : ''}`}
                </span>
                {selectedIds.size > 0 && (
                  <button
                    style={{ marginLeft: 'auto', fontSize: 12, color: 'var(--muted)', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'var(--font-body)' }}
                    onClick={() => setSelectedIds(new Set())}
                  >
                    Deseleccionar todo
                  </button>
                )}
              </div>
            )
          })()}

          <DateNavigator
            modo="dia"
            darkMode={true}
            onChange={(fecha) => {
              setFechaSeleccionada(fecha)
              setSelectedIds(new Set())
            }}
          />

          {useApiClasses && apiOccurrencesLoading && (
            <div style={{ marginBottom: 8, padding: '10px 14px', borderRadius: 10, border: '1px solid rgba(96,165,250,0.2)', background: 'rgba(96,165,250,0.08)', color: '#93c5fd', fontFamily: 'var(--font-body)', fontSize: 12 }}>
              Cargando ocurrencias del día...
            </div>
          )}
          {useApiClasses && apiOccurrencesError && (
            <div style={{ marginBottom: 8, padding: '10px 14px', borderRadius: 10, border: '1px solid rgba(239,68,68,0.2)', background: 'rgba(239,68,68,0.08)', color: '#fca5a5', fontFamily: 'var(--font-body)', fontSize: 12 }}>
              {apiOccurrencesError}
            </div>
          )}

          <div className={styles.card}>
            <InfiniteList
              items={clasesFiltradas}
              pageSize={12}
              darkMode={true}
              gap={10}
              renderItem={(c) => {
                const pct          = c.cupoMax > 0 ? Math.round((c.cupoActual / c.cupoMax) * 100) : 0
                const isPasada = (() => {
                  if (c.fin) return new Date(c.fin) < new Date()
                  if (!c.fecha) return false
                  const timeToken = getClassTimeToken(c)
                  const [h, m] = (timeToken || '00:00').split(':').map(Number)
                  const fin = new Date(c.fecha + 'T00:00:00')
                  fin.setHours(h + Math.floor((c.duracion || 50) / 60), m + (c.duracion || 50) % 60)
                  return fin < new Date()
                })()
                const isCancelada  = String(c.status ?? c.estado ?? '').trim().toLowerCase() === 'cancelada'
                const isBlocked    = isCancelada || isPasada
                const statusTag    = isCancelada ? 'red' : isPasada ? 'gray' : pct >= 100 ? 'red' : pct >= 80 ? 'yellow' : 'green'
                const statusLabel  = isCancelada ? 'Cancelada' : isPasada ? 'Finalizada' : pct >= 100 ? 'Llena' : pct >= 80 ? 'Casi llena' : 'Abierta'
                const isProgramada = c.publicarEn && new Date(c.publicarEn) > new Date()
                const isSelected   = selectedIds.has(c.id)
                const classActionId = resolveClassActionId(c)
                return (
                  <div
                    key={c.id}
                    className={styles.claseItem}
                    style={{
                      opacity:      isProgramada ? 0.75 : 1,
                      background:   isSelected ? 'rgba(239,68,68,0.08)' : undefined,
                      outline:      isSelected ? '1px solid rgba(239,68,68,0.3)' : undefined,
                      borderRadius: isSelected ? 'var(--radius-md)' : undefined,
                      cursor:       selectMode ? 'pointer' : undefined,
                    }}
                    onClick={selectMode ? () => {
                      setSelectedIds(prev => {
                        const next = new Set(prev)
                        next.has(c.id) ? next.delete(c.id) : next.add(c.id)
                        return next
                      })
                    } : undefined}
                  >
                    {selectMode && (
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => {}}
                        onClick={e => e.stopPropagation()}
                        style={{ width: 16, height: 16, flexShrink: 0, accentColor: '#ef4444', cursor: 'pointer' }}
                      />
                    )}
                    <div className={styles.claseDay}>
                      <span style={{ fontSize: 9 }}>{ABBR_DIA[c.dia] || c.dia}</span>
                      <span className={styles.dayNum}>
                        {(() => {
                          if (c.fecha) return new Date(c.fecha + 'T12:00:00').getDate()
                          const idx = ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'].indexOf(c.dia)
                          const hoy = new Date()
                          const diff = idx - hoy.getDay()
                          const fecha = new Date(hoy)
                          fecha.setDate(hoy.getDate() + (diff >= 0 ? diff : diff + 7))
                          return fecha.getDate()
                        })()}
                      </span>
                    </div>
                    <div style={{ flex: 1 }}>
                      <div className={styles.claseName}>
                        {c.nombre}
                        {isProgramada && (
                          <span style={{ marginLeft: 8, fontSize: 10, background: 'rgba(217,119,6,0.18)', color: '#d97706', padding: '2px 8px', borderRadius: 10, fontFamily: 'var(--font-body)', fontWeight: 600 }}>
                            ðŸ•’ Prog. {new Date(c.publicarEn).toLocaleString('es-MX', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          </span>
                        )}
                      </div>
                      <div className={styles.claseMeta}>{getClassDisplayTime(c)} · {c.duracion} min · {c.coachNombre}</div>
                    </div>
                    <Tag color={isSlowDiscipline(c.discipline ?? c.classDiscipline ?? c.tipo) ? 'blue' : 'pink'}>{isSlowDiscipline(c.discipline ?? c.classDiscipline ?? c.tipo) ? 'Slow' : 'Stryde X'}</Tag>
                    <div className={styles.claseActions}>
                    <div className={styles.claseSpots}>
                      <div style={{ fontSize: 12, color: 'var(--muted)' }}>{c.cupoActual}/{c.cupoMax} lugares</div>
                      <div className={styles.spotsBar}>
                        <div className={styles.spotsFill} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                    {!isProgramada && <Tag color={statusTag}>{statusLabel}</Tag>}
                    {c.cupoActual >= c.cupoMax && (() => {
                      const enEspera = getPorClase(c.id)
                      if (!enEspera.length) return null
                      return (
                        <span style={{
                          fontSize: 10, padding: '2px 8px', borderRadius: 10,
                          background: 'rgba(245,158,11,0.12)',
                          color: '#F59E0B',
                          border: '1px solid rgba(245,158,11,0.25)',
                          fontFamily: 'var(--font-body)',
                          marginLeft: 4,
                        }}>
                          ⏳ {enEspera.length} en espera
                        </span>
                      )
                    })()}
                    {!selectMode && <div style={{ display: 'flex', gap: 4 }}>
                      <button
                        className={`${styles.btn} ${styles.btnSecondary}`}
                        style={{ padding: '6px 9px', fontSize: 13 }}
                        onClick={async () => { setModalAlumnosClase(c); setAlumnoAgregarId('') }}
                        disabled={!canReadRoster}
                        title={canReadRoster ? 'Ver alumnos' : 'No tienes permisos para ver alumnos'}
                      >
                        👥{c.cupoActual}
                      </button>
                      {c.cupoActual >= c.cupoMax && (
                        <button
                          className={`${styles.btn} ${styles.btnGhost}`}
                          style={{ padding: '6px 9px', fontSize: 13, color: '#F59E0B', borderColor: 'rgba(245,158,11,0.3)' }}
                          onClick={() => setModalWaitlistClase(c)}
                          title="Ver lista de espera en tiempo real"
                        >
                          ⏳
                        </button>
                      )}
                      {onViewMap && (c.occurrenceId ?? c.occurrence_id) && ['slow','stryde'].includes(normalizeDiscipline(c.discipline ?? c.classDiscipline ?? c.tipo)) && (
                        <button
                          className={`${styles.btn} ${styles.btnGhost}`}
                          style={{ padding: '6px 8px', fontSize: 13 }}
                          title="Ver mapa de asientos"
                          onClick={() => onViewMap(c)}
                        >
                          🗺️
                        </button>
                      )}
                      {canUpdateClass && !isBlocked && (
                        <button
                          className={`${styles.btn} ${styles.btnGhost}`}
                          style={{ padding: '6px 9px', fontSize: 14 }}
                          aria-label="Editar clase"
                          onClick={async () => {
                            const classActionId = resolveClassActionId(c)
                            if (!classActionId) {
                              toast.error('No se pudo identificar la clase para editar.')
                              return
                            }
                            setModalEditClase({ ...c, id: classActionId })
                            const coachNombre = c.coachNombre === 'Sin asignar' ? '' : c.coachNombre
                            setEditClaseForm({
                              nombre:      c.nombre,
                              tipo:        c.tipo,
                              coach:       coachNombre,
                              dia:         c.dia,
                              hora:        c.hora,
                              duracion:    String(c.duracion || 50),
                              cupoMax:     String(c.cupoMax || 15),
                              descripcion: c.descripcion || '',
                              publicarEn:  c.publicarEn
                                ? new Date(c.publicarEn).toISOString().slice(0, 16)
                                : '',
                              fecha:       c.fecha ?? '',
                            })
                          }}
                        >
                          ✏️
                        </button>
                      )}
                      {canUpdateClass && !isBlocked && (c.occurrenceId ?? c.occurrence_id) && (
                        <button
                          className={`${styles.btn} ${styles.btnGhost}`}
                          style={{ padding: '6px 9px', fontSize: 14, color: '#f59e0b' }}
                          title="Cancelar esta sesión y reembolsar créditos"
                          onClick={async () => {
                            const occurrenceActionId = c.occurrenceId ?? c.occurrence_id
                            if (!classActionId || !occurrenceActionId) {
                              toast.error('No se pudo identificar la sesión para cancelar.')
                              return
                            }
                            if (!window.confirm(`¿Cancelar la sesión "${c.nombre}"? Se cancelarán todas las reservas y se devolverán los créditos correspondientes a cada cliente.`)) return
                            await toast.promise(
                              handleCancelOccurrence(classActionId, occurrenceActionId),
                              {
                                loading: 'Cancelando, espera un momento...',
                                success: (result) => {
                                  logClaseEliminada({ nombre: c.nombre, coachNombre: c.coachNombre })
                                  return result.cancelledReservations > 0
                                    ? `Clase cancelada. Se reembolsaron ${result.creditsRefunded} crédito(s) a ${result.affectedClients} cliente(s).`
                                    : 'Clase cancelada.'
                                },
                                error: (error) => error?.message ?? 'No se pudo cancelar la sesión.',
                              }
                            )
                          }}
                        >
                          🚫
                        </button>
                      )}
                      {canDeleteClass && !isBlocked && (
                        <button
                          className={`${styles.btn} ${styles.btnGhost}`}
                          style={{ padding: '6px 9px', fontSize: 14, color: '#ef4444' }}
                          title="Eliminar"
                          onClick={async () => {
                            if (!window.confirm(`¿Eliminar la clase "${c.nombre}"?`)) return
                            if (!classActionId) {
                              toast.error('No se pudo identificar la clase para eliminar.')
                              return
                            }
                            await handleDeleteClase(classActionId)
                            logClaseEliminada({ nombre: c.nombre, coachNombre: c.coachNombre })
                            toast.success('Clase eliminada')
                          }}
                        >
                          🗑
                        </button>
                      )}
                    </div>}
                    </div>
                  </div>
                )
              }}
              emptyNode={
                <div style={{
                  textAlign:  'center',
                  padding:    '40px 0',
                  color:      'rgba(255,255,255,0.35)',
                  fontFamily: 'var(--font-body)',
                }}>
                  <div style={{ fontSize: 32, marginBottom: 12 }}>📅</div>
                  <div style={{ fontSize: 14 }}>Sin clases para este día</div>
                </div>
              }
            />
          </div>
        </>
      )}

      {/* Ã¢â€â‚¬Ã¢â€â‚¬ Vista Lista Ã¢â€â‚¬Ã¢â€â‚¬ */}
      {/* Vista Semana */}
      {vistaMode === 'semana' && (
        <div style={{ overflowX: 'auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
            <button
              onClick={() => setSemanaWeekOff(w => w - 1)}
              style={{ width: 32, height: 32, borderRadius: 8, border: '1px solid var(--neutral-border)', background: 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-primary)', fontSize: 18 }}
            >&lsaquo;</button>
            <span style={{ fontFamily: 'var(--font-body)', fontSize: 13, fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.08em' }}>{semanaMonthLabel}</span>
            <button onClick={() => setSemanaWeekOff(w => w + 1)} style={{ width: 32, height: 32, borderRadius: 8, border: '1px solid var(--neutral-border)', background: 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-primary)', fontSize: 18 }}>&rsaquo;</button>
            {semanaOccurrencesLoading && <span style={{ fontFamily: 'var(--font-body)', fontSize: 12, color: '#93c5fd' }}>Cargando...</span>}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(170px, 1fr))', gap: 10, minWidth: 1260 }}>
            {semanaWeekDays.map((day) => {
              const hoyLocal = new Date()
              const hoyIso = `${hoyLocal.getFullYear()}-${String(hoyLocal.getMonth() + 1).padStart(2, '0')}-${String(hoyLocal.getDate()).padStart(2, '0')}`
              const isToday = day.isoDate === hoyIso
              const clasesDia = semanaClasesByDay[day.isoDate] ?? []
              return (
                <div key={day.isoDate} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div className={`${cal.diaCabecera}${isToday ? ' ' + cal.diaHoy : ''}`}>
                    <div className={cal.diaAbbr}>{isToday ? `HOY · ${day.abbr}` : day.abbr}</div>
                    <div className={cal.diaNum}>{day.num}</div>
                    <div className={cal.diaConteo}>
                      {clasesDia.length === 0 ? 'Sin clases' : `${clasesDia.length} clase${clasesDia.length === 1 ? '' : 's'}`}
                    </div>
                  </div>
                  {clasesDia.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '20px 8px', color: 'rgba(255,255,255,0.2)', fontFamily: 'var(--font-body)', fontSize: 12 }}>-</div>
                  ) : clasesDia.map((c, ci) => {
                    const isSlowCls = isSlowDiscipline(c.discipline ?? c.classDiscipline ?? c.tipo)
                    const pct = c.cupoMax > 0 ? Math.round((c.cupoActual / c.cupoMax) * 100) : 0
                    const isPasada = (() => {
                      if (!c.fecha) return false
                      const tok = getClassTimeToken(c)
                      const [hh, mm] = (tok || '00:00').split(':').map(Number)
                      const fin = new Date(c.fecha + 'T00:00:00')
                      fin.setHours(hh + Math.floor((c.duracion||50)/60), mm + (c.duracion||50)%60)
                      return fin < new Date()
                    })()
                    const isCancelada = String(c.status ?? c.estado ?? '').trim().toLowerCase() === 'cancelada'
                    const isBlocked = isCancelada || isPasada
                    const classActionId = resolveClassActionId(c)
                    const coachNombreCard = String(c.coachNombre ?? '').trim() || 'Sin asignar'
                    const cardClase = [
                      cal.card,
                      isSlowCls ? cal.cardSlow : '',
                      isCancelada ? cal.cardCancelada : '',
                      isBlocked ? cal.cardApagada : '',
                    ].filter(Boolean).join(' ')
                    return (
                      <div key={ci} className={cardClase}>
                        <div className={cal.cardArriba}>
                          <span className={cal.cardHora}>{getClassDisplayTime(c)}</span>
                          <span className={cal.cardDisciplina}>{isSlowCls ? 'SLOW' : 'STRYDE X'}</span>
                        </div>
                        <div className={cal.cardNombre}>{c.nombre}</div>
                        <div className={cal.cardCoach}>
                          <span className={cal.coachInicial} aria-hidden="true">{coachNombreCard.charAt(0).toUpperCase()}</span>
                          <span>{coachNombreCard}</span>
                        </div>
                        <div className={cal.cupo}>
                          <div
                            className={cal.cupoBarra}
                            role="progressbar"
                            aria-label="Lugares ocupados"
                            aria-valuemin={0}
                            aria-valuemax={c.cupoMax || 0}
                            aria-valuenow={c.cupoActual || 0}
                          >
                            <div
                              className={cal.cupoRelleno}
                              style={{
                                width: Math.min(pct, 100) + '%',
                                background: pct >= 90
                                  ? 'linear-gradient(90deg, #f87171, #ef4444)'
                                  : pct >= 60
                                    ? 'linear-gradient(90deg, #facc15, #eab308)'
                                    : 'linear-gradient(90deg, #4ade80, #22c55e)',
                              }}
                            />
                          </div>
                          <span className={cal.cupoTexto}>{c.cupoActual}/{c.cupoMax}</span>
                        </div>
                        <span className={cal.estado} style={{ background: isCancelada ? 'rgba(239,68,68,0.12)' : isPasada ? 'rgba(255,255,255,0.06)' : pct >= 100 ? 'rgba(239,68,68,0.12)' : pct >= 80 ? 'rgba(234,179,8,0.14)' : 'rgba(34,197,94,0.12)', color: isCancelada ? '#f87171' : isPasada ? 'rgba(255,255,255,0.5)' : pct >= 100 ? '#f87171' : pct >= 80 ? '#facc15' : '#4ade80' }}>
                          {isCancelada ? 'Cancelada' : isPasada ? 'Finalizada' : pct >= 100 ? 'Llena' : pct >= 80 ? 'Casi llena' : 'Abierta'}
                        </span>
                        <div className={cal.acciones}>
                          {canReadRoster && (
                            <button
                              onClick={() => { setModalAlumnosClase(c); setAlumnoAgregarId('') }}
                              title='Ver alumnos'
                              className={cal.accion}
                              aria-label={`Ver alumnos (${c.cupoActual})`}
                            >
                              👥{c.cupoActual}
                            </button>
                          )}
                          {c.cupoActual >= c.cupoMax && (
                            <button
                              onClick={() => setModalWaitlistClase(c)}
                              title='Ver lista de espera en tiempo real'
                              className={`${cal.accion} ${cal.accionAviso}`}
                              aria-label="Ver lista de espera"
                            >
                              ⏳
                            </button>
                          )}
                          {canUpdateClass && !isBlocked && (
                            <button
                              onClick={() => {
                                if (!classActionId) { toast.error('No se pudo identificar la clase.'); return }
                                setModalEditClase({ ...c, id: classActionId })
                                    setEditClaseForm({ nombre: c.nombre, tipo: c.tipo, coach: c.coachNombre === 'Sin asignar' ? '' : c.coachNombre, dia: c.dia, hora: c.hora, duracion: String(c.duracion||50), cupoMax: String(c.cupoMax||15), descripcion: c.descripcion||'', publicarEn: c.publicarEn ? new Date(c.publicarEn).toISOString().slice(0,16) : '', fecha: c.fecha ?? '' })
                              }}
                              title='Editar'
                              className={cal.accion}
                              aria-label="Editar clase"
                            >
                              ✏️
                            </button>
                          )}
                          {canUpdateClass && !isBlocked && (c.occurrenceId ?? c.occurrence_id) && (
                            <button
                              onClick={async () => {
                                const occurrenceActionId = c.occurrenceId ?? c.occurrence_id
                                if (!classActionId || !occurrenceActionId) { toast.error('No se pudo identificar la sesión.'); return }
                                if (!window.confirm(`¿Cancelar la sesión "${c.nombre}"? Se cancelarán todas las reservas y se devolverán los créditos correspondientes a cada cliente.`)) return
                                await toast.promise(
                                  handleCancelOccurrence(classActionId, occurrenceActionId),
                                  {
                                    loading: 'Cancelando, espera un momento...',
                                    success: (result) => {
                                      logClaseEliminada({ nombre: c.nombre, coachNombre: c.coachNombre })
                                      return result.cancelledReservations > 0
                                        ? `Clase cancelada. Se reembolsaron ${result.creditsRefunded} crédito(s) a ${result.affectedClients} cliente(s).`
                                        : 'Clase cancelada.'
                                    },
                                    error: (error) => error?.message ?? 'No se pudo cancelar la sesión.',
                                  }
                                )
                              }}
                              title='Cancelar esta sesión y reembolsar créditos'
                              className={`${cal.accion} ${cal.accionAviso}`}
                              aria-label="Cancelar esta sesión"
                            >
                              🚫
                            </button>
                          )}
                          {canDeleteClass && !isBlocked && (
                            <button
                              onClick={async () => {
                                if (!window.confirm('Eliminar clase: ' + c.nombre + '?')) return
                                if (!classActionId) { toast.error('No se pudo identificar la clase.'); return }
                                await handleDeleteClase(classActionId)
                                logClaseEliminada({ nombre: c.nombre, coachNombre: c.coachNombre })
                                toast.success('Clase eliminada')
                              }}
                              title='Eliminar'
                              className={`${cal.accion} ${cal.accionPeligro}`}
                              aria-label="Eliminar clase"
                            >
                              🗑️
                            </button>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )
            })}
          </div>
        </div>
      )}

            {vistaLista && (() => {
        const isSlow = (tipo) => isSlowDiscipline(tipo)
        const sourceList = (useBackendPaginationInList && apiListState.isPaginated)
          ? (apiListState.items ?? [])
          : clases
        const filtradas = sourceList.filter(c => {
          if (clasesFilter === 'Stryde X') return !isSlow(c.tipo)
          if (clasesFilter === 'Slow')     return  isSlow(c.tipo)
          return true
        })
        const ordenadas = [...filtradas].sort((a, b) => {
          if (a.fecha && b.fecha) return a.fecha.localeCompare(b.fecha)
          if (a.fecha) return -1
          if (b.fecha) return 1
          return (a.dia ?? '').localeCompare(b.dia ?? '')
        })
        const totalPages = useBackendPaginationInList && apiListState.isPaginated
          ? apiListState.totalPages
          : Math.max(1, Math.ceil(ordenadas.length / 12))
        const currentPage = clampPage(clasesListPage, totalPages)
        const paginated = useBackendPaginationInList && apiListState.isPaginated
          ? {
              items: ordenadas,
              page: apiListState.page,
              totalPages: apiListState.totalPages,
              totalItems: apiListState.total,
            }
          : paginateArray(ordenadas, { page: currentPage, pageSize: 12 })
        return (
          <div style={{
            background: 'var(--neutral-card)',
            border: '1px solid var(--neutral-border)',
            borderRadius: 12,
            overflow: 'hidden',
          }}>
            {useBackendPaginationInList && apiListState.isLoading && (
              <div style={{ padding: '10px 16px', fontSize: 12, color: 'var(--text-muted)' }}>
                Cargando clases...
              </div>
            )}
            {useBackendPaginationInList && apiListState.error && (
              <div style={{ padding: '10px 16px', fontSize: 12, color: '#ef4444' }}>
                No se pudo cargar página de clases.
              </div>
            )}
            <table style={{
              width: '100%', borderCollapse: 'collapse',
              fontFamily: 'var(--font-body)', fontSize: 13,
            }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--neutral-border)' }}>
                  {['día / Fecha','Hora','Clase','Tipo','Coach','Cupo','Estado','Acciones'].map(h => (
                    <th key={h} style={{
                      padding: '12px 16px', textAlign: 'left',
                      fontSize: 11, fontWeight: 700,
                      color: 'var(--text-muted)',
                      letterSpacing: '0.06em', textTransform: 'uppercase',
                    }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ordenadas.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                      No hay clases registradas
                    </td>
                  </tr>
                ) : paginated.items.map((c, i) => {
                  const pct = c.cupoMax > 0 ? Math.round((c.cupoActual / c.cupoMax) * 100) : 0
                  const isFinalizada = (() => {
                    if (!c.fecha) return false
                    const timeToken = getClassTimeToken(c)
                    const [h, m] = (timeToken || '00:00').split(':').map(Number)
                    const fin = new Date(c.fecha + 'T00:00:00')
                    fin.setHours(h, m, 0, 0)
                    return fin <= new Date()
                  })()
                  const isCancelada = String(c.status ?? c.estado ?? '').trim().toLowerCase() === 'cancelada'
                  const isBlocked   = isCancelada || isFinalizada
                  const esLlena  = c.cupoActual >= c.cupoMax
                  const enEspera = getPorClase(c.id)
                  return (
                    <tr key={c.id} style={{
                      borderBottom: i < paginated.items.length - 1 ? '1px solid var(--neutral-border)' : 'none',
                      background: i % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.01)',
                    }}>
                      <td style={{ padding: '12px 16px', color: 'var(--text-secondary)' }}>
                        {c.fecha
                          ? new Date(c.fecha + 'T12:00:00').toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })
                          : c.dia}
                      </td>
                      <td style={{ padding: '12px 16px', fontWeight: 600, color: 'var(--text-primary)' }}>
                        {getClassDisplayTime(c)}
                      </td>
                      <td style={{ padding: '12px 16px', color: 'var(--text-primary)', fontWeight: 500 }}>
                        {c.nombre}
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        <span style={{
                          fontSize: 10, padding: '2px 8px', borderRadius: 20, fontWeight: 700,
                          letterSpacing: '0.06em',
                          background: isSlow(c.tipo) ? 'rgba(59,130,246,0.15)' : 'rgba(239,68,68,0.15)',
                          color: isSlow(c.tipo) ? '#3b82f6' : '#ef4444',
                        }}>
                          {isSlow(c.tipo) ? 'SLOW' : 'STRYDE X'}
                        </span>
                      </td>
                      <td style={{ padding: '12px 16px', color: 'var(--text-secondary)' }}>
                        {c.coachNombre}
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <div style={{ width: 48, height: 4, borderRadius: 2, background: 'rgba(255,255,255,0.08)' }}>
                            <div style={{
                              height: '100%', borderRadius: 2, width: `${pct}%`,
                              background: pct >= 90 ? '#ef4444' : pct >= 60 ? '#eab308' : '#22c55e',
                            }} />
                          </div>
                          <span style={{ fontSize: 12, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                            {c.cupoActual}/{c.cupoMax}
                          </span>
                        </div>
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span style={{
                            fontSize: 10, padding: '2px 8px', borderRadius: 20,
                            background: isCancelada ? 'rgba(239,68,68,0.12)' : isFinalizada ? 'rgba(255,255,255,0.05)' : esLlena ? 'rgba(239,68,68,0.12)' : 'rgba(34,197,94,0.12)',
                            color: isCancelada ? '#ef4444' : isFinalizada ? 'rgba(255,255,255,0.3)' : esLlena ? '#ef4444' : '#22c55e',
                            border: `1px solid ${isCancelada ? 'rgba(239,68,68,0.25)' : isFinalizada ? 'rgba(255,255,255,0.08)' : esLlena ? 'rgba(239,68,68,0.25)' : 'rgba(34,197,94,0.25)'}`,
                          }}>
                            {isCancelada ? 'Cancelada' : isFinalizada ? 'Finalizada' : esLlena ? 'Llena' : 'Abierta'}
                          </span>
                          {esLlena && enEspera.length > 0 && (
                            <span style={{
                              fontSize: 10, padding: '2px 6px', borderRadius: 20,
                              background: 'rgba(245,158,11,0.12)', color: '#F59E0B',
                              border: '1px solid rgba(245,158,11,0.25)',
                            }}>
                              ⏳ {enEspera.length}
                            </span>
                          )}
                        </div>
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                          <button
                            onClick={async () => { setModalAlumnosClase(c); setAlumnoAgregarId('') }}
                            title={canReadRoster ? 'Ver alumnos' : 'No tienes permisos para ver alumnos'}
                            disabled={!canReadRoster}
                            style={{ width: 28, height: 28, borderRadius: 6, border: '1px solid var(--neutral-border)', background: 'transparent', color: 'var(--text-muted)', cursor: canReadRoster ? 'pointer' : 'not-allowed', fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: canReadRoster ? 1 : 0.45 }}
                          >
                            👥
                          </button>
                          {c.cupoActual >= c.cupoMax && (
                            <button
                              onClick={() => setModalWaitlistClase(c)}
                              title="Ver lista de espera en tiempo real"
                              style={{ width: 28, height: 28, borderRadius: 6, border: '1px solid rgba(245,158,11,0.3)', background: 'transparent', color: '#F59E0B', cursor: 'pointer', fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                            >
                              ⏳
                            </button>
                          )}
                          {canUpdateClass && !isBlocked && (
                            <button
                              onClick={async () => {
                                const classActionId = resolveClassActionId(c)
                                if (!classActionId) {
                                  toast.error('No se pudo identificar la clase para editar.')
                                  return
                                }
                                setModalEditClase({ ...c, id: classActionId })
                                    const coachNombre = c.coachNombre === 'Sin asignar' ? '' : c.coachNombre
                                setEditClaseForm({
                                  nombre: c.nombre,
                                  tipo: c.tipo,
                                  coach: coachNombre,
                                  dia: c.dia,
                                  hora: c.hora,
                                  duracion: String(c.duracion || 50),
                                  cupoMax: String(c.cupoMax || 15),
                                  descripcion: c.descripcion || '',
                                  publicarEn: c.publicarEn ? new Date(c.publicarEn).toISOString().slice(0, 16) : '',
                                  fecha: c.fecha ?? '',
                                })
                              }}
                              title="Editar"
                              style={{ width: 28, height: 28, borderRadius: 6, border: '1px solid var(--neutral-border)', background: 'transparent', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                            >
                              ✏️
                            </button>
                          )}
                          {canUpdateClass && !isBlocked && (c.occurrenceId ?? c.occurrence_id) && (
                            <button
                              onClick={async () => {
                                const classActionId = resolveClassActionId(c)
                                const occurrenceActionId = c.occurrenceId ?? c.occurrence_id
                                if (!classActionId || !occurrenceActionId) {
                                  toast.error('No se pudo identificar la sesión para cancelar.')
                                  return
                                }
                                if (!window.confirm(`¿Cancelar la sesión "${c.nombre}"? Se cancelarán todas las reservas y se devolverán los créditos correspondientes a cada cliente.`)) return
                                await toast.promise(
                                  handleCancelOccurrence(classActionId, occurrenceActionId),
                                  {
                                    loading: 'Cancelando, espera un momento...',
                                    success: (result) => {
                                      logClaseEliminada({ nombre: c.nombre, coachNombre: c.coachNombre })
                                      return result.cancelledReservations > 0
                                        ? `Clase cancelada. Se reembolsaron ${result.creditsRefunded} crédito(s) a ${result.affectedClients} cliente(s).`
                                        : 'Clase cancelada.'
                                    },
                                    error: (error) => error?.message ?? 'No se pudo cancelar la sesión.',
                                  }
                                )
                              }}
                              title="Cancelar esta sesión y reembolsar créditos"
                              style={{ width: 28, height: 28, borderRadius: 6, border: '1px solid rgba(245,158,11,0.3)', background: 'transparent', color: '#f59e0b', cursor: 'pointer', fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                            >
                              🚫
                            </button>
                          )}
                          {canDeleteClass && !isBlocked && (
                            <button
                              onClick={async () => {
                                if (!window.confirm(`¿Eliminar la clase "${c.nombre}"?`)) return
                                const classActionId = resolveClassActionId(c)
                                if (!classActionId) {
                                  toast.error('No se pudo identificar la clase para eliminar.')
                                  return
                                }
                                await handleDeleteClase(classActionId)
                                logClaseEliminada({ nombre: c.nombre, coachNombre: c.coachNombre })
                                toast.success('Clase eliminada')
                              }}
                              title="Eliminar"
                              style={{ width: 28, height: 28, borderRadius: 6, border: '1px solid rgba(239,68,68,0.25)', background: 'transparent', color: '#ef4444', cursor: 'pointer', fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                            >
                              🗑️
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <div style={{ padding: '10px 16px', borderTop: '1px solid var(--neutral-border)' }}>
              <PaginationControls
                page={paginated.page}
                totalPages={paginated.totalPages}
                label="Clases"
                compact
                onPrev={() => setClasesListPage((p) => Math.max(1, p - 1))}
                onNext={() => setClasesListPage((p) => Math.min(paginated.totalPages, p + 1))}
              />
            </div>
          </div>
        )
      })()}

      {modalImport && createPortal(
        <ModalImportarClases
          coaches={coaches}
          onImportar={handleImportar}
          onClose={() => setModalImport(false)}
        />,
        document.body
      )}
    </>
  )
}
