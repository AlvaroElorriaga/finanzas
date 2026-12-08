// Modo privado: oculta (difumina) todas las cifras de dinero.
// Se guarda en este dispositivo y se aplica poniendo la clase "privacy" en <html>.
export function isPrivate(): boolean {
  try {
    return localStorage.getItem('privacy') === '1'
  } catch {
    return false
  }
}

export function applyPrivacy(on: boolean = isPrivate()) {
  document.documentElement.classList.toggle('privacy', on)
}

export function setPrivate(on: boolean) {
  try {
    localStorage.setItem('privacy', on ? '1' : '0')
  } catch {
    /* sin almacenamiento: solo en esta sesión */
  }
  applyPrivacy(on)
}
