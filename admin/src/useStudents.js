import { useEffect, useState } from 'react'
import { listApplications } from './api'

/** The tribe's students and everything the server derives about them. */
export function useStudents(tribeId) {
  const [data, setData] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = () =>
    listApplications(tribeId)
      .then((d) => {
        setData(d)
        setError('')
      })
      .catch((e) => setError(e.message))
  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tribeId])

  /** Runs one change. A refused change reloads, so the screen shows what is true now. */
  async function run(action) {
    setBusy(true)
    setError('')
    try {
      return await action()
    } catch (e) {
      await load()
      setError(e.message)
      return null
    } finally {
      setBusy(false)
    }
  }

  return { data, setData, busy, error, load, run }
}
