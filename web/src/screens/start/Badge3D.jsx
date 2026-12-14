import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Canvas, extend, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer, RoundedBox } from '@react-three/drei'
import { BallCollider, CuboidCollider, Physics, RigidBody, useRopeJoint, useSphericalJoint } from '@react-three/rapier'
import { MeshLineGeometry, MeshLineMaterial } from 'meshline'

extend({ MeshLineGeometry, MeshLineMaterial })

// A student badge on a lanyard, simulated: grab it, drag it, throw it. The face is drawn
// on a canvas from the profile answers, so it updates as the student types.

const W = 800
const H = 1125
const CORAL = '#ff6a3d'
const CREAM = '#f4f1ea'
const YELLOW = '#ffd23f'
const INK = '#141414'

function roundRect(g, x, y, w, h, r) {
  g.beginPath()
  g.moveTo(x + r, y)
  g.arcTo(x + w, y, x + w, y + h, r)
  g.arcTo(x + w, y + h, x, y + h, r)
  g.arcTo(x, y + h, x, y, r)
  g.arcTo(x, y, x + w, y, r)
  g.closePath()
}

// split text into at most `max` lines that fit `width`; the last line gets an ellipsis if cut
function wrap(g, text, width, max) {
  const words = String(text).split(/\s+/)
  const lines = []
  let line = ''
  for (const w of words) {
    const t = line ? `${line} ${w}` : w
    if (g.measureText(t).width <= width || !line) line = t
    else {
      lines.push(line)
      line = w
    }
  }
  if (line) lines.push(line)
  if (lines.length > max) {
    const kept = lines.slice(0, max)
    let last = kept[max - 1]
    while (g.measureText(`${last}…`).width > width && last.length) last = last.slice(0, -1)
    kept[max - 1] = `${last}…`
    return kept
  }
  return lines
}

function drawFront(g, face, lufy) {
  g.clearRect(0, 0, W, H)
  g.save()
  roundRect(g, 0, 0, W, H, 44)
  g.clip()

  // top block: the name, set large
  g.fillStyle = CORAL
  g.fillRect(0, 0, W, 730)

  const name = face.name || 'Your name'
  let size = 170
  let lines
  do {
    g.font = `800 ${size}px Figtree, system-ui, sans-serif`
    lines = wrap(g, name, W - 110, 2)
    size -= 6
  } while ((lines.some((l) => g.measureText(l).width > W - 110) || (lines.length > 1 && size > 120)) && size > 70)
  g.fillStyle = face.name ? INK : 'rgba(20,20,20,0.32)'
  g.textBaseline = 'alphabetic'
  let y = 110 + size
  for (const l of lines) {
    g.fillText(l, 55, y)
    y += size * 0.98
  }

  // college and department, or a soft bar where they will go
  y += 34
  g.font = '700 42px Figtree, system-ui, sans-serif'
  for (const v of [face.college, face.department]) {
    if (v) {
      for (const l of wrap(g, v, W - 110, 2)) {
        g.fillStyle = INK
        g.fillText(l, 55, y)
        y += 52
      }
    } else {
      g.fillStyle = 'rgba(20,20,20,0.14)'
      roundRect(g, 55, y - 30, 380, 26, 13)
      g.fill()
      y += 52
    }
    y += 6
  }

  g.font = '500 34px ui-monospace, "SF Mono", Menlo, monospace'
  g.fillStyle = INK
  g.fillText(`STUDENT${face.year ? ` · ${face.year}` : ''}`.split('').join(String.fromCharCode(8202)), 55, 690)

  // bottom: cream art panel and a yellow strip
  g.fillStyle = CREAM
  g.fillRect(0, 730, 620, H - 730)
  g.fillStyle = YELLOW
  g.fillRect(620, 730, W - 620, H - 730)

  g.strokeStyle = INK
  g.lineWidth = 12
  g.lineCap = 'round'
  g.beginPath()
  g.moveTo(-20, 930)
  g.bezierCurveTo(80, 760, 160, 1010, 260, 880)
  g.bezierCurveTo(330, 790, 420, 740, 450, 830)
  g.bezierCurveTo(470, 900, 380, 960, 560, 920)
  g.stroke()

  g.font = '800 250px Figtree, system-ui, sans-serif'
  g.fillStyle = INK
  g.fillText('Campus', -18, 1205)

  if (lufy?.complete && lufy.naturalWidth) g.drawImage(lufy, 520, 760, 76, 76)

  // rubber stamp
  g.save()
  g.translate(150, 800)
  g.rotate(-0.17)
  g.font = '700 46px DynaPuff, system-ui, sans-serif'
  const stamp = face.ready ? 'Ready!' : 'Sapiens'
  const sw = g.measureText(stamp).width + 44
  g.fillStyle = CREAM
  roundRect(g, -sw / 2, -36, sw, 72, 16)
  g.fill()
  g.strokeStyle = '#e0473b'
  g.lineWidth = 6
  g.stroke()
  g.fillStyle = '#e0473b'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(stamp, 0, 2)
  g.restore()

  g.save()
  g.translate(710, 928)
  g.rotate(Math.PI / 2)
  g.font = '800 70px Figtree, system-ui, sans-serif'
  g.fillStyle = INK
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText('SAPIENS', 0, 0)
  g.restore()

  // punched slot for the clip
  g.fillStyle = '#26262a'
  roundRect(g, W / 2 - 42, 30, 84, 30, 15)
  g.fill()
  g.restore()
}

function drawBack(g, lufy) {
  g.clearRect(0, 0, W, H)
  g.save()
  roundRect(g, 0, 0, W, H, 44)
  g.clip()
  g.fillStyle = YELLOW
  g.fillRect(0, 0, W, H)
  g.fillStyle = 'rgba(20,20,20,0.12)'
  for (let x = 20; x < W; x += 44) for (let y = 20; y < H; y += 44) {
    g.beginPath()
    g.arc(x, y, 4, 0, Math.PI * 2)
    g.fill()
  }
  if (lufy?.complete && lufy.naturalWidth) g.drawImage(lufy, W / 2 - 170, 300, 340, 340)
  g.fillStyle = INK
  g.textAlign = 'center'
  g.font = '800 88px Figtree, system-ui, sans-serif'
  g.fillText('SapiensCampus', W / 2, 780)
  g.font = '700 46px DynaPuff, system-ui, sans-serif'
  g.fillText('Explore. Evelve. Engineer.', W / 2, 860)
  g.fillStyle = '#26262a'
  roundRect(g, W / 2 - 42, 30, 84, 30, 15)
  g.fill()
  g.restore()
}

function useCanvasTexture(draw, deps) {
  const canvas = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = W
    c.height = H
    return c
  }, [])
  const texture = useMemo(() => {
    const t = new THREE.CanvasTexture(canvas)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return t
  }, [canvas])
  useEffect(() => {
    const g = canvas.getContext('2d')
    const run = () => {
      draw(g)
      texture.needsUpdate = true
    }
    run()
    // redraw once the web fonts are in
    document.fonts?.ready.then(run)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return texture
}

function strapTexture() {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 64
  const g = c.getContext('2d')
  g.fillStyle = YELLOW
  g.fillRect(0, 0, c.width, c.height)
  g.fillStyle = INK
  g.font = '800 34px Figtree, system-ui, sans-serif'
  g.textBaseline = 'middle'
  g.fillText('SAPIENS  ✦  SAPIENS  ✦', 14, 34)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  document.fonts?.ready.then(() => {
    g.fillStyle = YELLOW
    g.fillRect(0, 0, c.width, c.height)
    g.fillStyle = INK
    g.fillText('SAPIENS  ✦  SAPIENS  ✦', 14, 34)
    t.needsUpdate = true
  })
  return t
}

function Band({ face, kick, calm }) {
  const band = useRef()
  const fixed = useRef()
  const j1 = useRef()
  const j2 = useRef()
  const j3 = useRef()
  const card = useRef()
  const vec = useMemo(() => new THREE.Vector3(), [])
  const ang = useMemo(() => new THREE.Vector3(), [])
  const rot = useMemo(() => new THREE.Vector3(), [])
  const dir = useMemo(() => new THREE.Vector3(), [])
  const { width, height } = useThree((s) => s.size)
  const [curve] = useState(
    () => new THREE.CatmullRomCurve3([new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]),
  )
  const [dragged, drag] = useState(false)
  const [hovered, hover] = useState(false)

  const lufy = useMemo(() => {
    const img = new Image()
    img.src = '/lufy-icon.webp'
    return img
  }, [])
  const [lufyReady, setLufyReady] = useState(false)
  useEffect(() => {
    if (lufy.complete) setLufyReady(true)
    else lufy.onload = () => setLufyReady(true)
  }, [lufy])

  const front = useCanvasTexture((g) => drawFront(g, face, lufy), [face.name, face.college, face.department, face.year, face.ready, lufyReady])
  const back = useCanvasTexture((g) => drawBack(g, lufy), [lufyReady])
  const strap = useMemo(strapTexture, [])

  const seg = { type: 'dynamic', canSleep: true, colliders: false, angularDamping: 2, linearDamping: 2 }
  useRopeJoint(fixed, j1, [[0, 0, 0], [0, 0, 0], 1])
  useRopeJoint(j1, j2, [[0, 0, 0], [0, 0, 0], 1])
  useRopeJoint(j2, j3, [[0, 0, 0], [0, 0, 0], 1])
  useSphericalJoint(j3, card, [[0, 0, 0], [0, 1.45, 0]])

  useEffect(() => {
    if (!hovered) return undefined
    document.body.style.cursor = dragged ? 'grabbing' : 'grab'
    return () => {
      document.body.style.cursor = 'auto'
    }
  }, [hovered, dragged])

  // a nudge whenever the student moves to another question
  const firstKick = useRef(true)
  useEffect(() => {
    if (firstKick.current) {
      firstKick.current = false
      return
    }
    if (calm || !card.current) return
    card.current.wakeUp()
    card.current.applyImpulse({ x: (kick % 2 ? 1 : -1) * 4, y: 1.5, z: -1 }, true)
    card.current.applyTorqueImpulse({ x: 0, y: (kick % 2 ? -1 : 1) * 0.35, z: 0 }, true)
  }, [kick, calm])

  useFrame((state, delta) => {
    if (dragged) {
      vec.set(state.pointer.x, state.pointer.y, 0.5).unproject(state.camera)
      dir.copy(vec).sub(state.camera.position).normalize()
      vec.add(dir.multiplyScalar(state.camera.position.length()))
      ;[card, j1, j2, j3, fixed].forEach((r) => r.current?.wakeUp())
      card.current?.setNextKinematicTranslation({ x: vec.x - dragged.x, y: vec.y - dragged.y, z: vec.z - dragged.z })
    }
    if (fixed.current && j1.current && j2.current && j3.current && card.current) {
      // smooth the middle joints so the strap does not jitter
      ;[j1, j2].forEach((r) => {
        if (!r.current.lerped) r.current.lerped = new THREE.Vector3().copy(r.current.translation())
        const d = Math.max(0.1, Math.min(1, r.current.lerped.distanceTo(r.current.translation())))
        r.current.lerped.lerp(r.current.translation(), delta * (10 + d * 40))
      })
      curve.points[0].copy(j3.current.translation())
      curve.points[1].copy(j2.current.lerped)
      curve.points[2].copy(j1.current.lerped)
      curve.points[3].copy(fixed.current.translation())
      band.current.geometry.setPoints(curve.getPoints(32))
      // turn the card back to face the viewer
      ang.copy(card.current.angvel())
      rot.copy(card.current.rotation())
      card.current.setAngvel({ x: ang.x, y: ang.y - rot.y * 0.25, z: ang.z })
    }
  })

  curve.curveType = 'chordal'

  return (
    <>
      <group position={[0, 4.1, 0]}>
        <RigidBody ref={fixed} {...seg} type="fixed" />
        <RigidBody position={[0.5, 0, 0]} ref={j1} {...seg}>
          <BallCollider args={[0.1]} />
        </RigidBody>
        <RigidBody position={[1, 0, 0]} ref={j2} {...seg}>
          <BallCollider args={[0.1]} />
        </RigidBody>
        <RigidBody position={[1.5, 0, 0]} ref={j3} {...seg}>
          <BallCollider args={[0.1]} />
        </RigidBody>
        <RigidBody position={[2, 0, 0]} ref={card} {...seg} type={dragged ? 'kinematicPosition' : 'dynamic'}>
          <CuboidCollider args={[0.8, 1.125, 0.01]} />
          <group
            onPointerOver={() => hover(true)}
            onPointerOut={() => hover(false)}
            onPointerUp={(e) => {
              e.target.releasePointerCapture(e.pointerId)
              drag(false)
            }}
            onPointerDown={(e) => {
              e.target.setPointerCapture(e.pointerId)
              drag(new THREE.Vector3().copy(e.point).sub(vec.copy(card.current.translation())))
            }}
          >
            <RoundedBox args={[1.6, 2.25, 0.03]} radius={0.09} smoothness={4}>
              <meshPhysicalMaterial color="#f7f5ef" roughness={0.5} clearcoat={0.6} clearcoatRoughness={0.25} />
            </RoundedBox>
            <mesh position={[0, 0, 0.0155]}>
              <planeGeometry args={[1.6, 2.25]} />
              <meshPhysicalMaterial map={front} transparent roughness={0.42} clearcoat={1} clearcoatRoughness={0.2} />
            </mesh>
            <mesh position={[0, 0, -0.0155]} rotation={[0, Math.PI, 0]}>
              <planeGeometry args={[1.6, 2.25]} />
              <meshPhysicalMaterial map={back} transparent roughness={0.42} clearcoat={1} clearcoatRoughness={0.2} />
            </mesh>
            {/* the metal clip */}
            <mesh position={[0, 1.08, 0]}>
              <torusGeometry args={[0.07, 0.018, 16, 40]} />
              <meshStandardMaterial color="#d9dce0" metalness={1} roughness={0.22} />
            </mesh>
            <mesh position={[0, 1.24, 0]}>
              <cylinderGeometry args={[0.045, 0.055, 0.2, 24]} />
              <meshStandardMaterial color="#c9ccd1" metalness={1} roughness={0.25} />
            </mesh>
            <mesh position={[0, 1.39, 0]} rotation={[0, 0, Math.PI / 2]}>
              <torusGeometry args={[0.09, 0.02, 16, 40]} />
              <meshStandardMaterial color="#d9dce0" metalness={1} roughness={0.22} />
            </mesh>
          </group>
        </RigidBody>
      </group>
      <mesh ref={band}>
        <meshLineGeometry />
        <meshLineMaterial color="white" depthTest={false} resolution={[width, height]} useMap map={strap} repeat={[-4, 1]} lineWidth={0.55} />
      </mesh>
    </>
  )
}

export default function Badge3D({ face, kick, label }) {
  const calm = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  return (
    <Canvas
      className="pf-3d"
      camera={{ position: [0, 0, 11.5], fov: 25 }}
      flat
      dpr={[1, 2]}
      gl={{ alpha: true, antialias: true }}
      role="img"
      aria-label={label}
    >
      <ambientLight intensity={1.1} />
      <directionalLight position={[3, 4, 6]} intensity={1.2} />
      <Physics gravity={[0, -40, 0]} timeStep={1 / 60} interpolate>
        <Band face={face} kick={kick} calm={calm} />
      </Physics>
      <Environment resolution={256}>
        <Lightformer intensity={2} color="white" position={[0, -1, 5]} rotation={[0, 0, Math.PI / 3]} scale={[100, 0.1, 1]} />
        <Lightformer intensity={3} color="white" position={[-1, -1, 1]} rotation={[0, 0, Math.PI / 3]} scale={[100, 0.1, 1]} />
        <Lightformer intensity={3} color="white" position={[1, 1, 1]} rotation={[0, 0, Math.PI / 3]} scale={[100, 0.1, 1]} />
        <Lightformer intensity={8} color="#ffd23f" position={[-10, 0, 14]} rotation={[0, Math.PI / 2, Math.PI / 3]} scale={[100, 10, 1]} />
      </Environment>
    </Canvas>
  )
}
