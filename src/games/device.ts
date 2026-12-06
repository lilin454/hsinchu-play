import { useEffect, useState } from 'react'

/** Touch-first device (phone / tablet), or `?touch=1` for testing on a desktop. */
export function isTouchDevice(): boolean {
  if (/[?&]touch=1/.test(window.location.hash + window.location.search)) return true
  const mq = (q: string) => window.matchMedia?.(q).matches
  if (mq('(pointer: coarse)')) return true
  // hybrids (touch laptops) keep the keyboard UI; phones/tablets report no hover
  return navigator.maxTouchPoints > 0 && !mq('(hover: hover)')
}

export function usePortrait(): boolean {
  const get = () => window.innerHeight > window.innerWidth
  const [p, setP] = useState(get)
  useEffect(() => {
    const on = () => setP(get())
    window.addEventListener('resize', on)
    window.addEventListener('orientationchange', on)
    return () => {
      window.removeEventListener('resize', on)
      window.removeEventListener('orientationchange', on)
    }
  }, [])
  return p
}

export const canFullscreen = typeof document !== 'undefined' && !!document.fullscreenEnabled

type LockableOrientation = ScreenOrientation & { lock?: (o: string) => Promise<void> }

/** Enter / leave fullscreen; on entering, try to lock landscape (Android Chrome only — ignored elsewhere). */
export async function toggleFullscreen(setFs?: (v: boolean) => void, forceEnter = false) {
  try {
    if (document.fullscreenElement && !forceEnter) {
      await document.exitFullscreen()
      ;(screen.orientation as LockableOrientation | undefined)?.unlock?.()
      setFs?.(false)
    } else if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' })
      setFs?.(true)
      try {
        await (screen.orientation as LockableOrientation | undefined)?.lock?.('landscape')
      } catch {
        /* not allowed on this browser */
      }
    }
  } catch {
    /* fullscreen refused */
  }
}
