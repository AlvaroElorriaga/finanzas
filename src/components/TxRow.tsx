// Una fila de la lista de movimientos
import { useLookups } from '../data/store'
import { dayLabel } from '../lib/dates'
import { eur } from '../lib/money'
import type { Tx } from '../types'
import { Icon } from './Icon'

export function TxRow({ tx, onClick, showDate = false }: { tx: Tx; onClick: () => void; showDate?: boolean }) {
  const { acc, cat } = useLookups()
  const c = tx.categoryId ? cat[tx.categoryId] : undefined
  let sub = ''
  let amountText = ''
  let cls = ''
  let avatar
  if (tx.type === 'transfer') {
    sub = `${acc[tx.fromId ?? '']?.name ?? '?'} → ${acc[tx.toId ?? '']?.name ?? '?'}`
    amountText = eur(tx.amount)
    avatar = <div className="avatar ic-accent"><Icon name="swap" size={18} /></div>
  } else if (tx.type === 'revaluation') {
    sub = `${acc[tx.accountId ?? '']?.name ?? ''} · Revalorización`
    amountText = (tx.amount > 0 ? '+' : '') + eur(tx.amount)
    cls = tx.amount >= 0 ? 'green' : 'red'
    avatar = <div className="avatar ic-accent"><Icon name="trend" size={18} /></div>
  } else {
    const color = c?.color ?? '#888'
    sub = [c?.name, acc[tx.accountId ?? '']?.name].filter(Boolean).join(' · ')
    if (tx.paid && tx.paid > tx.amount) sub += tx.amount === 0 ? ` · te deben ${eur(tx.paid)}` : ` · pagaste ${eur(tx.paid)}`
    amountText = tx.amount === 0 ? eur(0) : (tx.type === 'income' ? '+' : '−') + eur(tx.amount)
    cls = tx.type === 'income' ? 'green' : tx.amount === 0 ? 'muted' : ''
    avatar = (
      <div className="avatar" style={{ background: `${color}24`, color }}>
        {(tx.name.trim()[0] ?? '?').toUpperCase()}
      </div>
    )
  }
  return (
    <button className="item" onClick={onClick}>
      {avatar}
      <div className="grow">
        <div className="ellipsis" style={{ fontWeight: 600 }}>{tx.name}</div>
        <div className="small muted ellipsis">
          {showDate ? `${dayLabel(tx.date)} · ` : ''}
          {sub}
        </div>
      </div>
      <div className={`num ${cls}`} style={{ fontWeight: 600 }}>{amountText}</div>
    </button>
  )
}
