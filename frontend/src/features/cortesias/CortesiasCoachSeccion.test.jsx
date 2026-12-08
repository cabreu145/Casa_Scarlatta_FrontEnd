import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'

const manana = new Date()
manana.setDate(manana.getDate() + 1)
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

vi.mock('react-hot-toast', () => ({ default: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }))
vi.mock('@/services/reservasApiService', () => ({
  getCortesiaCoachResumenApi: vi.fn(async () => ({ limit: 5, used: 2, remaining: 3 })),
  buscarClientesCortesiaCoachApi: vi.fn(async () => []),
  crearCortesiaCoachApi: vi.fn(),
}))
vi.mock('@/services/coachAgendaApiService', () => ({
  getMyCoachAgendaApi: vi.fn(async () => ({
    occurrences: [
      { occurrenceId: 11, className: 'SLOW', occurrenceDate: iso(manana), startTime: '19:00', capacityMax: 9, capacityCurrent: 6, status: 'programada' },
      { occurrenceId: 12, className: 'STRYDE', occurrenceDate: '2020-01-01', startTime: '07:00', capacityMax: 9, capacityCurrent: 1, status: 'programada' },
    ],
  })),
}))

async function renderSeccion() {
  const { default: CortesiasCoachSeccion } = await import('./CortesiasCoachSeccion')
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={client}><CortesiasCoachSeccion nombreCoach="Mafer" /></QueryClientProvider>)
}

describe('CortesiasCoachSeccion', () => {
  it('muestra cuántas quedan y solo las clases que no han empezado', async () => {
    const user = userEvent.setup()
    await renderSeccion()

    expect(await screen.findByText('3')).toBeInTheDocument()
    expect(screen.getByText(/de 5 disponibles/)).toBeInTheDocument()
    const clase = await screen.findByRole('button', { name: /SLOW/ })
    expect(screen.queryByRole('button', { name: /STRYDE/ })).not.toBeInTheDocument()
    expect(screen.getByText('3 libres')).toBeInTheDocument()

    await user.click(clase)
    expect(screen.getByRole('button', { name: 'Dar cortesía' })).toBeEnabled()
  })
})
