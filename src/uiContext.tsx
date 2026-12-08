// Estado de interfaz compartido entre pantallas: el mes que estás viendo
// y la función para abrir el formulario de movimiento desde cualquier sitio.
import { createContext, useContext } from 'react'
import type { TxDraft } from './components/TxForm'

export interface UI {
  month: string
  setMonth: (m: string) => void
  openTx: (draft?: TxDraft) => void
}

export const UICtx = createContext<UI | null>(null)

export function useUI() {
  const u = useContext(UICtx)
  if (!u) throw new Error('useUI fuera de UICtx')
  return u
}
