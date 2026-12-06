export interface Box {
  x: number
  z: number
  hx: number
  hz: number
  /** rotation about Y (three.js convention: local +z -> (sin r, cos r)) */
  rot: number
  /** top height – circles with a lowest point above it pass over */
  h: number
}

export interface Contact {
  nx: number
  nz: number
  pen: number
}

/** circle vs oriented box in the XZ plane. Normal points from the box towards the circle. */
export function circleVsBox(cx: number, cz: number, r: number, b: Box): Contact | null {
  const c = Math.cos(b.rot)
  const s = Math.sin(b.rot)
  // local axes in world: ax=(c,-s), az=(s,c)
  const dx = cx - b.x
  const dz = cz - b.z
  const lx = dx * c - dz * s
  const lz = dx * s + dz * c
  const qx = Math.max(-b.hx, Math.min(b.hx, lx))
  const qz = Math.max(-b.hz, Math.min(b.hz, lz))
  let ex = lx - qx
  let ez = lz - qz
  let d = Math.hypot(ex, ez)
  let pen: number
  if (d > r) return null
  if (d < 1e-6) {
    // centre inside the box: push out through the nearest face
    const px = b.hx - Math.abs(lx)
    const pz = b.hz - Math.abs(lz)
    if (px < pz) {
      ex = Math.sign(lx || 1)
      ez = 0
      pen = px + r
    } else {
      ex = 0
      ez = Math.sign(lz || 1)
      pen = pz + r
    }
    d = 1
  } else {
    pen = r - d
  }
  const nlx = ex / d
  const nlz = ez / d
  // back to world
  return { nx: nlx * c + nlz * s, nz: -nlx * s + nlz * c, pen }
}

export function circleVsCircle(ax: number, az: number, ar: number, bx: number, bz: number, br: number): Contact | null {
  const dx = ax - bx
  const dz = az - bz
  const d = Math.hypot(dx, dz)
  const r = ar + br
  if (d >= r) return null
  if (d < 1e-6) return { nx: 1, nz: 0, pen: r }
  return { nx: dx / d, nz: dz / d, pen: r - d }
}

/** point inside oriented box? returns local coords */
export function toLocal(px: number, pz: number, b: { x: number; z: number; rot: number }) {
  const c = Math.cos(b.rot)
  const s = Math.sin(b.rot)
  const dx = px - b.x
  const dz = pz - b.z
  return { lx: dx * c - dz * s, lz: dx * s + dz * c }
}
