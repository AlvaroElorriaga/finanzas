// Fechas como texto 'AAAA-MM-DD' y meses como 'AAAA-MM'. Así se comparan y ordenan fácil.

export function today(): string {
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function currentMonth(): string {
  return today().slice(0, 7)
}

export function monthOf(date: string): string {
  return date.slice(0, 7)
}

/** Suma (o resta) meses: addMonths('2026-01', -1) -> '2025-12' */
export function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number)
  const total = y * 12 + (m - 1) + n
  return `${Math.floor(total / 12)}-${pad((total % 12) + 1)}`
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

/** '2026-12' -> 'Diciembre 2026' */
export function monthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number)
  const name = MESES[m - 1]
  return `${name[0].toUpperCase()}${name.slice(1)} ${y}`
}

export function monthShort(month: string): string {
  const m = Number(month.split('-')[1])
  return MESES_CORTOS[m - 1]
}

/** '2026-12-08' -> 'Hoy' / 'Ayer' / 'lun 8 dic' */
export function dayLabel(date: string): string {
  if (date === today()) return 'Hoy'
  const y = new Date()
  y.setDate(y.getDate() - 1)
  const ayer = `${y.getFullYear()}-${pad(y.getMonth() + 1)}-${pad(y.getDate())}`
  if (date === ayer) return 'Ayer'
  const d = new Date(date + 'T12:00:00')
  return d.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })
}

function pad(n: number): string {
  return String(n).padStart(2, '0')
}
