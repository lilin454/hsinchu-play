import { pick, T, type Lang, type Tri } from '../localization'
import type { Grade } from '../stores/useStore'

const FONT = '"Noto Sans TC","Noto Sans JP","Baloo 2",sans-serif'
const DISPLAY = '"Baloo 2","Noto Sans TC","Noto Sans JP",sans-serif'

async function ready() {
  try {
    await Promise.all([
      document.fonts.load(`800 40px "Noto Sans TC"`),
      document.fonts.load(`800 40px "Noto Sans JP"`),
      document.fonts.load(`800 40px "Baloo 2"`),
    ])
  } catch {
    /* fonts are optional – fallbacks are fine */
  }
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((res) => {
    const i = new Image()
    i.onload = () => res(i)
    i.onerror = () => res(null)
    i.src = src
  })
}

const LOGO = 'assets/yd-logo.png'

const gradeColor: Record<string, [string, string]> = {
  S: ['#ffb82e', '#ff7a2f'],
  A: ['#19b5a5', '#0f8478'],
  B: ['#2ea4e0', '#1676b0'],
  C: ['#7b8da0', '#4a5f73'],
  D: ['#7b8da0', '#4a5f73'],
}

function bg(g: CanvasRenderingContext2D, w: number, h: number) {
  const gr = g.createLinearGradient(0, 0, 0, h)
  gr.addColorStop(0, '#55bff0')
  gr.addColorStop(0.55, '#bfe8fa')
  gr.addColorStop(1, '#fff6e5')
  g.fillStyle = gr
  g.fillRect(0, 0, w, h)
  g.strokeStyle = 'rgba(255,255,255,.75)'
  g.lineWidth = 5
  g.lineCap = 'round'
  for (let i = 0; i < 7; i++) {
    const y = 40 + ((i * 97) % (h * 0.6))
    const x = (i * 211) % w
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x + 120 + (i % 3) * 60, y)
    g.stroke()
  }
}

function rr(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath()
  g.roundRect(x, y, w, h, r)
}

function meatball(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r)
  gr.addColorStop(0, '#f6d6a8')
  gr.addColorStop(0.6, '#e1b383')
  gr.addColorStop(1, '#b9854f')
  g.fillStyle = gr
  g.beginPath()
  g.arc(x, y, r, 0, Math.PI * 2)
  g.fill()
  g.fillStyle = 'rgba(140,90,50,.4)'
  for (let i = 0; i < 26; i++) {
    g.beginPath()
    g.arc(x + Math.cos(i * 2.399) * r * 0.7 * ((i % 5) / 5 + 0.2), y + Math.sin(i * 1.7) * r * 0.65 * ((i % 4) / 4 + 0.25), r * 0.035, 0, Math.PI * 2)
    g.fill()
  }
  g.strokeStyle = '#dbe5ec'
  g.lineWidth = r * 0.06
  g.beginPath()
  g.arc(x, y, r * 1.06, 0, Math.PI * 2)
  g.stroke()
}

async function footer(g: CanvasRenderingContext2D, w: number, h: number, lang: Lang, dark = false) {
  const logo = await loadImage(LOGO)
  const s = 84
  if (logo) {
    g.fillStyle = '#fff'
    rr(g, 36, h - s - 30, s, s, 16)
    g.fill()
    g.drawImage(logo, 40, h - s - 26, s - 8, s - 8)
  }
  g.fillStyle = dark ? '#fff' : '#1f3347'
  g.font = `800 24px ${FONT}`
  g.textAlign = 'left'
  g.fillText(pick(T('風城好好玩 Hsinchu Play!', 'Hsinchu Play!', '新竹を遊ぼう！ Hsinchu Play!'), lang), 36 + s + 18, h - 66)
  g.font = `600 17px ${FONT}`
  g.globalAlpha = 0.75
  g.fillText(pick(T('新竹市青年發展中心', 'Youth Development Center of Hsinchu City', '新竹市青年発展センター'), lang), 36 + s + 18, h - 38)
  g.globalAlpha = 1
  g.textAlign = 'right'
  g.font = `700 17px ${FONT}`
  g.fillText(pick(T('跟著風出發，玩轉新竹！', 'Catch the Wind, Explore Hsinchu!', '風に乗って、新竹を楽しもう！'), lang), w - 40, h - 44)
}

export interface ScoreCardInput {
  lang: Lang
  game: string
  level: string
  score: number
  grade: Grade
  rows: { label: string; value: string }[]
  nickname: string
  win: boolean
}

export async function makeScoreCard(i: ScoreCardInput): Promise<string> {
  await ready()
  const w = 1200
  const h = 630
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')!
  bg(g, w, h)
  g.fillStyle = '#fff'
  rr(g, 40, 40, w - 80, h - 190, 36)
  g.fill()
  g.fillStyle = '#ff7a2f'
  g.font = `800 22px ${DISPLAY}`
  g.textAlign = 'left'
  g.fillText('HSINCHU PLAY!', 80, 100)
  g.fillStyle = '#1f3347'
  g.font = `800 56px ${FONT}`
  g.fillText(i.game, 80, 170)
  g.fillStyle = '#4a5f73'
  g.font = `700 28px ${FONT}`
  g.fillText(i.level, 80, 212)
  // rows
  g.font = `700 26px ${FONT}`
  i.rows.slice(0, 4).forEach((r, k) => {
    g.fillStyle = '#7b8da0'
    g.textAlign = 'left'
    g.fillText(r.label, 80, 280 + k * 44)
    g.fillStyle = '#1f3347'
    g.textAlign = 'right'
    g.fillText(r.value, 690, 280 + k * 44)
  })
  // score + grade
  const [c1, c2] = gradeColor[i.grade] ?? gradeColor.C
  const gr = g.createLinearGradient(780, 90, 1100, 330)
  gr.addColorStop(0, c1)
  gr.addColorStop(1, c2)
  g.fillStyle = gr
  rr(g, 780, 80, 340, 260, 44)
  g.fill()
  g.fillStyle = '#fff'
  g.textAlign = 'center'
  g.font = `800 170px ${DISPLAY}`
  g.fillText(i.grade, 950, 250)
  g.font = `800 36px ${DISPLAY}`
  g.fillText(String(i.score), 950, 312)
  g.fillStyle = '#4a5f73'
  g.font = `700 24px ${FONT}`
  g.fillText(i.nickname ? `${i.nickname}` : '', 950, 380)
  meatball(g, 1060, 470, 38)
  await footer(g, w, h, i.lang)
  return c.toDataURL('image/png')
}

export interface LicenseInput {
  lang: Lang
  nickname: string
  grade: Grade
  score: number
  levels: number
  date: string
}

const LICENSE_TITLE: Record<string, Tri> = {
  S: T('風城貢丸車神', 'Windy City Meatball Legend', '風の街・貢丸ドライブの神'),
  A: T('貢丸駕駛達人', 'Meatball Driving Master', '貢丸ドライビングの達人'),
  B: T('優秀貢丸騎士', 'Skilled Meatball Knight', '優秀な貢丸ナイト'),
  C: T('貢丸見習駕駛', 'Meatball Learner Driver', '貢丸見習いドライバー'),
}

export async function makeLicense(i: LicenseInput): Promise<string> {
  await ready()
  const w = 1200
  const h = 760
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')!
  bg(g, w, h)
  g.fillStyle = '#fffaf0'
  rr(g, 50, 50, w - 100, h - 100, 48)
  g.fill()
  g.strokeStyle = '#ffcb4f'
  g.lineWidth = 8
  rr(g, 62, 62, w - 124, h - 124, 40)
  g.stroke()
  // header band
  const hd = g.createLinearGradient(50, 0, w - 50, 0)
  hd.addColorStop(0, '#2ea4e0')
  hd.addColorStop(1, '#19b5a5')
  g.fillStyle = hd
  g.save()
  rr(g, 50, 50, w - 100, 130, 48)
  g.clip()
  g.fillRect(50, 50, w - 100, 130)
  g.restore()
  g.fillStyle = '#fff'
  g.textAlign = 'left'
  g.font = `800 54px ${FONT}`
  g.fillText(pick(T('貢丸駕照', 'MEATBALL DRIVER LICENCE', '貢丸運転免許証'), i.lang), 100, 128)
  g.font = `700 22px ${DISPLAY}`
  g.fillText('HSINCHU PLAY! · WINDY CITY DRIVING SCHOOL', 100, 160)
  // photo
  g.fillStyle = '#d8f0fc'
  rr(g, 100, 220, 300, 330, 28)
  g.fill()
  meatball(g, 250, 420, 100)
  // helmet rider
  g.fillStyle = '#2ea4e0'
  rr(g, 224, 250, 52, 80, 22)
  g.fill()
  g.fillStyle = '#fad2b4'
  g.beginPath()
  g.arc(250, 245, 30, 0, 7)
  g.fill()
  g.fillStyle = '#ff7a2f'
  g.beginPath()
  g.arc(250, 240, 33, Math.PI, 0)
  g.fill()
  g.fillStyle = '#1c2b3a'
  rr(g, 224, 240, 52, 14, 6)
  g.fill()
  // fields
  const field = (label: string, value: string, y: number) => {
    g.textAlign = 'left'
    g.fillStyle = '#7b8da0'
    g.font = `700 22px ${FONT}`
    g.fillText(label, 450, y)
    g.fillStyle = '#1f3347'
    g.font = `800 40px ${FONT}`
    g.fillText(value, 450, y + 46)
  }
  field(pick(T('駕駛姓名', 'Driver', 'ドライバー名'), i.lang), i.nickname || pick(T('風城探索員', 'Windy City Explorer', '風の街探検隊員'), i.lang), 250)
  field(pick(T('評級頭銜', 'Rank', '称号'), i.lang), pick(LICENSE_TITLE[i.grade] ?? LICENSE_TITLE.C, i.lang), 350)
  field(pick(T('累計分數／通關關卡', 'Score / levels cleared', '合計スコア／クリア数'), i.lang), `${i.score}  /  ${i.levels}`, 450)
  g.fillStyle = '#7b8da0'
  g.font = `700 20px ${FONT}`
  g.fillText(`${pick(T('發證日期', 'Issued', '発行日'), i.lang)}  ${i.date}`, 450, 570)
  // grade seal
  const [c1, c2] = gradeColor[i.grade] ?? gradeColor.C
  const sg = g.createLinearGradient(900, 220, 1100, 420)
  sg.addColorStop(0, c1)
  sg.addColorStop(1, c2)
  g.fillStyle = sg
  g.beginPath()
  g.arc(990, 330, 110, 0, 7)
  g.fill()
  g.fillStyle = '#fff'
  g.textAlign = 'center'
  g.font = `800 130px ${DISPLAY}`
  g.fillText(i.grade, 990, 375)
  await footer(g, w, h + 0, i.lang)
  return c.toDataURL('image/png')
}

export interface AchievementInput {
  lang: Lang
  title: string
  subtitle: string
  color: string
  nickname: string
}

export async function makeAchievementCard(i: AchievementInput): Promise<string> {
  await ready()
  const w = 1200
  const h = 630
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')!
  bg(g, w, h)
  g.fillStyle = '#fff'
  rr(g, 40, 40, w - 80, h - 190, 36)
  g.fill()
  // badge
  g.fillStyle = i.color
  g.beginPath()
  g.arc(250, 270, 130, 0, 7)
  g.fill()
  g.strokeStyle = 'rgba(255,255,255,.8)'
  g.lineWidth = 8
  g.beginPath()
  g.arc(250, 270, 108, 0, 7)
  g.stroke()
  g.fillStyle = '#fff'
  g.beginPath()
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5
    const rad = k % 2 ? 36 : 80
    g.lineTo(250 + Math.cos(a) * rad, 270 + Math.sin(a) * rad)
  }
  g.closePath()
  g.fill()
  g.textAlign = 'left'
  g.fillStyle = '#ff7a2f'
  g.font = `800 22px ${DISPLAY}`
  g.fillText(pick(T('NEW BADGE UNLOCKED', 'NEW BADGE UNLOCKED', 'NEW BADGE UNLOCKED'), i.lang), 440, 150)
  g.fillStyle = '#1f3347'
  g.font = `800 64px ${FONT}`
  g.fillText(i.title, 440, 240)
  g.fillStyle = '#4a5f73'
  g.font = `700 28px ${FONT}`
  wrap(g, i.subtitle, 440, 300, 680, 40)
  if (i.nickname) {
    g.fillStyle = '#1f3347'
    g.font = `800 30px ${FONT}`
    g.fillText(i.nickname, 440, 430)
  }
  await footer(g, w, h, i.lang)
  return c.toDataURL('image/png')
}

function wrap(g: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lh: number) {
  let line = ''
  let yy = y
  for (const ch of text) {
    const test = line + ch
    if (g.measureText(test).width > maxW && line) {
      g.fillText(line, x, yy)
      line = ch
      yy += lh
    } else line = test
  }
  if (line) g.fillText(line, x, yy)
}

export interface CertificateInput {
  lang: Lang
  nickname: string
  cleared: number
  totalLevels: number
  explored: number
  totalPlaces: number
  points: number
  date: string
}

export async function makeCertificate(i: CertificateInput): Promise<string> {
  await ready()
  const w = 1600
  const h = 1130
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')!
  bg(g, w, h)
  g.fillStyle = '#fffdf7'
  rr(g, 60, 60, w - 120, h - 120, 56)
  g.fill()
  g.strokeStyle = '#ffcb4f'
  g.lineWidth = 10
  rr(g, 80, 80, w - 160, h - 160, 44)
  g.stroke()
  g.strokeStyle = '#2ea4e0'
  g.lineWidth = 3
  rr(g, 100, 100, w - 200, h - 200, 34)
  g.stroke()
  g.textAlign = 'center'
  g.fillStyle = '#ff7a2f'
  g.font = `800 30px ${DISPLAY}`
  g.fillText('HSINCHU PLAY! · CERTIFICATE', w / 2, 190)
  g.fillStyle = '#1f3347'
  g.font = `800 92px ${FONT}`
  g.fillText(pick(T('新竹城市探索證書', 'Hsinchu City Explorer Certificate', '新竹まち探検証明書'), i.lang), w / 2, 310)
  meatball(g, w / 2, 450, 70)
  g.fillStyle = '#7b8da0'
  g.font = `700 30px ${FONT}`
  g.fillText(pick(T('茲證明', 'This certifies that', 'ここに証明します'), i.lang), w / 2, 590)
  g.fillStyle = '#1f3347'
  g.font = `800 88px ${FONT}`
  g.fillText(i.nickname || pick(T('風城探索員', 'Windy City Explorer', '風の街探検隊員'), i.lang), w / 2, 690)
  g.fillStyle = '#4a5f73'
  g.font = `600 32px ${FONT}`
  const body = pick(
    T(
      '已完成「風城好好玩」全部遊戲與新竹城市探索任務，用遊戲認識了新竹的風、美食、歷史與海岸風光。',
      'completed every game and exploration mission of Hsinchu Play!, meeting Hsinchu’s wind, food, history and coastline through play.',
      '「新竹を遊ぼう！」のすべてのゲームと探索ミッションを達成し、風・グルメ・歴史・海岸の魅力を遊びながら学びました。',
    ),
    i.lang,
  )
  wrap(g, body, w / 2 - 520, 760, 1040, 46)
  g.textAlign = 'center'
  const stats = [
    [`${i.cleared}/${i.totalLevels}`, pick(T('通關關卡', 'Levels cleared', 'クリア'), i.lang)],
    [`${i.explored}/${i.totalPlaces}`, pick(T('探索景點', 'Places explored', '探索スポット'), i.lang)],
    [String(i.points), pick(T('風城積分', 'Points', 'ポイント'), i.lang)],
  ]
  stats.forEach(([v, l], k) => {
    const x = w / 2 + (k - 1) * 340
    g.fillStyle = '#e6f5fd'
    rr(g, x - 150, 860, 300, 120, 28)
    g.fill()
    g.fillStyle = '#1676b0'
    g.font = `800 52px ${DISPLAY}`
    g.fillText(v, x, 925)
    g.fillStyle = '#4a5f73'
    g.font = `700 22px ${FONT}`
    g.fillText(l, x, 962)
  })
  g.fillStyle = '#7b8da0'
  g.font = `600 22px ${FONT}`
  g.fillText(i.date, w / 2, 1010)
  await footer(g, w, h - 20, i.lang)
  return c.toDataURL('image/png')
}

export function downloadDataUrl(url: string, name: string) {
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
}
