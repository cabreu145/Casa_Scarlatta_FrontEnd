import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import toast from 'react-hot-toast'
import { AlertTriangle, Banknote, CheckCircle2, ReceiptText } from 'lucide-react'
import styles from '../AdminPanel.module.css'
import c from './CortesSection.module.css'
import PaginationControls from '@/components/ui/PaginationControls'
import CashMovementsPanel from '../components/CashMovementsPanel'
import { clienteVenta, describirVenta } from '@/features/finanzas/finanzasUtils'
import { useCortesStore } from '@/stores/cortesStore'
import {
  useCashClosingsQuery,
  useCashClosingDetailQuery,
  useExecuteCashClosingMutation,
  useExecuteCashShiftMutation,
  useCashShiftSummaryQuery,
  useOpenCashShiftMutation,
} from '@/hooks/useApiQueries'

const useApiMode = import.meta.env.VITE_USE_API_AUTH === 'true'

const SHIFTS = [
  { key: 'turno_1', label: 'Turno 1' },
  { key: 'turno_2', label: 'Turno 2' },
]

const SHIFT_ERROR_MESSAGES = {
  CASH_SHIFT_ALREADY_OPEN: 'Este turno ya tiene caja abierta.',
  CASH_SHIFT_NOT_OPEN: 'Primero abre la caja de este turno.',
  CASH_SHIFT_ALREADY_CLOSED: 'Este turno ya fue cerrado.',
  CASH_SHIFT_NOT_FOUND: 'No encontramos el corte de este turno.',
  CASH_SHIFT_INVALID: 'Turno inválido.',
  CASH_CLOSING_ALREADY_EXISTS: 'Ya existe un corte para esta fecha y turno.',
  CASH_OPENING_CASH_INVALID: 'El fondo inicial no es válido.',
  CASH_COUNTED_CASH_INVALID: 'El efectivo contado no es válido.',
  CASH_MOVEMENT_EXCEEDS_CASH: 'No puedes retirar más efectivo del que debería haber en caja.',
  FORBIDDEN: 'No tienes permiso para realizar esta acción.',
}

function shiftErrorMessage(error) {
  const code = String(error?.code ?? error?.response?.data?.code ?? '').trim()
  const msg = String(error?.message ?? '').trim()
  return SHIFT_ERROR_MESSAGES[code] ?? SHIFT_ERROR_MESSAGES[msg] ?? (msg || 'Ocurrió un error inesperado.')
}

function todayIso() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function money(value) {
  const number = Number(value ?? 0)
  return `$${number.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function formatDate(value) {
  if (!value) return '—'
  const raw = String(value).trim()
  const date = raw.length === 10 ? new Date(`${raw}T00:00:00`) : new Date(raw)
  if (Number.isNaN(date.getTime())) return raw
  return date.toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

function formatDateTime(value) {
  if (!value) return '—'
  const date = new Date(String(value))
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleString('es-MX', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: false,
  })
}

function paymentMethodLabel(method) {
  const key = String(method ?? '').trim().toLowerCase()
  return { cash: 'Efectivo', card: 'Tarjeta', transfer: 'Transferencia', other: 'Otro' }[key] ?? (method ? String(method) : '—')
}

function DifferenceTag({ value }) {
  if (value === null || value === undefined) return null
  const num = Number(value)
  if (num > 0) return <span className={`${c.tag} ${c.tagSobrante}`}><span>Sobrante</span> {money(num)}</span>
  if (num < 0) return <span className={`${c.tag} ${c.tagFaltante}`}><span>Faltante</span> {money(Math.abs(num))}</span>
  return <span className={`${c.tag} ${c.tagCuadrado}`}>Cuadrado</span>
}

// Una fila de cuenta tipo ticket: concepto a la izquierda, importe a la derecha.
function Linea({ label, value, resta = false, total = false, grande = false }) {
  return (
    <div className={`${c.linea} ${resta ? c.lineaResta : ''} ${total ? c.lineaTotal : ''} ${grande ? c.lineaGrande : ''}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}

function OnlinePaymentsPanel({ closure }) {
  const payments = Array.isArray(closure?.onlinePayments) ? closure.onlinePayments : []
  return (
    <div style={{ marginTop: 16, borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 16 }}>
      <div className={styles.cardTitle}>Pagos en línea del turno</div>
      <div style={{ color: 'var(--muted)', fontSize: 12, marginBottom: 10 }}>
        Solo informativo: llegan directo a la cuenta (Mercado Pago), no entran al cajón ni al efectivo esperado.
      </div>
      {payments.length === 0 ? (
        <div style={{ color: 'var(--muted)', fontSize: 13 }}>Sin pagos en línea en este turno.</div>
      ) : (
        <div style={{ display: 'grid', gap: 6 }}>
          {payments.map((payment) => (
            <div key={payment.id} style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8, fontSize: 13 }}>
              <span style={{ overflowWrap: 'anywhere' }}>
                {payment.clientName || 'Cliente'}{payment.concept ? ` · ${payment.concept}` : ''} · {formatDateTime(payment.approvedAt)}
              </span>
              <strong>{money(payment.amountMxn)}</strong>
            </div>
          ))}
          <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 6 }}>
            <span style={{ color: 'var(--muted)' }}>Total en línea</span>
            <strong>{money(closure?.onlinePaymentsTotalMxn)}</strong>
          </div>
        </div>
      )}
    </div>
  )
}

function mapLegacyClosing(corte = {}) {
  const source = corte ?? {}
  return {
    id: source.id ?? source.cashClosingId ?? null,
    cashClosingId: source.id ?? source.cashClosingId ?? null,
    date: source.fecha ?? source.date ?? null,
    shiftKey: source.shiftKey ?? 'dia_completo',
    shiftLabel: source.shiftLabel ?? 'Día completo',
    status: source.status ?? (String(source.estado ?? '').toLowerCase() === 'cerrado' ? 'closed' : 'open'),
    isOpen: String(source.estado ?? '').toLowerCase() !== 'cerrado',
    isClosed: String(source.estado ?? '').toLowerCase() === 'cerrado',
    salesCount: Number(source.totalReservas ?? source.salesCount ?? 0),
    subtotalMxn: Number(source.totalIngresos ?? source.subtotalMxn ?? 0),
    taxMxn: Number(source.taxMxn ?? 0),
    totalMxn: Number(source.totalIngresos ?? source.totalMxn ?? 0),
    openingCashMxn: Number(source.openingCashMxn ?? 0),
    cashTotalMxn: Number(source.totalEfectivo ?? 0),
    cardTotalMxn: Number(source.totalTarjeta ?? 0),
    transferTotalMxn: Number(source.totalTransferencia ?? 0),
    otherTotalMxn: Number(source.totalOther ?? 0),
    expensesTotalMxn: Number(source.totalGastos ?? 0),
    cashOutflowsMxn: Number(source.cashOutflowsMxn ?? 0),
    expectedCashMxn: Number(source.expectedCashMxn ?? 0),
    countedCashMxn: source.countedCashMxn ?? null,
    cashDifferenceMxn: source.cashDifferenceMxn ?? null,
    netTotalMxn: Number(source.neto ?? source.totalMxn ?? 0),
    notes: source.notas ?? source.notes ?? '',
    createdAt: source.createdAt ?? null,
    createdByName: source.created_by_name ?? source.createdByName ?? source.responsible_name ?? source.ejecutadoPorNombre ?? '',
    sales: Array.isArray(source.sales) ? source.sales : [],
    expenses: Array.isArray(source.expenses) ? source.expenses : [],
    raw: source,
  }
}

export default function CortesSection({ isActive = true, inPanel = false, useApiMode: useApiModeOverride } = {}) {
  const legacyCortes = useCortesStore((state) => state.cortes)
  const legacyExecute = useCortesStore((state) => state.ejecutarCorte)

  const apiEnabled = (typeof useApiModeOverride === 'boolean' ? useApiModeOverride : useApiMode) && isActive

  // Shift selector state
  const [selectedDate, setSelectedDate] = useState(todayIso)
  const [selectedShift, setSelectedShift] = useState('turno_1')

  // History filter state
  const [page, setPage] = useState(1)
  const [pageSize] = useState(20)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [filterShift, setFilterShift] = useState('')

  // Modal state
  const [openingCash, setOpeningCash] = useState('')
  const [openingNotes, setOpeningNotes] = useState('')
  const [openingResponsible, setOpeningResponsible] = useState('')
  const [countedCash, setCountedCash] = useState('')
  const [closingNotes, setClosingNotes] = useState('')
  const [responsibleName, setResponsibleName] = useState('')
  const [selectedDetailId, setSelectedDetailId] = useState(null)

  // Shift summary query
  const shiftSummaryQuery = useCashShiftSummaryQuery({
    date: selectedDate,
    shiftKey: selectedShift,
    enabled: apiEnabled,
  })

  // History query
  const listQuery = useCashClosingsQuery({
    page,
    pageSize,
    from,
    to,
    shiftKey: filterShift || undefined,
    enabled: apiEnabled,
  })

  const detailQuery = useCashClosingDetailQuery(selectedDetailId, {
    enabled: Boolean(apiEnabled && selectedDetailId),
  })

  const openMutation = useOpenCashShiftMutation()
  const closeMutation = useExecuteCashShiftMutation()
  // legacy fallback
  const executesMutation = useExecuteCashClosingMutation()

  const shiftSummary = apiEnabled ? shiftSummaryQuery.data ?? null : null

  const history = useMemo(() => {
    if (apiEnabled) return listQuery.data?.items ?? []
    return [...legacyCortes].reverse().map(mapLegacyClosing)
  }, [apiEnabled, legacyCortes, listQuery.data])

  const totalPages = apiEnabled
    ? Math.max(1, Math.ceil((listQuery.data?.total ?? 0) / pageSize))
    : 1

  const handleOpen = async () => {
    const cashValue = String(openingCash).trim()
    if (cashValue === '' || Number.isNaN(Number(cashValue)) || Number(cashValue) < 0) {
      toast.error('Ingresa un fondo inicial válido.')
      return
    }
    try {
      await openMutation.mutateAsync({
        date: selectedDate,
        shiftKey: selectedShift,
        opening_cash_mxn: Number(cashValue),
        notes: openingNotes,
        responsibleName: openingResponsible.trim() || undefined,
      })
      setOpeningCash('')
      setOpeningNotes('')
      setOpeningResponsible('')
      toast.success('Caja abierta correctamente.')
    } catch (error) {
      toast.error(shiftErrorMessage(error))
    }
  }

  const handleClose = async () => {
    const cashValue = String(countedCash).trim()
    if (cashValue === '' || Number.isNaN(Number(cashValue)) || Number(cashValue) < 0) {
      toast.error('Ingresa el efectivo contado.')
      return
    }
    try {
      if (apiEnabled) {
        await closeMutation.mutateAsync({
          date: selectedDate,
          shiftKey: selectedShift,
          counted_cash_mxn: Number(cashValue),
          notes: closingNotes,
          responsibleName: responsibleName.trim() || undefined,
        })
      } else {
        legacyExecute({ fecha: selectedDate, notas: closingNotes, estado: 'cerrado' })
      }
      setCountedCash('')
      setClosingNotes('')
      setResponsibleName('')
      toast.success('Corte ejecutado correctamente.')
    } catch (error) {
      toast.error(shiftErrorMessage(error))
    }
  }

  const shiftLoading = apiEnabled && shiftSummaryQuery.isLoading
  const shiftError = apiEnabled ? (shiftSummaryQuery.error?.message ?? '') : ''

  // Determine which panel to show
  const shiftIsOpen = shiftSummary?.isOpen === true
  const shiftIsClosed = shiftSummary?.isClosed === true
  const shiftNotStarted = shiftSummary !== null && !shiftIsOpen && !shiftIsClosed

  // Cuadre en vivo mientras se captura el efectivo contado.
  const efectivoEsperado = Number(shiftSummary?.expectedCashMxn ?? 0)
  const contadoTexto = String(countedCash).trim()
  const diferenciaProvisional = contadoTexto === '' || Number.isNaN(Number(contadoTexto))
    ? null
    : Math.round((Number(contadoTexto) - efectivoEsperado) * 100) / 100

  return (
    <>
      <div className={inPanel ? undefined : styles.page}>

        {/* Date + Shift selectors */}
        <div className={styles.card} style={{ marginBottom: 16 }}>
          <div className={styles.cardTitle} style={{ marginBottom: 12 }}>Corte de caja por turno</div>
          <div className={c.selectores}>
            <div className={c.campo}>
              <label htmlFor="corte-fecha">Fecha</label>
              <input
                id="corte-fecha"
                className={styles.searchInput}
                type="date"
                value={selectedDate}
                onChange={(e) => { setSelectedDate(e.target.value); setCountedCash(''); setOpeningCash('') }}
              />
            </div>
            <div className={c.campo}>
              <label htmlFor="corte-turno">Turno</label>
              <select
                id="corte-turno"
                className={styles.searchInput}
                value={selectedShift}
                onChange={(e) => { setSelectedShift(e.target.value); setCountedCash(''); setOpeningCash('') }}
              >
                {SHIFTS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
              </select>
            </div>
          </div>
        </div>

        {/* Loading / error state */}
        {shiftLoading && <div style={{ color: 'var(--muted)', marginBottom: 12 }}>Cargando turno...</div>}
        {shiftError && !shiftLoading && (
          <div style={{ color: '#f87171', marginBottom: 12 }}>{shiftError}</div>
        )}

        {/* Encabezado del turno: nombre, fecha y estado (como Barberclub) */}
        {(shiftSummary || !apiEnabled) && (
          <div className={c.turnoHeader}>
            <span className={c.turnoNombre}>{shiftSummary?.shiftLabel || SHIFTS.find((s) => s.key === selectedShift)?.label}</span>
            <time className={c.turnoFecha} dateTime={shiftSummary?.date ?? selectedDate}>{formatDate(shiftSummary?.date ?? selectedDate)}</time>
            <span className={`${c.badge} ${shiftIsOpen || (!apiEnabled && shiftSummary === null) ? c.badgeAbierto : shiftIsClosed ? c.badgeCerrado : c.badgeSinApertura}`}>
              {shiftIsOpen || (!apiEnabled && shiftSummary === null) ? 'Abierto' : shiftIsClosed ? 'Cerrado' : 'Sin apertura'}
            </span>
          </div>
        )}

        {/* Apertura — el turno aún no empieza */}
        {apiEnabled && shiftNotStarted && (
          <div className={styles.card} style={{ marginBottom: 16 }}>
            <div className={styles.cardHeader}>
              <div className={styles.cardTitle}>Apertura de caja</div>
              <span style={{ color: 'var(--muted)', fontSize: 12 }}>Captura el fondo inicial en caja</span>
            </div>
            <div className={c.camposCierre}>
              <div className={c.campo}>
                <label htmlFor="apertura-monto">Fondo inicial (MXN)</label>
                <input
                  id="apertura-monto"
                  className={styles.formInput}
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  placeholder="500"
                  value={openingCash}
                  onChange={(e) => setOpeningCash(e.target.value)}
                />
              </div>
              <div className={c.campo}>
                <label htmlFor="apertura-responsable">Responsable de apertura</label>
                <input
                  id="apertura-responsable"
                  className={styles.formInput}
                  type="text"
                  placeholder="Nombre de quien abre la caja"
                  value={openingResponsible}
                  onChange={(e) => setOpeningResponsible(e.target.value)}
                />
              </div>
              <div className={c.campo} style={{ gridColumn: '1 / -1' }}>
                <label htmlFor="apertura-notas">Notas (opcional)</label>
                <textarea
                  id="apertura-notas"
                  className={styles.formInput}
                  rows={2}
                  placeholder="Apertura turno mañana"
                  value={openingNotes}
                  onChange={(e) => setOpeningNotes(e.target.value)}
                />
              </div>
            </div>
            <div className={c.filaAcciones}>
              <button
                type="button"
                className={`${styles.btn} ${styles.btnPrimary}`}
                style={{ minHeight: 44 }}
                onClick={handleOpen}
                disabled={openMutation.isPending}
              >
                {openMutation.isPending ? 'Abriendo...' : 'Abrir caja'}
              </button>
            </div>
          </div>
        )}

        {/* Turno abierto — dos bloques tipo ticket y cierre */}
        {(shiftIsOpen || (!apiEnabled && shiftSummary === null)) && (
          <div className={styles.card} style={{ marginBottom: 16 }}>
            <div className={styles.cardHeader}>
              <div className={styles.cardTitle}>Resumen del turno</div>
              <span style={{ color: 'var(--muted)', fontSize: 12 }}>{shiftSummary?.salesCount ?? 0} ventas</span>
            </div>
            <div className={c.bloques}>
              <section className={`${c.bloque} ${c.bloqueCaja}`} aria-labelledby="corte-caja">
                <h4 id="corte-caja" className={c.bloqueTitulo}><Banknote size={20} aria-hidden="true" />Efectivo en caja</h4>
                <Linea label="Fondo inicial" value={money(shiftSummary?.openingCashMxn ?? 0)} />
                <Linea label="+ Ventas en efectivo" value={money(shiftSummary?.cashTotalMxn ?? 0)} />
                <Linea label="− Gastos pagados en efectivo" value={`−${money(shiftSummary?.cashOutflowsMxn ?? 0)}`} resta />
                {Number(shiftSummary?.cashEntriesMxn ?? 0) > 0 && <Linea label="+ Entradas de efectivo" value={money(shiftSummary.cashEntriesMxn)} />}
                {Number(shiftSummary?.cashWithdrawalsMxn ?? 0) > 0 && <Linea label="− Retiros de efectivo" value={`−${money(shiftSummary.cashWithdrawalsMxn)}`} resta />}
                <Linea label="Efectivo esperado" value={money(efectivoEsperado)} total grande />
                {apiEnabled && shiftSummary && <CashMovementsPanel closure={shiftSummary} canEdit />}

                <div className={c.contar}>
                  <div className={c.camposCierre}>
                    <div className={c.campo}>
                      <label htmlFor="cierre-monto">¿Cuánto contaste?</label>
                      <input
                        id="cierre-monto"
                        className={styles.formInput}
                        type="number"
                        min="0"
                        step="0.01"
                        inputMode="decimal"
                        placeholder="1550"
                        value={countedCash}
                        onChange={(e) => setCountedCash(e.target.value)}
                      />
                    </div>
                    <div className={c.campo}>
                      <label htmlFor="cierre-responsable">Responsable del corte</label>
                      <input
                        id="cierre-responsable"
                        className={styles.formInput}
                        type="text"
                        placeholder="Nombre de quien hace el corte"
                        value={responsibleName}
                        onChange={(e) => setResponsibleName(e.target.value)}
                      />
                    </div>
                    <div className={c.campo} style={{ gridColumn: '1 / -1' }}>
                      <label htmlFor="cierre-notas">Notas (opcional)</label>
                      <input
                        id="cierre-notas"
                        className={styles.formInput}
                        type="text"
                        placeholder="Cierre turno mañana"
                        value={closingNotes}
                        onChange={(e) => setClosingNotes(e.target.value)}
                      />
                    </div>
                  </div>
                  <div role="status" aria-live="polite">
                    {diferenciaProvisional === null
                      ? <p className={c.nota}>Captura el efectivo contado para ver si cuadra.</p>
                      : (
                        <p className={`${c.cuadre} ${diferenciaProvisional < 0 ? c.cuadreFalta : c.cuadreOk}`}>
                          {diferenciaProvisional === 0 ? <CheckCircle2 size={18} aria-hidden="true" /> : <AlertTriangle size={18} aria-hidden="true" />}
                          {diferenciaProvisional === 0 ? 'Cuadra exacto' : diferenciaProvisional > 0 ? `Sobran ${money(diferenciaProvisional)}` : `Faltan ${money(-diferenciaProvisional)}`}
                        </p>
                      )}
                  </div>
                  <button
                    type="button"
                    className={`${styles.btn} ${styles.btnPrimary} ${c.botonAncho}`}
                    onClick={handleClose}
                    disabled={closeMutation.isPending || executesMutation.isPending}
                  >
                    {(closeMutation.isPending || executesMutation.isPending) ? 'Cerrando...' : 'Cerrar corte'}
                  </button>
                </div>
              </section>

              <section className={c.bloque} aria-labelledby="corte-cobrado">
                <h4 id="corte-cobrado" className={c.bloqueTitulo}><ReceiptText size={20} aria-hidden="true" />Cobrado en el turno</h4>
                <p className={c.nota}>Todos los medios de pago. Solo para consulta.</p>
                <Linea label="Efectivo" value={money(shiftSummary?.cashTotalMxn ?? 0)} />
                <Linea label="Tarjeta" value={money(shiftSummary?.cardTotalMxn ?? 0)} />
                <Linea label="Transferencia" value={money(shiftSummary?.transferTotalMxn ?? 0)} />
                {Number(shiftSummary?.otherTotalMxn ?? 0) > 0 && <Linea label="Otros" value={money(shiftSummary.otherTotalMxn)} />}
                <Linea label="Total cobrado" value={money(shiftSummary?.totalMxn ?? 0)} total />
                {Number(shiftSummary?.expensesTotalMxn ?? shiftSummary?.cashOutflowsMxn ?? 0) > 0 && (
                  <Linea label="− Gastos del turno" value={`−${money(shiftSummary?.expensesTotalMxn ?? shiftSummary?.cashOutflowsMxn)}`} resta />
                )}
                <Linea label="Total neto" value={money(shiftSummary?.netTotalMxn ?? 0)} total />
                {apiEnabled && shiftSummary && <OnlinePaymentsPanel closure={shiftSummary} />}
              </section>
            </div>
          </div>
        )}

        {/* Turno cerrado */}
        {shiftIsClosed && (
          <div className={styles.card} style={{ marginBottom: 16 }}>
            <div className={styles.cardHeader}>
              <div className={styles.cardTitle}>Resumen final del turno</div>
              <span style={{ color: 'var(--muted)', fontSize: 12 }}>
                {SHIFTS.find((s) => s.key === selectedShift)?.label} ya tiene su corte
              </span>
            </div>
            <div className={c.tiles}>
              {[
                ['Fondo inicial', money(shiftSummary?.openingCashMxn ?? 0)],
                ['Total cobrado', money(shiftSummary?.totalMxn ?? 0)],
                ['Efectivo esperado', money(shiftSummary?.expectedCashMxn ?? 0)],
                ['Efectivo contado', shiftSummary?.countedCashMxn !== null && shiftSummary?.countedCashMxn !== undefined ? money(shiftSummary.countedCashMxn) : '—'],
                ['Diferencia', shiftSummary?.cashDifferenceMxn !== null && shiftSummary?.cashDifferenceMxn !== undefined ? money(shiftSummary.cashDifferenceMxn) : '—'],
              ].map(([label, valor]) => (
                <div key={label} className={c.tile}>
                  <span className={c.tileLabel}>{label}</span>
                  <span className={c.tileValor}>{valor}</span>
                </div>
              ))}
            </div>
            <div className={c.filaAcciones}>
              {shiftSummary?.cashDifferenceMxn !== null && shiftSummary?.cashDifferenceMxn !== undefined && (
                <DifferenceTag value={shiftSummary.cashDifferenceMxn} />
              )}
              {shiftSummary?.id && (
                <button
                  type="button"
                  className={c.verDetalle}
                  onClick={() => setSelectedDetailId(shiftSummary.id)}
                  disabled={!apiEnabled}
                >
                  Ver detalle completo
                </button>
              )}
              {SHIFTS.some((s) => s.key !== selectedShift) && (
                <span className={c.muted}>Para seguir cobrando hoy, elige otro turno y abre caja.</span>
              )}
            </div>
            {apiEnabled && shiftSummary && <CashMovementsPanel closure={shiftSummary} canEdit={false} />}
          </div>
        )}

        {/* History */}
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <div className={styles.cardTitle}>Historial de cortes</div>
            <span style={{ color: 'var(--muted)', fontSize: 12 }}>Fechas en America/Merida</span>
          </div>
          <div className={c.filtros}>
            <div className={c.campo}>
              <label htmlFor="hist-desde">Desde</label>
              <input id="hist-desde" className={styles.searchInput} type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1) }} />
            </div>
            <div className={c.campo}>
              <label htmlFor="hist-hasta">Hasta</label>
              <input id="hist-hasta" className={styles.searchInput} type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1) }} />
            </div>
            <div className={c.campo}>
              <label htmlFor="hist-turno">Turno</label>
              <select id="hist-turno" className={styles.searchInput} value={filterShift} onChange={(e) => { setFilterShift(e.target.value); setPage(1) }}>
                <option value="">Todos los turnos</option>
                {SHIFTS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                <option value="dia_completo">Día completo (anteriores)</option>
              </select>
            </div>
          </div>

          {apiEnabled && listQuery.error && <div style={{ color: '#f87171', marginBottom: 12 }}>{listQuery.error.message}</div>}
          {apiEnabled && listQuery.isLoading && <div style={{ color: 'var(--muted)', marginBottom: 12 }}>Cargando historial...</div>}

          <div className={styles.tableWrap}>
            {history.length === 0 ? (
              <div style={{ padding: '24px 0', textAlign: 'center', color: 'var(--muted)' }}>
                Sin cortes registrados con ese filtro.
              </div>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Turno</th>
                    <th>Estado</th>
                    <th>Fondo inicial</th>
                    <th>Efectivo esp.</th>
                    <th>Efectivo cont.</th>
                    <th>Diferencia</th>
                    <th>Total ventas</th>
                    <th>Neto</th>
                    <th>Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((item) => (
                    <tr key={item.id ?? `${item.date}-${item.shiftKey}`}>
                      <td>{formatDate(item.date)}</td>
                      <td>{item.shiftLabel || item.shiftKey || '—'}</td>
                      <td>
                        <span className={`${c.badge} ${item.isClosed ? c.badgeCerrado : item.isOpen ? c.badgeAbierto : c.badgeSinApertura}`}>
                          {item.isClosed ? 'Cerrado' : item.isOpen ? 'Abierto' : item.status ?? '—'}
                        </span>
                      </td>
                      <td className={c.mono}>{money(item.openingCashMxn ?? 0)}</td>
                      <td className={c.mono}>{item.expectedCashMxn ? money(item.expectedCashMxn) : '—'}</td>
                      <td className={c.mono}>{item.countedCashMxn !== null && item.countedCashMxn !== undefined ? money(item.countedCashMxn) : '—'}</td>
                      <td>
                        {item.cashDifferenceMxn !== null && item.cashDifferenceMxn !== undefined
                          ? <DifferenceTag value={item.cashDifferenceMxn} />
                          : '—'}
                      </td>
                      <td className={c.mono}>{money(item.totalMxn ?? 0)}</td>
                      <td className={c.mono}>{money(item.netTotalMxn ?? 0)}</td>
                      <td>
                        <button
                          type="button"
                          className={c.verDetalle}
                          onClick={() => setSelectedDetailId(item.id)}
                          disabled={!apiEnabled || !item.id}
                        >
                          Ver detalle
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {apiEnabled && totalPages > 1 && (
            <PaginationControls
              page={page}
              totalPages={totalPages}
              label="Cortes"
              compact
              onPrev={() => setPage((p) => Math.max(1, p - 1))}
              onNext={() => setPage((p) => Math.min(totalPages, p + 1))}
            />
          )}
        </div>
      </div>

      {/* Detail modal */}
      {selectedDetailId && createPortal(
        <div
          onClick={(e) => { if (e.target === e.currentTarget) setSelectedDetailId(null) }}
          style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: '32px 16px', overflowY: 'auto' }}
        >
          <div role="dialog" aria-modal="true" aria-label="Detalle de corte" style={{ background: '#1C0A0E', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 16, width: '100%', maxWidth: 900, padding: 'clamp(18px, 4vw, 32px)', position: 'relative', color: '#fff', minWidth: 0, overflow: 'hidden', fontFamily: "'DM Sans', sans-serif", '--muted': 'rgba(255,255,255,0.45)' }}>
            <button type="button" aria-label="Cerrar detalle" onClick={() => setSelectedDetailId(null)} style={{ position: 'absolute', top: 12, right: 12, background: 'rgba(255,255,255,0.08)', border: 'none', borderRadius: 10, color: '#fff', fontSize: 16, width: 44, height: 44, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>✕</button>
            <div style={{ fontSize: 22, fontWeight: 700, marginBottom: 4 }}>Detalle de corte</div>
            {detailQuery.data && <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: 13, marginBottom: 24 }}>{detailQuery.data.date ? new Date(`${detailQuery.data.date}T00:00:00`).toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit', year: 'numeric' }) : ''} · {detailQuery.data.shiftLabel || ''}</div>}
            <div>
            {detailQuery.isLoading && <div style={{ color: 'rgba(255,255,255,0.4)', padding: '32px 0', textAlign: 'center' }}>Cargando detalle...</div>}
            {detailQuery.error && <div style={{ color: '#f87171' }}>{detailQuery.error.message}</div>}
            {detailQuery.data && (() => {
              const cx = c
              const corte = detailQuery.data
              const diff    = corte.cashDifferenceMxn
              const counted = corte.countedCashMxn
              const tdStyle = { padding: '10px 12px', color: 'rgba(255,255,255,0.85)', borderBottom: '1px solid rgba(255,255,255,0.04)', whiteSpace: 'nowrap' }
              const thStyle = { textAlign: 'left', padding: '8px 12px', fontSize: 10, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#A69A93', borderBottom: '1px solid #3C2A2E', whiteSpace: 'nowrap' }
              const panelStyle = { background: 'rgba(255,255,255,0.04)', borderRadius: 10, padding: '14px 16px', border: '1px solid rgba(255,255,255,0.08)' }
              const labelStyle = { fontFamily: 'var(--font-body)', fontSize: 10, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 10 }
              const rowStyle = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }
              const keyStyle = { fontSize: 12, color: 'var(--muted)' }

              let saludBg = 'rgba(34,197,94,0.1)'; let saludBorder = 'rgba(34,197,94,0.3)'; let saludColor = '#22c55e'; let saludTxt = 'Cuadrado'; let saludSub = 'Sin diferencias'
              if (counted === null || counted === undefined) { saludBg = 'rgba(245,158,11,0.1)'; saludBorder = 'rgba(245,158,11,0.3)'; saludColor = '#F59E0B'; saludTxt = 'Sin contar'; saludSub = 'Falta contar efectivo' }
              else if (diff < 0) { saludBg = 'rgba(239,68,68,0.1)'; saludBorder = 'rgba(239,68,68,0.3)'; saludColor = '#ef4444'; saludTxt = `Diferencia ${money(Math.abs(diff))}`; saludSub = 'Revisar ventas' }
              else if (diff > 0) { saludSub = `Sobrante ${money(diff)}` }

              return (
                <div className={cx.detalleGrid}>
                  {/* Salud + ventas count header */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: 13 }}>{corte.salesCount ?? 0} ventas</div>
                    <div style={{ background: saludBg, border: `1px solid ${saludBorder}`, borderRadius: 8, padding: '8px 14px', textAlign: 'center' }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: saludColor }}>✔ {saludTxt}</div>
                      <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.45)', marginTop: 2 }}>{saludSub}</div>
                    </div>
                  </div>

                  {/* Apertura / Cierre */}
                  <div className={cx.detalleDos}>
                    <div style={panelStyle}>
                      <div style={labelStyle}>Apertura</div>
                      {[['Fondo inicial', money(corte.openingCashMxn)], corte.openedAt ? ['Hora apertura', formatDateTime(corte.openedAt)] : null, corte.openingResponsibleName ? ['Responsable apertura', corte.openingResponsibleName] : (corte.isOpen && corte.createdByName ? ['Responsable', corte.createdByName] : null)].filter(Boolean).map(([l, v]) => (
                        <div key={l} style={rowStyle}><span style={keyStyle}>{l}</span><span style={{ fontSize: 13, fontWeight: 600, color: '#fff' }}>{v}</span></div>
                      ))}
                    </div>
                    {corte.closedAt && (
                      <div style={panelStyle}>
                        <div style={labelStyle}>Cierre</div>
                        {[['Hora cierre', formatDateTime(corte.closedAt)], corte.createdByName ? ['Responsable cierre', corte.createdByName] : null].filter(Boolean).map(([l, v]) => (
                          <div key={l} style={rowStyle}><span style={keyStyle}>{l}</span><span style={{ fontSize: 13, fontWeight: 600, color: '#fff' }}>{v}</span></div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Desglose financiero */}
                  <div style={panelStyle}>
                    <div style={labelStyle}>Desglose de ingresos</div>
                    {[
                      { l: 'Total ventas',             v: money(corte.totalMxn),          color: '#fff',    bold: true },
                      null,
                      { l: 'Dinero físico (efectivo)', v: money(corte.cashTotalMxn),       color: '#60A5FA' },
                      { l: 'Dinero bancario',          v: money((corte.cardTotalMxn ?? 0) + (corte.transferTotalMxn ?? 0) + (corte.otherTotalMxn ?? 0)), color: '#60A5FA' },
                      null,
                      { l: 'Gastos',                   v: money(corte.expensesTotalMxn),   color: '#f87171' },
                      { l: 'Utilidad del turno',       v: money(corte.netTotalMxn),        color: '#4ade80', bold: true },
                    ].map((item, i) => item === null
                      ? <div key={i} style={{ borderTop: '1px solid rgba(255,255,255,0.08)', margin: '6px 0' }} />
                      : <div key={item.l} style={rowStyle}><span style={keyStyle}>{item.l}</span><span style={{ fontSize: item.bold ? 14 : 13, fontWeight: item.bold ? 700 : 500, color: item.color || '#fff' }}>{item.v}</span></div>
                    )}
                  </div>

                  {/* Dinero por entregar + Conteo */}
                  <div className={cx.detalleDos}>
                    <div style={panelStyle}>
                      <div style={labelStyle}>Dinero por entregar ⭐</div>
                      {[
                        { l: 'Efectivo a entregar',      v: money(corte.cashTotalMxn) },
                        { l: 'Tarjetas / Transferencia', v: money((corte.cardTotalMxn ?? 0) + (corte.transferTotalMxn ?? 0) + (corte.otherTotalMxn ?? 0)) },
                        { l: 'Total corte',              v: money(corte.totalMxn), color: '#E8A4AD', bold: true },
                      ].map(({ l, v, color, bold }) => (
                        <div key={l} style={rowStyle}><span style={keyStyle}>{l}</span><span style={{ fontSize: bold ? 15 : 13, fontWeight: bold ? 700 : 500, color: color || '#fff' }}>{v}</span></div>
                      ))}
                    </div>
                    {counted !== null && counted !== undefined && (
                      <div style={panelStyle}>
                        <div style={labelStyle}>Conteo de caja</div>
                        {[
                          { l: 'Fondo inicial', v: money(corte.openingCashMxn) },
                          { l: '+ Ventas en efectivo', v: money(corte.cashTotalMxn) },
                          { l: '− Gastos de caja', v: money(corte.cashOutflowsMxn) },
                          { l: '+ Entradas', v: money(corte.cashEntriesMxn) },
                          { l: '− Retiros', v: money(corte.cashWithdrawalsMxn) },
                          { l: 'Efectivo esperado', v: money(corte.expectedCashMxn) },
                          { l: 'Efectivo contado',  v: money(counted) },
                          { l: 'Diferencia',        v: money(diff), color: (diff ?? 0) >= 0 ? '#4ade80' : '#f87171', bold: true },
                        ].map(({ l, v, color, bold }) => (
                          <div key={l} style={rowStyle}><span style={keyStyle}>{l}</span><span style={{ fontSize: bold ? 14 : 13, fontWeight: bold ? 700 : 500, color: color || '#fff' }}>{v}</span></div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Ventas */}
                  <div>
                    <div className={styles.cardTitle} style={{ marginBottom: 10 }}>Ventas incluidas ({corte.salesCount ?? 0})</div>
                    <div className={cx.tablaScroll}>
                      {corte.sales.length === 0 ? (
                        <div style={{ padding: '20px 0', textAlign: 'center', color: 'var(--muted)' }}>Sin ventas en este corte.</div>
                      ) : (
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                          <thead><tr>{['Folio','Cliente','Qué se vendió','Fecha/hora','Método','Subtotal','IVA','Total'].map(h => <th key={h} style={thStyle}>{h}</th>)}</tr></thead>
                          <tbody>
                            {corte.sales.map((sale) => (
                              <tr key={sale.id ?? sale.folio}>
                                {[sale.folio, clienteVenta(sale), describirVenta(sale), formatDateTime(sale.createdAt), paymentMethodLabel(sale.paymentMethod), money(sale.subtotalMxn), money(sale.taxMxn), money(sale.totalMxn)].map((v, i) => <td key={i} style={i === 2 ? { ...tdStyle, minWidth: 180, whiteSpace: 'normal', overflowWrap: 'anywhere' } : tdStyle}>{v}</td>)}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>
                  </div>

                  {/* Gastos */}
                  {corte.expenses.length > 0 && (
                    <div>
                      <div className={styles.cardTitle} style={{ marginBottom: 10 }}>Gastos del turno ({corte.expenses.length})</div>
                      <div className={cx.tablaScroll}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                          <thead><tr>{['Categoría','Descripción','Método','Fecha','Monto'].map(h => <th key={h} style={thStyle}>{h}</th>)}</tr></thead>
                          <tbody>
                            {corte.expenses.map((exp) => (
                              <tr key={exp.id ?? exp.expenseId}>
                                {[exp.category || '—', exp.description || '—', paymentMethodLabel(exp.paymentMethod), formatDate(exp.expenseDate), money(exp.amountMxn)].map((v, i) => <td key={i} style={tdStyle}>{v}</td>)}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  <CashMovementsPanel closure={c} canEdit={false} />
                  <OnlinePaymentsPanel closure={c} />
                </div>
              )
            })()}
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  )
}
