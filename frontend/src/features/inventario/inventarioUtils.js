// Reglas de inventario compartidas por la sección Inventario (y fáciles de probar).

// A partir de cuántas piezas un producto se marca «Por agotarse».
export const STOCK_BAJO = 5

const sinAcentos = (texto) => String(texto ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

export function productoActivo(producto) {
  if (!producto) return false
  if (producto.isActive === false || producto.activo === false) return false
  return String(producto.status ?? 'active').toLowerCase() !== 'inactive'
}

export function stockDe(producto) {
  const valor = Number(producto?.stock ?? 0)
  return Number.isFinite(valor) ? valor : 0
}

/** 'agotado' | 'bajo' | 'ok' */
export function estadoStock(stock, umbral = STOCK_BAJO) {
  const valor = Number(stock) || 0
  if (valor <= 0) return 'agotado'
  if (valor <= umbral) return 'bajo'
  return 'ok'
}

export function textoStock(stock) {
  const valor = Number(stock) || 0
  if (valor <= 0) return 'Agotado'
  return valor === 1 ? 'Queda 1 pieza' : `${valor} piezas`
}

/** Cifras de arriba: solo cuentan los productos activos (los inactivos no se venden). */
export function resumenInventario(productos = []) {
  const activos = productos.filter(productoActivo)
  let piezas = 0
  let valor = 0
  let bajos = 0
  let agotados = 0
  for (const producto of activos) {
    const stock = Math.max(0, stockDe(producto))
    piezas += stock
    valor += stock * (Number(producto.priceMxn ?? producto.precio ?? 0) || 0)
    const estado = estadoStock(stock)
    if (estado === 'bajo') bajos += 1
    if (estado === 'agotado') agotados += 1
  }
  return {
    activos: activos.length,
    inactivos: productos.length - activos.length,
    piezas,
    valor,
    bajos,
    agotados,
  }
}

export const FILTROS_ESTADO = [
  { id: 'todos', label: 'Todos' },
  { id: 'bajo', label: 'Por agotarse' },
  { id: 'agotado', label: 'Agotados' },
  { id: 'inactivo', label: 'Inactivos' },
]

/** Filtra por estado, categoría y texto. Los inactivos solo aparecen en su propio filtro. */
export function filtrarProductos(productos = [], { estado = 'todos', categoriaId = null, busqueda = '' } = {}) {
  const termino = sinAcentos(busqueda)
  return productos
    .filter((producto) => {
      const activo = productoActivo(producto)
      if (estado === 'inactivo') return !activo
      if (!activo) return false
      if (estado === 'todos') return true
      return estadoStock(stockDe(producto)) === estado
    })
    .filter((producto) => categoriaId == null || String(producto.categoryId ?? producto.category_id ?? '') === String(categoriaId))
    .filter((producto) => !termino || [producto.name, producto.nombre, producto.category, producto.description]
      .some((campo) => sinAcentos(campo).includes(termino)))
    // Lo que urge reabastecer va primero: agotados, luego por agotarse, luego por nombre.
    .sort((a, b) => {
      const orden = { agotado: 0, bajo: 1, ok: 2 }
      const diferencia = orden[estadoStock(stockDe(a))] - orden[estadoStock(stockDe(b))]
      if (diferencia !== 0) return diferencia
      return String(a.name ?? '').localeCompare(String(b.name ?? ''), 'es')
    })
}

export function contarPorCategoria(productos = []) {
  const conteo = new Map()
  for (const producto of productos) {
    if (!productoActivo(producto)) continue
    const id = String(producto.categoryId ?? producto.category_id ?? '')
    conteo.set(id, (conteo.get(id) ?? 0) + 1)
  }
  return conteo
}

/** Ancho de la barrita de stock (0–100). Se llena con 20 piezas o más. */
export function porcentajeStock(stock, lleno = 20) {
  const valor = Math.max(0, Number(stock) || 0)
  return Math.min(100, Math.round((valor / lleno) * 100))
}
