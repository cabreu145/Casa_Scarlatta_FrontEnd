export function observarActualizaciones({ version, onCambio, ventana = window, documento = document, solicitar = fetch }) {
  let detenido = false
  let consultando = false
  let controlador
  let ultimaConsulta = 0

  const comprobar = async () => {
    if (detenido || consultando || documento.visibilityState !== 'visible' || ventana.navigator.onLine === false) return
    if (Date.now() - ultimaConsulta < 30000) return
    ultimaConsulta = Date.now()
    consultando = true
    controlador = new AbortController()
    const espera = ventana.setTimeout(() => controlador.abort(), 10000)
    try {
      const respuesta = await solicitar('/version.json', { cache: 'no-store', signal: controlador.signal })
      if (!respuesta.ok || !respuesta.headers.get('content-type')?.includes('application/json')) return
      const datos = await respuesta.json()
      if (!detenido && typeof datos.version === 'string' && datos.version.trim()) {
        onCambio(datos.version !== version)
      }
    } catch {
      // Una conexión interrumpida se vuelve a comprobar en el siguiente intervalo.
    } finally {
      ventana.clearTimeout(espera)
      consultando = false
    }
  }

  const intervalo = ventana.setInterval(comprobar, 60000)
  documento.addEventListener('visibilitychange', comprobar)
  ventana.addEventListener('online', comprobar)
  ventana.addEventListener('focus', comprobar)
  comprobar()
  return () => {
    detenido = true
    controlador?.abort()
    ventana.clearInterval(intervalo)
    documento.removeEventListener('visibilitychange', comprobar)
    ventana.removeEventListener('online', comprobar)
    ventana.removeEventListener('focus', comprobar)
  }
}
