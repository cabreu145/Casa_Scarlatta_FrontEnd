// Utilidades de Finanzas (guía 109, G1 y G2): filtro por método y serie de dinero por día.

export const METODO_LABELS = {
  cash: 'Efectivo',
  card: 'Tarjeta',
  transfer: 'Transferencia',
  mercadoPago: 'Mercado Pago',
  mercadopago: 'Mercado Pago',
  mercado_pago: 'Mercado Pago',
  other: 'Otro',
}

const ORDEN_METODOS = ['cash', 'card', 'transfer', 'mercadoPago', 'other']

export function claveMetodo(metodo) {
  const raw = String(metodo ?? '').trim()
  if (!raw) return 'other'
  if (/^mercado[_ ]?pago$/i.test(raw)) return 'mercadoPago'
  const lower = raw.toLowerCase()
  return ['cash', 'card', 'transfer', 'other'].includes(lower) ? lower : 'other'
}

export function etiquetaMetodo(metodo) {
  return METODO_LABELS[claveMetodo(metodo)] ?? 'Otro'
}

/** Chips de método presentes en las filas: [{ id, label, count, totalMxn }] en orden fijo. */
export function chipsMetodos(rows = []) {
  const mapa = new Map()
  for (const row of rows) {
    const id = claveMetodo(row.metodoPago)
    const actual = mapa.get(id) ?? { id, label: METODO_LABELS[id], count: 0, totalMxn: 0 }
    actual.count += 1
    actual.totalMxn += Number(row.monto ?? 0)
    mapa.set(id, actual)
  }
  return ORDEN_METODOS.filter((id) => mapa.has(id)).map((id) => mapa.get(id))
}

export function filtrarPorMetodo(rows = [], metodo = null) {
  if (!metodo) return rows
  return rows.filter((row) => claveMetodo(row.metodoPago) === metodo)
}

function parseIso(iso) {
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}

function toIso(date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export const MAX_DIAS_CON_CEROS = 62

/**
 * Serie diaria ordenada del día más antiguo al más reciente.
 * Si el rango tiene hasta 62 días, agrega los días sin movimiento en $0 para que la gráfica no tenga huecos.
 */
export function serieDiaria(items = [], from = null, to = null) {
  const porDia = new Map()
  for (const item of items) {
    const iso = String(item.label ?? item.date ?? '').slice(0, 10)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) continue
    porDia.set(iso, {
      fecha: iso,
      entroMxn: Number(item.salesTotalMxn ?? 0),
      gastosMxn: Number(item.expensesTotalMxn ?? 0),
      ventas: Number(item.salesCount ?? 0),
    })
  }
  if (from && to && /^\d{4}-\d{2}-\d{2}$/.test(from) && /^\d{4}-\d{2}-\d{2}$/.test(to)) {
    const inicio = parseIso(from)
    const fin = parseIso(to)
    const dias = Math.round((fin - inicio) / 86400000) + 1
    if (dias > 0 && dias <= MAX_DIAS_CON_CEROS) {
      for (let i = 0; i < dias; i += 1) {
        const dia = new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate() + i)
        const iso = toIso(dia)
        if (!porDia.has(iso)) porDia.set(iso, { fecha: iso, entroMxn: 0, gastosMxn: 0, ventas: 0 })
      }
    }
  }
  return [...porDia.values()]
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
    .map((dia) => ({ ...dia, quedoMxn: dia.entroMxn - dia.gastosMxn }))
}

/** Total, promedio por día con venta y mejor día de la serie. */
export function resumenSerie(serie = []) {
  const total = serie.reduce((acc, dia) => acc + dia.entroMxn, 0)
  const conVenta = serie.filter((dia) => dia.entroMxn > 0)
  const promedio = conVenta.length ? total / conVenta.length : 0
  const mejor = conVenta.reduce((best, dia) => (!best || dia.entroMxn > best.entroMxn ? dia : best), null)
  return { total, promedio, diasConVenta: conVenta.length, mejor }
}

const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

/** «Sábado 7 de noviembre» */
export function nombreDia(iso) {
  const date = parseIso(iso)
  return `${DIAS[date.getDay()]} ${date.getDate()} de ${MESES[date.getMonth()]}`
}

/** Inicial del día de la semana para el eje: «S» */
export function inicialDia(iso) {
  return DIAS[parseIso(iso).getDay()].charAt(0)
}

export function numeroDia(iso) {
  return parseIso(iso).getDate()
}

/**
 * Formateador con signo que nunca imprime «$-0.00» (G3).
 */
export function dineroConSigno(value, { conMas = false } = {}) {
  const n = Math.round(Number(value ?? 0) * 100) / 100
  const abs = Math.abs(n).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  if (n < 0) return `−$${abs}`
  if (n > 0 && conMas) return `+$${abs}`
  return `$${abs}`
}

/** «Agua 500ml ×2, Paquete 5 clases»: qué se vendió en una venta, para los detalles de cortes. */
export function describirVenta(sale = {}) {
  const items = Array.isArray(sale.items) ? sale.items : []
  if (!items.length) return 'Sin detalle de productos'
  return items
    .map((item) => {
      const nombre = String(item.name ?? item.nombre ?? item.displayName ?? 'Producto').trim() || 'Producto'
      const cantidad = Number(item.quantity ?? item.qty ?? 1)
      return cantidad > 1 ? `${nombre} ×${cantidad}` : nombre
    })
    .join(', ')
}

/** Nombre del cliente de una venta; si no hay, deja claro que fue en mostrador sin registro. */
export function clienteVenta(sale = {}) {
  return sale.customerName || sale.customerEmail || 'Mostrador (sin cliente)'
}

/** Filas con monto > 0, ordenadas de mayor a menor, con su % del total. Las de $0 no aportan nada y se ocultan. */
export function filasConProporcion(filas = []) {
  const conMonto = filas
    .map((fila) => ({ ...fila, monto: Number(fila.monto) || 0 }))
    .filter((fila) => fila.monto > 0)
    .sort((a, b) => b.monto - a.monto)
  const total = conMonto.reduce((suma, fila) => suma + fila.monto, 0)
  return conMonto.map((fila) => ({ ...fila, porcentaje: total > 0 ? Math.round((fila.monto / total) * 100) : 0 }))
}
