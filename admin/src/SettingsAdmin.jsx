import { getCampus, updateCampus } from './api'
import { Window, useAction, useData } from './ui'

export default function SettingsAdmin() {
  const { busy, flash, run, setError } = useAction()
  const [data, setData] = useData(getCampus, setError)
  const url = data?.campus.whatsappUrl || ''

  function save(e) {
    e.preventDefault()
    run(() => updateCampus({ whatsappUrl: url }), 'Campus WhatsApp URL saved')
  }

  return (
    <>
      {flash}
      <Window title="WhatsApp campus group">
        <form className="stack" onSubmit={save}>
          <label>
            <span>WhatsApp campus group URL</span>
            <input
              value={url}
              disabled={!data}
              onChange={(e) => setData({ campus: { whatsappUrl: e.target.value } })}
              placeholder="https://chat.whatsapp.com/…"
            />
          </label>
          <p className="muted" style={{ fontSize: 13 }}>
            Private. Only students you mark as admitted to campus see this link. Turn on “approve new members” in WhatsApp,
            since links can be forwarded.
          </p>
          <button type="submit" className="btn dark sm" disabled={busy || !data}>
            {busy ? 'Saving…' : 'Save campus config'}
          </button>
        </form>
      </Window>
    </>
  )
}
