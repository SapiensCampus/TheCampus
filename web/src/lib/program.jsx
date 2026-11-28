import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { fetchProgram } from './api'
import { useSession } from './session'

const ProgramContext = createContext(null)
export const useProgram = () => useContext(ProgramContext)

const LIVE_KEY = 'sapiens-program-live'

function rememberedLive() {
  try {
    return localStorage.getItem(LIVE_KEY) === '1'
  } catch {
    return false
  }
}

/**
 * The student's mentorship state. `live` turns true once any tribe has opened signup;
 * until then the app shows the old lesson journey.
 */
export function ProgramProvider({ children }) {
  const { user, profile } = useSession()
  const key = user ? `${user.uid}:${profile?.selectedRole?.id || ''}` : ''
  const [loaded, setLoaded] = useState({ key: '', data: null, error: '' })

  const show = useCallback(
    (data) => {
      try {
        localStorage.setItem(LIVE_KEY, data.live ? '1' : '')
      } catch {
        // Private mode: the flag is only a fallback for failed loads.
      }
      setLoaded({ key, data, error: '' })
    },
    [key]
  )

  const reload = useCallback(() => {
    if (!key) return Promise.resolve()
    return fetchProgram()
      .then(show)
      .catch((err) => setLoaded((cur) => ({ key, data: cur.key === key ? cur.data : null, error: err.message })))
  }, [key, show])

  useEffect(() => {
    reload()
  }, [reload])

  const ready = loaded.key === key
  const data = ready ? loaded.data : null
  const value = {
    data,
    live: data ? data.live : Boolean(user) && rememberedLive(),
    loading: Boolean(key) && !ready,
    error: ready ? loaded.error : '',
    reload,
    show,
  }
  return <ProgramContext.Provider value={value}>{children}</ProgramContext.Provider>
}
