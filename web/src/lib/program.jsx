import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { fetchProgram, fetchPrograms } from './api'
import { useSession } from './session'

const ProgramContext = createContext(null)
export const useProgram = () => useContext(ProgramContext)

/** The student's state in one program, or with no id their program list. */
export function ProgramProvider({ id = '', children }) {
  const { user, profile } = useSession()
  const key = user ? `${user.uid}:${profile?.selectedRole?.id || ''}:${id}` : ''
  const [loaded, setLoaded] = useState({ key: '', data: null, error: '' })

  const show = useCallback((data) => setLoaded({ key, data, error: '' }), [key])

  const reload = useCallback(() => {
    if (!key) return Promise.resolve()
    return (id ? fetchProgram(id) : fetchPrograms())
      .then(show)
      .catch((err) => setLoaded((cur) => ({ key, data: cur.key === key ? cur.data : null, error: err.message })))
  }, [key, id, show])

  useEffect(() => {
    reload()
  }, [reload])

  // Anything loaded for another student or role is never shown.
  const ready = loaded.key === key
  const value = { data: ready ? loaded.data : null, error: ready ? loaded.error : '', reload, show }
  return <ProgramContext.Provider value={value}>{children}</ProgramContext.Provider>
}
