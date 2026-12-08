import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const guardarPermisos = vi.fn()
const crearRol = vi.fn()

const PERMISOS = [
  { key: 'pos.sell', module: 'pos', label: 'Vender en POS', description: '', isActive: true },
  { key: 'pos.read', module: 'pos', label: 'Ver POS', description: '', isActive: true },
  { key: 'cash_closings.execute', module: 'cash_closings', label: 'Ejecutar cortes', description: '', isActive: true },
  { key: 'reservations.own.read', module: 'reservations', label: 'Ver reservas propias', description: '', isActive: true },
]

const ROLES = [
  { id: 1, code: 'admin', name: 'Administrador', baseRole: 'admin', isSystem: true, isActive: true },
  { id: 2, code: 'coach', name: 'Coach', baseRole: 'coach', isSystem: true, isActive: true },
  { id: 3, code: 'cliente', name: 'Cliente', baseRole: 'cliente', isSystem: true, isActive: true },
  { id: 4, code: 'cajero_pos', name: 'Cajero POS', baseRole: 'cajero_pos', isSystem: true, isActive: true },
  { id: 5, code: 'gerencia', name: 'Gerencia', baseRole: 'admin', isSystem: false, isActive: false },
]

const DETALLES = {
  2: { id: 2, code: 'coach', permissionKeys: [] },
  4: { id: 4, code: 'cajero_pos', permissionKeys: ['pos.read', 'pos.sell'] },
}

vi.mock('react-hot-toast', () => ({ default: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }))

vi.mock('@/hooks/useApiQueries', () => ({
  useRbacPermissionsQuery: () => ({ data: PERMISOS, isLoading: false, error: null }),
  useRbacRolesQuery: () => ({ data: { items: ROLES, page: 1, pageSize: 100, total: ROLES.length }, isLoading: false, error: null }),
  useRbacRoleDetailQuery: (id) => ({ data: DETALLES[id], isLoading: false, error: null }),
  useRbacUsersQuery: () => ({ data: { items: [{ id: 3, name: 'Caja Demo', email: 'caja@demo.local', roleName: 'Cajero POS', roleCode: 'cajero_pos', status: 'active', permissionOverridesCount: 0 }], page: 1, pageSize: 20, total: 1 }, isLoading: false, error: null }),
  useRbacUserPermissionsQuery: () => ({ data: null, isLoading: false, error: null }),
  useCreateRbacRoleMutation: () => ({ mutateAsync: crearRol, isPending: false }),
  useUpdateRbacRoleMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateRbacRolePermissionsMutation: () => ({ mutateAsync: guardarPermisos, isPending: false }),
  useDeleteRbacRoleMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateRbacUserRoleMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateRbacUserPermissionOverridesMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}))

const TODOS = ['roles.read', 'roles.create', 'roles.update', 'roles.delete', 'roles.assign_permissions']

async function renderSeccion(permissions = TODOS) {
  const { default: RolesPermissionsSection } = await import('./RolesPermissionsSection')
  return render(<RolesPermissionsSection currentUser={{ permissions }} />)
}

describe('RolesPermissionsSection', () => {
  beforeEach(() => {
    guardarPermisos.mockReset()
    crearRol.mockReset()
  })

  it('muestra solo los roles del personal como tarjetas', async () => {
    await renderSeccion()

    const grupo = screen.getByRole('group', { name: 'Rol que quieres editar' })
    expect(within(grupo).getByRole('button', { name: /Coach/ })).toHaveAttribute('aria-pressed', 'true')
    expect(within(grupo).getByRole('button', { name: /Cajero POS/ })).toBeInTheDocument()
    expect(within(grupo).queryByRole('button', { name: /Administrador/ })).not.toBeInTheDocument()
    expect(within(grupo).queryByRole('button', { name: /^Cliente/ })).not.toBeInTheDocument()
    expect(screen.getByText('Roles desactivados (1)')).toBeInTheDocument()
  })

  it('resume permitidos, oculta acciones de cliente y guarda el cambio', async () => {
    const user = userEvent.setup()
    guardarPermisos.mockResolvedValue({})
    await renderSeccion()

    await user.click(screen.getByRole('button', { name: /Cajero POS/ }))
    expect(screen.getByText('2 de 3')).toBeInTheDocument()
    expect(screen.queryByText(/reservas propias/i)).not.toBeInTheDocument()

    const corte = screen.getByRole('checkbox', { name: 'Hacer corte de caja — Cajero POS' })
    expect(corte).not.toBeChecked()
    await user.click(corte)
    expect(corte).toBeChecked()
    expect(screen.getByText('1 cambio sin guardar')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Coach/ })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Guardar cambios de Cajero POS' }))
    expect(guardarPermisos).toHaveBeenCalledWith({ roleId: 4, permissionKeys: ['pos.read', 'pos.sell', 'cash_closings.execute'] })
  })

  it('filtra por búsqueda y por No permitidos', async () => {
    const user = userEvent.setup()
    await renderSeccion()
    await user.click(screen.getByRole('button', { name: /Cajero POS/ }))

    await user.click(screen.getByRole('button', { name: 'No permitidos' }))
    expect(screen.getByRole('checkbox', { name: /Hacer corte de caja/ })).toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { name: /Cobrar en el punto de venta/ })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Todos' }))
    await user.type(screen.getByRole('searchbox', { name: 'Buscar permiso o sección' }), 'cobrar')
    expect(screen.getByRole('checkbox', { name: /Cobrar en el punto de venta/ })).toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { name: /Hacer corte de caja/ })).not.toBeInTheDocument()
  })

  it('sin permiso para asignar, las tarjetas quedan solo de lectura', async () => {
    await renderSeccion(['roles.read'])

    expect(screen.getByText(/Solo puedes ver estos permisos/)).toBeInTheDocument()
    screen.getAllByRole('checkbox').forEach((check) => expect(check).toBeDisabled())
    expect(screen.queryByRole('button', { name: /Crear rol/ })).not.toBeInTheDocument()
  })

  it('crea un rol copiando los permisos del rol elegido', async () => {
    const user = userEvent.setup()
    crearRol.mockResolvedValue({ id: 9 })
    await renderSeccion()
    await user.click(screen.getByRole('button', { name: /Cajero POS/ }))

    await user.click(screen.getByRole('button', { name: /Crear rol/ }))
    await user.type(screen.getByLabelText('Nombre del rol'), 'Recepción')
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Crear rol' }))

    expect(crearRol).toHaveBeenCalledWith(expect.objectContaining({
      code: 'recepcion', name: 'Recepción', baseRole: 'cajero_pos', permissionKeys: ['pos.read', 'pos.sell'],
    }))
  })

  it('usuario sin roles.read ve acceso denegado', async () => {
    await renderSeccion([])
    expect(screen.getByText('No tienes permiso para ver esta sección.')).toBeInTheDocument()
  })

  it('cambia a Personas y su rol', async () => {
    const user = userEvent.setup()
    await renderSeccion()
    await user.click(screen.getByRole('button', { name: 'Personas y su rol' }))
    expect(screen.getByText('Caja Demo')).toBeInTheDocument()
  })
})
