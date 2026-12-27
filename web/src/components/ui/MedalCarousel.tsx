import * as React from 'react'
import * as THREE from 'three'
import LightRays from './LightRays'

// A ring of 3D medals, one per award, adapted from a coin plan picker. Each medal has a polished rim
// in the role's colour, the role's mascot pressed into the front and the award year on the back. The
// picked medal turns to the front and spins; drag sideways to turn the ring, click a medal to pick it.

export interface MedalMetal {
  /** Polished outer ring */
  rim: string
  /** Inner face, behind the mascot */
  face: string
  /** Glow behind the medal at the front */
  glow: string
}

export interface Medal {
  id: string
  /** Mascot picture for the front face */
  image: string
  metal: MedalMetal
}

export interface MedalCarouselProps {
  medals: Medal[]
  /** Index of the medal at the front */
  active: number
  onPick: (index: number) => void
  /** Text on the back of every medal */
  back?: string
  /** Bump to spin the front medal once (e.g. after a nomination) */
  celebrate?: number
  className?: string
}

/* ------------------------------------------ 3D bits ---------------------------------------- */

/** Procedural studio lighting, so the metal has something to reflect (no HDR files). */
export function makeEnvironment(renderer: THREE.WebGLRenderer) {
  const pmrem = new THREE.PMREMGenerator(renderer)
  const env = new THREE.Scene()
  env.background = new THREE.Color(0x1b1c20)
  const trash: Array<{ dispose: () => void }> = []
  const panel = (w: number, h: number, power: number, pos: [number, number, number], color = 0xffffff) => {
    const geo = new THREE.PlaneGeometry(w, h)
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide })
    const mesh = new THREE.Mesh(geo, mat)
    mesh.position.set(...pos)
    mesh.lookAt(0, 0, 0)
    env.add(mesh)
    trash.push(geo, mat)
  }
  panel(22, 12, 7, [0, 14, 4]) // overhead softbox
  panel(3, 16, 12, [-14, 2, 8], 0xfff1e2) // warm strip, left
  panel(3, 16, 9, [14, 3, 7], 0xe4eeff) // cool strip, right
  panel(10, 7, 2.2, [-7, 5, 16]) // front fill
  panel(7, 6, 5, [8, 8, 15]) // front key
  panel(1, 12, 9, [1.5, 4, 17]) // thin strip for a crisp streak
  panel(26, 8, 2.6, [0, 6, -15]) // back rim
  panel(40, 40, 0.5, [0, -10, 0]) // floor bounce
  const target = pmrem.fromScene(env, 0.03)
  trash.forEach((t) => t.dispose())
  pmrem.dispose()
  return target
}

const FACE = 512

/** The front face: the mascot on a soft disc in the medal's face colour. Repaints once the picture loads. */
export function mascotTexture(src: string, face: string) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = FACE
  const ctx = canvas.getContext('2d')!
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  const paint = (img?: HTMLImageElement) => {
    const c = FACE / 2
    const bg = ctx.createRadialGradient(c, c * 0.8, 0, c, c, c)
    bg.addColorStop(0, '#ffffff')
    bg.addColorStop(1, face)
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, FACE, FACE)
    if (img) {
      const s = FACE * 0.86
      const r = Math.min(s / img.width, s / img.height)
      const w = img.width * r
      const h = img.height * r
      ctx.drawImage(img, c - w / 2, c - h / 2 + FACE * 0.02, w, h)
    }
    texture.needsUpdate = true
  }
  paint()
  const img = new Image()
  img.onload = () => paint(img)
  img.src = src
  return texture
}

/** The back face: the year, set large, with a small line above it. */
export function backTexture(text: string, face: string) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = FACE
  const ctx = canvas.getContext('2d')!
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  const paint = () => {
    const c = FACE / 2
    ctx.fillStyle = face
    ctx.fillRect(0, 0, FACE, FACE)
    ctx.fillStyle = '#141414'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = '800 38px Figtree, system-ui, sans-serif'
    ctx.fillText('STUDENT OF THE YEAR', c, c - 92)
    ctx.font = '700 150px "Lilita One", Figtree, system-ui, sans-serif'
    ctx.fillText(text, c, c + 22)
    ctx.font = '800 64px Figtree, system-ui, sans-serif'
    ctx.fillText('✦', c, c + 140)
    texture.needsUpdate = true
  }
  paint()
  document.fonts?.ready.then(paint)
  return texture
}

// Cross-section of the polished ring (radius, height), spun around the medal's axis.
export const RIM_PROFILE: Array<[number, number]> = [
  [0.79, 0.05], [0.8, 0.084], [0.826, 0.108], [0.862, 0.116], [0.94, 0.116], [0.976, 0.105], [0.995, 0.08], [1, 0.044],
  [1, -0.044], [0.995, -0.08], [0.976, -0.105], [0.94, -0.116], [0.862, -0.116], [0.826, -0.108], [0.8, -0.084], [0.79, -0.05],
]

interface SceneLive {
  active: number
  celebrate: number
  pick: (index: number) => void
  step: (dir: number) => void
}

function createScene(mount: HTMLDivElement, medals: Medal[], back: string, live: SceneLive) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.toneMapping = THREE.NeutralToneMapping ?? THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  const canvas = renderer.domElement
  canvas.style.cssText = 'display:block;width:100%;height:100%;outline:none;touch-action:pan-y'
  mount.appendChild(canvas)

  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const scene = new THREE.Scene()
  const envTarget = makeEnvironment(renderer)
  scene.environment = envTarget.texture
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 60)
  camera.position.set(0, 0.15, 10.5)
  camera.lookAt(0, 0, 0)

  const key = new THREE.DirectionalLight(0xffffff, 1.6)
  key.position.set(-3, 5, 6)
  scene.add(key)
  scene.add(new THREE.AmbientLight(0xffffff, 0.6))
  const neon = new THREE.PointLight(0xffffff, 26, 9, 2)
  neon.position.set(0, 0.1, -1.4)
  scene.add(neon)

  const trash: Array<{ dispose: () => void }> = [envTarget]
  const keep = <T extends { dispose: () => void }>(item: T) => (trash.push(item), item)

  const rimGeo = keep(new THREE.LatheGeometry(RIM_PROFILE.map(([x, y]) => new THREE.Vector2(x, y)), 128))
  const bodyGeo = keep(new THREE.CylinderGeometry(0.805, 0.805, 0.1, 96))
  const faceGeo = keep(new THREE.CircleGeometry(0.79, 96))
  const grooveGeo = keep(new THREE.TorusGeometry(0.79, 0.014, 12, 96))
  const hitGeo = keep(new THREE.CircleGeometry(1.08, 40))
  const hitMat = keep(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }))

  const count = medals.length
  const stepAngle = (Math.PI * 2) / Math.max(count, 3)
  const SPREAD = 2.7 // how far the side medals sit to the left and right
  const DEPTH = 1.7 // how far back they sit

  const coins = medals.map((medal, index) => {
    const rimMat = keep(new THREE.MeshPhysicalMaterial({ color: medal.metal.rim, metalness: 1, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.08, side: THREE.DoubleSide }))
    const bodyMat = keep(new THREE.MeshPhysicalMaterial({ color: medal.metal.face, metalness: 1, roughness: 0.4 }))
    // the pictures keep their own colours: little metal, a light clearcoat for a glossy enamel look
    const frontMat = keep(new THREE.MeshPhysicalMaterial({ map: keep(mascotTexture(medal.image, medal.metal.face)), metalness: 0.05, roughness: 0.45, clearcoat: 0.8, clearcoatRoughness: 0.2 }))
    const backMat = keep(new THREE.MeshPhysicalMaterial({ map: keep(backTexture(back, medal.metal.rim)), metalness: 0.35, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.1 }))
    const group = new THREE.Group()
    const tilt = new THREE.Group()
    const spin = new THREE.Group()
    group.add(tilt)
    tilt.add(spin)
    const rim = new THREE.Mesh(rimGeo, rimMat)
    rim.rotation.x = Math.PI / 2
    const body = new THREE.Mesh(bodyGeo, bodyMat)
    body.rotation.x = Math.PI / 2
    spin.add(rim, body)
    const front = new THREE.Mesh(faceGeo, frontMat)
    front.position.z = 0.052
    const backFace = new THREE.Mesh(faceGeo, backMat)
    backFace.position.z = -0.052
    backFace.rotation.y = Math.PI
    spin.add(front, backFace)
    ;[1, -1].forEach((side) => {
      const groove = new THREE.Mesh(grooveGeo, rimMat)
      groove.position.z = side * 0.055
      spin.add(groove)
    })
    const hit = new THREE.Mesh(hitGeo, hitMat)
    hit.userData.index = index
    group.add(hit)
    scene.add(group)
    const mats = [rimMat, bodyMat, frontMat, backMat]
    return { group, tilt, spin, hit, mats, base: mats.map((m) => m.color.clone()), spinAt: -10, kickAt: -10, hover: 0, glow: new THREE.Color(medal.metal.glow) }
  })


  /* ----- interaction ----- */
  const raycaster = new THREE.Raycaster()
  const ndc = new THREE.Vector2(0, 0)
  const pointer = { x: 0, y: 0, inside: false, downX: 0, downY: 0, down: false }
  let hovered = -1
  const hits = coins.map((c) => c.hit)
  const locate = (e: PointerEvent) => {
    const rect = canvas.getBoundingClientRect()
    ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1)
    pointer.x = ndc.x
    pointer.y = ndc.y
  }
  const probe = () => {
    raycaster.setFromCamera(ndc, camera)
    const hit = raycaster.intersectObjects(hits, false)[0]
    return hit ? (hit.object.userData.index as number) : -1
  }
  const onMove = (e: PointerEvent) => {
    locate(e)
    pointer.inside = true
    const next = probe()
    if (next !== hovered) {
      hovered = next
      if (next >= 0) coins[next].kickAt = elapsed
      canvas.style.cursor = next >= 0 ? 'var(--cur-pointer)' : ''
    }
  }
  const onLeave = () => {
    pointer.inside = false
    pointer.down = false
    hovered = -1
    canvas.style.cursor = ''
  }
  const onDown = (e: PointerEvent) => {
    locate(e)
    pointer.down = true
    pointer.downX = e.clientX
    pointer.downY = e.clientY
  }
  const onUp = (e: PointerEvent) => {
    if (!pointer.down) return
    pointer.down = false
    const dx = e.clientX - pointer.downX
    if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(e.clientY - pointer.downY)) {
      live.step(dx < 0 ? 1 : -1)
      return
    }
    locate(e)
    const index = probe()
    if (index < 0) return
    if (index === live.active) coins[index].spinAt = elapsed
    else live.pick(index)
  }
  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('pointerleave', onLeave)
  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('pointerup', onUp)
  canvas.addEventListener('pointercancel', onLeave)

  /* ----- loop ----- */
  let last = performance.now()
  let elapsed = 0
  let position = live.active
  let lastActive = live.active
  let lastCelebrate = live.celebrate
  let tiltX = 0
  let tiltY = 0
  let raf = 0
  let running = false
  let ready = false // the shaders have compiled
  let onScreen = false
  let gone = false
  const glowColor = coins[live.active]?.glow.clone() ?? new THREE.Color('#ffffff')

  const frame = () => {
    raf = requestAnimationFrame(frame)
    const time = performance.now()
    const dt = Math.min((time - last) / 1000, 0.05)
    last = time
    elapsed += dt
    const now = elapsed
    const ease = (k: number) => 1 - Math.exp(-dt * k)

    if (live.active !== lastActive) {
      lastActive = live.active
      if (coins[lastActive]) coins[lastActive].spinAt = now
    }
    if (live.celebrate !== lastCelebrate) {
      lastCelebrate = live.celebrate
      if (coins[lastActive]) coins[lastActive].spinAt = now
    }
    let diff = (live.active - position) % count
    if (diff > count / 2) diff -= count
    if (diff < -count / 2) diff += count
    position += calm ? diff : diff * ease(5.2)
    tiltX += ((pointer.inside ? pointer.y : 0) - tiltX) * ease(6)
    tiltY += ((pointer.inside ? pointer.x : 0) - tiltY) * ease(6)

    coins.forEach((coin, i) => {
      let d = (i - position) % count
      if (d > count / 2) d -= count
      if (d < -count / 2) d += count
      const angle = d * stepAngle
      const front = Math.max(0, 1 - Math.abs(d))
      // with six medals the far ones shrink away, so the ring reads as front, two sides and a hint behind
      const far = Math.min(1, Math.max(0, Math.abs(d) - 1))
      coin.hover += ((hovered === i ? 1 : 0) - coin.hover) * ease(9)
      // the medals that are not picked step back: smaller, lower, turned in toward the front one, and dimmed
      const side = 1 - front
      coin.group.position.set(
        Math.sin(angle) * SPREAD,
        Math.sin(now * 1.1 + i * 2.1) * 0.05 * front * (calm ? 0 : 1) - side * 0.18,
        (Math.cos(angle) - 1) * DEPTH - side * 0.5,
      )
      coin.group.scale.setScalar((1 + front * 0.3 + coin.hover * 0.08) * (1 - side * 0.22) * (1 - far * 0.35))
      coin.tilt.rotation.set(
        -0.12 - tiltX * 0.3 * front,
        -Math.sign(d) * Math.min(1, Math.abs(d)) * 0.62 - 0.3 * front + tiltY * 0.38 * front,
        -0.1 * front,
      )
      const spinP = Math.min(1, (now - coin.spinAt) / 1.15)
      const spin = calm ? 0 : (1 - Math.pow(1 - spinP, 3)) * Math.PI * 2
      const kickP = Math.min(1, (now - coin.kickAt) / 0.7)
      const kick = calm ? 0 : Math.sin(kickP * Math.PI * 2) * (1 - kickP) * 0.42
      coin.spin.rotation.y = spin + kick + Math.sin(now * 0.8 + i) * 0.14 * front * (calm ? 0 : 1)
      coin.spin.rotation.x = Math.cos(now * 0.65 + i) * 0.05 * front * (calm ? 0 : 1)
      const power = 0.25 + front * 0.87 + coin.hover * 0.3
      const shade = 0.32 + front * 0.68 + coin.hover * 0.3
      coin.mats.forEach((mat, m) => {
        mat.envMapIntensity = power
        mat.color.copy(coin.base[m]).multiplyScalar(Math.min(1, shade))
      })
    })

    const target = coins[live.active]?.glow
    if (target) glowColor.lerp(target, ease(4))
    neon.color.copy(glowColor)
    renderer.render(scene, camera)
  }
  const start = () => {
    if (running || !ready || !onScreen) return
    running = true
    last = performance.now()
    raf = requestAnimationFrame(frame)
  }
  const stop = () => {
    running = false
    cancelAnimationFrame(raf)
  }

  const resize = () => {
    const w = mount.clientWidth || 1
    const h = mount.clientHeight || 1
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    // keep the ring in frame on narrow screens by pulling the camera back
    camera.position.z = w / h < 1.15 ? 10.5 * (1.15 / (w / h)) ** 0.85 : 10.5
    camera.updateProjectionMatrix()
  }
  const ro = new ResizeObserver(resize)
  ro.observe(mount)
  resize()
  const io = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting
    if (onScreen) start()
    else stop()
  }, { threshold: 0.05 })
  io.observe(mount)
  // compile the shaders off the main thread, then start
  const go = () => {
    if (gone) return
    ready = true
    start()
  }
  renderer.compileAsync(scene, camera).then(go, go)

  return () => {
    gone = true
    stop()
    ro.disconnect()
    io.disconnect()
    canvas.removeEventListener('pointermove', onMove)
    canvas.removeEventListener('pointerleave', onLeave)
    canvas.removeEventListener('pointerdown', onDown)
    canvas.removeEventListener('pointerup', onUp)
    canvas.removeEventListener('pointercancel', onLeave)
    trash.forEach((t) => t.dispose())
    renderer.dispose()
    canvas.remove()
  }
}

/* ---------------------------------------- component ---------------------------------------- */

export function MedalCarousel({ medals, active, onPick, back = String(new Date().getFullYear()), celebrate = 0, className = '' }: MedalCarouselProps) {
  const mount = React.useRef<HTMLDivElement>(null)
  const [failed, setFailed] = React.useState(false)

  const live = React.useRef<SceneLive>({ active, celebrate, pick: () => {}, step: () => {} })
  live.current.active = active
  live.current.celebrate = celebrate
  live.current.pick = onPick
  live.current.step = (dir) => onPick((active + dir + medals.length) % medals.length)

  const signature = medals.map((m) => `${m.id}|${m.image}|${Object.values(m.metal).join(',')}`).join(';') + back
  React.useEffect(() => {
    const el = mount.current
    if (!el || !medals.length) return
    try {
      return createScene(el, medals, back, live.current)
    } catch {
      setFailed(true)
    }
    // the scene is rebuilt only when the medals change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature])

  const glow = medals[active]?.metal.glow ?? '#ffd23f'
  return (
    <div className={`mc ${className}`} aria-hidden="true" style={{ '--mc-glow': glow } as React.CSSProperties}>
      {/* the award stage: light rays from above in the front medal's colour, over twinkling sparkles */}
      <div className="mc-stars" />
      <div className="mc-floor" />
      <div className="mc-horizon" />
      <LightRays
        className="mc-rays"
        raysOrigin="top-center"
        raysColor={glow}
        raysSpeed={0.8}
        lightSpread={0.6}
        rayLength={1.6}
        rayDensity={1.2}
        glow={0.8}
        haze={0.35}
        atmosphere={0.4}
        intensity={0.95}
        fadeDistance={1.1}
        followMouse
        mouseInfluence={0.15}
      />
      {failed ? (
        <div className="mc-flat">
          {medals.map((m, i) => (
            <button
              key={m.id}
              type="button"
              tabIndex={-1}
              className={i === active ? 'is-on' : ''}
              onClick={() => onPick(i)}
              style={{ '--rim': m.metal.rim, '--face': m.metal.face } as React.CSSProperties}
            >
              <img src={m.image} alt="" />
            </button>
          ))}
        </div>
      ) : (
        <div ref={mount} className="mc-mount" />
      )}
    </div>
  )
}

export default MedalCarousel
