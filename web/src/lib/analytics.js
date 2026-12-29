import { app } from '../firebase'

// Resolves to what is available: { analytics, performance } plus the SDK functions. The SDKs load after the
// first paint. Calls made before then wait their turn, in order.
let telemetry = null
let quizTrace = null
const onceKeys = new Set()

async function load() {
  const [a, p] = await Promise.all([import('firebase/analytics'), import('firebase/performance')])
  const sdk = { ...a, trace: p.trace }
  try {
    if (await a.isSupported()) sdk.analytics = a.getAnalytics(app)
  } catch (err) {
    console.warn('Analytics unavailable', err)
  }
  try {
    sdk.performance = p.getPerformance(app)
  } catch (err) {
    console.warn('Performance unavailable', err)
  }
  return sdk
}

export function initTelemetry() {
  telemetry ||= load().catch(() => ({})) // blocked or offline: every call below then does nothing
}

/** Runs `use` once the SDKs are in. Telemetry never breaks the page. */
const withSdk = (use) => telemetry?.then(use).catch((err) => console.warn('Telemetry failed', err))

export function track(eventName, params = {}) {
  withSdk((sdk) => sdk.analytics && sdk.logEvent(sdk.analytics, eventName, { ...params, app_surface: 'web_discovery' }))
}

/** Fire at most once per browser tab for a given key (prevents effect re-run spam). */
export function trackOnce(key, eventName, params = {}) {
  if (onceKeys.has(key)) return
  onceKeys.add(key)
  track(eventName, params)
}

export function trackScreen(screenName) {
  trackOnce(`screen:${screenName}`, 'screen_view', {
    firebase_screen: screenName,
    firebase_screen_class: 'DiscoveryApp',
    screen_name: screenName,
  })
}

export function identifyUser(uid, props = {}) {
  withSdk(({ analytics, setUserId, setUserProperties }) => {
    if (!analytics || !uid) return
    setUserId(analytics, uid)
    if (Object.keys(props).length) setUserProperties(analytics, props)
  })
}

export function startQuizTrace() {
  withSdk((sdk) => {
    if (!sdk.performance) return
    quizTrace?.stop()
    quizTrace = sdk.trace(sdk.performance, 'quiz_session')
    quizTrace.start()
  })
}

export function stopQuizTrace(attrs = {}) {
  withSdk(() => {
    if (!quizTrace) return
    Object.entries(attrs).forEach(([key, value]) => {
      if (value != null) quizTrace.putAttribute(String(key).slice(0, 32), String(value).slice(0, 100)) // the SDK's limits
    })
    quizTrace.stop()
    quizTrace = null
  })
}
