// Utilidades para dinero. Internamente todo va en céntimos (enteros).

const fmt = new Intl.NumberFormat('es-ES', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  useGrouping: 'always', // 1.234,56 € (por defecto en español no separa los miles hasta 10.000)
})

/** 123456 -> "1.234,56 €" */
export function eur(cents: number): string {
  return fmt.format(cents / 100)
}

/** Igual que eur() pero con signo + delante si es positivo */
export function eurSigned(cents: number): string {
  return (cents > 0 ? '+' : '') + eur(cents)
}

/**
 * Convierte texto escrito por el usuario (o enviado por Atajos) en céntimos.
 * Acepta "12,34", "12.34", "1.234,56 €", "-3,5", "€12.34".
 * Devuelve null si no es un número válido.
 */
export function parseEuros(text: string): number | null {
  if (!text) return null
  let s = text.replace(/[^\d.,-]/g, '') // quita €, espacios, letras
  if (!s || s === '-') return null
  const lastComma = s.lastIndexOf(',')
  const lastDot = s.lastIndexOf('.')
  if (lastComma > -1 && lastDot > -1) {
    // El último separador es el decimal; el otro es de miles
    if (lastComma > lastDot) s = s.replace(/\./g, '').replace(',', '.')
    else s = s.replace(/,/g, '')
  } else if (lastComma > -1) {
    s = s.replace(',', '.')
  } else if (lastDot > -1) {
    // "1.234" (miles) vs "12.34" (decimal): si hay exactamente 3 cifras tras el punto
    // y más de un punto, son miles; con un solo punto lo tratamos como decimal.
    const parts = s.split('.')
    if (parts.length > 2) s = parts.join('')
  }
  const n = Number(s)
  if (!Number.isFinite(n)) return null
  return Math.round(n * 100)
}

/** Céntimos -> texto editable "12,34" */
export function toInput(cents: number): string {
  return (cents / 100).toFixed(2).replace('.', ',')
}

/** Porcentaje bonito: 0.256 -> "26 %" */
export function pct(x: number): string {
  if (!Number.isFinite(x)) return '—'
  return `${Math.round(x * 100)} %`
}
