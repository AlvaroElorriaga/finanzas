// Piezas de interfaz reutilizables: hoja/diálogo, selector de mes, barra de progreso,
// gráfico circular y gráfico de barras.

import { useEffect, useState, type ReactNode } from 'react'
import { isPrivate, setPrivate } from '../lib/privacy'
import { addMonths, currentMonth, monthLabel } from '../lib/dates'
import { Icon } from './Icon'

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  // Bloquea el scroll de fondo mientras está abierta y cierra con Escape
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [onClose])
  return (
    <div className="backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={title}>
        <div className="sheet-grip" />
        <div className="sheet-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Cerrar">
            <Icon name="x" size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function MonthPicker({ month, onChange }: { month: string; onChange: (m: string) => void }) {
  const isCurrent = month >= currentMonth()
  return (
    <div className="month-picker">
      <button onClick={() => onChange(addMonths(month, -1))} aria-label="Mes anterior">
        <Icon name="left" size={18} />
      </button>
      <span onClick={() => onChange(currentMonth())}>{monthLabel(month)}</span>
      <button onClick={() => onChange(addMonths(month, 1))} disabled={isCurrent} aria-label="Mes siguiente">
        <Icon name="right" size={18} />
      </button>
    </div>
  )
}

/** Barra de presupuesto: verde < 80 %, naranja 80–100 %, roja si te pasas */
export function Progress({ ratio }: { ratio: number }) {
  const r = Number.isFinite(ratio) ? ratio : 0
  const cls = r > 1 ? 'over' : r >= 0.8 ? 'warn' : 'ok'
  return (
    <div className={`bar ${cls}`}>
      <i style={{ width: `${Math.min(r, 1) * 100}%` }} />
    </div>
  )
}

/** Gráfico circular hecho con círculos SVG: cada trozo es un trazo con un "hueco" calculado */
export function Donut({
  parts,
  size = 150,
  center,
}: {
  parts: { value: number; color: string }[]
  size?: number
  center?: ReactNode
}) {
  const total = parts.reduce((s, p) => s + p.value, 0)
  const stroke = size * 0.14
  const r = (size - stroke) / 2
  const C = 2 * Math.PI * r
  const gap = parts.length > 1 ? 3 : 0
  let offset = 0
  return (
    <div className="donut" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--panel-2)" strokeWidth={stroke} />
        {total > 0 &&
          parts.map((p, i) => {
            const len = (p.value / total) * C
            const el = (
              <circle
                key={i}
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={p.color}
                strokeWidth={stroke}
                strokeDasharray={`${Math.max(len - gap, 0.5)} ${C}`}
                strokeDashoffset={-offset}
                strokeLinecap="butt"
              />
            )
            offset += len
            return el
          })}
      </svg>
      <div className="donut-center">{center}</div>
    </div>
  )
}

/** Gráfico de barras dobles (ingresos vs gastos) con línea de ahorro */
export function BarsChart({
  data,
}: {
  data: { label: string; income: number; expense: number; saving: number }[]
}) {
  const W = 640
  const H = 240
  const pad = { l: 8, r: 8, t: 16, b: 32 }
  const max = Math.max(1, ...data.flatMap((d) => [d.income, d.expense]))
  const min = Math.min(0, ...data.map((d) => d.saving))
  const range = max - min
  const y = (v: number) => pad.t + ((max - v) / range) * (H - pad.t - pad.b)
  const slot = (W - pad.l - pad.r) / data.length
  const bw = Math.min(22, slot / 3.2)
  const cx = (i: number) => pad.l + slot * i + slot / 2
  const line = data.map((d, i) => `${i ? 'L' : 'M'}${cx(i)},${y(d.saving)}`).join(' ')
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Ingresos y gastos por mes">
      <line x1={pad.l} x2={W - pad.r} y1={y(0)} y2={y(0)} stroke="var(--line)" />
      {data.map((d, i) => (
        <g key={d.label}>
          <rect x={cx(i) - bw - 2} y={y(d.income)} width={bw} height={Math.max(0, y(0) - y(d.income))} rx={5} fill="var(--green)" />
          <rect x={cx(i) + 2} y={y(d.expense)} width={bw} height={Math.max(0, y(0) - y(d.expense))} rx={5} fill="var(--red)" opacity={0.85} />
          <text x={cx(i)} y={H - 6} textAnchor="middle" fontSize="17" fill="var(--muted)">
            {d.label}
          </text>
        </g>
      ))}
      <path d={line} fill="none" stroke="var(--accent)" strokeWidth={2.5} strokeLinejoin="round" />
      {data.map((d, i) => (
        <circle key={i} cx={cx(i)} cy={y(d.saving)} r={4} fill="var(--accent)" />
      ))}
    </svg>
  )
}

export function Delta({ value, invert = false }: { value: number | null; invert?: boolean }) {
  if (value === null || !Number.isFinite(value)) return <span className="delta muted">— vs mes anterior</span>
  const good = invert ? value <= 0 : value >= 0
  return (
    <span className={`delta ${good ? 'green' : 'red'}`}>
      {value >= 0 ? '↑' : '↓'} {Math.abs(Math.round(value * 100))} % vs mes anterior
    </span>
  )
}

/** Botón del ojo: oculta o muestra todas las cifras */
export function PrivacyButton() {
  const [on, setOn] = useState(isPrivate())
  return (
    <button
      className="icon-btn"
      onClick={() => {
        setPrivate(!on)
        setOn(!on)
      }}
      aria-label={on ? 'Mostrar saldos' : 'Ocultar saldos'}
      title={on ? 'Mostrar saldos' : 'Ocultar saldos'}
    >
      <Icon name={on ? 'eyeoff' : 'eye'} size={18} />
    </button>
  )
}

/** Barras apiladas (patrimonio por tipo de cuenta, mes a mes) */
export function StackedBars({
  data,
  series,
}: {
  data: { label: string; values: number[] }[]
  series: { name: string; color: string }[]
}) {
  const W = 640
  const H = 240
  const pad = { l: 8, r: 8, t: 26, b: 32 }
  const totals = data.map((d) => d.values.reduce((s, v) => s + Math.max(0, v), 0))
  const max = Math.max(1, ...totals)
  const slot = (W - pad.l - pad.r) / data.length
  const bw = Math.min(46, slot * 0.55)
  const h = (v: number) => (Math.max(0, v) / max) * (H - pad.t - pad.b)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Evolución del patrimonio">
      {data.map((d, i) => {
        const x = pad.l + slot * i + slot / 2 - bw / 2
        let y = H - pad.b
        return (
          <g key={d.label}>
            {d.values.map((v, j) => {
              const hh = h(v)
              y -= hh
              return hh > 0 ? <rect key={j} x={x} y={y} width={bw} height={hh} fill={series[j].color} rx={j === d.values.length - 1 ? 0 : 0} /> : null
            })}
            <text x={x + bw / 2} y={H - 6} textAnchor="middle" fontSize="17" fill="var(--muted)">{d.label}</text>
          </g>
        )
      })}
    </svg>
  )
}

/** Anillo de progreso (objetivos) */
export function Ring({ ratio, color, size = 84, children }: { ratio: number; color: string; size?: number; children?: ReactNode }) {
  const r = Math.min(Math.max(ratio, 0), 1)
  return <Donut size={size} parts={r > 0 ? [{ value: r, color }, { value: 1 - r, color: 'transparent' }] : []} center={children} />
}
