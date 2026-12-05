import { useState } from 'react'
import { createPortal } from 'react-dom'
import toast from 'react-hot-toast'
import styles from '../AdminPanel.module.css'
import PosEntityModal from './PosEntityModal'
import { useCancelCashMovementMutation, useRegisterCashMovementMutation } from '@/hooks/useApiQueries'

function money(value) {
  const number = Number(value ?? 0)
  return `$${number.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function formatTime(value) {
  if (!value) return '—'
  const date = new Date(String(value))
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleString('es-MX', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
}

const TYPE_COPY = {
  withdrawal: {
    title: 'Retiro de efectivo',
    help: 'Sacas dinero del cajón (por ejemplo, para depositar al banco). Baja el efectivo esperado del corte.',
    placeholder: 'Depósito al banco',
    button: 'Registrar retiro',
  },
  entry: {
    title: 'Entrada de efectivo',
    help: 'Metes dinero al cajón que no es venta (por ejemplo, cambio). Sube el efectivo esperado del corte.',
    placeholder: 'Cambio para el turno',
    button: 'Registrar entrada',
  },
}

/**
 * Retiros y entradas de efectivo del turno (guía 104). No son ventas ni gastos: solo cambian el efectivo esperado.
 * Con el turno abierto se pueden registrar y cancelar (con motivo); con el turno cerrado solo se consultan.
 */
export default function CashMovementsPanel({ closure, canEdit = false }) {
  const [form, setForm] = useState(null)
  const [cancelTarget, setCancelTarget] = useState(null)
  const [cancelReason, setCancelReason] = useState('')
  const registerMutation = useRegisterCashMovementMutation()
  const cancelMutation = useCancelCashMovementMutation()

  const movements = Array.isArray(closure?.movements) ? closure.movements : []
  const editable = canEdit && closure?.isOpen && closure?.id

  const openForm = (movementType) => setForm({ movementType, amountMxn: '', reason: '' })

  const submit = async () => {
    if (!form) return
    const amount = Number(form.amountMxn)
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error('Escribe un monto mayor a $0.')
      return
    }
    if (String(form.reason ?? '').trim().length < 3) {
      toast.error('Escribe el motivo del movimiento.')
      return
    }
    try {
      await registerMutation.mutateAsync({ closureId: closure.id, ...form, amountMxn: amount })
      toast.success(form.movementType === 'entry' ? 'Entrada registrada' : 'Retiro registrado')
      setForm(null)
    } catch (error) {
      toast.error(error?.message || 'No se pudo registrar el movimiento. Intenta de nuevo.')
    }
  }

  const confirmCancel = async () => {
    if (!cancelTarget) return
    if (cancelReason.trim().length < 3) {
      toast.error('Escribe por qué cancelas el movimiento.')
      return
    }
    try {
      await cancelMutation.mutateAsync({ closureId: closure.id, movementId: cancelTarget.id, reason: cancelReason })
      toast.success('Movimiento cancelado')
      setCancelTarget(null)
      setCancelReason('')
    } catch (error) {
      toast.error(error?.message || 'No se pudo cancelar el movimiento. Intenta de nuevo.')
    }
  }

  const copy = form ? TYPE_COPY[form.movementType] : null

  return (
    <div style={{ marginTop: 16, borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 16 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 12 }}>
        <div>
          <div className={styles.cardTitle}>Retiros y entradas de efectivo</div>
          <div style={{ color: 'var(--muted)', fontSize: 12 }}>
            Entradas {money(closure?.cashEntriesMxn)} · Retiros {money(closure?.cashWithdrawalsMxn)}
          </div>
        </div>
        {editable && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button type="button" className={`${styles.btn} ${styles.btnGhost}`} style={{ minHeight: 44 }} onClick={() => openForm('withdrawal')}>
              − Retiro
            </button>
            <button type="button" className={`${styles.btn} ${styles.btnGhost}`} style={{ minHeight: 44 }} onClick={() => openForm('entry')}>
              + Entrada
            </button>
          </div>
        )}
      </div>

      {movements.length === 0 ? (
        <div style={{ color: 'var(--muted)', fontSize: 13 }}>Sin retiros ni entradas en este turno.</div>
      ) : (
        <div style={{ display: 'grid', gap: 8 }}>
          {movements.map((movement) => (
            <div
              key={movement.id}
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                padding: '10px 12px',
                borderRadius: 10,
                border: '1px solid rgba(255,255,255,0.08)',
                opacity: movement.isCancelled ? 0.55 : 1,
              }}
            >
              <div style={{ minWidth: 0, flex: '1 1 200px' }}>
                <div style={{ fontWeight: 600 }}>
                  <span style={{ color: movement.movementType === 'entry' ? '#4ade80' : '#f87171' }}>
                    {movement.movementType === 'entry' ? '+' : '−'}{money(movement.amountMxn)}
                  </span>{' '}
                  · {movement.movementLabel}
                  {movement.isCancelled && <span style={{ color: '#fbbf24', fontSize: 12 }}> · Cancelado</span>}
                </div>
                <div style={{ color: 'var(--muted)', fontSize: 12, overflowWrap: 'anywhere' }}>
                  {movement.reason} · {formatTime(movement.createdAt)}{movement.createdByName ? ` · ${movement.createdByName}` : ''}
                </div>
                {movement.isCancelled && movement.cancelReason && (
                  <div style={{ color: 'var(--muted)', fontSize: 12, overflowWrap: 'anywhere' }}>Motivo de cancelación: {movement.cancelReason}</div>
                )}
              </div>
              {editable && !movement.isCancelled && (
                <button
                  type="button"
                  className={`${styles.btn} ${styles.btnGhost}`}
                  style={{ minHeight: 44 }}
                  onClick={() => { setCancelTarget(movement); setCancelReason('') }}
                >
                  Cancelar
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {form && copy && createPortal(
        <div className={`${styles.modalOverlay} ${styles.open}`}>
          <PosEntityModal
            title={copy.title}
            ariaLabel={copy.title}
            onClose={() => setForm(null)}
            footer={(
              <>
                <button type="button" className={`${styles.btn} ${styles.btnGhost}`} onClick={() => setForm(null)}>Cancelar</button>
                <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={submit} disabled={registerMutation.isPending}>
                  {registerMutation.isPending ? 'Guardando...' : copy.button}
                </button>
              </>
            )}
          >
            <div style={{ display: 'grid', gap: 12 }}>
              <div style={{ color: 'var(--muted)', fontSize: 13 }}>{copy.help}</div>
              <div className={styles.formGroup}>
                <label className={styles.formLabel} htmlFor="cash-movement-amount">Monto en efectivo (MXN)</label>
                <input
                  id="cash-movement-amount"
                  className={styles.formInput}
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  value={form.amountMxn}
                  onChange={(event) => setForm((current) => ({ ...current, amountMxn: event.target.value }))}
                  placeholder="500"
                  autoFocus
                />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.formLabel} htmlFor="cash-movement-reason">Motivo</label>
                <input
                  id="cash-movement-reason"
                  className={styles.formInput}
                  value={form.reason}
                  maxLength={500}
                  onChange={(event) => setForm((current) => ({ ...current, reason: event.target.value }))}
                  placeholder={copy.placeholder}
                />
              </div>
            </div>
          </PosEntityModal>
        </div>,
        document.body,
      )}

      {cancelTarget && createPortal(
        <div className={`${styles.modalOverlay} ${styles.open}`}>
          <PosEntityModal
            title="Cancelar movimiento"
            ariaLabel="Cancelar movimiento"
            onClose={() => setCancelTarget(null)}
            footer={(
              <>
                <button type="button" className={`${styles.btn} ${styles.btnGhost}`} onClick={() => setCancelTarget(null)}>Cerrar</button>
                <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={confirmCancel} disabled={cancelMutation.isPending}>
                  {cancelMutation.isPending ? 'Cancelando...' : 'Confirmar cancelación'}
                </button>
              </>
            )}
          >
            <div style={{ display: 'grid', gap: 12 }}>
              <div style={{ color: 'var(--muted)', fontSize: 13 }}>
                {cancelTarget.movementLabel} de {money(cancelTarget.amountMxn)}: «{cancelTarget.reason}». Se conserva en el historial como cancelado.
              </div>
              <div className={styles.formGroup}>
                <label className={styles.formLabel} htmlFor="cash-movement-cancel-reason">Motivo de cancelación</label>
                <input
                  id="cash-movement-cancel-reason"
                  className={styles.formInput}
                  value={cancelReason}
                  maxLength={500}
                  onChange={(event) => setCancelReason(event.target.value)}
                  placeholder="Se registró por error"
                />
              </div>
            </div>
          </PosEntityModal>
        </div>,
        document.body,
      )}
    </div>
  )
}
