import { useState } from 'react'
import toast from 'react-hot-toast'
import { CircleHelp, Lightbulb, ShieldCheck } from 'lucide-react'
import {
  useRbacPermissionsQuery,
  useRbacRolesQuery,
  useRbacUserPermissionsQuery,
  useRbacUsersQuery,
  useUpdateRbacUserPermissionOverridesMutation,
  useUpdateRbacUserRoleMutation,
} from '@/hooks/useApiQueries'
import { hasPermission } from '@/auth/permissions'
import PermisosPorRol from './PermisosPorRol'
import UserPermissionsDrawer from './UserPermissionsDrawer'
import UsersRoleTable from './UsersRoleTable'
import { mensajeErrorRbac } from './erroresRbac'
import styles from './RolesAccesos.module.css'

const VISTAS = [
  { id: 'roles', label: 'Permisos por rol' },
  { id: 'personas', label: 'Personas y su rol' },
]

export default function RolesPermissionsSection({ currentUser = null }) {
  const [vista, setVista] = useState('roles')
  const [usersPage, setUsersPage] = useState(1)
  const [usersSearch, setUsersSearch] = useState('')
  const [usersRoleFilter, setUsersRoleFilter] = useState('all')
  const [usersStatus, setUsersStatus] = useState('all')
  const [selectedUser, setSelectedUser] = useState(null)

  const canReadRoles = hasPermission(currentUser, 'roles.read')
  const puede = {
    crearRoles: hasPermission(currentUser, 'roles.create'),
    editarRoles: hasPermission(currentUser, 'roles.update'),
    desactivarRoles: hasPermission(currentUser, 'roles.delete'),
    asignarPermisos: hasPermission(currentUser, 'roles.assign_permissions'),
  }
  const canAssignUserRole = hasPermission(currentUser, 'users.assign_role')
  const canManageUserOverrides = hasPermission(currentUser, 'users.permission_overrides')

  const permissionsQuery = useRbacPermissionsQuery({ enabled: canReadRoles })
  const rolesQuery = useRbacRolesQuery({ page: 1, pageSize: 100, enabled: canReadRoles })
  const usersQuery = useRbacUsersQuery({
    page: usersPage,
    pageSize: 20,
    search: usersSearch,
    role: usersRoleFilter === 'all' ? undefined : usersRoleFilter,
    status: usersStatus === 'all' ? undefined : usersStatus,
    enabled: canReadRoles && vista === 'personas',
  })
  const userPermissionsQuery = useRbacUserPermissionsQuery(selectedUser?.id, {
    enabled: canReadRoles && Boolean(selectedUser?.id),
  })

  const updateUserRoleMutation = useUpdateRbacUserRoleMutation()
  const updateOverridesMutation = useUpdateRbacUserPermissionOverridesMutation()

  const roles = rolesQuery.data?.items ?? []
  const permissions = permissionsQuery.data ?? []

  async function handleChangeUserRole(user, roleCode) {
    try {
      await updateUserRoleMutation.mutateAsync({ userId: user.id, payload: { roleCode } })
      toast.success(`Rol de ${user.name || 'la persona'} actualizado.`)
    } catch (error) {
      toast.error(mensajeErrorRbac(error))
    }
  }

  async function handleSaveOverrides(overrides) {
    if (!selectedUser?.id) return
    try {
      await updateOverridesMutation.mutateAsync({ userId: selectedUser.id, overrides })
      toast.success('Permisos individuales guardados.')
    } catch (error) {
      toast.error(mensajeErrorRbac(error))
    }
  }

  if (!canReadRoles) {
    return (
      <section className={styles.root} aria-label="Roles y permisos">
        <div className={styles.vacio}><p>No tienes permiso para ver esta sección.</p></div>
      </section>
    )
  }

  const errorCatalogo = rolesQuery.error || permissionsQuery.error
    ? 'No se pudieron cargar los roles y permisos. Revisa tu conexión.'
    : ''

  return (
    <section className={styles.root} aria-label="Roles y permisos">
      <header className={styles.header}>
        <span className={styles.headerIcono} aria-hidden="true"><ShieldCheck size={24} /></span>
        <div>
          <h2>Roles y permisos</h2>
          <p>Decide qué puede hacer cada rol del personal. Los cambios solo se aplican cuando pulsas «Guardar».</p>
        </div>
      </header>

      <details className={styles.ayuda}>
        <summary><CircleHelp size={18} aria-hidden="true" />¿Cómo funcionan los permisos?</summary>
        <ul>
          <li><strong>Administrador tiene todos los accesos</strong> y no se edita aquí.</li>
          <li>Los permisos se dan al <strong>rol</strong>, no a una persona: todos los coaches comparten la misma configuración.</li>
          <li>Cada tarjeta es una acción: <strong>activada = permitido</strong>, apagada = no permitido. Tócala para cambiarla y luego pulsa «Guardar».</li>
          <li>Las acciones marcadas <strong>«Dar con cuidado»</strong> tocan dinero, cuentas o accesos de otras personas.</li>
          <li>Para cambiar el rol de alguien o darle un permiso solo a esa persona, ve a <strong>«Personas y su rol»</strong>.</li>
        </ul>
        <div className={styles.ejemplo}>
          <Lightbulb size={18} aria-hidden="true" />
          <p><strong>Ejemplo: que recepción pueda hacer el corte de caja.</strong> Elige «Cajero POS», busca «corte», activa «Hacer corte de caja» y pulsa «Guardar». Si solo una persona debe poder hacerlo, déjalo apagado aquí y dáselo en «Personas y su rol».</p>
        </div>
      </details>

      <div className={styles.vistas} role="group" aria-label="Qué quieres revisar">
        {VISTAS.map((v) => (
          <button key={v.id} type="button" aria-pressed={vista === v.id} onClick={() => setVista(v.id)}>{v.label}</button>
        ))}
      </div>

      {vista === 'roles' && (
        <PermisosPorRol
          roles={roles}
          permisos={permissions}
          cargandoRoles={rolesQuery.isLoading || permissionsQuery.isLoading}
          errorRoles={errorCatalogo}
          onRecargar={() => { rolesQuery.refetch?.(); permissionsQuery.refetch?.() }}
          puede={puede}
        />
      )}

      {vista === 'personas' && (
        <UsersRoleTable
          users={usersQuery.data?.items ?? []}
          roles={roles}
          isLoading={usersQuery.isLoading}
          error={usersQuery.error ? 'No se pudo cargar la lista de personas. Revisa tu conexión.' : ''}
          page={usersQuery.data?.page ?? usersPage}
          total={usersQuery.data?.total ?? 0}
          pageSize={usersQuery.data?.pageSize ?? 20}
          search={usersSearch}
          role={usersRoleFilter}
          status={usersStatus}
          setSearch={(value) => { setUsersSearch(value); setUsersPage(1) }}
          setRole={(value) => { setUsersRoleFilter(value); setUsersPage(1) }}
          setStatus={(value) => { setUsersStatus(value); setUsersPage(1) }}
          onPageChange={setUsersPage}
          onChangeRole={handleChangeUserRole}
          onViewPermissions={setSelectedUser}
          canAssignRole={canAssignUserRole}
          canViewPermissions={canReadRoles}
        />
      )}

      <UserPermissionsDrawer
        open={Boolean(selectedUser)}
        user={selectedUser}
        permissionsDetail={userPermissionsQuery.data}
        permissionsCatalog={permissions}
        isLoading={userPermissionsQuery.isLoading}
        isSaving={updateOverridesMutation.isPending}
        canManage={canManageUserOverrides}
        onClose={() => setSelectedUser(null)}
        onSave={handleSaveOverrides}
      />
    </section>
  )
}
