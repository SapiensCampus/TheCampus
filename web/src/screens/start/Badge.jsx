import { Component, Suspense, lazy, useState } from 'react'

// Three.js comes with it, so it loads apart from the rest of the app
const Badge3D = lazy(() => import('./Badge3D'))

export function useWebGL() {
  const [gl] = useState(() => {
    try {
      const c = document.createElement('canvas')
      return Boolean(c.getContext('webgl2') || c.getContext('webgl'))
    } catch {
      return false
    }
  })
  return gl
}

/** The 3D student badge, or `fallback` if WebGL or the 3D code fails. */
export default class Badge extends Component {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    const { fallback = null, ...badge } = this.props
    return this.state.failed ? fallback : <Suspense fallback={null}><Badge3D {...badge} /></Suspense>
  }
}
