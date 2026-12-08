import { describe, expect, it } from 'vitest'
import type { Account, Category, Tx } from '../types'
import { balances, goalProgress, investmentStats, monthStats, monthsLeft, reconcile, wealth, wealthAt } from './calc'
import { parseEuros } from './money'

const acc = (id: string, type: Account['type'], initial = 0): Account => ({
  id, name: id, type, initial, archived: false, order: 0, cards: [],
})
const accounts = [acc('san', 'diario', 10000), acc('mon', 'colchon'), acc('my', 'inversion'), acc('tri', 'tricount'), acc('efe', 'efectivo', 500)]
let n = 0
const tx = (t: Partial<Tx>): Tx => ({ id: String(n++), type: 'expense', name: 'x', amount: 0, date: '2026-12-05', createdAt: 0, ...t })

describe('balances', () => {
  it('gasto normal, ingreso y transferencia', () => {
    const b = balances(accounts, [
      tx({ type: 'income', amount: 73442, accountId: 'san' }),
      tx({ type: 'expense', amount: 1500, accountId: 'san' }),
      tx({ type: 'transfer', amount: 10000, fromId: 'san', toId: 'my' }),
    ])
    expect(b.san).toBe(10000 + 73442 - 1500 - 10000)
    expect(b.my).toBe(10000)
  })
  it('cena compartida: pago 60, mi parte 15 -> me deben 45', () => {
    const b = balances(accounts, [tx({ amount: 1500, paid: 6000, accountId: 'san' })])
    expect(b.san).toBe(10000 - 6000)
    expect(b.tri).toBe(4500)
  })
  it('otro paga por mí y luego liquido por Bizum', () => {
    const b = balances(accounts, [
      tx({ amount: 2000, accountId: 'tri' }), // pagó otro: debo 20
      tx({ type: 'transfer', amount: 2000, fromId: 'san', toId: 'tri' }), // le hago Bizum
    ])
    expect(b.tri).toBe(0)
    expect(b.san).toBe(8000)
  })
})

describe('monthStats', () => {
  it('ahorro, tasa y apartado; transferencias no son gasto', () => {
    const s = monthStats('2026-12', accounts, [
      tx({ type: 'income', amount: 100000, accountId: 'san' }),
      tx({ amount: 30000, accountId: 'san', categoryId: 'c1' }),
      tx({ amount: 1500, paid: 6000, accountId: 'san', categoryId: 'c2' }),
      tx({ type: 'transfer', amount: 10000, fromId: 'san', toId: 'my' }),
      tx({ type: 'transfer', amount: 65000, fromId: 'san', toId: 'mon' }),
      tx({ type: 'transfer', amount: 5000, fromId: 'mon', toId: 'san' }),
      tx({ type: 'revaluation', amount: 300, accountId: 'my' }),
      tx({ type: 'income', amount: 999, accountId: 'san', date: '2026-11-30' }),
    ])
    expect(s.income).toBe(100000)
    expect(s.expense).toBe(31500)
    expect(s.saving).toBe(68500)
    expect(s.rate).toBeCloseTo(0.685)
    expect(s.setAside).toBe(70000)
    expect(s.revaluation).toBe(300)
    expect(s.byCategory.c2).toBe(1500)
  })
})

describe('reconcile', () => {
  const cats: Category[] = [
    { id: 'int', name: 'Intereses', kind: 'income', budget: null, color: '', order: 0, archived: false, system: 'intereses' },
    { id: 'efe', name: 'Efectivo sin detallar', kind: 'expense', budget: null, color: '', order: 0, archived: false, system: 'efectivo' },
  ]
  it('intereses en colchón', () => {
    const r = reconcile(accounts[1], 100000, 100350, cats)
    expect(r).toMatchObject({ type: 'income', amount: 350, categoryId: 'int' })
  })
  it('efectivo gastado sin detallar', () => {
    const r = reconcile(accounts[4], 500, 120, cats)
    expect(r).toMatchObject({ type: 'expense', amount: 380, categoryId: 'efe' })
  })
  it('revalorización en inversión (puede ser negativa)', () => {
    const r = reconcile(accounts[2], 20000, 19500, cats)
    expect(r).toMatchObject({ type: 'revaluation', amount: -500 })
  })
  it('wealth agrupa', () => {
    const w = wealth(accounts, { san: 100, efe: 5, mon: 1000, my: 200, tri: -20 })
    expect(w).toEqual({ disponible: 105, colchon: 1000, invertido: 200, tricount: -20, total: 1285 })
  })
})

describe('parseEuros', () => {
  it.each([
    ['12,34', 1234],
    ['12.34', 1234],
    ['1.234,56 €', 123456],
    ['€1,234.56', 123456],
    ['-3,5', -350],
    ['7', 700],
    ['', null],
    ['abc', null],
  ])('%s', (input, out) => expect(parseEuros(input)).toBe(out))
})

describe('inversión, patrimonio y objetivos', () => {
  it('rentabilidad: aportado vs valor', () => {
    const my = acc('my', 'inversion', 18000)
    const txs = [
      tx({ type: 'transfer', amount: 10000, fromId: 'san', toId: 'my', date: '2026-11-01' }),
      tx({ type: 'transfer', amount: 10000, fromId: 'san', toId: 'my', date: '2026-12-01' }),
      tx({ type: 'revaluation', amount: 1200, accountId: 'my', date: '2026-12-05' }),
    ]
    const bal = balances([my, ...accounts.filter((a) => a.id !== 'my')], txs)
    const s = investmentStats(my, txs, bal, '2026')
    expect(s.contributed).toBe(38000)
    expect(s.value).toBe(39200)
    expect(s.gain).toBe(1200)
    expect(s.revalYear).toBe(1200)
  })
  it('patrimonio a final de mes ignora meses posteriores', () => {
    const w = wealthAt('2026-11', accounts, [
      tx({ type: 'income', amount: 1000, accountId: 'san', date: '2026-11-10' }),
      tx({ type: 'income', amount: 5000, accountId: 'san', date: '2026-12-10' }),
    ])
    expect(w.disponible).toBe(10000 + 500 + 1000)
  })
  it('objetivo con fecha: cuánto apartar al mes', () => {
    expect(monthsLeft('2026-12', '2027-05')).toBe(6)
    const g = { id: 'g', name: 'Viaje', target: 60000, deadline: '2027-05', mode: 'manual' as const, saved: 0, color: '', order: 0, archived: false }
    expect(goalProgress(g, {}, '2026-12')).toMatchObject({ current: 0, left: 60000, perMonth: 10000 })
    const g2 = { ...g, mode: 'account' as const, accountId: 'mon', deadline: undefined }
    expect(goalProgress(g2, { mon: 15000 }, '2026-12')).toMatchObject({ current: 15000, ratio: 0.25, perMonth: null })
  })
})
