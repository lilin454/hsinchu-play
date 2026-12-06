import * as THREE from 'three'
import { clamp, damp, lerp, noise1, canvasTex, mesh, lam, std, rng, cloudSprite, skyTexture, wrapAngle } from './three-utils'
import { makeKite, makeRing, makeTurbine, makeBoat, makeLighthouse, makeTree, type KiteModel } from './models'

/* -------------------------------------------------------------------------- */
/* Wind field                                                                  */
/* -------------------------------------------------------------------------- */

export interface Thermal {
  x: number
  z: number
  r: number
  /** peak lift, m/s */
  w: number
  /** height where the column dies out */
  top: number
}
export interface Lane {
  x0: number
  x1: number
  z0: number
  z1: number
  y0: number
  y1: number
  /** extra wind blowing along +z (negative = against) */
  dz: number
}
export interface WindOpts {
  /** [x, z] wind velocity at altitude, m/s (direction the air moves towards) */
  base: [number, number]
  gust?: number
  turb?: number
  thermals?: Thermal[]
  lanes?: Lane[]
  sea?: { xMax: number; sink: number }
  seed?: number
}

const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

export class Wind {
  constructor(public o: WindOpts) {}
  at(x: number, y: number, z: number, t: number, out = new THREE.Vector3()) {
    const o = this.o
    const seed = o.seed ?? 1
    const alt = 0.65 + 0.35 * clamp(y / 45, 0, 1)
    let wx = o.base[0] * alt
    let wz = o.base[1] * alt
    let wy = 0
    const bl = Math.hypot(o.base[0], o.base[1]) || 1
    const dx = o.base[0] / bl
    const dz = o.base[1] / bl
    if (o.gust) {
      const g = o.gust * (noise1(t * 0.4 + seed, seed) * 0.7 + noise1(t * 1.3 + seed * 3, seed + 2) * 0.3)
      wx += dx * g
      wz += dz * g
      const c = o.gust * 0.4 * noise1(t * 0.5 + 7, seed + 5)
      wx += -dz * c
      wz += dx * c
    }
    if (o.turb) {
      wy += o.turb * 0.5 * (Math.sin(t * 2.1 + x * 0.05) + Math.sin(t * 3.3 + z * 0.07 + 1.3))
      wx += o.turb * 0.6 * noise1(t * 1.7 + 3, seed + 9)
      wz += o.turb * 0.6 * noise1(t * 1.9 + 11, seed + 13)
    }
    if (o.thermals) {
      for (const th of o.thermals) {
        const d = Math.hypot(x - th.x, z - th.z)
        if (d > th.r * 2.2) continue
        const fade = 1 - smoothstep(th.top, th.top + 25, y)
        wy += th.w * Math.exp(-Math.pow(d / th.r, 2) * 1.6) * fade
        const ring = (d - th.r * 1.3) / (th.r * 0.35)
        wy -= th.w * 0.22 * Math.exp(-ring * ring) * fade
      }
    }
    if (o.lanes) {
      for (const l of o.lanes) {
        if (y < l.y0 - 6 || y > l.y1 + 6) continue
        const fx = smoothstep(l.x0 - 6, l.x0 + 6, x) * (1 - smoothstep(l.x1 - 6, l.x1 + 6, x))
        const fz = smoothstep(l.z0 - 10, l.z0 + 10, z) * (1 - smoothstep(l.z1 - 10, l.z1 + 10, z))
        const fy = smoothstep(l.y0 - 6, l.y0 + 2, y) * (1 - smoothstep(l.y1 - 2, l.y1 + 6, y))
        wz += l.dz * fx * fz * fy
      }
    }
    if (o.sea) wy -= o.sea.sink * smoothstep(o.sea.xMax, o.sea.xMax - 30, x)
    return out.set(wx, wy, wz)
  }
}

/* -------------------------------------------------------------------------- */
/* Flight dynamics (air-relative point mass with lift / drag)                  */
/* -------------------------------------------------------------------------- */

const K_Q = 0.062 // 0.5·ρ·S/m
const CD0 = 0.045
const K_IND = 0.06
const GRAV = 8.2
const A_MAX = 26

export class FlightSim {
  pos = new THREE.Vector3()
  vel = new THREE.Vector3()
  bank = 0
  alpha = 0.15
  stamina = 100
  boostLocked = false
  boosting = false
  airspeed = 12
  climb = 0
  lastCL = 0
  /** accumulated smoothness penalty (higher = rougher) */
  rough = 0
  private va = new THREE.Vector3()
  private e = new THREE.Vector3(0, 0, 1)
  private u = new THREE.Vector3(0, 1, 0)
  private tmp = new THREE.Vector3()
  private tmp2 = new THREE.Vector3()
  private w = new THREE.Vector3()
  readonly quat = new THREE.Quaternion()
  private lastBank = 0
  private lastAlpha = 0.15

  constructor(public wind: Wind) {}

  reset(x: number, y: number, z: number, heading: number, airspeed = 13) {
    this.pos.set(x, y, z)
    const w = this.wind.at(x, y, z, 0, this.w)
    this.vel.set(Math.sin(heading) * airspeed + w.x, 0, Math.cos(heading) * airspeed + w.z)
    this.bank = 0
    this.alpha = 0.15
    this.e.set(Math.sin(heading), 0, Math.cos(heading))
    this.u.set(0, 1, 0)
    this.lastBank = 0
    this.lastAlpha = 0.15
  }

  get heading() {
    return Math.atan2(this.e.x, this.e.z)
  }
  get groundSpeed() {
    return Math.hypot(this.vel.x, this.vel.z)
  }
  get forward() {
    return this.e
  }

  /** pitch: +1 = pull up, steer: +1 = left, boost: pull the line */
  step(dt: number, t: number, pitch: number, steer: number, boost: boolean) {
    const N = 2
    const h = dt / N
    for (let n = 0; n < N; n++) this.sub(h, t, pitch, steer, boost)
    // roughness: how violently the pilot is moving the controls
    this.rough += Math.abs(this.bank - this.lastBank) * 2.2 + Math.abs(this.alpha - this.lastAlpha) * 3
    this.lastBank = this.bank
    this.lastAlpha = this.alpha
    // attitude for rendering
    const x = this.tmp.crossVectors(this.u, this.e).normalize()
    const m = new THREE.Matrix4().makeBasis(x, this.u, this.e)
    const q = new THREE.Quaternion().setFromRotationMatrix(m)
    this.quat.slerp(q, 1 - Math.exp(-10 * dt))
  }

  private sub(dt: number, t: number, pitch: number, steer: number, boost: boolean) {
    this.wind.at(this.pos.x, this.pos.y, this.pos.z, t, this.w)
    this.va.copy(this.vel).sub(this.w)
    const V = Math.max(3, this.va.length())
    this.airspeed = V
    this.e.copy(this.va).divideScalar(Math.max(1e-3, this.va.length()))
    if (this.va.length() < 1e-3) this.e.set(0, 0, 1)
    // controls
    this.bank = damp(this.bank, -steer * 0.95, 3.2, dt)
    const alphaT = 0.15 + pitch * 0.14
    this.alpha = damp(this.alpha, alphaT, 4.5, dt)
    const a = this.alpha
    const CL = a < 0.27 ? 5.5 * a : Math.max(0.3, 1.485 - 9 * (a - 0.27))
    this.lastCL = CL
    // wing normal (up perpendicular to flow, then banked)
    const up = this.tmp.set(0, 1, 0)
    const u0 = this.tmp2.copy(up).addScaledVector(this.e, -up.dot(this.e))
    if (u0.lengthSq() < 0.0025) u0.copy(this.u)
    u0.normalize()
    const r = new THREE.Vector3().crossVectors(this.e, u0).normalize()
    this.u.copy(u0).multiplyScalar(Math.cos(this.bank)).addScaledVector(r, Math.sin(this.bank)).normalize()
    const q = K_Q * V * V
    const acc = new THREE.Vector3().copy(this.u).multiplyScalar(q * CL)
    if (acc.length() > A_MAX) acc.setLength(A_MAX)
    acc.addScaledVector(this.e, -q * (CD0 + K_IND * CL * CL))
    acc.y -= GRAV
    // pull the line = strong forward thrust, limited by stamina
    this.boosting = false
    if (boost && !this.boostLocked && this.stamina > 0) {
      this.boosting = true
      acc.addScaledVector(this.e, 11)
      this.stamina = Math.max(0, this.stamina - 38 * dt)
      if (this.stamina <= 0) this.boostLocked = true
    } else {
      this.stamina = Math.min(100, this.stamina + 9 * dt)
      if (this.boostLocked && this.stamina > 28) this.boostLocked = false
    }
    this.vel.addScaledVector(acc, dt)
    this.pos.addScaledVector(this.vel, dt)
    this.climb = this.vel.y
  }

  /** place the kite back in the air after touching the ground */
  relaunch(heading: number, height = 12, airspeed = 13) {
    this.reset(this.pos.x, height, this.pos.z, heading, airspeed)
    this.stamina = Math.max(this.stamina, 60)
    this.boostLocked = false
  }
}

/* -------------------------------------------------------------------------- */
/* Rings                                                                       */
/* -------------------------------------------------------------------------- */

export interface RingDef {
  x: number
  y: number
  z: number
  r: number
  /** unit direction through the ring (horizontal) */
  nx: number
  nz: number
}

export class RingSet {
  group = new THREE.Group()
  items: { def: RingDef; g: THREE.Group; mat: THREE.MeshStandardMaterial; state: 'pending' | 'passed' | 'missed' }[] = []
  constructor(scene: THREE.Scene, defs: RingDef[]) {
    scene.add(this.group)
    for (const d of defs) {
      const { group, mat } = makeRing(d.r, 0xffcb4f, Math.max(0.35, d.r * 0.07))
      group.position.set(d.x, d.y, d.z)
      group.rotation.y = Math.atan2(d.nx, d.nz)
      this.group.add(group)
      this.items.push({ def: d, g: group, mat, state: 'pending' })
    }
  }
  /** returns 'pass' | 'miss' | null for ring idx */
  test(idx: number, prev: THREE.Vector3, cur: THREE.Vector3): 'pass' | 'miss' | null {
    const it = this.items[idx]
    if (!it) return null
    const d = it.def
    const d0 = (prev.x - d.x) * d.nx + (prev.z - d.z) * d.nz
    const d1 = (cur.x - d.x) * d.nx + (cur.z - d.z) * d.nz
    if (d0 < 0 && d1 >= 0) {
      const f = d0 / (d0 - d1)
      const hx = prev.x + (cur.x - prev.x) * f - d.x
      const hy = prev.y + (cur.y - prev.y) * f - d.y
      const hz = prev.z + (cur.z - prev.z) * f - d.z
      const dist = Math.hypot(hx, hy, hz)
      if (dist < d.r + 0.4) return 'pass'
      if (dist < d.r * 2.2) return 'miss'
    }
    return null
  }
  mark(idx: number, state: 'passed' | 'missed') {
    const it = this.items[idx]
    if (!it) return
    it.state = state
    it.mat.color.set(state === 'passed' ? 0x4cd98a : 0xb0b8c0)
    it.mat.emissive.set(state === 'passed' ? 0x2fb36a : 0x555555)
    it.mat.opacity = state === 'passed' ? 0.35 : 0.3
  }
  animate(active: number, t: number) {
    this.items.forEach((it, i) => {
      if (it.state !== 'pending') return
      if (i === active) {
        it.mat.emissiveIntensity = 0.7 + 0.5 * Math.sin(t * 6)
        it.g.scale.setScalar(1 + 0.04 * Math.sin(t * 6))
        it.mat.opacity = 1
      } else {
        it.mat.emissiveIntensity = 0.25
        it.mat.opacity = i === active + 1 ? 0.65 : 0.35
      }
    })
  }
}

/* -------------------------------------------------------------------------- */
/* Thermals / lanes visual                                                     */
/* -------------------------------------------------------------------------- */

export class AirViz {
  group = new THREE.Group()
  private rings: { m: THREE.Mesh; th: Thermal; ph: number }[] = []
  constructor(scene: THREE.Scene, wind: Wind) {
    scene.add(this.group)
    for (const th of wind.o.thermals ?? []) {
      const col = new THREE.Mesh(
        new THREE.CylinderGeometry(th.r * 0.9, th.r * 1.1, th.top, 24, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xfff1c2, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false, fog: false }),
      )
      col.position.set(th.x, th.top / 2, th.z)
      this.group.add(col)
      for (let i = 0; i < 4; i++) {
        const m = new THREE.Mesh(
          new THREE.TorusGeometry(th.r * 0.95, 0.35, 6, 32),
          new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.5, depthWrite: false, fog: false }),
        )
        m.rotation.x = Math.PI / 2
        m.position.set(th.x, 0, th.z)
        this.group.add(m)
        this.rings.push({ m, th, ph: i / 4 })
      }
      // base disk on the ground
      const disk = new THREE.Mesh(new THREE.CircleGeometry(th.r, 28), new THREE.MeshBasicMaterial({ color: 0xffd36a, transparent: true, opacity: 0.35, depthWrite: false }))
      disk.rotation.x = -Math.PI / 2
      disk.position.set(th.x, 0.08, th.z)
      this.group.add(disk)
    }
    for (const l of wind.o.lanes ?? []) {
      const w = l.x1 - l.x0
      const len = l.z1 - l.z0
      const hgt = l.y1 - l.y0
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(w, hgt, len),
        new THREE.MeshBasicMaterial({ color: l.dz > 0 ? 0x7fe6c8 : 0xff9a7a, transparent: true, opacity: 0.1, depthWrite: false, fog: false }),
      )
      box.position.set((l.x0 + l.x1) / 2, (l.y0 + l.y1) / 2, (l.z0 + l.z1) / 2)
      this.group.add(box)
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(box.geometry), new THREE.LineBasicMaterial({ color: l.dz > 0 ? 0x2fd2a4 : 0xff7a5a, transparent: true, opacity: 0.55, fog: false }))
      edges.position.copy(box.position)
      this.group.add(edges)
    }
  }
  update(t: number) {
    for (const r of this.rings) {
      const f = (t * 0.22 + r.ph) % 1
      r.m.position.y = f * r.th.top
      ;(r.m.material as THREE.MeshBasicMaterial).opacity = 0.55 * Math.sin(f * Math.PI)
    }
  }
}

/* -------------------------------------------------------------------------- */
/* Coastal scenery                                                             */
/* -------------------------------------------------------------------------- */

export interface SceneryOpts {
  length: number
  coast: boolean
  seed: number
  turbines?: [number, number][]
  quality: 'high' | 'low'
}

export function buildScenery(scene: THREE.Scene, o: SceneryOpts) {
  const rand = rng(o.seed)
  scene.background = skyTexture([
    [0, '#6fc0ee'],
    [0.5, '#b9e2f7'],
    [1, '#fff1d4'],
  ])
  scene.fog = new THREE.FogExp2(0xcfe9f8, 0.0016)
  const grass = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#86c07e'
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 700; i++) {
      g.fillStyle = `rgba(${60 + Math.random() * 50},${140 + Math.random() * 50},${70 + Math.random() * 40},0.35)`
      g.fillRect(Math.random() * w, Math.random() * h, 3 + Math.random() * 6, 3 + Math.random() * 6)
    }
    g.strokeStyle = 'rgba(255,255,255,0.28)'
    g.lineWidth = 3
    g.strokeRect(2, 2, w - 4, h - 4)
  })
  grass.wrapS = grass.wrapT = THREE.RepeatWrapping
  const len = o.length + 1200
  const landW = o.coast ? 1200 : 2400
  grass.repeat.set(landW / 40, len / 40)
  const landX0 = o.coast ? 0 : -landW / 2
  const land = new THREE.Mesh(new THREE.PlaneGeometry(landW, len), new THREE.MeshLambertMaterial({ map: grass }))
  land.rotation.x = -Math.PI / 2
  land.position.set(landX0 + landW / 2, 0, o.length / 2)
  land.receiveShadow = true
  scene.add(land)
  if (o.coast) {
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(2400, len), new THREE.MeshStandardMaterial({ color: 0x2e9bd6, roughness: 0.28, metalness: 0.15 }))
    sea.rotation.x = -Math.PI / 2
    sea.position.set(-1200, -0.05, o.length / 2)
    scene.add(sea)
    const sand = new THREE.Mesh(new THREE.PlaneGeometry(50, len), new THREE.MeshLambertMaterial({ color: 0xead9a6 }))
    sand.rotation.x = -Math.PI / 2
    sand.position.set(-10, 0.04, o.length / 2)
    scene.add(sand)
    const foam = new THREE.Mesh(new THREE.PlaneGeometry(6, len), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 }))
    foam.rotation.x = -Math.PI / 2
    foam.position.set(-38, 0.02, o.length / 2)
    scene.add(foam)
  }
  // landmarks / props
  const turbines: { rotor: THREE.Group }[] = []
  const tpos: [number, number][] = o.turbines ?? []
  for (const [x, z] of tpos) {
    const t = makeTurbine(42)
    t.group.position.set(x, 0, z)
    t.group.rotation.y = Math.PI * 0.5
    scene.add(t.group)
    turbines.push(t)
  }
  const count = o.quality === 'high' ? 90 : 40
  for (let i = 0; i < count; i++) {
    const tr = makeTree(4 + rand() * 4)
    const x = o.coast ? 20 + rand() * 260 : (rand() - 0.5) * 500
    const z = rand() * o.length
    if (Math.abs(x) < 8 && !o.coast) continue
    tr.position.set(x, 0, z)
    scene.add(tr)
  }
  if (o.coast) {
    for (let i = 0; i < 8; i++) {
      const b = makeBoat(i % 2 ? 0xffffff : 0xff7a2f)
      b.position.set(-90 - rand() * 200, 0, rand() * o.length)
      b.rotation.y = rand() * 6
      scene.add(b)
    }
    for (let z = 300; z < o.length; z += 900) {
      const lh = makeLighthouse()
      lh.position.set(-24, 0, z)
      scene.add(lh)
    }
  }
  for (let i = 0; i < 26; i++) {
    const c = cloudSprite(160 + rand() * 160, 0.85)
    c.position.set((rand() - 0.5) * 1200, 140 + rand() * 80, rand() * (o.length + 400) - 100)
    scene.add(c)
  }
  return { turbines }
}

/* -------------------------------------------------------------------------- */
/* Kite actor (model + sim)                                                    */
/* -------------------------------------------------------------------------- */

export class KiteActor {
  model: KiteModel
  constructor(public sim: FlightSim, scene: THREE.Scene, colors: [number, number, number], public label?: THREE.Object3D) {
    this.model = makeKite(...colors)
    this.model.root.scale.setScalar(1.25)
    scene.add(this.model.root)
    if (label) scene.add(label)
  }
  sync(t: number) {
    const s = this.sim
    this.model.root.position.copy(s.pos)
    this.model.root.quaternion.copy(s.quat)
    this.model.update(t, s.airspeed)
    if (this.label) this.label.position.set(s.pos.x, s.pos.y + 3.2, s.pos.z)
  }
}

/* -------------------------------------------------------------------------- */
/* Autopilot for rival kites (uses exactly the same physics)                   */
/* -------------------------------------------------------------------------- */

export function autopilot(sim: FlightSim, tx: number, ty: number, tz: number, skill: number, avoid?: { x: number; y: number; z: number; r: number }[]) {
  const ex = sim.forward.x
  const ez = sim.forward.z
  const psi = Math.atan2(ex, ez)
  const dx = tx - sim.pos.x
  const dz = tz - sim.pos.z
  let want = Math.atan2(dx, dz)
  if (avoid) {
    for (const a of avoid) {
      const ax = a.x - sim.pos.x
      const az = a.z - sim.pos.z
      const d = Math.hypot(ax, az)
      if (d < a.r + 30 && Math.abs(a.y - sim.pos.y) < a.r + 10 && ax * ex + az * ez > 0) {
        const side = ax * -ez + az * ex // >0: obstacle on the right? (right = (-ez, ex)... )
        want += (side > 0 ? 1 : -1) * 0.9
      }
    }
  }
  const err = wrapAngle(want - psi)
  const steer = clamp(err * 1.7, -1, 1) * (0.55 + 0.45 * skill)
  // altitude + energy management
  const dist = Math.max(20, Math.hypot(dx, dz))
  const wantClimb = clamp((ty - sim.pos.y) / dist, -0.25, 0.3) * 22
  let pitch = clamp((wantClimb - sim.climb) * 0.22, -1, 1)
  if (sim.airspeed < 10.5) pitch = Math.min(pitch, -0.35)
  if (sim.airspeed > 26) pitch = Math.max(pitch, 0.2)
  if (sim.pos.y < 8) pitch = Math.max(pitch, 0.3)
  const boost = skill > 0.7 && sim.stamina > 55 && Math.abs(err) < 0.35 && sim.pos.y > 10
  return { pitch: pitch * (0.7 + 0.3 * skill), steer, boost }
}

/* -------------------------------------------------------------------------- */
/* Chase camera                                                                */
/* -------------------------------------------------------------------------- */

export class FlightCam {
  private h = 0
  private pos = new THREE.Vector3()
  private look = new THREE.Vector3()
  private init = false
  shake = 0
  constructor(private cam: THREE.PerspectiveCamera) {}
  update(sim: FlightSim, dt: number) {
    const sp = sim.groundSpeed
    const air = sim.forward
    const targetH = Math.atan2(air.x, air.z)
    if (!this.init) {
      this.h = targetH
      this.init = true
    }
    this.h += wrapAngle(targetH - this.h) * (1 - Math.exp(-2.8 * dt))
    const dist = 15 + Math.min(6, sim.airspeed * 0.12)
    const px = sim.pos.x - Math.sin(this.h) * dist
    const pz = sim.pos.z - Math.cos(this.h) * dist
    const py = Math.max(sim.pos.y + 4.2 - sim.forward.y * 4, 2.2)
    if (this.pos.lengthSq() === 0) this.pos.set(px, py, pz)
    this.pos.x = damp(this.pos.x, px, 7, dt)
    this.pos.y = damp(this.pos.y, py, 5, dt)
    this.pos.z = damp(this.pos.z, pz, 7, dt)
    this.cam.position.copy(this.pos)
    if (this.shake > 0.001) {
      this.cam.position.x += (Math.random() - 0.5) * this.shake
      this.cam.position.y += (Math.random() - 0.5) * this.shake
      this.shake *= Math.exp(-5 * dt)
    }
    this.look.set(sim.pos.x + Math.sin(this.h) * 8, sim.pos.y + 0.6 + sim.forward.y * 4, sim.pos.z + Math.cos(this.h) * 8)
    this.cam.lookAt(this.look)
    this.cam.fov = damp(this.cam.fov, 60 + clamp(sp, 0, 30) * 0.55, 3, dt)
    this.cam.updateProjectionMatrix()
  }
}

export { lerp, std, lam, mesh }
