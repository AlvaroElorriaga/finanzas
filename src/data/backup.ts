// Importar y exportar datos.
// - JSON: copia completa (cuentas, categorías, movimientos). Sirve para la importación inicial
//   desde Notion y para restaurar una copia. Cada elemento lleva su id, así que importar dos
//   veces el mismo archivo no duplica nada: simplemente sobrescribe.
// - CSV: tabla de movimientos para abrir en Excel o Google Sheets.

import type { Account, Category, Goal, Rules, Template, Tx } from '../types'
import { toInput } from '../lib/money'

export interface Backup {
  app: 'finanzas'
  version: 1
  accounts: Account[]
  categories: Category[]
  transactions: Tx[]
  rules?: Rules
  templates?: Template[]
  goals?: Goal[]
}

export function makeBackup(accounts: Account[], categories: Category[], txs: Tx[], rules: Rules, templates: Template[] = [], goals: Goal[] = []): Backup {
  return { app: 'finanzas', version: 1, accounts, categories, transactions: txs, rules, templates, goals }
}

export function parseBackup(text: string): Backup {
  const data = JSON.parse(text)
  if (data?.app !== 'finanzas' || data.version !== 1) throw new Error('El archivo no es una copia de Finanzas')
  for (const k of ['accounts', 'categories', 'transactions'] as const) {
    if (!Array.isArray(data[k])) throw new Error(`Falta la lista "${k}"`)
    for (const it of data[k]) if (!it.id) throw new Error(`Hay un elemento sin id en "${k}"`)
  }
  return data as Backup
}

/** Convierte la copia en una lista de escrituras para el almacén */
export function backupToWrites(b: Backup) {
  const strip = <T extends { id: string }>(o: T) => {
    const { id, ...rest } = o
    return { id, data: rest }
  }
  return [
    ...b.accounts.map((a) => ({ col: 'accounts' as const, ...strip(a) })),
    ...b.categories.map((c) => ({ col: 'categories' as const, ...strip(c) })),
    ...b.transactions.map((t) => ({ col: 'transactions' as const, ...strip(t) })),
    ...(b.templates ?? []).map((t) => ({ col: 'templates' as const, ...strip(t) })),
    ...(b.goals ?? []).map((g) => ({ col: 'goals' as const, ...strip(g) })),
  ]
}

const TYPE_LABEL: Record<Tx['type'], string> = {
  expense: 'Gasto',
  income: 'Ingreso',
  transfer: 'Transferencia',
  revaluation: 'Revalorización',
}

export function toCSV(txs: Tx[], accounts: Account[], categories: Category[]): string {
  const acc = Object.fromEntries(accounts.map((a) => [a.id, a.name]))
  const cat = Object.fromEntries(categories.map((c) => [c.id, c.name]))
  const esc = (v: string) => (/[;"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)
  const head = ['Fecha', 'Tipo', 'Nombre', 'Importe', 'Pagado total', 'Cuenta', 'Cuenta origen', 'Cuenta destino', 'Categoría']
  const rows = [...txs]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((t) => [
      t.date,
      TYPE_LABEL[t.type],
      t.name,
      toInput(t.amount),
      t.paid ? toInput(t.paid) : '',
      acc[t.accountId ?? ''] ?? '',
      acc[t.fromId ?? ''] ?? '',
      acc[t.toId ?? ''] ?? '',
      cat[t.categoryId ?? ''] ?? '',
    ])
  // Punto y coma + BOM: así Excel en español lo abre bien con tildes y decimales con coma.
  return '﻿' + [head, ...rows].map((r) => r.map(esc).join(';')).join('\n')
}

export function download(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
