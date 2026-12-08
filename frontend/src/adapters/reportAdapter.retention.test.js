import { describe, expect, test } from 'vitest'
import { mapBackendClientRetentionReportToFrontend } from './reportAdapter'

describe('mapBackendClientRetentionReportToFrontend', () => {
  test('solo deja recurrentes activos con más de 2 compras de paquete', () => {
    const report = mapBackendClientRetentionReportToFrontend({
      risk_threshold_days: 45,
      summary: {
        clients_with_package_purchase: 5,
        recurring_clients: 1,
        recurrence_rate_pct: 20,
        at_risk_clients: 1,
        frequent_clients: 2,
        occasional_clients: 3,
        min_purchases: 3,
      },
      detail: [
        { user_id: 1, name: 'Frecuente', email: 'a@x.mx', purchases_count: 5, status: 'recurrente' },
        // Respuesta de una versión vieja del backend: estos no deben aparecer.
        { user_id: 2, name: 'Se fue', email: 'b@x.mx', purchases_count: 3, status: 'en_riesgo' },
        { user_id: 3, name: 'Dos compras', email: 'c@x.mx', purchases_count: 2, status: 'recurrente' },
        { user_id: 4, name: 'Nuevo', email: 'd@x.mx', purchases_count: 1, status: 'nuevo' },
      ],
    })

    expect(report.detail.map((row) => row.name)).toEqual(['Frecuente'])
    expect(report.summary.minPurchases).toBe(3)
    expect(report.summary.occasionalClients).toBe(3)
    expect(report.summary.frequentClients).toBe(2)
  })
})
