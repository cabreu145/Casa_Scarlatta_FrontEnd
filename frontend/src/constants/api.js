const BASE_URL = String(import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000').trim()
const API_PREFIX = String(import.meta.env.VITE_API_PREFIX ?? '/api/v1').trim()

function withPrefix(path) {
  return `${BASE_URL}${API_PREFIX}${path}`
}

function withQuery(path, query = {}) {
  const params = new URLSearchParams()
  Object.entries(query).forEach(([key, value]) => {
    if (value === null || value === undefined || value === '') return
    params.set(key, String(value))
  })
  const qs = params.toString()
  return withPrefix(qs ? `${path}?${qs}` : path)
}

export { BASE_URL, API_PREFIX }

export const ENDPOINTS = {
  login: withPrefix('/auth/login'),
  registro: withPrefix('/auth/registro'),
  logout: withPrefix('/auth/logout'),
  me: withPrefix('/auth/me'),
  authGoogle: withPrefix('/auth/google'),
  authFacebook: withPrefix('/auth/facebook'),
  resetPasswordRequest: withPrefix('/auth/reset-password/request'),
  resetPasswordConfirm: withPrefix('/auth/reset-password/confirm'),
  changePassword: withPrefix('/auth/change-password'),

  clases: withPrefix('/clases'),
  clasesList: withPrefix('/clases'),
  clasesPaginated: ({ page, pageSize, search, discipline, status, coach_id }) =>
    withQuery('/clases', { page, page_size: pageSize, search, discipline, status, coach_id }),
  claseById: (id) => withPrefix(`/clases/${id}`),
  claseDisponibilidad: (id) => withPrefix(`/clases/${id}/disponibilidad`),
  claseOcurrenciasCreate: (id) => withPrefix(`/clases/${id}/ocurrencias`),
  claseOcurrenciaById: (classId, occurrenceId) => withPrefix(`/clases/${classId}/ocurrencias/${occurrenceId}`),
  claseOcurrenciaCancelar: (classId, occurrenceId) => withPrefix(`/clases/${classId}/ocurrencias/${occurrenceId}/cancelar`),
  claseOcurrencias: (id, { from, to } = {}) =>
    withPrefix(`/clases/${id}/ocurrencias?from=${from ?? ''}&to=${to ?? ''}`),
  clasesOcurrenciasBulk: ({ from, to, discipline, status, coachId, includeCancelled, page, pageSize } = {}) =>
    withQuery('/clases/ocurrencias', {
      from,
      to,
      discipline,
      status,
      coach_id: coachId,
      include_cancelled: includeCancelled,
      page,
      page_size: pageSize,
    }),

  reservas: withPrefix('/reservas'),
  reservasMe: withPrefix('/reservas/me'),
  reservasMePaginated: ({ page, pageSize, status, from, to }) =>
    withQuery('/reservas/me', { page, page_size: pageSize, status, from, to }),
  reservaById: (id) => withPrefix(`/reservas/${id}`),
  crearReserva: withPrefix('/reservas'),
  crearReservaCortesia: withPrefix('/reservas/cortesia'),
  cortesiaCoach: withPrefix('/reservas/cortesia/coach'),
  cortesiaCoachResumen: withPrefix('/reservas/cortesia/coach/resumen'),
  cortesiaCoachClientes: (search, limit = 20) => withPrefix(`/reservas/cortesia/coach/clientes?search=${encodeURIComponent(search ?? '')}&limit=${limit}`),
  otorgarCreditoCortesia: withPrefix('/reservas/cortesia/credito'),
  revocarCreditoCortesia: withPrefix('/reservas/cortesia/credito/revocar'),
  cancelarReservasMultiple: withPrefix('/reservas/cancelar-multiple'),
  completarReserva: (id) => withPrefix(`/reservas/${id}/completar`),
  cancelarReserva: (id) => withPrefix(`/reservas/${id}/cancelar`),
  marcarNoAsistio: (id) => withPrefix(`/reservas/${id}/no-asistio`),
  occurrenceAlumnos: (occurrenceId, { includeCanceled } = {}) =>
    withQuery(`/reservas/ocurrencias/${occurrenceId}/alumnos`, {
      includeCanceled: includeCanceled ? 'true' : undefined,
    }),
  occurrenceSpots: (occurrenceId) => withPrefix(`/reservas/ocurrencias/${occurrenceId}/spots`),
  spotHolds: withPrefix('/reservas/holds'),
  spotHoldById: (holdId) => withPrefix(`/reservas/holds/${holdId}`),

  waitlist: withPrefix('/lista-espera'),
  waitlistByClase: (claseId) => withPrefix(`/lista-espera?claseId=${claseId}`),
  waitlistByOccurrence: (occurrenceId) => withPrefix(`/lista-espera?occurrenceId=${occurrenceId}`),
  waitlistEntryById: (id) => withPrefix(`/lista-espera/${id}`),

  usuarios: withPrefix('/usuarios'),
  usuarioById: (id) => withPrefix(`/usuarios/${id}`),
  userById: (id) => withPrefix(`/users/${id}`),
  miPerfil: withPrefix('/usuarios/me'),
  miEstadoFinanciero: withPrefix('/clientes/me/estado-financiero'),
  miCreditMovements: ({ page, pageSize, membershipId } = {}) =>
    withQuery('/clientes/me/credit-movements', { page, page_size: pageSize, membership_id: membershipId }),
  clientPayments: ({ page, pageSize, status } = {}) =>
    withQuery('/clientes/me/pagos', { page, page_size: pageSize, status }),
  clientMemberships: withPrefix('/clientes/me/memberships'),
  clientMembershipBeneficiaries: (membershipId) =>
    withPrefix(`/clientes/me/memberships/${membershipId}/beneficiaries`),
  clientMembershipBeneficiaryById: (membershipId, beneficiaryId) =>
    withPrefix(`/clientes/me/memberships/${membershipId}/beneficiaries/${beneficiaryId}`),
  adminClients: withPrefix('/clientes'),
  clienteBuscarPorEmail: (email) => withPrefix(`/clientes/buscar?email=${encodeURIComponent(email)}`),
  adminClientsPaginated: ({ page, pageSize, search, status, membershipStatus }) =>
    withQuery('/clientes', {
      page,
      page_size: pageSize,
      search,
      status,
      membership_status: membershipStatus,
    }),
  adminClientById: (id) => withPrefix(`/clientes/${id}`),
  adminClientPackages: (id) => withPrefix(`/clientes/${id}/paquetes`),
  adminClientCredits: (id) => withPrefix(`/clientes/${id}/credits`),
  adminClientMembershipCreditLedger: (clientId, membershipId, { page, pageSize } = {}) =>
    withQuery(`/admin/clientes/${clientId}/memberships/${membershipId}/credit-ledger`, { page, page_size: pageSize }),
  clientMembershipExpiration: (clientId, membershipId) => withPrefix(`/clientes/${clientId}/memberships/${membershipId}/expiration`),
  adminClientMembershipBeneficiaries: (clientId, membershipId) =>
    withPrefix(`/clientes/${clientId}/memberships/${membershipId}/beneficiaries`),
  adminClientMembershipBeneficiaryById: (clientId, membershipId, beneficiaryId) =>
    withPrefix(`/clientes/${clientId}/memberships/${membershipId}/beneficiaries/${beneficiaryId}`),

  membershipsPackages: withPrefix('/memberships/packages'),
  adminMembershipPackagesPaginated: ({ page, pageSize, search, status }) =>
    withQuery('/memberships/packages', { page, page_size: pageSize, search, status }),
  adminMembershipPackageById: (id) => withPrefix(`/memberships/packages/${id}`),
  adminMembershipPackageStatusById: (id) => withPrefix(`/memberships/packages/${id}/status`),
  adminMembershipPackageFeaturedById: (id) => withPrefix(`/memberships/packages/${id}/featured`),
  paquetes: withPrefix('/paquetes'),
  comprarPaquete: withPrefix('/paquetes/comprar'),

  productos: withPrefix('/productos'),
  productosPaginated: ({ page, pageSize, search, category, status }) =>
    withQuery('/productos', { page, page_size: pageSize, search, category, status }),
  productCategories: withPrefix('/productos/categorias'),
  productCategoriesPaginated: ({ page, pageSize, search, status }) =>
    withQuery('/productos/categorias', { page, page_size: pageSize, search, status }),
  productCategoryById: (id) => withPrefix(`/productos/categorias/${id}`),
  productCategoryStatusById: (id) => withPrefix(`/productos/categorias/${id}/status`),
  // Aliases retrocompatibles
  productoCategories: withPrefix('/productos/categorias'),
  productoCategoriesPaginated: ({ page, pageSize, search, status }) =>
    withQuery('/productos/categorias', { page, page_size: pageSize, search, status }),
  productoCategoryById: (id) => withPrefix(`/productos/categorias/${id}`),
  productoCategoryStatusById: (id) => withPrefix(`/productos/categorias/${id}/status`),
  productoById: (id) => withPrefix(`/productos/${id}`),
  productoStatusById: (id) => withPrefix(`/productos/${id}/status`),
  productoDeleteById: (id) => withPrefix(`/productos/${id}`),
  productoRestockById: (id) => withPrefix(`/productos/${id}/reabastecer`),
  productoAdjustStockById: (id) => withPrefix(`/productos/${id}/corregir-stock`),
  ventas: withPrefix('/ventas'),
  ventasPaginated: ({ page, pageSize, from, to, paymentMethod, status }) =>
    withQuery('/ventas', {
      page,
      page_size: pageSize,
      from,
      to,
      payment_method: paymentMethod,
      status,
    }),
  ventaById: (id) => withPrefix(`/ventas/${id}`),
  ventaAnularById: (id) => withPrefix(`/ventas/${id}/anular`),
  ventaTicket: (id) => withPrefix(`/ventas/${id}/ticket`),
  ventaTicketPdf: (id) => withPrefix(`/ventas/${id}/ticket.pdf`),
  publicTicketByToken: (token) => withPrefix(`/public/tickets/${token}`),
  publicTicketImageByToken: (token) => withPrefix(`/public/tickets/${token}/image`),

  transacciones: withPrefix('/transacciones'),
  transaccionesMes: (anio, mes) => withPrefix(`/transacciones?anio=${anio}&mes=${mes}`),

  cortes: withPrefix('/cortes'),
  cortesHoy: withPrefix('/cortes/hoy'),
  cortesResumen: ({ date, shiftKey }) =>
    withQuery('/cortes/resumen', { date, shift_key: shiftKey }),
  cortesApertura: withPrefix('/cortes/apertura'),
  cortesPaginated: ({ page, pageSize, from, to, shiftKey }) =>
    withQuery('/cortes', { page, page_size: pageSize, from, to, shift_key: shiftKey }),
  corteById: (id) => withPrefix(`/cortes/${id}`),
  ejecutarCorte: withPrefix('/cortes/ejecutar'),
  corteMovimientos: (id) => withPrefix(`/cortes/${id}/movimientos`),
  corteMovimientoCancelar: (id, movementId) => withPrefix(`/cortes/${id}/movimientos/${movementId}/cancelar`),

  pagoEquipoQuincena: ({ from, to, date } = {}) => withQuery('/pago-equipo/quincena', { from, to, date }),
  pagoEquipoPagos: withPrefix('/pago-equipo/pagos'),
  pagoEquipoPagosPaginated: ({ page, pageSize, from, to, kind, status, userId } = {}) =>
    withQuery('/pago-equipo/pagos', { page, page_size: pageSize, from, to, kind, status, user_id: userId }),
  pagoEquipoPagoById: (id) => withPrefix(`/pago-equipo/pagos/${id}`),
  pagoEquipoPagoCancelar: (id) => withPrefix(`/pago-equipo/pagos/${id}/cancelar`),

  recordatoriosPlantillas: ({ includeInactive } = {}) =>
    withQuery('/recordatorios/plantillas', { include_inactive: includeInactive ? 'true' : undefined }),
  recordatoriosPlantillasCreate: withPrefix('/recordatorios/plantillas'),
  recordatorioPlantillaById: (id) => withPrefix(`/recordatorios/plantillas/${id}`),
  recordatoriosReservas: ({ date } = {}) => withQuery('/recordatorios/reservas', { date }),
  recordatoriosClientes: ({ search, limit } = {}) => withQuery('/recordatorios/clientes', { search, limit }),

  gastos: withPrefix('/gastos'),
  gastosPaginated: ({ page, pageSize, from, to, category, status, paymentMethod, origin }) =>
    withQuery('/gastos', {
      page,
      page_size: pageSize,
      from,
      to,
      category,
      status,
      payment_method: paymentMethod,
      origin,
    }),
  gastoById: (id) => withPrefix(`/gastos/${id}`),
  gastoCancelarById: (id) => withPrefix(`/gastos/${id}/cancelar`),

  notificaciones: withPrefix('/notificaciones'),
  notificacionesUnreadCount: withPrefix('/notificaciones/unread-count'),
  notificacionReadById: (id) => withPrefix(`/notificaciones/${id}/read`),
  notificacionesReadAll: withPrefix('/notificaciones/read-all'),
  marcarLeida: (id) => withPrefix(`/notificaciones/${id}/read`),
  marcarTodasLeidas: withPrefix('/notificaciones/read-all'),

  configuracionEstudio: withPrefix('/configuracion'),
  configuracionEmail: withPrefix('/configuracion/email'),
  siteConfiguration: withPrefix('/configuracion/site'),
  siteConfigurationUpload: withPrefix('/configuracion/site/upload'),
  cloudinarySignature: withPrefix('/uploads/cloudinary/signature'),
  emailTest: withPrefix('/email/test'),
  emailOutbox: withPrefix('/email/outbox'),
  emailOutboxRetryById: (id) => withPrefix(`/email/outbox/${id}/retry`),

  rbacPermissions: withPrefix('/rbac/permissions'),
  rbacRoles: withPrefix('/rbac/roles'),
  rbacRolesPaginated: ({ page, pageSize, search, status } = {}) =>
    withQuery('/rbac/roles', { page, page_size: pageSize, search, status }),
  rbacRoleById: (roleId) => withPrefix(`/rbac/roles/${roleId}`),
  rbacRolePermissionsById: (roleId) => withPrefix(`/rbac/roles/${roleId}/permissions`),
  rbacUsers: withPrefix('/rbac/users'),
  rbacUsersPaginated: ({ page, pageSize, search, role, status } = {}) =>
    withQuery('/rbac/users', { page, page_size: pageSize, search, role, status }),
  rbacUserRoleById: (userId) => withPrefix(`/rbac/users/${userId}/role`),
  rbacUserPermissionsById: (userId) => withPrefix(`/rbac/users/${userId}/permissions`),

  actividad: ({ page, pageSize, category, from, to, actorId, entityType, entityId, search } = {}) =>
    withQuery('/actividad', {
      page,
      page_size: pageSize,
      category,
      from,
      to,
      actor_id: actorId,
      entity_type: entityType,
      entity_id: entityId,
      search,
    }),

  finanzasKpis: ({ from, to } = {}) =>
    withQuery('/finanzas/kpis', { from, to }),
  finanzasDia: ({ date } = {}) =>
    withQuery('/finanzas/dia', { date }),
  finanzasHistorico: ({ from, to, groupBy } = {}) =>
    withQuery('/finanzas/historico', { from, to, group_by: groupBy }),
  finanzasCategorias: ({ from, to } = {}) =>
    withQuery('/finanzas/categorias', { from, to }),
  finanzasStockBajo: ({ threshold } = {}) =>
    withQuery('/finanzas/stock-bajo', { threshold }),
  finanzasVentasRecientes: ({ limit, from, to } = {}) =>
    withQuery('/finanzas/ventas-recientes', { limit, from, to }),
  finanzasExportar: ({ from, to, type } = {}) =>
    withQuery('/finanzas/exportar', { from, to, type }),

  reportesFinanzas: ({ from, to } = {}) =>
    withQuery('/reportes/finanzas', { from, to }),
  reportesUsuarios: ({ from, to } = {}) =>
    withQuery('/reportes/usuarios', { from, to }),
  reportesPaquetes: ({ from, to } = {}) =>
    withQuery('/reportes/paquetes', { from, to }),
  reportesPos: ({ from, to } = {}) =>
    withQuery('/reportes/pos', { from, to }),
  reportesInventario: ({ from, to, lowStockThreshold } = {}) =>
    withQuery('/reportes/inventario', { from, to, low_stock_threshold: lowStockThreshold }),
  reportesInventarioHistorial: (productId, { from, to } = {}) =>
    withQuery(`/reportes/inventario/${productId}/historial`, { from, to }),
  reportesClientesRecurrentes: ({ riskThresholdDays } = {}) =>
    withQuery('/reportes/clientes-recurrentes', { risk_threshold_days: riskThresholdDays }),
  reportesClientesRecurrentesHistorial: (userId) =>
    withQuery(`/reportes/clientes-recurrentes/${userId}/historial`, {}),
  reportesCoaches: ({ from, to } = {}) =>
    withQuery('/reportes/coaches', { from, to }),
  reportesCoachesPagos: ({ from, to } = {}) =>
    withQuery('/reportes/coaches/pagos', { from, to }),
  reportesTopClases: ({ from, to, limit } = {}) =>
    withQuery('/reportes/top-clases', { from, to, limit }),
  reportesOcupacionPorDisciplina: ({ from, to } = {}) =>
    withQuery('/reportes/ocupacion-por-disciplina', { from, to }),
  reportesClasesReservas: ({ from, to } = {}) =>
    withQuery('/reportes/clases-reservas', { from, to }),

  coaches: withPrefix('/coaches'),
  coachesPaginated: ({ page, pageSize, search, status }) =>
    withQuery('/coaches', { page, page_size: pageSize, search, status }),
  publicCoaches: withPrefix('/coaches/public'),
  uploadCoachAvatar: (id) => withPrefix(`/coaches/${id}/avatar`),
  coachById: (id) => withPrefix(`/coaches/${id}`),
  coachStatusById: (id) => withPrefix(`/coaches/${id}/status`),
  coachAgendaMe: ({ from, to }) => withPrefix(`/coaches/me/agenda?from=${from ?? ''}&to=${to ?? ''}`),

  createPaymentCheckoutPreference: withPrefix('/pagos/checkout-preference'),
  getPaymentStatus: ({ externalReference }) =>
    withPrefix(`/pagos/estado?external_reference=${externalReference ?? ''}`),
  adminClientPayments: (clientId, { page, pageSize, status } = {}) =>
    withQuery(`/clientes/${clientId}/pagos`, { page, page_size: pageSize, status }),
  adminCancelPendingPayment: (externalReference) =>
    withPrefix(`/pagos/admin/${externalReference}/cancelar`),

  packagePromotions: withPrefix('/package-promotions'),
  packagePromotionsPaginated: ({ page, pageSize, search, packageId, status } = {}) =>
    withQuery('/package-promotions', { page, page_size: pageSize, search, package_id: packageId, status }),
  packagePromotionById: (id) => withPrefix(`/package-promotions/${id}`),
  packagePromotionStatusById: (id) => withPrefix(`/package-promotions/${id}/status`),
  packagePromotionRedemptions: (id) => withPrefix(`/package-promotions/${id}/redemptions`),
  packagePromotionsReleaseExpired: withPrefix('/package-promotions/release-expired'),

  reportes: withPrefix('/admin/reportes'),
  finanzas: withPrefix('/admin/finanzas'),
  tabulador: withPrefix('/tabulador'),
  tabuladorById: (id) => withPrefix(`/tabulador/${id}`),
}
