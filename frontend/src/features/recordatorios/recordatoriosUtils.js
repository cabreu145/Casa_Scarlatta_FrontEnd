// Recordatorios manuales por WhatsApp: el mensaje se arma aquí y se abre en WhatsApp; el sistema no envía nada.

export const VARIABLES_RECORDATORIO = [
  { key: 'nombre', label: 'Nombre del cliente' },
  { key: 'clase', label: 'Clase' },
  { key: 'fecha', label: 'Fecha de la clase' },
  { key: 'hora', label: 'Hora' },
  { key: 'coach', label: 'Coach' },
  { key: 'lugar', label: 'Lugar / equipo' },
  { key: 'creditos', label: 'Créditos disponibles' },
  { key: 'vence', label: 'Vencimiento del paquete' },
]

const VARIABLE_KEYS = new Set(VARIABLES_RECORDATORIO.map((item) => item.key))

function primerNombre(nombre) {
  return String(nombre ?? '').trim().split(/\s+/)[0] || ''
}

function fechaLarga(value) {
  if (!value) return ''
  const raw = String(value)
  const date = raw.length === 10 ? new Date(`${raw}T00:00:00`) : new Date(raw)
  if (Number.isNaN(date.getTime())) return raw
  return date.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' })
}

/** Datos de la persona → valores de las variables de la plantilla. */
export function valoresDestinatario(persona = {}) {
  return {
    nombre: primerNombre(persona.name),
    clase: persona.className ?? '',
    fecha: fechaLarga(persona.date),
    hora: persona.time ?? '',
    coach: persona.coach ?? '',
    lugar: persona.spot ?? '',
    creditos: persona.creditsBalance === null || persona.creditsBalance === undefined ? '' : String(persona.creditsBalance),
    vence: fechaLarga(persona.expiresAt),
  }
}

/** Reemplaza {variable} por su valor. Las variables sin valor quedan vacías. */
export function renderPlantilla(body, valores = {}) {
  return String(body ?? '')
    .replace(/\{(\w+)\}/g, (match, key) => (VARIABLE_KEYS.has(key) ? String(valores[key] ?? '') : match))
    .replace(/[ \t]{2,}/g, ' ')
    .trim()
}

/** Revisa la plantilla: variables desconocidas o que quedarían vacías para esta persona. */
export function revisarMensaje(body, valores = {}) {
  const avisos = []
  const usadas = [...String(body ?? '').matchAll(/\{(\w+)\}/g)].map((match) => match[1])
  usadas.forEach((key) => {
    if (!VARIABLE_KEYS.has(key)) avisos.push(`La variable {${key}} no existe.`)
    else if (!String(valores[key] ?? '').trim()) avisos.push(`{${key}} está vacío para esta persona.`)
  })
  if (!String(body ?? '').trim()) avisos.push('El mensaje está vacío.')
  return [...new Set(avisos)]
}

/** Teléfono mexicano a formato internacional para WhatsApp (52 + 10 dígitos). Null si no es válido. */
export function telefonoWhatsApp(phone) {
  let digits = String(phone ?? '').replace(/\D/g, '')
  if (digits.startsWith('521') && digits.length === 13) digits = `52${digits.slice(3)}`
  if (digits.length === 10) digits = `52${digits}`
  if (digits.length !== 12 || !digits.startsWith('52')) return null
  return digits
}

export function buildWhatsAppLink(phone, mensaje) {
  const numero = telefonoWhatsApp(phone)
  if (!numero) return null
  return `https://wa.me/${numero}?text=${encodeURIComponent(String(mensaje ?? ''))}`
}
