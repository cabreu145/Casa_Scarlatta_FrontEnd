import { randomUUID } from 'node:crypto'

// Cada build genera una versión nueva: se inyecta en el código (__APP_VERSION__) y se publica en /version.json.
// La app compara ambas para avisar «Actualización disponible» sin que el cliente tenga que cerrar la pestaña.
export function versionPublicada() {
  const version = randomUUID()
  return {
    name: 'version-publicada',
    apply: 'build',
    config() {
      return { define: { __APP_VERSION__: JSON.stringify(version) } }
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version }) })
    },
  }
}
