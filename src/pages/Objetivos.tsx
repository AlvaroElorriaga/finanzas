// Objetivos de ahorro: vinculados al saldo de una cuenta o con aportaciones a mano
import { useState } from 'react'
import { Icon } from '../components/Icon'
import { Ring, Sheet } from '../components/ui'
import { useStore } from '../data/store'
import { goalProgress } from '../lib/calc'
import { currentMonth, monthLabel } from '../lib/dates'
import { eur, parseEuros, pct, toInput } from '../lib/money'
import type { Goal } from '../types'

const COLORS = ['#F5A524', '#5AA9FF', '#34C77B', '#BA68C8', '#F06292', '#4DD0E1']

export function Objetivos() {
  const { goals, bal, accounts } = useStore()
  const [editing, setEditing] = useState<Partial<Goal> | null>(null)
  const [adding, setAdding] = useState<Goal | null>(null)
  const month = currentMonth()
  const active = goals.filter((g) => !g.archived)

  return (
    <>
      <div className="page-head">
        <h1>Objetivos</h1>
        <button className="btn" onClick={() => setEditing({ mode: 'manual' })}>
          <Icon name="plus" size={18} /> Nuevo objetivo
        </button>
      </div>

      {active.length === 0 && (
        <div className="card empty">
          Crea un objetivo para algo que quieras comprar o una cantidad que quieras tener ahorrada.
        </div>
      )}

      <div className="grid two">
        {active.map((g) => {
          const p = goalProgress(g, bal, month)
          const acc = accounts.find((a) => a.id === g.accountId)
          return (
            <div className="card" key={g.id}>
              <div className="row" style={{ gap: 16 }}>
                <Ring ratio={p.ratio} color={g.color}>
                  <span className="num" style={{ fontWeight: 700 }}>{pct(p.ratio)}</span>
                </Ring>
                <div className="grow">
                  <div className="row between">
                    <span style={{ fontWeight: 700, fontSize: 17 }} className="ellipsis">{g.name}</span>
                    <button className="icon-btn" style={{ width: 32, height: 32 }} onClick={() => setEditing(g)} aria-label="Editar">
                      <Icon name="settings" size={16} />
                    </button>
                  </div>
                  <div className="num" style={{ fontWeight: 600, marginTop: 4 }}>
                    {eur(p.current)} <span className="muted small">/ {eur(g.target)}</span>
                  </div>
                  <div className="small muted" style={{ marginTop: 4 }}>
                    {p.left === 0 ? '¡Conseguido! 🎉' : <>Faltan <span className="num">{eur(p.left)}</span></>}
                    {p.perMonth !== null && <> · <span className="num">{eur(p.perMonth)}</span>/mes hasta {monthLabel(g.deadline!).toLowerCase()}</>}
                  </div>
                  <div className="small muted">{g.mode === 'account' ? `Sigue el saldo de ${acc?.name ?? '—'}` : 'Aportaciones a mano'}</div>
                </div>
              </div>
              {g.mode === 'manual' && (
                <button className="btn block" style={{ marginTop: 12 }} onClick={() => setAdding(g)}>
                  <Icon name="plus" size={18} /> Aportar / retirar
                </button>
              )}
            </div>
          )
        })}
      </div>

      {editing && <GoalEditor g={editing} onClose={() => setEditing(null)} />}
      {adding && <Contribute g={adding} onClose={() => setAdding(null)} />}
    </>
  )
}

function GoalEditor({ g, onClose }: { g: Partial<Goal>; onClose: () => void }) {
  const { saveGoal, deleteGoal, accounts, goals } = useStore()
  const [name, setName] = useState(g.name ?? '')
  const [target, setTarget] = useState(g.target ? toInput(g.target) : '')
  const [deadline, setDeadline] = useState(g.deadline ?? '')
  const [mode, setMode] = useState<Goal['mode']>(g.mode ?? 'manual')
  const [accountId, setAccountId] = useState(g.accountId ?? accounts.find((a) => a.type === 'colchon' && !a.archived)?.id ?? '')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const t = parseEuros(target)
  const error = !name.trim() ? 'Ponle un nombre' : !t || t <= 0 ? 'Escribe la cantidad objetivo' : mode === 'account' && !accountId ? 'Elige la cuenta' : ''

  function save() {
    if (error || !t) return
    saveGoal({
      id: g.id,
      name: name.trim(),
      target: t,
      deadline: deadline || undefined,
      mode,
      accountId: mode === 'account' ? accountId : undefined,
      saved: g.saved ?? 0,
      color: g.color ?? COLORS[goals.length % COLORS.length],
      order: g.order ?? goals.length,
      archived: false,
    })
    onClose()
  }

  return (
    <Sheet title={g.id ? 'Editar objetivo' : 'Nuevo objetivo'} onClose={onClose}>
      <label className="field">
        <span>Nombre</span>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Viaje, Portátil, Colchón" />
      </label>
      <label className="field">
        <span>Cantidad objetivo</span>
        <input className="input num" inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} placeholder="0,00" />
      </label>
      <label className="field">
        <span>Fecha límite (opcional)</span>
        <input className="input" type="month" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
      </label>
      <div className="field">
        <span>Cómo se mide el progreso</span>
        <div className="seg">
          <button className={mode === 'manual' ? 'on' : ''} onClick={() => setMode('manual')}>Aportaciones a mano</button>
          <button className={mode === 'account' ? 'on' : ''} onClick={() => setMode('account')}>Saldo de una cuenta</button>
        </div>
      </div>
      {mode === 'account' ? (
        <div className="field">
          <span>Cuenta</span>
          <div className="chips">
            {accounts.filter((a) => !a.archived && a.type !== 'tricount').map((a) => (
              <button key={a.id} className={`chip ${accountId === a.id ? 'on' : ''}`} onClick={() => setAccountId(a.id)}>{a.name}</button>
            ))}
          </div>
        </div>
      ) : (
        <div className="hint">Vas sumando lo que apartas para este objetivo, sin mover dinero entre cuentas.</div>
      )}
      <button className="btn primary block" disabled={!!error} onClick={save}>{error || 'Guardar'}</button>
      {g.id && (
        <button
          className="btn danger block"
          style={{ marginTop: 10 }}
          onClick={() => {
            if (!confirmDelete) return setConfirmDelete(true)
            deleteGoal(g.id!)
            onClose()
          }}
        >
          {confirmDelete ? 'Pulsa otra vez para borrar' : 'Borrar objetivo'}
        </button>
      )}
    </Sheet>
  )
}

function Contribute({ g, onClose }: { g: Goal; onClose: () => void }) {
  const { saveGoal } = useStore()
  const [text, setText] = useState('')
  const v = parseEuros(text)
  const apply = (sign: 1 | -1) => {
    if (!v || v <= 0) return
    const { id, ...rest } = g
    saveGoal({ id, ...rest, saved: Math.max(0, g.saved + sign * v) })
    onClose()
  }
  return (
    <Sheet title={g.name} onClose={onClose}>
      <div className="muted small">Llevas apartado</div>
      <div className="num" style={{ fontSize: 28, fontWeight: 700, marginBottom: 14 }}>{eur(g.saved)}</div>
      <input className="input amount-input num" inputMode="decimal" placeholder="0,00 €" value={text} onChange={(e) => setText(e.target.value)} autoFocus />
      <div className="row" style={{ marginTop: 12 }}>
        <button className="btn grow" disabled={!v || v <= 0} onClick={() => apply(-1)}>Retirar</button>
        <button className="btn primary grow" disabled={!v || v <= 0} onClick={() => apply(1)}>Aportar</button>
      </div>
    </Sheet>
  )
}
