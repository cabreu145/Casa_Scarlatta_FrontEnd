/** true si el tutorial con esa clave ya se vio (o si no hay localStorage, para no insistir). */
export function tourYaVisto(storageKey) {
  try {
    return localStorage.getItem(storageKey) === 'visto'
  } catch {
    return true
  }
}
