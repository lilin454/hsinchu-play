import type { Lang, Tri } from '../../localization'
import type { Grade } from '../../stores/useStore'
import type { Input } from './input'

export interface HudStat {
  label: Tri
  value: string
  warn?: boolean
}

export interface HudData {
  score: number
  /** remaining or elapsed time, preformatted */
  timeText?: string
  timeWarn?: boolean
  goal?: Tri
  /** 0..1 */
  progress?: number
  stats?: HudStat[]
}

export interface ResultRow {
  label: Tri
  value: string
}

export interface GameResult {
  win: boolean
  score: number
  grade: Grade
  rows: ResultRow[]
  failReason?: Tri
}

export interface QuizData {
  q: Tri
  options: Tri[]
  answer: number
  title?: Tri
}

export interface GameCallbacks {
  hud(h: HudData): void
  hint(t: Tri): void
  finish(r: GameResult): void
  /** Pause gameplay and ask a multiple-choice question; resolves true when answered correctly. */
  quiz(q: QuizData): Promise<boolean>
  /** big centred banner (e.g. "Checkpoint!", "3-2-1") */
  banner(t: Tri | string, ms?: number): void
}

export interface GameOptions {
  container: HTMLElement
  level: number
  view: 'first' | 'third'
  input: Input
  cb: GameCallbacks
  getLang: () => Lang
  quality: 'high' | 'low'
  touch: boolean
}

export interface GameInstance {
  /** begin simulation (called after the player pressed Go) */
  start(): void
  setPaused(p: boolean): void
  setView?(v: 'first' | 'third'): void
  dispose(): void
}

export type GameFactory = (o: GameOptions) => GameInstance

export type InputKey = 'up' | 'down' | 'left' | 'right' | 'boost' | 'jump' | 'action' | 'extra'

export interface TouchButton {
  key: InputKey
  label: Tri
  icon: 'up' | 'down' | 'left' | 'right' | 'boost' | 'jump' | 'action' | 'brake' | 'gas' | 'stop' | 'chev' | 'restart'
  side: 'left' | 'right'
  big?: boolean
}

export function gradeFor(score: number, thresholds: [number, number, number]): Grade {
  if (score >= thresholds[0]) return 'S'
  if (score >= thresholds[1]) return 'A'
  if (score >= thresholds[2]) return 'B'
  return 'C'
}

export const fmtTime = (sec: number) => {
  const s = Math.max(0, sec)
  const m = Math.floor(s / 60)
  const r = Math.floor(s % 60)
  return `${m}:${r.toString().padStart(2, '0')}`
}
