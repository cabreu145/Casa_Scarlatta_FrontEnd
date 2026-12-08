import {
  Bell, Calculator, CalendarCheck, CalendarDays, ChartColumn, Dumbbell, HandCoins, House, Landmark, ListOrdered, Mail,
  MessageSquare, Package, Receipt, ScrollText, Settings, ShieldCheck, ShoppingCart, UserCog, Users, Wallet,
} from 'lucide-react'

// Secciones en el orden en que aparecen en el panel. Un grupo puede juntar varios módulos del backend.
export const GRUPOS_PERMISOS = [
  { id: 'inicio', nombre: 'Inicio', Icono: House, modulos: ['dashboard'] },
  { id: 'clases', nombre: 'Clases', Icono: CalendarDays, modulos: ['classes'] },
  { id: 'reservas', nombre: 'Reservas', Icono: CalendarCheck, modulos: ['reservations'] },
  { id: 'espera', nombre: 'Lista de espera', Icono: ListOrdered, modulos: ['waitlist'] },
  { id: 'clientes', nombre: 'Clientes', Icono: Users, modulos: ['clients'] },
  { id: 'paquetes', nombre: 'Paquetes', Icono: Package, modulos: ['packages'] },
  { id: 'coaches', nombre: 'Coaches', Icono: Dumbbell, modulos: ['coaches'] },
  { id: 'pos', nombre: 'Punto de venta', Icono: ShoppingCart, modulos: ['pos'] },
  { id: 'cortes', nombre: 'Cortes de caja', Icono: Landmark, modulos: ['cash_closings'] },
  { id: 'finanzas', nombre: 'Finanzas', Icono: Wallet, modulos: ['finance'] },
  { id: 'gastos', nombre: 'Gastos', Icono: Receipt, modulos: ['expenses'] },
  { id: 'pagoEquipo', nombre: 'Pago al equipo', Icono: HandCoins, modulos: ['team_payments', 'pay_table'] },
  { id: 'reportes', nombre: 'Reportes', Icono: ChartColumn, modulos: ['reports'] },
  { id: 'recordatorios', nombre: 'Recordatorios', Icono: MessageSquare, modulos: ['reminders'] },
  { id: 'notificaciones', nombre: 'Notificaciones', Icono: Bell, modulos: ['notifications'] },
  { id: 'actividad', nombre: 'Actividad', Icono: ScrollText, modulos: ['activity'] },
  { id: 'correo', nombre: 'Correo', Icono: Mail, modulos: ['email_config', 'email_outbox'] },
  { id: 'configuracion', nombre: 'Configuración', Icono: Settings, modulos: ['settings'] },
  { id: 'roles', nombre: 'Roles y permisos', Icono: ShieldCheck, modulos: ['roles'] },
  { id: 'usuarios', nombre: 'Usuarios', Icono: UserCog, modulos: ['users'] },
]

// Nombre y explicación de cada acción, en palabras del estudio. Si el backend agrega una nueva,
// se muestra con el texto que mande el servidor.
export const TEXTO_PERMISO = {
  'dashboard.read': ['Ver el inicio del panel', 'Resumen del día: clases, reservas y ventas.'],

  'classes.read': ['Ver clases', 'Consultar el calendario y el detalle de cada clase.'],
  'classes.create': ['Crear clases', 'Agregar clases nuevas al calendario.'],
  'classes.update': ['Editar clases', 'Cambiar horario, coach, cupo o disciplina de una clase.'],
  'classes.delete': ['Cancelar o desactivar clases', 'Quitar clases del calendario.'],
  'classes.publish': ['Publicar clases', 'Hacer visibles las clases para que los clientes reserven.'],
  'classes.occurrences.read': ['Ver fechas de cada clase', 'Consultar las fechas en que se repite una clase.'],
  'classes.occurrences.manage': ['Cambiar fechas de cada clase', 'Mover o cancelar una fecha concreta sin tocar las demás.'],
  'classes.roster.read': ['Ver lista de asistentes', 'Quién reservó cada clase.'],
  'classes.roster.manage': ['Pasar lista', 'Marcar asistencia y faltas de los asistentes.'],

  'reservations.read': ['Ver reservas', 'Consultar todas las reservas del estudio.'],
  'reservations.manage': ['Reservar y cancelar por el cliente', 'Crear, mover o cancelar reservas desde el panel.'],
  'reservations.own.read': ['Ver sus propias reservas', 'Solo las reservas de la propia persona.'],
  'reservations.own.create': ['Reservar para sí', 'Reservar clases a su nombre.'],
  'reservations.own.cancel': ['Cancelar sus reservas', 'Cancelar reservas a su nombre.'],

  'waitlist.read': ['Ver lista de espera', 'Quién espera lugar en cada clase.'],
  'waitlist.manage': ['Manejar lista de espera', 'Mover personas de la lista de espera a la clase.'],
  'waitlist.own.join': ['Anotarse en lista de espera', 'Entrar a la lista de espera a su nombre.'],
  'waitlist.own.leave': ['Salir de lista de espera', 'Salir de la lista de espera a su nombre.'],

  'clients.read': ['Ver clientes', 'Consultar datos, paquetes y créditos de los clientes.'],
  'clients.create': ['Registrar clientes', 'Dar de alta clientes nuevos.'],
  'clients.update': ['Editar clientes', 'Cambiar datos de contacto de un cliente.'],
  'clients.delete': ['Desactivar clientes', 'Dar de baja la cuenta de un cliente.'],
  'clients.assign_package': ['Asignar paquetes', 'Dar un paquete a un cliente desde el panel.'],
  'clients.adjust_credits': ['Ajustar créditos', 'Sumar o quitar clases disponibles a un cliente.'],

  'coaches.read': ['Ver coaches', 'Consultar el equipo de coaches.'],
  'coaches.create': ['Agregar coaches', 'Dar de alta un coach nuevo.'],
  'coaches.update': ['Editar coaches', 'Cambiar datos y biografía de un coach.'],
  'coaches.delete': ['Desactivar coaches', 'Dar de baja a un coach.'],
  'coaches.avatar.manage': ['Cambiar foto de coaches', 'Subir o cambiar la foto de un coach.'],

  'packages.read': ['Ver paquetes', 'Consultar paquetes y precios.'],
  'packages.create': ['Crear paquetes', 'Agregar paquetes nuevos a la venta.'],
  'packages.update': ['Editar paquetes', 'Cambiar precio, clases o vigencia de un paquete.'],
  'packages.delete': ['Desactivar paquetes', 'Quitar un paquete de la venta.'],
  'packages.featured.manage': ['Elegir paquetes destacados', 'Decidir qué paquetes resaltan en la página.'],

  'pos.read': ['Ver ventas del punto de venta', 'Consultar las ventas registradas en caja.'],
  'pos.sell': ['Cobrar en el punto de venta', 'Registrar ventas de productos y paquetes.'],
  'pos.products.read': ['Ver productos', 'Consultar productos, precios y existencias.'],
  'pos.products.manage': ['Editar productos', 'Crear productos y cambiar precios o existencias.'],
  'pos.categories.read': ['Ver categorías de productos', 'Consultar las categorías del punto de venta.'],
  'pos.categories.manage': ['Editar categorías de productos', 'Crear, renombrar o quitar categorías.'],
  'pos.tickets.read': ['Ver tickets', 'Consultar y reimprimir tickets de venta.'],

  'finance.read': ['Ver finanzas', 'Ingresos, pagos por revisar y movimientos del estudio.'],
  'expenses.read': ['Ver gastos', 'Consultar los gastos registrados.'],
  'expenses.manage': ['Registrar gastos', 'Agregar, editar o quitar gastos.'],
  'cash_closings.read': ['Ver cortes de caja', 'Consultar cortes anteriores.'],
  'cash_closings.execute': ['Hacer corte de caja', 'Cerrar la caja del día.'],
  'team_payments.manage': ['Pagar al equipo', 'Pagar y cancelar los pagos quincenales a coaches y recepción.'],
  'pay_table.read': ['Ver tabulador', 'Cuánto se paga a un coach según asistentes.'],
  'pay_table.manage': ['Editar tabulador', 'Crear, cambiar o desactivar rangos del tabulador.'],
  'reminders.use': ['Recordatorios por WhatsApp', 'Preparar recordatorios por WhatsApp y editar sus mensajes.'],

  'reports.read': ['Ver reportes', 'Entrar a la sección de reportes.'],
  'reports.finance.read': ['Reporte de ventas', 'Ingresos y ventas por periodo.'],
  'reports.packages.read': ['Reporte de paquetes', 'Paquetes vendidos y su uso.'],
  'reports.pos.read': ['Reporte del punto de venta', 'Productos más vendidos e inventario.'],
  'reports.coaches.read': ['Reporte de coaches', 'Clases y asistencia por coach.'],
  'reports.users.read': ['Reporte de clientes', 'Clientes nuevos, recurrentes y en riesgo.'],

  'activity.read': ['Ver actividad', 'Historial de quién hizo qué en el panel.'],
  'notifications.read': ['Ver notificaciones', 'Avisos del sistema en la campanita.'],
  'notifications.manage': ['Manejar notificaciones', 'Marcar y borrar avisos del sistema.'],

  'email_config.read': ['Ver configuración de correo', 'Consultar el servidor de correo del estudio.'],
  'email_config.update': ['Cambiar configuración de correo', 'Editar servidor, usuario y contraseña del correo.'],
  'email_outbox.read': ['Ver bandeja de salida', 'Consultar los correos que mandó el sistema.'],
  'email_outbox.retry': ['Reintentar correos', 'Volver a enviar correos que fallaron.'],

  'settings.read': ['Ver configuración', 'Consultar la configuración del sitio y del estudio.'],
  'settings.update': ['Cambiar configuración', 'Editar textos, fotos y datos del sitio web.'],

  'roles.read': ['Ver roles y permisos', 'Entrar a esta pantalla.'],
  'roles.create': ['Crear roles', 'Agregar roles nuevos.'],
  'roles.update': ['Editar roles', 'Cambiar nombre o descripción de un rol.'],
  'roles.delete': ['Desactivar roles', 'Desactivar roles personalizados.'],
  'roles.assign_permissions': ['Cambiar permisos de los roles', 'Decidir qué puede hacer cada rol (esta pantalla).'],

  'users.read': ['Ver usuarios del equipo', 'Consultar las cuentas del personal.'],
  'users.create': ['Crear usuarios', 'Dar de alta cuentas del personal.'],
  'users.update': ['Editar usuarios', 'Cambiar datos de cuentas del personal.'],
  'users.delete': ['Desactivar usuarios', 'Dar de baja cuentas del personal.'],
  'users.assign_role': ['Cambiar el rol de una persona', 'Por ejemplo, pasar a alguien de Coach a Recepción.'],
  'users.permission_overrides': ['Permisos individuales', 'Dar o quitar permisos a una persona sin cambiar su rol.'],
}

// Acciones que conviene dar con cuidado: se marcan con una etiqueta.
export const PERMISOS_DELICADOS = new Set([
  'clients.adjust_credits', 'clients.delete', 'team_payments.manage', 'pay_table.manage', 'finance.read',
  'settings.update', 'email_config.update', 'roles.create', 'roles.update', 'roles.delete', 'roles.assign_permissions',
  'users.create', 'users.delete', 'users.assign_role', 'users.permission_overrides',
])

/** Acciones «a su nombre» de clientes: no aplican al personal. */
export function esPermisoDeCliente(key = '') {
  return /\.own\./.test(key)
}

export function textoPermiso(permiso) {
  const propio = TEXTO_PERMISO[permiso.key]
  return {
    titulo: propio?.[0] ?? permiso.label ?? permiso.key,
    ayuda: propio?.[1] ?? permiso.description ?? '',
  }
}

/** Agrupa el catálogo del backend en las secciones de arriba (lo desconocido va a «Otros»). */
export function agruparPermisos(permisos = []) {
  const porModulo = new Map()
  GRUPOS_PERMISOS.forEach((grupo) => grupo.modulos.forEach((modulo) => porModulo.set(modulo, grupo.id)))
  const grupos = GRUPOS_PERMISOS.map((grupo) => ({ ...grupo, permisos: [] }))
  const otros = { id: 'otros', nombre: 'Otros', Icono: ShieldCheck, modulos: [], permisos: [] }
  permisos.forEach((permiso) => {
    const id = porModulo.get(permiso.module)
    const grupo = id ? grupos.find((g) => g.id === id) : otros
    grupo.permisos.push(permiso)
  })
  const orden = Object.keys(TEXTO_PERMISO)
  const posicion = (key) => (orden.includes(key) ? orden.indexOf(key) : orden.length)
  return [...grupos, otros]
    .filter((grupo) => grupo.permisos.length)
    .map((grupo) => ({ ...grupo, permisos: [...grupo.permisos].sort((x, y) => posicion(x.key) - posicion(y.key)) }))
}
