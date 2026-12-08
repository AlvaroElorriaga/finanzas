// Reportes: ingresos vs gastos de los últimos 6 meses
import { useMemo } from 'react'
import { BarsChart, MonthPicker, StackedBars } from '../components/ui'
import { useStore } from '../data/store'
import { incomeInYear, investmentStats, series, wealthAt } from '../lib/calc'
import { monthLabel, monthShort } from '../lib/dates'
import { eur, eurSigned, pct } from '../lib/money'
import { useUI } from '../uiContext'

export function Reportes() {
  const { accounts, categories, txs, bal } = useStore()
  const { month, setMonth } = useUI()
  const data = useMemo(() => series(month, 6, accounts, txs), [month, accounts, txs])
  // Para las medias solo contamos meses con algún movimiento
  const active = data.filter((d) => d.income || d.expense)
  const year = month.slice(0, 4)
  const investments = accounts.filter((a) => a.type === 'inversion' && !a.archived)
  const interestCat = categories.find((c) => c.system === 'intereses')?.id
  const interests = incomeInYear(interestCat, txs, year)
  // El patrimonio solo se dibuja desde el mes del primer movimiento (antes no hay datos reales)
  const firstMonth = txs.length ? txs[txs.length - 1].date.slice(0, 7) : month
  const wealthSeries = useMemo(
    () =>
      data.filter((d) => d.month >= firstMonth).map((d) => {
        const w = wealthAt(d.month, accounts, txs)
        return { label: monthShort(d.month), values: [w.disponible, w.colchon, w.invertido], total: w.disponible + w.colchon + w.invertido }
      }),
    [data, accounts, txs, firstMonth],
  )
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

      <div className="grid two" style={{ marginBottom: 14 }}>
        <div className="card">
          <h3>Evolución del patrimonio</h3>
          <div className="row small muted" style={{ marginBottom: 8 }}>
            <i className="dot" style={{ background: 'var(--green)' }} /> Disponible
            <i className="dot" style={{ background: 'var(--blue)' }} /> Colchón
            <i className="dot" style={{ background: 'var(--accent)' }} /> Invertido
          </div>
          <StackedBars
            data={wealthSeries}
            series={[{ name: 'Disponible', color: 'var(--green)' }, { name: 'Colchón', color: 'var(--blue)' }, { name: 'Invertido', color: 'var(--accent)' }]}
          />
          <div className="row between small" style={{ marginTop: 6 }}>
            <span className="muted">Fin de {monthLabel(month).toLowerCase()}</span>
            <span className="num" style={{ fontWeight: 700 }}>{eur(wealthSeries[wealthSeries.length - 1]?.total ?? 0)}</span>
          </div>
        </div>

        <div className="card">
          <h3>Inversión y rendimientos</h3>
          {investments.map((a) => {
            const st = investmentStats(a, txs, bal, year)
            return (
              <div key={a.id} style={{ marginBottom: 14 }}>
                <div style={{ fontWeight: 600, marginBottom: 6 }}>{a.name}</div>
                <div className="list">
                  <div className="item"><span className="grow muted">Aportado</span><span className="num">{eur(st.contributed)}</span></div>
                  <div className="item"><span className="grow muted">Valor actual</span><span className="num">{eur(st.value)}</span></div>
                  <div className="item">
                    <span className="grow muted">Rentabilidad</span>
                    <span className={`num ${st.gain < 0 ? 'red' : 'green'}`} style={{ fontWeight: 700 }}>
                      {eurSigned(st.gain)} · {Number.isFinite(st.ratio) ? `${st.ratio >= 0 ? '+' : ''}${(st.ratio * 100).toFixed(2).replace('.', ',')} %` : '—'}
                    </span>
                  </div>
                </div>
              </div>
            )
          })}
          <div className="item" style={{ borderTop: '1px solid var(--line)' }}>
            <span className="grow muted">Intereses cobrados en {year}</span>
            <span className="num green" style={{ fontWeight: 700 }}>{eur(interests)}</span>
          </div>
          <div className="small muted" style={{ marginTop: 8 }}>
            Para que la rentabilidad sea real, actualiza el valor de la inversión con "Cuadrar saldo" en Cuentas.
          </div>
        </div>
      </div>

      <div className="card list">
        {[...data].reverse().filter((d) => d.income || d.expense).map((d) => (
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
