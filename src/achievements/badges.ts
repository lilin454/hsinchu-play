import { T, type Tri } from '../localization'
import { GAME_IDS, useStore, type GameId, type SaveData } from '../stores/useStore'
import { LANDMARKS, ZONES } from '../data/hsinchu-landmarks'
import { GAMES } from '../games/registry'

export interface BadgeDef {
  id: string
  name: Tri
  condition: Tri
  color: string
  kind: 'game' | 'zone' | 'grand'
  gameId?: GameId
  zoneId?: string
  check: (s: SaveData) => boolean
  /** progress as [done,total] for the UI */
  progress: (s: SaveData) => [number, number]
}

const gameBadge = (g: GameId, name: Tri, color: string): BadgeDef => ({
  id: `game-${g}`,
  kind: 'game',
  gameId: g,
  name,
  color,
  condition: T(
    '通關這款遊戲的全部 5 個關卡',
    'Clear all 5 levels of this game',
    'このゲームの全5ステージをクリア',
  ),
  check: (s) => s.progress[g].cleared.length >= 5,
  progress: (s) => [Math.min(5, s.progress[g].cleared.length), 5],
})

const zoneBadge = (zoneId: string, name: Tri): BadgeDef => {
  const ids = LANDMARKS.filter((l) => l.zone === zoneId).map((l) => l.id)
  return {
    id: `zone-${zoneId}`,
    kind: 'zone',
    zoneId,
    name,
    color: ZONES.find((z) => z.id === zoneId)!.color,
    condition: T('在探索地圖完成這個區域所有景點的探索任務', 'Complete the missions of every place in this zone on the map', 'マップでこのエリアの全スポットのミッションを達成'),
    check: (s) => ids.every((i) => s.explored.includes(i)),
    progress: (s) => [ids.filter((i) => s.explored.includes(i)).length, ids.length],
  }
}

const base: BadgeDef[] = [
  gameBadge('driving', T('貢丸駕駛達人', 'Meatball Driving Master', '貢丸ドライビングの達人'), '#E8A45F'),
  gameBadge('bus', T('米粉公車司機', 'Rice Noodle Bus Driver', 'ビーフンバス運転手'), '#F5B730'),
  gameBadge('wind', T('風城追風者', 'Wind Chaser', '風を追う人'), '#2EA4E0'),
  gameBadge('food', T('城隍廟美食達人', 'City God Temple Food Master', '城隍廟グルメ達人'), '#FF7A2F'),
  gameBadge('bounce', T('貢丸彈跳王', 'Meatball Bounce King', '貢丸バウンド王'), '#E86A92'),
  gameBadge('kite', T('南寮飛行王', 'Nanliao Kite Ace', '南寮カイトエース'), '#19B5A5'),
  zoneBadge('history', T('竹塹文化探索家', 'Zhuqian Culture Explorer', '竹塹文化探検家')),
  zoneBadge('city', T('城市生活探索家', 'City Life Explorer', '街の暮らし探検家')),
  zoneBadge('coast', T('海線探索家', 'Coast Explorer', '海岸線探検家')),
  zoneBadge('nature', T('自然生態守護者', 'Nature Guardian', '自然生態の守り人')),
]

const grand: BadgeDef = {
  id: 'grand',
  kind: 'grand',
  name: T('風城探索達人', 'Windy City Master Explorer', '風の街マスター探検家'),
  color: '#1F3347',
  condition: T('集滿其他全部 10 枚徽章', 'Collect all 10 other badges', '他の10個のバッジをすべて集める'),
  check: (s) => base.every((b) => s.badges.includes(b.id)),
  progress: (s) => [base.filter((b) => s.badges.includes(b.id)).length, base.length],
}

export const BADGES: BadgeDef[] = [...base, grand]
export const badgeById = (id: string) => BADGES.find((b) => b.id === id)

/** Re-evaluates badge conditions and pushes toasts for new ones. Call after any progress change. */
export function evaluateBadges(lang: 'zh' | 'en' | 'ja' = useStore.getState().lang): string[] {
  const st = useStore.getState()
  const gained: string[] = []
  for (const b of BADGES) {
    if (st.badges.includes(b.id)) continue
    if (b.check(useStore.getState())) {
      if (useStore.getState().addBadge(b.id)) {
        gained.push(b.id)
        useStore.getState().pushToast({ kind: 'badge', title: b.name[lang], badgeId: b.id })
      }
    }
  }
  return gained
}

export function totalLevelsCleared(s: SaveData) {
  return GAME_IDS.reduce((n, g) => n + s.progress[g].cleared.length, 0)
}
export const TOTAL_LEVELS = GAMES.length * 5
