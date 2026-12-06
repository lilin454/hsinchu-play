import * as THREE from 'three'
import { canvasTex } from './three-utils'

export interface RoadHit {
  /** signed lateral offset: positive = right of travel direction */
  d: number
  /** arc length along the road */
  s: number
  i: number
  px: number
  pz: number
  tx: number
  tz: number
}

let asphaltTex: THREE.Texture | null = null
function asphalt(dashes = true) {
  if (asphaltTex && dashes) return asphaltTex
  const t = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#3a4654'
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 2600; i++) {
      const v = 50 + Math.random() * 40
      g.fillStyle = `rgba(${v},${v + 6},${v + 14},0.35)`
      g.fillRect(Math.random() * w, Math.random() * h, 2, 2)
    }
    g.fillStyle = '#f4f1e6'
    g.fillRect(w * 0.03, 0, 7, h)
    g.fillRect(w * 0.97 - 7, 0, 7, h)
    if (dashes) {
      g.fillStyle = '#ffd25e'
      g.fillRect(w / 2 - 4, 0, 8, h * 0.5)
    }
  })
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  if (dashes) asphaltTex = t
  return t
}

let kerbTex: THREE.Texture | null = null
function kerb() {
  kerbTex ??= canvasTex(64, 64, (g, w, h) => {
    g.fillStyle = '#ffffff'
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#e2503a'
    g.fillRect(0, 0, w / 2, h)
  })
  kerbTex.wrapS = kerbTex.wrapT = THREE.RepeatWrapping
  return kerbTex
}

/** A smooth road defined by control points; supports nearest-point queries and mesh generation. */
export class RoadPath {
  samples: THREE.Vector2[] = []
  tangents: THREE.Vector2[] = []
  cum: number[] = []
  total = 0

  constructor(public ctrl: [number, number][], public width: number, public closed = false, spacing = 2) {
    const curve = new THREE.CatmullRomCurve3(
      ctrl.map(([x, z]) => new THREE.Vector3(x, 0, z)),
      closed,
      'centripetal',
    )
    const n = Math.max(8, Math.ceil(curve.getLength() / spacing))
    const pts = curve.getSpacedPoints(n)
    if (closed) pts.pop()
    this.samples = pts.map((p) => new THREE.Vector2(p.x, p.z))
    const N = this.samples.length
    for (let i = 0; i < N; i++) {
      const a = this.samples[Math.max(0, i - 1)] ?? this.samples[(i - 1 + N) % N]
      const b = this.samples[Math.min(N - 1, i + 1)]
      const aa = closed ? this.samples[(i - 1 + N) % N] : a
      const bb = closed ? this.samples[(i + 1) % N] : b
      this.tangents.push(new THREE.Vector2(bb.x - aa.x, bb.y - aa.y).normalize())
    }
    let c = 0
    this.cum.push(0)
    for (let i = 1; i < N; i++) {
      c += this.samples[i].distanceTo(this.samples[i - 1])
      this.cum.push(c)
    }
    if (closed) c += this.samples[N - 1].distanceTo(this.samples[0])
    this.total = c
  }

  at(s: number) {
    const N = this.samples.length
    s = this.closed ? ((s % this.total) + this.total) % this.total : Math.max(0, Math.min(this.total, s))
    // binary search
    let lo = 0
    let hi = N - 1
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1
      if (this.cum[mid] <= s) lo = mid
      else hi = mid - 1
    }
    const i = lo
    const j = this.closed ? (i + 1) % N : Math.min(N - 1, i + 1)
    const segLen = i === j ? 1 : Math.max(1e-6, this.closed && j === 0 ? this.total - this.cum[i] : this.cum[j] - this.cum[i])
    const f = i === j ? 0 : (s - this.cum[i]) / segLen
    const a = this.samples[i]
    const b = this.samples[j]
    const t = this.tangents[i].clone().lerp(this.tangents[j], f).normalize()
    return { x: a.x + (b.x - a.x) * f, z: a.y + (b.y - a.y) * f, tx: t.x, tz: t.y, heading: Math.atan2(t.x, t.y) }
  }

  nearest(x: number, z: number, hint?: number, window = 60): RoadHit {
    const N = this.samples.length
    let best = Infinity
    let bi = 0
    let bf = 0
    const check = (i: number) => {
      const j = this.closed ? (i + 1) % N : Math.min(N - 1, i + 1)
      if (i === j) return
      const a = this.samples[i]
      const b = this.samples[j]
      const abx = b.x - a.x
      const abz = b.y - a.y
      const l2 = abx * abx + abz * abz || 1
      const f = Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.y) * abz) / l2))
      const dx = x - (a.x + abx * f)
      const dz = z - (a.y + abz * f)
      const d2 = dx * dx + dz * dz
      if (d2 < best) {
        best = d2
        bi = i
        bf = f
      }
    }
    if (hint === undefined) for (let i = 0; i < N; i++) check(i)
    else for (let k = -window; k <= window; k++) check(this.closed ? (((hint + k) % N) + N) % N : Math.max(0, Math.min(N - 1, hint + k)))
    const j = this.closed ? (bi + 1) % N : Math.min(N - 1, bi + 1)
    const a = this.samples[bi]
    const b = this.samples[j]
    const px = a.x + (b.x - a.x) * bf
    const pz = a.y + (b.y - a.y) * bf
    const t = this.tangents[bi].clone().lerp(this.tangents[j], bf).normalize()
    const d = (x - px) * t.y + (z - pz) * -t.x
    const segLen = this.closed && j === 0 ? this.total - this.cum[bi] : this.cum[j] - this.cum[bi]
    return { d, s: this.cum[bi] + segLen * bf, i: bi, px, pz, tx: t.x, tz: t.y }
  }

  private strip(a: number, b: number, ya: number, yb: number, vScale: number, mat: THREE.Material, shadow = false) {
    const N = this.samples.length
    const count = this.closed ? N + 1 : N
    const pos: number[] = []
    const uv: number[] = []
    const idx: number[] = []
    for (let k = 0; k < count; k++) {
      const i = k % N
      const p = this.samples[i]
      const t = this.tangents[i]
      const rx = t.y
      const rz = -t.x
      pos.push(p.x + rx * a, ya, p.y + rz * a, p.x + rx * b, yb, p.y + rz * b)
      const v = (k === N ? this.total : this.cum[i]) / vScale
      uv.push(0, v, 1, v)
      if (k < count - 1) {
        const o = k * 2
        idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3)
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    g.setIndex(idx)
    g.computeVertexNormals()
    const m = new THREE.Mesh(g, mat)
    m.receiveShadow = true
    m.castShadow = shadow
    return m
  }

  buildMesh(opts: { kerbs?: boolean; dashes?: boolean } = {}) {
    const grp = new THREE.Group()
    const hw = this.width / 2
    const tex = asphalt(opts.dashes !== false)
    const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
    // asphalt: 8 m of road length per texture tile
    grp.add(this.strip(hw, -hw, 0.03, 0.03, 8, m))
    // flip winding so the top face is visible from above (DoubleSide handles it)
    if (opts.kerbs) {
      const km = new THREE.MeshStandardMaterial({ map: kerb(), roughness: 0.8, side: THREE.DoubleSide })
      const kt = kerb()
      kt.repeat.set(1, 1)
      for (const s of [-1, 1]) {
        grp.add(this.strip(s * hw, s * (hw + 0.7), 0.2, 0.2, 1.4, km, true))
        grp.add(this.strip(s * hw, s * hw, 0.03, 0.2, 1.4, km))
      }
    }
    return grp
  }
}
