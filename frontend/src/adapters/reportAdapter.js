function toNumber(value, fallback = 0) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

function normalizeString(value, fallback = '') {
  const raw = String(value ?? '').trim()
  return raw || fallback
}

function normalizeArray(value) {
  if (Array.isArray(value)) return value
  if (Array.isArray(value?.items)) return value.items
  if (Array.isArray(value?.coaches)) return value.coaches
  if (Array.isArray(value?.packages)) return value.packages
  if (Array.isArray(value?.top_classes)) return value.top_classes
  if (Array.isArray(value?.topClasses)) return value.topClasses
  if (Array.isArray(value?.disciplines)) return value.disciplines
  return []
}

function normalizePaymentMethods(payload = {}) {
  const methods = payload.payment_methods ?? payload.paymentMethods ?? {}
  return {
    cashMxn: toNumber(methods.cash_mxn ?? methods.cashMxn ?? payload.cash_mxn ?? payload.cashMxn, 0),
    cardMxn: toNumber(methods.card_mxn ?? methods.cardMxn ?? payload.card_mxn ?? payload.cardMxn, 0),
    transferMxn: toNumber(methods.transfer_mxn ?? methods.transferMxn ?? payload.transfer_mxn ?? payload.transferMxn, 0),
    mercadoPagoMxn: toNumber(methods.mercado_pago_mxn ?? methods.mercadoPagoMxn ?? payload.mercado_pago_mxn ?? payload.mercadoPagoMxn, 0),
    otherMxn: toNumber(methods.other_mxn ?? methods.otherMxn ?? payload.other_mxn ?? payload.otherMxn, 0),
  }
}

function mapFinanceSummary(payload = {}) {
  return {
    salesTotalMxn: toNumber(
      payload.sales_total_mxn ??
      payload.salesTotalMxn ??
      payload.sales?.total_mxn ??
      payload.sales?.totalMxn,
      0
    ),
    posSalesTotalMxn: toNumber(
      payload.pos_sales_total_mxn ??
      payload.posSalesTotalMxn ??
      payload.sales?.pos_sales_total_mxn ??
      payload.sales?.posSalesTotalMxn,
      0
    ),
    mercadoPagoTotalMxn: toNumber(
      payload.mercado_pago_total_mxn ??
      payload.mercadoPagoTotalMxn ??
      payload.sales?.mercado_pago_total_mxn ??
      payload.sales?.mercadoPagoTotalMxn,
      0
    ),
    expensesTotalMxn: toNumber(
      payload.expenses_total_mxn ??
      payload.expensesTotalMxn ??
      payload.expenses?.total_mxn ??
      payload.expenses?.totalMxn,
      0
    ),
    netTotalMxn: toNumber(
      payload.net_total_mxn ??
      payload.netTotalMxn ??
      payload.net?.total_mxn ??
      payload.net?.totalMxn,
      0
    ),
    averageTicketMxn: toNumber(
      payload.average_ticket_mxn ??
      payload.averageTicketMxn ??
      payload.ticket_average_mxn ??
      payload.ticketAverageMxn ??
      payload.average_ticket ??
      payload.ticket_average,
      0
    ),
    salesCount: toNumber(payload.sales_count ?? payload.salesCount ?? payload.sales?.count, 0),
    cashClosingsCount: toNumber(
      payload.cash_closings_count ??
      payload.cashClosingsCount ??
      payload.cash_closing_count ??
      payload.cashClosingCount,
      0
    ),
    paymentMethods: normalizePaymentMethods(payload),
    raw: payload,
  }
}

function mapFinanceTransaction(t = {}) {
  return {
    fecha: t.fecha ?? null,
    folio: t.folio ?? t.code ?? t.external_id ?? t.externalId ?? t.payment_id ?? t.paymentId ?? t.mp_id ?? null,
    concepto: t.concepto ?? '',
    producto: t.producto ?? null,
    metodo: t.metodo ?? '—',
    montoMxn: toNumber(t.monto_mxn ?? t.montoMxn, 0),
    tipo: t.tipo ?? 'pos',
    raw: t,
  }
}

function mapFinanceItemSummary(item = {}) {
  return {
    name: normalizeString(item.name, 'Sin nombre'),
    itemType: normalizeString(item.item_type ?? item.itemType, 'product'),
    quantity: toNumber(item.quantity, 0),
    revenueMxn: toNumber(item.revenue_mxn ?? item.revenueMxn, 0),
  }
}

export function mapBackendFinanceReportToFrontend(payload = {}) {
  const rawTransactions = Array.isArray(payload.transactions) ? payload.transactions : []
  const rawItemSummary = Array.isArray(payload.item_summary ?? payload.itemSummary) ? (payload.item_summary ?? payload.itemSummary) : []
  return {
    from: payload.from ?? payload.fecha_inicio ?? payload.fechaInicio ?? null,
    to: payload.to ?? payload.fecha_fin ?? payload.fechaFin ?? null,
    summary: mapFinanceSummary(payload),
    itemSummary: rawItemSummary.map(mapFinanceItemSummary),
    transactions: rawTransactions.map(mapFinanceTransaction),
    raw: payload,
  }
}

export function mapBackendUsersReportToFrontend(payload = {}) {
  return {
    from: payload.from ?? null,
    to: payload.to ?? null,
    activeClients: toNumber(payload.active_clients ?? payload.activeClients, 0),
    inactiveClients: toNumber(payload.inactive_clients ?? payload.inactiveClients, 0),
    newClients: toNumber(payload.new_clients ?? payload.newClients, 0),
    clientsWithActiveMembership: toNumber(
      payload.clients_with_active_membership ?? payload.clientsWithActiveMembership,
      0
    ),
    clientsWithoutMembership: toNumber(
      payload.clients_without_membership ?? payload.clientsWithoutMembership,
      0
    ),
    clientsWithCredits: toNumber(payload.clients_with_credits ?? payload.clientsWithCredits, 0),
    clientsWithoutCredits: toNumber(
      payload.clients_without_credits ?? payload.clientsWithoutCredits,
      0
    ),
    raw: payload,
  }
}

function mapPackageTop(item = {}) {
  if (!item || typeof item !== 'object') return null
  return {
    id: item.id ?? item.package_id ?? item.packageId ?? null,
    name: normalizeString(item.name ?? item.package_name ?? item.packageName, ''),
    displayName: normalizeString(item.display_name ?? item.displayName, ''),
    soldCount: toNumber(item.sold_count ?? item.soldCount ?? item.quantity_sold ?? item.quantitySold, 0),
    revenueMxn: toNumber(item.revenue_mxn ?? item.revenueMxn, 0),
    shareable: Boolean(item.is_shareable ?? item.isShareable ?? false),
    beneficiariesAssigned: toNumber(item.beneficiaries_assigned ?? item.beneficiariesAssigned, 0),
    raw: item,
  }
}

export function mapBackendPackagesReportToFrontend(payload = {}) {
  const topPackage = payload.top_package ?? payload.topPackage ?? null
  return {
    from: payload.from ?? null,
    to: payload.to ?? null,
    packagesSold: toNumber(payload.packages_sold ?? payload.packagesSold, 0),
    packagesRevenueMxn: toNumber(payload.packages_revenue_mxn ?? payload.packagesRevenueMxn, 0),
    shareablePackagesSold: toNumber(
      payload.shareable_packages_sold ?? payload.shareablePackagesSold,
      0
    ),
    beneficiariesAssigned: toNumber(payload.beneficiaries_assigned ?? payload.beneficiariesAssigned, 0),
    topPackage: topPackage ? mapPackageTop(topPackage) : null,
    raw: payload,
  }
}

function mapPosCategory(item = {}) {
  return {
    category: normalizeString(item.category ?? item.name ?? item.product_category, 'Sin categoría'),
    totalMxn: toNumber(item.total_mxn ?? item.totalMxn, 0),
    itemsSold: toNumber(item.items_sold ?? item.itemsSold, 0),
    raw: item,
  }
}

export function mapBackendPosReportToFrontend(payload = {}) {
  const productCategories = normalizeArray(payload.product_categories ?? payload.productCategories)
    .map(mapPosCategory)
  return {
    from: payload.from ?? null,
    to: payload.to ?? null,
    salesCount: toNumber(payload.sales_count ?? payload.salesCount, 0),
    averageTicketMxn: toNumber(payload.average_ticket_mxn ?? payload.averageTicketMxn, 0),
    productsSold: toNumber(payload.products_sold ?? payload.productsSold, 0),
    productRevenueMxn: toNumber(payload.product_revenue_mxn ?? payload.productRevenueMxn, 0),
    packageRevenueMxn: toNumber(payload.package_revenue_mxn ?? payload.packageRevenueMxn, 0),
    paymentMethods: normalizePaymentMethods(payload),
    productCategories,
    raw: payload,
  }
}

function mapInventoryProductRow(item = {}) {
  return {
    productId: item.product_id ?? item.productId ?? null,
    sku: normalizeString(item.sku, '—'),
    name: normalizeString(item.name, 'Producto'),
    stockInicial: toNumber(item.stock_inicial ?? item.stockInicial, 0),
    entradas: toNumber(item.entradas, 0),
    ajustes: toNumber(item.ajustes, 0),
    vendidos: toNumber(item.vendidos, 0),
    stockActual: toNumber(item.stock_actual ?? item.stockActual, 0),
    stockMinimo: toNumber(item.stock_minimo ?? item.stockMinimo, 0),
    estatus: normalizeString(item.estatus, 'OK'),
  }
}

function mapInventoryNoMovementItem(item = {}) {
  return {
    productId: item.product_id ?? item.productId ?? null,
    sku: normalizeString(item.sku, '—'),
    name: normalizeString(item.name, 'Producto'),
  }
}

function mapInventoryMovement(item = {}) {
  return {
    fecha: item.fecha ?? null,
    tipo: normalizeString(item.tipo, ''),
    etiqueta: normalizeString(item.etiqueta, item.tipo ?? ''),
    cantidad: toNumber(item.cantidad, 0),
    saldo: toNumber(item.saldo, 0),
    motivo: item.motivo ?? null,
    ventaFolio: item.venta_folio ?? item.ventaFolio ?? null,
  }
}

export function mapBackendInventoryMovementHistoryToFrontend(payload = {}) {
  return {
    productId: payload.product_id ?? payload.productId ?? null,
    sku: normalizeString(payload.sku, '—'),
    name: normalizeString(payload.name, 'Producto'),
    from: payload.from ?? null,
    to: payload.to ?? null,
    stockInicial: toNumber(payload.stock_inicial ?? payload.stockInicial, 0),
    stockFinal: toNumber(payload.stock_final ?? payload.stockFinal, 0),
    movements: (payload.movements ?? []).map(mapInventoryMovement),
    raw: payload,
  }
}

export function mapBackendInventoryReportToFrontend(payload = {}) {
  const summary = payload.summary ?? {}
  return {
    from: payload.from ?? null,
    to: payload.to ?? null,
    summary: {
      activeProducts: toNumber(summary.active_products ?? summary.activeProducts, 0),
      productsWithEntries: toNumber(summary.products_with_entries ?? summary.productsWithEntries, 0),
      unitsSold: toNumber(summary.units_sold ?? summary.unitsSold, 0),
      currentStockTotal: toNumber(summary.current_stock_total ?? summary.currentStockTotal, 0),
    },
    detail: (payload.detail ?? []).map(mapInventoryProductRow),
    topSold: (payload.top_sold ?? payload.topSold ?? []).map(mapInventoryProductRow),
    noMovement: (payload.no_movement ?? payload.noMovement ?? []).map(mapInventoryNoMovementItem),
    outOfStock: (payload.out_of_stock ?? payload.outOfStock ?? []).map(mapInventoryProductRow),
    reliabilityWarning: payload.reliability_warning ?? payload.reliabilityWarning ?? null,
    raw: payload,
  }
}

function mapClientRetentionDetail(item = {}) {
  return {
    userId: item.user_id ?? item.userId ?? null,
    name: normalizeString(item.name, 'Cliente'),
    email: normalizeString(item.email, ''),
    purchasesCount: toNumber(item.purchases_count ?? item.purchasesCount, 0),
    firstPurchaseAt: item.first_purchase_at ?? item.firstPurchaseAt ?? null,
    lastPurchaseAt: item.last_purchase_at ?? item.lastPurchaseAt ?? null,
    daysSinceLastPurchase: toNumber(item.days_since_last_purchase ?? item.daysSinceLastPurchase, 0),
    lastPackageName: item.last_package_name ?? item.lastPackageName ?? null,
    lastPackageExpiresAt: item.last_package_expires_at ?? item.lastPackageExpiresAt ?? null,
    status: normalizeString(item.status, 'nuevo'),
  }
}

export function mapBackendClientRetentionReportToFrontend(payload = {}) {
  const summary = payload.summary ?? {}
  // Lista = recurrentes activos: más de 2 compras y sin estar en riesgo (el backend ya filtra; se repite por si
  // responde una versión vieja). Los «en riesgo» solo cuentan en el resumen.
  const minPurchases = toNumber(summary.min_purchases ?? summary.minPurchases, 3)
  const detail = (payload.detail ?? []).map(mapClientRetentionDetail).filter((row) => row.purchasesCount >= minPurchases && row.status !== 'en_riesgo')
  return {
    riskThresholdDays: toNumber(payload.risk_threshold_days ?? payload.riskThresholdDays, 45),
    summary: {
      clientsWithPackagePurchase: toNumber(summary.clients_with_package_purchase ?? summary.clientsWithPackagePurchase, 0),
      recurringClients: toNumber(summary.recurring_clients ?? summary.recurringClients, 0),
      recurrenceRatePct: toNumber(summary.recurrence_rate_pct ?? summary.recurrenceRatePct, 0),
      atRiskClients: toNumber(summary.at_risk_clients ?? summary.atRiskClients, 0),
      frequentClients: toNumber(summary.frequent_clients ?? summary.frequentClients, detail.length),
      occasionalClients: toNumber(summary.occasional_clients ?? summary.occasionalClients, 0),
      minPurchases,
    },
    detail,
    raw: payload,
  }
}

function mapClientPackagePurchase(item = {}) {
  return {
    fecha: item.fecha ?? null,
    paquete: normalizeString(item.paquete, 'Paquete'),
    monto: toNumber(item.monto, 0),
    origen: normalizeString(item.origen, 'pos'),
    folio: item.folio ?? null,
  }
}

export function mapBackendClientPackagePurchaseHistoryToFrontend(payload = {}) {
  return {
    userId: payload.user_id ?? payload.userId ?? null,
    name: normalizeString(payload.name, 'Cliente'),
    email: normalizeString(payload.email, ''),
    purchases: (payload.purchases ?? []).map(mapClientPackagePurchase),
    courtesies: (payload.courtesies ?? []).map((item = {}) => ({
      fecha: item.fecha ?? null,
      paquete: normalizeString(item.paquete, 'Cortesía'),
      clasesUsadas: toNumber(item.clases_usadas ?? item.clasesUsadas, 0),
    })),
    raw: payload,
  }
}

function mapCoachItem(item = {}) {
  const id = item.coach_id ?? item.coachId ?? item.id ?? null
  return {
    coachId: id,
    name: normalizeString(item.name ?? item.coach_name ?? item.coachName, 'Coach'),
    classesCount: toNumber(item.classes_count ?? item.classesCount, 0),
    reservationsCount: toNumber(item.reservations_count ?? item.reservationsCount, 0),
    attendanceCount: toNumber(item.attendance_count ?? item.attendanceCount, 0),
    noShowCount: toNumber(item.no_show_count ?? item.noShowCount, 0),
    averageOccupancyPct: toNumber(item.average_occupancy_pct ?? item.averageOccupancyPct, 0),
    primaryDiscipline: normalizeString(item.primary_discipline ?? item.primaryDiscipline, ''),
    disciplines: Array.isArray(item.disciplines) ? item.disciplines : [],
    raw: item,
  }
}

export function mapBackendCoachesReportToFrontend(payload = {}) {
  return {
    from: payload.from ?? null,
    to: payload.to ?? null,
    items: normalizeArray(payload).map(mapCoachItem),
    raw: payload,
  }
}

function mapCoachPaymentsDetailItem(item = {}) {
  const id = item.id ?? item.occurrence_id ?? item.occurrenceId ?? item.class_id ?? item.classId ?? null
  const rateMxn = toNumber(item.rate_mxn ?? item.rateMxn ?? item.pay_rate_mxn ?? item.payRateMxn, 0)
  const payMxn = toNumber(item.pay_mxn ?? item.payMxn ?? item.payment_mxn ?? item.paymentMxn, rateMxn)
  const status = normalizeString(
    item.status ?? (rateMxn > 0 ? 'calculated' : 'missing_rate'),
    rateMxn > 0 ? 'calculated' : 'missing_rate'
  )

  return {
    id,
    date: item.date ?? item.class_date ?? item.classDate ?? null,
    time: normalizeString(item.time ?? item.hour ?? item.start_time ?? item.startTime, ''),
    className: normalizeString(item.class_name ?? item.className ?? item.name, 'Clase'),
    discipline: normalizeString(item.discipline ?? item.primary_discipline ?? item.primaryDiscipline, 'Sin disciplina'),
    attendees: toNumber(item.attendees ?? item.assistants ?? item.attendance_count ?? item.attendanceCount, 0),
    courtesyCount: toNumber(item.courtesy_count ?? item.courtesyCount, 0),
    reservationsCount: toNumber(item.reservations_count ?? item.reservationsCount ?? item.total_reservations ?? item.totalReservations, 0),
    rateMxn,
    payMxn,
    status,
    raw: item,
  }
}

function mapCoachPaymentsCoach(item = {}) {
  const details = normalizeArray(item.details ?? item.items ?? item.occurrences ?? item.lines ?? item.classes)
    .map(mapCoachPaymentsDetailItem)
  const totalPayMxn = toNumber(
    item.total_pay_mxn ?? item.totalPayMxn ?? item.total_payment_mxn ?? item.totalPaymentMxn,
    details.reduce((acc, row) => acc + Number(row.payMxn ?? 0), 0)
  )
  const missingRateClasses = toNumber(
    item.missing_rate_classes ?? item.missingRateClasses,
    details.filter((row) => row.status === 'missing_rate').length
  )

  return {
    coachId: item.coach_id ?? item.coachId ?? item.id ?? null,
    name: normalizeString(item.name ?? item.coach_name ?? item.coachName, 'Coach'),
    classesCount: toNumber(item.classes_count ?? item.classesCount ?? details.length, details.length),
    attendanceCount: toNumber(item.attendance_count ?? item.attendanceCount, 0),
    courtesyCount: toNumber(item.courtesy_count ?? item.courtesyCount, 0),
    noShowCount: toNumber(item.no_show_count ?? item.noShowCount, 0),
    totalPayMxn,
    missingRateClasses,
    details,
    raw: item,
  }
}

export function mapBackendCoachPaymentsReportToFrontend(payload = {}) {
  const items = normalizeArray(payload)
    .map(mapCoachPaymentsCoach)
  const summary = payload.summary ?? payload.totals ?? {}

  return {
    from: payload.from ?? null,
    to: payload.to ?? null,
    coachesCount: toNumber(summary.coaches_count ?? summary.coachesCount, items.length),
    classesCount: toNumber(summary.classes_count ?? summary.classesCount, items.reduce((acc, coach) => acc + coach.classesCount, 0)),
    attendanceCount: toNumber(summary.attendance_count ?? summary.attendanceCount, items.reduce((acc, coach) => acc + coach.attendanceCount, 0)),
    courtesyCount: toNumber(summary.courtesy_count ?? summary.courtesyCount, items.reduce((acc, coach) => acc + coach.courtesyCount, 0)),
    totalPayMxn: toNumber(summary.total_pay_mxn ?? summary.totalPayMxn, items.reduce((acc, coach) => acc + coach.totalPayMxn, 0)),
    missingRateClasses: toNumber(summary.missing_rate_classes ?? summary.missingRateClasses, items.reduce((acc, coach) => acc + coach.missingRateClasses, 0)),
    items,
    raw: payload,
  }
}

function mapTopClassItem(item = {}) {
  const id = item.class_id ?? item.classId ?? item.id ?? null
  return {
    classId: id,
    name: normalizeString(item.name ?? item.class_name ?? item.className, 'Clase'),
    discipline: normalizeString(item.discipline ?? item.primary_discipline ?? item.primaryDiscipline, ''),
    reservationsCount: toNumber(item.reservations_count ?? item.reservationsCount, 0),
    capacityTotal: toNumber(item.capacity_total ?? item.capacityTotal ?? item.capacity_max ?? item.capacityMax, 0),
    occupancyPct: toNumber(item.occupancy_pct ?? item.occupancyPct, 0),
    occurrencesCount: toNumber(item.occurrences_count ?? item.occurrencesCount, 0),
    raw: item,
  }
}

export function mapBackendTopClassesReportToFrontend(payload = {}) {
  return {
    from: payload.from ?? null,
    to: payload.to ?? null,
    items: normalizeArray(payload).map(mapTopClassItem),
    raw: payload,
  }
}

function mapOccupancyItem(item = {}) {
  return {
    discipline: normalizeString(item.primary_discipline ?? item.primaryDiscipline ?? item.discipline, 'Sin disciplina'),
    occurrencesCount: toNumber(item.occurrences_count ?? item.occurrencesCount, 0),
    reservationsCount: toNumber(item.reservations_count ?? item.reservationsCount, 0),
    capacityTotal: toNumber(item.capacity_total ?? item.capacityTotal, 0),
    occupancyPct: toNumber(item.occupancy_pct ?? item.occupancyPct, 0),
    raw: item,
  }
}

export function mapBackendOccupancyByDisciplineReportToFrontend(payload = {}) {
  return {
    from: payload.from ?? null,
    to: payload.to ?? null,
    items: normalizeArray(payload).map(mapOccupancyItem),
    raw: payload,
  }
}
