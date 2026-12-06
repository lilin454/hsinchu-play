import { T, type Tri } from '../../localization'
import { audio } from '../common/audio'
import { normKey } from '../common/input'
import { fmtTime, gradeFor, type GameFactory, type GameInstance, type GameOptions } from '../common/types'

/* ---------------------------------------------------------------------------
 * 城隍廟美食大師 — a station-based cooking simulation (Canvas 2D).
 * Five stations (chop / boil / fry / season / plate) each run their own little
 * simulation (heat, doneness, burn, floating, pouring). Orders move through the
 * stations, and the boil / fry stations keep cooking while you work elsewhere.
 * ------------------------------------------------------------------------- */

const W = 1000
const H = 620

type Step = 'chop' | 'boil' | 'fry' | 'season' | 'plate'
type SeasonId = 'salt' | 'pepper' | 'soy' | 'oil' | 'sauce'
type Cook = 'noodle' | 'meatball' | 'stirfry' | 'bawan'

interface Dish {
  id: string
  name: Tri
  cook: Cook
  chop?: { name: Tri; cuts: number; color: string }
  seasons: { id: SeasonId; target: number }[]
  main: { name: Tri; color: string }
}

const DISHES: Record<string, Dish> = {
  noodleSoup: {
    id: 'noodleSoup',
    name: T('米粉湯', 'Rice-noodle soup', 'ビーフンスープ'),
    cook: 'noodle',
    chop: { name: T('芹菜', 'Celery', 'セロリ'), cuts: 5, color: '#6fbf5a' },
    seasons: [{ id: 'salt', target: 3 }, { id: 'pepper', target: 2 }],
    main: { name: T('米粉', 'Noodles', 'ビーフン'), color: '#fff0c0' },
  },
  meatballSoup: {
    id: 'meatballSoup',
    name: T('貢丸湯', 'Meatball soup', '貢丸スープ'),
    cook: 'meatball',
    chop: { name: T('芹菜', 'Celery', 'セロリ'), cuts: 4, color: '#6fbf5a' },
    seasons: [{ id: 'salt', target: 2 }, { id: 'oil', target: 2 }],
    main: { name: T('貢丸', 'Meatballs', '貢丸'), color: '#d9a066' },
  },
  friedNoodle: {
    id: 'friedNoodle',
    name: T('炒米粉', 'Fried rice noodles', '炒めビーフン'),
    cook: 'stirfry',
    chop: { name: T('高麗菜', 'Cabbage', 'キャベツ'), cuts: 6, color: '#a8d98a' },
    seasons: [{ id: 'soy', target: 3 }, { id: 'salt', target: 1 }],
    main: { name: T('炒米粉', 'Fried noodles', '炒めビーフン'), color: '#f2c460' },
  },
  bawan: {
    id: 'bawan',
    name: T('肉圓', 'Bawan', '肉圓（バーワン）'),
    cook: 'bawan',
    seasons: [{ id: 'sauce', target: 3 }],
    main: { name: T('肉圓', 'Bawan', '肉圓'), color: '#e0a36a' },
  },
}

const SEASONING: Record<SeasonId, { name: Tri; color: string; cap: string }> = {
  salt: { name: T('鹽', 'Salt', '塩'), color: '#f4f4f4', cap: '#9fb4c7' },
  pepper: { name: T('白胡椒', 'White pepper', '白コショウ'), color: '#e9e2d0', cap: '#6b5d4a' },
  soy: { name: T('醬油', 'Soy sauce', '醤油'), color: '#5a3320', cap: '#c0392b' },
  oil: { name: T('香油', 'Sesame oil', 'ごま油'), color: '#c98a2b', cap: '#e0a030' },
  sauce: { name: T('甜辣醬', 'Sweet sauce', '甘辛ダレ'), color: '#d1432c', cap: '#f0a090' },
}

interface LevelCfg {
  orders: string[]
  time: number
  concurrent: number
  patience: number
  guides: boolean
  need: number
  hint: Tri
}

const LEVELS: LevelCfg[] = [
  { orders: ['noodleSoup', 'noodleSoup'], time: 260, concurrent: 1, patience: 200, guides: true, need: 2, hint: T('米粉湯：先到「切」切芹菜，再到「煮」煮米粉，接著「調」味，最後「盤」盛碗出餐。', 'Noodle soup: chop celery, boil the noodles, season, then plate. Follow the glowing tabs below.', 'ビーフンスープ：セロリを切る→ビーフンを茹でる→味付け→盛り付け。下の光るタブを順番に。') },
  { orders: ['meatballSoup', 'meatballSoup', 'meatballSoup'], time: 300, concurrent: 1, patience: 200, guides: true, need: 3, hint: T('貢丸煮熟之後會浮起來！浮起來的貢丸才可以撈。', 'Meatballs float when they are cooked! Only scoop the floating ones.', '貢丸は茹で上がると浮いてきます。浮いたものだけをすくおう。') },
  { orders: ['friedNoodle', 'friedNoodle', 'friedNoodle'], time: 320, concurrent: 1, patience: 200, guides: false, need: 3, hint: T('炒米粉要不停翻炒：在鍋子裡畫圓，火太大又不翻炒會燒焦。', 'Keep stirring — draw circles in the pan. High heat without stirring burns the noodles.', '炒めビーフンは混ぜ続けて！鍋の中で円を描こう。強火で放置すると焦げます。') },
  { orders: ['bawan', 'bawan', 'bawan'], time: 320, concurrent: 1, patience: 200, guides: false, need: 3, hint: T('肉圓要用低溫慢炸：油溫保持在綠色區間，太燙外皮焦了裡面還沒熟。', 'Fry bawan slowly: keep the oil in the green zone. Too hot and the skin burns before the inside cooks.', '肉圓は低温でじっくり。油温を緑のゾーンに保とう。熱すぎると皮だけ焦げます。') },
  { orders: [], time: 430, concurrent: 3, patience: 95, guides: false, need: 4, hint: T('尖峰時段！訂單同時進來，煮鍋與炒鍋可以同時開火，邊煮邊處理別張訂單。', 'Rush hour! Orders arrive together — keep the pot and the pan going while you work on other tickets.', 'ピークタイム！注文が同時に来ます。鍋とフライパンを同時に使って効率よく。') },
]

interface Ticket {
  id: number
  dish: Dish
  patience: number
  maxP: number
  born: number
  q: Partial<Record<'chop' | 'cook' | 'season', number>>
  done: Set<Step>
  cuts: number[]
  amt: Partial<Record<SeasonId, number>>
  placed: Partial<Record<'main' | 'garnish', { x: number; y: number }>>
  lost: boolean
}

const create: GameFactory = (o: GameOptions): GameInstance => {
  const { input, cb, level } = o
  const cfg = LEVELS[level - 1] ?? LEVELS[0]
  const L = (tri: Tri) => tri[o.getLang()]
  const canvas = document.createElement('canvas')
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;background:#ffe9c2;'
  o.container.appendChild(canvas)
  const ctx = canvas.getContext('2d')!
  let scale = 1
  let ox = 0
  let oy = 0
  const dpr = Math.min(2, window.devicePixelRatio || 1)

  function resize() {
    const w = Math.max(1, o.container.clientWidth)
    const h = Math.max(1, o.container.clientHeight)
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    scale = Math.min(w / W, h / H)
    ox = (w - W * scale) / 2
    oy = (h - H * scale) / 2
  }
  const ro = new ResizeObserver(resize)
  ro.observe(o.container)
  resize()

  /* ---------------------------------------------------------------- state */
  let t = 0
  let started = false
  let paused = false
  let done = false
  let raf = 0
  let last = performance.now()
  let tickets: Ticket[] = []
  let nextId = 1
  let spawned = 0
  let served = 0
  let lostCount = 0
  let score = 0
  let qSum = 0
  let sel: Ticket | null = null
  let station: Step = 'chop'
  let spawnTimer = 0
  const floaters: { x: number; y: number; text: string; life: number; color: string }[] = []
  let shake = 0
  let hintStep = 0

  const orderPool = ['noodleSoup', 'meatballSoup', 'friedNoodle', 'bawan']
  const rushOrders = (): string[] => {
    const arr: string[] = []
    for (let i = 0; i < 5; i++) arr.push(orderPool[(i * 2 + 1) % 4])
    return arr
  }
  const orders = level === 5 ? rushOrders() : cfg.orders
  const target = orders.length

  function spawn() {
    if (spawned >= target) return
    const dish = DISHES[orders[spawned++]]
    const tk: Ticket = { id: nextId++, dish, patience: cfg.patience, maxP: cfg.patience, born: t, q: {}, done: new Set(), cuts: [], amt: {}, placed: {}, lost: false }
    if (!dish.chop) tk.done.add('chop')
    tickets.push(tk)
    if (!sel) sel = tk
    audio.bell()
  }

  /* ---- station states ---- */
  const boil = {
    owner: null as Ticket | null,
    T: 25,
    f: 0,
    items: [] as { x: number; y: number; d: number; vy: number; out: boolean; ball: boolean; burst: boolean }[],
    scooped: [] as number[],
    bubbles: [] as { x: number; y: number; r: number; v: number }[],
  }
  const fry = {
    owner: null as Ticket | null,
    T: 25,
    f: 0,
    parts: [] as { a: number; r: number; c: number; b: number; hue: number; last: number }[],
    discs: [] as { x: number; y: number; d: number; b: number; out: boolean }[],
    stir: 0,
    ang: 0,
    hasAng: false,
  }
  const pointer = { x: 0, y: 0, down: false, vx: 0, vy: 0, inside: false }
  let drag: { kind: 'tray' | 'main' | 'garnish'; x: number; y: number; moved: number } | null = null
  let pouring: SeasonId | null = null
  let knife = { y: 0, t: 0 }
  let spaceHeld = false
  let lastHud = 0
  const PX = { x: 330, y: 250, w: 340, h: 220 } // pot rectangle
  const PAN = { x: 500, y: 365, rx: 165, ry: 95 }

  /* --------------------------------------------------------------- helpers */
  const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
  const rr = (x: number, y: number, w: number, h: number, r: number) => {
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, r)
  }
  const text = (s: string, x: number, y: number, size = 18, color = '#1f3347', align: CanvasTextAlign = 'left', weight = 700) => {
    ctx.font = `${weight} ${size}px "Noto Sans TC","Noto Sans JP",sans-serif`
    ctx.fillStyle = color
    ctx.textAlign = align
    ctx.textBaseline = 'middle'
    ctx.fillText(s, x, y)
  }
  const float = (x: number, y: number, s: string, color = '#ff7a2f') => floaters.push({ x, y, text: s, life: 1.2, color })

  interface Btn {
    x: number
    y: number
    w: number
    h: number
    label: string
    on: () => void
    enabled?: boolean
    color?: string
  }
  let buttons: Btn[] = []
  const button = (b: Btn) => {
    buttons.push(b)
    const en = b.enabled !== false
    const hover = en && pointer.x > b.x && pointer.x < b.x + b.w && pointer.y > b.y && pointer.y < b.y + b.h
    ctx.save()
    ctx.shadowColor = 'rgba(31,51,71,0.25)'
    ctx.shadowBlur = hover ? 12 : 6
    ctx.shadowOffsetY = 3
    ctx.fillStyle = en ? b.color ?? '#ff7a2f' : '#cfd6dc'
    rr(b.x, b.y, b.w, b.h, 14)
    ctx.fill()
    ctx.restore()
    text(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, 17, '#fff', 'center', 800)
  }

  const needsStep = (tk: Ticket, s: Step) => {
    const d = tk.dish
    if (s === 'chop') return !!d.chop && !tk.done.has('chop')
    if (s === 'boil') return (d.cook === 'noodle' || d.cook === 'meatball') && !tk.done.has('boil')
    if (s === 'fry') return (d.cook === 'stirfry' || d.cook === 'bawan') && !tk.done.has('fry')
    if (s === 'season') return !tk.done.has('season')
    return !tk.done.has('plate')
  }
  const cookStep = (tk: Ticket): Step => (tk.dish.cook === 'noodle' || tk.dish.cook === 'meatball' ? 'boil' : 'fry')
  const canDo = (tk: Ticket, s: Step) => {
    if (!needsStep(tk, s)) return false
    if (s === 'season') return tk.done.has(cookStep(tk))
    if (s === 'plate') return tk.done.has('season') && tk.done.has('chop')
    return true
  }
  const nextStep = (tk: Ticket): Step | null => {
    for (const s of ['chop', 'boil', 'fry', 'season', 'plate'] as Step[]) if (canDo(tk, s)) return s
    return null
  }

  /* ----------------------------------------------------------- station ops */
  function chopAt(x: number) {
    if (!sel || !canDo(sel, 'chop') || !sel.dish.chop) return
    const x0 = 160
    const len = 680
    const p = clamp(x - x0, 4, len - 4)
    if (sel.cuts.some((c) => Math.abs(c - p) < 20)) return
    sel.cuts.push(p)
    sel.cuts.sort((a, b) => a - b)
    knife.t = 0.18
    audio.chop()
    shake = 2
    const need = sel.dish.chop.cuts
    if (sel.cuts.length >= need) {
      const ideal = Array.from({ length: need }, (_, i) => ((i + 1) / (need + 1)) * len)
      let err = 0
      sel.cuts.forEach((c, i) => (err += Math.abs(c - ideal[i])))
      err /= need
      const q = clamp(1 - err / ((len / (need + 1)) * 0.55), 0.15, 1)
      sel.q.chop = q
      sel.done.add('chop')
      audio.ding()
      float(500, 300, `${Math.round(q * 100)}%`, '#19b5a5')
      cb.hint(q > 0.8 ? T('刀工漂亮！', 'Great knife work!', '見事な包丁さばき！') : T('切得不太平均，下次試著等距下刀。', 'Uneven pieces — try cutting at equal gaps next time.', '大きさがバラバラ。次は等間隔で切ろう。'))
    }
  }

  function addToPot() {
    if (!sel || !canDo(sel, 'boil')) return
    if (boil.owner && boil.owner !== sel) {
      cb.hint(T('這鍋正在煮別張訂單的東西。', 'The pot is busy with another order.', '鍋は別の注文で使用中です。'))
      return
    }
    if (boil.items.length) return
    boil.owner = sel
    boil.scooped = []
    if (sel.dish.cook === 'noodle') boil.items.push({ x: 500, y: 330, d: 0, vy: 0, out: false, ball: false, burst: false })
    else for (let i = 0; i < 4; i++) boil.items.push({ x: 430 + i * 45, y: 410 + (i % 2) * 14, d: 0, vy: 0, out: false, ball: true, burst: false })
    audio.splash()
    float(500, 300, T('下鍋！', 'In!', '投入！')[o.getLang()], '#2ea4e0')
  }
  function scoopNoodle() {
    const it = boil.items[0]
    if (!it || it.out || !boil.owner || boil.owner.dish.cook !== 'noodle') return
    it.out = true
    const q = doneQuality(it.d)
    finishBoil(q, it.d)
  }
  function scoopBall(i: number) {
    const it = boil.items[i]
    if (!it || it.out) return
    it.out = true
    boil.scooped.push(doneQuality(it.burst ? 1.6 : it.d))
    audio.splash()
    if (boil.items.every((b) => b.out)) finishBoil(boil.scooped.reduce((a, b) => a + b, 0) / boil.scooped.length, 1)
  }
  function doneQuality(d: number) {
    if (d < 0.85) return clamp(Math.pow(d / 0.85, 2) * 0.9, 0.05, 0.9)
    if (d <= 1.12) return 1
    return clamp(1 - (d - 1.12) * 1.8, 0.1, 1)
  }
  function finishBoil(q: number, d: number) {
    const tk = boil.owner
    if (!tk) return
    tk.q.cook = q
    tk.done.add('boil')
    audio.ding()
    float(500, 300, `${Math.round(q * 100)}%`, q > 0.8 ? '#19b5a5' : '#ff7a2f')
    cb.hint(d < 0.85 ? T('太早撈起，口感偏生。', 'Scooped too early — still raw inside.', '早すぎ。まだ生っぽいです。') : q > 0.85 ? T('火候剛剛好！', 'Perfectly cooked!', 'ちょうど良い茹で加減！') : T('煮過頭了，口感偏爛。', 'Overcooked — a bit mushy.', '茹ですぎで柔らかすぎます。'))
    boil.items = []
    boil.owner = null
  }
  function dumpPot() {
    boil.items = []
    boil.owner = null
    audio.splash()
  }

  function addToPan() {
    if (!sel || !canDo(sel, 'fry')) return
    if (fry.owner && fry.owner !== sel) {
      cb.hint(T('這鍋正在煮別張訂單的東西。', 'The pan is busy with another order.', 'フライパンは別の注文で使用中です。'))
      return
    }
    if (fry.parts.length || fry.discs.length) return
    fry.owner = sel
    if (sel.dish.cook === 'stirfry') {
      for (let i = 0; i < 46; i++) fry.parts.push({ a: Math.random() * 6.28, r: Math.sqrt(Math.random()) * 130, c: 0, b: 0, hue: Math.random(), last: t })
    } else {
      for (let i = 0; i < 3; i++) fry.discs.push({ x: 420 + i * 80, y: 380 + (i === 1 ? -14 : 8), d: 0, b: 0, out: false })
    }
    audio.splash()
  }
  function outPan() {
    const tk = fry.owner
    if (!tk || !fry.parts.length) return
    const n = fry.parts.length
    const cooked = fry.parts.reduce((a, p) => a + Math.min(p.c, 1), 0) / n
    const mean = fry.parts.reduce((a, p) => a + p.c, 0) / n
    const burnt = fry.parts.reduce((a, p) => a + clamp(p.b * 2.2, 0, 1), 0) / n
    const q = clamp(cooked * (1 - 0.95 * burnt) - Math.max(0, mean - 1.2) * 0.4, 0.05, 1)
    tk.q.cook = q
    tk.done.add('fry')
    fry.parts = []
    fry.owner = null
    audio.ding()
    float(500, 300, `${Math.round(q * 100)}%`, q > 0.8 ? '#19b5a5' : '#ff7a2f')
    cb.hint(burnt > 0.25 ? T('有些燒焦了——要多翻炒、火小一點。', 'Some of it burnt — stir more and lower the heat.', '焦げた部分あり。もっと混ぜて火を弱めよう。') : cooked < 0.8 ? T('還不夠熟，再炒一下。', 'Not quite done — fry a little longer.', 'まだ火が通っていません。') : T('炒得香噴噴！', 'Fragrant and golden!', '香ばしく仕上がりました！'))
  }
  function scoopDisc(i: number) {
    const dsc = fry.discs[i]
    if (!dsc || dsc.out) return
    dsc.out = true
    audio.splash()
    if (fry.discs.every((x) => x.out)) {
      const tk = fry.owner!
      const q = fry.discs.reduce((a, x) => a + clamp(doneQuality(x.d) * (1 - clamp(x.b * 1.6, 0, 0.8)), 0.05, 1), 0) / fry.discs.length
      tk.q.cook = q
      tk.done.add('fry')
      fry.discs = []
      fry.owner = null
      audio.ding()
      float(500, 300, `${Math.round(q * 100)}%`, q > 0.8 ? '#19b5a5' : '#ff7a2f')
    }
  }

  function finishSeason() {
    if (!sel || !canDo(sel, 'season')) return
    let q = 0
    for (const s of sel.dish.seasons) q += 1 - clamp(Math.abs((sel.amt[s.id] ?? 0) - s.target) / 2.2, 0, 1)
    q /= sel.dish.seasons.length
    for (const id of Object.keys(sel.amt) as SeasonId[]) if (!sel.dish.seasons.some((s) => s.id === id) && (sel.amt[id] ?? 0) > 0.6) q -= 0.2
    q = clamp(q, 0.05, 1)
    sel.q.season = q
    sel.done.add('season')
    audio.ding()
    float(500, 300, `${Math.round(q * 100)}%`, q > 0.8 ? '#19b5a5' : '#ff7a2f')
  }

  function serve() {
    if (!sel || !sel.done.has('chop') || !sel.done.has('season')) return
    if (!sel.placed.main || (sel.dish.chop && !sel.placed.garnish)) return
    const tk = sel
    const parts = [tk.q.cook ?? 0.5, tk.q.season ?? 0.5]
    if (tk.dish.chop) parts.push(tk.q.chop ?? 0.5)
    let base = parts.reduce((a, b) => a + b, 0) / parts.length
    const dist = (p?: { x: number; y: number }) => (p ? Math.hypot(p.x - 560, p.y - 395) : 90)
    const pres = clamp(1 - ((dist(tk.placed.main) + (tk.dish.chop ? dist(tk.placed.garnish) : 0)) / (tk.dish.chop ? 2 : 1)) / 140, 0.55, 1)
    base = base * 0.9 + pres * 0.1
    const bonus = Math.round(30 * clamp(tk.patience / tk.maxP, 0, 1))
    const pts = Math.round(100 * base) + bonus
    score += pts
    qSum += base
    served++
    tk.done.add('plate')
    audio.coin()
    float(500, 250, `+${pts}`, '#ff7a2f')
    cb.banner(T(`出餐！${Math.round(base * 100)} 分`, `Served! ${Math.round(base * 100)}%`, `提供！${Math.round(base * 100)}点`), 1000)
    tickets = tickets.filter((x) => x !== tk)
    sel = tickets[0] ?? null
    if (served + lostCount >= target) finishGame()
    else if (level !== 5 && tickets.length === 0) spawnTimer = 1.2
  }

  function finishGame() {
    if (done) return
    done = true
    audio.stopAllLoops()
    const avgQ = served ? qSum / served : 0
    const win = served >= cfg.need
    const remain = Math.max(0, cfg.time - t)
    const timeB = win ? Math.round((remain / cfg.time) * 150) : 0
    const total = score + timeB
    const maxP = target * 130 + 150
    cb.finish({
      win,
      score: total,
      grade: win ? gradeFor(total / maxP, [0.74, 0.56, 0.4]) : 'D',
      failReason: win ? undefined : lostCount > 0 ? T('客人等太久離開了。', 'Customers left waiting too long.', 'お客さんが待ちきれず帰ってしまいました。') : T('時間到了！', 'Time is up!', 'タイムアップ！'),
      rows: [
        { label: T('完成訂單', 'Orders served', '提供した注文'), value: `${served}/${target}` },
        { label: T('平均品質', 'Average quality', '平均品質'), value: `${Math.round(avgQ * 100)}%` },
        { label: T('離開的客人', 'Customers lost', '帰ったお客さん'), value: String(lostCount) },
        { label: T('剩餘時間', 'Time left', '残り時間'), value: fmtTime(remain) },
      ],
    })
  }

  /* ---------------------------------------------------------------- input */
  const toLocal = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect()
    return { x: (e.clientX - r.left - ox) / scale, y: (e.clientY - r.top - oy) / scale }
  }
  const inRect = (x: number, y: number, r: { x: number; y: number; w: number; h: number }) => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h

  function onDown(e: PointerEvent) {
    if (!started || paused || done) return
    const p = toLocal(e)
    pointer.x = p.x
    pointer.y = p.y
    pointer.down = true
    canvas.setPointerCapture(e.pointerId)
    audio.unlock()
    // buttons first
    for (let i = buttons.length - 1; i >= 0; i--) {
      const b = buttons[i]
      if (b.enabled !== false && p.x > b.x && p.x < b.x + b.w && p.y > b.y && p.y < b.y + b.h) {
        b.on()
        return
      }
    }
    // tabs / tickets are buttons too; stations below
    if (station === 'chop' && p.y > 285 && p.y < 380 && p.x > 150 && p.x < 850) chopAt(p.x)
    if (station === 'boil') {
      if (p.x < 300 && p.y > 330 && p.y < 500) drag = { kind: 'tray', x: p.x, y: p.y, moved: 0 }
      if (boil.owner && boil.owner.dish.cook === 'meatball') {
        boil.items.forEach((it, i) => {
          if (!it.out && Math.hypot(p.x - it.x, p.y - it.y) < 30) {
            if (it.d < 0.85 && !it.burst) cb.hint(T('還沒浮起來，表示還沒熟！', 'Not floating yet — not cooked!', 'まだ浮いていません。生焼けです！'))
            scoopBall(i)
          }
        })
      }
      if (boil.owner && boil.owner.dish.cook === 'noodle' && inRect(p.x, p.y, PX)) scoopNoodle()
    }
    if (station === 'fry') {
      if (p.x < 300 && p.y > 330 && p.y < 500) drag = { kind: 'tray', x: p.x, y: p.y, moved: 0 }
      fry.discs.forEach((d, i) => {
        if (!d.out && Math.hypot(p.x - d.x, p.y - d.y) < 38) scoopDisc(i)
      })
    }
    if (station === 'season' && sel && canDo(sel, 'season')) {
      const ids = Object.keys(SEASONING) as SeasonId[]
      ids.forEach((id, i) => {
        const bx = 170 + i * 165
        if (p.x > bx - 40 && p.x < bx + 40 && p.y > 185 && p.y < 330) pouring = id
      })
    }
    if (station === 'plate' && sel && canDo(sel, 'plate')) {
      if (inRect(p.x, p.y, { x: 90, y: 230, w: 220, h: 80 }) && !sel.placed.main) drag = { kind: 'main', x: p.x, y: p.y, moved: 0 }
      if (sel.dish.chop && inRect(p.x, p.y, { x: 90, y: 350, w: 220, h: 80 }) && !sel.placed.garnish) drag = { kind: 'garnish', x: p.x, y: p.y, moved: 0 }
    }
  }
  function onMove(e: PointerEvent) {
    const p = toLocal(e)
    pointer.vx = p.x - pointer.x
    pointer.vy = p.y - pointer.y
    pointer.x = p.x
    pointer.y = p.y
    if (drag) {
      drag.moved += Math.hypot(pointer.vx, pointer.vy)
      drag.x = p.x
      drag.y = p.y
    }
    // stir-fry swirling
    if (station === 'fry' && fry.parts.length && started && !paused) {
      const dx = p.x - PAN.x
      const dy = (p.y - PAN.y) / (PAN.ry / PAN.rx)
      const rad = Math.hypot(dx, dy)
      if (rad > 25 && rad < PAN.rx + 20) {
        const ang = Math.atan2(dy, dx)
        if (fry.hasAng) {
          let da = ang - fry.ang
          while (da > Math.PI) da -= Math.PI * 2
          while (da < -Math.PI) da += Math.PI * 2
          fry.stir = clamp(fry.stir + Math.abs(da) * 0.22, 0, 1)
          // swirl particles near the spatula
          for (const q of fry.parts) {
            const qx = Math.cos(q.a) * q.r
            const qy = Math.sin(q.a) * q.r
            if (Math.hypot(qx - dx, qy - dy) < 90) {
              q.a += da * 0.9
              q.last = t
              q.r = clamp(q.r + (Math.random() - 0.5) * 8, 8, 140)
            }
          }
        }
        fry.ang = ang
        fry.hasAng = true
      } else fry.hasAng = false
    }
  }
  function onUp() {
    pointer.down = false
    pouring = null
    fry.hasAng = false
    if (drag) {
      const d = drag
      drag = null
      if (d.kind === 'tray') {
        if (station === 'boil' && (d.moved < 8 || inRect(d.x, d.y, PX))) addToPot()
        if (station === 'fry' && (d.moved < 8 || Math.hypot(d.x - PAN.x, (d.y - PAN.y) * 1.6) < PAN.rx + 30)) addToPan()
      } else if (sel && Math.hypot(d.x - 560, d.y - 395) < 170) sel.placed[d.kind] = { x: d.x, y: d.y }
      else if (sel && d.moved < 8) sel.placed[d.kind] = { x: 560 + (d.kind === 'main' ? -10 : 20), y: 395 + (d.kind === 'main' ? 10 : -25) }
    }
  }
  const keydown = (e: KeyboardEvent) => {
    if (!started || paused || done) return
    const nk = normKey(e)
    if (nk === ' ') {
      spaceHeld = true
      e.preventDefault()
    }
    const n = Number(nk)
    if (n >= 1 && n <= 5) station = (['chop', 'boil', 'fry', 'season', 'plate'] as Step[])[n - 1]
  }
  const keyup = (e: KeyboardEvent) => {
    if (normKey(e) === ' ') spaceHeld = false
  }
  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('pointerup', onUp)
  canvas.addEventListener('pointercancel', onUp)
  window.addEventListener('keydown', keydown)
  window.addEventListener('keyup', keyup)

  /* ------------------------------------------------------------ simulation */
  function sim(dt: number) {
    t += dt
    // customers / orders
    if (level === 5) {
      spawnTimer -= dt
      if (tickets.length < cfg.concurrent && spawned < target && spawnTimer <= 0) {
        spawn()
        spawnTimer = 16
      }
    } else if (!tickets.length && spawned < target) {
      spawnTimer -= dt
      if (spawnTimer <= 0) spawn()
    }
    for (const tk of [...tickets]) {
      tk.patience -= dt * (level === 5 ? 1 : 0.35)
      if (tk.patience <= 0 && level === 5 && !tk.lost) {
        tk.lost = true
        lostCount++
        tickets = tickets.filter((x) => x !== tk)
        if (boil.owner === tk) dumpPot()
        if (fry.owner === tk) {
          fry.parts = []
          fry.discs = []
          fry.owner = null
        }
        if (sel === tk) sel = tickets[0] ?? null
        audio.wrong()
        cb.banner(T('客人氣走了…', 'A customer left…', 'お客さんが帰ってしまった…'), 1100)
        if (served + lostCount >= target) finishGame()
      } else tk.patience = Math.max(tk.patience, 0)
    }
    // ----- boil
    const fB = spaceHeld && station === 'boil' ? 1 : boil.f
    const eqB = 25 + 105 * fB * 1.25
    boil.T += (Math.min(eqB, 101) - boil.T) * (fB > 0 ? 0.22 : 0.05) * dt * 1.0
    boil.T = clamp(boil.T, 20, 100)
    for (const it of boil.items) {
      if (it.out) continue
      const rate = clamp((boil.T - 72) / 26, 0, 1)
      it.d += rate * 0.075 * dt
      if (it.ball) {
        const floatY = PX.y + 70
        if (it.d >= 0.85) it.vy += (floatY - it.y) * 3.4 * dt - it.vy * 2 * dt
        else it.vy += (430 - it.y) * 2 * dt - it.vy * 3 * dt
        it.y += it.vy * dt * 14
        it.x += Math.sin(t * 2 + it.x) * 4 * dt
        if (it.d > 1.6) it.burst = true
      }
    }
    if (boil.items.some((i) => !i.out) && boil.T > 80 && Math.random() < dt * (boil.T - 70) * 0.8) boil.bubbles.push({ x: PX.x + 30 + Math.random() * (PX.w - 60), y: PX.y + PX.h - 30, r: 3 + Math.random() * 5, v: 40 + Math.random() * 40 })
    if (boil.owner === null && boil.T > 80 && Math.random() < dt * 8) boil.bubbles.push({ x: PX.x + 30 + Math.random() * (PX.w - 60), y: PX.y + PX.h - 30, r: 3 + Math.random() * 5, v: 40 + Math.random() * 40 })
    for (let i = boil.bubbles.length - 1; i >= 0; i--) {
      const b = boil.bubbles[i]
      b.y -= b.v * dt
      if (b.y < PX.y + 60) boil.bubbles.splice(i, 1)
    }
    // ----- fry
    const fF = spaceHeld && station === 'fry' ? 1 : fry.f
    const deep = fry.owner ? fry.owner.dish.cook === 'bawan' : sel?.dish.cook === 'bawan'
    const eqF = deep ? 25 + 170 * fF : 25 + 280 * fF
    fry.T += (eqF - fry.T) * (deep ? 0.25 : 0.35) * dt
    fry.stir = Math.max(0, fry.stir - dt * 0.5)
    for (const p of fry.parts) {
      const contact = clamp((t - p.last) / 5, 0.12, 1)
      p.c += clamp((fry.T - 90) / 150, 0, 1) * (0.35 + 0.65 * contact) * 0.15 * dt
      p.b += clamp((fry.T - 185) / 70, 0, 1) * contact * 0.13 * dt
    }
    for (const d of fry.discs) {
      if (d.out) continue
      d.d += clamp((fry.T - 95) / 45, 0, 1.3) * 0.07 * dt
      d.b += clamp((fry.T - 150) / 30, 0, 1.5) * 0.11 * dt
    }
    // sizzle sound while something is frying
    const sizz = fry.parts.length || fry.discs.length ? clamp((fry.T - 80) / 150, 0, 1) : 0
    if (sizz > 0.05) {
      audio.startSizzle()
      audio.setSizzle(sizz)
    } else audio.stopSizzle()
    // ----- pouring
    if (pouring && sel && canDo(sel, 'season')) {
      sel.amt[pouring] = (sel.amt[pouring] ?? 0) + 2.1 * dt
      if (Math.random() < dt * 12) audio.pour()
    }
    // knife animation
    knife.t = Math.max(0, knife.t - dt)
    shake = Math.max(0, shake - dt * 12)
    for (let i = floaters.length - 1; i >= 0; i--) {
      floaters[i].life -= dt
      floaters[i].y -= 30 * dt
      if (floaters[i].life <= 0) floaters.splice(i, 1)
    }
    // auto-advance selected station after finishing a step, once
    if (sel) {
      const ns = nextStep(sel)
      if (ns && hintStep !== sel.id * 10 + ['chop', 'boil', 'fry', 'season', 'plate'].indexOf(ns) && ns !== station && station !== 'plate') {
        // do not yank the player around: only gently highlight (handled in drawing)
      }
    }
    // keyboard gas
    if (input.pressed('up') || input.pressed('down')) {
      const dv = input.pressed('up') ? 0.25 : -0.25
      if (station === 'boil') boil.f = clamp(boil.f + dv, 0, 1)
      else if (station === 'fry') fry.f = clamp(fry.f + dv, 0, 1)
    }
    if (t >= cfg.time) {
      finishGame()
    }
  }

  /* --------------------------------------------------------------- drawing */
  function drawBackground() {
    const g = ctx.createLinearGradient(0, 0, 0, H)
    g.addColorStop(0, '#fff3d6')
    g.addColorStop(1, '#ffe2b0')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
    // tile wall
    ctx.fillStyle = 'rgba(255,255,255,0.45)'
    for (let y = 0; y < 150; y += 38) for (let x = (y / 38) % 2 ? 0 : -30; x < W; x += 60) ctx.fillRect(x + 2, y + 2, 56, 34)
    // awning stripes (like a night-market stall)
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = i % 2 ? '#ff7a2f' : '#fff6e5'
      ctx.beginPath()
      ctx.moveTo(i * 72, 0)
      ctx.lineTo(i * 72 + 72, 0)
      ctx.lineTo(i * 72 + 72, 22)
      ctx.arc(i * 72 + 36, 22, 36, 0, Math.PI)
      ctx.closePath()
      ctx.fill()
    }
  }

  function drawTickets() {
    const w = 236
    tickets.forEach((tk, i) => {
      const x = 14 + i * (w + 8)
      const y = 62
      const active = tk === sel
      ctx.save()
      ctx.shadowColor = 'rgba(31,51,71,0.25)'
      ctx.shadowBlur = active ? 14 : 6
      ctx.shadowOffsetY = 3
      ctx.fillStyle = active ? '#fffdf6' : '#fff6e5'
      rr(x, y, w, 78, 14)
      ctx.fill()
      ctx.restore()
      if (active) {
        ctx.strokeStyle = '#ff7a2f'
        ctx.lineWidth = 4
        rr(x, y, w, 78, 14)
        ctx.stroke()
      }
      buttons.push({ x, y, w, h: 78, label: '', on: () => (sel = tk) })
      text(`#${tk.id} ${L(tk.dish.name)}`, x + 14, y + 20, 18, '#1f3347')
      // step chips
      const steps: [Step, string][] = [['chop', '切'], [cookStep(tk), tk.dish.cook === 'noodle' || tk.dish.cook === 'meatball' ? '煮' : '炒'], ['season', '調'], ['plate', '盤']]
      let sx = x + 14
      steps.forEach(([s, lab], k) => {
        if (s === 'chop' && !tk.dish.chop) return
        const d = tk.done.has(s)
        ctx.fillStyle = d ? '#19b5a5' : canDo(tk, s) ? '#ffcb4f' : '#d5dde3'
        ctx.beginPath()
        ctx.arc(sx + 12, y + 46, 12, 0, Math.PI * 2)
        ctx.fill()
        text(lab, sx + 12, y + 47, 14, d ? '#fff' : '#1f3347', 'center', 800)
        sx += 32 + (k === 3 ? 0 : 0)
      })
      // patience bar
      const pr = clamp(tk.patience / tk.maxP, 0, 1)
      ctx.fillStyle = '#e6edf1'
      rr(x + 14, y + 64, w - 28, 8, 4)
      ctx.fill()
      ctx.fillStyle = pr > 0.5 ? '#19b5a5' : pr > 0.25 ? '#ffcb4f' : '#e5533d'
      rr(x + 14, y + 64, (w - 28) * pr, 8, 4)
      ctx.fill()
    })
    if (!tickets.length) text(L(T('等待客人點餐…', 'Waiting for the next customer…', '次のお客さんを待っています…')), 24, 100, 20, '#9a6b3a')
  }

  function drawTabs() {
    const tabs: { s: Step; name: Tri; icon: string }[] = [
      { s: 'chop', name: T('切菜', 'Chop', '切る'), icon: '🔪' },
      { s: 'boil', name: T('煮鍋', 'Boil', '茹でる'), icon: '♨' },
      { s: 'fry', name: T('炒鍋', 'Fry', '炒める'), icon: '◉' },
      { s: 'season', name: T('調味', 'Season', '味付け'), icon: '✦' },
      { s: 'plate', name: T('盛盤', 'Plate', '盛付け'), icon: '◍' },
    ]
    const ns = sel ? nextStep(sel) : null
    tabs.forEach((tb, i) => {
      const x = 14 + i * 195
      const y = 552
      const on = station === tb.s
      const glow = ns === tb.s
      ctx.save()
      ctx.shadowColor = 'rgba(31,51,71,0.25)'
      ctx.shadowBlur = 8
      ctx.shadowOffsetY = 3
      ctx.fillStyle = on ? '#1f3347' : '#fffdf6'
      rr(x, y, 186, 56, 16)
      ctx.fill()
      ctx.restore()
      if (glow && !on) {
        ctx.strokeStyle = `rgba(255,122,47,${0.5 + 0.4 * Math.sin(t * 6)})`
        ctx.lineWidth = 4
        rr(x, y, 186, 56, 16)
        ctx.stroke()
      }
      text(`${i + 1}  ${L(tb.name)}`, x + 22, y + 29, 20, on ? '#fff' : '#1f3347', 'left', 800)
      // activity indicator
      const busy = (tb.s === 'boil' && boil.owner) || (tb.s === 'fry' && fry.owner)
      if (busy) {
        const warn = tb.s === 'boil' ? boil.items.some((i) => i.d > 1.1 && !i.out) : fry.parts.some((p) => p.b > 0.25) || fry.discs.some((d) => d.d > 1.1 || d.b > 0.3)
        ctx.fillStyle = warn ? '#e5533d' : '#19b5a5'
        ctx.beginPath()
        ctx.arc(x + 160, y + 28, 9 + (warn ? Math.sin(t * 10) * 2 : 0), 0, Math.PI * 2)
        ctx.fill()
      }
      buttons.push({ x, y, w: 186, h: 56, label: '', on: () => (station = tb.s) })
    })
  }

  function stageCard() {
    ctx.save()
    ctx.shadowColor = 'rgba(31,51,71,0.2)'
    ctx.shadowBlur = 18
    ctx.shadowOffsetY = 6
    ctx.fillStyle = '#fffdf6'
    rr(14, 150, 972, 390, 26)
    ctx.fill()
    ctx.restore()
  }

  function flame(cx: number, y: number, w: number, f: number) {
    if (f <= 0.02) {
      ctx.fillStyle = '#9aa7b2'
      for (let i = 0; i < 6; i++) ctx.fillRect(cx - w / 2 + (i * w) / 5.5, y, 8, 6)
      return
    }
    const n = 7
    for (let i = 0; i < n; i++) {
      const x = cx - w / 2 + ((i + 0.5) * w) / n
      const h = (18 + 46 * f) * (0.8 + 0.3 * Math.sin(t * 14 + i * 2))
      const g = ctx.createLinearGradient(0, y, 0, y - h)
      g.addColorStop(0, '#3a7bff')
      g.addColorStop(0.25, '#ffd24d')
      g.addColorStop(1, 'rgba(255,90,30,0.0)')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.moveTo(x - 9, y)
      ctx.quadraticCurveTo(x - 6, y - h * 0.6, x + Math.sin(t * 10 + i) * 4, y - h)
      ctx.quadraticCurveTo(x + 6, y - h * 0.6, x + 9, y)
      ctx.fill()
    }
  }

  function gasControl(x: number, y: number, get: () => number, set: (v: number) => void, label: Tri) {
    const f = get()
    text(L(label), x, y - 26, 16, '#9a6b3a', 'center')
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = f >= (i + 1) * 0.25 - 0.01 ? ['#ffd24d', '#ffb02e', '#ff7a2f', '#e5533d'][i] : '#e6edf1'
      rr(x - 22, y + 48 - i * 20, 44, 14, 6)
      ctx.fill()
    }
    button({ x: x - 34, y: y - 8 - 90, w: 68, h: 34, label: '＋', on: () => set(clamp(get() + 0.25, 0, 1)), color: '#ff7a2f' })
    button({ x: x - 34, y: y + 70, w: 68, h: 34, label: '－', on: () => set(clamp(get() - 0.25, 0, 1)), color: '#2ea4e0' })
  }

  function drawChop() {
    text(L(T('切菜板', 'Chopping board', 'まな板')), 40, 178, 22, '#1f3347', 'left', 800)
    const tk = sel
    // board
    const g = ctx.createLinearGradient(0, 230, 0, 450)
    g.addColorStop(0, '#e6bf8a')
    g.addColorStop(1, '#d1a064')
    ctx.fillStyle = g
    rr(120, 240, 760, 210, 24)
    ctx.fill()
    ctx.strokeStyle = 'rgba(120,80,40,0.25)'
    ctx.lineWidth = 2
    for (let i = 0; i < 6; i++) {
      ctx.beginPath()
      ctx.moveTo(140, 262 + i * 32)
      ctx.lineTo(860, 262 + i * 32 + (i % 2 ? 4 : -4))
      ctx.stroke()
    }
    if (!tk) {
      text(L(T('先選一張訂單', 'Select an order first', '先に注文を選んでください')), 500, 345, 24, '#fff', 'center')
      return
    }
    if (!tk.dish.chop) {
      text(L(T('這道菜不需要切菜', 'This dish needs no chopping', 'この料理は切る作業がありません')), 500, 345, 24, '#fff', 'center')
      return
    }
    const ch = tk.dish.chop
    const x0 = 160
    const len = 680
    const done = tk.done.has('chop')
    if (cfg.guides && !done) {
      ctx.setLineDash([6, 6])
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'
      ctx.lineWidth = 2
      for (let i = 1; i <= ch.cuts; i++) {
        const gx = x0 + (i / (ch.cuts + 1)) * len
        ctx.beginPath()
        ctx.moveTo(gx, 270)
        ctx.lineTo(gx, 395)
        ctx.stroke()
      }
      ctx.setLineDash([])
    }
    // ingredient pieces
    const cuts = [0, ...tk.cuts, len]
    for (let i = 0; i < cuts.length - 1; i++) {
      const a = cuts[i]
      const b = cuts[i + 1]
      const gap = (i - (cuts.length - 2) / 2) * (done ? 8 : 3.2)
      const px = x0 + a + gap + 2
      const pw = b - a - 4
      const grad = ctx.createLinearGradient(0, 300, 0, 360)
      grad.addColorStop(0, ch.color)
      grad.addColorStop(1, '#4d8f3d')
      ctx.fillStyle = grad
      rr(px, 305, pw, 52, 18)
      ctx.fill()
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'
      ctx.lineWidth = 2
      for (let k = 0; k < 3; k++) {
        ctx.beginPath()
        ctx.moveTo(px + 8, 320 + k * 14)
        ctx.lineTo(px + pw - 8, 320 + k * 14)
        ctx.stroke()
      }
    }
    text(done ? L(T('完成！刀工品質', 'Done! Cut quality', '完了！カットの品質')) + ` ${Math.round((tk.q.chop ?? 0) * 100)}%` : `${L(ch.name)}：${tk.cuts.length}/${ch.cuts} ${L(T('刀 — 點擊食材下刀，距離越平均越好', 'cuts — click the vegetable to cut; equal gaps score best', '回 — 野菜をクリックして切る。等間隔が高得点'))}`, 500, 205, 20, '#1f3347', 'center')
    // knife follows the pointer
    if (!done && pointer.x > 120 && pointer.x < 880 && pointer.y > 230 && pointer.y < 470) {
      const dropY = knife.t > 0 ? 1 : 0
      ctx.save()
      ctx.translate(pointer.x, 300 + dropY * 36)
      ctx.rotate(0.06)
      ctx.fillStyle = '#e6edf2'
      ctx.beginPath()
      ctx.moveTo(-6, -90)
      ctx.lineTo(6, -90)
      ctx.lineTo(6, 20)
      ctx.lineTo(-30, 20)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = '#7a4a28'
      rr(-8, -150, 16, 64, 6)
      ctx.fill()
      ctx.restore()
    }
  }

  function drawVessel(kind: 'pot' | 'pan') {
    if (kind === 'pot') {
      // pot body
      ctx.save()
      ctx.shadowColor = 'rgba(31,51,71,0.3)'
      ctx.shadowBlur = 14
      ctx.shadowOffsetY = 6
      const g = ctx.createLinearGradient(PX.x, 0, PX.x + PX.w, 0)
      g.addColorStop(0, '#9aa7b2')
      g.addColorStop(0.5, '#e9eef2')
      g.addColorStop(1, '#8a97a2')
      ctx.fillStyle = g
      rr(PX.x, PX.y, PX.w, PX.h, 22)
      ctx.fill()
      ctx.restore()
      // water
      ctx.save()
      rr(PX.x + 14, PX.y + 38, PX.w - 28, PX.h - 52, 14)
      ctx.clip()
      const wg = ctx.createLinearGradient(0, PX.y + 40, 0, PX.y + PX.h)
      wg.addColorStop(0, `rgba(${Math.round(120 + boil.T)},${Math.round(190 + boil.T * 0.3)},235,0.95)`)
      wg.addColorStop(1, 'rgba(70,150,210,0.95)')
      ctx.fillStyle = wg
      ctx.beginPath()
      ctx.moveTo(PX.x, PX.y + 60)
      for (let x = 0; x <= PX.w; x += 10) ctx.lineTo(PX.x + x, PX.y + 60 + Math.sin(t * (2 + boil.T / 25) + x * 0.06) * (1 + (boil.T - 60) * 0.06 > 0 ? 1 + Math.max(0, boil.T - 60) * 0.05 : 1))
      ctx.lineTo(PX.x + PX.w, PX.y + PX.h)
      ctx.lineTo(PX.x, PX.y + PX.h)
      ctx.fill()
      // bubbles
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'
      ctx.lineWidth = 2
      for (const b of boil.bubbles) {
        ctx.beginPath()
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2)
        ctx.stroke()
      }
      // items
      for (const it of boil.items) {
        if (it.out) continue
        if (it.ball) {
          const gr = ctx.createRadialGradient(it.x - 6, it.y - 6, 3, it.x, it.y, 26)
          gr.addColorStop(0, '#f0c08a')
          gr.addColorStop(1, it.d >= 0.85 ? '#c98a4e' : '#d8c0a8')
          ctx.fillStyle = gr
          ctx.beginPath()
          ctx.arc(it.x, it.y, 25, 0, Math.PI * 2)
          ctx.fill()
          ctx.fillStyle = 'rgba(120,70,30,0.35)'
          for (let k = 0; k < 5; k++) ctx.fillRect(it.x - 14 + ((k * 13) % 28), it.y - 12 + ((k * 17) % 24), 3, 3)
          if (it.d >= 0.85 && !it.burst) {
            ctx.strokeStyle = '#ffcb4f'
            ctx.lineWidth = 3
            ctx.beginPath()
            ctx.arc(it.x, it.y, 31 + Math.sin(t * 8) * 2, 0, Math.PI * 2)
            ctx.stroke()
          }
        } else {
          const k = clamp(it.d, 0, 1.4)
          ctx.strokeStyle = k < 0.85 ? '#fffbe6' : k < 1.15 ? '#fff0b8' : '#e8d49b'
          ctx.lineWidth = 6
          ctx.lineCap = 'round'
          for (let i = 0; i < 12; i++) {
            ctx.beginPath()
            const sx = it.x - 70 + i * 12
            ctx.moveTo(sx, it.y - 30)
            ctx.bezierCurveTo(sx + 30 * Math.sin(t + i), it.y - 10, sx - 30 * Math.cos(t * 0.8 + i), it.y + 40, sx + 14 * Math.sin(i), it.y + 70)
            ctx.stroke()
          }
        }
      }
      ctx.restore()
      // rim + handles
      ctx.fillStyle = '#7a8793'
      rr(PX.x - 8, PX.y - 6, PX.w + 16, 14, 7)
      ctx.fill()
      ctx.fillStyle = '#3a4654'
      rr(PX.x - 50, PX.y + 40, 44, 14, 7)
      ctx.fill()
      rr(PX.x + PX.w + 6, PX.y + 40, 44, 14, 7)
      ctx.fill()
      // steam
      for (let i = 0; i < 5; i++) {
        const k = clamp((boil.T - 50) / 50, 0, 1)
        if (k <= 0) break
        ctx.strokeStyle = `rgba(255,255,255,${0.5 * k})`
        ctx.lineWidth = 5
        ctx.beginPath()
        const x = PX.x + 50 + i * 60
        const ph = (t * 0.9 + i * 0.37) % 1
        ctx.moveTo(x, PX.y - 10 - ph * 40)
        ctx.bezierCurveTo(x + 14, PX.y - 28 - ph * 40, x - 14, PX.y - 46 - ph * 40, x, PX.y - 66 - ph * 40)
        ctx.stroke()
      }
    }
  }

  function drawBoil() {
    text(L(T('煮鍋', 'Boiling pot', '茹で鍋')), 40, 178, 22, '#1f3347', 'left', 800)
    flame(500, 500, 280, spaceHeld ? 1 : boil.f)
    // stove top
    ctx.fillStyle = '#3a4654'
    rr(290, 468, 420, 22, 8)
    ctx.fill()
    drawVessel('pot')
    // temperature gauge
    ctx.fillStyle = '#e6edf1'
    rr(730, 215, 26, 220, 10)
    ctx.fill()
    const tg = clamp((boil.T - 20) / 80, 0, 1)
    ctx.fillStyle = boil.T > 95 ? '#e5533d' : boil.T > 75 ? '#ffb02e' : '#2ea4e0'
    rr(730, 215 + 220 * (1 - tg), 26, 220 * tg, 10)
    ctx.fill()
    text(`${Math.round(boil.T)}°C`, 743, 452, 16, '#1f3347', 'center')
    text(L(T('水溫', 'Water', '水温')), 743, 200, 14, '#9a6b3a', 'center')
    gasControl(850, 300, () => boil.f, (v) => (boil.f = v), T('火力', 'Flame', '火力'))
    const tk = sel
    // tray
    ctx.fillStyle = '#f0e2c8'
    rr(60, 360, 220, 120, 18)
    ctx.fill()
    if (tk && canDo(tk, 'boil')) {
      if (tk.dish.cook === 'noodle') {
        ctx.strokeStyle = '#fff0b8'
        ctx.lineWidth = 7
        for (let i = 0; i < 8; i++) {
          ctx.beginPath()
          ctx.moveTo(100 + i * 14, 385)
          ctx.bezierCurveTo(120 + i * 10, 405, 90 + i * 14, 440, 110 + i * 14, 458)
          ctx.stroke()
        }
      } else {
        for (let i = 0; i < 4; i++) {
          ctx.fillStyle = '#d9a066'
          ctx.beginPath()
          ctx.arc(100 + (i % 2) * 54, 400 + Math.floor(i / 2) * 46, 20, 0, Math.PI * 2)
          ctx.fill()
        }
      }
      text(L(T('拖進鍋裡（或點一下）', 'Drag into the pot (or click)', '鍋へドラッグ（クリックでも可）')), 170, 345, 15, '#9a6b3a', 'center')
    } else text(tk ? L(T('這張訂單不需要或已煮好', 'Nothing to boil for this order', 'この注文では不要/完了')) : L(T('先選一張訂單', 'Select an order', '注文を選択')), 170, 420, 15, '#9a6b3a', 'center')
    // instructions
    if (boil.owner) {
      const noodles = boil.owner.dish.cook === 'noodle'
      const it = boil.items[0]
      if (noodles && it) {
        // doneness bar
        const bx = 330
        const by = 200
        ctx.fillStyle = '#e6edf1'
        rr(bx, by, 340, 16, 8)
        ctx.fill()
        ctx.fillStyle = 'rgba(25,181,165,0.55)'
        rr(bx + 340 * (0.85 / 1.4), by, 340 * (0.27 / 1.4), 16, 8)
        ctx.fill()
        ctx.fillStyle = '#ff7a2f'
        rr(bx, by, 340 * clamp(it.d / 1.4, 0, 1), 16, 8)
        ctx.fill()
        text(L(T('熟度（綠色區間最好）— 點一下鍋子撈起', 'Doneness (green is best) — click the pot to scoop', '茹で加減（緑が最適）— 鍋をクリックですくう')), 500, 232, 15, '#1f3347', 'center')
      } else text(L(T('貢丸浮起來（金色圈）才是熟了 — 點擊撈起', 'Meatballs with a golden ring are done — click to scoop', '金色の輪が付いた貢丸が茹で上がり — クリックですくう')), 500, 205, 17, '#1f3347', 'center')
      button({ x: 600, y: 495, w: 100, h: 38, label: L(T('倒掉', 'Dump', '捨てる')), on: dumpPot, color: '#8a97a2' })
    } else if (tk && canDo(tk, 'boil')) text(L(T('先開火，等水滾（約 95°C 以上）再下鍋更快熟', 'Turn the heat up first — the water cooks fastest near 100°C', 'まず火をつけ、お湯が沸いてから入れると早く茹で上がります')), 500, 205, 17, '#1f3347', 'center')
  }

  function drawFry() {
    const tk = sel
    const deepNow = fry.owner ? fry.owner.dish.cook === 'bawan' : tk?.dish.cook === 'bawan'
    text(deepNow ? L(T('油炸鍋（低溫慢炸）', 'Oil fryer (slow, low heat)', '揚げ鍋（低温）')) : L(T('炒鍋', 'Wok', '中華鍋')), 40, 178, 22, '#1f3347', 'left', 800)
    flame(PAN.x, 505, 250, spaceHeld ? 1 : fry.f)
    // wok
    ctx.save()
    ctx.shadowColor = 'rgba(31,51,71,0.3)'
    ctx.shadowBlur = 14
    ctx.shadowOffsetY = 8
    const g = ctx.createRadialGradient(PAN.x, PAN.y - 20, 20, PAN.x, PAN.y, PAN.rx + 20)
    g.addColorStop(0, deepNow ? '#d89a2e' : '#59636d')
    g.addColorStop(1, '#2d343c')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.ellipse(PAN.x, PAN.y, PAN.rx + 18, PAN.ry + 16, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
    ctx.fillStyle = deepNow ? 'rgba(255,205,90,0.85)' : '#232a31'
    ctx.beginPath()
    ctx.ellipse(PAN.x, PAN.y, PAN.rx, PAN.ry, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#3a4654'
    rr(PAN.x + PAN.rx + 14, PAN.y - 10, 140, 20, 10)
    ctx.fill()
    // contents
    for (const p of fry.parts) {
      const x = PAN.x + Math.cos(p.a) * p.r
      const y = PAN.y + Math.sin(p.a) * p.r * (PAN.ry / PAN.rx)
      const c = clamp(p.c, 0, 1.3)
      const b = clamp(p.b * 2.2, 0, 1)
      const r = Math.round(250 - c * 40 - b * 200)
      const gg = Math.round(240 - c * 70 - b * 190)
      const bb = Math.round(200 - c * 120 - b * 150)
      ctx.strokeStyle = `rgb(${clamp(r, 20, 255)},${clamp(gg, 15, 255)},${clamp(bb, 10, 255)})`
      ctx.lineWidth = 6
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(x - 9, y - 3)
      ctx.quadraticCurveTo(x, y + 6 * Math.sin(p.hue * 9), x + 9, y - 2)
      ctx.stroke()
      if (p.hue > 0.78) {
        ctx.fillStyle = `rgb(${120 - Math.round(b * 90)},${190 - Math.round(b * 150)},${90 - Math.round(b * 70)})`
        ctx.fillRect(x - 3, y - 3, 6, 6)
      }
    }
    for (const d of fry.discs) {
      if (d.out) continue
      const bob = Math.sin(t * 3 + d.x) * 2
      const k = clamp(d.d, 0, 1.4)
      const bur = clamp(d.b * 1.5, 0, 1)
      const grd = ctx.createRadialGradient(d.x - 8, d.y - 8 + bob, 4, d.x, d.y + bob, 38)
      grd.addColorStop(0, `rgb(${Math.round(245 - k * 35 - bur * 130)},${Math.round(225 - k * 70 - bur * 150)},${Math.round(190 - k * 90 - bur * 130)})`)
      grd.addColorStop(1, `rgb(${Math.round(215 - k * 50 - bur * 130)},${Math.round(170 - k * 70 - bur * 120)},${Math.round(120 - k * 50 - bur * 90)})`)
      ctx.fillStyle = grd
      ctx.beginPath()
      ctx.ellipse(d.x, d.y + bob, 38, 31, 0, 0, Math.PI * 2)
      ctx.fill()
      if (d.d >= 0.88 && d.d <= 1.12) {
        ctx.strokeStyle = '#19b5a5'
        ctx.lineWidth = 3
        ctx.beginPath()
        ctx.ellipse(d.x, d.y + bob, 44, 37, 0, 0, Math.PI * 2)
        ctx.stroke()
      }
    }
    // oil bubbles when frying
    if (fry.discs.length && fry.T > 100) {
      ctx.fillStyle = 'rgba(255,255,255,0.7)'
      for (let i = 0; i < 12; i++) {
        const bx = PAN.x - 120 + ((i * 53 + t * 40) % 240)
        const by = PAN.y - 40 + ((i * 37) % 80)
        ctx.beginPath()
        ctx.arc(bx, by, 2 + (i % 3), 0, Math.PI * 2)
        ctx.fill()
      }
    }
    // spatula follows pointer
    if (fry.parts.length && started && Math.hypot(pointer.x - PAN.x, (pointer.y - PAN.y) * 1.6) < PAN.rx + 30) {
      ctx.save()
      ctx.translate(pointer.x, pointer.y)
      ctx.rotate(-0.5)
      ctx.fillStyle = '#c9b48a'
      rr(-10, -24, 20, 48, 6)
      ctx.fill()
      ctx.fillStyle = '#7a4a28'
      rr(-6, -90, 12, 70, 5)
      ctx.fill()
      ctx.restore()
    }
    // gauges
    const tg = clamp((fry.T - 20) / (deepNow ? 160 : 280), 0, 1)
    ctx.fillStyle = '#e6edf1'
    rr(790, 215, 26, 220, 10)
    ctx.fill()
    if (deepNow) {
      ctx.fillStyle = 'rgba(25,181,165,0.5)'
      const lo = clamp((100 - 20) / 160, 0, 1)
      const hi = clamp((140 - 20) / 160, 0, 1)
      rr(790, 215 + 220 * (1 - hi), 26, 220 * (hi - lo), 6)
      ctx.fill()
    }
    ctx.fillStyle = deepNow ? (fry.T > 150 ? '#e5533d' : fry.T >= 100 ? '#19b5a5' : '#2ea4e0') : fry.T > 220 ? '#e5533d' : '#ffb02e'
    rr(790, 215 + 220 * (1 - tg), 26, 220 * tg, 10)
    ctx.fill()
    text(`${Math.round(fry.T)}°C`, 803, 452, 16, '#1f3347', 'center')
    text(deepNow ? L(T('油溫', 'Oil', '油温')) : L(T('鍋溫', 'Pan', '鍋温')), 803, 200, 14, '#9a6b3a', 'center')
    gasControl(900, 300, () => fry.f, (v) => (fry.f = v), T('火力', 'Flame', '火力'))
    // tray + messages
    ctx.fillStyle = '#f0e2c8'
    rr(60, 360, 220, 120, 18)
    ctx.fill()
    if (tk && canDo(tk, 'fry') && !fry.owner) {
      if (tk.dish.cook === 'stirfry') {
        ctx.strokeStyle = '#fff0b8'
        ctx.lineWidth = 6
        for (let i = 0; i < 6; i++) {
          ctx.beginPath()
          ctx.moveTo(100 + i * 14, 390)
          ctx.bezierCurveTo(125 + i * 8, 410, 90 + i * 14, 440, 110 + i * 14, 455)
          ctx.stroke()
        }
        ctx.fillStyle = '#7fc86a'
        ctx.fillRect(210, 410, 40, 30)
      } else {
        for (let i = 0; i < 3; i++) {
          ctx.fillStyle = '#e6c18f'
          ctx.beginPath()
          ctx.ellipse(110 + (i % 2) * 70, 405 + Math.floor(i / 2) * 44, 30, 24, 0, 0, Math.PI * 2)
          ctx.fill()
        }
      }
      text(L(T('拖進鍋裡（或點一下）', 'Drag into the pan (or click)', 'ドラッグで投入（クリックでも可）')), 170, 345, 15, '#9a6b3a', 'center')
    } else if (!fry.owner) text(tk ? L(T('這張訂單不需要或已完成', 'Nothing to fry for this order', 'この注文では不要/完了')) : L(T('先選一張訂單', 'Select an order', '注文を選択')), 170, 420, 15, '#9a6b3a', 'center')
    if (fry.parts.length) {
      const mean = fry.parts.reduce((a, p) => a + p.c, 0) / fry.parts.length
      const burn = fry.parts.reduce((a, p) => a + clamp(p.b * 2.2, 0, 1), 0) / fry.parts.length
      ctx.fillStyle = '#e6edf1'
      rr(330, 198, 340, 16, 8)
      ctx.fill()
      ctx.fillStyle = 'rgba(25,181,165,0.55)'
      rr(330 + 340 * (0.9 / 1.4), 198, 340 * (0.25 / 1.4), 16, 8)
      ctx.fill()
      ctx.fillStyle = burn > 0.2 ? '#8b3a2b' : '#ff7a2f'
      rr(330, 198, 340 * clamp(mean / 1.4, 0, 1), 16, 8)
      ctx.fill()
      text(L(T('熟度（綠區最好）— 在鍋裡畫圓翻炒！', 'Doneness (green is best) — stir in circles!', '加熱具合（緑が最適）— 円を描いて混ぜよう！')), 500, 232, 15, '#1f3347', 'center')
      text(`${L(T('翻炒', 'Stir', '混ぜ'))} ${Math.round(fry.stir * 100)}%`, 700, 206, 14, '#9a6b3a')
      button({ x: 740, y: 440, w: 120, h: 40, label: L(T('出鍋', 'Dish out', '取り出す')), on: outPan, color: '#19b5a5' })
    } else if (fry.discs.length) {
      text(L(T('油溫保持綠色區間；金黃色（綠圈）時點擊撈起', 'Keep the oil in the green zone; click each bawan when ringed in green', '油温を緑のゾーンに。緑の輪が出たらクリックで取り出し')), 500, 205, 16, '#1f3347', 'center')
    } else if (tk && canDo(tk, 'fry')) text(deepNow ? L(T('先預熱油到綠色區間（約 100–140°C）', 'Preheat the oil into the green zone (about 100–140°C)', 'まず油を緑のゾーン（約100〜140℃）まで温めよう')) : L(T('先熱鍋再下料，鍋熱了食材才會香', 'Heat the wok first, then add the ingredients', 'まず鍋を熱してから具材を入れよう')), 500, 205, 17, '#1f3347', 'center')
    if (fry.owner) button({ x: 620, y: 495, w: 100, h: 34, label: L(T('倒掉', 'Dump', '捨てる')), on: () => ((fry.parts = []), (fry.discs = []), (fry.owner = null)), color: '#8a97a2' })
  }

  function drawSeason() {
    text(L(T('調味台', 'Seasoning', '調味')), 40, 178, 22, '#1f3347', 'left', 800)
    const tk = sel
    const ids = Object.keys(SEASONING) as SeasonId[]
    ids.forEach((id, i) => {
      const bx = 170 + i * 165
      const sp = SEASONING[id]
      const active = pouring === id
      ctx.save()
      ctx.translate(bx, 250)
      if (active) ctx.rotate(0.55)
      ctx.fillStyle = 'rgba(255,255,255,0.9)'
      ctx.strokeStyle = '#c8d3db'
      ctx.lineWidth = 3
      rr(-26, -60, 52, 112, 14)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = sp.color
      rr(-22, -20 + (active ? 0 : 0), 44, 68, 10)
      ctx.fill()
      ctx.fillStyle = sp.cap
      rr(-18, -78, 36, 22, 8)
      ctx.fill()
      ctx.restore()
      text(L(sp.name), bx, 330, 16, '#1f3347', 'center')
      if (active) {
        ctx.fillStyle = sp.color
        for (let k = 0; k < 12; k++) {
          const yy = 300 + ((k * 11 + t * 240) % 90)
          ctx.fillRect(bx + 36 + Math.sin(k) * 3 + (yy - 300) * 0.1, yy, 4, 7)
        }
      }
    })
    // bowl
    const cx = 500
    const cy = 440
    const g = ctx.createRadialGradient(cx, cy - 10, 20, cx, cy, 190)
    g.addColorStop(0, '#fffdf6')
    g.addColorStop(1, '#d9e4ea')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.ellipse(cx, cy, 200, 62, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = tk?.dish.cook === 'noodle' ? '#f6e7b4' : tk?.dish.cook === 'meatball' ? '#e8d2a8' : tk?.dish.cook === 'stirfry' ? '#e8b85a' : '#e6b27a'
    ctx.beginPath()
    ctx.ellipse(cx, cy - 4, 170, 46, 0, 0, Math.PI * 2)
    ctx.fill()
    if (!tk) return text(L(T('先選一張訂單', 'Select an order', '注文を選択')), 500, 215, 20, '#1f3347', 'center')
    if (!canDo(tk, 'season')) {
      text(tk.done.has('season') ? L(T('已調好味', 'Already seasoned', '味付け済み')) : L(T('先完成煮／炒，才能調味', 'Finish boiling / frying first', '先に茹でる/炒める作業を')), 500, 205, 20, '#1f3347', 'center')
      return
    }
    text(L(T('按住瓶子倒入調味料 — 把量調到客人的口味（綠色）', 'Hold a bottle to pour — match the guest’s taste (green)', 'ボトルを長押しで注ぐ — お客さんの好み（緑）に合わせて')), 500, 203, 17, '#1f3347', 'center')
    // meters
    tk.dish.seasons.forEach((s, i) => {
      const mx = 620 + 0
      const my = 232 + i * 30
      const a = tk.amt[s.id] ?? 0
      text(L(SEASONING[s.id].name), 640, my, 15, '#1f3347')
      ctx.fillStyle = '#e6edf1'
      rr(720, my - 8, 220, 16, 8)
      ctx.fill()
      const scaleX = 220 / 6
      ctx.fillStyle = 'rgba(25,181,165,0.55)'
      rr(720 + (s.target - 0.7) * scaleX, my - 8, 1.4 * scaleX, 16, 6)
      ctx.fill()
      ctx.fillStyle = Math.abs(a - s.target) < 0.7 ? '#19b5a5' : a > s.target ? '#e5533d' : '#ff7a2f'
      rr(720, my - 8, clamp(a, 0, 6) * scaleX, 16, 8)
      ctx.fill()
      void mx
    })
    button({ x: 800, y: 480, w: 150, h: 40, label: L(T('調好了', 'Done', '完了')), on: finishSeason, color: '#19b5a5' })
  }

  function drawPlate() {
    text(L(T('盛盤出餐', 'Plating', '盛り付け')), 40, 178, 22, '#1f3347', 'left', 800)
    const tk = sel
    const cx = 560
    const cy = 395
    ctx.save()
    ctx.shadowColor = 'rgba(31,51,71,0.25)'
    ctx.shadowBlur = 14
    ctx.shadowOffsetY = 6
    const g = ctx.createRadialGradient(cx, cy - 10, 20, cx, cy, 170)
    g.addColorStop(0, '#fff')
    g.addColorStop(1, '#cfdbe3')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.ellipse(cx, cy, 190, 100, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
    ctx.strokeStyle = '#2ea4e0'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.ellipse(cx, cy, 168, 82, 0, 0, Math.PI * 2)
    ctx.stroke()
    if (!tk) return text(L(T('先選一張訂單', 'Select an order', '注文を選択')), 500, 300, 20, '#1f3347', 'center')
    const ready = tk.done.has('season') && tk.done.has('chop')
    const drawMain = (x: number, y: number, s = 1) => {
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(s, s)
      const c = tk.dish.cook
      if (c === 'noodle' || c === 'stirfry') {
        ctx.strokeStyle = c === 'noodle' ? '#fff0b8' : '#e8b24a'
        ctx.lineWidth = 6
        ctx.lineCap = 'round'
        for (let i = 0; i < 9; i++) {
          ctx.beginPath()
          ctx.moveTo(-50 + i * 12, -14)
          ctx.bezierCurveTo(-30 + i * 10, 6, -64 + i * 14, 20, -44 + i * 12, 34)
          ctx.stroke()
        }
      } else if (c === 'meatball') {
        for (let i = 0; i < 4; i++) {
          ctx.fillStyle = '#c98a4e'
          ctx.beginPath()
          ctx.arc(-34 + (i % 2) * 44, -12 + Math.floor(i / 2) * 34, 21, 0, Math.PI * 2)
          ctx.fill()
        }
      } else {
        for (let i = 0; i < 3; i++) {
          ctx.fillStyle = '#d8995e'
          ctx.beginPath()
          ctx.ellipse(-36 + (i % 2) * 70, -10 + Math.floor(i / 2) * 36, 34, 26, 0, 0, Math.PI * 2)
          ctx.fill()
          ctx.fillStyle = '#d1432c'
          ctx.beginPath()
          ctx.ellipse(-36 + (i % 2) * 70, -14 + Math.floor(i / 2) * 36, 20, 12, 0, 0, Math.PI * 2)
          ctx.fill()
        }
      }
      ctx.restore()
    }
    const drawGar = (x: number, y: number, s = 1) => {
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(s, s)
      ctx.fillStyle = tk.dish.chop?.color ?? '#6fbf5a'
      for (let i = 0; i < 6; i++) {
        rr(-34 + i * 11, -6 + (i % 2) * 6, 10, 14, 4)
        ctx.fill()
      }
      ctx.restore()
    }
    // shelf
    ctx.fillStyle = '#f0e2c8'
    rr(60, 215, 260, 230, 18)
    ctx.fill()
    text(L(T('備料架', 'Ready shelf', '準備棚')), 190, 232, 14, '#9a6b3a', 'center')
    if (!ready) text(L(T('食材還沒準備好（切／煮炒／調味）', 'Ingredients not ready yet', 'まだ準備ができていません')), 190, 330, 15, '#9a6b3a', 'center')
    else {
      if (!tk.placed.main) {
        drawMain(200, 270)
        text(L(tk.dish.main.name), 200, 318, 14, '#1f3347', 'center')
      }
      if (tk.dish.chop && !tk.placed.garnish) {
        drawGar(200, 385)
        text(L(tk.dish.chop.name), 200, 418, 14, '#1f3347', 'center')
      }
      if (!tk.placed.main || (tk.dish.chop && !tk.placed.garnish)) text(L(T('拖到盤子上', 'Drag onto the plate', '皿へドラッグ')), 190, 205, 16, '#1f3347', 'center')
    }
    if (tk.placed.main) drawMain(tk.placed.main.x, tk.placed.main.y)
    if (tk.placed.garnish) drawGar(tk.placed.garnish.x, tk.placed.garnish.y)
    if (drag && (drag.kind === 'main' || drag.kind === 'garnish')) (drag.kind === 'main' ? drawMain : drawGar)(drag.x, drag.y, 1.1)
    const ok = ready && !!tk.placed.main && (!tk.dish.chop || !!tk.placed.garnish)
    button({ x: 800, y: 480, w: 150, h: 44, label: L(T('出餐！', 'Serve!', '提供！')), on: serve, enabled: ok, color: '#ff7a2f' })
    button({ x: 60, y: 460, w: 120, h: 34, label: L(T('重新擺盤', 'Reset', 'やり直し')), on: () => (tk.placed = {}), color: '#8a97a2' })
  }

  function render() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.setTransform(scale * dpr, 0, 0, scale * dpr, ox * dpr, oy * dpr)
    buttons = []
    ctx.save()
    if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake)
    drawBackground()
    drawTickets()
    stageCard()
    if (station === 'chop') drawChop()
    else if (station === 'boil') drawBoil()
    else if (station === 'fry') drawFry()
    else if (station === 'season') drawSeason()
    else drawPlate()
    drawTabs()
    // dragged tray item
    if (drag && drag.kind === 'tray') {
      ctx.fillStyle = 'rgba(255,240,184,0.9)'
      ctx.beginPath()
      ctx.arc(drag.x, drag.y, 26, 0, Math.PI * 2)
      ctx.fill()
    }
    for (const f of floaters) {
      ctx.globalAlpha = clamp(f.life, 0, 1)
      text(f.text, f.x, f.y, 34, f.color, 'center', 900)
      ctx.globalAlpha = 1
    }
    ctx.restore()
  }

  function hud(force = false) {
    if (!force && t - lastHud < 0.1) return
    lastHud = t
    const remain = Math.max(0, cfg.time - t)
    cb.hud({
      score,
      timeText: fmtTime(remain),
      timeWarn: remain < 30,
      goal: T(`出餐 ${served}/${target}（至少 ${cfg.need}）`, `Served ${served}/${target} (need ${cfg.need})`, `提供 ${served}/${target}（${cfg.need}以上）`),
      progress: served / target,
      stats: [{ label: T('客人流失', 'Lost', '帰った'), value: String(lostCount), warn: lostCount > 0 }],
    })
  }

  function frame(now: number) {
    raf = requestAnimationFrame(frame)
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    input.poll()
    if (started && !paused && !done) {
      sim(dt)
      hud()
    }
    input.endFrame()
    render()
  }
  raf = requestAnimationFrame(frame)

  if (import.meta.env.DEV)
    (window as unknown as { __food?: unknown }).__food = {
      state: () => ({ t, served, station, sel: sel && { id: sel.id, done: [...sel.done], q: sel.q, cuts: sel.cuts }, boil: { T: boil.T, items: boil.items.map((i) => ({ d: i.d, y: i.y, out: i.out })) }, fry: { T: fry.T, owner: !!fry.owner, parts: fry.parts.length, discs: fry.discs.map((d) => ({ d: d.d, b: d.b })) }, tickets: tickets.length }),
      set: (k: string, v: unknown) => {
        if (k === 'station') station = v as Step
        if (k === 'boilF') boil.f = v as number
        if (k === 'fryF') fry.f = v as number
      },
      fns: { chopAt, addToPot, scoopNoodle, scoopBall, addToPan, outPan, scoopDisc, finishSeason, serve, setAmt: (id: SeasonId, a: number) => sel && (sel.amt[id] = a), place: () => sel && (sel.placed = { main: { x: 560, y: 395 }, garnish: { x: 590, y: 380 } }) },
    }

  return {
    start() {
      started = true
      cb.banner(T('開店囉！', 'Open for business!', '開店！'), 1000)
      cb.hint(cfg.hint)
      if (level !== 5) spawn()
      else {
        spawn()
        spawnTimer = 12
      }
      hud(true)
    },
    setPaused(p) {
      paused = p
      if (p) audio.stopSizzle()
    },
    dispose() {
      done = true
      cancelAnimationFrame(raf)
      ro.disconnect()
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('pointercancel', onUp)
      window.removeEventListener('keydown', keydown)
      window.removeEventListener('keyup', keyup)
      audio.stopAllLoops()
      canvas.remove()
    },
  }
}

export default create
