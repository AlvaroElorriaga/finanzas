// Estructura general: login → (si no hay datos) bienvenida → app con menú y pantallas.
import { useCallback, useEffect, useState } from 'react'
import { HashRouter, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { Icon } from './components/Icon'
import { TxForm, type TxDraft } from './components/TxForm'
import { useStore } from './data/store'
import { currentMonth } from './lib/dates'
import { parseEuros } from './lib/money'
import { Ajustes } from './pages/Ajustes'
import { Bienvenida } from './pages/Bienvenida'
import { Cuentas } from './pages/Cuentas'
import { Inicio } from './pages/Inicio'
import { Login } from './pages/Login'
import { Mas } from './pages/Mas'
import { Movimientos } from './pages/Movimientos'
import { Objetivos } from './pages/Objetivos'
import { Presupuestos } from './pages/Presupuestos'
import { Reportes } from './pages/Reportes'
import { UICtx, useUI } from './uiContext'

const NAV = [
  { to: '/', label: 'Inicio', icon: 'home' },
  { to: '/movimientos', label: 'Movimientos', icon: 'list' },
  { to: '/presupuestos', label: 'Presupuestos', icon: 'target' },
  { to: '/objetivos', label: 'Objetivos', icon: 'flag' },
  { to: '/cuentas', label: 'Cuentas', icon: 'wallet' },
  { to: '/reportes', label: 'Reportes', icon: 'chart' },
  { to: '/ajustes', label: 'Ajustes', icon: 'settings' },
]

export default function App() {
  return (
    <HashRouter>
      <Shell />
    </HashRouter>
  )
}

function Shell() {
  const { user, loaded, accounts, categories } = useStore()
  const [month, setMonth] = useState(currentMonth())
  const [draft, setDraft] = useState<TxDraft | null>(null)
  const openTx = useCallback((d?: TxDraft) => setDraft(d ?? {}), [])
  const online = useOnline()

  if (user === undefined) return null // comprobando sesión
  if (!user) return <Login />
  if (!loaded) return <div className="login muted">Cargando…</div>
  if (accounts.length === 0 && categories.length === 0) return <Bienvenida />

  return (
    <UICtx.Provider value={{ month, setMonth, openTx }}>
      <ApplePayRoute />
      <div className="app">
        <aside className="sidebar">
          <div className="brand">
            <div className="brand-logo"><Icon name="chart" size={18} stroke={2.6} /></div>
            Finanzas
          </div>
          <button className="btn primary" onClick={() => openTx()}>
            <Icon name="plus" size={18} /> Nuevo movimiento
          </button>
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end className={({ isActive }) => `navlink ${isActive ? 'active' : ''}`}>
              <Icon name={n.icon} size={20} /> {n.label}
            </NavLink>
          ))}
        </aside>
        <main className="main">
          <Routes>
            <Route path="/" element={<Inicio />} />
            <Route path="/movimientos" element={<Movimientos />} />
            <Route path="/presupuestos" element={<Presupuestos />} />
            <Route path="/objetivos" element={<Objetivos />} />
            <Route path="/cuentas" element={<Cuentas />} />
            <Route path="/reportes" element={<Reportes />} />
            <Route path="/ajustes" element={<Ajustes />} />
            <Route path="/mas" element={<Mas />} />
            <Route path="*" element={<Inicio />} />
          </Routes>
        </main>
        <nav className="tabbar">
          <Tab to="/" icon="home" label="Inicio" />
          <Tab to="/movimientos" icon="list" label="Movimientos" />
          <button className="tab-plus" onClick={() => openTx()} aria-label="Nuevo movimiento">
            <Icon name="plus" size={26} stroke={2.6} />
          </button>
          <Tab to="/presupuestos" icon="target" label="Presupuestos" />
          <Tab to="/mas" icon="more" label="Más" />
        </nav>
      </div>
      {!online && (
        <div className="offline"><Icon name="cloudoff" size={14} /> Sin conexión · se sincronizará luego</div>
      )}
      {draft && <TxForm draft={draft} onClose={() => setDraft(null)} />}
    </UICtx.Provider>
  )
}

function Tab({ to, icon, label }: { to: string; icon: string; label: string }) {
  const { pathname } = useLocation()
  const active = to === '/mas' ? ['/mas', '/cuentas', '/reportes', '/ajustes', '/objetivos'].includes(pathname) : pathname === to
  return (
    <NavLink to={to} className={`tab ${active ? 'active' : ''}`}>
      <Icon name={icon} size={22} />
      {label}
    </NavLink>
  )
}

/**
 * Ruta especial para el atajo de Apple Pay:
 *   .../#/nuevo?importe=12,34&comercio=Mercadona&tarjeta=Santander
 * Abre el formulario ya rellenado y vuelve al inicio.
 */
function ApplePayRoute() {
  const loc = useLocation()
  const nav = useNavigate()
  const { openTx } = useUI()
  useEffect(() => {
    if (loc.pathname !== '/nuevo') return
    const q = new URLSearchParams(loc.search)
    const amount = parseEuros(q.get('importe') ?? '')
    openTx({
      type: 'expense',
      amount: amount !== null ? Math.abs(amount) : undefined,
      name: q.get('comercio')?.trim() || undefined,
      card: q.get('tarjeta')?.trim() || undefined,
    })
    nav('/', { replace: true })
  }, [loc, nav, openTx])
  return null
}

function useOnline() {
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])
  return online
}
