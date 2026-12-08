// Lista de movimientos con buscador y filtros (mes, tipo, categoría, cuenta)
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { TxRow } from '../components/TxRow'
import { MonthPicker } from '../components/ui'
import { useStore } from '../data/store'
import { normMerchant } from '../lib/calc'
import { dayLabel, monthOf } from '../lib/dates'
import { eur } from '../lib/money'
import type { TxType } from '../types'
import { useUI } from '../uiContext'

const TYPES: { v: TxType | 'all'; l: string }[] = [
  { v: 'all', l: 'Todo' },
  { v: 'expense', l: 'Gastos' },
  { v: 'income', l: 'Ingresos' },
  { v: 'transfer', l: 'Transf.' },
]

export function Movimientos() {
  const { txs, accounts, categories } = useStore()
  const { month, setMonth, openTx } = useUI()
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState('')
  const [allMonths, setAllMonths] = useState(false)
  const [type, setType] = useState<TxType | 'all'>('all')
  const accountF = params.get('cuenta') ?? ''
  const categoryF = params.get('categoria') ?? ''
  const setParam = (k: string, v: string) => {
    const p = new URLSearchParams(params)
    if (v) p.set(k, v)
    else p.delete(k)
    setParams(p, { replace: true })
  }

  const list = useMemo(() => {
    const nq = normMerchant(q)
    return txs.filter((t) => {
      if (!allMonths && monthOf(t.date) !== month) return false
      if (type !== 'all' && t.type !== type && !(type === 'income' && t.type === 'revaluation')) return false
      if (categoryF && t.categoryId !== categoryF) return false
      if (accountF && t.accountId !== accountF && t.fromId !== accountF && t.toId !== accountF) return false
      if (nq && !normMerchant(t.name).includes(nq)) return false
      return true
    })
  }, [txs, month, allMonths, type, categoryF, accountF, q])

  // Agrupar por día
  const groups: { date: string; items: typeof list }[] = []
  for (const t of list) {
    const g = groups[groups.length - 1]
    if (g && g.date === t.date) g.items.push(t)
    else groups.push({ date: t.date, items: [t] })
  }
  const totalExp = list.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0)
  const totalInc = list.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0)

  return (
    <>
      <div className="page-head">
        <h1>Movimientos</h1>
        <div className="row">
          {!allMonths && <MonthPicker month={month} onChange={setMonth} />}
          <button className={`chip ${allMonths ? 'on' : ''}`} onClick={() => setAllMonths(!allMonths)}>Todos los meses</button>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 14 }}>
        <div className="row" style={{ marginBottom: 12 }}>
          <span className="muted"><Icon name="search" size={18} /></span>
          <input className="input" placeholder="Buscar por nombre" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="seg" style={{ marginBottom: 12 }}>
          {TYPES.map((t) => (
            <button key={t.v} className={type === t.v ? 'on' : ''} onClick={() => setType(t.v)}>{t.l}</button>
          ))}
        </div>
        <div className="row">
          <select className="input" value={categoryF} onChange={(e) => setParam('categoria', e.target.value)} aria-label="Categoría">
            <option value="">Todas las categorías</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}{c.kind === 'income' ? ' (ingreso)' : ''}</option>
            ))}
          </select>
          <select className="input" value={accountF} onChange={(e) => setParam('cuenta', e.target.value)} aria-label="Cuenta">
            <option value="">Todas las cuentas</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="row small muted" style={{ gap: 16, margin: '0 4px 4px' }}>
        <span>{list.length} movimientos</span>
        {totalExp > 0 && <span>Gastos <b className="num" style={{ color: 'var(--text)' }}>{eur(totalExp)}</b></span>}
        {totalInc > 0 && <span>Ingresos <b className="num green">{eur(totalInc)}</b></span>}
      </div>

      {groups.length === 0 ? (
        <div className="card empty">No hay movimientos con estos filtros</div>
      ) : (
        groups.map((g) => (
          <div key={g.date}>
            <div className="day-head">{dayLabel(g.date)}</div>
            <div className="card list" style={{ padding: '2px 16px' }}>
              {g.items.map((t) => (
                <TxRow key={t.id} tx={t} onClick={() => openTx(t)} />
              ))}
            </div>
          </div>
        ))
      )}
    </>
  )
}
