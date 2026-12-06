import { create } from 'zustand'
import type { Lang } from '../localization'

export type GameId = 'driving' | 'bus' | 'wind' | 'food' | 'bounce' | 'kite'
export const GAME_IDS: GameId[] = ['driving', 'bus', 'wind', 'food', 'bounce', 'kite']
export type Grade = 'S' | 'A' | 'B' | 'C' | 'D'

export interface GameProgress {
  cleared: number[]
  best: Record<number, number>
  grade: Record<number, Grade>
  plays: number
}

export interface Settings {
  sound: boolean
  volume: number
  quality: 'high' | 'low'
  unlockAll: boolean
}

export interface SaveData {
  version: 1
  lang: Lang
  langChosen: boolean
  nickname: string
  settings: Settings
  progress: Record<GameId, GameProgress>
  cards: string[]
  explored: string[]
  badges: string[]
  points: number
}

const KEY = 'hsinchu-play-save-v1'

const emptyProgress = (): GameProgress => ({ cleared: [], best: {}, grade: {}, plays: 0 })

/** phones start on the lighter renderer (no shadows / MSAA); players can switch in settings */
function defaultQuality(): 'high' | 'low' {
  try {
    return window.matchMedia('(pointer: coarse)').matches ? 'low' : 'high'
  } catch {
    return 'high'
  }
}

export const defaultSave = (): SaveData => ({
  version: 1,
  lang: 'zh',
  langChosen: false,
  nickname: '',
  settings: { sound: true, volume: 0.7, quality: defaultQuality(), unlockAll: false },
  progress: {
    driving: emptyProgress(),
    bus: emptyProgress(),
    wind: emptyProgress(),
    food: emptyProgress(),
    bounce: emptyProgress(),
    kite: emptyProgress(),
  },
  cards: [],
  explored: [],
  badges: [],
  points: 0,
})

function load(): SaveData {
  const base = defaultSave()
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return base
    const d = JSON.parse(raw)
    const merged: SaveData = {
      ...base,
      ...d,
      settings: { ...base.settings, ...(d.settings ?? {}) },
      progress: { ...base.progress },
    }
    for (const g of GAME_IDS) merged.progress[g] = { ...emptyProgress(), ...(d.progress?.[g] ?? {}) }
    return merged
  } catch {
    return base
  }
}

function persist(s: SaveData) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s))
  } catch {
    /* storage may be unavailable (private mode) – the game still works */
  }
}

export interface ToastMsg {
  id: number
  kind: 'badge' | 'card' | 'info'
  title: string
  badgeId?: string
  cardId?: string
}

export interface RecordResult {
  newBest: boolean
  firstClear: boolean
  pointsGained: number
}

interface Store extends SaveData {
  toasts: ToastMsg[]
  pushToast: (t: Omit<ToastMsg, 'id'>) => void
  dismissToast: (id: number) => void
  setLang: (l: Lang) => void
  chooseLang: (l: Lang) => void
  setNickname: (n: string) => void
  setSettings: (p: Partial<Settings>) => void
  recordLevel: (g: GameId, level: number, win: boolean, score: number, grade: Grade) => RecordResult
  unlockCard: (id: string) => boolean
  exploreLandmark: (id: string) => boolean
  addBadge: (id: string) => boolean
  resetAll: () => void
}

const pickSave = (s: Store): SaveData => ({
  version: 1,
  lang: s.lang,
  langChosen: s.langChosen,
  nickname: s.nickname,
  settings: s.settings,
  progress: s.progress,
  cards: s.cards,
  explored: s.explored,
  badges: s.badges,
  points: s.points,
})

let toastId = 1

export const useStore = create<Store>((set, get) => {
  const commit = (patch: Partial<SaveData>) => {
    set(patch as Partial<Store>)
    persist(pickSave(get()))
  }
  return {
    ...load(),
    toasts: [],
    pushToast: (t) => set((s) => ({ toasts: [...s.toasts, { ...t, id: toastId++ }].slice(-4) })),
    dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })),
    setLang: (l) => commit({ lang: l }),
    chooseLang: (l) => commit({ lang: l, langChosen: true }),
    setNickname: (n) => commit({ nickname: n.slice(0, 16) }),
    setSettings: (p) => commit({ settings: { ...get().settings, ...p } }),
    recordLevel: (g, level, win, score, grade) => {
      const cur = get().progress[g]
      const prevBest = cur.best[level] ?? 0
      const newBest = score > prevBest
      const firstClear = win && !cur.cleared.includes(level)
      const next: GameProgress = {
        plays: cur.plays + 1,
        cleared: firstClear ? [...cur.cleared, level].sort() : cur.cleared,
        best: newBest ? { ...cur.best, [level]: score } : cur.best,
        grade: newBest || firstClear ? { ...cur.grade, [level]: grade } : cur.grade,
      }
      const pointsGained = win ? Math.round(score / 10) + (firstClear ? 50 : 0) : Math.round(score / 40)
      commit({ progress: { ...get().progress, [g]: next }, points: get().points + pointsGained })
      return { newBest, firstClear, pointsGained }
    },
    unlockCard: (id) => {
      if (get().cards.includes(id)) return false
      commit({ cards: [...get().cards, id] })
      return true
    },
    exploreLandmark: (id) => {
      if (get().explored.includes(id)) return false
      commit({ explored: [...get().explored, id], points: get().points + 30 })
      return true
    },
    addBadge: (id) => {
      if (get().badges.includes(id)) return false
      commit({ badges: [...get().badges, id], points: get().points + 100 })
      return true
    },
    resetAll: () => {
      const keep = { lang: get().lang, langChosen: true, settings: get().settings }
      commit({ ...defaultSave(), ...keep })
    },
  }
})

export function levelsUnlocked(g: GameId): number {
  const st = useStore.getState()
  if (st.settings.unlockAll) return 5
  const cleared = st.progress[g].cleared
  let n = 1
  while (cleared.includes(n) && n < 5) n++
  return n
}
