import * as THREE from 'three'

/** Streak lines that visualise wind in a box that follows the camera. */
export class WindStreaks {
  mesh: THREE.LineSegments
  private pos: Float32Array
  private seeds: Float32Array
  private n: number
  constructor(private box = 60, n = 150, opacity = 0.5) {
    this.n = n
    this.pos = new Float32Array(n * 6)
    this.seeds = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      this.seeds[i * 3] = (Math.random() - 0.5) * box
      this.seeds[i * 3 + 1] = (Math.random() - 0.5) * box * 0.6
      this.seeds[i * 3 + 2] = (Math.random() - 0.5) * box
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3))
    this.mesh = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity, depthWrite: false, fog: false }))
    this.mesh.frustumCulled = false
  }
  update(dt: number, center: THREE.Vector3, wind: THREE.Vector3, rel?: THREE.Vector3) {
    const b = this.box
    const rv = rel ?? wind
    const len = Math.min(5, 0.15 * rv.length() + 0.4)
    const dir = rv.clone().normalize()
    if (!isFinite(dir.x)) dir.set(1, 0, 0)
    for (let i = 0; i < this.n; i++) {
      let x = this.seeds[i * 3] + rv.x * dt * 1.6
      let y = this.seeds[i * 3 + 1] + rv.y * dt * 1.6
      let z = this.seeds[i * 3 + 2] + rv.z * dt * 1.6
      // wrap inside box
      if (x > b / 2) x -= b
      if (x < -b / 2) x += b
      if (y > b * 0.3) y -= b * 0.6
      if (y < -b * 0.3) y += b * 0.6
      if (z > b / 2) z -= b
      if (z < -b / 2) z += b
      this.seeds[i * 3] = x
      this.seeds[i * 3 + 1] = y
      this.seeds[i * 3 + 2] = z
      const o = i * 6
      this.pos[o] = center.x + x
      this.pos[o + 1] = center.y + y
      this.pos[o + 2] = center.z + z
      this.pos[o + 3] = center.x + x - dir.x * len
      this.pos[o + 4] = center.y + y - dir.y * len
      this.pos[o + 5] = center.z + z - dir.z * len
    }
    ;(this.mesh.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true
  }
}

/** Simple additive burst / dust particles. */
export class Puffs {
  group = new THREE.Group()
  private items: { m: THREE.Mesh; v: THREE.Vector3; life: number; max: number }[] = []
  private geo = new THREE.SphereGeometry(0.2, 6, 5)
  constructor(private color = 0xe8dcc0) {}
  emit(pos: THREE.Vector3, n = 6, speed = 3, color?: number) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({ color: color ?? this.color, transparent: true, opacity: 0.7, depthWrite: false }))
      m.position.copy(pos)
      const v = new THREE.Vector3((Math.random() - 0.5) * speed, Math.random() * speed * 0.8, (Math.random() - 0.5) * speed)
      this.group.add(m)
      this.items.push({ m, v, life: 0, max: 0.5 + Math.random() * 0.4 })
    }
  }
  update(dt: number) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i]
      it.life += dt
      it.m.position.addScaledVector(it.v, dt)
      it.v.y -= 4 * dt
      const k = it.life / it.max
      it.m.scale.setScalar(1 + k * 2)
      ;(it.m.material as THREE.MeshBasicMaterial).opacity = 0.7 * (1 - k)
      if (k >= 1) {
        this.group.remove(it.m)
        ;(it.m.material as THREE.Material).dispose()
        this.items.splice(i, 1)
      }
    }
  }
}
