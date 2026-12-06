import * as THREE from 'three'
import { T, type Tri } from '../../localization'
import type { Box } from '../common/collide'
import { RoadPath } from '../common/road'
import { canvasTex, lam, mesh, rng, std, textSprite, wrapAngle } from '../common/three-utils'
import { makeBarrier, makeBuilding, makeCone, makeEastGate, makeLamp, makeMarket, makeStation, makeTemple, makeTree, makeTurbine, makeLighthouse } from '../common/models'

export interface Cone {
  x: number
  z: number
  mesh: THREE.Object3D
  vx: number
  vz: number
  vy: number
  spin: number
  hit: boolean
  t: number
}
export interface Gate {
  x: number
  z: number
  r: number
  heading: number
  label?: Tri
  hint?: Tri
  quiz?: { q: Tri; options: Tri[]; answer: number }
  bonusTime?: number
  mesh?: THREE.Object3D
  glow?: THREE.MeshStandardMaterial[]
}
export interface Token {
  x: number
  z: number
  mesh: THREE.Object3D
  got: boolean
}
export interface Bump {
  x: number
  z: number
  hx: number
  hz: number
  rot: number
  h: number
}
export interface ParkTask {
  x: number
  z: number
  rot: number
  /** half width across the bay, half length along it */
  hw: number
  hl: number
  frame: THREE.Mesh
  label: Tri
}
export interface HintTrigger {
  /** distance along path (s) or world z */
  s: number
  tri: Tri
  done?: boolean
}
export interface World {
  start: { x: number; z: number; h: number }
  boxes: Box[]
  cones: Cone[]
  bumps: Bump[]
  gates: Gate[]
  tokens: Token[]
  finish: { x: number; z: number; r: number; heading: number }
  timeLimit: number
  road?: RoadPath
  /** rails/walls tied to the road (guard-rail distance from centre) */
  railDist?: number
  surfaceAt(x: number, z: number, hint?: number): { grip: number; drag: number; off: boolean }
  windAt?(t: number): { x: number; z: number; strength: number }
  park?: ParkTask[]
  zones?: { zMin: number; zMax: number; limit: number }[]
  hints: HintTrigger[]
  tick?(dt: number, t: number): void
  sky: [number, string][]
  fog: number
  maxSpeed?: number
  camera: { dist: number; height: number; look: number }
  /** path distance (for progress) */
  progressOf(x: number, z: number, hint?: number): number
  totalLength: number
}

const grassTex = () => {
  const t = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#79c486'
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 3500; i++) {
      g.fillStyle = Math.random() > 0.5 ? 'rgba(88,160,98,.45)' : 'rgba(150,215,150,.4)'
      g.fillRect(Math.random() * w, Math.random() * h, 3, 3)
    }
  })
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(160, 160)
  return t
}

function ground(scene: THREE.Scene, color?: number, size = 3000) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), color ? lam(color) : new THREE.MeshLambertMaterial({ map: grassTex() }))
  m.rotation.x = -Math.PI / 2
  m.receiveShadow = true
  scene.add(m)
  return m
}

function makeCones(scene: THREE.Scene, pts: [number, number][]): Cone[] {
  return pts.map(([x, z]) => {
    const m = makeCone(1.1)
    m.position.set(x, 0, z)
    scene.add(m)
    return { x, z, mesh: m, vx: 0, vz: 0, vy: 0, spin: 0, hit: false, t: 0 }
  })
}

function gateMesh(color = 0xffcb4f, width = 12, label?: string, big = false) {
  const g = new THREE.Group()
  const mat = std(color, { emissive: color, emissiveIntensity: 0.55, roughness: 0.4 })
  const h = big ? 7 : 5.5
  for (const s of [-1, 1]) g.add(mesh(new THREE.CylinderGeometry(0.28, 0.35, h, 10), mat, (s * width) / 2, h / 2, 0))
  const arch = mesh(new THREE.BoxGeometry(width + 0.8, 0.6, 0.6), mat, 0, h, 0)
  g.add(arch)
  if (label) {
    const sp = textSprite(label, '#1f3347', 'rgba(255,255,255,0.92)', 1.5)
    sp.position.set(0, h + 1.5, 0)
    g.add(sp)
  }
  // translucent beam curtain
  const curtain = new THREE.Mesh(new THREE.PlaneGeometry(width, h), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false }))
  curtain.position.y = h / 2
  g.add(curtain)
  return { group: g, mat }
}

function finishArch(width: number) {
  const g = new THREE.Group()
  const tex = canvasTex(128, 32, (c, w, h) => {
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 2; j++) {
        c.fillStyle = (i + j) % 2 ? '#1f3347' : '#ffffff'
        c.fillRect((i * w) / 8, (j * h) / 2, w / 8, h / 2)
      }
  })
  const m = lam(0xffffff, { map: tex })
  for (const s of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.6, 7.5, 0.6), lam(0xffffff), (s * width) / 2, 3.75, 0))
  g.add(mesh(new THREE.BoxGeometry(width + 1, 1.4, 0.8), m, 0, 7.6, 0))
  const sp = textSprite('FINISH', '#fff', 'rgba(255,122,47,0.95)', 1.6)
  sp.position.set(0, 9.6, 0)
  g.add(sp)
  return g
}

function addGate(scene: THREE.Scene, world: Gate[], x: number, z: number, heading: number, r: number, opts: Partial<Gate> = {}, color = 0xffcb4f, label?: string, big = false) {
  const { group, mat } = gateMesh(color, r * 2, label, big)
  group.position.set(x, 0, z)
  group.rotation.y = heading
  scene.add(group)
  world.push({ x, z, r, heading, mesh: group, glow: [mat], ...opts })
}

function treeRow(scene: THREE.Scene, rand: () => number, test: (x: number, z: number) => boolean, area: [number, number, number, number], n: number) {
  for (let i = 0; i < n; i++) {
    const x = area[0] + rand() * (area[1] - area[0])
    const z = area[2] + rand() * (area[3] - area[2])
    if (!test(x, z)) continue
    const t = makeTree(3.5 + rand() * 3, [0x4c9a52, 0x5aa85d, 0x3f8a4a][Math.floor(rand() * 3)])
    t.position.set(x, 0, z)
    t.rotation.y = rand() * 6
    scene.add(t)
  }
}

const noopSurface = () => ({ grip: 6.5, drag: 0.22, off: false })

/* ========================================================================== */
/* LEVEL 1 – straight drive                                                   */
/* ========================================================================== */
function level1(scene: THREE.Scene): World {
  ground(scene)
  const road = new RoadPath([[0, -30], [0, 0], [0, 140], [0, 290]], 13, false, 4)
  scene.add(road.buildMesh({ kerbs: true }))
  const rand = rng(11)
  const gates: Gate[] = []
  const gx = [0, 3.2, -3.2, 3.2, -3.2, 0]
  const hints: Tri[] = [
    T('貢丸是以豬肉製成的肉丸，在臺灣以新竹出產的最為知名。', 'Gongwan are pork meatballs — and the ones from Hsinchu are Taiwan’s most famous.', '貢丸は豚肉の肉団子。台湾では新竹産が最も有名です。'),
  ]
  for (let i = 0; i < 6; i++) addGate(scene, gates, gx[i], 40 + i * 40, 0, 5.2, i === 0 ? { hint: hints[0] } : {}, 0xffcb4f, undefined)
  // speed bumps
  const bumps: Bump[] = []
  const bumpMat = canvasTex(64, 16, (g, w, h) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? '#1f3347' : '#ffcb4f'
      g.fillRect((i * w) / 8, 0, w / 8, h)
    }
  })
  for (const z of [100, 185]) {
    const b = mesh(new THREE.BoxGeometry(13, 0.45, 1.6), lam(0xffffff, { map: bumpMat }), 0, 0.22, z)
    scene.add(b)
    bumps.push({ x: 0, z, hx: 6.5, hz: 0.8, rot: 0, h: 0.45 })
  }
  // school zone
  const zones = [{ zMin: 130, zMax: 172, limit: 14.5 }]
  for (const z of [130, 172]) {
    const s = textSprite('50 km/h', '#fff', 'rgba(220,60,40,0.95)', 1.3)
    s.position.set(-8.5, 3.6, z)
    scene.add(s)
    const pole = mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.2, 6), lam(0x555555), -8.5, 1.6, z)
    scene.add(pole)
  }
  const zoneMark = new THREE.Mesh(new THREE.PlaneGeometry(13, 42), new THREE.MeshBasicMaterial({ color: 0xff7a2f, transparent: true, opacity: 0.18, depthWrite: false }))
  zoneMark.rotation.x = -Math.PI / 2
  zoneMark.position.set(0, 0.06, 151)
  scene.add(zoneMark)
  // roadside cones (knockable) and lamps/trees
  const conePts: [number, number][] = []
  for (let z = 20; z < 280; z += 18) {
    conePts.push([-7.6, z], [7.6, z + 9])
  }
  const cones = makeCones(scene, conePts)
  for (let z = 10; z < 290; z += 36) {
    const l = makeLamp()
    l.position.set(8.4, 0, z)
    l.rotation.y = Math.PI
    scene.add(l)
    const l2 = makeLamp()
    l2.position.set(-8.4, 0, z + 18)
    scene.add(l2)
  }
  treeRow(scene, rand, (x) => Math.abs(x) > 12, [-60, 60, -20, 300], 160)
  // backdrop buildings
  for (let i = 0; i < 10; i++) {
    const b = makeBuilding(14 + rand() * 10, 12 + rand() * 6, 12 + rand() * 20, ['#f2dcb6', '#e7c9c0', '#cfe3ea', '#f3e6a8'][i % 4])
    b.position.set((i % 2 ? 1 : -1) * (46 + rand() * 20), 0, 10 + i * 28)
    scene.add(b)
  }
  const fin = finishArch(14)
  fin.position.set(0, 0, 282)
  scene.add(fin)
  const sign = textSprite('貢丸駕訓班 Meatball Driving School', '#1f3347', 'rgba(255,246,229,0.95)', 2.2)
  sign.position.set(0, 7, -8)
  scene.add(sign)
  return {
    start: { x: 0, z: 0, h: 0 },
    boxes: [],
    cones,
    bumps,
    gates,
    tokens: [],
    finish: { x: 0, z: 282, r: 7, heading: 0 },
    timeLimit: 62,
    road,
    zones,
    surfaceAt: (x, z) => (Math.abs(x) > 6.5 + 0.7 ? { grip: 3.2, drag: 0.9, off: true } : noopSurface()),
    hints: [
      { s: 70, tri: T('減速丘！放慢速度，或按 Space 跳過去。', 'Speed bump! Slow down — or press Space to jump over it.', 'スピードバンプ！減速するか、Spaceでジャンプ。') },
      { s: 120, tri: T('前方是學童區（50 km/h），超速會扣分。', 'School zone ahead (50 km/h) — speeding costs points.', 'スクールゾーン（50km/h）。速度超過は減点です。') },
    ],
    sky: [[0, '#4db7ef'], [0.6, '#bfe8fa'], [1, '#eaf7fd']],
    fog: 0.0035,
    camera: { dist: 9, height: 5.2, look: 6 },
    progressOf: (_x, z) => z / 282,
    totalLength: 282,
  }
}

/* ========================================================================== */
/* LEVEL 2 – S curve                                                          */
/* ========================================================================== */
function level2(scene: THREE.Scene): World {
  ground(scene)
  const pts: [number, number][] = []
  for (let i = 0; i <= 13; i++) pts.push([i === 0 ? 0 : 38 * Math.sin(i * 0.9), i * 40])
  const road = new RoadPath(pts, 11, false, 3)
  scene.add(road.buildMesh({ kerbs: true }))
  const rand = rng(23)
  const gates: Gate[] = []
  const total = road.total
  const nG = 6
  for (let i = 1; i <= nG; i++) {
    const p = road.at((total * i) / (nG + 1))
    addGate(scene, gates, p.x, p.z, p.heading, 5.0, {})
  }
  const conePts: [number, number][] = []
  for (let k = 1; k < 14; k++) {
    const p = road.at((total * k) / 15)
    // right-hand side of travel direction is (-tz, tx)
    const side = k % 2 ? 1 : -1
    conePts.push([p.x + -p.tz * side * 2.6, p.z + p.tx * side * 2.6])
  }
  const cones = makeCones(scene, conePts)
  // trees and posts outside
  treeRow(scene, rand, (x, z) => road.nearest(x, z).d !== undefined && Math.abs(road.nearest(x, z).d) > 10, [-90, 90, -20, 540], 260)
  for (let i = 0; i < 40; i++) {
    const p = road.at((total * i) / 40)
    const l = makeLamp()
    const side = i % 2 ? 1 : -1
    l.position.set(p.x + -p.tz * side * 7.2, 0, p.z + p.tx * side * 7.2)
    l.rotation.y = Math.atan2(p.tz * side, -p.tx * side)
    scene.add(l)
  }
  for (let i = 0; i < 8; i++) {
    const p = road.at((total * (i + 0.5)) / 8)
    const side = i % 2 ? 1 : -1
    const b = makeBuilding(12 + rand() * 8, 12, 10 + rand() * 18, ['#f2dcb6', '#e7c9c0', '#cfe3ea', '#f3e6a8'][i % 4])
    b.position.set(p.x + -p.tz * side * 32, 0, p.z + p.tx * side * 32)
    scene.add(b)
  }
  const endP = road.at(total)
  const fin = finishArch(13)
  fin.position.set(endP.x, 0, endP.z - 2)
  fin.rotation.y = endP.heading
  scene.add(fin)
  return {
    start: { x: 0, z: 2, h: 0 },
    boxes: [],
    cones,
    bumps: [],
    gates,
    tokens: [],
    finish: { x: endP.x, z: endP.z - 2, r: 7, heading: endP.heading },
    timeLimit: 95,
    road,
    surfaceAt: (x, z, hint) => {
      const n = road.nearest(x, z, hint)
      return Math.abs(n.d) > 5.5 + 0.8 ? { grip: 3.2, drag: 1.0, off: true } : noopSurface()
    },
    hints: [
      { s: 40, tri: T('慢進快出：入彎前先放油門，彎心再加速。', 'Slow in, fast out: ease off before the bend, accelerate through the apex.', '入口で減速、出口で加速。カーブの前でアクセルを緩めよう。') },
      { s: total * 0.45, tri: T('貢丸有慣性，轉向時身體會想往外甩，提早轉向！', 'The meatball has inertia — it wants to slide outwards, so turn early!', '貢丸には慣性があり外へ膨らみます。早めにハンドルを切ろう。') },
    ],
    sky: [[0, '#5bbcf0'], [0.6, '#c6ebfb'], [1, '#f0f9fd']],
    fog: 0.0035,
    camera: { dist: 9, height: 5.4, look: 6 },
    progressOf: (x, z, hint) => road.nearest(x, z, hint).s / total,
    totalLength: total,
  }
}

/* ========================================================================== */
/* LEVEL 3 – precision parking                                                */
/* ========================================================================== */
function parkedCar(color: number) {
  const g = new THREE.Group()
  const body = mesh(new THREE.BoxGeometry(1.9, 0.9, 4.2), std(color, { roughness: 0.4 }), 0, 0.75, 0)
  const cab = mesh(new THREE.BoxGeometry(1.7, 0.75, 2.2), std(0xcfe9f7, { roughness: 0.1, metalness: 0.3 }), 0, 1.5, -0.2)
  g.add(body, cab)
  for (const sx of [-1, 1]) for (const sz of [-1.3, 1.3]) {
    const w = mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.3, 12), lam(0x222222), sx * 0.95, 0.38, sz)
    w.rotation.z = Math.PI / 2
    g.add(w)
  }
  return g
}

function level3(scene: THREE.Scene): World {
  ground(scene)
  const W = 38
  const D = 34
  // lot
  const lot = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, D * 2), new THREE.MeshStandardMaterial({
    map: canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#3d4956'
      g.fillRect(0, 0, w, h)
      for (let i = 0; i < 2600; i++) {
        const v = 50 + Math.random() * 40
        g.fillStyle = `rgba(${v},${v + 6},${v + 14},0.35)`
        g.fillRect(Math.random() * w, Math.random() * h, 2, 2)
      }
    }, [8, 8]),
    roughness: 0.95,
  }))
  lot.rotation.x = -Math.PI / 2
  lot.position.y = 0.02
  lot.receiveShadow = true
  scene.add(lot)
  const boxes: Box[] = []
  const wallMat = lam(0xd9c9a8)
  const wall = (x: number, z: number, hx: number, hz: number) => {
    scene.add(mesh(new THREE.BoxGeometry(hx * 2, 1.6, hz * 2), wallMat, x, 0.8, z))
    boxes.push({ x, z, hx, hz, rot: 0, h: 1.6 })
  }
  wall(0, D + 0.5, W + 1, 0.5)
  wall(0, -D - 0.5, W + 1, 0.5)
  wall(W + 0.5, 0, 0.5, D)
  wall(-W - 0.5, 0, 0.5, D)
  // line painting helpers
  const line = (x: number, z: number, w: number, d: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ color: 0xf4f1e6, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }))
    m.rotation.x = -Math.PI / 2
    m.position.set(x, 0.05, z)
    scene.add(m)
  }
  const colors = [0xe8503a, 0x2ea4e0, 0xf5b730, 0x19b5a5, 0xe86a92, 0x8a6db3, 0xffffff, 0x4c9a52]
  // north row of bays (z centre 22, long axis z)
  const bayW = 3.5
  const bayL = 6.4
  const rowZ = 24
  const park: ParkTask[] = []
  const targetIdx = 4
  for (let i = 0; i < 11; i++) {
    const x = -17.5 + i * bayW
    line(x - bayW / 2, rowZ, 0.15, bayL)
    if (i === 10) line(x + bayW / 2, rowZ, 0.15, bayL)
    if (i === targetIdx) {
      continue
    }
    if (i === targetIdx - 1 || i === targetIdx + 1 || (i % 3 !== 0 && i !== 10)) {
      const c = parkedCar(colors[i % colors.length])
      c.position.set(x, 0, rowZ)
      c.rotation.y = Math.PI
      scene.add(c)
      boxes.push({ x, z: rowZ, hx: 0.98, hz: 2.15, rot: 0, h: 1.9 })
    }
  }
  const tx = -17.5 + targetIdx * bayW
  const frame1 = new THREE.Mesh(new THREE.PlaneGeometry(bayW - 0.3, bayL), new THREE.MeshBasicMaterial({ color: 0x4cd98a, transparent: true, opacity: 0.35, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }))
  frame1.rotation.x = -Math.PI / 2
  frame1.position.set(tx, 0.06, rowZ)
  scene.add(frame1)
  park.push({ x: tx, z: rowZ, rot: 0, hw: bayW / 2, hl: bayL / 2, frame: frame1, label: T('車格 1：停進綠色車格', 'Bay 1: park in the green bay', '枠1：緑の枠に駐車') })
  // east side parallel bay (long axis along z), between two cars
  const px = 29
  const pz = -4
  line(px + 2.0, pz, 0.15, 17)
  line(px - 2.0, pz + 8.5, 4, 0.15)
  line(px - 2.0, pz - 8.5, 4, 0.15)
  for (const dz of [-6.4, 6.4]) {
    const c = parkedCar(colors[(dz > 0 ? 1 : 5)])
    c.position.set(px, 0, pz + dz)
    c.rotation.y = 0
    scene.add(c)
    boxes.push({ x: px, z: pz + dz, hx: 0.98, hz: 2.15, rot: 0, h: 1.9 })
  }
  const frame2 = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 6.2), new THREE.MeshBasicMaterial({ color: 0x4cd98a, transparent: true, opacity: 0.0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }))
  frame2.rotation.x = -Math.PI / 2
  frame2.position.set(px, 0.06, pz)
  scene.add(frame2)
  park.push({ x: px, z: pz, rot: 0, hw: 1.7, hl: 3.1, frame: frame2, label: T('車格 2：停進兩車之間', 'Bay 2: park between the two cars', '枠2：2台の間に駐車') })
  // obstacles in the middle: pillars & cones & barrier
  const pillarPts: [number, number][] = [[-14, 4], [-4, 8], [8, 4], [16, 10], [-22, -6], [0, -4]]
  for (const [x, z] of pillarPts) {
    scene.add(mesh(new THREE.CylinderGeometry(0.5, 0.5, 3.2, 10), lam(0xd9c9a8), x, 1.6, z))
    scene.add(mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.5, 10), lam(0xff7a2f), x, 0.6, z))
    boxes.push({ x, z, hx: 0.5, hz: 0.5, rot: 0, h: 3.2 })
  }
  const bar = makeBarrier(7)
  bar.position.set(-6, 0, -12)
  scene.add(bar)
  boxes.push({ x: -6, z: -12, hx: 3.5, hz: 0.2, rot: 0, h: 1.2 })
  const bar2 = makeBarrier(7)
  bar2.position.set(14, 0, -14)
  bar2.rotation.y = 0.5
  scene.add(bar2)
  boxes.push({ x: 14, z: -14, hx: 3.5, hz: 0.2, rot: 0.5, h: 1.2 })
  const cones = makeCones(scene, [[-10, -2], [3, 12], [20, 0], [-18, 12], [24, 16]])
  const rand = rng(5)
  treeRow(scene, rand, (x, z) => Math.abs(x) > 44 || Math.abs(z) > 40, [-90, 90, -80, 80], 90)
  for (let i = 0; i < 6; i++) {
    const b = makeBuilding(16, 14, 16 + rand() * 20, ['#f2dcb6', '#cfe3ea', '#e7c9c0'][i % 3])
    b.position.set(-70 + i * 28, 0, 62)
    scene.add(b)
  }
  const label = textSprite('P', '#fff', 'rgba(46,164,224,0.95)', 3)
  label.position.set(0, 7, D + 3)
  scene.add(label)
  return {
    start: { x: 0, z: -24, h: 0 },
    boxes,
    cones,
    bumps: [],
    gates: [],
    tokens: [],
    finish: { x: 0, z: 0, r: 0, heading: 0 },
    timeLimit: 120,
    park,
    surfaceAt: noopSurface,
    hints: [
      { s: 0, tri: T('停車前先減速。貢丸很會滾，慢慢靠近車格！', 'Slow down before parking — the meatball loves to roll. Creep into the bay!', '駐車前に減速。貢丸はよく転がるので、そっと枠に近づこう。') },
    ],
    sky: [[0, '#5fc3f2'], [0.6, '#cdeefb'], [1, '#f3fafd']],
    fog: 0.003,
    camera: { dist: 7, height: 12, look: 3 },
    progressOf: () => 0,
    totalLength: 1,
  }
}

/* ========================================================================== */
/* LEVEL 4 – Jiujiang wind road                                               */
/* ========================================================================== */
function level4(scene: THREE.Scene): World {
  ground(scene, 0xe8dcc0)
  // sea on the +x side (left when driving +z)
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(2400, 2400),
    new THREE.MeshStandardMaterial({
      map: canvasTex(256, 256, (g, w, h) => {
        g.fillStyle = '#2e9bd0'
        g.fillRect(0, 0, w, h)
        g.strokeStyle = 'rgba(255,255,255,.35)'
        g.lineWidth = 3
        for (let i = 0; i < 26; i++) {
          g.beginPath()
          const y = Math.random() * h
          const x = Math.random() * w
          g.moveTo(x, y)
          g.quadraticCurveTo(x + 14, y - 6, x + 28, y)
          g.stroke()
        }
      }, [60, 60]),
      roughness: 0.3,
      metalness: 0.1,
    }),
  )
  sea.rotation.x = -Math.PI / 2
  sea.position.set(1250, 0.01, 0)
  scene.add(sea)
  const ctrl: [number, number][] = [[0, -20], [0, 60], [14, 170], [40, 290], [22, 420], [-8, 540], [4, 660], [34, 780], [30, 900], [20, 1010]]
  const road = new RoadPath(ctrl, 12, false, 3)
  scene.add(road.buildMesh({ kerbs: false }))
  const total = road.total
  const rand = rng(41)
  const railD = 7.2
  // guard rails
  const postGeo = new THREE.BoxGeometry(0.2, 1.0, 0.2)
  const postMat = lam(0xcfd6dc)
  const railMat = lam(0xe05a3a)
  const posts = new THREE.InstancedMesh(postGeo, postMat, Math.ceil(total / 6) * 2)
  let pi = 0
  const m4 = new THREE.Matrix4()
  for (let s = 0; s < total; s += 6) {
    const p = road.at(s)
    for (const side of [-1, 1]) {
      m4.makeTranslation(p.x + -p.tz * side * railD, 0.5, p.z + p.tx * side * railD)
      posts.setMatrixAt(pi++, m4)
    }
  }
  posts.count = pi
  posts.castShadow = true
  scene.add(posts)
  // rails as thin strips via the road's strip() would be private – approximate with segments of boxes every 6m
  const railBox = new THREE.BoxGeometry(0.12, 0.28, 6.1)
  const rails = new THREE.InstancedMesh(railBox, railMat, Math.ceil(total / 6) * 2)
  let ri = 0
  const q = new THREE.Quaternion()
  const e = new THREE.Euler()
  for (let s = 3; s < total; s += 6) {
    const p = road.at(s)
    for (const side of [-1, 1]) {
      e.set(0, p.heading, 0)
      q.setFromEuler(e)
      m4.compose(new THREE.Vector3(p.x + -p.tz * side * railD, 0.8, p.z + p.tx * side * railD), q, new THREE.Vector3(1, 1, 1))
      rails.setMatrixAt(ri++, m4)
    }
  }
  rails.count = ri
  scene.add(rails)
  // gates (time checkpoints)
  const gates: Gate[] = []
  const labels = ['1', '2', '3', '4']
  for (let i = 1; i <= 4; i++) {
    const p = road.at((total * i) / 5)
    addGate(scene, gates, p.x, p.z, p.heading, 5.5, { bonusTime: 8 }, 0x2ea4e0, labels[i - 1])
  }
  // rice-noodle tokens (little yellow bundles) along the road
  const tokens: Token[] = []
  const tokGeo = new THREE.TorusKnotGeometry(0.5, 0.16, 40, 8, 2, 3)
  const tokMat = std(0xffcb4f, { emissive: 0xffa400, emissiveIntensity: 0.35, roughness: 0.4 })
  for (let i = 0; i < 26; i++) {
    const p = road.at(30 + ((total - 60) * i) / 26)
    const off = Math.sin(i * 1.7) * 3.8
    const m = new THREE.Mesh(tokGeo, tokMat)
    m.position.set(p.x + -p.tz * off, 1.5, p.z + p.tx * off)
    m.castShadow = true
    scene.add(m)
    tokens.push({ x: m.position.x, z: m.position.z, mesh: m, got: false })
  }
  const cones = makeCones(scene, [])
  // scenery: turbines & lighthouse on the sea side (+x), dunes grass on the other
  const turbines: { rotor: THREE.Group }[] = []
  for (let i = 0; i < 7; i++) {
    const p = road.at((total * (i + 0.5)) / 7)
    const t = makeTurbine(44)
    t.group.position.set(p.x + 60 + rand() * 40, 0, p.z + (rand() - 0.5) * 60)
    t.group.rotation.y = -0.6
    scene.add(t.group)
    turbines.push(t)
  }
  const lh = makeLighthouse()
  lh.position.set(road.at(total * 0.6).x + 34, 0, road.at(total * 0.6).z)
  scene.add(lh)
  treeRow(scene, rand, (x, z) => road.nearest(x, z).d < -14, [-120, 60, -20, 1020], 220)
  for (let i = 0; i < 24; i++) {
    const p = road.at((total * i) / 24)
    const l = makeLamp()
    l.position.set(p.x + p.tz * railD * 0.0 + -p.tz * 1 * (railD + 1), 0, p.z + p.tx * (railD + 1))
    l.rotation.y = Math.atan2(p.tz, -p.tx)
    scene.add(l)
  }
  const endP = road.at(total)
  const fin = finishArch(14)
  fin.position.set(endP.x, 0, endP.z - 2)
  fin.rotation.y = endP.heading
  scene.add(fin)
  return {
    start: { x: 0, z: 2, h: 0 },
    boxes: [],
    cones,
    bumps: [],
    gates,
    tokens,
    finish: { x: endP.x, z: endP.z - 2, r: 7, heading: endP.heading },
    timeLimit: 105,
    road,
    railDist: railD,
    surfaceAt: noopSurface,
    windAt: (t) => {
      // slow swell + discrete gusts every ~8 s (2.4 s long), blowing from the sea towards -x
      const cycle = (t % 8) / 8
      const burst = Math.max(0, Math.sin(Math.min(1, Math.max(0, (cycle - 0.55) / 0.3)) * Math.PI))
      const base = 3.5 + 2 * Math.sin(t * 0.7)
      const strength = base + burst * 13
      return { x: -strength, z: 0.25 * strength * Math.sin(t * 1.3), strength }
    },
    hints: [
      { s: 25, tri: T('九降風是東北季風期間特別強烈的風，是新竹的氣候特色。看風向箭頭，迎著風修正方向！', 'The Jiujiang wind is a particularly strong gust of the north-east monsoon season. Watch the wind arrow and steer into it!', '九降風は北東モンスーン期の特に強い風で、新竹の気候の特徴です。風向きの矢印を見て、風に向かって修正しよう！') },
      { s: total * 0.3, tri: T('「九降風」一詞最早見於清康熙三十三年的《臺灣府志》。', 'The term “Jiujiang wind” first appears in the 1694 Taiwan Prefecture Gazetteer.', '「九降風」という語は1694年の『臺灣府志』に初めて登場します。') },
      { s: total * 0.6, tri: T('空中時風的影響更大——小心不要在陣風時跳躍。', 'Wind pushes harder when you are airborne — avoid jumping during gusts.', '空中では風の影響が大きくなります。突風の最中はジャンプを控えよう。') },
    ],
    tick: (dt) => {
      for (const t of turbines) t.rotor.rotation.z += dt * 1.2
      for (const k of tokens) if (!k.got) k.mesh.rotation.y += dt * 2.5
    },
    sky: [[0, '#3da7e6'], [0.55, '#a9ddf5'], [1, '#f1f9fd']],
    fog: 0.0028,
    maxSpeed: 32,
    camera: { dist: 9, height: 5, look: 6 },
    progressOf: (x, z, hint) => road.nearest(x, z, hint).s / total,
    totalLength: total,
  }
}

/* ========================================================================== */
/* LEVEL 5 – Windy City tour (fictional streets inspired by Hsinchu)          */
/* ========================================================================== */
function level5(scene: THREE.Scene): World {
  ground(scene, 0xcfd8c4)
  const ctrl: [number, number][] = [[0, -20], [0, 60], [0, 140], [40, 200], [120, 214], [190, 190], [224, 130], [214, 50], [170, -10], [100, -40], [30, -50], [-40, -30], [-70, 30], [-70, 110], [-40, 180], [10, 240], [80, 270]]
  const road = new RoadPath(ctrl, 13, false, 3)
  scene.add(road.buildMesh({ kerbs: true }))
  const total = road.total
  const rand = rng(77)
  const boxes: Box[] = []
  const gates: Gate[] = []
  const T4 = [
    {
      at: 0.17,
      label: '東門城 East Gate',
      model: makeEastGate,
      scale: 0.9,
      color: 0xffcb4f,
      hint: T('前方即將抵達東門城！迎曦門是竹塹城現今唯一留存的城門。', 'The East Gate ahead! Yingxi Gate is the only surviving gate of the old Zhuqian city.', '前方に東門！迎曦門は旧竹塹城に唯一残る城門です。'),
      quiz: { q: T('竹塹城現今唯一留存的城門是？', 'Which gate is the only one still standing?', '旧竹塹城で唯一現存する城門は？'), options: [T('迎曦門', 'Yingxi Gate', '迎曦門'), T('挹爽門', 'Yishuang Gate', '挹爽門'), T('歌薰門', 'Gexun Gate', '歌薰門')], answer: 0 },
    },
    {
      at: 0.4,
      label: '城隍廟 City God Temple',
      model: makeTemple,
      scale: 0.9,
      color: 0xe8503a,
      hint: T('城隍廟到了！新竹都城隍廟的主神是都城隍爺。', 'City God Temple! Its main deity is the Metropolitan City God.', '城隍廟です！主神は都城隍爺です。'),
      quiz: { q: T('新竹都城隍廟的主神是誰？', 'Who is the main deity here?', '主神はだれ？'), options: [T('都城隍爺', 'The Metropolitan City God', '都城隍爺'), T('媽祖', 'Mazu', '媽祖'), T('關聖帝君', 'Guan Yu', '関聖帝君')], answer: 0 },
    },
    {
      at: 0.63,
      label: '東門市場 Market',
      model: makeMarket,
      scale: 0.9,
      color: 0x19b5a5,
      hint: T('東門市場就在迎曦門（東門城）步行可達的範圍。', 'Dongmen Market is within walking distance of Yingxi Gate.', '東門市場は迎曦門から歩いて行ける距離にあります。'),
      quiz: { q: T('東門市場在哪個縣市？', 'Which city is the market in?', '東門市場があるのは？'), options: [T('新竹市', 'Hsinchu City', '新竹市'), T('新竹縣', 'Hsinchu County', '新竹県'), T('桃園市', 'Taoyuan City', '桃園市')], answer: 0 },
    },
    {
      at: 0.86,
      label: '新竹火車站 Station',
      model: makeStation,
      scale: 0.8,
      color: 0x2ea4e0,
      hint: T('新竹火車站現今站體完工於 1913 年，是臺灣最古老的現役站房。', 'The present Hsinchu Station building dates from 1913 — Taiwan’s oldest station building still in service.', '現在の新竹駅舎は1913年完成。台湾で現役最古の駅舎です。'),
      quiz: { q: T('新竹車站現今站體約完工於哪一年？', 'When was the present station building completed?', '現在の駅舎が完成したのは？'), options: [T('1913 年', '1913', '1913年'), T('1953 年', '1953', '1953年'), T('1983 年', '1983', '1983年')], answer: 0 },
    },
  ]
  const lmBoxes: THREE.Object3D[] = []
  for (const lm of T4) {
    const p = road.at(total * lm.at)
    addGate(scene, gates, p.x, p.z, p.heading, 6, { label: T(lm.label, lm.label, lm.label), hint: lm.hint, quiz: lm.quiz }, lm.color, lm.label, true)
    // landmark on the right side (right normal = (-tz, tx))
    const side = (Math.round(lm.at * 10) % 2) ? 1 : -1
    const off = 30
    const model = lm.model()
    model.scale.setScalar(lm.scale)
    const cx = p.x + -p.tz * side * off
    const cz = p.z + p.tx * side * off
    model.position.set(cx, 0, cz)
    model.rotation.y = Math.atan2(p.tz * side, -p.tx * side)
    scene.add(model)
    lmBoxes.push(model)
    boxes.push({ x: cx, z: cz, hx: 9, hz: 6, rot: model.rotation.y, h: 10 })
  }
  // building rows
  const palette = ['#f2dcb6', '#e7c9c0', '#cfe3ea', '#f3e6a8', '#d9d3ee', '#d6ead2']
  for (let s = 10; s < total - 10; s += 26) {
    const p = road.at(s)
    for (const side of [-1, 1]) {
      const bx = p.x + -p.tz * side * (14 + rand() * 4)
      const bz = p.z + p.tx * side * (14 + rand() * 4)
      // skip where a landmark / another road section is close
      let clash = false
      for (const lm of lmBoxes) if (Math.hypot(lm.position.x - bx, lm.position.z - bz) < 26) clash = true
      const near = road.nearest(bx, bz)
      if (clash || Math.abs(near.d) < 12) continue
      const w = 9 + rand() * 6
      const d = 9 + rand() * 6
      const h = 10 + rand() * 22
      const b = makeBuilding(w, d, h, palette[Math.floor(rand() * palette.length)])
      const rot = p.heading
      b.position.set(bx, 0, bz)
      b.rotation.y = rot
      scene.add(b)
      boxes.push({ x: bx, z: bz, hx: w / 2, hz: d / 2, rot, h })
    }
  }
  // cones & lamps
  const conePts: [number, number][] = []
  for (let k = 1; k < 18; k++) {
    const p = road.at((total * k) / 19)
    const side = k % 2 ? 1 : -1
    conePts.push([p.x + -p.tz * side * 3.0, p.z + p.tx * side * 3.0])
  }
  const cones = makeCones(scene, conePts)
  for (let s = 8; s < total; s += 30) {
    const p = road.at(s)
    for (const side of [-1, 1]) {
      const l = makeLamp()
      l.position.set(p.x + -p.tz * side * 7.6, 0, p.z + p.tx * side * 7.6)
      l.rotation.y = Math.atan2(p.tz * side, -p.tx * side)
      scene.add(l)
    }
  }
  treeRow(scene, rand, (x, z) => Math.abs(road.nearest(x, z).d) > 40, [-160, 300, -120, 340], 140)
  const endP = road.at(total)
  const fin = finishArch(15)
  fin.position.set(endP.x, 0, endP.z - 2)
  fin.rotation.y = endP.heading
  scene.add(fin)
  return {
    start: { x: 0, z: 2, h: 0 },
    boxes,
    cones,
    bumps: [],
    gates,
    tokens: [],
    finish: { x: endP.x, z: endP.z - 2, r: 8, heading: endP.heading },
    timeLimit: 175,
    road,
    surfaceAt: (x, z, hint) => {
      const n = road.nearest(x, z, hint)
      return Math.abs(n.d) > 6.5 + 0.8 ? { grip: 3.4, drag: 0.9, off: true } : noopSurface()
    },
    hints: [
      { s: 20, tri: T('這是以新竹為靈感的虛構街景，依序開過四座地標！', 'A fictional street scene inspired by Hsinchu — drive past the four landmarks in order!', '新竹をモチーフにした架空の街並み。4つのランドマークを順に通過しよう！') },
    ],
    sky: [[0, '#58bdf0'], [0.55, '#bfe8fa'], [1, '#f6e9cf']],
    fog: 0.0032,
    camera: { dist: 9.5, height: 5.6, look: 6 },
    progressOf: (x, z, hint) => road.nearest(x, z, hint).s / total,
    totalLength: total,
  }
}

export function buildWorld(level: number, scene: THREE.Scene): World {
  switch (level) {
    case 1:
      return level1(scene)
    case 2:
      return level2(scene)
    case 3:
      return level3(scene)
    case 4:
      return level4(scene)
    default:
      return level5(scene)
  }
}

export { wrapAngle }
