import { useDeferredValue, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import toast from 'react-hot-toast'
import {
  AlertTriangle, Boxes, PackageCheck, PackagePlus, PackageX, Pencil, Plus, Power, Search, Wallet, X,
} from 'lucide-react'
import adminStyles from '@/pages/admin/AdminPanel.module.css'
import PosEntityModal from '@/pages/admin/components/PosEntityModal'
import {
  useCreateProductCategoryMutation,
  useDeleteProductCategoryMutation,
  usePosProductsQuery,
  useProductCategoriesQuery,
  useUpdateProductCategoryMutation,
  useUpdateProductCategoryStatusMutation,
  useUpdateProductStatusMutation,
} from '@/hooks/useApiQueries'
import { useAuthStore } from '@/stores/authStore'
import { hasAnyPermission, hasPermission } from '@/auth/permissions'
import {
  FILTROS_ESTADO,
  STOCK_BAJO,
  contarPorCategoria,
  estadoStock,
  filtrarProductos,
  porcentajeStock,
  productoActivo,
  resumenInventario,
  stockDe,
  textoStock,
} from './inventarioUtils'
import styles from './InventarioSection.module.css'

const money = (value) => `$${Number(value || 0).toLocaleString('es-MX', { maximumFractionDigits: 2 })}`

const CATEGORIA_VACIA = { name: '', description: '', isActive: true }

/**
 * Inventario: catálogo de productos, categorías y stock (antes vivía mezclado dentro de Punto de Venta).
 * Los modales de producto, reabasto, corrección y baja son los mismos del panel (AdminPanel).
 */
export default function InventarioSection({
  isActive = false,
  useApiMode = false,
  setProdModal,
  setProdForm,
  setRestockModal,
  setAdjustStockModal,
  setConfirmarEliminarProd,
  onIrPuntoDeVenta,
}) {
  const { usuario } = useAuthStore()
  const puedeVer = hasAnyPermission(usuario, ['pos.products.read', 'pos.products.manage', 'pos.sell', 'pos.categories.read', 'pos.categories.manage'])
  const puedeProductos = hasPermission(usuario, 'pos.products.manage')
  const puedeCategorias = hasPermission(usuario, 'pos.categories.manage')

  const [busqueda, setBusqueda] = useState('')
  const busquedaDiferida = useDeferredValue(busqueda)
  const [estado, setEstado] = useState('todos')
  const [categoriaSel, setCategoriaSel] = useState(null)
  const [categoriaModal, setCategoriaModal] = useState(null) // null | 'nueva' | categoría
  const [categoriaForm, setCategoriaForm] = useState(CATEGORIA_VACIA)
  const [busquedaCategoria, setBusquedaCategoria] = useState('')
  const [estadoCategorias, setEstadoCategorias] = useState('todas') // todas | activas | inactivas

  const productosQuery = usePosProductsQuery({ page: 1, pageSize: 100, enabled: useApiMode && isActive && puedeVer })
  const categoriasQuery = useProductCategoriesQuery({ page: 1, pageSize: 100, enabled: useApiMode && isActive && puedeVer })
  const crearCategoria = useCreateProductCategoryMutation()
  const actualizarCategoria = useUpdateProductCategoryMutation()
  const estadoCategoria = useUpdateProductCategoryStatusMutation()
  const borrarCategoria = useDeleteProductCategoryMutation()
  const estadoProducto = useUpdateProductStatusMutation()

  const productos = useMemo(() => productosQuery.data?.items ?? [], [productosQuery.data])
  const categorias = useMemo(() => categoriasQuery.data?.items ?? [], [categoriasQuery.data])
  const categoriasActivas = categorias.filter((categoria) => categoria.isActive !== false)
  const resumen = useMemo(() => resumenInventario(productos), [productos])
  const conteo = useMemo(() => contarPorCategoria(productos), [productos])
  const visibles = useMemo(
    () => filtrarProductos(productos, { estado, categoriaId: categoriaSel?.id ?? null, busqueda: busquedaDiferida }),
    [productos, estado, categoriaSel, busquedaDiferida],
  )
  const hayFiltros = estado !== 'todos' || categoriaSel || busqueda.trim()
  const categoriasVisibles = useMemo(() => {
    const texto = busquedaCategoria.trim().toLowerCase()
    return categorias.filter((categoria) => {
      const activa = categoria.isActive !== false
      if (estadoCategorias === 'activas' && !activa) return false
      if (estadoCategorias === 'inactivas' && activa) return false
      return !texto || String(categoria.name ?? '').toLowerCase().includes(texto)
    })
  }, [categorias, busquedaCategoria, estadoCategorias])

  // ── Productos ────────────────────────────────────────────────────────────
  function nuevoProducto() {
    if (!categoriasActivas.length) {
      toast.error('Primero crea una categoría (por ejemplo «Bebidas»). Todo producto necesita una.')
      return
    }
    const categoria = categoriaSel && categoriaSel.isActive !== false ? categoriaSel : categoriasActivas[0]
    setProdForm({ nombre: '', categoria: categoria.name ?? '', categoryId: categoria.id ?? '', precio: '', stock: '', emoji: '' })
    setProdModal('nuevo')
  }

  function editarProducto(producto) {
    setProdForm({
      nombre: producto.name,
      categoria: producto.category ?? producto.categoryName ?? '',
      categoryId: producto.categoryId ?? producto.category_id ?? '',
      precio: String(producto.priceMxn ?? producto.price_mxn ?? producto.precio ?? 0),
      stock: String(producto.stock ?? 0),
      emoji: '',
    })
    setProdModal({ producto })
  }

  async function reactivarProducto(producto) {
    try {
      await estadoProducto.mutateAsync({ id: producto.id, status: 'active' })
      toast.success(`${producto.name} vuelve a venderse en Punto de Venta.`)
    } catch (error) {
      toast.error(error?.message || 'No se pudo reactivar el producto. Intenta de nuevo.')
    }
  }

  // ── Categorías ───────────────────────────────────────────────────────────
  function abrirCategoria(categoria) {
    if (categoria) {
      setCategoriaForm({ name: categoria.name ?? '', description: categoria.description ?? '', isActive: categoria.isActive !== false })
      setCategoriaModal(categoria)
      return
    }
    setCategoriaForm(CATEGORIA_VACIA)
    setCategoriaModal('nueva')
  }

  async function guardarCategoria() {
    const nombre = categoriaForm.name.trim()
    if (!nombre) {
      toast.error('Escribe el nombre de la categoría.')
      return
    }
    const payload = { name: nombre, description: categoriaForm.description.trim(), isActive: Boolean(categoriaForm.isActive) }
    try {
      if (categoriaModal === 'nueva') {
        await crearCategoria.mutateAsync(payload)
        toast.success(`Categoría «${nombre}» creada.`)
      } else {
        await actualizarCategoria.mutateAsync({ id: categoriaModal.id, payload })
        toast.success('Categoría actualizada.')
      }
      setCategoriaModal(null)
    } catch (error) {
      toast.error(error?.message || 'No se pudo guardar la categoría. Intenta de nuevo.')
    }
  }

  async function cambiarEstadoCategoria(categoria) {
    try {
      await estadoCategoria.mutateAsync({ id: categoria.id, status: !(categoria.isActive !== false) })
      toast.success(categoria.isActive !== false ? `«${categoria.name}» ya no aparece en Punto de Venta.` : `«${categoria.name}» activada.`)
    } catch (error) {
      toast.error(error?.message || 'No se pudo cambiar la categoría. Intenta de nuevo.')
    }
  }

  async function eliminarCategoria(categoria) {
    const cuantos = conteo.get(String(categoria.id)) ?? 0
    if (cuantos > 0) {
      toast.error(`«${categoria.name}» tiene ${cuantos} producto${cuantos === 1 ? '' : 's'}. Muévelos a otra categoría o desactívala en lugar de eliminarla.`)
      return
    }
    if (!window.confirm(`¿Eliminar la categoría «${categoria.name}»? No se puede deshacer.`)) return
    try {
      await borrarCategoria.mutateAsync(categoria.id)
      if (categoriaSel?.id === categoria.id) setCategoriaSel(null)
      toast.success('Categoría eliminada.')
    } catch (error) {
      toast.error(error?.message || 'No se pudo eliminar la categoría. Intenta de nuevo.')
    }
  }

  if (!useApiMode) {
    return <div className={styles.vacio}>El inventario se administra con el servidor conectado.</div>
  }
  if (!puedeVer) {
    return <div className={styles.vacio}>No tienes permiso para ver el inventario. Pídeselo al administrador.</div>
  }

  const tarjetasResumen = [
    { id: 'todos', icono: Boxes, valor: resumen.activos, etiqueta: 'Productos a la venta', tono: 'neutro' },
    { id: 'todos', icono: PackageCheck, valor: resumen.piezas, etiqueta: 'Piezas en stock', tono: 'ok', sinFiltro: true },
    { id: 'bajo', icono: AlertTriangle, valor: resumen.bajos, etiqueta: `Por agotarse (${STOCK_BAJO} o menos)`, tono: 'bajo' },
    { id: 'agotado', icono: PackageX, valor: resumen.agotados, etiqueta: 'Agotados', tono: 'agotado' },
    { id: 'todos', icono: Wallet, valor: money(resumen.valor), etiqueta: 'Valor del stock (a precio de venta)', tono: 'neutro', sinFiltro: true },
  ]

  return (
    <div className={styles.inventario}>
      <div className={styles.encabezado}>
        <p className={styles.intro}>
          Aquí das de alta productos, organizas sus categorías y registras lo que entra al estudio.
          {onIrPuntoDeVenta && <> Para vender, usa <button type="button" className={styles.enlace} onClick={onIrPuntoDeVenta}>Punto de Venta</button>.</>}
        </p>
      </div>

      {/* Resumen: las tarjetas de alerta filtran la lista con un toque */}
      <div className={styles.resumen}>
        {tarjetasResumen.map(({ id, icono, valor, etiqueta, tono, sinFiltro }) => {
          const Icono = icono
          const contenido = (
            <>
              <span className={`${styles.resumenIcono} ${styles[`tono_${tono}`]}`}><Icono size={18} aria-hidden="true" /></span>
              <span className={styles.resumenValor}>{productosQuery.isLoading ? '…' : valor}</span>
              <span className={styles.resumenEtiqueta}>{etiqueta}</span>
            </>
          )
          if (sinFiltro) return <div key={etiqueta} className={styles.resumenTarjeta}>{contenido}</div>
          return (
            <button
              key={etiqueta}
              type="button"
              className={`${styles.resumenTarjeta} ${styles.resumenBoton} ${estado === id && id !== 'todos' ? styles.resumenActiva : ''}`}
              onClick={() => setEstado(estado === id ? 'todos' : id)}
              aria-pressed={estado === id}
            >
              {contenido}
            </button>
          )
        })}
      </div>

      {/* Categorías (mismo formato que El Leñador: buscador, filtro y una fila por categoría) */}
      <section className={styles.panel} aria-labelledby="inv-categorias">
        <div className={styles.panelTitulo}>
          <div>
            <h3 id="inv-categorias">Categorías</h3>
            <p className={`${styles.ayuda} ${styles.catSubtitulo}`}>Las categorías activas aparecen en Punto de Venta.</p>
          </div>
        </div>

        <div className={styles.catToolbar}>
          <label className={`${styles.buscador} ${styles.catBuscador}`}>
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              placeholder="Buscar categoría..."
              aria-label="Buscar categoría"
              value={busquedaCategoria}
              onChange={(event) => setBusquedaCategoria(event.target.value)}
            />
          </label>
          <select
            className={styles.catSelect}
            aria-label="Filtrar categorías"
            value={estadoCategorias}
            onChange={(event) => setEstadoCategorias(event.target.value)}
          >
            <option value="todas">Todas</option>
            <option value="activas">Activas</option>
            <option value="inactivas">Inactivas</option>
          </select>
          {puedeProductos && (
            <button type="button" className={styles.catBotonSecundario} onClick={nuevoProducto}>
              <Plus size={16} aria-hidden="true" /> Nuevo producto
            </button>
          )}
          {puedeCategorias && (
            <button type="button" className={styles.catBotonPrincipal} onClick={() => abrirCategoria(null)}>
              <Plus size={16} aria-hidden="true" /> Nueva categoría
            </button>
          )}
        </div>

        <p className={styles.catPista}>Toca una categoría para ver solo sus productos.</p>

        {categoriasQuery.isLoading && <p className={styles.ayuda}>Cargando categorías…</p>}
        {categoriasQuery.error && (
          <p className={styles.error}>No se pudieron cargar las categorías. <button type="button" className={styles.enlace} onClick={() => categoriasQuery.refetch()}>Reintentar</button></p>
        )}
        {!categoriasQuery.isLoading && !categorias.length && !categoriasQuery.error && (
          <p className={styles.ayuda}>Aún no hay categorías. Crea una (por ejemplo «Bebidas» o «Snacks») para empezar a registrar productos.</p>
        )}
        {!categoriasQuery.isLoading && categorias.length > 0 && !categoriasVisibles.length && (
          <p className={styles.ayuda}>Ninguna categoría coincide con tu búsqueda.</p>
        )}

        <ul className={styles.catLista}>
          {categoriasVisibles.map((categoria) => {
            const elegida = categoriaSel?.id === categoria.id
            const activa = categoria.isActive !== false
            const cuantos = conteo.get(String(categoria.id)) ?? 0
            return (
              <li key={categoria.id} className={`${styles.catFila} ${elegida ? styles.catFilaElegida : ''} ${activa ? '' : styles.catFilaInactiva}`}>
                <button type="button" className={styles.catFiltro} onClick={() => setCategoriaSel(elegida ? null : categoria)} aria-pressed={elegida}>
                  <span className={styles.catNombre}>{categoria.name}</span>
                  <span className={styles.catConteo}>{cuantos} {cuantos === 1 ? 'producto' : 'productos'}</span>
                </button>
                {puedeCategorias ? (
                  <div className={styles.catAcciones}>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={activa}
                      className={styles.catSwitch}
                      onClick={() => cambiarEstadoCategoria(categoria)}
                      aria-label={`${activa ? 'Desactivar' : 'Activar'} categoría ${categoria.name}`}
                      title={activa ? 'Desactivar (deja de aparecer en Punto de Venta)' : 'Activar'}
                    >
                      <span className={styles.catSwitchPista} aria-hidden="true"><span /></span>
                      <span className={styles.catSwitchTexto}>{activa ? 'Activa' : 'Inactiva'}</span>
                    </button>
                    <button type="button" className={styles.catIcono} onClick={() => abrirCategoria(categoria)} aria-label={`Editar categoría ${categoria.name}`} title="Editar">
                      <Pencil size={15} aria-hidden="true" />
                    </button>
                    <button type="button" className={`${styles.catIcono} ${styles.peligro}`} onClick={() => eliminarCategoria(categoria)} aria-label={`Eliminar categoría ${categoria.name}`} title="Eliminar">
                      <X size={15} aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <span className={styles.catSwitchTexto}>{activa ? 'Activa' : 'Inactiva'}</span>
                )}
              </li>
            )
          })}
        </ul>
      </section>

      {/* Productos */}
      <section className={styles.panel} aria-labelledby="inv-productos">
        <div className={styles.panelTitulo}>
          <h3 id="inv-productos">Productos</h3>
          <span className={styles.ayuda} role="status">
            {visibles.length} de {estado === 'inactivo' ? resumen.inactivos : resumen.activos} {estado === 'inactivo' ? 'inactivos' : 'a la venta'}
          </span>
        </div>
        <div className={styles.filtros}>
          <label className={styles.buscador}>
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              value={busqueda}
              onChange={(event) => setBusqueda(event.target.value)}
              placeholder="Buscar producto…"
              aria-label="Buscar producto"
            />
          </label>
          <div className={styles.chips} role="group" aria-label="Filtrar por estado">
            {FILTROS_ESTADO.map((filtro) => (
              <button
                key={filtro.id}
                type="button"
                className={`${styles.chip} ${estado === filtro.id ? styles.chipActivo : ''}`}
                onClick={() => setEstado(filtro.id)}
                aria-pressed={estado === filtro.id}
              >
                {filtro.label}
                {filtro.id === 'inactivo' && resumen.inactivos > 0 ? ` (${resumen.inactivos})` : ''}
              </button>
            ))}
            {categoriaSel && (
              <button type="button" className={`${styles.chip} ${styles.chipActivo}`} onClick={() => setCategoriaSel(null)} aria-label={`Quitar filtro de ${categoriaSel.name}`}>
                {categoriaSel.name} <X size={14} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {productosQuery.isLoading && <p className={styles.ayuda}>Cargando productos…</p>}
        {productosQuery.error && (
          <p className={styles.error}>No se pudieron cargar los productos. <button type="button" className={styles.enlace} onClick={() => productosQuery.refetch()}>Reintentar</button></p>
        )}
        {!productosQuery.isLoading && !productosQuery.error && visibles.length === 0 && (
          <div className={styles.vacio}>
            {productos.length === 0
              ? 'Todavía no hay productos. Usa «Nuevo producto» para dar de alta el primero.'
              : hayFiltros ? 'Ningún producto coincide. Prueba con otro nombre o quita los filtros.' : 'No hay productos a la venta.'}
          </div>
        )}

        <div className={styles.grid}>
          {visibles.map((producto) => {
            const activo = productoActivo(producto)
            const stock = stockDe(producto)
            const nivel = estadoStock(stock)
            return (
              <article key={producto.id} className={`${styles.producto} ${styles[`borde_${activo ? nivel : 'inactivo'}`]}`}>
                <div className={styles.productoCabeza}>
                  <div className={styles.productoTextos}>
                    <h4 className={styles.productoNombre}>{producto.name}</h4>
                    <span className={styles.productoCategoria}>{producto.category || 'Sin categoría'}</span>
                  </div>
                  <span className={styles.productoPrecio}>{money(producto.priceMxn)}</span>
                </div>

                <div className={styles.stock}>
                  <div className={styles.stockLinea}>
                    <span className={`${styles.stockTexto} ${styles[`texto_${activo ? nivel : 'inactivo'}`]}`}>
                      {activo ? textoStock(stock) : 'Inactivo · no se vende'}
                    </span>
                    {activo && nivel !== 'ok' && (
                      <span className={`${styles.etiqueta} ${styles[`etiqueta_${nivel}`]}`}>{nivel === 'agotado' ? 'Reabastecer' : 'Por agotarse'}</span>
                    )}
                  </div>
                  <div className={styles.barra} aria-hidden="true">
                    <span className={styles[`barra_${activo ? nivel : 'inactivo'}`]} style={{ width: `${porcentajeStock(stock)}%` }} />
                  </div>
                </div>

                {puedeProductos && (
                  <div className={styles.productoAcciones}>
                    {activo ? (
                      <>
                        <button type="button" className={styles.accionPrincipal} onClick={() => setRestockModal({ producto })}>
                          <PackagePlus size={16} aria-hidden="true" /> Llegó mercancía
                        </button>
                        <div className={styles.accionesSecundarias}>
                          <button type="button" onClick={() => setAdjustStockModal({ producto })} aria-label={`Corregir conteo de ${producto.name}`} title="Escribe lo que contaste físicamente">
                            Corregir
                          </button>
                          <button type="button" onClick={() => editarProducto(producto)} aria-label={`Editar ${producto.name}`} title="Nombre, precio o categoría">
                            Editar
                          </button>
                          <button type="button" className={styles.peligro} onClick={() => setConfirmarEliminarProd(producto)} aria-label={`Desactivar ${producto.name}`} title="Deja de venderse">
                            Desactivar
                          </button>
                        </div>
                      </>
                    ) : (
                      <button type="button" className={styles.accionPrincipal} onClick={() => reactivarProducto(producto)} disabled={estadoProducto.isPending}>
                        <Power size={16} aria-hidden="true" /> Volver a vender
                      </button>
                    )}
                  </div>
                )}
              </article>
            )
          })}
        </div>
      </section>

      {categoriaModal && createPortal(
        <div className={`${adminStyles.root} ${adminStyles.modalOverlay} ${adminStyles.open}`}>
          <PosEntityModal
            title={categoriaModal === 'nueva' ? 'Nueva categoría' : 'Editar categoría'}
            onClose={() => setCategoriaModal(null)}
            footer={(
              <>
                <button className={`${adminStyles.btn} ${adminStyles.btnGhost}`} type="button" onClick={() => setCategoriaModal(null)}>Cancelar</button>
                <button
                  className={`${adminStyles.btn} ${adminStyles.btnPrimary}`}
                  type="button"
                  onClick={guardarCategoria}
                  disabled={crearCategoria.isPending || actualizarCategoria.isPending}
                >
                  {crearCategoria.isPending || actualizarCategoria.isPending ? 'Guardando…' : 'Guardar'}
                </button>
              </>
            )}
          >
            <div className={adminStyles.formGrid}>
              <div className={adminStyles.formGroup}>
                <label className={adminStyles.formLabel} htmlFor="inv-cat-nombre">Nombre</label>
                <input
                  id="inv-cat-nombre"
                  className={adminStyles.formInput}
                  placeholder="Ej: Bebidas"
                  value={categoriaForm.name}
                  onChange={(event) => setCategoriaForm((actual) => ({ ...actual, name: event.target.value }))}
                  autoFocus
                />
              </div>
              <div className={adminStyles.formGroup}>
                <label className={adminStyles.formLabel} htmlFor="inv-cat-estado">¿Se vende?</label>
                <select
                  id="inv-cat-estado"
                  className={adminStyles.formSelect}
                  value={categoriaForm.isActive ? 'active' : 'inactive'}
                  onChange={(event) => setCategoriaForm((actual) => ({ ...actual, isActive: event.target.value === 'active' }))}
                >
                  <option value="active">Sí, activa</option>
                  <option value="inactive">No, inactiva</option>
                </select>
              </div>
              <div className={`${adminStyles.formGroup} ${adminStyles.formGroupFull}`}>
                <label className={adminStyles.formLabel} htmlFor="inv-cat-descripcion">Descripción (opcional)</label>
                <textarea
                  id="inv-cat-descripcion"
                  className={adminStyles.formInput}
                  rows={3}
                  placeholder="Ej: Aguas, electrolitos y bebidas frías"
                  value={categoriaForm.description}
                  onChange={(event) => setCategoriaForm((actual) => ({ ...actual, description: event.target.value }))}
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
