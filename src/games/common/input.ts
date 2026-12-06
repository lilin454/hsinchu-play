import type { InputKey } from './types'

const KEYMAP: Record<string, InputKey> = {
  w: 'up',
  arrowup: 'up',
  s: 'down',
  arrowdown: 'down',
  a: 'left',
  arrowleft: 'left',
  d: 'right',
  arrowright: 'right',
  shift: 'boost',
  ' ': 'jump',
  e: 'action',
  enter: 'action',
  q: 'extra',
  f: 'extra',
}

/**
 * Layout/IME-independent key name. With a Chinese/Japanese IME switched on, letters and Space
 * arrive as e.key === 'Process', so we prefer the physical key (e.code).
 */
export function normKey(e: KeyboardEvent): string {
  const c = e.code
  if (c) {
    if (c.startsWith('Key')) return c.slice(3).toLowerCase()
    if (c.startsWith('Digit')) return c.slice(5)
    if (c.startsWith('Numpad') && /^Numpad\d$/.test(c)) return c.slice(6)
    if (c === 'Space') return ' '
    if (c === 'ShiftLeft' || c === 'ShiftRight') return 'shift'
    if (c === 'Enter' || c === 'NumpadEnter') return 'enter'
    if (c === 'Escape') return 'escape'
    if (c.startsWith('Arrow')) return c.toLowerCase()
  }
  const k = e.key.toLowerCase()
  return k === 'spacebar' ? ' ' : k
}

const KEYS: InputKey[] = ['up', 'down', 'left', 'right', 'boost', 'jump', 'action', 'extra']

/** Unified keyboard + touch input. Games poll `down()` and `pressed()` every frame. */
export class Input {
  private keyboard = new Set<InputKey>()
  private virtual = new Set<InputKey>()
  private prev = new Set<InputKey>()
  private cur = new Set<InputKey>()
  private edge = new Set<InputKey>()
  /** keys pressed since the last poll (so a quick tap between two frames is never lost) */
  private tap = new Set<InputKey>()
  private raw = new Set<string>()
  private rawEdge = new Set<string>()
  enabled = false
  /** keys the shell handles itself */
  onKey?: (key: string, down: boolean) => void

  private kd = (e: KeyboardEvent) => {
    const k = normKey(e)
    this.onKey?.(k, true)
    if (!this.enabled) return
    const m = KEYMAP[k]
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault()
    if (!e.repeat && !this.raw.has(k)) this.rawEdge.add(k)
    this.raw.add(k)
    if (m) {
      this.keyboard.add(m)
      this.tap.add(m)
    }
  }
  private ku = (e: KeyboardEvent) => {
    const k = normKey(e)
    if (this.enabled && k === ' ') e.preventDefault()
    this.onKey?.(k, false)
    this.raw.delete(k)
    const m = KEYMAP[k]
    if (m) this.keyboard.delete(m)
  }
  private blur = () => {
    this.keyboard.clear()
    this.raw.clear()
  }

  private attached = false

  /** idempotent — safe under React StrictMode's mount → unmount → mount cycle */
  attach() {
    if (this.attached) return
    this.attached = true
    window.addEventListener('keydown', this.kd)
    window.addEventListener('keyup', this.ku)
    window.addEventListener('blur', this.blur)
  }

  dispose() {
    this.attached = false
    window.removeEventListener('keydown', this.kd)
    window.removeEventListener('keyup', this.ku)
    window.removeEventListener('blur', this.blur)
  }

  setVirtual(k: InputKey, on: boolean) {
    if (on) {
      this.virtual.add(k)
      this.tap.add(k)
    } else this.virtual.delete(k)
  }

  clear() {
    this.keyboard.clear()
    this.tap.clear()
    this.virtual.clear()
    this.raw.clear()
    this.rawEdge.clear()
  }

  down(k: InputKey): boolean {
    return this.cur.has(k)
  }
  /** -1..1 axis from two keys */
  axis(neg: InputKey, pos: InputKey): number {
    return (this.down(pos) ? 1 : 0) - (this.down(neg) ? 1 : 0)
  }
  /** true only on the frame the key went down */
  pressed(k: InputKey): boolean {
    return this.edge.has(k)
  }
  /** raw lower-case key, e.g. 'v', 'c', 'h' */
  rawPressed(k: string): boolean {
    return this.rawEdge.has(k)
  }
  rawDown(k: string): boolean {
    return this.raw.has(k)
  }

  /** call once at the start of each frame */
  poll() {
    this.cur.clear()
    for (const k of KEYS) if (this.keyboard.has(k) || this.virtual.has(k) || this.tap.has(k)) this.cur.add(k)
    this.tap.clear()
    this.edge.clear()
    for (const k of this.cur) if (!this.prev.has(k)) this.edge.add(k)
  }
  /** call once at the end of each frame */
  endFrame() {
    this.prev = new Set(this.cur)
    this.rawEdge.clear()
  }
}
