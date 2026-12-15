import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { verifyCertificate } from '../lib/api'
import { roleName } from '../lib/format'
import { avatarForRole } from '../lib/roleAvatars'
import { Header } from '../components/Chrome'
import LufyLoader from '../components/LufyLoader'

const longDate = (date) =>
  new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })

function Certificate({ c }) {
  const avatar = avatarForRole(c.roleId)
  return (
    <>
      <article className="certificate">
        <header>
          <img src="/lufy-icon.webp" alt="" width="56" height="56" />
          <strong>SapiensCampus</strong>
        </header>
        <p>This certifies that</p>
        <h1>{c.name}</h1>
        <p>
          completed the four-week <b>{roleName(c.roleId)}</b> mentorship{c.pathTitle ? <> on the <b>{c.pathTitle}</b> path</> : null}
          {c.programTitle ? <> in <b>{c.programTitle}</b></> : null}, which began on {longDate(c.startDate)}.
        </p>
        {avatar && <img className="certificate-mascot mascot" src={avatar.src} alt="" width="120" height="120" />}
        <footer>
          <span>Issued {longDate(c.issuedOn)}</span>
          <span>Certificate ID {c.id}</span>
          <span className="certificate-url">{window.location.href}</span>
        </footer>
      </article>
      <div className="no-print">
        <p role="status"><strong>This certificate is genuine.</strong></p>
        <button type="button" className="btn dark lg block" onClick={() => window.print()}>Print or save as PDF</button>
      </div>
    </>
  )
}

function Check({ id }) {
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let alive = true
    verifyCertificate(id)
      .then((d) => alive && setResult(d.certificate))
      .catch((e) => alive && setError(e))
    return () => {
      alive = false
    }
  }, [id, attempt])

  if (error) {
    return (
      <>
        <p className="form-error" role="alert">
          {error.status === 404 ? 'No certificate has this ID. Check the link.' : `Couldn’t check this certificate. ${error.message}`}
        </p>
        {error.status !== 404 && (
          <button type="button" className="btn dark" onClick={() => { setError(null); setAttempt(attempt + 1) }}>Try again</button>
        )}
      </>
    )
  }
  if (!result) {
    return (
      <div className="inline-loading" aria-busy="true">
        <LufyLoader size={88} label="Checking the certificate" />
        <p className="muted" aria-hidden="true">Checking the certificate…</p>
      </div>
    )
  }
  if (!result.valid) return <p className="form-error" role="alert">This certificate was withdrawn and is no longer valid.</p>
  return <Certificate c={result} />
}

/** Public: the certificate and its proof are the same page. */
export default function Verify() {
  const { id } = useParams()
  return (
    <>
      <div className="no-print"><Header login={false} /></div>
      <main className="pad verify">
        <Check key={id} id={id} />
      </main>
    </>
  )
}
