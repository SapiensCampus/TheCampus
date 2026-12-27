import * as React from 'react'
import { isStacked } from '../../lib/medals'
import * as THREE from 'three'
import { RIM_PROFILE, backTexture, makeEnvironment, mascotTexture, type Medal } from './MedalCarousel'

// The centrepiece of the voting page: one big medal hanging on an awards ribbon from the top of the
// screen. It swings when the pointer sweeps past, spins into the next award when the category
// changes, and throws gold confetti when a vote is cast.

const TEXT = 1024 // the medal is under 800 device pixels wide on most screens
const PX = TEXT / 2048 // the sizes below were drawn for a 2048 square
const FACE_FONT = 'Archivo, "Arial Narrow", system-ui, sans-serif'

/** Paint now, and once more when the award font arrives if it isn't here yet. */
function paintWithFont(font: string, paint: () => void) {
  paint()
  if (document.fonts && !document.fonts.check(font)) document.fonts.load(font).then(paint).catch(() => {})
}

/** The engraved band between the rim and the mascot: words round the circle over a dotted ground. */
function bandTexture(ground: string, dots: string, words: string, year: string) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = TEXT
  const ctx = canvas.getContext('2d')!
  const texture = new THREE.CanvasTexture(canvas)
  texture.anisotropy = 8
  const font = `800 condensed ${216 * PX}px ${FACE_FONT}`
  paintWithFont(font, () => {
    const c = TEXT / 2
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.fillStyle = ground
    ctx.fillRect(0, 0, TEXT, TEXT)
    ctx.fillStyle = dots
    for (let ring = 0; ring < 3; ring++) {
      const r = [c * 0.73, c * 0.945, c * 0.975][ring]
      for (let i = 0; i < 150; i++) {
        const a = (i / 150) * Math.PI * 2
        ctx.beginPath()
        ctx.arc(c + Math.cos(a) * r, c + Math.sin(a) * r, 8 * PX, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    ctx.fillStyle = words
    ctx.font = font
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    // the name over the top, the year along the bottom, both the right way up
    const arc = (text: string, middle: number, dir: 1 | -1) => {
      const r = c * 0.838
      const chars = [...text]
      const widths = chars.map((ch) => (ctx.measureText(ch).width + 20 * PX) / r)
      let at = middle - (dir * widths.reduce((a, b) => a + b, 0)) / 2
      chars.forEach((ch, i) => {
        const a = at + (dir * widths[i]) / 2
        ctx.setTransform(1, 0, 0, 1, c + Math.cos(a) * r, c + Math.sin(a) * r)
        ctx.rotate(a + (dir * Math.PI) / 2)
        ctx.fillText(ch, 0, 0)
        at += dir * widths[i]
      })
    }
    arc('SAPIENS  AWARDS', -Math.PI / 2, 1)
    arc(`✦  ${year}  ✦`, Math.PI / 2, -1)
    texture.needsUpdate = true
  })
  return texture
}

/** Woven ribbon in greys, so the material's colour can tint it. */
function ribbonTexture(year: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 2048
  const ctx = canvas.getContext('2d')!
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  const font = `800 condensed 108px ${FACE_FONT}`
  paintWithFont(font, () => {
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.fillStyle = '#5c5c5c'
    ctx.fillRect(0, 0, 256, 2048)
    ctx.fillStyle = '#4c4c4c'
    for (let y = 0; y < 2048; y += 8) ctx.fillRect(0, y, 256, 3)
    ctx.fillStyle = '#f2f2f2'
    ctx.fillRect(16, 0, 9, 2048)
    ctx.fillRect(231, 0, 9, 2048)
    ctx.translate(128, 1024)
    ctx.rotate(-Math.PI / 2)
    ctx.fillStyle = '#ffffff'
    ctx.font = font
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(`SAPIENS ✦ ${year}`, -512, 4)
    ctx.fillText(`SAPIENS ✦ ${year}`, 512, 4)
    texture.needsUpdate = true
  })
  return texture
}

const LENGTH = 6.4 // pivot to medal centre
const CLASP = 1.27 // height of the metal bar above the medal's centre
const FLAKES = 150

interface Live {
  active: number
  celebrate: number
}

function createScene(mount: HTMLDivElement, medals: Medal[], year: string, live: Live) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.toneMapping = THREE.NeutralToneMapping ?? THREE.ACESFilmicToneMapping
  const canvas = renderer.domElement
  canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:pan-y'
  mount.appendChild(canvas)

  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const scene = new THREE.Scene()
  const env = makeEnvironment(renderer)
  scene.environment = env.texture
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 60)
  camera.position.set(0, 0, 10.5)

  const top = new THREE.DirectionalLight(0xffffff, 2.4) // the spotlight
  top.position.set(0.6, 7, 5)
  scene.add(top, new THREE.AmbientLight(0xffffff, 0.35))
  const rimLight = new THREE.PointLight(0xffffff, 40, 12, 2)
  scene.add(rimLight)

  const trash: Array<{ dispose: () => void }> = [env]
  const keep = <T extends { dispose: () => void }>(item: T) => (trash.push(item), item)

  const rimGeo = keep(new THREE.LatheGeometry(RIM_PROFILE.map(([r, h]) => new THREE.Vector2(r < 0.9 ? 0.88 + (r - 0.79) * 0.6 : r, h)), 160))
  const bodyGeo = keep(new THREE.CylinderGeometry(0.89, 0.89, 0.1, 120))
  const bandGeo = keep(new THREE.RingGeometry(0.6, 0.885, 160))
  const faceGeo = keep(new THREE.CircleGeometry(0.61, 96))
  const backGeo = keep(new THREE.CircleGeometry(0.885, 96))
  const lipGeo = keep(new THREE.TorusGeometry(0.61, 0.024, 16, 128))
  // The swivel between the bar and the medal, turned like a finial. It is round about the axis the medal
  // spins on and its foot is narrower than the rim, so the joint holds at every angle.
  const swivelShape = new THREE.SplineCurve(
    [[0.055, 1.25], [0.055, 1.185], [0.082, 1.168], [0.082, 1.15], [0.046, 1.134], [0.05, 1.12], [0.078, 1.095], [0.078, 1.07], [0.048, 1.045], [0.05, 1.03], [0.086, 1.005], [0.1, 0.975], [0.1, 0.94]].map(([x, y]) => new THREE.Vector2(x, y)),
  )
  const swivelGeo = keep(new THREE.LatheGeometry(swivelShape.getPoints(72).reverse(), 48))
  const claspGeo = keep(new THREE.CapsuleGeometry(0.075, 0.62, 10, 28))

  let shown = live.active

  /* pivot (top of the screen) > hang (falls in) > medal */
  const pivot = new THREE.Group()
  const holder = new THREE.Group()
  holder.position.y = -LENGTH
  pivot.add(holder)
  scene.add(pivot)
  // the medal and its swivel lean together from the bar, so they never come apart
  const lean = new THREE.Group()
  lean.position.y = CLASP
  const drop = new THREE.Group()
  drop.position.y = -CLASP
  lean.add(drop)
  holder.add(lean)

  const tones = medals.map((m) => ({ glow: new THREE.Color(m.metal.glow), rim: new THREE.Color(m.metal.rim) }))
  const bump = keep(bandTexture('#000000', '#777777', '#ffffff', year)) // the engraving is the same on every medal

  // A medal is made the first time it is needed; the ones not on show are made later, while the page is idle.
  const coins: Array<THREE.Group | undefined> = []
  const coinFor = (i: number) => {
    const made = coins[i]
    if (made) return made
    const m = medals[i]
    const { rim, face } = m.metal
    const rimMat = keep(new THREE.MeshPhysicalMaterial({ color: rim, metalness: 1, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.08, side: THREE.DoubleSide }))
    const bodyMat = keep(new THREE.MeshPhysicalMaterial({ color: face, metalness: 1, roughness: 0.4 }))
    const band = keep(bandTexture(face, rim, '#fffaf0', year))
    band.colorSpace = THREE.SRGBColorSpace
    const bandMat = keep(new THREE.MeshPhysicalMaterial({ map: band, bumpMap: bump, bumpScale: 1.2, metalness: 0.85, roughness: 0.32 }))
    const faceMat = keep(new THREE.MeshPhysicalMaterial({ map: keep(mascotTexture(m.image, face)), metalness: 0, roughness: 0.6, clearcoat: 0.35, clearcoatRoughness: 0.3, envMapIntensity: 0.45 }))
    const backMat = keep(new THREE.MeshPhysicalMaterial({ map: keep(backTexture(year, rim)), metalness: 0.4, roughness: 0.35, clearcoat: 1 }))
    const coin = new THREE.Group()
    const rimMesh = new THREE.Mesh(rimGeo, rimMat)
    const body = new THREE.Mesh(bodyGeo, bodyMat)
    rimMesh.rotation.x = body.rotation.x = Math.PI / 2
    const bandMesh = new THREE.Mesh(bandGeo, bandMat)
    bandMesh.position.z = 0.054
    const faceMesh = new THREE.Mesh(faceGeo, faceMat)
    faceMesh.position.z = 0.058
    const lip = new THREE.Mesh(lipGeo, rimMat)
    lip.position.z = 0.062
    const backMesh = new THREE.Mesh(backGeo, backMat)
    backMesh.position.z = -0.054
    backMesh.rotation.y = Math.PI
    coin.add(rimMesh, body, bandMesh, faceMesh, lip, backMesh)
    coin.visible = i === shown
    coin.scale.setScalar(1.18)
    coin.position.y = -0.18 // grows down from the swivel
    drop.add(coin)
    coins[i] = coin
    return coin
  }
  coinFor(live.active)

  // the swivel and bar that join the medal to the ribbon
  const metal = keep(new THREE.MeshPhysicalMaterial({ color: tones[live.active].rim.clone(), metalness: 1, roughness: 0.18, clearcoat: 1 }))
  drop.add(new THREE.Mesh(swivelGeo, metal))
  const clasp = new THREE.Mesh(claspGeo, metal)
  clasp.rotation.z = Math.PI / 2
  clasp.position.y = CLASP
  holder.add(clasp)

  // Two ribbon bands rising from inside the clasp and parting in a V. They leave the bar flat and
  // square, and only curve and turn further up, so no edge pokes through the metal.
  const BAND = 5.6
  const ribbonGeos = [-1, 1].map((side) => {
    const geo = keep(new THREE.PlaneGeometry(0.56, BAND, 10, 80))
    const spots = geo.attributes.position
    for (let i = 0; i < spots.count; i++) {
      const x = spots.getX(i)
      const y = spots.getY(i) + BAND / 2
      const free = THREE.MathUtils.smoothstep(y, 0.12, 1.4)
      const turn = side * 0.24 * free
      const wave = (Math.sin(y * 1.7) * 0.05 + Math.cos((x / 0.28) * 1.3) * 0.05) * free
      spots.setXYZ(i, x * Math.cos(turn) + side * 0.045 * y * free, y, wave - x * Math.sin(turn) + side * (0.012 + 0.04 * free))
    }
    geo.computeVertexNormals()
    return geo
  })
  const ribbonMap = keep(ribbonTexture(year))
  const ribbonMat = keep(new THREE.MeshPhysicalMaterial({ map: ribbonMap, color: tones[live.active].glow.clone(), roughness: 0.62, metalness: 0, sheen: 0.6, sheenRoughness: 0.5, side: THREE.DoubleSide, envMapIntensity: 0.55 }))
  const bands = ribbonGeos.map((geo) => {
    const strip = new THREE.Mesh(geo, ribbonMat)
    strip.position.y = CLASP
    holder.add(strip)
    return strip
  })

  // dust hanging in the light
  const dustGeo = keep(new THREE.BufferGeometry())
  const seeds = Float32Array.from({ length: 110 * 3 }, () => Math.random())
  const dustAt = new Float32Array(seeds.length)
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustAt, 3))
  const dustMat = keep(new THREE.PointsMaterial({ size: 0.028, color: 0xffe9b8, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }))
  const dust = new THREE.Points(dustGeo, dustMat)
  dust.frustumCulled = false
  scene.add(dust)

  // gold confetti, thrown when a vote lands
  const flakeGeo = keep(new THREE.PlaneGeometry(0.09, 0.05))
  const flakeMat = keep(new THREE.MeshStandardMaterial({ metalness: 0.9, roughness: 0.25, side: THREE.DoubleSide }))
  const flakes = keep(new THREE.InstancedMesh(flakeGeo, flakeMat, FLAKES))
  const flying = Array.from({ length: FLAKES }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Vector3() }))
  const golds = ['#ffd23f', '#fff1c2', '#e0a21b', '#ffc940']
  flying.forEach((_, i) => flakes.setColorAt(i, new THREE.Color(golds[i % golds.length])))
  flakes.visible = false
  flakes.frustumCulled = false
  scene.add(flakes)
  const dummy = new THREE.Object3D()
  let flakesUntil = 0

  /* ----- loop ----- */
  let lastActive = live.active
  let lastCelebrate = live.celebrate
  let elapsed = 0
  let last = performance.now()
  let swing = calm ? 0 : 0.16
  let speed = 0
  let fall = calm ? 0 : 5 // the medal drops in from above
  let fallSpeed = 0
  let spinAt = calm ? -10 : 0.25
  let rest = -0.5
  let lookX = 0
  let lookY = 0
  const pointer = { x: 0, y: 0, lastX: 0 }

  const onMove = (e: PointerEvent) => {
    const box = canvas.getBoundingClientRect()
    pointer.x = ((e.clientX - box.left) / box.width) * 2 - 1
    pointer.y = -(((e.clientY - box.top) / box.height) * 2 - 1)
    const dx = Math.max(-60, Math.min(60, e.clientX - pointer.lastX))
    pointer.lastX = e.clientX
    // sweeping past the medal pushes it
    if (!calm && Math.abs(pointer.x) < 0.45 && Math.abs(pointer.y) < 1) speed += dx * 0.0011
  }
  const onClick = () => {
    if (elapsed - spinAt > 1.4) spinAt = elapsed
  }
  window.addEventListener('pointermove', onMove, { passive: true })
  canvas.addEventListener('click', onClick)

  const throwConfetti = () => {
    flakes.visible = true
    flakesUntil = elapsed + 5
    flying.forEach((f) => {
      f.p.set((Math.random() - 0.5) * 0.8, rest, 0.6)
      const a = Math.random() * Math.PI * 2
      const push = 2 + Math.random() * 4
      f.v.set(Math.cos(a) * push, Math.abs(Math.sin(a)) * push + 1.5, Math.random() * 1.6)
      f.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6)
    })
  }

  const draw = (dt: number) => {
    elapsed += dt
    const ease = (k: number) => 1 - Math.exp(-dt * k)
    if (live.active !== lastActive) {
      const dir = live.active > lastActive ? 1 : -1
      lastActive = live.active
      spinAt = elapsed
      if (!calm) speed += dir * 0.42
    }
    if (live.celebrate !== lastCelebrate) {
      lastCelebrate = live.celebrate
      spinAt = elapsed
      if (!calm) throwConfetti()
    }

    // a damped pendulum, with a little breath so it never looks frozen
    speed += (-swing * 7.5 - speed * 0.95) * dt
    speed = Math.max(-0.7, Math.min(0.7, speed))
    swing += speed * dt
    fallSpeed += (-fall * 38 - fallSpeed * 7.5) * dt
    fall += fallSpeed * dt
    const breath = calm ? 0 : Math.sin(elapsed * 0.9) * 0.012
    pivot.position.y = LENGTH + rest + fall
    pivot.rotation.z = swing * 0.5 + breath

    lookX += (pointer.x - lookX) * ease(4)
    lookY += (pointer.y - lookY) * ease(4)
    const p = Math.min(1, Math.max(0, (elapsed - spinAt) / 1.5))
    const spin = calm ? 0 : (1 - (1 - p) ** 3) * Math.PI * 2
    // swap the medal while it is edge-on
    if (shown !== live.active && (calm || spin > Math.PI / 2)) {
      coinFor(shown).visible = false
      shown = live.active
      coinFor(shown).visible = true
    }
    const coin = coinFor(shown)
    coin.rotation.y = spin + (calm ? -0.2 : -0.2 + lookX * 0.35 + Math.sin(elapsed * 0.7) * 0.16 + speed * 0.8)
    lean.rotation.x = -0.04 - lookY * 0.08
    bands.forEach((strip) => (strip.rotation.z = -speed * 0.05))

    const tone = tones[live.active]
    const k = calm ? 1 : ease(5)
    ribbonMat.color.lerp(tone.glow, k)
    metal.color.lerp(tone.rim, k)
    rimLight.color.copy(ribbonMat.color)
    rimLight.position.set(0, rest, -2)

    if (!calm) {
      for (let i = 0; i < dustAt.length; i += 3) {
        const y = (seeds[i + 1] + elapsed * (0.008 + seeds[i + 2] * 0.016)) % 1
        dustAt[i] = (seeds[i] - 0.5) * 7 * camera.aspect * 0.6 + Math.sin(elapsed * 0.3 + i) * 0.15
        dustAt[i + 1] = (y - 0.5) * 5.4
        dustAt[i + 2] = (seeds[i + 2] - 0.5) * 3
      }
      dustGeo.attributes.position.needsUpdate = true
    } else dust.visible = false

    if (flakes.visible) {
      flying.forEach((f, i) => {
        f.v.y -= 4.6 * dt
        f.v.multiplyScalar(1 - 1.1 * dt)
        f.p.addScaledVector(f.v, dt)
        dummy.position.copy(f.p)
        dummy.rotation.set(f.r.x + elapsed * 5, f.r.y + elapsed * 4, f.r.z)
        dummy.updateMatrix()
        flakes.setMatrixAt(i, dummy.matrix)
      })
      flakes.instanceMatrix.needsUpdate = true
      if (elapsed > flakesUntil) flakes.visible = false
    }
    renderer.render(scene, camera)
  }

  let raf = 0
  let running = false
  let ready = false // the shaders have compiled
  let onScreen = false
  let gone = false

  // Slow graphics: draw fewer pixels, a step at a time, until the medal swings smoothly.
  let ratio = Math.min(window.devicePixelRatio || 1, 2)
  let slow = 0
  let timed = 0
  const adapt = (ms: number) => {
    if (elapsed < 2 || ratio <= 1 || ms > 250) return
    timed++
    if (ms > 24) slow++
    if (timed < 60) return
    if (slow > 30) {
      ratio = Math.max(1, ratio - 0.35)
      renderer.setPixelRatio(ratio)
    }
    timed = slow = 0
  }
  const frame = () => {
    raf = requestAnimationFrame(frame)
    const time = performance.now()
    adapt(time - last)
    const dt = Math.min((time - last) / 1000, 0.033)
    last = time
    draw(dt)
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
    // phones and upright tablets: come closer, so the medal fills the space above the words and sits at its foot
    const stacked = isStacked()
    const tall = stacked ? Math.max(3.9, 2.75 / camera.aspect) : 4.85 // how much of the scene fits, top to bottom
    camera.position.z = tall / (2 * Math.tan(THREE.MathUtils.degToRad(13)))
    camera.updateProjectionMatrix()
    rest = stacked ? 1.65 - tall / 2 : -0.42
  }
  const ro = new ResizeObserver(resize)
  ro.observe(mount)
  resize()
  const io = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting
    if (onScreen) start()
    else stop()
  })
  io.observe(mount)

  // Make the other medals one by one in idle time, textures uploaded, so picking one never stalls.
  const idle = window.requestIdleCallback ?? ((fn: () => void) => window.setTimeout(fn, 60))
  const makeRest = () => {
    const next = gone ? -1 : medals.findIndex((_, i) => !coins[i])
    if (next < 0) return
    coinFor(next).traverse((part) => {
      const map = ((part as THREE.Mesh).material as THREE.MeshPhysicalMaterial | undefined)?.map
      if (map) renderer.initTexture(map)
    })
    idle(makeRest)
  }

  // compile the shaders off the main thread, then let the medal drop
  const go = () => {
    if (gone) return
    ready = true
    start()
    window.setTimeout(() => idle(makeRest), 1500)
  }
  renderer.compileAsync(scene, camera).then(go, go)

  return () => {
    gone = true
    stop()
    ro.disconnect()
    io.disconnect()
    window.removeEventListener('pointermove', onMove)
    canvas.removeEventListener('click', onClick)
    trash.forEach((t) => t.dispose())
    renderer.dispose()
    canvas.remove()
  }
}

interface HangingMedalProps {
  medals: Medal[]
  active: number
  year: string
  /** Bump to spin the medal and throw confetti */
  celebrate?: number
  /** Flat picture of the active medal, for browsers without WebGL */
  fallback: string
  className?: string
}

export default function HangingMedal({ medals, active, year, celebrate = 0, fallback, className = '' }: HangingMedalProps) {
  const mount = React.useRef<HTMLDivElement>(null)
  const [failed, setFailed] = React.useState(false)
  const live = React.useRef<Live>({ active, celebrate })
  React.useEffect(() => {
    live.current.active = active
    live.current.celebrate = celebrate
  }, [active, celebrate])

  React.useEffect(() => {
    if (!mount.current) return
    try {
      return createScene(mount.current, medals, year, live.current)
    } catch {
      setFailed(true)
    }
  }, [medals, year])

  return (
    <div className={className} aria-hidden="true">
      {failed ? <img src={fallback} alt="" /> : <div ref={mount} style={{ width: '100%', height: '100%' }} />}
    </div>
  )
}
