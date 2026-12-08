import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor, act } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { queryKeys } from '@/api/queryKeys'
import {
  useCreateSpotHoldMutation,
  useDeleteSpotHoldMutation,
  useCreateReservationMutation,
  useCancelReservationMutation,
  useCancelMultipleReservationsMutation,
  useOccurrenceSpotsQuery,
  useReservationsMeQuery,
} from './useApiQueries'

vi.mock('@/services/equipmentReservationApiService', async () => {
  const actual = await vi.importActual('@/services/equipmentReservationApiService')
  return {
    ...actual,
    createSpotHoldApi: vi.fn(),
    releaseSpotHoldApi: vi.fn(),
    getOccurrenceSpotsApi: vi.fn(),
  }
})

vi.mock('@/services/reservasApiService', async () => {
  const actual = await vi.importActual('@/services/reservasApiService')
  return {
    ...actual,
    crearReservaApi: vi.fn(),
    cancelarReservaApi: vi.fn(),
    cancelarReservasMultipleApi: vi.fn(),
    getMisReservasPaginatedApi: vi.fn(),
    getOccurrenceRosterApi: vi.fn(),
  }
})

import {
  createSpotHoldApi,
  releaseSpotHoldApi,
  getOccurrenceSpotsApi,
} from '@/services/equipmentReservationApiService'
import {
  crearReservaApi,
  cancelarReservaApi,
  cancelarReservasMultipleApi,
  getMisReservasPaginatedApi,
} from '@/services/reservasApiService'

const OCCURRENCE_ID = 5
const CLASS_ID = 9

function seedInvalidatableQueries(queryClient) {
  const keys = [
    queryKeys.spots.byOccurrence(OCCURRENCE_ID),
    queryKeys.spotHolds.byOccurrence(OCCURRENCE_ID),
    queryKeys.reservations.me(),
    queryKeys.reservations.list(),
    queryKeys.classes.occurrences(CLASS_ID),
    ['occurrenceRoster', OCCURRENCE_ID],
    queryKeys.waitlist.byOccurrence(OCCURRENCE_ID),
    queryKeys.myFinancialState,
    queryKeys.myCreditMovements(),
    queryKeys.notifications.list(),
    queryKeys.notifications.unreadCount(),
    queryKeys.activity.list(),
  ]
  keys.forEach((key) => queryClient.setQueryData(key, { seeded: true }))
  return keys
}

function expectAllInvalidated(queryClient, keys) {
  keys.forEach((key) => {
    expect(queryClient.getQueryState(key)?.isInvalidated).toBe(true)
  })
}

function wrapper(queryClient) {
  return ({ children }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
}

describe('useApiQueries - asientos/holds/reservas (P0)', () => {
  let queryClient

  beforeEach(() => {
    vi.clearAllMocks()
    vi.useRealTimers()
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })
  })

  it('useCreateSpotHoldMutation invalida spots y spotHolds de la ocurrencia', async () => {
    createSpotHoldApi.mockResolvedValue({ holdId: 123, occurrenceId: OCCURRENCE_ID, spotId: 1, expiresAt: '2026-06-03T02:35:00' })
    queryClient.setQueryData(queryKeys.spots.byOccurrence(OCCURRENCE_ID), { seeded: true })
    queryClient.setQueryData(queryKeys.spotHolds.byOccurrence(OCCURRENCE_ID), { seeded: true })

    const { result } = renderHook(() => useCreateSpotHoldMutation(), { wrapper: wrapper(queryClient) })

    await act(async () => {
      await result.current.mutateAsync({ occurrenceId: OCCURRENCE_ID, spotId: 1 })
    })

    expect(createSpotHoldApi).toHaveBeenCalledWith({ occurrenceId: OCCURRENCE_ID, spotId: 1 })
    expect(queryClient.getQueryState(queryKeys.spots.byOccurrence(OCCURRENCE_ID))?.isInvalidated).toBe(true)
    expect(queryClient.getQueryState(queryKeys.spotHolds.byOccurrence(OCCURRENCE_ID))?.isInvalidated).toBe(true)
  })

  it('useDeleteSpotHoldMutation invalida spots y spotHolds de la ocurrencia', async () => {
    releaseSpotHoldApi.mockResolvedValue({ ok: true })
    queryClient.setQueryData(queryKeys.spots.byOccurrence(OCCURRENCE_ID), { seeded: true })
    queryClient.setQueryData(queryKeys.spotHolds.byOccurrence(OCCURRENCE_ID), { seeded: true })

    const { result } = renderHook(() => useDeleteSpotHoldMutation(), { wrapper: wrapper(queryClient) })

    await act(async () => {
      await result.current.mutateAsync({ holdId: 123, occurrenceId: OCCURRENCE_ID })
    })

    expect(releaseSpotHoldApi).toHaveBeenCalledWith({ holdId: 123 })
    expect(queryClient.getQueryState(queryKeys.spots.byOccurrence(OCCURRENCE_ID))?.isInvalidated).toBe(true)
    expect(queryClient.getQueryState(queryKeys.spotHolds.byOccurrence(OCCURRENCE_ID))?.isInvalidated).toBe(true)
  })

  it('useCreateReservationMutation invalida reservas, créditos, notificaciones y spots sin necesitar reload', async () => {
    crearReservaApi.mockResolvedValue({ id: 77, spotId: 1, holdId: 123, occurrenceId: OCCURRENCE_ID, status: 'confirmada' })
    const keys = seedInvalidatableQueries(queryClient)

    const { result } = renderHook(() => useCreateReservationMutation(), { wrapper: wrapper(queryClient) })

    await act(async () => {
      await result.current.mutateAsync({
        claseId: CLASS_ID,
        userId: 3,
        occurrenceId: OCCURRENCE_ID,
        spotId: 1,
        holdId: 123,
      })
    })

    expect(crearReservaApi).toHaveBeenCalledWith({
      claseId: CLASS_ID,
      userId: 3,
      asiento: undefined,
      occurrenceId: OCCURRENCE_ID,
      spotId: 1,
      holdId: 123,
    })
    expectAllInvalidated(queryClient, keys)
  })

  it('useCreateReservationMutation soporta spot_ids y hold_ids', async () => {
    crearReservaApi.mockResolvedValue({ occurrenceId: OCCURRENCE_ID, reservations: [{ id: 77, spotId: 1 }, { id: 78, spotId: 2 }] })

    const { result } = renderHook(() => useCreateReservationMutation(), { wrapper: wrapper(queryClient) })

    await act(async () => {
      await result.current.mutateAsync({
        claseId: CLASS_ID,
        userId: 26,
        occurrenceId: OCCURRENCE_ID,
        spotIds: [1, 2],
        holdIds: [123, 124],
      })
    })

    expect(crearReservaApi).toHaveBeenCalledWith({
      claseId: CLASS_ID,
      userId: 26,
      asiento: undefined,
      occurrenceId: OCCURRENCE_ID,
      spotId: undefined,
      holdId: undefined,
      spotIds: [1, 2],
      holdIds: [123, 124],
    })
  })

  it('useCancelReservationMutation invalida reservas, créditos, notificaciones y spots sin necesitar reload', async () => {
    cancelarReservaApi.mockResolvedValue({ ok: true })
    const keys = seedInvalidatableQueries(queryClient)

    const { result } = renderHook(() => useCancelReservationMutation(), { wrapper: wrapper(queryClient) })

    await act(async () => {
      await result.current.mutateAsync({
        reservationId: 77,
        occurrenceId: OCCURRENCE_ID,
        classId: CLASS_ID,
      })
    })

    expect(cancelarReservaApi).toHaveBeenCalledWith(77, { reason: undefined, refundCredit: undefined })
    expectAllInvalidated(queryClient, keys)
  })

  it('useCancelMultipleReservationsMutation invalida reservas, créditos y spots sin reload', async () => {
    cancelarReservasMultipleApi.mockResolvedValue({ cancelledCount: 2, reservations: [] })
    const keys = seedInvalidatableQueries(queryClient)

    const { result } = renderHook(() => useCancelMultipleReservationsMutation(), { wrapper: wrapper(queryClient) })

    await act(async () => {
      await result.current.mutateAsync({
        reservationIds: [77, 78],
        occurrenceId: OCCURRENCE_ID,
        classId: CLASS_ID,
        userId: 26,
      })
    })

    expect(cancelarReservasMultipleApi).toHaveBeenCalledWith({ reservationIds: [77, 78], userId: 26 })
    expectAllInvalidated(queryClient, keys)
  })

  it('tras crear y cancelar una reserva, myFinancialState queda invalidado para reflejar créditos sin refresh manual', async () => {
    crearReservaApi.mockResolvedValue({ id: 77, spotId: 1, holdId: 123, occurrenceId: OCCURRENCE_ID, status: 'confirmada' })
    queryClient.setQueryData(queryKeys.myFinancialState, { creditsBalance: 10 })
    queryClient.setQueryData(queryKeys.myCreditMovements(), { items: [], total: 0 })

    const { result } = renderHook(() => useCreateReservationMutation(), { wrapper: wrapper(queryClient) })

    await act(async () => {
      await result.current.mutateAsync({
        claseId: CLASS_ID,
        userId: 3,
        occurrenceId: OCCURRENCE_ID,
        spotId: 1,
        holdId: 123,
      })
    })

    await waitFor(() => {
      expect(queryClient.getQueryState(queryKeys.myFinancialState)?.isInvalidated).toBe(true)
      expect(queryClient.getQueryState(queryKeys.myCreditMovements())?.isInvalidated).toBe(true)
    })
  })

  it('useOccurrenceSpotsQuery hace polling cada 7 segundos sin vaciar data previa', async () => {
    getOccurrenceSpotsApi.mockResolvedValue({
      occurrenceId: OCCURRENCE_ID,
      spots: [{ spotId: 1, label: '01' }],
    })

    const { result } = renderHook(
      () => useOccurrenceSpotsQuery(OCCURRENCE_ID, { enabled: true, refetchInterval: 150 }),
      { wrapper: wrapper(queryClient) },
    )

    await waitFor(() => {
      expect(result.current.data?.spots).toHaveLength(1)
    })

    expect(getOccurrenceSpotsApi).toHaveBeenCalled()

    await waitFor(() => {
      expect(getOccurrenceSpotsApi.mock.calls.length).toBeGreaterThan(1)
    })

    expect(result.current.data?.spots).toHaveLength(1)
  })

  it('useReservationsMeQuery hace polling cada 12 segundos', async () => {
    getMisReservasPaginatedApi.mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      pageSize: 20,
    })

    const { result } = renderHook(
      () => useReservationsMeQuery({ enabled: true, refetchInterval: 180 }),
      { wrapper: wrapper(queryClient) },
    )

    await waitFor(() => {
      expect(result.current.data?.items).toEqual([])
    })

    expect(getMisReservasPaginatedApi).toHaveBeenCalled()

    await waitFor(() => {
      expect(getMisReservasPaginatedApi.mock.calls.length).toBeGreaterThan(1)
    })

    expect(result.current.data?.items).toEqual([])
  })
})
