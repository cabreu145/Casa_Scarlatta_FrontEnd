import { ENDPOINTS } from '@/constants/api'
import { httpGet, httpPut } from '@/lib/http'

// Reglas del estudio guardadas en el servidor (GET/PUT /configuracion).
export const STUDIO_DEFAULTS = {
  horasCancelacion: 6,
  maxListaEspera: 10,
  cortesiasCoachMes: 5,
}

function mapStudioConfig(payload = {}) {
  const value = payload?.valueJson ?? payload?.value_json ?? payload ?? {}
  return {
    raw: value,
    horasCancelacion: Number(value.horasCancelacion ?? value.horas_cancelacion ?? STUDIO_DEFAULTS.horasCancelacion),
    maxListaEspera: Number(value.maxListaEspera ?? value.max_lista_espera ?? STUDIO_DEFAULTS.maxListaEspera),
    cortesiasCoachMes: Number(value.cortesiasCoachMes ?? value.cortesias_coach_mes ?? STUDIO_DEFAULTS.cortesiasCoachMes),
  }
}

export async function getStudioConfigApi() {
  return mapStudioConfig(await httpGet(ENDPOINTS.configuracionEstudio))
}

/** Guarda solo lo que cambió, conservando el resto de la configuración del estudio. */
export async function updateStudioConfigApi(changes = {}) {
  const current = await getStudioConfigApi()
  const body = {
    timezone: 'America/Merida',
    capacidadDefault: 20,
    ...current.raw,
    ...changes,
  }
  return mapStudioConfig(await httpPut(ENDPOINTS.configuracionEstudio, body))
}
