import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import 'react-hot-toast'

const assignarPaqueteServiceMock = vi.fn()
const createCheckoutPreferenceMock = vi.fn()
const toastError = vi.fn()

vi.mock('react-hot-toast', () => ({
  default: {
    error: (...args) => toastError(...args),
  },
}))

vi.mock('@/services/usuariosService', () => ({
  asignarPaqueteService: (...args) => assignarPaqueteServiceMock(...args),
}))

vi.mock('@/services/paymentsApiService', () => ({
  createCheckoutPreferenceApi: (...args) => createCheckoutPreferenceMock(...args),
}))

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({
    usuario: { id: 3, nombre: 'Cliente Demo' },
    actualizarClasesPaquete: vi.fn(),
    actualizarPerfil: vi.fn(),
  }),
}))

vi.mock('@/stores/usuariosStore', () => ({
  useUsuariosStore: () => ({
    asignarPaquete: vi.fn(),
    asignarPaqueteCompartido: vi.fn(),
  }),
}))

vi.mock('@/services/actividadService', () => ({ logPaqueteVendido: vi.fn() }))

const paquete = { id: 2, nombre: 'Plan', precio: 1500, clases: 8, vigencia: 'Mensual', beneficios: [] }

describe('PagoModal', () => {
  beforeEach(() => {
    vi.resetModules()
    assignarPaqueteServiceMock.mockReset()
    createCheckoutPreferenceMock.mockReset()
    toastError.mockReset()
    sessionStorage.clear()
  })

  test('API mode crea checkout y redirige sin flujo local', async () => {
    vi.stubEnv('VITE_USE_API_AUTH', 'true')
    vi.stubEnv('VITE_USE_API_RESERVATIONS', 'true')
    createCheckoutPreferenceMock.mockResolvedValue({
      checkoutUrl: 'https://checkout.test',
      externalReference: 'ref123',
    })
    const originalLocation = window.location
    Object.defineProperty(window, 'location', {
      writable: true,
      value: { href: 'http://localhost/' },
    })

    const { default: PagoModal } = await import('./PagoModal')
    render(<PagoModal paquete={paquete} onClose={vi.fn()} onSuccess={vi.fn()} />)

    expect(screen.queryByPlaceholderText('1234 5678 9012 3456')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Continuar a Mercado Pago/i })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: /Continuar a Mercado Pago/i }))

    await waitFor(() => {
      expect(createCheckoutPreferenceMock).toHaveBeenCalledWith({ packageId: 2, promotionId: null, beneficiaryUserId: null })
      expect(assignarPaqueteServiceMock).not.toHaveBeenCalled()
      expect(sessionStorage.getItem('last_payment_external_reference')).toBe('ref123')
      const recent = JSON.parse(localStorage.getItem('recent_payment_references') || '[]')
      expect(recent).toHaveLength(1)
      expect(recent[0].externalReference).toBe('ref123')
      expect(recent[0].packageId).toBe(2)
      expect(window.location.href).toBe('https://checkout.test')
    })

    Object.defineProperty(window, 'location', { writable: true, value: originalLocation })
  })

  test('fallback mock mantiene flujo local (sin checkout backend)', async () => {
    vi.stubEnv('VITE_USE_API_AUTH', 'false')
    vi.stubEnv('VITE_USE_API_RESERVATIONS', 'false')

    const { default: PagoModal } = await import('./PagoModal')
    render(<PagoModal paquete={paquete} onClose={vi.fn()} onSuccess={vi.fn()} />)

    await userEvent.click(screen.getByText('Continuar al pago'))
    await userEvent.click(screen.getByRole('button', { name: /Pagar \$1,500 MXN/i }))

    await waitFor(() => {
      expect(screen.getByText((_, node) => String(node?.className || '').includes('errorMsg') && /tarjeta/i.test(node?.textContent || '') && /inv/i.test(node?.textContent || ''))).toBeInTheDocument()
      expect(createCheckoutPreferenceMock).not.toHaveBeenCalled()
    })
  })

  test('mapea PACKAGE_ALREADY_PURCHASED_ONCE con mensaje cliente', async () => {
    vi.stubEnv('VITE_USE_API_AUTH', 'true')
    vi.stubEnv('VITE_USE_API_RESERVATIONS', 'true')
    createCheckoutPreferenceMock.mockRejectedValue({
      code: 'PACKAGE_ALREADY_PURCHASED_ONCE',
      message: 'PACKAGE_ALREADY_PURCHASED_ONCE',
    })

    const { default: PagoModal } = await import('./PagoModal')
    render(<PagoModal paquete={paquete} onClose={vi.fn()} onSuccess={vi.fn()} />)

    await userEvent.click(screen.getByRole('button', { name: /Continuar a Mercado Pago/i }))

    await waitFor(() => {
      expect(toastError).toHaveBeenCalledWith('Este paquete solo puede adquirirse una vez por cliente.')
      expect(screen.getByText(/Este paquete solo puede adquirirse una vez por cliente\./i)).toBeInTheDocument()
    })
  })
})
