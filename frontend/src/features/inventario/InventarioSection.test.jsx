import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import InventarioSection from './InventarioSection'

const toastError = vi.fn()
const toastSuccess = vi.fn()
const createCategory = vi.fn()
const updateCategory = vi.fn()
const updateCategoryStatus = vi.fn()
const deleteCategory = vi.fn()
const updateProductStatus = vi.fn()
let permisos = []

vi.mock('react-hot-toast', () => ({
  default: { error: (...a) => toastError(...a), success: (...a) => toastSuccess(...a) },
}))
vi.mock('@/stores/authStore', () => ({ useAuthStore: () => ({ usuario: { id: 1, permissions: permisos } }) }))

const productos = [
  { id: 1, name: 'Agua 1 lt', categoryId: 1, category: 'Bebidas', priceMxn: 30, stock: 13, isActive: true, status: 'active' },
  { id: 2, name: 'agua 500ml', categoryId: 1, category: 'Bebidas', priceMxn: 15, stock: 0, isActive: true, status: 'active' },
  { id: 3, name: 'Barrita', categoryId: 2, category: 'Snacks', priceMxn: 25, stock: 3, isActive: true, status: 'active' },
  { id: 4, name: 'Toalla vieja', categoryId: 2, category: 'Snacks', priceMxn: 99, stock: 8, isActive: false, status: 'inactive' },
]
const categorias = [
  { id: 1, name: 'Bebidas', description: '', isActive: true },
  { id: 2, name: 'Snacks', description: '', isActive: true },
  { id: 3, name: 'Ropa', description: '', isActive: true },
]

vi.mock('@/hooks/useApiQueries', () => ({
  usePosProductsQuery: () => ({ data: { items: productos }, isLoading: false, error: null }),
  useProductCategoriesQuery: () => ({ data: { items: categorias }, isLoading: false, error: null }),
  useCreateProductCategoryMutation: () => ({ mutateAsync: createCategory, isPending: false }),
  useUpdateProductCategoryMutation: () => ({ mutateAsync: updateCategory, isPending: false }),
  useUpdateProductCategoryStatusMutation: () => ({ mutateAsync: updateCategoryStatus, isPending: false }),
  useDeleteProductCategoryMutation: () => ({ mutateAsync: deleteCategory, isPending: false }),
  useUpdateProductStatusMutation: () => ({ mutateAsync: updateProductStatus, isPending: false }),
}))

function renderInventario(extra = {}) {
  const props = {
    useApiMode: true,
    isActive: true,
    setProdModal: vi.fn(),
    setProdForm: vi.fn(),
    setRestockModal: vi.fn(),
    setAdjustStockModal: vi.fn(),
    setConfirmarEliminarProd: vi.fn(),
    ...extra,
  }
  render(<InventarioSection {...props} />)
  return props
}

describe('InventarioSection', () => {
  beforeEach(() => {
    permisos = ['pos.products.read', 'pos.products.manage', 'pos.categories.read', 'pos.categories.manage']
    vi.clearAllMocks()
    createCategory.mockResolvedValue({ id: 9 })
    updateProductStatus.mockResolvedValue({ id: 4 })
    deleteCategory.mockResolvedValue({ ok: true })
  })

  test('resumen con alertas y productos urgentes primero', () => {
    renderInventario()
    expect(screen.getByText('Productos a la venta').previousSibling).toHaveTextContent('3')
    expect(screen.getByText('Piezas en stock').previousSibling).toHaveTextContent('16')
    const titulos = screen.getAllByRole('heading', { level: 4 }).map((h) => h.textContent)
    expect(titulos).toEqual(['agua 500ml', 'Barrita', 'Agua 1 lt'])
    expect(screen.getByText('Agotado')).toBeInTheDocument()
    expect(screen.getByText('3 piezas')).toBeInTheDocument()
  })

  test('las tarjetas y la categoría filtran la lista', async () => {
    const user = userEvent.setup()
    renderInventario()
    await user.click(screen.getByRole('button', { name: /^Agotados$/ }))
    expect(screen.getAllByRole('heading', { level: 4 }).map((h) => h.textContent)).toEqual(['agua 500ml'])
    await user.click(screen.getByRole('button', { name: /^Todos$/ }))
    await user.click(screen.getByRole('button', { name: /^Snacks\s*\d/ }))
    expect(screen.getAllByRole('heading', { level: 4 }).map((h) => h.textContent)).toEqual(['Barrita'])
  })

  test('acciones de stock abren los modales del panel', async () => {
    const user = userEvent.setup()
    const props = renderInventario()
    const tarjeta = screen.getByRole('heading', { name: 'Barrita' }).closest('article')
    await user.click(within(tarjeta).getByRole('button', { name: /Llegó mercancía/i }))
    expect(props.setRestockModal).toHaveBeenCalledWith({ producto: expect.objectContaining({ id: 3 }) })
    await user.click(within(tarjeta).getByRole('button', { name: /Corregir conteo/i }))
    expect(props.setAdjustStockModal).toHaveBeenCalledWith({ producto: expect.objectContaining({ id: 3 }) })
    await user.click(within(tarjeta).getByRole('button', { name: /Desactivar/i }))
    expect(props.setConfirmarEliminarProd).toHaveBeenCalledWith(expect.objectContaining({ id: 3 }))
  })

  test('nuevo producto usa la categoría elegida', async () => {
    const user = userEvent.setup()
    const props = renderInventario()
    await user.click(screen.getByRole('button', { name: /^Snacks\s*\d/ }))
    await user.click(screen.getByRole('button', { name: /Nuevo producto/i }))
    expect(props.setProdForm).toHaveBeenCalledWith(expect.objectContaining({ categoryId: 2, categoria: 'Snacks' }))
    expect(props.setProdModal).toHaveBeenCalledWith('nuevo')
  })

  test('inactivos se pueden volver a vender', async () => {
    const user = userEvent.setup()
    renderInventario()
    await user.click(screen.getByRole('button', { name: /Inactivos/i }))
    await user.click(screen.getByRole('button', { name: /Volver a vender/i }))
    expect(updateProductStatus).toHaveBeenCalledWith({ id: 4, status: 'active' })
    expect(toastSuccess).toHaveBeenCalled()
  })

  test('crea categoría y no deja borrar una con productos', async () => {
    const user = userEvent.setup()
    renderInventario()
    await user.click(screen.getByRole('button', { name: /Nueva categoría/i }))
    const dialog = screen.getByRole('dialog', { name: /Nueva categoría/i })
    await user.type(within(dialog).getByLabelText('Nombre'), 'Ropa deportiva')
    await user.click(within(dialog).getByRole('button', { name: /Guardar/i }))
    expect(createCategory).toHaveBeenCalledWith({ name: 'Ropa deportiva', description: '', isActive: true })

    await user.click(screen.getByRole('button', { name: 'Eliminar categoría Bebidas' }))
    expect(deleteCategory).not.toHaveBeenCalled()
    expect(toastError).toHaveBeenCalledWith(expect.stringContaining('tiene 2 productos'))

    vi.spyOn(window, 'confirm').mockReturnValue(true)
    await user.click(screen.getByRole('button', { name: 'Eliminar categoría Ropa' }))
    expect(deleteCategory).toHaveBeenCalledWith(3)
  })

  test('sin permiso de gestión solo consulta', () => {
    permisos = ['pos.products.read']
    renderInventario()
    expect(screen.queryByRole('button', { name: /Nuevo producto/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Llegó mercancía/i })).not.toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 4 }).length).toBe(3)
  })
})
