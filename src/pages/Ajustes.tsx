// Ajustes: tema, atajo de Apple Pay, copias de seguridad y sesión
import { signOut } from 'firebase/auth'
import { useRef, useState } from 'react'
import { Icon } from '../components/Icon'
import { backupToWrites, download, makeBackup, parseBackup, toCSV } from '../data/backup'
import { useStore } from '../data/store'
import { auth } from '../firebase'
import { today } from '../lib/dates'
import { getTheme, setTheme, type Theme } from '../lib/theme'

export function Ajustes() {
  const { user, accounts, categories, txs, rules, templates, goals, deleteTemplate } = useStore()
  const [theme, setT] = useState<Theme>(getTheme())
  const [copied, setCopied] = useState(false)
  const appUrl = `${location.origin}${location.pathname}#/nuevo`

  return (
    <>
      <div className="page-head"><h1>Ajustes</h1></div>
      <div className="grid two">
        <div className="card">
          <h3>Apariencia</h3>
          <div className="seg">
            {([['dark', 'Oscuro'], ['light', 'Claro'], ['system', 'Sistema']] as const).map(([v, l]) => (
              <button key={v} className={theme === v ? 'on' : ''} onClick={() => { setTheme(v); setT(v) }}>{l}</button>
            ))}
          </div>
        </div>

        <div className="card">
          <h3 className="row"><Icon name="bolt" size={18} /> Atajo de Apple Pay</h3>
          <p className="small muted" style={{ marginTop: 0 }}>
            Dirección que debe abrir el atajo (añadiendo importe, comercio y tarjeta):
          </p>
          <div className="input small" style={{ wordBreak: 'break-all', marginBottom: 10 }}>
            {appUrl}?importe=…&comercio=…&tarjeta=…
          </div>
          <button
            className="btn block"
            onClick={() => {
              navigator.clipboard?.writeText(appUrl).then(() => setCopied(true))
            }}
          >
            {copied ? '¡Copiada!' : 'Copiar dirección base'}
          </button>
        </div>

        <div className="card">
          <h3>Plantillas</h3>
          {templates.length === 0 ? (
            <p className="small muted" style={{ margin: 0 }}>
              Aún no tienes. Al apuntar un movimiento, activa "Guardar como plantilla" y aparecerá como botón ⚡ en el formulario.
            </p>
          ) : (
            <div className="list">
              {templates.map((t) => (
                <div className="item" key={t.id}>
                  <span className="grow">⚡ {t.label} <span className="small muted">· {t.name || 'sin concepto'}</span></span>
                  <button className="icon-btn" style={{ width: 32, height: 32 }} onClick={() => deleteTemplate(t.id)} aria-label={`Borrar ${t.label}`}>
                    <Icon name="x" size={16} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <h3>Copias de seguridad</h3>
          <button className="btn block" onClick={() => download(`finanzas-movimientos-${today()}.csv`, toCSV(txs, accounts, categories), 'text/csv;charset=utf-8')}>
            <Icon name="download" size={18} /> Exportar movimientos (CSV para Excel)
          </button>
          <button
            className="btn block"
            style={{ marginTop: 10 }}
            onClick={() => download(`finanzas-copia-${today()}.json`, JSON.stringify(makeBackup(accounts, categories, txs, rules, templates, goals)), 'application/json')}
          >
            <Icon name="download" size={18} /> Copia completa (JSON, restaurable)
          </button>
          <div style={{ marginTop: 10 }}>
            <ImportButton label="Importar / restaurar copia" />
          </div>
        </div>

        <div className="card">
          <h3>Sesión</h3>
          <p className="small muted" style={{ marginTop: 0 }}>{user?.email}</p>
          <button className="btn block danger" onClick={() => signOut(auth)}>
            <Icon name="logout" size={18} /> Cerrar sesión en este dispositivo
          </button>
        </div>
      </div>
    </>
  )
}

/** Botón que abre el selector de archivos e importa una copia JSON */
export function ImportButton({ label, primary = false }: { label: string; primary?: boolean }) {
  const { batchWrite, saveRules } = useStore()
  const input = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  async function onFile(file: File) {
    setBusy(true)
    setMsg('Importando…')
    try {
      const b = parseBackup(await file.text())
      await batchWrite(backupToWrites(b))
      if (b.rules) await saveRules(b.rules)
      setMsg(`Importado: ${b.accounts.length} cuentas, ${b.categories.length} categorías y ${b.transactions.length} movimientos.`)
    } catch (e) {
      setMsg(`No se pudo importar: ${(e as Error).message}`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <input
        ref={input}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) onFile(f)
          e.target.value = ''
        }}
      />
      <button className={`btn block ${primary ? 'primary' : ''}`} disabled={busy} onClick={() => input.current?.click()}>
        <Icon name="upload" size={18} /> {label}
      </button>
      {msg && <div className="hint" style={{ marginTop: 10, marginBottom: 0 }}>{msg}</div>}
    </>
  )
}
