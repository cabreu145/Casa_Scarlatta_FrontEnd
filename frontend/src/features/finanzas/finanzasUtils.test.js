import { describe, expect, it } from 'vitest'
import {
  chipsMetodos,
  claveMetodo,
  dineroConSigno,
  filasConProporcion,
  filtrarPorMetodo,
  inicialDia,
  nombreDia,
  resumenSerie,
  serieDiaria,
} from './finanzasUtils'

describe('finanzasUtils', () => {
  it('agrupa métodos en chips con conteo y filtra', () => {
    const rows = [
      { metodoPago: 'cash', monto: 100 },
      { metodoPago: 'card', monto: 200 },
      { metodoPago: 'cash', monto: -30 },
      { metodoPago: 'mercado_pago', monto: 50 },
    ]
    const chips = chipsMetodos(rows)
    expect(chips.map((c) => [c.id, c.count])).toEqual([['cash', 2], ['card', 1], ['mercadoPago', 1]])
    expect(filtrarPorMetodo(rows, 'cash')).toHaveLength(2)
    expect(filtrarPorMetodo(rows, null)).toHaveLength(4)
    expect(claveMetodo('MercadoPago')).toBe('mercadoPago')
  })

  it('rellena días en $0 hasta 62 días y ordena del más antiguo', () => {
    const serie = serieDiaria(
      [{ label: '2026-11-03', salesTotalMxn: 300, expensesTotalMxn: 50, salesCount: 2 }, { label: '2026-11-01', salesTotalMxn: 100 }],
      '2026-11-01',
      '2026-11-04',
    )
    expect(serie.map((d) => d.fecha)).toEqual(['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-04'])
    expect(serie[2].quedoMxn).toBe(250)
    const larga = serieDiaria([{ label: '2026-01-05', salesTotalMxn: 1 }], '2026-01-01', '2026-03-31')
    expect(larga).toHaveLength(1)
  })

  it('resume total, promedio por día con venta y mejor día', () => {
    const r = resumenSerie(serieDiaria([
      { label: '2026-11-01', salesTotalMxn: 100 },
      { label: '2026-11-02', salesTotalMxn: 0 },
      { label: '2026-11-03', salesTotalMxn: 300 },
    ]))
    expect(r.total).toBe(400)
    expect(r.promedio).toBe(200)
    expect(r.mejor.fecha).toBe('2026-11-03')
  })

  it('nombra días y nunca imprime $-0.00', () => {
    expect(nombreDia('2026-11-07')).toBe('Sábado 7 de noviembre')
    expect(inicialDia('2026-11-07')).toBe('S')
    expect(dineroConSigno(-0.001)).toBe('$0.00')
    expect(dineroConSigno(-35)).toBe('−$35.00')
    expect(dineroConSigno(10, { conMas: true })).toBe('+$10.00')
  })
})

describe('detalle de ventas en cortes', async () => {
  const { describirVenta, clienteVenta } = await import('./finanzasUtils')
  it('describe productos con cantidad y cliente de mostrador', () => {
    expect(describirVenta({ items: [{ name: 'Agua 500ml', quantity: 2 }, { name: 'Paquete 5 clases', quantity: 1 }] })).toBe('Agua 500ml ×2, Paquete 5 clases')
    expect(describirVenta({ items: [] })).toBe('Sin detalle de productos')
    expect(clienteVenta({})).toBe('Mostrador (sin cliente)')
    expect(clienteVenta({ customerName: 'Ana' })).toBe('Ana')
  })
})

describe('filasConProporcion', () => {
  it('oculta montos en $0, ordena y calcula porcentajes', () => {
    const filas = filasConProporcion([
      { etiqueta: 'Otro', monto: 0 },
      { etiqueta: 'Tarjeta', monto: 250 },
      { etiqueta: 'Efectivo', monto: 750 },
    ])
    expect(filas.map((f) => [f.etiqueta, f.porcentaje])).toEqual([['Efectivo', 75], ['Tarjeta', 25]])
    expect(filasConProporcion([{ etiqueta: 'Otro', monto: 0 }])).toEqual([])
  })
})
