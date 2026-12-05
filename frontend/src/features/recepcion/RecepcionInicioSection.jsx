import { useMemo } from 'react'
import { useAuthStore } from '@/stores/authStore'
import { canAccessAdminSection, hasPermission } from '@/auth/permissions'
import { useCashShiftSummaryQuery } from '@/hooks/useApiQueries'
import { dinero, toIsoDate } from '@/features/equipo/pagoEquipoUtils'
import adminStyles from '@/pages/admin/AdminPanel.module.css'
import styles from '@/features/equipo/PagoEquipo.module.css'

const SHIFTS = [
  { key: 'turno_1', label: 'Turno 1 (mañana)' },
  { key: 'turno_2', label: 'Turno 2 (tarde)' },
]

const ACCESOS = [
  { id: 'pos', icon: '🛒', label: 'Punto de venta', text: 'Vender productos y paquetes' },
  { id: 'cortes', icon: '🧾', label: 'Caja y cortes', text: 'Abrir turno, retiros y corte' },
  { id: 'gastos', icon: '💸', label: 'Gastos de caja', text: 'Lo que sale del cajón' },
  { id: 'recordatorios', icon: '💬', label: 'Recordatorios', text: 'Avisar por WhatsApp' },
  { id: 'clases', icon: '🗓', label: 'Clases', text: 'Ver horario y reservas' },
]

function ShiftCard({ shift, date, enabled }) {
  const query = useCashShiftSummaryQuery({ date, shiftKey: shift.key, enabled })
  const data = query.data
  const estado = data?.isOpen ? 'Abierto' : data?.isClosed ? 'Cerrado' : 'Sin abrir'
  const pillClass = data?.isOpen ? styles.pillPaid : data?.isClosed ? styles.pillEmpty : styles.pillPending
  return (
    <div className={styles.stat}>
      <div className={styles.statLabel}>{shift.label}</div>
      {query.isLoading && <div className={styles.muted}>Cargando...</div>}
      {query.error && <div className={styles.muted} role="alert">{query.error.message || 'No se pudo cargar el turno.'}</div>}
      {data && (
        <div style={{ display: 'grid', gap: 6, marginTop: 6 }}>
          <span className={`${styles.pill} ${pillClass}`}>{estado}</span>
          {data.isOpen && <div className={styles.statValue}>{dinero(data.expectedCashMxn)}</div>}
          {data.isOpen && <div className={styles.muted}>Efectivo que debería haber en caja</div>}
        </div>
      )}
    </div>
  )
}

/** Inicio sencillo para recepción (guía 109, K1): estado de la caja del día y accesos rápidos. */
export default function RecepcionInicioSection({ isActive = true, showSection }) {
  const usuario = useAuthStore((state) => state.usuario)
  const hoy = toIsoDate(new Date())
  const puedeVerCaja = hasPermission(usuario, 'cash_closings.read')
  const accesos = useMemo(() => ACCESOS.filter((item) => canAccessAdminSection(usuario, item.id)), [usuario])
  const nombre = String(usuario?.nombre ?? usuario?.name ?? '').trim().split(/\s+/)[0]

  return (
    <div className={styles.wrap}>
      <div>
        <div className={adminStyles.cardTitle}>Hola{nombre ? `, ${nombre}` : ''}</div>
        <div className={styles.muted}>
          {new Date().toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' })}
        </div>
      </div>

      {puedeVerCaja && (
        <div className={styles.summary} style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
          {SHIFTS.map((shift) => <ShiftCard key={shift.key} shift={shift} date={hoy} enabled={isActive} />)}
        </div>
      )}

      <div className={styles.cards}>
        {accesos.map((item) => (
          <button
            key={item.id}
            type="button"
            className={styles.card}
            style={{ textAlign: 'left', cursor: 'pointer', color: 'inherit', font: 'inherit', minHeight: 88 }}
            onClick={() => showSection?.(item.id)}
          >
            <span style={{ fontSize: 26 }} aria-hidden="true">{item.icon}</span>
            <span className={styles.name}>{item.label}</span>
            <span className={styles.muted}>{item.text}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
