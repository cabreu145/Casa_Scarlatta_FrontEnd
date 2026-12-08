import { describe, expect, it } from 'vitest'
import { buildDesgloseMetodosHTML, fmtMoneySigno } from './reportePDF'

describe('PDF financiero: desglose por método (G3)', () => {
  it('lista solo métodos con dinero y suma el total', () => {
    const html = buildDesgloseMetodosHTML({ cashMxn: 1000, cardMxn: 500.5, transferMxn: 0 })
    expect(html).toContain('Efectivo')
    expect(html).toContain('Tarjeta')
    expect(html).not.toContain('Transferencia')
    expect(html).toContain('$1,500.50')
  })

  it('no muestra el bloque sin datos y nunca imprime $-0.00', () => {
    expect(buildDesgloseMetodosHTML({})).toBe('')
    expect(fmtMoneySigno(-0.004)).toBe('$0.00')
    expect(fmtMoneySigno(-12)).toBe('−$12.00')
  })
})
