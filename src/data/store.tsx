// "Almacén" de datos de la app. Se suscribe a Firestore y reparte los datos a todas las
// pantallas mediante un contexto de React. También tiene las funciones para guardar y borrar.
//
// Importante: las escrituras NO se esperan con await. Sin conexión, Firestore las guarda en
// cola y las sube al volver la cobertura; si esperásemos, la pantalla se quedaría colgada.

import { onAuthStateChanged, type User } from 'firebase/auth'
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
  writeBatch,
} from 'firebase/firestore'
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { auth, db } from '../firebase'
import { balances } from '../lib/calc'
import type { Account, Category, Goal, Rules, SystemCategory, Template, Tx } from '../types'

export interface Store {
  user: User | null | undefined // undefined = todavía comprobando
  loaded: boolean
  accounts: Account[]
  categories: Category[]
  txs: Tx[]
  rules: Rules
  templates: Template[]
  goals: Goal[]
  bal: Record<string, number>
  saveTx: (t: Omit<Tx, 'id' | 'createdAt'> & { id?: string; createdAt?: number }) => void
  deleteTx: (id: string) => void
  saveAccount: (a: Omit<Account, 'id'> & { id?: string }) => void
  saveCategory: (c: Omit<Category, 'id'> & { id?: string }) => void
  rememberMerchant: (name: string, categoryId: string) => void
  saveTemplate: (t: Omit<Template, 'id'> & { id?: string }) => void
  deleteTemplate: (id: string) => void
  saveGoal: (g: Omit<Goal, 'id'> & { id?: string }) => void
  deleteGoal: (id: string) => void
  newId: () => string
  saveRules: (r: Rules) => Promise<void>
  batchWrite: (items: { col: 'accounts' | 'categories' | 'transactions' | 'templates' | 'goals'; id: string; data: object }[]) => Promise<void>
}

export const Ctx = createContext<Store | null>(null)

export const useStore = () => {
  const s = useContext(Ctx)
  if (!s) throw new Error('useStore fuera de StoreProvider')
  return s
}

/** Firestore no admite campos "undefined": los quitamos antes de guardar */
function clean<T extends object>(o: T): T {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T
}

const byOrder = (a: { order: number; name: string }, b: { order: number; name: string }) =>
  a.order - b.order || a.name.localeCompare(b.name)

// Categorías que la app necesita para "Cuadrar saldo". Tienen id fijo para no duplicarse.
export const SYSTEM_CATEGORIES: { system: SystemCategory; name: string; kind: Category['kind']; color: string }[] = [
  { system: 'intereses', name: 'Intereses', kind: 'income', color: '#4FC3F7' },
  { system: 'otros_ingreso', name: 'Otros', kind: 'income', color: '#9AA0A6' },
  { system: 'comisiones', name: 'Comisiones', kind: 'expense', color: '#9AA0A6' },
  { system: 'efectivo', name: 'Efectivo sin detallar', kind: 'expense', color: '#BCAAA4' },
  { system: 'ajustes', name: 'Ajustes', kind: 'expense', color: '#78909C' },
]

export function StoreProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null | undefined>(undefined)
  const [accounts, setAccounts] = useState<Account[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [txs, setTxs] = useState<Tx[]>([])
  const [rules, setRules] = useState<Rules>({ merchants: {} })
  const [templates, setTemplates] = useState<Template[]>([])
  const [goals, setGoals] = useState<Goal[]>([])
  const [loadedParts, setLoadedParts] = useState(0)

  useEffect(() => onAuthStateChanged(auth, setUser), [])

  // Cuando hay usuario, escuchamos sus colecciones. onSnapshot avisa de cada cambio
  // (también de los hechos desde el otro dispositivo).
  useEffect(() => {
    if (!user) return
    const base = `users/${user.uid}`
    let parts = 0
    const markLoaded = () => setLoadedParts(++parts)
    const seen = new Set<string>()
    const once = (k: string) => {
      if (!seen.has(k)) {
        seen.add(k)
        markLoaded()
      }
    }
    const unsubs = [
      onSnapshot(collection(db, base, 'accounts'), (s) => {
        setAccounts(s.docs.map((d) => ({ cards: [], ...d.data(), id: d.id }) as unknown as Account).sort(byOrder))
        once('a')
      }),
      onSnapshot(collection(db, base, 'categories'), (s) => {
        setCategories(s.docs.map((d) => ({ ...d.data(), id: d.id }) as Category).sort(byOrder))
        once('c')
      }),
      onSnapshot(collection(db, base, 'transactions'), (s) => {
        setTxs(
          s.docs
            .map((d) => ({ ...d.data(), id: d.id }) as Tx)
            .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt),
        )
        once('t')
      }),
      onSnapshot(collection(db, base, 'templates'), (s) => {
        setTemplates(s.docs.map((d) => ({ ...d.data(), id: d.id }) as Template).sort((a, b) => a.order - b.order || a.label.localeCompare(b.label)))
        once('p')
      }),
      onSnapshot(collection(db, base, 'goals'), (s) => {
        setGoals(s.docs.map((d) => ({ ...d.data(), id: d.id }) as Goal).sort(byOrder))
        once('g')
      }),
      onSnapshot(doc(db, base, 'meta', 'rules'), (s) => {
        setRules({ merchants: {}, ...(s.data() as Partial<Rules> | undefined) })
        once('r')
      }),
    ]
    return () => {
      unsubs.forEach((u) => u())
      setLoadedParts(0)
    }
  }, [user])

  const loaded = loadedParts >= 6

  // Si ya tienes datos, nos aseguramos de que existan las categorías de sistema y la cuenta Tricount.
  useEffect(() => {
    if (!user || !loaded || accounts.length + categories.length === 0) return
    const base = `users/${user.uid}`
    for (const sc of SYSTEM_CATEGORIES) {
      if (!categories.some((c) => c.system === sc.system)) {
        setDoc(doc(db, base, 'categories', `sys_${sc.system}`), {
          name: sc.name, kind: sc.kind, color: sc.color, budget: null, order: 900, archived: false, system: sc.system,
        }).catch(console.error)
      }
    }
    if (!accounts.some((a) => a.type === 'tricount')) {
      setDoc(doc(db, base, 'accounts', 'tricount'), {
        name: 'Tricount', type: 'tricount', initial: 0, archived: false, order: 99, cards: [],
      }).catch(console.error)
    }
  }, [user, loaded, accounts, categories])

  const bal = useMemo(() => balances(accounts, txs), [accounts, txs])

  const store = useMemo<Store>(() => {
    const base = () => `users/${user!.uid}`
    const newId = () => doc(collection(db, 'x')).id
    return {
      user,
      loaded,
      accounts,
      categories,
      txs,
      rules,
      templates,
      goals,
      bal,
      newId,
      saveTx: ({ id, ...t }) => {
        const data = clean({ ...t, createdAt: t.createdAt ?? Date.now() })
        setDoc(doc(db, base(), 'transactions', id ?? newId()), data).catch(console.error)
      },
      deleteTx: (id) => {
        deleteDoc(doc(db, base(), 'transactions', id)).catch(console.error)
      },
      saveAccount: ({ id, ...a }) => {
        setDoc(doc(db, base(), 'accounts', id ?? newId()), clean(a)).catch(console.error)
      },
      saveCategory: ({ id, ...c }) => {
        setDoc(doc(db, base(), 'categories', id ?? newId()), clean(c)).catch(console.error)
      },
      rememberMerchant: (key, categoryId) => {
        if (!key || rules.merchants[key] === categoryId) return
        setDoc(doc(db, base(), 'meta', 'rules'), { merchants: { [key]: categoryId } }, { merge: true }).catch(
          console.error,
        )
      },
      saveTemplate: ({ id, ...t }) => {
        setDoc(doc(db, base(), 'templates', id ?? newId()), clean(t)).catch(console.error)
      },
      deleteTemplate: (id) => {
        deleteDoc(doc(db, base(), 'templates', id)).catch(console.error)
      },
      saveGoal: ({ id, ...g }) => {
        setDoc(doc(db, base(), 'goals', id ?? newId()), clean(g)).catch(console.error)
      },
      deleteGoal: (id) => {
        deleteDoc(doc(db, base(), 'goals', id)).catch(console.error)
      },
      saveRules: async (r) => {
        await setDoc(doc(db, base(), 'meta', 'rules'), r, { merge: true })
      },
      batchWrite: async (items) => {
        // Firestore permite 500 operaciones por lote; troceamos por si acaso.
        for (let i = 0; i < items.length; i += 400) {
          const b = writeBatch(db)
          for (const it of items.slice(i, i + 400)) b.set(doc(db, base(), it.col, it.id), clean(it.data))
          await b.commit()
        }
      },
    }
  }, [user, loaded, accounts, categories, txs, rules, templates, goals, bal])

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>
}

/** Pequeños atajos para buscar por id */
export function useLookups() {
  const { accounts, categories } = useStore()
  return useMemo(() => {
    const acc = Object.fromEntries(accounts.map((a) => [a.id, a]))
    const cat = Object.fromEntries(categories.map((c) => [c.id, c]))
    return { acc, cat }
  }, [accounts, categories])
}
