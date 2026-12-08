import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }))
vi.mock('@/services/authPasswordResetApiService', () => ({ changePasswordApi: vi.fn() }))

import { changePasswordApi } from '@/services/authPasswordResetApiService'
import SeguridadCuenta from './SeguridadCuenta'

async function llenar(user, { actual = 'Vieja123', nueva = 'NuevaClave1', confirmar = 'NuevaClave1' } = {}) {
  await user.type(screen.getByLabelText('Contraseña actual'), actual)
  await user.type(screen.getByLabelText('Nueva contraseña'), nueva)
  await user.type(screen.getByLabelText('Repite la nueva contraseña'), confirmar)
}

describe('SeguridadCuenta', () => {
  beforeEach(() => {
    changePasswordApi.mockReset()
    const datos = new Map()
    vi.stubGlobal('localStorage', {
      getItem: (k) => (datos.has(k) ? datos.get(k) : null),
      setItem: (k, v) => datos.set(k, String(v)),
      removeItem: (k) => datos.delete(k),
    })
  })

  it('no deja enviar hasta cumplir los requisitos', async () => {
    const user = userEvent.setup()
    render(<SeguridadCuenta />)
    const boton = screen.getByRole('button', { name: /cambiar contraseña/i })
    expect(boton).toBeDisabled()
    await llenar(user, { confirmar: 'Distinta1' })
    expect(boton).toBeDisabled()
  })

  it('cambia la contraseña y guarda el token nuevo', async () => {
    changePasswordApi.mockResolvedValue({ access_token: 'token-nuevo' })
    const user = userEvent.setup()
    render(<SeguridadCuenta />)
    await llenar(user)
    await user.click(screen.getByRole('button', { name: /cambiar contraseña/i }))
    expect(changePasswordApi).toHaveBeenCalledWith({ currentPassword: 'Vieja123', newPassword: 'NuevaClave1' })
    expect(localStorage.getItem('token')).toBe('token-nuevo')
    expect(screen.getByLabelText('Contraseña actual')).toHaveValue('')
  })

  it('muestra un mensaje claro si la contraseña actual es incorrecta', async () => {
    const error = Object.assign(new Error('x'), { code: 'CURRENT_PASSWORD_INVALID', status: 400 })
    changePasswordApi.mockRejectedValue(error)
    const user = userEvent.setup()
    render(<SeguridadCuenta />)
    await llenar(user)
    await user.click(screen.getByRole('button', { name: /cambiar contraseña/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Tu contraseña actual no es correcta')
  })
})
