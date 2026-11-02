// Tab cameo for the Rift Rascal card: Tab (Rift Rascal's own rig, ./tabRig.ts) walks in along the bottom of the
// portrait, stops, turns to the viewer and waves, then walks off the other side. Built by ./build-cameo.sh into
// web/work/tab-cameo-3d.js, which web/work/cameo.js imports only when the card scrolls into view.
import { WebGLRenderer, Scene, PerspectiveCamera, HemisphereLight, DirectionalLight, Group, Mesh, PlaneGeometry,
  MeshBasicMaterial, CanvasTexture, SRGBColorSpace, MathUtils, ACESFilmicToneMapping } from 'three'
import { TabRig, Pigeon, type RigState } from './tabRig'

const PERIOD = 11      // seconds per pass (walk in, wave, walk out, a short empty beat)
const EDGE = 6.0       // world x where Tab is fully outside the 16:9 view (visible half-width ≈ 5.0)
const STOP = -0.35     // where he stops (a touch left of centre, clear of the key art's hero)
const SPEED = 1.75     // walking speed, world units / s
const TURN = 0.45      // seconds to turn to the viewer / back
const WAVE = 2.4       // seconds of waving
const FEET = 0.92      // the rig's root height that puts the boots on y = 0 (as in the game)

type Pose = { x: number; yaw: number; walking: boolean; wave: number; speed: number }

const smooth = (t: number) => t * t * (3 - 2 * t)

/** Where Tab is at time t (seconds into a pass). dir = 1 walks left→right, -1 right→left. */
function pose(t: number, dir: 1 | -1): Pose {
  const side = -Math.PI / 2 * dir - 0.32 * dir          // walking yaw: profile turned a little toward the viewer
  const face = Math.PI                                   // facing the viewer
  const tIn = (EDGE + STOP * dir) / SPEED                // walk-in time
  const t1 = tIn, t2 = t1 + TURN, t3 = t2 + WAVE, t4 = t3 + TURN
  const tOut = (EDGE - STOP * dir) / SPEED
  const faceYaw = dir === 1 ? -face : face               // turn the short way round
  if (t < t1) return { x: dir * (-EDGE + SPEED * t), yaw: side, walking: true, wave: 0, speed: SPEED }
  if (t < t2) { const k = smooth((t - t1) / TURN); return { x: STOP * dir, yaw: MathUtils.lerp(side, faceYaw, k), walking: false, wave: 0, speed: 0 } }
  if (t < t3) {
    const w = (t - t2) / WAVE
    const env = Math.min(1, w / 0.14, (1 - w) / 0.14)   // arm up, wave, arm down
    return { x: STOP * dir, yaw: faceYaw, walking: false, wave: Math.max(0, env), speed: 0 }
  }
  if (t < t4) { const k = smooth((t - t3) / TURN); return { x: STOP * dir, yaw: MathUtils.lerp(faceYaw, side, k), walking: false, wave: 0, speed: 0 } }
  const tw = t - t4
  if (tw < tOut + 0.2) return { x: dir * (STOP + SPEED * tw), yaw: side, walking: true, wave: 0, speed: SPEED }
  return { x: dir * EDGE * 1.5, yaw: side, walking: false, wave: 0, speed: 0 }   // off stage until the next pass
}

/** A soft round contact shadow under his boots (a canvas radial gradient on a flat quad). */
function blobShadow(): Mesh {
  const c = document.createElement('canvas'); c.width = c.height = 64
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  grad.addColorStop(0, 'rgba(8,2,20,0.55)'); grad.addColorStop(0.6, 'rgba(8,2,20,0.22)'); grad.addColorStop(1, 'rgba(8,2,20,0)')
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64)
  const tex = new CanvasTexture(c); tex.colorSpace = SRGBColorSpace
  const m = new Mesh(new PlaneGeometry(1.25, 1.25), new MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }))
  m.rotation.x = -Math.PI / 2; m.position.y = 0.01
  return m
}

export type Cameo = { setActive(on: boolean): void; step(dt: number): void; dispose(): void }

/** Mount the cameo in `host` (an absolutely positioned, pointer-events:none box over the portrait). */
export function mount(host: HTMLElement, opts: { still?: boolean; startAt?: number } = {}): Cameo {
  const renderer = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.setClearColor(0x000000, 0)
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  const canvas = renderer.domElement
  canvas.className = 'tab-cameo-canvas'
  canvas.setAttribute('aria-hidden', 'true')
  host.appendChild(canvas)

  const scene = new Scene()
  const camera = new PerspectiveCamera(22, 16 / 9, 0.1, 60)
  camera.position.set(0, 1.2, 13.2)
  camera.lookAt(0, 2.3, 0)                               // ground sits low in the frame; Tab fills ~40% of its height
  scene.add(new HemisphereLight(0xf3e8ff, 0x3b1a5c, 1.7))
  const key = new DirectionalLight(0xffffff, 2.1); key.position.set(-3, 6, 7); scene.add(key)
  const rim = new DirectionalLight(0xd8b4fe, 1.6); rim.position.set(4, 3, -5); scene.add(rim)

  const actor = new Group()
  const rig = new TabRig()
  const pigeon = new Pigeon()
  rig.group.add(pigeon.group)
  rig.group.position.y = FEET
  actor.add(rig.group, blobShadow())
  scene.add(actor)
  const armR = (rig as unknown as { armR: Group }).armR  // the right nub arm's shoulder pivot (the rig has no wave clip)

  const rs: RigState = { dt: 0, time: 0, speed: 0, grounded: true, vy: 0, runCycle: 0, dashing: false, talking: false }
  let clock = opts.startAt ?? 0, cycle = 0, last = -1, raf = 0, active = false, waved = false

  function resize(): void {
    const w = host.clientWidth, h = host.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    // keep the same world height in view whatever the box's aspect, so Tab stays the same share of the portrait
    camera.updateProjectionMatrix()
  }
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null
  ro?.observe(host)
  resize()

  function frame(dt: number): void {
    const t = clock % PERIOD
    const dir: 1 | -1 = cycle % 2 === 0 ? 1 : -1
    const p = opts.still ? { x: 2.4, yaw: Math.PI - 0.25, walking: false, wave: 1, speed: 0 } : pose(t, dir)
    actor.position.x = p.x
    rig.group.rotation.y = 0
    rs.dt = dt; rs.time = clock; rs.speed = p.walking ? p.speed * 2.1 : 0
    if (p.walking) rs.runCycle += dt * 9.5
    rig.update(rs)
    rig.group.rotation.y += p.yaw
    rig.group.position.y = FEET + Math.abs(Math.sin(rs.runCycle)) * 0.045 * (p.walking ? 1 : 0)
    if (p.wave > 0) {
      // the wave (the rig has no wave clip): the right nub arm swings up and out from the shoulder and rocks; the
      // shoulder pivot eases out a touch so the little arm clears his round body's outline; a small happy lean
      const k = smooth(Math.min(1, p.wave))
      const rock = opts.still ? 0.2 : Math.sin(clock * 10) * 0.46
      armR.rotation.set(MathUtils.lerp(armR.rotation.x, -0.3, k), 0, MathUtils.lerp(armR.rotation.z, 2.42 + rock, k))
      armR.position.set(0.35 + 0.08 * k, -0.16 + 0.08 * k, -0.02 - 0.05 * k)
      rig.group.rotation.z += -0.07 * k
      if (!waved && !opts.still) { pigeon.flapFor(0.5); waved = true }
    } else { waved = false; armR.position.set(0.35, -0.16, -0.02) }
    pigeon.group.position.copy(rig.perch)
    pigeon.group.rotation.set(0, 0, 0)
    pigeon.update(dt, clock, false, false, false)
    renderer.render(scene, camera)
  }

  function loop(now: number): void {
    raf = 0
    if (!active) return
    const dt = last < 0 ? 1 / 60 : Math.min(0.05, (now - last) / 1000)
    last = now
    const before = Math.floor(clock / PERIOD)
    clock += dt
    if (Math.floor(clock / PERIOD) !== before) cycle++
    frame(dt)
    raf = requestAnimationFrame(loop)
  }

  if (opts.still) { for (let i = 0; i < 40; i++) { clock += 1 / 60; frame(1 / 60) } }   // settle the rig into the pose once

  return {
    setActive(on: boolean): void {
      if (opts.still) { if (on) { resize(); frame(0) } return }
      if (on === active) return
      active = on
      if (on) { last = -1; if (!raf) raf = requestAnimationFrame(loop) }
      else if (raf) { cancelAnimationFrame(raf); raf = 0 }
    },
    /** Advance exactly `dt` seconds and draw one frame (for frame-by-frame capture; the page itself never calls it). */
    step(dt: number): void {
      const before = Math.floor(clock / PERIOD)
      clock += dt
      if (Math.floor(clock / PERIOD) !== before) cycle++
      frame(dt)
    },
    dispose(): void {
      active = false
      if (raf) cancelAnimationFrame(raf)
      ro?.disconnect()
      renderer.dispose()
      canvas.remove()
    },
  }
}
