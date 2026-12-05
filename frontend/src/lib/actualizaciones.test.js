import { describe, expect, it, vi } from 'vitest'
import { observarActualizaciones } from './actualizaciones'

function entorno(version) {
  const ventana = { navigator: { onLine: true }, setTimeout, clearTimeout, setInterval: () => 1, clearInterval: () => {}, addEventListener: () => {}, removeEventListener: () => {} }
  const documento = { visibilityState: 'visible', addEventListener: () => {}, removeEventListener: () => {} }
  const solicitar = vi.fn(async () => ({ ok: true, headers: { get: () => 'application/json' }, json: async () => ({ version }) }))
  return { ventana, documento, solicitar }
}

describe('observarActualizaciones', () => {
  it('avisa cuando la versión publicada es distinta', async () => {
    const onCambio = vi.fn()
    const detener = observarActualizaciones({ version: 'a', onCambio, ...entorno('b') })
    await vi.waitFor(() => expect(onCambio).toHaveBeenCalledWith(true))
    detener()
  })

  it('no avisa si la versión es la misma', async () => {
    const onCambio = vi.fn()
    const detener = observarActualizaciones({ version: 'a', onCambio, ...entorno('a') })
    await vi.waitFor(() => expect(onCambio).toHaveBeenCalledWith(false))
    detener()
  })
})
