// Mensajes claros para los errores de «Roles y permisos» (sin códigos técnicos).
const MENSAJES = {
  ROLE_CODE_ALREADY_EXISTS: 'Ya existe un rol con ese nombre. Usa otro nombre.',
  ROLE_SYSTEM_PROTECTED: 'Los roles Coach y Cajero vienen con el sistema: puedes cambiar sus permisos, pero no desactivarlos.',
  SYSTEM_ROLE_PROTECTED: 'Los roles Coach y Cajero vienen con el sistema: puedes cambiar sus permisos, pero no desactivarlos.',
  LAST_ADMIN_PROTECTED: 'No puedes dejar el estudio sin un administrador activo.',
  PERMISSION_NOT_FOUND: 'Uno de los permisos ya no existe. Recarga la página e intenta de nuevo.',
  USER_NOT_FOUND: 'No encontramos a esa persona. Recarga la página.',
  ROLE_NOT_FOUND: 'Ese rol ya no existe. Recarga la página.',
  INVALID_BASE_ROLE: 'Elige qué panel usa el rol.',
}

export function mensajeErrorRbac(error) {
  const codigo = String(error?.code ?? error?.error ?? error?.message ?? '').trim()
  if (MENSAJES[codigo]) return MENSAJES[codigo]
  if (codigo === '403' || error?.status === 403) return 'No tienes permiso para hacer este cambio.'
  return 'No se pudo guardar. Revisa tu conexión e intenta de nuevo.'
}
