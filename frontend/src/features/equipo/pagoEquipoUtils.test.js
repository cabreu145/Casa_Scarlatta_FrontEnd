import { describe, expect, it } from 'vitest'
import {
  etiquetaQuincena,
  montoEscrito,
  quincenaAnterior,
  quincenaDe,
  quincenaPagable,
  quincenaSiguiente,
  resumenPago,
} from './pagoEquipoUtils'

describe('quincenas', () => {
  it('calcula la quincena de una fecha', () => {
    expect(quincenaDe('2026-11-03')).toEqual({ from: '2026-11-01', to: '2026-11-15' })
    expect(quincenaDe('2026-11-16')).toEqual({ from: '2026-11-16', to: '2026-11-30' })
    expect(quincenaDe('2028-02-20')).toEqual({ from: '2028-02-16', to: '2028-02-29' })
  })

  it('navega entre quincenas cruzando meses y años', () => {
    expect(quincenaAnterior({ from: '2026-12-01', to: '2026-12-15' })).toEqual({ from: '2026-11-16', to: '2026-11-30' })
    expect(quincenaSiguiente({ from: '2026-12-16', to: '2026-12-31' })).toEqual({ from: '2027-01-01', to: '2027-01-15' })
  })

  it('arma la etiqueta y sabe si ya se puede pagar', () => {
    expect(etiquetaQuincena({ from: '2026-11-16', to: '2026-11-30' })).toBe('16 al 30 de noviembre de 2026')
    expect(quincenaPagable({ from: '2026-12-01', to: '2026-12-15' }, '2026-12-04')).toBe(false)
    expect(quincenaPagable({ from: '2026-12-01', to: '2026-12-15' }, '2026-12-15')).toBe(true)
  })
})

describe('montoEscrito', () => {
  it('entiende comas, signo de pesos y negativos', () => {
    expect(montoEscrito('4,000')).toBe(4000)
    expect(montoEscrito('$3 500.50')).toBe(3500.5)
    expect(montoEscrito('-200')).toBe(-200)
    expect(montoEscrito('abc')).toBeNull()
    expect(montoEscrito('')).toBeNull()
    expect(montoEscrito('1.234')).toBeNull()
  })
})

describe('resumenPago', () => {
  it('recepción: sueldo + ajuste con motivo', () => {
    expect(resumenPago({ kind: 'reception', salary: '4000', adjustment: '-200', adjustmentReason: 'Faltó un día' })).toMatchObject({ total: 3800, error: null })
    expect(resumenPago({ kind: 'reception', salary: '' }).error).toMatch(/sueldo/)
    expect(resumenPago({ kind: 'reception', salary: '4000', adjustment: '-200' }).error).toMatch(/motivo/)
  })

  it('coach: monto de clases y total positivo', () => {
    expect(resumenPago({ kind: 'coach', classesPayMxn: 1500 })).toMatchObject({ total: 1500, error: null })
    expect(resumenPago({ kind: 'coach', classesPayMxn: 100, adjustment: '-100', adjustmentReason: 'Descuento' }).error).toMatch(/mayor a \$0/)
  })
})
