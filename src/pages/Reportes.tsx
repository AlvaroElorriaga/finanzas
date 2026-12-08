// Reportes: ingresos vs gastos de los últimos 6 meses
import { useMemo } from 'react'
import { BarsChart, MonthPicker } from '../components/ui'
import { useStore } from '../data/store'
import { series } from '../lib/calc'
import { monthLabel, monthShort } from '../lib/dates'
import { eur, pct } from '../lib/money'
import { useUI } from '../uiContext'

export function Reportes() {
  const { accounts, txs } = useStore()
  const { month, setMonth } = useUI()
  const data = useMemo(() => series(month, 6, accounts, txs), [month, accounts, txs])
  // Para las medias solo contamos meses con algún movimiento
  const active = data.filter((d) => d.income || d.expense)
  const avg = (k: 'income' | 'expense' | 'saving') =>
    active.length ? Math.round(active.reduce((s, d) => s + d[k], 0) / active.length) : 0

  return (
    <>
      <div className="page-head">
        <h1>Reportes</h1>
        <MonthPicker month={month} onChange={setMonth} />
      </div>

      <div className="kpis">
        <div className="card kpi"><div className="label">Ingreso medio</div><div className="value num green">{eur(avg('income'))}</div></div>
        <div className="card kpi"><div className="label">Gasto medio</div><div className="value num">{eur(avg('expense'))}</div></div>
        <div className="card kpi wide"><div className="label">Ahorro medio</div><div className="value num" style={{ color: 'var(--accent)' }}>{eur(avg('saving'))}</div></div>
      </div>

      <div className="card" style={{ marginBottom: 14 }}>
        <h3>Últimos 6 meses</h3>
        <div className="row small muted" style={{ marginBottom: 8 }}>
            <i className="dot" style={{ background: 'var(--green)' }} /> Ingresos
            <i className="dot" style={{ background: 'var(--red)' }} /> Gastos
            <i className="dot" style={{ background: 'var(--accent)' }} /> Ahorro
        </div>
        <BarsChart data={data.map((d) => ({ ...d, label: monthShort(d.month) }))} />
      </div>

      <div className="card list">
        {[...data].reverse().map((d) => (
          <div className="item" key={d.month}>
            <div className="grow">
              <div style={{ fontWeight: 600 }}>{monthLabel(d.month)}</div>
              <div className="small muted num">
                <span className="green">+{eur(d.income)}</span> · {d.expense ? `−${eur(d.expense)}` : eur(0)}
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div className={`num ${d.saving < 0 ? 'red' : ''}`} style={{ fontWeight: 700 }}>{eur(d.saving)}</div>
              <div className="small muted">{d.income ? pct(d.saving / d.income) : '—'}</div>
            </div>
          </div>
        ))}
      </div>
    </>
  )
}
