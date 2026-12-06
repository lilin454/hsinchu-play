import * as THREE from 'three'
import type { Input } from './input'

export interface StageOptions {
  quality: 'high' | 'low'
  fov?: number
  near?: number
  far?: number
  background?: THREE.ColorRepresentation
}

/** Shared Three.js stage: renderer, scene, camera, fixed-ish timestep loop, resize handling and disposal. */
export class Stage {
  renderer: THREE.WebGLRenderer
  scene = new THREE.Scene()
  camera: THREE.PerspectiveCamera
  paused = true
  onFrame: (dt: number) => void = () => {}
  quality: 'high' | 'low'
  private raf = 0
  private last = 0
  private disposed = false
  private ro: ResizeObserver
  time = 0

  constructor(public container: HTMLElement, private input: Input, opts: StageOptions) {
    this.quality = opts.quality
    this.renderer = new THREE.WebGLRenderer({ antialias: opts.quality === 'high', powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, opts.quality === 'high' ? 1.75 : 1.25))
    this.renderer.shadowMap.enabled = opts.quality === 'high'
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.05
    const el = this.renderer.domElement
    el.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;'
    container.appendChild(el)
    if (opts.background !== undefined) this.scene.background = new THREE.Color(opts.background)
    this.camera = new THREE.PerspectiveCamera(opts.fov ?? 60, 1, opts.near ?? 0.1, opts.far ?? 2000)
    this.ro = new ResizeObserver(() => this.resize())
    this.ro.observe(container)
    this.resize()
  }

  resize() {
    const w = Math.max(1, this.container.clientWidth)
    const h = Math.max(1, this.container.clientHeight)
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }

  get aspect() {
    return this.camera.aspect
  }

  start() {
    this.last = performance.now()
    const loop = (now: number) => {
      if (this.disposed) return
      this.raf = requestAnimationFrame(loop)
      const dt = Math.min(0.05, (now - this.last) / 1000)
      this.last = now
      this.input.poll()
      if (!this.paused) {
        this.time += dt
        this.onFrame(dt)
      }
      this.input.endFrame()
      this.renderer.render(this.scene, this.camera)
    }
    this.raf = requestAnimationFrame(loop)
  }

  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.raf)
    this.ro.disconnect()
    disposeObject(this.scene)
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}

export function disposeObject(root: THREE.Object3D) {
  const mats = new Set<THREE.Material>()
  root.traverse((o) => {
    const m = o as THREE.Mesh
    if (m.geometry) m.geometry.dispose()
    const mm = m.material as THREE.Material | THREE.Material[] | undefined
    if (mm) (Array.isArray(mm) ? mm : [mm]).forEach((x) => mats.add(x))
  })
  mats.forEach((m) => {
    for (const v of Object.values(m)) if (v instanceof THREE.Texture) v.dispose()
    m.dispose()
  })
}

export function webglAvailable(): boolean {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}
