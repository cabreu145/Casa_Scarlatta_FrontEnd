const ALLOWED_PAYMENT_METHODS = new Set(['cash', 'card', 'transfer', 'other'])

function normalizeString(value) {
  return String(value ?? '').trim()
}

function normalizePaymentMethod(value) {
  const raw = normalizeString(value).toLowerCase()
  if (ALLOWED_PAYMENT_METHODS.has(raw)) return raw
  return 'cash'
}

function normalizeAmount(value) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : NaN
}

export function buildExpenseApiPayload(form = {}) {
  const expenseDate = normalizeString(form.expenseDate ?? form.expense_date ?? form.date ?? form.fecha)
  const category = normalizeString(form.category ?? form.categoria)
  const description = normalizeString(form.description ?? form.descripcion ?? form.concepto)
  const amountMxn = normalizeAmount(form.amountMxn ?? form.amount_mxn ?? form.amount ?? form.monto)
  const paymentMethod = normalizePaymentMethod(form.paymentMethod ?? form.payment_method ?? form.metodoPago ?? form.metodo_pago)
  const notes = normalizeString(form.notes ?? form.notas)
  const fromCashDrawer = form.fromCashDrawer ?? form.from_cash_drawer

  return {
    expense_date: expenseDate || null,
    category: category || null,
    description: description || null,
    amount_mxn: amountMxn,
    payment_method: paymentMethod,
    ...(notes ? { notes } : {}),
    ...(typeof fromCashDrawer === 'boolean' ? { fromCashDrawer } : {}),
  }
}

// Categorías que nunca salen del cajón: siempre son gastos administrativos (igual que en el servidor).
export const OUTSIDE_CASH_CATEGORIES = new Set(['nomina', 'sueldos', 'pago_coaches', 'pago_recepcion'])

export function normalizeCategoryKey(value) {
  return normalizeString(value)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\s-]+/g, '_')
}

export function isOutsideCashCategory(value) {
  return OUTSIDE_CASH_CATEGORIES.has(normalizeCategoryKey(value))
}

export const EXPENSE_CATEGORY_LABELS = {
  renta: 'Renta',
  nomina: 'Nómina',
  sueldos: 'Sueldos',
  insumos: 'Insumos',
  mantenimiento: 'Mantenimiento',
  limpieza: 'Limpieza',
  marketing: 'Marketing',
  servicios: 'Servicios',
  otros: 'Otros',
  pago_coaches: 'Pago a coaches',
  pago_recepcion: 'Pago a recepción',
}

export function expenseCategoryLabel(value) {
  const key = normalizeCategoryKey(value)
  if (EXPENSE_CATEGORY_LABELS[key]) return EXPENSE_CATEGORY_LABELS[key]
  const raw = normalizeString(value)
  return raw ? raw.charAt(0).toUpperCase() + raw.slice(1) : '—'
}

export function validateExpenseApiPayload(payload = {}) {
  if (!String(payload.expense_date ?? '').trim()) return 'La fecha es obligatoria.'
  if (!String(payload.category ?? '').trim()) return 'La categoría es obligatoria.'
  if (!String(payload.description ?? '').trim()) return 'La descripción es obligatoria.'
  const amount = Number(payload.amount_mxn)
  if (!Number.isFinite(amount) || amount <= 0) return 'El monto debe ser mayor a cero.'
  if (!ALLOWED_PAYMENT_METHODS.has(String(payload.payment_method ?? '').trim().toLowerCase())) {
    return 'Método de pago inválido.'
  }
  return null
}

export const EXPENSE_CATEGORY_OPTIONS = [
  'renta',
  'nomina',
  'insumos',
  'mantenimiento',
  'limpieza',
  'marketing',
  'servicios',
  'otros',
]

// Solo se generan desde «Pago al equipo»; se muestran en filtros pero no en el formulario.
export const TEAM_PAYMENT_CATEGORIES = ['pago_coaches', 'pago_recepcion']

export const EXPENSE_PAYMENT_METHODS = [
  { value: 'cash', label: 'Efectivo' },
  { value: 'card', label: 'Tarjeta' },
  { value: 'transfer', label: 'Transferencia' },
  { value: 'other', label: 'Otro' },
]

