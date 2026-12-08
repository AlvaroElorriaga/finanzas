// Tipos de datos de la app. Todos los importes se guardan en CÉNTIMOS (números enteros)
// para evitar errores de redondeo: 12,34 € se guarda como 1234.

export type AccountType = 'diario' | 'efectivo' | 'colchon' | 'inversion' | 'tricount'

export interface Account {
  id: string
  name: string
  type: AccountType
  initial: number // saldo inicial en céntimos
  archived: boolean
  order: number
  cards: string[] // nombres de tarjetas de Wallet asociadas (para Apple Pay)
}

export type CategoryKind = 'expense' | 'income'

// Categorías "de sistema": las usa la app para apuntes automáticos (cuadrar saldo)
export type SystemCategory = 'intereses' | 'otros_ingreso' | 'comisiones' | 'efectivo' | 'ajustes'

export interface Category {
  id: string
  name: string
  kind: CategoryKind
  budget: number | null // presupuesto mensual en céntimos (solo gastos)
  color: string
  order: number
  archived: boolean
  system?: SystemCategory
}

export type TxType = 'expense' | 'income' | 'transfer' | 'revaluation'

export interface Tx {
  id: string
  type: TxType
  name: string
  amount: number // céntimos. En gastos = TU parte. En revalorización puede ser negativo.
  date: string // 'AAAA-MM-DD'
  accountId?: string // gasto, ingreso, revalorización
  categoryId?: string // gasto, ingreso
  fromId?: string // transferencia
  toId?: string // transferencia
  paid?: number // gasto compartido: total que salió de la cuenta (céntimos)
  createdAt: number
}

export interface Rules {
  merchants: Record<string, string> // nombre normalizado -> id de categoría
}

export const ACCOUNT_TYPE_LABEL: Record<AccountType, string> = {
  diario: 'Día a día',
  efectivo: 'Efectivo',
  colchon: 'Colchón',
  inversion: 'Inversión',
  tricount: 'Tricount',
}

// Plantilla: un movimiento guardado SIN importe (lo escribes cada vez)
export interface Template {
  id: string
  label: string // nombre del botón, ej. "Bar" o "Monzo mensual"
  type: 'expense' | 'income' | 'transfer'
  name: string // concepto que se pondrá en el movimiento
  accountId?: string
  categoryId?: string
  fromId?: string
  toId?: string
  order: number
}

// Objetivo de ahorro
export interface Goal {
  id: string
  name: string
  target: number // céntimos
  deadline?: string // 'AAAA-MM' (opcional)
  mode: 'account' | 'manual' // vinculado al saldo de una cuenta o con aportaciones a mano
  accountId?: string
  saved: number // céntimos aportados a mano (modo manual)
  color: string
  order: number
  archived: boolean
}
