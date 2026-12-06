import * as THREE from 'three'
import { canvasTex, lam, mesh, roundedBox, std, rng, windowTexture } from './three-utils'

/* -------------------------------------------------------------------------- */
/* Textures                                                                    */
/* -------------------------------------------------------------------------- */

let meatballTex: { map: THREE.Texture; bump: THREE.Texture } | null = null
export function meatballTextures() {
  if (meatballTex) return meatballTex
  const r = rng(7)
  const map = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#e1b383'
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 1400; i++) {
      const x = r() * w
      const y = r() * h
      const rad = 1 + r() * 3.5
      g.fillStyle = r() > 0.5 ? 'rgba(150,98,56,0.32)' : 'rgba(255,238,205,0.32)'
      g.beginPath()
      g.arc(x, y, rad, 0, Math.PI * 2)
      g.fill()
    }
    // a few warm broth highlights
    for (let i = 0; i < 18; i++) {
      g.fillStyle = 'rgba(200,120,60,0.22)'
      g.beginPath()
      g.ellipse(r() * w, r() * h, 10 + r() * 22, 5 + r() * 9, r() * 3, 0, Math.PI * 2)
      g.fill()
    }
  })
  const bump = canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = '#808080'
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 900; i++) {
      const v = 90 + Math.floor(r() * 110)
      g.fillStyle = `rgb(${v},${v},${v})`
      g.beginPath()
      g.arc(r() * w, r() * h, 1 + r() * 2.5, 0, Math.PI * 2)
      g.fill()
    }
  })
  bump.colorSpace = THREE.NoColorSpace
  meatballTex = { map, bump }
  return meatballTex
}

export function meatballMaterial(tint = 0xffffff) {
  const t = meatballTextures()
  return new THREE.MeshStandardMaterial({ map: t.map, bumpMap: t.bump, bumpScale: 1.4, roughness: 0.55, metalness: 0, color: tint })
}

/* -------------------------------------------------------------------------- */
/* Characters                                                                  */
/* -------------------------------------------------------------------------- */

/** The "meatball knight": blue suit, orange helmet, goggles and a yellow scarf. */
export function makeDriver(opts: { scarf?: boolean } = {}) {
  const g = new THREE.Group()
  const suit = std(0x2ea4e0, { roughness: 0.6 })
  const skin = std(0xfad2b4, { roughness: 0.7 })
  const orange = std(0xff7a2f, { roughness: 0.45 })
  const body = mesh(new THREE.CapsuleGeometry(0.34, 0.45, 6, 12), suit, 0, 0.4, 0)
  g.add(body)
  const head = mesh(new THREE.SphereGeometry(0.3, 20, 16), skin, 0, 1.0, 0)
  g.add(head)
  // helmet
  const helm = mesh(new THREE.SphereGeometry(0.34, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), orange, 0, 1.04, 0)
  g.add(helm)
  const brim = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 16), orange, 0, 1.02, 0.28)
  brim.scale.set(1.2, 1, 1.0)
  g.add(brim)
  // goggles
  const gog = mesh(new THREE.BoxGeometry(0.5, 0.14, 0.12), std(0x1c2b3a, { roughness: 0.2, metalness: 0.4 }), 0, 1.0, 0.27)
  g.add(gog)
  const lens = mesh(new THREE.BoxGeometry(0.42, 0.08, 0.02), std(0x9fe3ff, { emissive: 0x2a7fa0, emissiveIntensity: 0.6 }), 0, 1.0, 0.335)
  g.add(lens)
  // arms (hold the handlebar)
  for (const s of [-1, 1]) {
    const arm = mesh(new THREE.CapsuleGeometry(0.1, 0.4, 4, 8), suit, s * 0.4, 0.5, 0.28)
    arm.rotation.x = -1.1
    g.add(arm)
  }
  const bar = mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.1, 8), std(0xc8d4de, { metalness: 0.8, roughness: 0.3 }), 0, 0.28, 0.55)
  bar.rotation.z = Math.PI / 2
  g.add(bar)
  const scarfSegs: THREE.Mesh[] = []
  if (opts.scarf !== false) {
    const sm = lam(0xffcb4f)
    for (let i = 0; i < 4; i++) {
      const seg = mesh(new THREE.BoxGeometry(0.18 - i * 0.025, 0.05, 0.3), sm, 0, 0.82, -0.3 - i * 0.28)
      scarfSegs.push(seg)
      g.add(seg)
    }
    const knot = mesh(new THREE.TorusGeometry(0.26, 0.07, 8, 16), sm, 0, 0.8, 0)
    knot.rotation.x = Math.PI / 2
    g.add(knot)
  }
  return { group: g, scarfSegs, head, body }
}

export function makePerson(shirt: number) {
  const g = new THREE.Group()
  const body = mesh(new THREE.CapsuleGeometry(0.28, 0.5, 4, 10), std(shirt), 0, 0.75, 0)
  const head = mesh(new THREE.SphereGeometry(0.25, 14, 12), std(0xf2c7a5), 0, 1.5, 0)
  const hat = mesh(new THREE.SphereGeometry(0.27, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), std(0x2b3b4f), 0, 1.55, 0)
  g.add(body, head, hat)
  return g
}

/* -------------------------------------------------------------------------- */
/* Meatball vehicle                                                            */
/* -------------------------------------------------------------------------- */

export interface MeatballCar {
  root: THREE.Group
  /** inner node that is squashed / stretched when bouncing */
  squash: THREE.Group
  ball: THREE.Mesh
  driverGroup: THREE.Group
  scarfSegs: THREE.Mesh[]
  radius: number
  update(dt: number, roll: number, steer: number, speed: number, time: number): void
  setHeadlights(on: boolean): void
}

export function makeMeatballCar(R = 1.1): MeatballCar {
  const root = new THREE.Group()
  const squash = new THREE.Group()
  root.add(squash)
  const ball = mesh(new THREE.SphereGeometry(R, 40, 28), meatballMaterial(), 0, R, 0)
  squash.add(ball)

  const chrome = std(0xdbe5ec, { metalness: 0.85, roughness: 0.25 })
  const ring = mesh(new THREE.TorusGeometry(R * 1.07, 0.07, 10, 56), chrome, 0, R, 0)
  ring.rotation.y = Math.PI / 2
  squash.add(ring)
  const ring2 = mesh(new THREE.TorusGeometry(R * 1.07, 0.05, 10, 56), chrome, 0, R, 0)
  ring2.rotation.x = Math.PI / 2
  ring2.scale.set(1, 1, 1)
  squash.add(ring2)
  for (const s of [-1, 1]) {
    const hub = mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 14), chrome, s * R * 1.0, R, 0)
    hub.rotation.z = Math.PI / 2
    squash.add(hub)
  }
  // seat + driver
  const seat = mesh(new THREE.CylinderGeometry(0.5, 0.58, 0.18, 20), std(0x2b3b4f), 0, R * 2 + 0.05, -0.05)
  squash.add(seat)
  const driverGroup = new THREE.Group()
  driverGroup.position.set(0, R * 2 + 0.12, -0.05)
  const d = makeDriver()
  driverGroup.add(d.group)
  squash.add(driverGroup)
  // lights
  const hlMat = std(0xfff2b0, { emissive: 0xffe58a, emissiveIntensity: 1.2 })
  const tlMat = std(0xff3b3b, { emissive: 0xff2020, emissiveIntensity: 0.8 })
  const lights: THREE.Mesh[] = []
  for (const s of [-1, 1]) {
    const hl = mesh(new THREE.SphereGeometry(0.15, 12, 10), hlMat, s * 0.45, R * 0.95, R * 1.02, false)
    const tl = mesh(new THREE.SphereGeometry(0.1, 10, 8), tlMat, s * 0.4, R * 0.9, -R * 1.04, false)
    squash.add(hl, tl)
    lights.push(hl)
  }
  // fenders / skids so the car reads as a vehicle
  for (const s of [-1, 1]) {
    const skid = mesh(new THREE.BoxGeometry(0.12, 0.1, 1.7), chrome, s * (R + 0.02), 0.12, 0)
    squash.add(skid)
  }
  return {
    root,
    squash,
    ball,
    driverGroup,
    scarfSegs: d.scarfSegs,
    radius: R,
    update(dt, roll, steer, speed, time) {
      ball.rotation.x += roll / R
      driverGroup.rotation.z = THREE.MathUtils.lerp(driverGroup.rotation.z, -steer * 0.25, 1 - Math.exp(-8 * dt))
      const sp = Math.min(1, Math.abs(speed) / 25)
      d.scarfSegs.forEach((s, i) => {
        s.position.y = 0.82 + Math.sin(time * 14 - i * 1.2) * 0.04 * (0.4 + sp)
        s.rotation.x = -sp * 0.5 * (i / 3) + Math.sin(time * 12 - i) * 0.1 * sp
      })
    },
    setHeadlights(on) {
      hlMat.emissiveIntensity = on ? 1.6 : 0.2
      lights.forEach((l) => (l.visible = true))
    },
  }
}

/* -------------------------------------------------------------------------- */
/* Rice-noodle bus                                                             */
/* -------------------------------------------------------------------------- */

let busSideTex: THREE.Texture | null = null
function busSide(head: boolean) {
  const key = head ? 'h' : 't'
  const cache = (busSide as unknown as { c?: Record<string, THREE.Texture> }).c ?? ((busSide as unknown as { c: Record<string, THREE.Texture> }).c = {})
  if (cache[key]) return cache[key]
  const t = canvasTex(512, 160, (g, w, h) => {
    g.fillStyle = '#fff4d8'
    g.fillRect(0, 0, w, h)
    // window band
    g.fillStyle = '#25465f'
    g.beginPath()
    g.roundRect(14, 18, w - 28, 62, 14)
    g.fill()
    g.fillStyle = '#7fc8ee'
    const n = head ? 4 : 5
    const ww = (w - 48) / n
    for (let i = 0; i < n; i++) {
      g.beginPath()
      g.roundRect(24 + i * ww, 24, ww - 10, 50, 8)
      g.fill()
      g.fillStyle = 'rgba(255,255,255,0.35)'
      g.beginPath()
      g.moveTo(24 + i * ww + 8, 74)
      g.lineTo(24 + i * ww + 26, 24)
      g.lineTo(24 + i * ww + 38, 24)
      g.lineTo(24 + i * ww + 20, 74)
      g.fill()
      g.fillStyle = '#7fc8ee'
    }
    // noodle waves
    for (let k = 0; k < 4; k++) {
      g.strokeStyle = k % 2 ? '#ffb82e' : '#ffd25e'
      g.lineWidth = 7
      g.beginPath()
      for (let x = 0; x <= w; x += 6) {
        const y = 104 + k * 11 + Math.sin(x / 26 + k) * 5
        if (x === 0) g.moveTo(x, y)
        else g.lineTo(x, y)
      }
      g.stroke()
    }
    g.fillStyle = '#ff7a2f'
    g.fillRect(0, h - 14, w, 14)
    if (head) {
      g.fillStyle = '#1f3347'
      g.font = '900 30px "Noto Sans TC",sans-serif'
      g.textAlign = 'center'
      g.fillText('米粉公車', w - 90, 150)
    }
  })
  cache[key] = t
  busSideTex = t
  return t
}

export interface BusCarModel {
  group: THREE.Group
  wheels: THREE.Mesh[]
  length: number
  width: number
}

export function makeBusCar(kind: 'head' | 'car', length: number): BusCarModel {
  const g = new THREE.Group()
  const w = 2.6
  const h = 2.7
  const body = roundedBox(w, h, length, 0.55, std(0xfff4d8, { roughness: 0.5 }))
  body.position.y = h / 2 + 0.55
  g.add(body)
  // lower orange stripe cap
  const skirt = mesh(new THREE.BoxGeometry(w + 0.06, 0.4, length - 0.3), std(0x2b3b4f), 0, 0.62, 0)
  g.add(skirt)
  const sideTex = busSide(kind === 'head')
  const sideMat = new THREE.MeshStandardMaterial({ map: sideTex, roughness: 0.5 })
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(length - 0.5, (length - 0.5) * 0.31 > 2.6 ? 2.6 : (length - 0.5) * 0.31), sideMat)
    p.scale.set(1, 1, 1)
    p.position.set(s * (w / 2 + 0.07), 0.55 + h / 2 - 0.1, 0)
    p.rotation.y = s * Math.PI / 2
    if (s === 1) p.rotation.y = Math.PI / 2
    else p.rotation.y = -Math.PI / 2
    // mirror texture so the text reads correctly on both sides
    g.add(p)
  }
  // roof
  const roof = mesh(new THREE.BoxGeometry(w - 0.5, 0.12, length - 1.2), std(0xffcb4f), 0, h + 0.62, 0)
  g.add(roof)
  // wheels
  const wheels: THREE.Mesh[] = []
  const wm = std(0x1d2733, { roughness: 0.9 })
  const hubM = std(0xd8dde2, { metalness: 0.6, roughness: 0.4 })
  const zs = kind === 'head' ? [length * 0.3, -length * 0.3] : [0, -length * 0.3]
  if (kind === 'car') zs[0] = length * 0.25
  for (const z of zs) {
    for (const s of [-1, 1]) {
      const wh = mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.4, 20), wm, s * (w / 2 - 0.05), 0.55, z)
      wh.rotation.z = Math.PI / 2
      const hub = mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.42, 12), hubM, 0, 0, 0)
      wh.add(hub)
      g.add(wh)
      wheels.push(wh)
    }
  }
  // front / back details
  const glass = std(0x203c52, { roughness: 0.1, metalness: 0.5 })
  if (kind === 'head') {
    const ws = mesh(new THREE.BoxGeometry(w - 0.5, 1.3, 0.1), glass, 0, 2.5, length / 2 + 0.02)
    g.add(ws)
    const hl = std(0xfff2b0, { emissive: 0xffe58a, emissiveIntensity: 1 })
    for (const s of [-1, 1]) g.add(mesh(new THREE.SphereGeometry(0.2, 12, 10), hl, s * 0.9, 1.1, length / 2 + 0.05, false))
    // bowl-shaped roof sign with chopsticks
    const bowl = mesh(new THREE.SphereGeometry(0.85, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), std(0xff7a2f), 0, h + 0.9, length * 0.25)
    bowl.scale.set(1.3, 0.9, 1)
    g.add(bowl)
    const noodles = mesh(new THREE.TorusGeometry(0.62, 0.08, 8, 24), std(0xffd25e), 0, h + 0.98, length * 0.25)
    noodles.rotation.x = Math.PI / 2
    noodles.scale.set(1.2, 1, 1)
    g.add(noodles)
    for (const s of [-1, 1]) {
      const cs = mesh(new THREE.CylinderGeometry(0.03, 0.04, 2.0, 6), std(0x7a4a28), s * 0.28, h + 1.5, length * 0.25 + 0.1)
      cs.rotation.set(0.7, 0, s * 0.18)
      g.add(cs)
    }
  } else {
    const tl = std(0xff3b3b, { emissive: 0xff2020, emissiveIntensity: 0.7 })
    for (const s of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.4, 0.22, 0.08), tl, s * 0.95, 1.3, -length / 2 - 0.04, false))
    // accordion connector at the front
    const acc = mesh(new THREE.BoxGeometry(w - 0.35, h - 0.5, 0.9), std(0x26323d, { roughness: 0.95 }), 0, h / 2 + 0.55, length / 2 + 0.2)
    g.add(acc)
  }
  if (kind === 'head') {
    const tl = std(0xff3b3b, { emissive: 0xff2020, emissiveIntensity: 0.7 })
    for (const s of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.4, 0.22, 0.08), tl, s * 0.95, 1.3, -length / 2 - 0.04, false))
  }
  return { group: g, wheels, length, width: w }
}

/* -------------------------------------------------------------------------- */
/* City props                                                                  */
/* -------------------------------------------------------------------------- */

export function makeBuilding(w: number, d: number, h: number, wallHex: string, winHex = '#8fcdf0', roofHex = '#7a8a99') {
  const base = windowTexture(wallHex, winHex)
  const geo = new THREE.BoxGeometry(w, h, d)
  const uv = geo.attributes.uv as THREE.BufferAttribute
  const faceW = [d, d, 1, 1, w, w]
  for (let f = 0; f < 6; f++) {
    for (let i = 0; i < 4; i++) {
      const idx = f * 4 + i
      if (f === 2 || f === 3) uv.setXY(idx, 0.5, 0.5)
      else uv.setXY(idx, uv.getX(idx) * (faceW[f] / 8), uv.getY(idx) * (h / 12))
    }
  }
  const t = base.clone()
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.needsUpdate = true
  const sideMat = lam(0xffffff, { map: t })
  const roofMat = lam(roofHex)
  const m = new THREE.Mesh(geo, [sideMat, sideMat, roofMat, roofMat, sideMat, sideMat])
  m.castShadow = true
  m.receiveShadow = true
  m.position.y = h / 2
  const grp = new THREE.Group()
  grp.add(m)
  // rooftop box
  if (h > 10) {
    const ac = mesh(new THREE.BoxGeometry(w * 0.3, 1.2, d * 0.3), lam('#9aa7b2'), w * 0.15, h + 0.6, -d * 0.1)
    grp.add(ac)
  }
  return grp
}

export function makeTree(h = 4, hue = 0x4c9a52) {
  const g = new THREE.Group()
  g.add(mesh(new THREE.CylinderGeometry(0.18, 0.28, h * 0.5, 7), lam(0x7a5233), 0, h * 0.25, 0))
  const lm = lam(hue)
  g.add(mesh(new THREE.IcosahedronGeometry(h * 0.38, 0), lm, 0, h * 0.62, 0))
  g.add(mesh(new THREE.IcosahedronGeometry(h * 0.28, 0), lm, h * 0.18, h * 0.82, h * 0.05))
  return g
}

export function makeLamp() {
  const g = new THREE.Group()
  const m = std(0x3a4654, { metalness: 0.5 })
  g.add(mesh(new THREE.CylinderGeometry(0.08, 0.1, 5.2, 8), m, 0, 2.6, 0))
  const arm = mesh(new THREE.BoxGeometry(1.0, 0.08, 0.08), m, 0.45, 5.2, 0)
  g.add(arm)
  g.add(mesh(new THREE.SphereGeometry(0.2, 10, 8), std(0xfff2b0, { emissive: 0xffe58a, emissiveIntensity: 0.8 }), 0.9, 5.12, 0, false))
  return g
}

export function makeCone(h = 1.1) {
  const g = new THREE.Group()
  g.add(mesh(new THREE.BoxGeometry(h * 0.7, h * 0.07, h * 0.7), lam(0x2b3b4f), 0, h * 0.035, 0))
  g.add(mesh(new THREE.ConeGeometry(h * 0.27, h * 0.95, 14), lam(0xff7a2f), 0, h * 0.5, 0))
  g.add(mesh(new THREE.CylinderGeometry(h * 0.17, h * 0.19, h * 0.16, 14), lam(0xffffff), 0, h * 0.5, 0))
  return g
}

export function makeBarrier(len = 4) {
  const g = new THREE.Group()
  const stripeTex = canvasTex(128, 32, (c, w, h) => {
    for (let i = 0; i < 8; i++) {
      c.fillStyle = i % 2 ? '#ffffff' : '#ff5a36'
      c.fillRect((i * w) / 8, 0, w / 8, h)
    }
  })
  g.add(mesh(new THREE.BoxGeometry(len, 0.5, 0.25), lam(0xffffff, { map: stripeTex }), 0, 0.85, 0))
  for (const s of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.12, 0.9, 0.12), lam(0x3a4654), s * (len / 2 - 0.2), 0.45, 0))
  return g
}

export function makeBusStopSign(color = 0xff7a2f) {
  const g = new THREE.Group()
  g.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.4, 8), std(0x3a4654), 0, 1.7, 0))
  g.add(mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.08, 20), std(color), 0, 3.3, 0.04).rotateX(Math.PI / 2))
  return g
}

export function makeBowlIcon(r = 0.4) {
  const g = new THREE.Group()
  g.add(mesh(new THREE.SphereGeometry(r, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), std(0xff7a2f), 0, 0, 0))
  const n = mesh(new THREE.TorusGeometry(r * 0.7, r * 0.12, 6, 16), std(0xffd25e), 0, 0.02, 0)
  n.rotation.x = Math.PI / 2
  g.add(n)
  return g
}

/* -------------------------------------------------------------------------- */
/* Hsinchu landmarks (stylised)                                                */
/* -------------------------------------------------------------------------- */

function hipRoof(w: number, d: number, h: number, mat: THREE.Material, overhang = 1.0) {
  const g = new THREE.ConeGeometry(1, h, 4, 1)
  g.rotateY(Math.PI / 4)
  const m = new THREE.Mesh(g, mat)
  m.scale.set((w / 2 + overhang) * Math.SQRT2, 1, (d / 2 + overhang) * Math.SQRT2)
  m.castShadow = true
  return m
}

/** 迎曦門 (East Gate): brick base with arch, wooden tower, dark tiled hip roof. */
export function makeEastGate() {
  const g = new THREE.Group()
  const brick = canvasTex(128, 128, (c, w, h) => {
    c.fillStyle = '#b79b7a'
    c.fillRect(0, 0, w, h)
    for (let y = 0; y < h; y += 16) {
      for (let x = (y / 16) % 2 ? 0 : -16; x < w; x += 32) {
        c.fillStyle = `rgba(${90 + Math.random() * 40},${70 + Math.random() * 30},50,0.25)`
        c.fillRect(x + 1, y + 1, 30, 14)
      }
    }
  }, [3, 1])
  const baseMat = lam(0xffffff, { map: brick })
  // base with arch opening (extruded shape)
  const s = new THREE.Shape()
  s.moveTo(-10, 0)
  s.lineTo(10, 0)
  s.lineTo(10, 8)
  s.lineTo(-10, 8)
  s.lineTo(-10, 0)
  const hole = new THREE.Path()
  hole.moveTo(-3, 0)
  hole.lineTo(3, 0)
  hole.lineTo(3, 3.8)
  hole.absarc(0, 3.8, 3, 0, Math.PI, false)
  hole.lineTo(-3, 0)
  s.holes.push(hole)
  const baseGeo = new THREE.ExtrudeGeometry(s, { depth: 9, bevelEnabled: false, curveSegments: 14 })
  baseGeo.translate(0, 0, -4.5)
  const base = new THREE.Mesh(baseGeo, baseMat)
  base.castShadow = true
  base.receiveShadow = true
  g.add(base)
  // crenellations
  for (let i = -4; i <= 4; i++) {
    for (const z of [-4.2, 4.2]) g.add(mesh(new THREE.BoxGeometry(1.6, 1.1, 0.6), baseMat, i * 2.3, 8.55, z))
  }
  // tower
  const wood = lam(0xa4402f)
  g.add(mesh(new THREE.BoxGeometry(11, 3.8, 6.4), wood, 0, 9.9, 0))
  for (let i = -2; i <= 2; i++) g.add(mesh(new THREE.BoxGeometry(0.4, 3.8, 6.6), lam(0x7a2a1f), i * 2.4, 9.9, 0))
  const roofMat = lam(0x33423f)
  const r1 = hipRoof(11, 6.4, 3.2, roofMat, 1.6)
  r1.position.y = 11.8 + 1.6
  g.add(r1)
  g.add(mesh(new THREE.BoxGeometry(14.8, 0.35, 9.4), lam(0x26302e), 0, 11.8, 0))
  const lower = mesh(new THREE.BoxGeometry(15.6, 0.3, 10.2), lam(0x26302e), 0, 8.2, 0)
  g.add(lower)
  // ridge ornaments
  for (const s2 of [-1, 1]) g.add(mesh(new THREE.ConeGeometry(0.35, 1.0, 6), lam(0xd9a441), s2 * 0.0, 15.7, 0))
  return g
}

/** 城隍廟: red walls, golden double roof, front pillars, incense burner. */
export function makeTemple() {
  const g = new THREE.Group()
  const wall = lam(0xb8392b)
  g.add(mesh(new THREE.BoxGeometry(18, 5, 11), wall, 0, 2.5, 0))
  g.add(mesh(new THREE.BoxGeometry(20, 0.6, 13), lam(0xd8c9a8), 0, 0.3, 0))
  const gold = lam(0xe0a83a)
  const teal = lam(0x2f7f78)
  const r1 = hipRoof(18, 11, 3.4, gold, 1.8)
  r1.position.y = 5 + 1.7
  g.add(r1)
  g.add(mesh(new THREE.BoxGeometry(11, 3.2, 7), wall, 0, 7.6, 0))
  const r2 = hipRoof(11, 7, 3.6, teal, 1.6)
  r2.position.y = 9.2 + 1.8
  g.add(r2)
  for (const x of [-6, -2, 2, 6]) g.add(mesh(new THREE.CylinderGeometry(0.4, 0.45, 5, 10), lam(0x8e2218), x, 2.5, 6.3))
  g.add(mesh(new THREE.BoxGeometry(2.6, 3.6, 0.3), lam(0x5a1a14), 0, 1.9, 5.55))
  const burner = mesh(new THREE.CylinderGeometry(0.9, 0.7, 1.4, 10), std(0x8f6a2d, { metalness: 0.6, roughness: 0.4 }), 0, 0.8, 10)
  g.add(burner)
  // roof ridge dragons (stylised)
  for (const s of [-1, 1]) g.add(mesh(new THREE.ConeGeometry(0.4, 1.6, 6), gold, s * 9.5, 5.9, 0).rotateZ(s * -0.8))
  return g
}

/** 新竹車站: red-brick Baroque/Gothic style with steep roofs and a central tower. */
export function makeStation() {
  const g = new THREE.Group()
  const brick = canvasTex(128, 128, (c, w, h) => {
    c.fillStyle = '#a8442f'
    c.fillRect(0, 0, w, h)
    for (let y = 0; y < h; y += 12) {
      for (let x = (y / 12) % 2 ? 0 : -10; x < w; x += 20) {
        c.fillStyle = `rgba(${40 + Math.random() * 50},20,10,0.2)`
        c.fillRect(x + 1, y + 1, 18, 10)
      }
    }
  }, [4, 1])
  const wall = lam(0xffffff, { map: brick })
  g.add(mesh(new THREE.BoxGeometry(34, 8, 12), wall, 0, 4, 0))
  const slate = lam(0x4b5560)
  const roofL = hipRoof(14, 12, 5, slate, 1.2)
  roofL.position.set(-10, 8 + 2.5, 0)
  const roofR = hipRoof(14, 12, 5, slate, 1.2)
  roofR.position.set(10, 8 + 2.5, 0)
  g.add(roofL, roofR)
  g.add(mesh(new THREE.BoxGeometry(8, 13, 9), wall, 0, 6.5, 1))
  const roofC = hipRoof(8, 9, 6.5, slate, 0.8)
  roofC.position.set(0, 13 + 3.2, 1)
  g.add(roofC)
  const clock = mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.3, 24), std(0xfdf6e3), 0, 10.5, 5.6)
  clock.rotation.x = Math.PI / 2
  g.add(clock)
  g.add(mesh(new THREE.BoxGeometry(0.15, 1.1, 0.1), lam(0x222222), 0, 10.7, 5.8))
  // arched windows
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue
    g.add(mesh(new THREE.BoxGeometry(1.4, 3, 0.2), std(0x274a63, { roughness: 0.2 }), i * 4.2, 4.2, 6.05))
  }
  g.add(mesh(new THREE.BoxGeometry(3.4, 4.4, 0.3), std(0x274a63, { roughness: 0.2 }), 0, 2.4, 5.6))
  return g
}

/** 東門市場: long low hall with colourful awnings. */
export function makeMarket() {
  const g = new THREE.Group()
  g.add(mesh(new THREE.BoxGeometry(24, 6, 12), lam(0xefe3c4), 0, 3, 0))
  g.add(mesh(new THREE.BoxGeometry(25.5, 0.5, 13.5), lam(0x5b7a8c), 0, 6.2, 0))
  const cols = [0xff7a2f, 0xffcb4f, 0x2ea4e0, 0x19b5a5, 0xe86a92, 0xff7a2f]
  for (let i = 0; i < 6; i++) {
    const a = mesh(new THREE.BoxGeometry(3.6, 0.2, 2.2), lam(cols[i]), -10 + i * 4, 3.6, 7)
    a.rotation.x = 0.35
    g.add(a)
    g.add(mesh(new THREE.BoxGeometry(2.6, 1.1, 1.2), lam(0xd9b98a), -10 + i * 4, 0.55, 6.6))
  }
  const sign = mesh(new THREE.BoxGeometry(9, 1.6, 0.4), lam(0xc8553d), 0, 7.6, 6.2)
  g.add(sign)
  return g
}

export function makePavilion() {
  const g = new THREE.Group()
  for (const x of [-2, 2]) for (const z of [-2, 2]) g.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 3.4, 8), lam(0x9a3a2c), x, 1.7, z))
  const r = hipRoof(4, 4, 1.8, lam(0x2f7f78), 1.0)
  r.position.y = 3.4 + 0.9
  g.add(r)
  g.add(mesh(new THREE.BoxGeometry(5, 0.3, 5), lam(0xcfc3a4), 0, 0.15, 0))
  return g
}

export function makeBoat(c = 0xffffff) {
  const g = new THREE.Group()
  const hull = new THREE.Shape()
  hull.moveTo(-3, 0)
  hull.lineTo(3, 0)
  hull.lineTo(4.4, 1.2)
  hull.lineTo(-3.6, 1.2)
  hull.lineTo(-3, 0)
  const hg = new THREE.ExtrudeGeometry(hull, { depth: 1.8, bevelEnabled: false })
  hg.translate(0, 0, -0.9)
  hg.rotateY(Math.PI / 2)
  const h = new THREE.Mesh(hg, lam(0x2f5f86))
  h.castShadow = true
  g.add(h)
  g.add(mesh(new THREE.BoxGeometry(1.6, 1.0, 1.6), lam(c), 0, 1.7, -0.6))
  g.add(mesh(new THREE.BoxGeometry(1.2, 0.5, 1.2), lam(0x2ea4e0), 0, 2.45, -0.6))
  g.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 3, 6), lam(0x888888), 0, 3.5, 0.5))
  return g
}

export function makeTurbine(h = 40) {
  const g = new THREE.Group()
  g.add(mesh(new THREE.CylinderGeometry(0.6, 1.1, h, 10), lam(0xf2f5f7), 0, h / 2, 0))
  g.add(mesh(new THREE.BoxGeometry(1.4, 1.4, 3.4), lam(0xe0e6ea), 0, h + 0.2, 0.4))
  const rotor = new THREE.Group()
  rotor.position.set(0, h + 0.2, 2.2)
  for (let i = 0; i < 3; i++) {
    const b = mesh(new THREE.BoxGeometry(0.5, h * 0.48, 0.12), lam(0xffffff), 0, (h * 0.48) / 2, 0)
    const holder = new THREE.Group()
    holder.rotation.z = (i * Math.PI * 2) / 3
    holder.add(b)
    rotor.add(holder)
  }
  g.add(rotor)
  return { group: g, rotor }
}

export function makeLighthouse() {
  const g = new THREE.Group()
  g.add(mesh(new THREE.CylinderGeometry(1.6, 2.4, 14, 14), lam(0xffffff), 0, 7, 0))
  g.add(mesh(new THREE.CylinderGeometry(1.7, 1.7, 2.4, 14), lam(0xe05a3a), 0, 9, 0))
  g.add(mesh(new THREE.CylinderGeometry(1.2, 1.2, 1.6, 12), std(0xfff2b0, { emissive: 0xffd35a, emissiveIntensity: 0.8 }), 0, 14.8, 0))
  g.add(mesh(new THREE.ConeGeometry(1.7, 1.6, 12), lam(0xe05a3a), 0, 16.4, 0))
  return g
}

/* -------------------------------------------------------------------------- */
/* Kite                                                                        */
/* -------------------------------------------------------------------------- */

export interface KiteModel {
  root: THREE.Group
  /** the tilting body (pitch/bank applied here) */
  body: THREE.Group
  tail: THREE.Mesh[]
  update(time: number, speed: number): void
}

export function makeKite(primary = 0xff7a2f, secondary = 0xffcb4f, accent = 0x2ea4e0): KiteModel {
  const root = new THREE.Group()
  const body = new THREE.Group()
  root.add(body)
  // delta wing built from 4 triangles (two colours) – double sided
  const geo = new THREE.BufferGeometry()
  const v = [
    0, 0, 1.6, // nose
    -1.7, 0.18, -0.9, // left tip
    0, -0.15, -0.55, // keel rear
    1.7, 0.18, -0.9, // right tip
  ]
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
  geo.setIndex([0, 1, 2, 0, 2, 3])
  geo.addGroup(0, 3, 0)
  geo.addGroup(3, 3, 1)
  geo.computeVertexNormals()
  const kiteMat = [
    new THREE.MeshStandardMaterial({ color: primary, side: THREE.DoubleSide, roughness: 0.6 }),
    new THREE.MeshStandardMaterial({ color: secondary, side: THREE.DoubleSide, roughness: 0.6 }),
  ]
  const wing = new THREE.Mesh(geo, kiteMat)
  wing.castShadow = true
  body.add(wing)
  // spars
  const sparM = lam(0x2b3b4f)
  const spar = mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.5, 6), sparM, 0, 0.02, 0.35, false)
  spar.rotation.x = Math.PI / 2
  body.add(spar)
  for (const s of [-1, 1]) {
    const sp = mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.0, 6), sparM, s * 0.85, 0.08, 0.38, false)
    sp.rotation.set(Math.PI / 2, 0, s * 0.0)
    sp.rotation.z = 0
    sp.position.set(s * 0.8, 0.09, 0.3)
    sp.lookAt(s * 1.7, 0.18, -0.9)
    sp.rotateX(Math.PI / 2)
    body.add(sp)
  }
  // accent stripe on the keel
  const stripe = mesh(new THREE.BoxGeometry(0.12, 0.05, 1.6), lam(accent), 0, 0.03, 0.2, false)
  body.add(stripe)
  // tail ribbons
  const tail: THREE.Mesh[] = []
  const cols = [0xff7a2f, 0xffcb4f, 0x2ea4e0, 0xffffff, 0xe86a92, 0x19b5a5]
  for (let i = 0; i < 6; i++) {
    const t = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.7), new THREE.MeshBasicMaterial({ color: cols[i % cols.length], side: THREE.DoubleSide }))
    t.rotation.x = Math.PI / 2
    t.position.set(0, -0.1, -1.0 - i * 0.62)
    tail.push(t)
    body.add(t)
  }
  return {
    root,
    body,
    tail,
    update(time, speed) {
      const sp = Math.min(1, speed / 25)
      tail.forEach((t, i) => {
        t.position.x = Math.sin(time * (6 + sp * 6) - i * 0.8) * 0.25 * (i + 1) * 0.3
        t.rotation.z = Math.sin(time * 8 - i) * 0.35
      })
    },
  }
}

export function makeRing(radius: number, color = 0xffcb4f, tube = 0.35) {
  const g = new THREE.Group()
  const m = new THREE.Mesh(
    new THREE.TorusGeometry(radius, tube, 12, 40),
    new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.6, roughness: 0.4, transparent: true, opacity: 0.92 }),
  )
  g.add(m)
  return { group: g, mat: m.material as THREE.MeshStandardMaterial }
}
