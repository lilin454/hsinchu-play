import { useRef, useState, type PointerEvent, type ReactElement } from 'react'
import { Icon } from '../components/Icons'
import { useT } from '../localization'
import type { GameMeta } from './registry'
import type { Input } from './common/input'
import type { InputKey, TouchButton } from './common/types'

const capture = (el: Element, id: number) => {
  try {
    el.setPointerCapture(id)
  } catch {
    /* pointer already gone */
  }
}

const buzz = (ms = 9) => {
  try {
    navigator.vibrate?.(ms)
  } catch {
    /* not supported */
  }
}

type Pressed = Record<string, boolean>

/** One finger covering two opposite buttons (steer left/right, angle up/down). Sliding across switches sides. */
function Pair({ a, b, orient, setKey, on, small }: { a: TouchButton; b: TouchButton; orient: 'h' | 'v'; setKey: (b: TouchButton, v: boolean) => void; on: Pressed; small?: boolean }) {
  const { p } = useT()
  const ptr = useRef<number | null>(null)
  const cur = useRef<'a' | 'b' | null>(null)
  const apply = (side: 'a' | 'b' | null) => {
    if (cur.current === side) return
    if (cur.current) setKey(cur.current === 'a' ? a : b, false)
    cur.current = side
    if (side) {
      setKey(side === 'a' ? a : b, true)
      buzz(7)
    }
  }
  const pick = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const f = orient === 'h' ? (e.clientX - r.left) / r.width : (e.clientY - r.top) / r.height
    apply(f < 0.5 ? 'a' : 'b')
  }
  const release = (e: PointerEvent<HTMLDivElement>) => {
    if (ptr.current !== e.pointerId) return
    ptr.current = null
    apply(null)
  }
  const id = (x: TouchButton) => `${x.key}-${x.icon}`
  return (
    <div
      className={`tpair ${orient} ${small ? 'small' : ''}`}
      onPointerDown={(e) => {
        if (ptr.current !== null) return
        ptr.current = e.pointerId
        capture(e.currentTarget, e.pointerId)
        pick(e)
      }}
      onPointerMove={(e) => {
        if (ptr.current === e.pointerId) pick(e)
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
      onContextMenu={(e) => e.preventDefault()}
    >
      {[a, b].map((x) => (
        <div key={id(x)} className={`half ${on[id(x)] ? 'on' : ''}`} aria-label={p(x.label)}>
          <Icon name={x.icon} size={26} />
          <span>{p(x.label)}</span>
        </div>
      ))}
    </div>
  )
}

function Single({ b, setKey, on }: { b: TouchButton; setKey: (b: TouchButton, v: boolean) => void; on: Pressed }) {
  const { p } = useT()
  const id = `${b.key}-${b.icon}`
  return (
    <button
      className={`tbtn ${b.big ? 'big' : ''} ${on[id] ? 'on' : ''}`}
      onPointerDown={(e) => {
        capture(e.currentTarget, e.pointerId)
        setKey(b, true)
        buzz(b.big ? 12 : 8)
      }}
      onPointerUp={() => setKey(b, false)}
      onPointerCancel={() => setKey(b, false)}
      onLostPointerCapture={() => setKey(b, false)}
      onContextMenu={(e) => e.preventDefault()}
      aria-label={p(b.label)}
    >
      <Icon name={b.icon} size={b.big ? 34 : 26} />
      <span>{p(b.label)}</span>
    </button>
  )
}

export function TouchPad({ meta, input }: { meta: GameMeta; input: Input }) {
  const [on, setOn] = useState<Pressed>({})
  const setKey = (b: TouchButton, v: boolean) => {
    input.setVirtual(b.key as InputKey, v)
    setOn((o) => ({ ...o, [`${b.key}-${b.icon}`]: v }))
  }

  const side = (s: 'left' | 'right') => {
    const list = meta.touch.filter((b) => b.side === s)
    const find = (k: InputKey, icon?: string) => list.find((b) => b.key === k && (!icon || b.icon === icon))
    const used = new Set<TouchButton>()
    const nodes: ReactElement[] = []
    const hasH = find('left') && find('right') && !find('left')!.big && !find('right')!.big
    const hasV = find('up') && find('down') && !find('up')!.big && !find('down')!.big
    // vertical pair: top is the button whose arrow points up
    if (hasV) {
      const u = list.find((b) => b.key === 'up' || b.key === 'down')!
      const pairBtns = list.filter((b) => b.key === 'up' || b.key === 'down')
      const top = pairBtns.find((b) => b.icon === 'up') ?? u
      const bottom = pairBtns.find((b) => b !== top)!
      pairBtns.forEach((b) => used.add(b))
      nodes.push(<Pair key="v" a={top} b={bottom} orient="v" setKey={setKey} on={on} small={!!hasH} />)
    }
    if (hasH) {
      const l = find('left')!
      const r = find('right')!
      used.add(l)
      used.add(r)
      nodes.push(<Pair key="h" a={l} b={r} orient="h" setKey={setKey} on={on} small={!!hasV} />)
    }
    const rest = list.filter((b) => !used.has(b))
    const bigs = rest.filter((b) => b.big)
    const smalls = rest.filter((b) => !b.big)
    if (smalls.length) {
      nodes.push(
        <div key="small" className={`tcluster ${smalls.length > 2 ? 'two' : ''}`}>
          {smalls.map((b) => (
            <Single key={`${b.key}-${b.icon}`} b={b} setKey={setKey} on={on} />
          ))}
        </div>,
      )
    }
    bigs.forEach((b) => nodes.push(<Single key={`${b.key}-${b.icon}`} b={b} setKey={setKey} on={on} />))
    return nodes
  }

  return (
    <div className="touch" onContextMenu={(e) => e.preventDefault()}>
      <div className="grp left">{side('left')}</div>
      <div className="grp right">{side('right')}</div>
    </div>
  )
}
