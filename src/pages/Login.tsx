import { signInWithEmailAndPassword } from 'firebase/auth'
import { useState } from 'react'
import { Icon } from '../components/Icon'
import { isConfigured } from '../config'
import { auth } from '../firebase'

export function Login() {
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await signInWithEmailAndPassword(auth, email.trim(), pass)
    } catch (err) {
      const code = (err as { code?: string }).code ?? ''
      setError(
        code.includes('network')
          ? 'Sin conexión. Para el primer inicio de sesión necesitas internet.'
          : code.includes('too-many')
            ? 'Demasiados intentos. Espera un poco.'
            : 'Email o contraseña incorrectos.',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login">
      <form className="card" onSubmit={submit}>
        <div className="brand" style={{ padding: '0 0 18px' }}>
          <div className="brand-logo"><Icon name="chart" size={18} stroke={2.6} /></div>
          Finanzas
        </div>
        {!isConfigured && (
          <div className="hint warn">Falta la configuración de Firebase en src/config.ts.</div>
        )}
        <label className="field">
          <span>Email</span>
          <input className="input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="field">
          <span>Contraseña</span>
          <input className="input" type="password" autoComplete="current-password" value={pass} onChange={(e) => setPass(e.target.value)} />
        </label>
        {error && <div className="hint warn">{error}</div>}
        <button className="btn primary block" disabled={busy || !email || !pass}>
          {busy ? 'Entrando…' : 'Entrar'}
        </button>
        <p className="small muted" style={{ marginTop: 14, marginBottom: 0 }}>
          Solo tienes que entrar una vez en cada dispositivo.
        </p>
      </form>
    </div>
  )
}
