import { describe, expect, it } from 'vitest'
import { buildWhatsAppLink, renderPlantilla, revisarMensaje, telefonoWhatsApp, valoresDestinatario } from './recordatoriosUtils'

describe('recordatorios', () => {
  const persona = { name: 'Ana López', className: 'Barre', date: '2026-12-05', time: '08:00', coach: 'Sofía' }

  it('reemplaza variables con el primer nombre y datos de la clase', () => {
    const texto = renderPlantilla('Hola {nombre}, te esperamos en {clase} a las {hora} con {coach}.', valoresDestinatario(persona))
    expect(texto).toBe('Hola Ana, te esperamos en Barre a las 08:00 con Sofía.')
  })

  it('avisa de variables vacías o desconocidas', () => {
    const avisos = revisarMensaje('Hola {nombre} {lugar} {foo}', valoresDestinatario(persona))
    expect(avisos).toContain('{lugar} está vacío para esta persona.')
    expect(avisos).toContain('La variable {foo} no existe.')
  })

  it('normaliza teléfonos de México y arma el enlace', () => {
    expect(telefonoWhatsApp('999 123 4567')).toBe('529991234567')
    expect(telefonoWhatsApp('+52 1 999 123 4567')).toBe('529991234567')
    expect(telefonoWhatsApp('12345')).toBeNull()
    expect(buildWhatsAppLink('9991234567', 'Hola Ana')).toBe('https://wa.me/529991234567?text=Hola%20Ana')
    expect(buildWhatsAppLink('', 'Hola')).toBeNull()
  })
})
