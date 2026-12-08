// Pestaña "Más" del iPhone: acceso a las secciones que no caben en la barra inferior
import { Link } from 'react-router-dom'
import { Icon } from '../components/Icon'

const ITEMS = [
  { to: '/objetivos', icon: 'flag', label: 'Objetivos', sub: 'Ahorrar para algo concreto' },
  { to: '/cuentas', icon: 'wallet', label: 'Cuentas', sub: 'Saldos, cuadrar saldo, tarjetas' },
  { to: '/reportes', icon: 'chart', label: 'Reportes', sub: 'Evolución, patrimonio y rentabilidad' },
  { to: '/ajustes', icon: 'settings', label: 'Ajustes', sub: 'Tema, plantillas, Apple Pay, copias' },
]

export function Mas() {
  return (
    <>
      <div className="page-head"><h1>Más</h1></div>
      <div className="card list">
        {ITEMS.map((i) => (
          <Link key={i.to} to={i.to} className="item" style={{ color: 'inherit', textDecoration: 'none' }}>
            <div className="avatar ic-accent"><Icon name={i.icon} size={20} /></div>
            <div className="grow">
              <div style={{ fontWeight: 600 }}>{i.label}</div>
              <div className="small muted">{i.sub}</div>
            </div>
            <Icon name="right" size={18} />
          </Link>
        ))}
      </div>
    </>
  )
}
