// Pantalla de inicio: resumen del mes y del patrimonio
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { TxRow } from '../components/TxRow'
import { Delta, Donut, MonthPicker, PrivacyButton, Progress } from '../components/ui'
import { useLookups, useStore } from '../data/store'
import { budgetedSpent, change, monthStats, totalBudget, wealth } from '../lib/calc'
import { addMonths, monthOf } from '../lib/dates'
import { eur, pct } from '../lib/money'
import { useUI } from '../uiContext'

function greeting() {
  const h = new Date().getHours()
  return h < 6 ? 'Buenas noches' : h < 14 ? 'Buenos días' : h < 21 ? 'Buenas tardes' : 'Buenas noches'
}

export function Inicio() {
  const { accounts, categories, txs, bal } = useStore()
  const { cat } = useLookups()
  const { month, setMonth, openTx } = useUI()

  const s = useMemo(() => monthStats(month, accounts, txs), [month, accounts, txs])
  const prev = useMemo(() => monthStats(addMonths(month, -1), accounts, txs), [month, accounts, txs])
  const w = wealth(accounts, bal)
  const budget = totalBudget(categories)
  const spentBudgeted = budgetedSpent(categories, s)
  const recent = txs.filter((t) => monthOf(t.date) === month).slice(0, 6)

  const parts = Object.entries(s.byCategory)
    .filter(([, v]) => v > 0)
    .map(([id, v]) => ({ id, value: v, color: cat[id]?.color ?? '#888', name: cat[id]?.name ?? 'Sin categoría' }))
    .sort((a, b) => b.value - a.value)
  const top = parts.slice(0, 5)
  const restValue = parts.slice(5).reduce((x, p) => x + p.value, 0)
  if (restValue > 0) top.push({ id: '_rest', value: restValue, color: '#6b7280', name: 'Resto' })

  // Se ocultan las archivadas y Tricount cuando están a cero
  const visibleAccounts = accounts.filter((a) => (!a.archived && a.type !== 'tricount') || bal[a.id] !== 0)

  return (
    <>
      <div className="page-head">
        <div>
          <div className="muted small">{greeting()}</div>
          <h1>Resumen</h1>
        </div>
        <div className="row">
          <PrivacyButton />
          <MonthPicker month={month} onChange={setMonth} />
        </div>
      </div>

      <div className="kpis">
        <div className="card kpi">
          <div className="label"><span className="badge-ic ic-green"><Icon name="down" size={16} /></span>Ingresos</div>
          <div className="value num">{eur(s.income)}</div>
          <Delta value={change(s.income, prev.income)} />
        </div>
        <div className="card kpi">
          <div className="label"><span className="badge-ic ic-red"><Icon name="up" size={16} /></span>Gastos</div>
          <div className="value num">{eur(s.expense)}</div>
          <Delta value={change(s.expense, prev.expense)} invert />
        </div>
        <div className="card kpi wide">
          <div className="label"><span className="badge-ic ic-accent"><Icon name="bolt" size={16} /></span>Ahorro</div>
          <div className="row between">
            <div className={`value num ${s.saving < 0 ? 'red' : ''}`}>{eur(s.saving)}</div>
            <div className="num" style={{ fontWeight: 700, color: 'var(--accent)' }}>{pct(s.rate)}</div>
          </div>
          <span className="delta muted">
            Tasa de ahorro{s.setAside !== 0 && <> · apartado <span className="num">{eur(s.setAside)}</span></>}
          </span>
        </div>
      </div>

      <div className="grid two" style={{ marginBottom: 14 }}>
        <div className="card">
          <div className="card-head">
            <h3>Gastos por categoría</h3>
            <Link className="link" to="/presupuestos">Presupuestos →</Link>
          </div>
          {s.expense === 0 ? (
            <div className="empty">Sin gastos este mes</div>
          ) : (
            <div className="donut-wrap">
              <Donut
                parts={top}
                center={
                  <div>
                    <div className="num" style={{ fontWeight: 700, fontSize: 18 }}>{eur(s.expense)}</div>
                    <div className="small muted">gastado</div>
                  </div>
                }
              />
              <div className="legend">
                {top.map((p) => (
                  <div className="row" key={p.id}>
                    <i className="dot" style={{ background: p.color }} />
                    <span className="grow ellipsis">{p.name}</span>
                    <span className="muted num">{pct(p.value / s.expense)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          {budget > 0 && (
            <div style={{ marginTop: 16 }}>
              <div className="row between small" style={{ marginBottom: 6 }}>
                <span className="muted">Presupuesto del mes</span>
                <span className="num">{eur(spentBudgeted)} de {eur(budget)}</span>
              </div>
              <Progress ratio={spentBudgeted / budget} />
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-head">
            <h3>Últimos movimientos</h3>
            <Link className="link" to="/movimientos">Ver todos →</Link>
          </div>
          {recent.length === 0 ? (
            <div className="empty">
              Nada apuntado este mes.
              <div style={{ marginTop: 10 }}>
                <button className="btn primary" onClick={() => openTx()}>Apuntar movimiento</button>
              </div>
            </div>
          ) : (
            <div className="list">
              {recent.map((t) => (
                <TxRow key={t.id} tx={t} showDate onClick={() => openTx(t)} />
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <h3>Patrimonio</h3>
          <Link className="link" to="/cuentas">Cuentas →</Link>
        </div>
        <div className="num" style={{ fontSize: 28, fontWeight: 700, marginBottom: 12 }}>{eur(w.total)}</div>
        <div className="kpis" style={{ marginBottom: 6 }}>
          <Mini label="Disponible" value={w.disponible} color="var(--green)" />
          <Mini label="Colchón" value={w.colchon} color="var(--blue)" />
          <Mini label="Invertido" value={w.invertido} color="var(--accent)" />
          {w.tricount !== 0 && <Mini label={w.tricount > 0 ? 'Te deben' : 'Debes'} value={Math.abs(w.tricount)} color="#BA68C8" />}
        </div>
        <div className="list">
          {visibleAccounts.map((a) => (
            <div className="item" key={a.id}>
              <span className="grow">{a.name}</span>
              <span className={`num ${bal[a.id] < 0 ? 'red' : ''}`}>{eur(bal[a.id] ?? 0)}</span>
            </div>
          ))}
        </div>
      </div>
    </>
  )
}

function Mini({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div style={{ background: 'var(--panel-2)', borderRadius: 14, padding: '10px 12px' }}>
      <div className="small muted row"><i className="dot" style={{ background: color }} />{label}</div>
      <div className="num" style={{ fontWeight: 700, marginTop: 4 }}>{eur(value)}</div>
    </div>
  )
}
