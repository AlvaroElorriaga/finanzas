// Tema de color: oscuro (por defecto), claro o según el sistema. Se guarda en este dispositivo.
export type Theme = 'dark' | 'light' | 'system'

export function getTheme(): Theme {
  try {
    return (localStorage.getItem('theme') as Theme) || 'dark'
  } catch {
    return 'dark'
  }
}

export function applyTheme(t: Theme = getTheme()) {
  const light = t === 'light' || (t === 'system' && window.matchMedia('(prefers-color-scheme: light)').matches)
  document.documentElement.dataset.theme = light ? 'light' : 'dark'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? '#f4f5f7' : '#0b0c0f')
}

export function setTheme(t: Theme) {
  try {
    localStorage.setItem('theme', t)
  } catch {
    /* sin almacenamiento: se aplica solo en esta sesión */
  }
  applyTheme(t)
}

// Si el tema es "sistema", reaccionar cuando el iPhone cambie de claro a oscuro
window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => applyTheme())
