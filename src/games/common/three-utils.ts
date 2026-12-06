import * as THREE from 'three'

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const damp = (cur: number, target: number, lambda: number, dt: number) => lerp(cur, target, 1 - Math.exp(-lambda * dt))
export const smooth = (t: number) => t * t * (3 - 2 * t)
export const wrapAngle = (a: number) => {
  while (a > Math.PI) a -= Math.PI * 2
  while (a < -Math.PI) a += Math.PI * 2
  return a
}
export const angleDiff = (a: number, b: number) => wrapAngle(a - b)

export function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s |= 0
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** cheap smooth value noise (1D) */
export function noise1(x: number, seed = 0): number {
  const i = Math.floor(x)
  const f = x - i
  const h = (n: number) => {
    const s = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453
    return s - Math.floor(s)
  }
  const u = f * f * (3 - 2 * f)
  return lerp(h(i), h(i + 1), u) * 2 - 1
}

export function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, repeat?: [number, number]) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')!
  draw(g, w, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(repeat[0], repeat[1])
  }
  return t
}

export function skyTexture(stops: [number, string][]) {
  return canvasTex(8, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h)
    for (const [p, c] of stops) gr.addColorStop(p, c)
    g.fillStyle = gr
    g.fillRect(0, 0, w, h)
  })
}

export function cloudSprite(scale = 40, opacity = 0.9) {
  const tex = canvasTex(256, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h)
    const blobs = [
      [70, 78, 40],
      [110, 62, 48],
      [158, 70, 44],
      [196, 82, 34],
      [130, 88, 46],
    ]
    for (const [x, y, r] of blobs) {
      const gr = g.createRadialGradient(x, y, r * 0.2, x, y, r)
      gr.addColorStop(0, 'rgba(255,255,255,0.95)')
      gr.addColorStop(1, 'rgba(255,255,255,0)')
      g.fillStyle = gr
      g.beginPath()
      g.arc(x, y, r, 0, Math.PI * 2)
      g.fill()
    }
  })
  const m = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity, depthWrite: false, fog: false })
  const s = new THREE.Sprite(m)
  s.scale.set(scale, scale / 2, 1)
  return s
}

export const std = (color: THREE.ColorRepresentation, o: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0.02, ...o })
export const lam = (color: THREE.ColorRepresentation, o: Partial<THREE.MeshLambertMaterialParameters> = {}) =>
  new THREE.MeshLambertMaterial({ color, ...o })

export function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, shadow = true) {
  const m = new THREE.Mesh(geo, mat)
  m.position.set(x, y, z)
  m.castShadow = shadow
  m.receiveShadow = true
  return m
}

export function roundedBox(w: number, h: number, d: number, r: number, mat: THREE.Material) {
  const s = new THREE.Shape()
  const x = -w / 2
  const y = -h / 2
  r = Math.min(r, w / 2 - 0.001, h / 2 - 0.001)
  s.moveTo(x + r, y)
  s.lineTo(x + w - r, y)
  s.quadraticCurveTo(x + w, y, x + w, y + r)
  s.lineTo(x + w, y + h - r)
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  s.lineTo(x + r, y + h)
  s.quadraticCurveTo(x, y + h, x, y + h - r)
  s.lineTo(x, y + r)
  s.quadraticCurveTo(x, y, x + r, y)
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: Math.min(r * 0.4, 0.1), bevelThickness: Math.min(r * 0.4, 0.1), bevelSegments: 2, curveSegments: 6 })
  g.translate(0, 0, -d / 2)
  const m = new THREE.Mesh(g, mat)
  m.castShadow = true
  m.receiveShadow = true
  return m
}

/** Key light with a shadow camera that follows a target. */
export function makeSun(scene: THREE.Scene, quality: 'high' | 'low', color = 0xfff1d6, intensity = 2.4, extent = 40) {
  const hemi = new THREE.HemisphereLight(0xcfeaff, 0xd9c7a0, 1.0)
  scene.add(hemi)
  const sun = new THREE.DirectionalLight(color, intensity)
  sun.position.set(30, 60, 20)
  sun.castShadow = quality === 'high'
  if (quality === 'high') {
    sun.shadow.mapSize.set(2048, 2048)
    const c = sun.shadow.camera
    c.left = -extent
    c.right = extent
    c.top = extent
    c.bottom = -extent
    c.near = 1
    c.far = 200
    sun.shadow.bias = -0.0004
    sun.shadow.normalBias = 0.03
  }
  scene.add(sun, sun.target)
  const offset = new THREE.Vector3(30, 60, 20)
  return {
    hemi,
    sun,
    follow(p: THREE.Vector3) {
      sun.target.position.copy(p)
      sun.position.copy(p).add(offset)
    },
  }
}

/** Soft blob shadow under a moving object. */
let blobTex: THREE.Texture | null = null
export function blobShadow(size: number) {
  blobTex ??= canvasTex(64, 64, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2)
    gr.addColorStop(0, 'rgba(0,0,0,0.5)')
    gr.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = gr
    g.fillRect(0, 0, w, h)
  })
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }))
  m.rotation.x = -Math.PI / 2
  m.position.y = 0.03
  return m
}

export const windowTexture = (() => {
  const cache = new Map<string, THREE.Texture>()
  return (wall: string, win: string, cols = 4, rows = 6) => {
    const key = `${wall}${win}${cols}${rows}`
    let t = cache.get(key)
    if (!t) {
      t = canvasTex(128, 192, (g, w, h) => {
        g.fillStyle = wall
        g.fillRect(0, 0, w, h)
        const cw = w / cols
        const ch = h / rows
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            g.fillStyle = 'rgba(0,0,0,0.12)'
            g.fillRect(c * cw + cw * 0.18, r * ch + ch * 0.2, cw * 0.64, ch * 0.6)
            g.fillStyle = Math.random() > 0.2 ? win : '#f6e3a3'
            g.fillRect(c * cw + cw * 0.22, r * ch + ch * 0.24, cw * 0.56, ch * 0.52)
          }
        }
      })
      cache.set(key, t)
    }
    return t
  }
})()

export function textSprite(text: string, color = '#ffffff', bg = 'rgba(31,51,71,0.85)', worldH = 1.6) {
  const c = document.createElement('canvas')
  const g = c.getContext('2d')!
  const font = '700 56px "Noto Sans TC","Noto Sans JP",sans-serif'
  g.font = font
  const w = Math.ceil(g.measureText(text).width) + 56
  c.width = w
  c.height = 96
  g.font = font
  g.fillStyle = bg
  g.beginPath()
  g.roundRect(0, 0, w, 96, 36)
  g.fill()
  g.fillStyle = color
  g.textBaseline = 'middle'
  g.textAlign = 'center'
  g.fillText(text, w / 2, 52)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false }))
  s.scale.set((w / 96) * worldH, worldH, 1)
  return s
}
