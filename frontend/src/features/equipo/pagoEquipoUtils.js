// Funciones puras de «Pago al equipo» (quincenas del 1 al 15 y del 16 a fin de mes).

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

function pad(value) {
  return String(value).padStart(2, '0')
}

export function toIsoDate(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function parseIsoDate(value) {
  const [year, month, day] = String(value ?? '').split('-').map(Number)
  if (!year || !month || !day) return null
  return new Date(year, month - 1, day)
}

function lastDayOfMonth(year, monthIndex) {
  return new Date(year, monthIndex + 1, 0).getDate()
}

/** Quincena que contiene la fecha: { from, to } en ISO (YYYY-MM-DD). */
export function quincenaDe(value) {
  const date = value instanceof Date ? value : parseIsoDate(value)
  if (!date) return null
  const year = date.getFullYear()
  const month = date.getMonth()
  if (date.getDate() <= 15) {
    return { from: toIsoDate(new Date(year, month, 1)), to: toIsoDate(new Date(year, month, 15)) }
  }
  return { from: toIsoDate(new Date(year, month, 16)), to: toIsoDate(new Date(year, month, lastDayOfMonth(year, month))) }
}

export function quincenaAnterior(periodo) {
  const from = parseIsoDate(periodo?.from)
  if (!from) return null
  from.setDate(from.getDate() - 1)
  return quincenaDe(from)
}

export function quincenaSiguiente(periodo) {
  const to = parseIsoDate(periodo?.to)
  if (!to) return null
  to.setDate(to.getDate() + 1)
  return quincenaDe(to)
}

/** "1 al 15 de noviembre de 2026" */
export function etiquetaQuincena(periodo) {
  const from = parseIsoDate(periodo?.from)
  const to = parseIsoDate(periodo?.to)
  if (!from || !to) return ''
  return `${from.getDate()} al ${to.getDate()} de ${MESES[to.getMonth()]} de ${to.getFullYear()}`
}

/** Se puede pagar desde el último día de la quincena. */
export function quincenaPagable(periodo, hoyIso) {
  if (!periodo?.to || !hoyIso) return false
  return String(hoyIso) >= String(periodo.to)
}

/**
 * Convierte lo que escribe el admin ("4,000", "$3 500.50", "-200") a número con 2 decimales.
 * Devuelve null si no es un monto válido.
 */
export function montoEscrito(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? Math.round(value * 100) / 100 : null
  const raw = String(value ?? '').trim()
  if (!raw) return null
  const negative = /^-/.test(raw) || /^\(.*\)$/.test(raw)
  const cleaned = raw.replace(/[$\s,()]/g, '').replace(/^-/, '')
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null
  const amount = Math.round(Number(cleaned) * 100) / 100
  return negative ? -amount : amount
}

/**
 * Resumen del pago a una persona: clases (coach) o sueldo (recepción) + ajuste.
 * Devuelve { total, error } — error es un mensaje para el admin o null.
 */
export function resumenPago({ kind, classesPayMxn = 0, salary, adjustment, adjustmentReason } = {}) {
  const base = kind === 'reception' ? montoEscrito(salary) : Number(classesPayMxn || 0)
  if (kind === 'reception' && (base === null || base <= 0)) {
    return { base: 0, adjustment: 0, total: 0, error: 'Escribe el sueldo de la quincena.' }
  }
  const ajusteTexto = String(adjustment ?? '').trim()
  const ajuste = ajusteTexto ? montoEscrito(ajusteTexto) : 0
  if (ajuste === null) {
    return { base, adjustment: 0, total: base, error: 'El ajuste no es un monto válido (usa - para descontar).' }
  }
  if (ajuste !== 0 && String(adjustmentReason ?? '').trim().length < 3) {
    return { base, adjustment: ajuste, total: base + ajuste, error: 'Escribe el motivo del ajuste.' }
  }
  const total = Math.round((base + ajuste) * 100) / 100
  if (total <= 0) return { base, adjustment: ajuste, total, error: 'El total a pagar debe ser mayor a $0.' }
  return { base, adjustment: ajuste, total, error: null }
}

export function dinero(value) {
  const number = Number(value ?? 0)
  return `$${(Number.isFinite(number) ? number : 0).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}
