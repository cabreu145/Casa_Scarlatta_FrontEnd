import { ENDPOINTS } from '@/constants/api'
import { httpDelete, httpGet, httpPost, httpPut } from '@/lib/http'

function toNumber(value, fallback = 0) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

export function mapTeamPayment(item) {
  if (!item) return null
  return {
    id: item.id,
    kind: item.kind,
    userId: item.user_id ?? null,
    coachId: item.coach_id ?? null,
    personName: item.person_name ?? '',
    periodFrom: item.period_from ?? null,
    periodTo: item.period_to ?? null,
    periodLabel: item.period_label ?? '',
    classesCount: toNumber(item.classes_count),
    attendanceCount: toNumber(item.attendance_count),
    classesPayMxn: toNumber(item.classes_pay_mxn),
    salaryMxn: toNumber(item.salary_mxn),
    adjustmentMxn: toNumber(item.adjustment_mxn),
    adjustmentReason: item.adjustment_reason ?? '',
    totalMxn: toNumber(item.total_mxn),
    paymentMethod: item.payment_method ?? 'cash',
    paymentMethodLabel: item.payment_method_label ?? '',
    paidOn: item.paid_on ?? null,
    expenseId: item.expense_id ?? null,
    status: item.status ?? 'paid',
    isCancelled: item.status === 'cancelled',
    createdByName: item.created_by_name ?? '',
    createdAt: item.created_at ?? null,
    cancelledAt: item.cancelled_at ?? null,
    cancelReason: item.cancel_reason ?? '',
  }
}

function mapCoachRow(row = {}) {
  return {
    coachId: row.coach_id,
    userId: row.user_id ?? null,
    name: row.name ?? 'Coach',
    avatarUrl: row.avatar_url ?? null,
    classesCount: toNumber(row.classes_count),
    attendanceCount: toNumber(row.attendance_count),
    courtesyCount: toNumber(row.courtesy_count),
    missingRateClasses: toNumber(row.missing_rate_classes),
    classesPayMxn: toNumber(row.classes_pay_mxn),
    details: (Array.isArray(row.details) ? row.details : []).map((detail) => ({
      occurrenceId: detail.occurrence_id,
      className: detail.class_name ?? 'Clase',
      discipline: detail.discipline ?? '',
      date: detail.date ?? null,
      startTime: detail.start_time ?? '',
      attendanceCount: toNumber(detail.attendance_count),
      courtesyCount: toNumber(detail.courtesy_count),
      rateMxn: toNumber(detail.rate_mxn),
      payMxn: toNumber(detail.pay_mxn),
      payStatus: detail.pay_status ?? '',
    })),
    payment: mapTeamPayment(row.payment),
  }
}

function mapReceptionRow(row = {}) {
  return {
    userId: row.user_id,
    name: row.name ?? 'Recepción',
    email: row.email ?? '',
    lastSalaryMxn: row.last_salary_mxn === null || row.last_salary_mxn === undefined ? null : toNumber(row.last_salary_mxn),
    payment: mapTeamPayment(row.payment),
  }
}

export async function getTeamPeriod({ from, to } = {}) {
  const payload = await httpGet(ENDPOINTS.pagoEquipoQuincena({ from, to }))
  const summary = payload?.summary ?? {}
  return {
    periodFrom: payload?.period_from ?? from,
    periodTo: payload?.period_to ?? to,
    periodLabel: payload?.period_label ?? '',
    payable: Boolean(payload?.payable),
    payableFrom: payload?.payable_from ?? null,
    coaches: (payload?.coaches ?? []).map(mapCoachRow),
    reception: (payload?.reception ?? []).map(mapReceptionRow),
    summary: {
      coachesCount: toNumber(summary.coaches_count),
      coachesPaid: toNumber(summary.coaches_paid),
      coachesPendingMxn: toNumber(summary.coaches_pending_mxn),
      receptionCount: toNumber(summary.reception_count),
      receptionPaid: toNumber(summary.reception_paid),
      paidTotalMxn: toNumber(summary.paid_total_mxn),
    },
  }
}

export async function createTeamPayment(form = {}) {
  const body = {
    kind: form.kind,
    periodFrom: form.periodFrom,
    periodTo: form.periodTo,
    paymentMethod: form.paymentMethod,
  }
  if (form.kind === 'coach') {
    body.coachId = form.coachId
    if (form.expectedClassesPayMxn !== undefined) body.expectedClassesPayMxn = Number(form.expectedClassesPayMxn)
  } else {
    body.userId = form.userId
    body.salaryMxn = Number(form.salaryMxn)
  }
  const adjustment = Number(form.adjustmentMxn || 0)
  if (adjustment) {
    body.adjustmentMxn = adjustment
    body.adjustmentReason = String(form.adjustmentReason ?? '').trim()
  }
  if (form.paidOn) body.paidOn = form.paidOn
  return mapTeamPayment(await httpPost(ENDPOINTS.pagoEquipoPagos, body))
}

export async function cancelTeamPayment(id, reason) {
  const trimmed = String(reason ?? '').trim()
  if (trimmed.length < 3) throw new Error('Escribe por qué cancelas el pago.')
  return mapTeamPayment(await httpPost(ENDPOINTS.pagoEquipoPagoCancelar(id), { reason: trimmed }))
}

export async function listTeamPayments(query = {}) {
  const payload = await httpGet(ENDPOINTS.pagoEquipoPagosPaginated(query))
  return {
    page: toNumber(payload?.page, 1),
    pageSize: toNumber(payload?.page_size, 20),
    total: toNumber(payload?.total),
    items: (payload?.items ?? []).map(mapTeamPayment),
  }
}

// ── Recordatorios ───────────────────────────────────────────────────────────────────────────────

function mapTemplate(item = {}) {
  return {
    id: item.id,
    name: item.name ?? '',
    groupKey: item.group_key ?? 'reservas',
    body: item.body ?? '',
    isActive: item.is_active !== false,
  }
}

export async function listReminderTemplates() {
  const payload = await httpGet(ENDPOINTS.recordatoriosPlantillas({}))
  return (Array.isArray(payload) ? payload : []).map(mapTemplate)
}

export async function createReminderTemplate({ name, groupKey, body }) {
  return mapTemplate(await httpPost(ENDPOINTS.recordatoriosPlantillasCreate, { name, groupKey, body }))
}

export async function updateReminderTemplate(id, { name, groupKey, body }) {
  return mapTemplate(await httpPut(ENDPOINTS.recordatorioPlantillaById(id), { name, groupKey, body }))
}

export async function deactivateReminderTemplate(id) {
  return mapTemplate(await httpDelete(ENDPOINTS.recordatorioPlantillaById(id)))
}

export async function listReminderReservations({ date } = {}) {
  const payload = await httpGet(ENDPOINTS.recordatoriosReservas({ date }))
  return {
    date: payload?.date ?? date,
    items: (payload?.items ?? []).map((item) => ({
      id: `r-${item.reservation_id}`,
      reservationId: item.reservation_id,
      userId: item.user_id,
      name: item.name ?? 'Cliente',
      phone: item.phone ?? '',
      className: item.class_name ?? 'Clase',
      date: item.date ?? null,
      time: item.time ?? '',
      coach: item.coach ?? '',
      spot: item.spot ?? '',
    })),
  }
}

export async function listReminderClients({ search, limit = 50 } = {}) {
  const payload = await httpGet(ENDPOINTS.recordatoriosClientes({ search, limit }))
  return (payload?.items ?? []).map((item) => ({
    id: `c-${item.user_id}`,
    userId: item.user_id,
    name: item.name ?? 'Cliente',
    phone: item.phone ?? '',
    email: item.email ?? '',
    creditsBalance: item.credits_balance ?? null,
    expiresAt: item.expires_at ?? null,
  }))
}
