// Todos los cálculos de la app, en funciones "puras": reciben datos y devuelven resultados,
// sin tocar la base de datos. Así se pueden probar fácilmente (ver calc.test.ts).

import type { Account, Category, Goal, Tx } from '../types'
import { addMonths, monthOf } from './dates'

/** Saldo actual de cada cuenta: saldo inicial + todo lo que ha entrado − todo lo que ha salido */
export function balances(accounts: Account[], txs: Tx[]): Record<string, number> {
  const b: Record<string, number> = {}
  for (const a of accounts) b[a.id] = a.initial
  const tricount = accounts.find((a) => a.type === 'tricount' && !a.archived)
  const add = (id: string | undefined, v: number) => {
    if (id && id in b) b[id] += v
  }
  for (const t of txs) {
    switch (t.type) {
      case 'expense': {
        // De la cuenta sale lo que pagaste en total; si pagaste por otros,
        // la diferencia se queda como "te deben" en la cuenta Tricount.
        const paid = t.paid ?? t.amount
        add(t.accountId, -paid)
        if (paid > t.amount && tricount) add(tricount.id, paid - t.amount)
        break
      }
      case 'income':
      case 'revaluation':
        add(t.accountId, t.amount)
        break
      case 'transfer':
        add(t.fromId, -t.amount)
        add(t.toId, t.amount)
        break
    }
  }
  return b
}

export interface MonthStats {
  income: number
  expense: number
  saving: number // ingresos − gastos
  rate: number // tasa de ahorro (0..1), NaN si no hubo ingresos
  setAside: number // apartado: neto enviado a cuentas de colchón/inversión
  revaluation: number
  byCategory: Record<string, number> // gastos por categoría
  incomeByCategory: Record<string, number>
}

const SAVINGS_TYPES = new Set(['colchon', 'inversion'])

export function monthStats(month: string, accounts: Account[], txs: Tx[]): MonthStats {
  const typeOf: Record<string, string> = {}
  for (const a of accounts) typeOf[a.id] = a.type
  const s: MonthStats = {
    income: 0,
    expense: 0,
    saving: 0,
    rate: NaN,
    setAside: 0,
    revaluation: 0,
    byCategory: {},
    incomeByCategory: {},
  }
  for (const t of txs) {
    if (monthOf(t.date) !== month) continue
    if (t.type === 'expense') {
      s.expense += t.amount
      const c = t.categoryId ?? '_'
      s.byCategory[c] = (s.byCategory[c] ?? 0) + t.amount
    } else if (t.type === 'income') {
      s.income += t.amount
      const c = t.categoryId ?? '_'
      s.incomeByCategory[c] = (s.incomeByCategory[c] ?? 0) + t.amount
    } else if (t.type === 'revaluation') {
      s.revaluation += t.amount
    } else if (t.type === 'transfer') {
      const toSav = SAVINGS_TYPES.has(typeOf[t.toId ?? ''])
      const fromSav = SAVINGS_TYPES.has(typeOf[t.fromId ?? ''])
      if (toSav && !fromSav) s.setAside += t.amount
      if (fromSav && !toSav) s.setAside -= t.amount
    }
  }
  s.saving = s.income - s.expense
  s.rate = s.income > 0 ? s.saving / s.income : NaN
  return s
}

/** Variación relativa entre dos cifras (para el "↑ 12 %" de las tarjetas) */
export function change(now: number, before: number): number | null {
  if (before === 0) return null
  return (now - before) / Math.abs(before)
}

export interface Wealth {
  disponible: number
  colchon: number
  invertido: number
  tricount: number
  total: number
}

/** Patrimonio agrupado por tipo de cuenta (las archivadas también cuentan si tienen saldo) */
export function wealth(accounts: Account[], bal: Record<string, number>): Wealth {
  const w: Wealth = { disponible: 0, colchon: 0, invertido: 0, tricount: 0, total: 0 }
  for (const a of accounts) {
    const v = bal[a.id] ?? 0
    if (a.type === 'diario' || a.type === 'efectivo') w.disponible += v
    else if (a.type === 'colchon') w.colchon += v
    else if (a.type === 'inversion') w.invertido += v
    else if (a.type === 'tricount') w.tricount += v
  }
  w.total = w.disponible + w.colchon + w.invertido + w.tricount
  return w
}

export interface BudgetRow {
  category: Category
  spent: number
  budget: number | null
  ratio: number // gastado / presupuesto (0..∞), NaN sin presupuesto
}

export function budgetRows(categories: Category[], stats: MonthStats): BudgetRow[] {
  return categories
    .filter((c) => c.kind === 'expense' && !c.archived)
    .map((c) => {
      const spent = stats.byCategory[c.id] ?? 0
      const budget = c.budget
      return { category: c, spent, budget, ratio: budget ? spent / budget : NaN }
    })
}

export function totalBudget(categories: Category[]): number {
  return categories
    .filter((c) => c.kind === 'expense' && !c.archived)
    .reduce((s, c) => s + (c.budget ?? 0), 0)
}

/** Gasto de las categorías que tienen presupuesto (para la barra total del inicio) */
export function budgetedSpent(categories: Category[], stats: MonthStats): number {
  return categories
    .filter((c) => c.kind === 'expense' && !c.archived && c.budget)
    .reduce((s, c) => s + (stats.byCategory[c.id] ?? 0), 0)
}

/** Serie de los últimos n meses terminando en `last` (para Reportes) */
export function series(last: string, n: number, accounts: Account[], txs: Tx[]) {
  const out: { month: string; income: number; expense: number; saving: number }[] = []
  for (let i = n - 1; i >= 0; i--) {
    const m = addMonths(last, -i)
    const s = monthStats(m, accounts, txs)
    out.push({ month: m, income: s.income, expense: s.expense, saving: s.saving })
  }
  return out
}

/**
 * Cuadrar saldo: decide qué apunte crear para que el saldo calculado pase a ser el real.
 * Devuelve null si ya cuadra.
 */
export function reconcile(
  account: Account,
  current: number,
  real: number,
  categories: Category[],
): Omit<Tx, 'id' | 'createdAt' | 'date'> | null {
  const diff = real - current
  if (diff === 0) return null
  const sys = (s: string) => categories.find((c) => c.system === s)?.id
  if (account.type === 'inversion') {
    return { type: 'revaluation', name: 'Revalorización', amount: diff, accountId: account.id }
  }
  if (diff > 0) {
    const isInterest = account.type === 'diario' || account.type === 'colchon'
    return {
      type: 'income',
      name: isInterest ? 'Intereses' : `Ajuste ${account.name}`,
      amount: diff,
      accountId: account.id,
      categoryId: isInterest ? sys('intereses') : sys('otros_ingreso'),
    }
  }
  const kind = account.type === 'efectivo' ? 'efectivo' : account.type === 'tricount' ? 'ajustes' : 'comisiones'
  const name = kind === 'efectivo' ? 'Efectivo sin detallar' : kind === 'ajustes' ? `Ajuste ${account.name}` : 'Comisiones'
  return { type: 'expense', name, amount: -diff, accountId: account.id, categoryId: sys(kind) }
}

/** Normaliza el nombre de un comercio para recordar su categoría ("MERCADONA S.A." -> "mercadona s a") */
export function normMerchant(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/** Patrimonio al final de un mes (solo cuenta movimientos hasta ese mes incluido) */
export function wealthAt(month: string, accounts: Account[], txs: Tx[]): Wealth {
  const upTo = txs.filter((t) => monthOf(t.date) <= month)
  return wealth(accounts, balances(accounts, upTo))
}

export interface InvestmentStats {
  contributed: number // dinero que has metido (saldo inicial + transferencias netas)
  value: number // valor actual según la app (actualízalo con "Cuadrar saldo")
  gain: number // value − contributed
  ratio: number // gain / contributed
  revalYear: number // revalorización apuntada este año
}

/** Rentabilidad de una cuenta de inversión */
export function investmentStats(account: Account, txs: Tx[], bal: Record<string, number>, year: string): InvestmentStats {
  let contributed = account.initial
  let revalYear = 0
  for (const t of txs) {
    if (t.type === 'transfer') {
      if (t.toId === account.id) contributed += t.amount
      if (t.fromId === account.id) contributed -= t.amount
    } else if (t.type === 'revaluation' && t.accountId === account.id && t.date.startsWith(year)) {
      revalYear += t.amount
    }
  }
  const value = bal[account.id] ?? 0
  const gain = value - contributed
  return { contributed, value, gain, ratio: contributed > 0 ? gain / contributed : NaN, revalYear }
}

/** Suma de una categoría de ingreso en un año (ej. intereses del año) */
export function incomeInYear(categoryId: string | undefined, txs: Tx[], year: string): number {
  if (!categoryId) return 0
  return txs
    .filter((t) => t.type === 'income' && t.categoryId === categoryId && t.date.startsWith(year))
    .reduce((s, t) => s + t.amount, 0)
}

/** Meses que quedan hasta una fecha 'AAAA-MM', contando el actual (mínimo 1) */
export function monthsLeft(from: string, to: string): number {
  const [y1, m1] = from.split('-').map(Number)
  const [y2, m2] = to.split('-').map(Number)
  return Math.max(1, (y2 - y1) * 12 + (m2 - m1) + 1)
}

export interface GoalProgress {
  current: number
  ratio: number
  left: number
  perMonth: number | null // lo que habría que apartar al mes para llegar a tiempo
}

export function goalProgress(g: Goal, bal: Record<string, number>, month: string): GoalProgress {
  const current = g.mode === 'account' ? Math.max(0, bal[g.accountId ?? ''] ?? 0) : g.saved
  const left = Math.max(0, g.target - current)
  const perMonth = g.deadline && left > 0 ? Math.ceil(left / monthsLeft(month, g.deadline)) : null
  return { current, ratio: g.target > 0 ? current / g.target : 0, left, perMonth }
}
