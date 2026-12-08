// Cuentas: saldos por tipo, cuadrar saldo, editar, archivar y tarjetas de Apple Pay
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { PrivacyButton, Sheet } from '../components/ui'
import { useStore } from '../data/store'
import { reconcile, wealth } from '../lib/calc'
import { today } from '../lib/dates'
import { eur, eurSigned, parseEuros, toInput } from '../lib/money'
import { ACCOUNT_TYPE_LABEL, type Account, type AccountType } from '../types'

const GROUPS: { type: AccountType; title: string; help: string }[] = [
  { type: 'diario', title: 'Día a día', help: 'Cuentas para gastos e ingresos habituales' },
  { type: 'efectivo', title: 'Efectivo', help: 'Cuádralo de vez en cuando en vez de apuntar cada moneda' },
  { type: 'colchon', title: 'Colchón', help: 'Ahorro disponible para emergencias' },
  { type: 'inversion', title: 'Inversión', help: 'Largo plazo; actualiza su valor con "Cuadrar saldo"' },
  { type: 'tricount', title: 'Tricount', help: 'Positivo = te deben · Negativo = debes' },
]

export function Cuentas() {
  const { accounts, bal } = useStore()
  const [open, setOpen] = useState<Account | null>(null)
  const [editing, setEditing] = useState<Partial<Account> | null>(null)
  const [showArchived, setShowArchived] = useState(false)
  const w = wealth(accounts, bal)
  const archived = accounts.filter((a) => a.archived)

  return (
    <>
      <div className="page-head">
        <div>
          <div className="muted small">Patrimonio total</div>
          <h1 className="num">{eur(w.total)}</h1>
        </div>
        <div className="row">
          <PrivacyButton />
          <button className="btn" onClick={() => setEditing({ type: 'diario' })}>
            <Icon name="plus" size={18} /> Nueva cuenta
          </button>
        </div>
      </div>

      <div className="grid two">
        {GROUPS.map((g) => {
          const list = accounts.filter((a) => a.type === g.type && !a.archived)
          if (!list.length) return null
          const sum = list.reduce((s, a) => s + (bal[a.id] ?? 0), 0)
          return (
            <div className="card" key={g.type}>
              <div className="card-head">
                <h3>{g.title}</h3>
                <span className="num" style={{ fontWeight: 700 }}>{eur(sum)}</span>
              </div>
              <div className="small muted" style={{ marginTop: -6, marginBottom: 6 }}>{g.help}</div>
              <div className="list">
                {list.map((a) => (
                  <button className="item" key={a.id} onClick={() => setOpen(a)}>
                    <div className="avatar ic-accent">{a.name[0]?.toUpperCase()}</div>
                    <div className="grow">
                      <div style={{ fontWeight: 600 }}>{a.name}</div>
                      {a.cards.length > 0 && <div className="small muted ellipsis">Apple Pay: {a.cards.join(', ')}</div>}
                    </div>
                    <span className={`num ${bal[a.id] < 0 ? 'red' : ''}`} style={{ fontWeight: 600 }}>{eur(bal[a.id] ?? 0)}</span>
                    <Icon name="right" size={16} />
                  </button>
                ))}
              </div>
            </div>
          )
        })}
      </div>

      {archived.length > 0 && (
        <div style={{ marginTop: 14 }}>
          <button className="link" onClick={() => setShowArchived(!showArchived)}>
            {showArchived ? 'Ocultar' : 'Ver'} cuentas archivadas ({archived.length})
          </button>
          {showArchived && (
            <div className="card list" style={{ marginTop: 8 }}>
              {archived.map((a) => (
                <button className="item" key={a.id} onClick={() => setOpen(a)}>
                  <span className="grow muted">{a.name}</span>
                  <span className="num muted">{eur(bal[a.id] ?? 0)}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {open && (
        <AccountSheet
          a={open}
          onClose={() => setOpen(null)}
          onEdit={() => {
            setEditing(open)
            setOpen(null)
          }}
        />
      )}
      {editing && <AccountEditor a={editing} onClose={() => setEditing(null)} />}
    </>
  )
}

function AccountSheet({ a, onClose, onEdit }: { a: Account; onClose: () => void; onEdit: () => void }) {
  const { bal, categories, saveTx } = useStore()
  const nav = useNavigate()
  const [realText, setRealText] = useState('')
  const current = bal[a.id] ?? 0
  const real = parseEuros(realText)
  const tx = real !== null ? reconcile(a, current, real, categories) : null
  const catName = tx?.categoryId ? categories.find((c) => c.id === tx.categoryId)?.name : undefined

  return (
    <Sheet title={a.name} onClose={onClose}>
      <div className="muted small">{ACCOUNT_TYPE_LABEL[a.type]} · saldo según la app</div>
      <div className="num" style={{ fontSize: 32, fontWeight: 700, margin: '4px 0 16px' }}>{eur(current)}</div>

      <div className="card" style={{ background: 'var(--panel-2)', marginBottom: 14 }}>
        <h3 className="row"><Icon name="scale" size={18} /> Cuadrar saldo</h3>
        <label className="field">
          <span>{a.type === 'inversion' ? 'Valor actual en tu app de inversión' : 'Saldo real que ves en tu banco'}</span>
          <input className="input num" inputMode="decimal" placeholder={toInput(current)} value={realText} onChange={(e) => setRealText(e.target.value)} />
        </label>
        {real !== null && (
          tx ? (
            <div className="hint">
              Se apuntará <b>{tx.name}</b>
              {catName && catName !== tx.name ? ` (${catName})` : ''}: <b className="num">{eurSigned(tx.type === 'expense' ? -tx.amount : tx.amount)}</b>
              {tx.type === 'revaluation' && '. No cuenta como ingreso ni gasto.'}
            </div>
          ) : (
            <div className="hint">Ya cuadra, no hay nada que apuntar.</div>
          )
        )}
        <button
          className="btn primary block"
          disabled={!tx}
          onClick={() => {
            if (!tx) return
            saveTx({ ...tx, date: today() })
            onClose()
          }}
        >
          Cuadrar
        </button>
      </div>

      <div className="row">
        <button className="btn grow" onClick={() => nav(`/movimientos?cuenta=${a.id}`)}>
          <Icon name="list" size={18} /> Movimientos
        </button>
        <button className="btn grow" onClick={onEdit}>
          <Icon name="settings" size={18} /> Editar
        </button>
      </div>
    </Sheet>
  )
}

function AccountEditor({ a, onClose }: { a: Partial<Account>; onClose: () => void }) {
  const { saveAccount, accounts, bal } = useStore()
  const [name, setName] = useState(a.name ?? '')
  const [type, setType] = useState<AccountType>(a.type ?? 'diario')
  const [initial, setInitial] = useState(a.initial !== undefined ? toInput(a.initial) : '0')
  const [cards, setCards] = useState((a.cards ?? []).join(', '))
  const balance = a.id ? bal[a.id] ?? 0 : 0

  function save(archived = a.archived ?? false) {
    saveAccount({
      id: a.id,
      name: name.trim() || 'Cuenta',
      type,
      initial: parseEuros(initial) ?? 0,
      archived,
      order: a.order ?? accounts.length + 1,
      cards: cards.split(',').map((c) => c.trim()).filter(Boolean),
    })
    onClose()
  }

  return (
    <Sheet title={a.id ? 'Editar cuenta' : 'Nueva cuenta'} onClose={onClose}>
      <label className="field">
        <span>Nombre</span>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Monzo" />
      </label>
      <div className="field">
        <span>Tipo</span>
        <div className="chips">
          {(Object.keys(ACCOUNT_TYPE_LABEL) as AccountType[]).map((t) => (
            <button key={t} className={`chip ${type === t ? 'on' : ''}`} onClick={() => setType(t)}>{ACCOUNT_TYPE_LABEL[t]}</button>
          ))}
        </div>
      </div>
      <label className="field">
        <span>Saldo inicial (lo que había antes del primer movimiento)</span>
        <input className="input num" inputMode="decimal" value={initial} onChange={(e) => setInitial(e.target.value)} />
      </label>
      <label className="field">
        <span>Tarjetas de Apple Pay (nombre en Wallet, separadas por comas)</span>
        <input className="input" value={cards} onChange={(e) => setCards(e.target.value)} placeholder="Se rellena sola al usar el atajo" />
      </label>
      <button className="btn primary block" onClick={() => save()}>Guardar</button>
      {a.id && (
        <>
          {!a.archived && balance !== 0 && (
            <div className="hint warn" style={{ marginTop: 10 }}>
              Tiene {eur(balance)}. Antes de archivarla, transfiere el saldo a otra cuenta.
            </div>
          )}
          <button className="btn block" style={{ marginTop: 10 }} onClick={() => save(!a.archived)}>
            <Icon name="archive" size={18} /> {a.archived ? 'Recuperar cuenta' : 'Archivar cuenta'}
          </button>
        </>
      )}
    </Sheet>
  )
}
