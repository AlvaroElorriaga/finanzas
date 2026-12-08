// Formulario para crear o editar un movimiento (gasto, ingreso o transferencia).
// También lo usa el atajo de Apple Pay, que lo abre con importe, comercio y tarjeta ya puestos.

import { useMemo, useState } from 'react'
import { useStore } from '../data/store'
import { normMerchant } from '../lib/calc'
import { today } from '../lib/dates'
import { eur, parseEuros, toInput } from '../lib/money'
import type { Tx, TxType } from '../types'
import { Sheet } from './ui'

export interface TxDraft extends Partial<Tx> {
  card?: string // nombre de la tarjeta de Wallet (viene de Apple Pay)
}

const TITLES: Record<TxType, string> = {
  expense: 'Gasto',
  income: 'Ingreso',
  transfer: 'Transferencia',
  revaluation: 'Revalorización',
}

export function TxForm({ draft, onClose }: { draft: TxDraft; onClose: () => void }) {
  const { accounts, categories, rules, saveTx, deleteTx, saveAccount, rememberMerchant } = useStore()
  const editing = !!draft.id
  const active = accounts.filter((a) => !a.archived || a.id === draft.accountId || a.id === draft.fromId || a.id === draft.toId)
  const daily = active.filter((a) => a.type !== 'tricount')

  // Si viene de Apple Pay, buscamos qué cuenta tiene asociada esa tarjeta
  const cardAccount = draft.card
    ? accounts.find((a) => a.cards.some((c) => c.toLowerCase() === draft.card!.toLowerCase()))
    : undefined

  const [type, setType] = useState<TxType>(draft.type ?? 'expense')
  const isShared = !!draft.paid && draft.paid > (draft.amount ?? 0)
  const [amountText, setAmountText] = useState(
    draft.amount !== undefined ? toInput(isShared ? draft.paid! : Math.abs(draft.amount)) : '',
  )
  const [shared, setShared] = useState(isShared)
  const [shareText, setShareText] = useState(isShared ? toInput(draft.amount!) : '')
  const [name, setName] = useState(draft.name ?? '')
  const [date, setDate] = useState(draft.date ?? today())
  const [accountId, setAccountId] = useState(draft.accountId ?? cardAccount?.id ?? daily[0]?.id ?? '')
  const [fromId, setFromId] = useState(draft.fromId ?? daily[0]?.id ?? '')
  const [toId, setToId] = useState(draft.toId ?? daily[1]?.id ?? '')
  const suggested = draft.name ? rules.merchants[normMerchant(draft.name)] : undefined
  const [categoryId, setCategoryId] = useState(draft.categoryId ?? suggested ?? '')
  const [catTouched, setCatTouched] = useState(!!draft.categoryId)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const amount = parseEuros(amountText)
  const share = parseEuros(shareText)
  const account = accounts.find((a) => a.id === accountId)
  const paidByOther = type === 'expense' && account?.type === 'tricount'
  const cats = useMemo(
    () => categories.filter((c) => !c.archived && c.kind === (type === 'income' ? 'income' : 'expense') && (!c.system || c.kind === 'income' || c.id === draft.categoryId)),
    [categories, type, draft.categoryId],
  )

  // Al escribir el nombre, si recordamos la categoría de ese comercio, la proponemos
  function onName(v: string) {
    setName(v)
    if (!catTouched) {
      const c = rules.merchants[normMerchant(v)]
      if (c) setCategoryId(c)
    }
  }

  let error = ''
  if (!amount || amount <= 0) error = 'Escribe un importe'
  else if (type === 'transfer') {
    if (!fromId || !toId) error = 'Elige las dos cuentas'
    else if (fromId === toId) error = 'Las cuentas deben ser distintas'
  } else if (type !== 'revaluation') {
    if (!accountId) error = 'Elige una cuenta'
    else if (!categoryId) error = 'Elige una categoría'
    else if (shared && !paidByOther && (!share || share <= 0 || share > amount)) error = 'Tu parte debe estar entre 0 y el total'
  }

  function save() {
    if (error || !amount) return
    const base = { id: draft.id, createdAt: draft.createdAt, date, name: name.trim() || TITLES[type] }
    if (type === 'transfer') {
      saveTx({ ...base, type, amount, fromId, toId })
    } else if (type === 'revaluation') {
      // la revalorización conserva el signo que tenía (subida o bajada)
      const sign = (draft.amount ?? 1) < 0 ? -1 : 1
      saveTx({ ...base, type, amount: sign * amount, accountId })
    } else {
      const sharedOn = type === 'expense' && shared && !paidByOther && share
      saveTx({
        ...base,
        type,
        amount: sharedOn ? share : amount,
        paid: sharedOn ? amount : undefined,
        accountId,
        categoryId,
      })
      if (type === 'expense') rememberMerchant(normMerchant(base.name), categoryId)
      // Aprende la tarjeta de Apple Pay: la asociamos a la cuenta elegida
      if (draft.card && account && !account.cards.some((c) => c.toLowerCase() === draft.card!.toLowerCase())) {
        for (const a of accounts) {
          const rest = a.cards.filter((c) => c.toLowerCase() !== draft.card!.toLowerCase())
          if (a.id === account.id) saveAccount({ ...a, cards: [...rest, draft.card] })
          else if (rest.length !== a.cards.length) saveAccount({ ...a, cards: rest })
        }
      }
    }
    onClose()
  }

  const accountChips = (value: string, set: (v: string) => void, list = active) => (
    <div className="chips">
      {list.map((a) => (
        <button key={a.id} className={`chip ${value === a.id ? 'on' : ''}`} onClick={() => set(a.id)}>
          {a.type === 'tricount' && type === 'expense' ? 'Lo pagó otro (Tricount)' : a.name}
        </button>
      ))}
    </div>
  )

  return (
    <Sheet title={editing ? `Editar ${TITLES[type].toLowerCase()}` : 'Nuevo movimiento'} onClose={onClose}>
      {type !== 'revaluation' && !editing && (
        <div className="seg" style={{ marginBottom: 12 }}>
          {(['expense', 'income', 'transfer'] as const).map((t) => (
            <button key={t} className={type === t ? 'on' : ''} onClick={() => { setType(t); if (!catTouched) setCategoryId('') }}>
              {TITLES[t]}
            </button>
          ))}
        </div>
      )}

      <input
        className={`input amount-input num ${type === 'income' ? 'green' : type === 'expense' ? 'red' : ''}`}
        inputMode="decimal"
        placeholder="0,00 €"
        value={amountText}
        onChange={(e) => setAmountText(e.target.value)}
        autoFocus={!editing && !draft.amount}
        aria-label="Importe"
      />
      {draft.card && !cardAccount && (
        <div className="hint warn">La tarjeta «{draft.card}» aún no está asociada. Elige su cuenta y la recordaré.</div>
      )}

      <label className="field">
        <span>{type === 'transfer' ? 'Concepto' : type === 'income' ? 'Concepto' : 'Comercio o concepto'}</span>
        <input className="input" value={name} onChange={(e) => onName(e.target.value)} placeholder="Ej. Mercadona" />
      </label>

      {type === 'transfer' ? (
        <>
          <div className="field">
            <span>Desde</span>
            {accountChips(fromId, setFromId)}
          </div>
          <div className="field">
            <span>Hacia</span>
            {accountChips(toId, setToId)}
          </div>
        </>
      ) : (
        <div className="field">
          <span>{type === 'income' ? 'Cuenta donde entra' : type === 'revaluation' ? 'Cuenta' : 'Pagado con'}</span>
          {accountChips(accountId, setAccountId, type === 'expense' ? active : daily)}
        </div>
      )}

      {(type === 'expense' || type === 'income') && (
        <div className="field">
          <span>Categoría</span>
          <div className="chips">
            {cats.map((c) => (
              <button
                key={c.id}
                className={`chip ${categoryId === c.id ? 'on' : ''}`}
                onClick={() => { setCategoryId(c.id); setCatTouched(true) }}
              >
                <i className="dot" style={{ background: c.color }} /> {c.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {type === 'expense' && !paidByOther && (
        <>
          <div className="switch" onClick={() => setShared(!shared)}>
            <div>
              <div style={{ fontWeight: 600 }}>Gasto compartido</div>
              <div className="small muted">Pagaste por otros y te lo deben (Tricount o Bizum)</div>
            </div>
            <div className={`toggle ${shared ? 'on' : ''}`} />
          </div>
          {shared && (
            <label className="field">
              <span>Tu parte</span>
              <input className="input num" inputMode="decimal" value={shareText} onChange={(e) => setShareText(e.target.value)} placeholder="0,00" />
              {amount && share && share <= amount ? (
                <span className="small muted">Te deben {eur(amount - share)}; quedará en la cuenta Tricount.</span>
              ) : null}
            </label>
          )}
        </>
      )}
      {paidByOther && <div className="hint">Se apuntará tu parte como gasto y como deuda en Tricount.</div>}

      <label className="field">
        <span>Fecha</span>
        <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value || today())} />
      </label>

      <button className="btn primary block" disabled={!!error} onClick={save}>
        {error || (editing ? 'Guardar cambios' : 'Guardar')}
      </button>
      {editing && (
        <button
          className="btn danger block"
          style={{ marginTop: 10 }}
          onClick={() => {
            if (!confirmDelete) return setConfirmDelete(true)
            deleteTx(draft.id!)
            onClose()
          }}
        >
          {confirmDelete ? 'Pulsa otra vez para borrar' : 'Borrar movimiento'}
        </button>
      )}
    </Sheet>
  )
}
