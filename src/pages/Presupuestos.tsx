// Presupuestos: cada categoría de gasto con su barra. Y pestaña de ingresos (de dónde viene el dinero).
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { MonthPicker, Progress, Sheet } from '../components/ui'
import { useStore } from '../data/store'
import { budgetRows, monthStats, totalBudget } from '../lib/calc'
import { eur, parseEuros, pct, toInput } from '../lib/money'
import type { Category } from '../types'
import { useUI } from '../uiContext'

const COLORS = ['#F5A524', '#FF8A65', '#BA68C8', '#4DD0E1', '#64B5F6', '#81C784', '#F06292', '#FFD54F', '#9575CD', '#34C77B', '#4FC3F7', '#9AA0A6']

export function Presupuestos() {
  const { accounts, categories, txs } = useStore()
  const { month, setMonth } = useUI()
  const [tab, setTab] = useState<'expense' | 'income'>('expense')
  const [editing, setEditing] = useState<Partial<Category> | null>(null)
  const s = useMemo(() => monthStats(month, accounts, txs), [month, accounts, txs])
  // Las categorías automáticas (Comisiones, Efectivo sin detallar…) solo se muestran si tienen gasto
  const rows = budgetRows(categories, s)
    .filter((r) => !(r.category.system && r.spent === 0))
    .sort((a, b) => b.spent - a.spent)
  const budget = totalBudget(categories)
  const incomeCats = categories
    .filter((c) => c.kind === 'income' && !c.archived)
    .map((c) => ({ c, v: s.incomeByCategory[c.id] ?? 0 }))
    .sort((a, b) => b.v - a.v)

  return (
    <>
      <div className="page-head">
        <h1>Presupuestos</h1>
        <MonthPicker month={month} onChange={setMonth} />
      </div>
      <div className="seg" style={{ marginBottom: 14, maxWidth: 360 }}>
        <button className={tab === 'expense' ? 'on' : ''} onClick={() => setTab('expense')}>Gastos</button>
        <button className={tab === 'income' ? 'on' : ''} onClick={() => setTab('income')}>Ingresos</button>
      </div>

      {tab === 'expense' ? (
        <>
          <div className="card" style={{ marginBottom: 14 }}>
            <div className="row between" style={{ marginBottom: 8 }}>
              <span className="muted">Total del mes</span>
              <span className="num" style={{ fontWeight: 700 }}>{eur(s.expense)} {budget > 0 && <span className="muted">/ {eur(budget)}</span>}</span>
            </div>
            {budget > 0 && <Progress ratio={s.expense / budget} />}
          </div>
          <div className="grid three">
            {rows.map((r) => (
              <CategoryCard key={r.category.id} c={r.category} spent={r.spent} onEdit={() => setEditing(r.category)} />
            ))}
          </div>
        </>
      ) : (
        <div className="card list">
          {incomeCats.map(({ c, v }) => (
            <button className="item" key={c.id} onClick={() => setEditing(c)}>
              <i className="dot" style={{ background: c.color }} />
              <span className="grow">{c.name}</span>
              <span className="muted small">{s.income ? pct(v / s.income) : ''}</span>
              <span className="num green" style={{ fontWeight: 600, minWidth: 90, textAlign: 'right' }}>{eur(v)}</span>
            </button>
          ))}
        </div>
      )}

      <button className="btn" style={{ marginTop: 14 }} onClick={() => setEditing({ kind: tab })}>
        <Icon name="plus" size={18} /> Nueva categoría
      </button>

      {editing && <CategoryEditor c={editing} onClose={() => setEditing(null)} />}
    </>
  )
}

function CategoryCard({ c, spent, onEdit }: { c: Category; spent: number; onEdit: () => void }) {
  const nav = useNavigate()
  const ratio = c.budget ? spent / c.budget : NaN
  const left = c.budget ? c.budget - spent : 0
  return (
    <div className="card">
      <div className="row between" style={{ marginBottom: 10 }}>
        <button className="row grow" onClick={() => nav(`/movimientos?categoria=${c.id}`)} style={{ textAlign: 'left' }}>
          <i className="dot" style={{ background: c.color }} />
          <span className="ellipsis" style={{ fontWeight: 600 }}>{c.name}</span>
        </button>
        <button className="icon-btn" style={{ width: 32, height: 32 }} onClick={onEdit} aria-label="Editar">
          <Icon name="settings" size={16} />
        </button>
      </div>
      <div className="num" style={{ fontSize: 20, fontWeight: 700 }}>
        {eur(spent)} {c.budget ? <span className="muted small">/ {eur(c.budget)}</span> : null}
      </div>
      {c.budget ? (
        <>
          <div style={{ margin: '10px 0 6px' }}><Progress ratio={ratio} /></div>
          <div className={`small ${left < 0 ? 'red' : 'muted'}`}>
            {left >= 0 ? 'Quedan ' : 'Te has pasado '}<span className="num">{eur(Math.abs(left))}</span> · {pct(ratio)}
          </div>
        </>
      ) : (
        <div className="small muted" style={{ marginTop: 6 }}>Sin presupuesto</div>
      )}
    </div>
  )
}

function CategoryEditor({ c, onClose }: { c: Partial<Category>; onClose: () => void }) {
  const { saveCategory, categories } = useStore()
  const [name, setName] = useState(c.name ?? '')
  const [budget, setBudget] = useState(c.budget ? toInput(c.budget) : '')
  const [color, setColor] = useState(c.color ?? COLORS[categories.length % COLORS.length])
  const kind = c.kind ?? 'expense'

  function save(archived = c.archived ?? false) {
    saveCategory({
      id: c.id,
      name: name.trim() || 'Sin nombre',
      kind,
      color,
      budget: kind === 'expense' ? parseEuros(budget) || null : null,
      order: c.order ?? categories.length,
      archived,
      system: c.system,
    })
    onClose()
  }

  return (
    <Sheet title={c.id ? 'Editar categoría' : kind === 'income' ? 'Nueva categoría de ingreso' : 'Nueva categoría de gasto'} onClose={onClose}>
      <label className="field">
        <span>Nombre</span>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      {kind === 'expense' && (
        <label className="field">
          <span>Presupuesto mensual (vacío = sin presupuesto)</span>
          <input className="input num" inputMode="decimal" value={budget} onChange={(e) => setBudget(e.target.value)} placeholder="0,00" />
        </label>
      )}
      <div className="field">
        <span>Color</span>
        <div className="chips">
          {COLORS.map((col) => (
            <button
              key={col}
              onClick={() => setColor(col)}
              aria-label={col}
              style={{ width: 32, height: 32, borderRadius: 10, background: col, outline: color === col ? '3px solid var(--text)' : 'none', outlineOffset: 2 }}
            />
          ))}
        </div>
      </div>
      <button className="btn primary block" onClick={() => save()}>Guardar</button>
      {c.id && !c.system && (
        <button className="btn block" style={{ marginTop: 10 }} onClick={() => save(!c.archived)}>
          <Icon name="archive" size={18} /> {c.archived ? 'Recuperar' : 'Archivar (se oculta, el historial se conserva)'}
        </button>
      )}
    </Sheet>
  )
}
