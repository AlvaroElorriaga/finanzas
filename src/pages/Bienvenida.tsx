// Primera vez: importar la copia (desde Notion) o empezar con categorías por defecto.
import { useState } from 'react'
import { ImportButton } from './Ajustes'
import { useStore } from '../data/store'

const DEFAULT_CATS = [
  ['comida', 'Comida', 'expense', '#F5A524', 5000],
  ['bares', 'Bares', 'expense', '#FF8A65', 4000],
  ['ocio', 'Ocio', 'expense', '#BA68C8', 5000],
  ['ropa', 'Ropa', 'expense', '#4DD0E1', 3000],
  ['coche', 'Coche', 'expense', '#64B5F6', 6000],
  ['subscripciones', 'Suscripciones', 'expense', '#81C784', 3000],
  ['extras', 'Extras', 'expense', '#F06292', 3000],
  ['nomina', 'Nómina', 'income', '#34C77B', null],
  ['familia', 'Familia', 'income', '#F48FB1', null],
  ['ventas', 'Ventas', 'income', '#9575CD', null],
] as const

export function Bienvenida() {
  const { batchWrite } = useStore()
  const [busy, setBusy] = useState(false)

  async function fromScratch() {
    setBusy(true)
    await batchWrite([
      { col: 'accounts', id: 'principal', data: { name: 'Cuenta principal', type: 'diario', initial: 0, archived: false, order: 1, cards: [] } },
      ...DEFAULT_CATS.map(([id, name, kind, color, budget], i) => ({
        col: 'categories' as const,
        id,
        data: { name, kind, color, budget, order: i, archived: false },
      })),
    ])
  }

  return (
    <div className="login">
      <div className="card">
        <h2 style={{ marginBottom: 8 }}>Bienvenido a Finanzas</h2>
        <p className="muted" style={{ marginTop: 0 }}>Aún no hay datos en tu cuenta. ¿Cómo quieres empezar?</p>
        <ImportButton label="Importar archivo (Notion o copia)" primary />
        <button className="btn block" style={{ marginTop: 10 }} disabled={busy} onClick={fromScratch}>
          Empezar de cero
        </button>
      </div>
    </div>
  )
}
