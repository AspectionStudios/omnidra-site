// Ported for the Omnidra Work page cameo from Rift Rascal (Aspection Studios), src/game/tabRig.ts (v1.14+ Tab rig).
// Geometry, materials and animation code are unchanged; only identifier/comment words were renamed
// (the chocolate scarf/backpack/boot material is called "biscuit" here). Do not redesign; edit the game's copy first.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

/**
 * v1.14: the rascal reskinned as Tab (playdough white, two black dot eyes, ice-cream-sandwich
 * dimples, chocolate-biscuit scarf/backpack/boots) plus a green pigeon sidekick on its head.
 * Visual only: no colliders, no physics, no Math.random (blink timing is a fixed LCG).
 */

export type RigState = {
  dt: number
  time: number
  speed: number
  grounded: boolean
  vy: number
  runCycle: number
  dashing: boolean
  talking: boolean
}

const damp = THREE.MathUtils.damp
const clamp = THREE.MathUtils.clamp
const TAU = Math.PI * 2

/** Deterministic 0..1 sequence, so visuals never touch Math.random (keeps test runs identical). */
function lcg(seed: number): () => number {
  let s = seed >>> 0
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296)
}

function canvasTexture(size: number, draw: (g: CanvasRenderingContext2D, n: number) => void, color: boolean): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')
  if (!g) return null
  draw(g, size)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 4
  if (color) t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** Rows of soft pressed dots, offset every other row, like the holes in an ice cream sandwich biscuit. */
function dimples(g: CanvasRenderingContext2D, n: number, base: string, dot: string, rim: string, cols: number, rows: number, r: number): void {
  g.fillStyle = base
  g.fillRect(0, 0, n, n)
  const rnd = lcg(7)
  // faint playdough mottling
  for (let i = 0; i < 160; i++) {
    g.fillStyle = `rgba(${rnd() < 0.3 ? '0,0,0' : '255,255,255'},${0.01 + rnd() * 0.015})`
    g.beginPath(); g.arc(rnd() * n, rnd() * n, 2 + rnd() * 9, 0, TAU); g.fill()
  }
  const cw = n / cols, rh = n / rows
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const cx = (x + 0.5 + (y % 2) * 0.5) * cw, cy = (y + 0.5) * rh
    for (const dx of [0, -n, n]) {
      const px = cx + dx
      if (px < -r * 2 || px > n + r * 2) continue
      const grad = g.createRadialGradient(px - r * 0.25, cy - r * 0.25, 0, px, cy, r * 1.35)
      grad.addColorStop(0, dot)
      grad.addColorStop(0.7, dot)
      grad.addColorStop(0.85, rim)
      grad.addColorStop(1, 'rgba(0,0,0,0)')
      g.fillStyle = grad
      g.beginPath(); g.arc(px, cy, r * 1.35, 0, TAU); g.fill()
    }
  }
}

type Mats = { body: THREE.MeshStandardMaterial; biscuit: THREE.MeshStandardMaterial; eyes: THREE.MeshStandardMaterial; bird: THREE.MeshStandardMaterial }
let shared: Mats | null = null
let bumps: { body: THREE.Texture | null; biscuit: THREE.Texture | null } = { body: null, biscuit: null }

function materials(): Mats {
  if (shared) return shared
  const bodyMap = canvasTexture(256, (g, n) => dimples(g, n, '#fcfaf6', '#f5f1eb', '#fefdfa', 5, 4, 7), true)
  const bodyBump = canvasTexture(256, (g, n) => dimples(g, n, '#c8c8c8', '#a2a2a2', '#d0d0d0', 5, 4, 7), false)
  const biscuitMap = canvasTexture(256, (g, n) => dimples(g, n, '#5a3421', '#2b170d', '#6e4330', 4, 4, 13), true)
  const biscuitBump = canvasTexture(256, (g, n) => dimples(g, n, '#d0d0d0', '#303030', '#f0f0f0', 4, 4, 13), false)
  for (const t of [bodyMap, bodyBump]) t?.repeat.set(4, 2)
  for (const t of [biscuitMap, biscuitBump]) t?.repeat.set(3, 1)
  bumps = { body: bodyBump, biscuit: biscuitBump }
  shared = {
    body: new THREE.MeshStandardMaterial({ color: '#ffffff', map: bodyMap, bumpMap: bodyBump, bumpScale: 0.1, roughness: 0.82, metalness: 0 }),
    biscuit: new THREE.MeshStandardMaterial({ color: '#ffffff', map: biscuitMap, bumpMap: biscuitBump, bumpScale: 2.2, roughness: 0.75, metalness: 0 }),
    eyes: new THREE.MeshStandardMaterial({ color: '#0b0a10', roughness: 0.12, metalness: 0.1 }),
    bird: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.05, emissive: '#0b2a12', emissiveIntensity: 0.6 }),
  }
  return shared
}

/** Bake a flat vertex colour into a geometry (for the one-material pigeon). */
function tint(geo: THREE.BufferGeometry, hex: string, bottom?: string): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo
  const a = new THREE.Color(hex).convertSRGBToLinear(), b = new THREE.Color(bottom ?? hex).convertSRGBToLinear()
  const pos = g.getAttribute('position')
  g.computeBoundingBox()
  const bb = g.boundingBox!
  const col = new Float32Array(pos.count * 3)
  const c = new THREE.Color()
  for (let i = 0; i < pos.count; i++) {
    const k = bb.max.y > bb.min.y ? (pos.getY(i) - bb.min.y) / (bb.max.y - bb.min.y) : 1
    c.copy(b).lerp(a, k)
    col.set([c.r, c.g, c.b], i * 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  g.deleteAttribute('uv')
  return g
}

function place(geo: THREE.BufferGeometry, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0): THREE.BufferGeometry {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz))
  return geo.applyMatrix4(m)
}

const merge = (parts: THREE.BufferGeometry[]): THREE.BufferGeometry => {
  const norm = parts.map(p => (p.index ? p.toNonIndexed() : p))
  const out = mergeGeometries(norm, false)!
  out.computeBoundingSphere()
  return out
}

/** Pigeon geometry pieces. `d` = detail (1: high/medium, 0: low tier). */
type PigeonGeo = { body: THREE.BufferGeometry; head: THREE.BufferGeometry; arm: THREE.BufferGeometry; hand: THREE.BufferGeometry }

/** Give every part a `sheen` attribute (iridescent neck mask) so the parts merge cleanly. */
function sheen(geo: THREE.BufferGeometry, v = 0): THREE.BufferGeometry {
  geo.setAttribute('sheen', new THREE.BufferAttribute(new Float32Array(geo.getAttribute('position').count).fill(v), 1))
  return geo
}

/** A feather blade: rounded and tapered, base at the origin, extending along -y. Thin along x (`flat` = 'x') or z. */
function blade(len: number, width: number, thick: number, flat: 'x' | 'z', seg: number): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, seg, Math.max(3, seg - 2))
  const pos = g.getAttribute('position')
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i)                        // -1 (tip) .. 1 (base)
    const taper = 0.55 + 0.45 * Math.sqrt(Math.max(0, (y + 1) / 2)) // narrower toward the tip
    const w = pos.getX(i) * taper, z = pos.getZ(i) * taper
    pos.setXYZ(i, flat === 'x' ? w * thick : w * width, (y - 1) * len * 0.5, flat === 'x' ? z * width : z * thick)
  }
  g.computeVertexNormals()
  return g
}

/** Colour along the geometry's own -y length: `base` near the root, `tip` past `band` (0..1 from the root). */
function band(geo: THREE.BufferGeometry, base: string, tip: string, at: number, soft = 0.08): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo
  const a = new THREE.Color(base).convertSRGBToLinear(), b = new THREE.Color(tip).convertSRGBToLinear()
  const pos = g.getAttribute('position')
  g.computeBoundingBox()
  const bb = g.boundingBox!, h = Math.max(1e-6, bb.max.y - bb.min.y)
  const col = new Float32Array(pos.count * 3), c = new THREE.Color()
  for (let i = 0; i < pos.count; i++) {
    const k = THREE.MathUtils.smoothstep((bb.max.y - pos.getY(i)) / h, at - soft, at + soft)
    c.copy(a).lerp(b, k)
    col.set([c.r, c.g, c.b], i * 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  g.deleteAttribute('uv')
  return g
}

/** Point a part's -y axis along `dir` (then yaw about world y), and move it to (x, y, z). */
function aim(geo: THREE.BufferGeometry, dir: THREE.Vector3, x: number, y: number, z: number): THREE.BufferGeometry {
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.clone().normalize())
  return geo.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(1, 1, 1)))
}

function buildPigeon(d: 0 | 1): PigeonGeo {
  const GREEN = '#3fe06a', DEEP = '#1c9a49', BELLY = '#a6f7ad', NECK = '#7a2cf0', TEAL = '#14c4a8'
  const BAR = '#127a3a', TIP = '#0d4f27', LEG = '#ff7a5c', BEAK = '#3d3a48'
  const fs = d ? 6 : 4 // feather segments
  const S = (g: THREE.BufferGeometry, v = 0) => sheen(g, v)
  // Body: a plump lathed pear (round chest up front, tapering to the tail), tilted chest-up.
  const prof = [[0, -0.175], [0.03, -0.165], [0.055, -0.14], [0.078, -0.095], [0.094, -0.04], [0.104, 0.015], [0.106, 0.055], [0.098, 0.095], [0.075, 0.13], [0.04, 0.155], [0, 0.163]]
  const lathe = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), d ? 16 : 9)
  lathe.applyMatrix4(new THREE.Matrix4().makeRotationX(-Math.PI / 2))     // axis: +y -> -z (head forward)
  lathe.applyMatrix4(new THREE.Matrix4().makeScale(0.92, 0.95, 1))
  lathe.applyMatrix4(new THREE.Matrix4().makeRotationX(0.22))              // chest up
  lathe.applyMatrix4(new THREE.Matrix4().makeTranslation(0, 0.12, 0.01))
  const parts: THREE.BufferGeometry[] = [S(tint(lathe, GREEN, BELLY))]
  // Iridescent neck: a purple/teal collar between chest and head.
  parts.push(S(tint(place(new THREE.SphereGeometry(0.07, d ? 14 : 9, d ? 10 : 6), 0, 0.168, -0.088, 0.98, 1.2, 1.0, -0.4), TEAL, NECK), 1))
  // Tail fan: overlapping feathers fanned out behind, dark terminal band.
  const tailN = d ? 9 : 5
  for (let i = 0; i < tailN; i++) {
    const f = i / (tailN - 1) - 0.5
    const g = band(blade(0.15 - Math.abs(f) * 0.03, 0.034, 0.006, 'z', fs), DEEP, TIP, 0.72)
    const dir = new THREE.Vector3(Math.sin(f * 1.25), -0.3 - Math.abs(f) * 0.05, Math.cos(f * 1.25))
    parts.push(S(aim(g, dir, f * 0.03, 0.105 + Math.abs(f) * -0.004 + (i % 2) * 0.004, 0.125)))
  }
  // Legs and gripping toes (3 forward, 1 back), tips curled down onto the perch.
  for (const s of [-1, 1]) {
    parts.push(S(tint(place(new THREE.CylinderGeometry(0.008, 0.01, 0.055, d ? 6 : 4), s * 0.035, 0.03, 0.005, 1, 1, 1, 0.15), LEG)))
    const toes = d ? [-0.45, 0, 0.45, Math.PI] : [-0.35, 0.35]
    for (const yaw of toes) {
      const back = yaw === Math.PI
      const len = back ? 0.03 : yaw === 0 ? 0.048 : 0.04
      const dir = new THREE.Vector3(Math.sin(yaw) * (back ? 1 : -1) * -1, -0.32, back ? 1 : -Math.cos(yaw))
      parts.push(S(band(new THREE.CylinderGeometry(0.0045, 0.0065, len, 4).translate(0, -len / 2, 0), LEG, '#3a2a2a', 0.85, 0.05)))
      aim(parts[parts.length - 1], dir, s * 0.035, 0.006, 0.0)
    }
  }
  const body = merge(parts)

  // Head (head-group local): round crown, white cere over a dark beak, orange eyes with a pale ring.
  const hp: THREE.BufferGeometry[] = [
    S(tint(place(new THREE.SphereGeometry(0.056, d ? 16 : 10, d ? 12 : 8), 0, 0.05, -0.028, 0.92, 1, 1.12), GREEN, '#3cc98a'), 0.12),
    S(tint(place(new THREE.ConeGeometry(0.0135, 0.052, d ? 8 : 5), 0, 0.034, -0.104, 1, 1, 0.8, -Math.PI / 2 - 0.12), BEAK, '#6b6577')),
    S(tint(place(new THREE.SphereGeometry(0.0145, d ? 8 : 6, d ? 6 : 4), 0, 0.045, -0.086, 1, 0.72, 1.35), '#f7f4ee')),
  ]
  for (const s of [-1, 1]) {
    hp.push(S(tint(place(new THREE.SphereGeometry(0.0155, d ? 10 : 6, d ? 8 : 5), s * 0.043, 0.063, -0.05, 0.75, 1, 1), '#ff6a2e')))
    hp.push(S(tint(place(new THREE.SphereGeometry(0.0085, 6, 5), s * 0.0535, 0.064, -0.052, 0.6, 1, 1), '#09080c')))
    if (d) {
      hp.push(S(tint(place(new THREE.TorusGeometry(0.0168, 0.0032, 5, 14), s * 0.047, 0.063, -0.05, 1, 1, 1, 0, Math.PI / 2, 0), '#e2efd8')))
      hp.push(S(tint(place(new THREE.SphereGeometry(0.0032, 5, 4), s * 0.0575, 0.068, -0.056), '#ffffff')))
    }
  }
  const head = merge(hp)

  // Arm (shoulder-pivot local, rests against the body side, hangs -y, trails +z): coverts, two
  // dark wing bars, and a row of secondaries along the trailing edge.
  const ap: THREE.BufferGeometry[] = [
    S(tint(place(new THREE.SphereGeometry(1, d ? 10 : 7, d ? 8 : 5), 0, -0.04, 0.035, 0.02, 0.058, 0.078), GREEN, DEEP)),
  ]
  if (d) {
    for (const [y, z] of [[-0.052, 0.03], [-0.072, 0.045]]) ap.push(S(tint(place(new THREE.SphereGeometry(1, 6, 4), 0.004, y, z, 0.021, 0.0075, 0.055, 0.35), BAR)))
    for (let k = 0; k < 6; k++) {
      const g = band(blade(0.07 - k * 0.003, 0.026, 0.005, 'x', fs), GREEN, DEEP, 0.6, 0.2)
      ap.push(S(aim(g, new THREE.Vector3(0, -1, 0.35 + k * 0.12), 0, -0.07, 0.005 + k * 0.021)))
    }
  } else {
    ap.push(S(band(place(blade(0.08, 0.1, 0.006, 'x', fs), 0, -0.05, 0.06), GREEN, DEEP, 0.6, 0.2)))
  }
  const arm = merge(ap)

  // Hand (wrist-pivot local): the primaries, fanned from straight down (leading edge, longest)
  // back toward +z. The wrist pivot untucks/tucks them; scaling the hand along z fans them.
  const hn: THREE.BufferGeometry[] = [S(tint(place(new THREE.SphereGeometry(1, 6, 4), 0, -0.02, 0.012, 0.018, 0.034, 0.028), GREEN, DEEP))]
  const prim = d ? 7 : 4
  for (let k = 0; k < prim; k++) {
    const f = k / (prim - 1)
    const g = band(blade(0.2 - f * 0.07, 0.034, 0.005, 'x', fs), DEEP, TIP, 0.55, 0.2)
    hn.push(S(aim(g, new THREE.Vector3(0, -Math.cos(f * 0.95), Math.sin(f * 0.95)), (k % 2) * 0.002, -0.01, f * 0.03)))
  }
  const hand = merge(hn)
  return { body, head, arm, hand }
}

let pigeonGeo: [PigeonGeo, PigeonGeo] | null = null

/**
 * v1.19 Pigeon Rescue: ONE giant muscular feather arm (pigeon-local units, shoulder at the origin, hanging
 * along -y). `upper` = deltoid + flexed bicep (peak on the -z/inner side) + triceps + feather rows + elbow;
 * `fore` = forearm (origin at the elbow) + feather cuff + fist with four feather fingers and a thumb.
 * Same vertex-coloured bird material as the v1.15 pigeon (green, belly-pale muscle highlights, dark tips).
 */
export const ARM = { upper: 0.42, fore: 0.38, fist: 0.1 } as const
type ArmGeo = { upper: THREE.BufferGeometry; fore: THREE.BufferGeometry }
function buildMuscleArm(d: 0 | 1): ArmGeo {
  const GREEN = '#3fe06a', DEEP = '#1c9a49', BELLY = '#b8fbbd', TIP = '#0d4f27', BAR = '#127a3a'
  const S = (g: THREE.BufferGeometry, v = 0) => sheen(g, v)
  const seg = d ? 16 : 9, fs = d ? 6 : 4
  const L1 = ARM.upper, L2 = ARM.fore
  const lathe = (prof: number[][]) => new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), seg)
  const ball = (r: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, top: string, bot: string, v = 0) =>
    S(tint(place(new THREE.SphereGeometry(r, seg, d ? 12 : 7), x, y, z, sx, sy, sz), top, bot), v)
  // Upper arm: a lathed column, a big round deltoid, a huge bicep peak (inner side, -z) and a triceps (back).
  const up: THREE.BufferGeometry[] = [
    ball(0.115, 0.01, -0.03, 0, 1.15, 1, 1.05, GREEN, DEEP), // deltoid
    S(tint(lathe([[0, 0], [0.09, -0.01], [0.112, -0.09], [0.118, -0.17], [0.108, -0.25], [0.088, -0.33], [0.074, -L1 + 0.01], [0, -L1]]), GREEN, DEEP)),
    ball(0.1, 0, -0.19, -0.07, 0.95, 1.35, 0.95, BELLY, GREEN, 0.04), // the bicep peak
    ball(0.075, 0, -0.21, 0.07, 0.9, 1.5, 0.85, GREEN, DEEP), // triceps
    ball(0.08, 0, -L1, 0, 1, 0.9, 1, DEEP, BAR), // elbow
  ]
  // Feather scales down the outside/back of the upper arm, lying along it (tips trail toward the elbow).
  const rows = d ? 3 : 2, around = d ? [0.35, 1.2, 2.05] : [0.6, 1.8]
  for (let r = 0; r < rows; r += 1) {
    const y = -0.06 - r * 0.1
    for (const a of around) {
      const rad = 0.112 - r * 0.004
      const g = band(blade(0.075, 0.04, 0.006, 'x', fs), GREEN, TIP, 0.75)
      aim(g, new THREE.Vector3(Math.cos(a) * 0.12, -1, Math.sin(a) * 0.12), Math.cos(a) * rad, y, Math.sin(a) * rad)
      up.push(S(g))
    }
  }
  // Forearm (elbow-local): meaty taper with a pale flexor bulge, a feather cuff at the wrist.
  const fo: THREE.BufferGeometry[] = [
    S(tint(lathe([[0, 0], [0.078, -0.01], [0.1, -0.09], [0.094, -0.18], [0.072, -0.29], [0.062, -L2 + 0.01], [0, -L2]]), GREEN, DEEP)),
    ball(0.064, 0, -0.11, -0.055, 0.85, 1.6, 0.8, BELLY, GREEN, 0.04),
  ]
  const cuff = d ? 9 : 5
  for (let i = 0; i < cuff; i += 1) {
    const a = (i / cuff) * Math.PI * 2
    const g = band(blade(0.08, 0.036, 0.006, 'x', fs), DEEP, TIP, 0.65)
    aim(g, new THREE.Vector3(Math.cos(a) * 0.5, -1, Math.sin(a) * 0.5), Math.cos(a) * 0.06, -L2 + 0.07, Math.sin(a) * 0.06)
    fo.push(S(g))
  }
  // Fist: a chunky palm, four curled feather fingers (wrapping forward, -z) and a thumb.
  fo.push(ball(0.08, 0, -L2 - 0.05, -0.012, 1.15, 0.95, 0.95, GREEN, DEEP))
  for (let i = 0; i < 4; i += 1) {
    const x = (i - 1.5) * 0.036
    const g = band(blade(0.095, 0.026, 0.018, 'x', fs), GREEN, TIP, 0.6)
    aim(g, new THREE.Vector3(x * 1.2, -0.5, -1), x, -L2 - 0.095, -0.045)
    fo.push(S(g))
  }
  const th = band(blade(0.075, 0.024, 0.018, 'x', fs), GREEN, TIP, 0.6)
  aim(th, new THREE.Vector3(-0.9, -0.2, -0.6), -0.07, -L2 - 0.035, -0.035)
  fo.push(S(th))
  return { upper: merge(up), fore: merge(fo) }
}
let armGeo: [ArmGeo, ArmGeo] | null = null

/** Iridescent sheen on the bird material: purple/teal that shifts with the viewing angle (neck mask). */
function addSheen(m: THREE.MeshStandardMaterial): void {
  if (m.userData.sheen) return
  m.userData.sheen = true
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float sheen;\nvarying float vSheen;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSheen = sheen;')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vSheen;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float fr = 1.0 - abs(dot(normalize(normal), normalize(vViewPosition)));
        totalEmissiveRadiance += vSheen * mix(vec3(0.30, 0.04, 0.80), vec3(0.0, 0.70, 0.55), smoothstep(0.2, 0.8, fr)) * (0.12 + 0.55 * fr);`)
  }
  m.customProgramCacheKey = () => 'pigeon-sheen'
}

/** Head-perched green pigeon: 6 draws (body+tail+feet, head, two arms, two hands), one vertex-coloured material. */
export class Pigeon {
  readonly group = new THREE.Group()
  private readonly head = new THREE.Group()
  private readonly wingL = new THREE.Group()
  private readonly wingR = new THREE.Group()
  /** v1.15: wrist pivots carrying the primaries (untuck + fan on flaps). */
  private readonly handL = new THREE.Group()
  private readonly handR = new THREE.Group()
  private readonly meshes: THREE.Mesh[] = []
  private flap = 0
  private flapT = 0
  private hop = 0
  private hopV = 0
  private look = 0
  private lookTarget = 0
  private nextLook = 2.5
  private readonly rnd = lcg(42)
  /** Hover height above the perch on long falls (spring). */
  private lift = 0
  private liftV = 0
  private shadows = true
  /** v1.19 Pigeon Rescue: the shoulder pivot of the one giant arm (hidden outside a rescue). */
  readonly arm = new THREE.Group()
  private readonly armUpper: THREE.Mesh
  private readonly armFore = new THREE.Group()
  private readonly armForeMesh: THREE.Mesh
  private readonly armReach = new THREE.Vector3()
  private readonly armDir = new THREE.Vector3()
  private readonly armQ = new THREE.Quaternion()
  /** The classic double-bicep flex: upper arm out to the side, forearm up. */
  private static readonly FLEX = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.25, -Math.PI / 2, Math.PI / 2 - 0.15, 'ZYX'))

  constructor() {
    const m = materials().bird
    addSheen(m)
    pigeonGeo ??= [buildPigeon(0), buildPigeon(1)]
    const geo = pigeonGeo[1]
    const bodyMesh = new THREE.Mesh(geo.body, m)
    const headMesh = new THREE.Mesh(geo.head, m)
    this.head.position.set(0, 0.2, -0.09)
    this.head.add(headMesh)
    const wl = new THREE.Mesh(geo.arm, m), wr = new THREE.Mesh(geo.arm, m)
    const hl = new THREE.Mesh(geo.hand, m), hr = new THREE.Mesh(geo.hand, m)
    this.wingL.position.set(-0.095, 0.15, -0.03)
    this.wingR.position.set(0.095, 0.15, -0.03)
    for (const h of [this.handL, this.handR]) h.position.set(0, -0.078, -0.004)
    this.handL.add(hl); this.handR.add(hr)
    this.wingL.add(wl, this.handL); this.wingR.add(wr, this.handR)
    this.group.add(bodyMesh, this.head, this.wingL, this.wingR)
    this.group.scale.setScalar(1.15)
    this.meshes.push(bodyMesh, headMesh, wl, wr, hl, hr)
    for (const mesh of this.meshes) { mesh.castShadow = true; mesh.receiveShadow = false }
    this.tuckHands(0, 0)
    // v1.19: the giant arm sprouts from the right shoulder (pigeon faces -z, so right is +x).
    armGeo ??= [buildMuscleArm(0), buildMuscleArm(1)]
    this.armUpper = new THREE.Mesh(armGeo[1].upper, m)
    this.armForeMesh = new THREE.Mesh(armGeo[1].fore, m)
    this.armFore.position.set(0, -ARM.upper, 0)
    this.armFore.add(this.armForeMesh)
    this.arm.add(this.armUpper, this.armFore)
    this.arm.position.set(0.11, 0.15, -0.02)
    this.arm.visible = false
    this.armUpper.castShadow = this.armForeMesh.castShadow = false
    this.group.add(this.arm)
  }

  /**
   * v1.19 Pigeon Rescue arm pose. grow 0 hides it (the pigeon is exactly its normal self); bend 0..1 (straight →
   * fully flexed); pump 0..1 swells the bicep; aim 0 = flex pose, 1 = fist pointed at `target` (pigeon-local,
   * already divided by the group scale). With a target the arm also stretches a little (0.85–1.35×) to reach it.
   */
  setArm(grow: number, bend: number, pump: number, aim: number, target: THREE.Vector3 | null): void {
    if (grow <= 0.001) { this.arm.visible = false; return }
    this.arm.visible = true
    const th = bend * 2.2
    this.armFore.rotation.set(th, 0, 0)
    this.armUpper.scale.set(1 + 0.22 * pump, 1, 1 + 0.22 * pump)
    this.armFore.scale.set(1 + 0.1 * pump, 1, 1 + 0.1 * pump)
    let stretch = 1
    if (target && aim > 0) {
      const L2 = ARM.fore + ARM.fist
      this.armReach.set(0, -ARM.upper - L2 * Math.cos(th), -L2 * Math.sin(th))
      const reach = this.armReach.length()
      this.armDir.copy(target).sub(this.arm.position)
      const dist = this.armDir.length()
      if (dist > 1e-4) {
        this.armQ.setFromUnitVectors(this.armReach.divideScalar(reach), this.armDir.divideScalar(dist))
        stretch = THREE.MathUtils.clamp(dist / reach, 0.85, 1.35)
      } else this.armQ.identity()
      this.arm.quaternion.slerpQuaternions(Pigeon.FLEX, this.armQ, Math.min(1, aim))
      stretch = THREE.MathUtils.lerp(1, stretch, Math.min(1, aim))
    } else this.arm.quaternion.copy(Pigeon.FLEX)
    this.arm.scale.setScalar(Math.max(0.001, grow) * stretch)
  }

  /** Body scale (normal 1.15; the rescue puffs it up a little). */
  setScale(s: number): void { this.group.scale.setScalar(s) }

  /** Wing burst: `strength` seconds of flapping. */
  flapFor(seconds: number): void { this.flapT = Math.max(this.flapT, seconds) }
  doHop(): void { this.hopV = 1.6; this.flapFor(0.35) }

  setShadows(on: boolean): void { this.shadows = on; for (const mesh of this.meshes) mesh.castShadow = on && mesh === this.meshes[0] }

  /** Low tier: the simpler pigeon (fewer feathers and segments); same rig and pivots. */
  setTier(tier: 0 | 1 | 2): void {
    const g = pigeonGeo![tier === 0 ? 0 : 1]
    const [body, head, wl, wr, hl, hr] = this.meshes
    body.geometry = g.body; head.geometry = g.head
    wl.geometry = g.arm; wr.geometry = g.arm; hl.geometry = g.hand; hr.geometry = g.hand
    const a = armGeo![tier === 0 ? 0 : 1]
    this.armUpper.geometry = a.upper; this.armForeMesh.geometry = a.fore
    this.setShadows(tier !== 0 && this.shadows)
  }

  /** Wrist: tucked back along the body at rest, swung out and fanned when the wing opens. */
  private tuckHands(untuck: number, beat: number): void {
    const rx = THREE.MathUtils.lerp(-1.32, -0.08 + 0.22 * beat, untuck)
    const fan = 0.28 + 0.72 * untuck
    for (const h of [this.handL, this.handR]) { h.rotation.set(rx, 0, 0); h.scale.set(1, 1, fan) }
  }

  update(dt: number, time: number, fluttering: boolean, talking: boolean, airborne: boolean): void {
    // Hover on long falls: spring up off the perch and flap hard.
    const liftTarget = fluttering ? 0.42 + Math.sin(time * 9) * 0.04 : 0
    this.liftV += ((liftTarget - this.lift) * 120 - this.liftV * 16) * dt
    this.lift += this.liftV * dt
    if (fluttering) this.flapT = Math.max(this.flapT, 0.15)
    // Little hop (orb pickup)
    this.hopV -= 9 * dt
    this.hop = Math.max(0, this.hop + this.hopV * dt)
    if (this.hop === 0 && this.hopV < 0) this.hopV = 0
    this.group.position.y += this.lift + this.hop

    // Wings: fast flaps while the timer runs, half-open when airborne, tucked at rest.
    this.flapT = Math.max(0, this.flapT - dt)
    const flapping = this.flapT > 0
    this.flap = damp(this.flap, flapping ? 1 : airborne ? 0.35 : 0, flapping ? 18 : 8, dt)
    const beat = Math.sin(time * (fluttering ? 38 : 30))
    const open = this.flap * (0.9 + 0.7 * beat)
    this.wingL.rotation.set(-0.15 * this.flap, 0, -open - 0.05)
    this.wingR.rotation.set(-0.15 * this.flap, 0, open + 0.05)
    // v1.15: primaries untuck with the flap and lag the beat a little (feathers trail the stroke).
    this.tuckHands(Math.min(1, this.flap * 1.25), -beat * this.flap)

    // Head: classic pigeon bob (snap forward, ease back); pecks while haggling; looks around at rest.
    const bobRate = talking ? 3.4 : 1.6
    const ph = (time * bobRate) % 1
    const bob = ph < 0.18 ? ph / 0.18 : 1 - (ph - 0.18) / 0.82
    let pitch = 0
    if (talking) {
      const pk = (time * 2.2) % 1
      pitch = pk < 0.25 ? Math.sin((pk / 0.25) * Math.PI) * 0.75 : 0
    }
    this.nextLook -= dt
    if (this.nextLook <= 0) { this.lookTarget = (this.rnd() - 0.5) * 1.6; this.nextLook = 1.2 + this.rnd() * 2.6 }
    this.look = damp(this.look, talking ? 0 : this.lookTarget, 10, dt)
    this.head.position.set(0, 0.2 - pitch * 0.03, -0.09 - bob * 0.035 - pitch * 0.02)
    this.head.rotation.set(pitch + this.flap * -0.2, this.look, Math.sin(time * 1.3) * 0.08)
    // Body tilts into the hover
    this.group.rotation.x += this.flap * -0.25
  }
}

/** Tab-styled rascal: 9 draws (body, eyes, biscuit scarf + backpack, scarf tail, antenna, two arms, two boots). */
/** v1.30: the arms' pitch hanging off a ledge (straight up, a touch toward the wall) */
const HANG_ARM = 2.95

export class TabRig {
  readonly group = new THREE.Group()
  /** v1.27: 0..1 passed out (eyes shut, arms limp) */
  sleep = 0
  /** v1.27: 0..1 both hands raised in front of him (looking at his hands) */
  palms = 0
  /** v1.30: 0..1 hanging off a ledge (both arms straight up, legs dangling); `shimmy` = his speed along it (m/s) */
  hang = 0
  shimmy = 0
  readonly perch = new THREE.Vector3(-0.18, 0.68, -0.1)
  private readonly eyes: THREE.Mesh
  private readonly armL = new THREE.Group()
  private readonly armR = new THREE.Group()
  /** v1.17: an object carried in the right hand (the junk blaster), or null. */
  private held: THREE.Object3D | null = null
  private recoil = 0
  private heldAim = 0
  private aimRaise = false
  private readonly legL = new THREE.Group()
  private readonly legR = new THREE.Group()
  private readonly tail = new THREE.Group()
  private readonly antenna = new THREE.Group()
  private readonly small: THREE.Mesh[] = []
  private readonly rnd = lcg(1234)
  private blinkIn = 2.4
  private blink = 0
  private glance = 0
  private glanceTarget = 0
  private nextGlance = 3.2
  private wRun = 0
  private wAir = 0
  private wTalk = 0
  private cheer = 0
  private landT = 1
  private landK = 0
  private antV = 0
  private antA = 0
  private tailA = 0
  airTime = 0

  constructor() {
    const m = materials()
    // Playdough bean: torso + big round head as one mesh (keeps the old rascal silhouette).
    const body = merge([
      place(new THREE.SphereGeometry(0.39, 24, 14), 0, -0.3, 0, 1, 0.98, 0.94),
      place(new THREE.SphereGeometry(0.43, 28, 18), 0, 0.33, 0, 1, 0.97, 1),
      // ice cream filling between the backpack biscuits
      place(new RoundedBoxGeometry(0.4, 0.42, 0.09, 2, 0.04), 0, -0.22, 0.42),
    ])
    const bodyMesh = new THREE.Mesh(body, m.body)
    const eyeGeo = merge([
      place(new THREE.SphereGeometry(0.058, 12, 10), -0.135, 0.38, -0.385, 1, 1.3, 0.55, 0, -0.32, 0),
      place(new THREE.SphereGeometry(0.058, 12, 10), 0.135, 0.38, -0.385, 1, 1.3, 0.55, 0, 0.32, 0),
    ])
    this.eyes = new THREE.Mesh(eyeGeo, m.eyes)
    // eyes blink around their own centre line
    eyeGeo.translate(0, -0.38, 0)
    this.eyes.position.y = 0.38
    const biscuit = merge([
      place(new THREE.TorusGeometry(0.35, 0.075, 10, 28), 0, 0.0, 0, 1, 1, 1.02, Math.PI / 2 + 0.08),
      // mini ice cream sandwich backpack: two chocolate biscuits around the white filling
      place(new RoundedBoxGeometry(0.44, 0.46, 0.06, 2, 0.025), 0, -0.22, 0.355),
      place(new RoundedBoxGeometry(0.44, 0.46, 0.06, 2, 0.025), 0, -0.22, 0.485),
    ])
    const biscuitMesh = new THREE.Mesh(biscuit, m.biscuit)
    // Scarf tail hanging off the back of the neck, pivot at the knot.
    const tailMesh = new THREE.Mesh(place(new RoundedBoxGeometry(0.13, 0.32, 0.045, 2, 0.02), 0, -0.15, 0), m.biscuit)
    this.tail.position.set(0.17, -0.02, 0.3)
    this.tail.rotation.y = 0.35
    this.tail.add(tailMesh)
    // Antenna: biscuit stalk with a chocolate-chip tip, springy.
    const antMesh = new THREE.Mesh(merge([
      place(new THREE.CylinderGeometry(0.018, 0.022, 0.24, 6), 0, 0.12, 0),
      place(new THREE.SphereGeometry(0.06, 10, 8), 0, 0.27, 0),
    ]), m.biscuit)
    this.antenna.position.set(0.15, 0.72, 0.05)
    this.antenna.rotation.z = -0.22
    this.antenna.add(antMesh)
    // Nub arms, pivot at the shoulder.
    const armGeo = place(new THREE.CapsuleGeometry(0.085, 0.15, 4, 10), 0, -0.13, 0)
    const al = new THREE.Mesh(armGeo, m.body), ar = new THREE.Mesh(armGeo, m.body)
    this.armL.position.set(-0.35, -0.16, -0.02)
    this.armR.position.set(0.35, -0.16, -0.02)
    this.armL.add(al); this.armR.add(ar)
    // Chocolate-biscuit boots, pivot at the hip.
    const bootGeo = place(new THREE.SphereGeometry(0.16, 14, 10), 0, -0.24, -0.04, 1, 0.62, 1.32)
    const bl = new THREE.Mesh(bootGeo, m.biscuit), br = new THREE.Mesh(bootGeo, m.biscuit)
    this.legL.position.set(-0.17, -0.62, 0)
    this.legR.position.set(0.17, -0.62, 0)
    this.legL.add(bl); this.legR.add(br)

    this.group.add(bodyMesh, this.eyes, biscuitMesh, this.tail, this.antenna, this.armL, this.armR, this.legL, this.legR)
    for (const mesh of [bodyMesh, biscuitMesh, bl, br, al, ar, tailMesh, antMesh, this.eyes]) mesh.castShadow = true
    this.small.push(al, ar, tailMesh, antMesh, this.eyes)
  }

  /** Low tier: no bump maps, and only the big pieces cast shadows. */
  setTier(tier: 0 | 1 | 2): void {
    const m = materials()
    m.body.bumpMap = tier === 0 ? null : bumps.body
    m.biscuit.bumpMap = tier === 0 ? null : bumps.biscuit
    m.body.needsUpdate = m.biscuit.needsUpdate = true
    for (const mesh of this.small) mesh.castShadow = tier !== 0
  }

  jumped(): void { this.airTime = 0 }
  landed(impact: number): void { this.landT = 0; this.landK = impact }
  celebrate(): void { this.cheer = 1 }

  /** Extra visual height (celebrate hop) for the model root. */
  hopOffset = 0

  /** v1.17: put an object in Tab's right hand (or null to empty it). Act 1 never calls this. */
  hold(obj: THREE.Object3D | null): void {
    if (this.held) this.armR.remove(this.held)
    this.held = obj
    this.heldAim = 0.2
    if (obj) {
      // arm hangs along -y; the gun's barrel (-z) lines up with it, grip in the nub hand.
      obj.position.set(0, -0.27, 0.0)
      obj.rotation.set(-Math.PI / 2, 0, 0)
      obj.scale.setScalar(1)
      this.armR.add(obj)
    }
  }
  /** v1.17: raise the gun level (aiming / firing) vs. carried low. */
  aim(raised: boolean): void { this.aimRaise = raised }
  /** v1.28 the star's rainbow: Tab's own body + biscuit materials glow `color` (null = back to his v1.14 look). The
   *  materials are shared by every Tab rig, so whoever sets it clears it (the training chapter does, on every exit). */
  setGlow(color: THREE.Color | null, intensity = 1): void {
    const m = materials()
    for (const x of [m.body, m.biscuit]) {
      if (color) { x.emissive.copy(color); x.emissiveIntensity = intensity } else { x.emissive.setRGB(0, 0, 0); x.emissiveIntensity = 1 }
    }
  }
  kick(): void { this.recoil = 1 }

  update(s: RigState): void {
    const { dt, time } = s
    const running = s.grounded ? clamp(s.speed / 6, 0, 1) : 0
    this.wRun = damp(this.wRun, running, 12, dt)
    this.wAir = damp(this.wAir, s.grounded ? 0 : 1, s.grounded ? 18 : 10, dt)
    this.wTalk = damp(this.wTalk, s.talking ? 1 : 0, 6, dt)
    this.airTime = s.grounded ? 0 : this.airTime + dt
    this.landT += dt
    this.cheer = Math.max(0, this.cheer - dt / 0.55)
    const cheer = Math.sin(this.cheer * Math.PI) // 0 → 1 → 0 over 0.55 s
    this.hopOffset = cheer * 0.14 * (1 - this.wAir)

    const c = s.runCycle
    const runAmp = 0.85 * this.wRun
    const idle = (1 - this.wRun) * (1 - this.wAir)
    const breathe = Math.sin(time * 2.4)
    const rising = clamp(s.vy / 8, 0, 1) * this.wAir
    const falling = clamp(-s.vy / 10, 0, 1) * this.wAir
    const land = this.landT < 0.3 ? Math.sin((this.landT / 0.3) * Math.PI) * clamp(this.landK * 2.5, 0.3, 1) : 0

    // Legs: run stride with foot lift, tucked on the way up, dangling kick on the way down, splay on landing.
    const kick = Math.sin(time * 14) * 0.35 * falling
    this.legL.rotation.x = Math.sin(c) * runAmp - 0.5 * rising + kick
    this.legR.rotation.x = -Math.sin(c) * runAmp - 0.2 * rising - kick
    this.legL.position.y = -0.62 + Math.max(0, Math.cos(c)) * 0.09 * this.wRun + 0.08 * rising
    this.legR.position.y = -0.62 + Math.max(0, -Math.cos(c)) * 0.09 * this.wRun + 0.06 * rising
    this.legL.rotation.z = -0.25 * land - 0.1 * falling
    this.legR.rotation.z = 0.25 * land + 0.1 * falling

    // Arms: hang + breathe, swing opposite the legs, up and out in the air, flail on falls,
    // talk gesture (right hand) at the stall, both up to celebrate.
    const flail = Math.sin(time * 17) * 0.45 * falling
    const talkWave = Math.sin(time * 6.5)
    let lx = -Math.sin(c) * runAmp * 0.9 + 0.04 * breathe * idle
    let rx = Math.sin(c) * runAmp * 0.9 - 0.04 * breathe * idle
    let lz = -0.28 - 0.04 * breathe * idle - 1.5 * this.wAir * (0.6 + 0.4 * falling) - flail + 0.35 * land
    let rz = 0.28 + 0.04 * breathe * idle + 1.5 * this.wAir * (0.6 + 0.4 * falling) - flail - 0.35 * land
    rx += this.wTalk * (-1.35 + talkWave * 0.35)
    rz += this.wTalk * (0.25 + Math.sin(time * 3.3) * 0.15)
    lx += this.wTalk * 0.15
    lz += this.wTalk * -0.15
    lz -= cheer * 2.3
    rz += cheer * 2.3
    if (s.dashing) { lx += 0.9; rx += 0.9 }
    // v1.27: passed out (limp arms) / looking at his hands after the revive (both forearms up in front of him)
    if (this.palms > 0) { const p = this.palms; lx += (-1.25 - lx) * p; rx += (-1.25 - rx) * p; lz += (-0.35 + Math.sin(time * 2.2) * 0.06 - lz) * p; rz += (0.35 - Math.sin(time * 2.2) * 0.06 - rz) * p }
    if (this.sleep > 0) { const k = this.sleep; lz += (-1.1 - lz) * k; rz += (1.1 - rz) * k; lx *= 1 - k; rx *= 1 - k }
    if (this.hang > 0) {
      // v1.30 hanging: arms straight up to the edge, a hand-over-hand swing while he shimmies
      const k = this.hang, sw = Math.sin(time * 9) * clamp(Math.abs(this.shimmy) / 2.3, 0, 1)
      lx += (HANG_ARM + sw * 0.28 - lx) * k; rx += (HANG_ARM - sw * 0.28 - rx) * k
      lz += (-0.16 - lz) * k; rz += (0.16 - rz) * k
      this.legL.rotation.x += (0.18 + sw * 0.35 + Math.sin(time * 2.1) * 0.06 - this.legL.rotation.x) * k
      this.legR.rotation.x += (0.08 - sw * 0.35 - Math.sin(time * 2.1) * 0.06 - this.legR.rotation.x) * k
      this.legL.rotation.z *= 1 - k; this.legR.rotation.z *= 1 - k
    }
    this.armL.rotation.set(lx, 0, lz)
    this.armR.rotation.set(rx, 0, rz)
    if (this.held) {
      // v1.17: holding the junk blaster — right arm points it forward (aimed up/down a touch), recoil kicks it up.
      this.recoil = Math.max(0, this.recoil - dt * 7)
      const aim = this.aimRaise ? 1.62 : 1.05
      this.heldAim = this.heldAim + (aim - this.heldAim) * Math.min(1, dt * 14)
      this.armR.rotation.set(this.heldAim + Math.sin(time * 2.1) * 0.03 - this.recoil * 0.5, 0, 0.12)
    }

    // Body wobble: side roll in the run, a talking sway.
    this.group.rotation.z = Math.sin(c) * 0.07 * this.wRun + Math.sin(time * 3.3) * 0.05 * this.wTalk
    this.group.rotation.y = Math.sin(time * 1.7) * 0.12 * this.wTalk
    this.group.scale.setScalar(1)
    this.group.scale.y = 1 + 0.018 * breathe * idle

    // Eyes: blink every few seconds, glance around at idle, squint while dashing, happy squish on cheer.
    this.blinkIn -= dt
    if (this.blinkIn <= 0) { this.blink = 0.14; this.blinkIn = 2 + this.rnd() * 3.5 + (this.rnd() < 0.2 ? -1.6 : 0) }
    this.blink = Math.max(0, this.blink - dt)
    const closed = this.blink > 0 ? Math.sin((this.blink / 0.14) * Math.PI) : 0
    this.nextGlance -= dt
    if (this.nextGlance <= 0) { this.glanceTarget = (this.rnd() - 0.5) * 0.06; this.nextGlance = 1.5 + this.rnd() * 3 }
    this.glance = damp(this.glance, this.glanceTarget * idle, 12, dt)
    const wide = 1 + 0.25 * falling
    this.eyes.scale.set(wide, Math.max(0.08, (1 - Math.max(closed, this.sleep) * 0.92) * (s.dashing ? 0.5 : 1) * (1 - cheer * 0.6) * wide), 1)
    this.eyes.position.x = this.glance

    // Antenna: damped spring driven by vertical speed and turning/running.
    const force = -s.vy * 0.02 * this.wAir + Math.cos(c) * 0.4 * this.wRun + (land ? 1.5 * land : 0)
    this.antV += ((force - this.antA) * 90 - this.antV * 7) * dt
    this.antA += this.antV * dt
    this.antenna.rotation.x = clamp(this.antA, -0.9, 0.9) * 0.6 + 0.12 * this.wRun
    this.antenna.rotation.z = -0.22 + Math.sin(time * 1.9) * 0.05

    // Scarf tail streams back with speed and up while falling.
    const tailTarget = 0.15 + 0.9 * clamp(s.speed / 10, 0, 1) + 0.9 * falling + (s.dashing ? 0.4 : 0)
    this.tailA = damp(this.tailA, tailTarget, 8, dt)
    this.tail.rotation.x = -(this.tailA + Math.sin(time * (8 + s.speed)) * 0.12 * (0.2 + this.wRun + falling))
  }
}
