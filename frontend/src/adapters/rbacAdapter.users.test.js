import { describe, expect, it } from 'vitest'
import { mapBackendRbacUserToFrontend, mapBackendUserPermissionsToFrontend } from './rbacAdapter'

describe('rbacAdapter — rol de cada persona', () => {
  it('lee el rol cuando el backend lo manda como objeto', () => {
    const persona = mapBackendRbacUserToFrontend({
      id: 7, name: 'Mali', email: 'mali@demo.local', status: 'active',
      role: { id: 2, code: 'coach', name: 'Coach', baseRole: 'coach' }, permissionOverridesCount: 0,
    })
    expect(persona).toMatchObject({ roleCode: 'coach', roleName: 'Coach', role: 'coach', roleId: 2 })
  })

  it('sigue aceptando el rol como texto', () => {
    expect(mapBackendRbacUserToFrontend({ id: 1, role: 'admin' })).toMatchObject({ roleCode: 'admin' })
  })

  it('permisos de la persona también leen el rol objeto', () => {
    const detalle = mapBackendUserPermissionsToFrontend({ userId: 7, role: { id: 2, code: 'coach', name: 'Coach' } })
    expect(detalle).toMatchObject({ roleCode: 'coach', roleName: 'Coach' })
  })
})
