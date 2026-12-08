import { ENDPOINTS } from '@/constants/api'
import { httpPost } from '@/lib/http'

export async function requestPasswordResetApi(email) {
  return httpPost(ENDPOINTS.resetPasswordRequest, { email: String(email ?? '').trim() })
}

export async function confirmPasswordResetApi({ token, newPassword }) {
  return httpPost(ENDPOINTS.resetPasswordConfirm, {
    token: String(token ?? '').trim(),
    new_password: String(newPassword ?? ''),
  })
}

/** Cambia la contrasena del usuario actual. Devuelve tokens nuevos para este dispositivo. */
export async function changePasswordApi({ currentPassword, newPassword }) {
  return httpPost(ENDPOINTS.changePassword, {
    current_password: String(currentPassword ?? ''),
    new_password: String(newPassword ?? ''),
  })
}
