import * as THREE from 'three'
import { T, type Tri } from '../../localization'
import { audio } from '../common/audio'
import { Puffs } from '../common/effects'
import { Stage } from '../common/engine'
import { makeEastGate, makeLamp, makeTurbine, makeTree, meatballMaterial } from '../common/models'
import { cloudSprite, clamp, damp, lam, makeSun, mesh, rng, skyTexture, std, textSprite } from '../common/three-utils'
import { fmtTime, gradeFor, type GameFactory, type GameInstance, type GameOptions } from '../common/types'

/* ---------------------------------------------------------------------------
 * 貢丸彈跳大賽 — 2D rigid-body style bouncing (circle vs. segments) shown in a
 * 3D side-view scene. Every surface has its own restitution, friction and
 * rolling resistance, and some of them move.
 * ------------------------------------------------------------------------- */

type Mat = 'grass' | 'pad' | 'mud' | 'ice' | 'wood' | 'stone' | 'bowl'
const MATS: Record<Mat, { e: number; mu: number; roll: number; color: number; name: Tri }> = {
  grass: { e: 0.9, mu: 0.55, roll: 0.35, color: 0x7bc96f, name: T('草地', 'Grass', '草地') },
  pad: { e: 1.18, mu: 0.3, roll: 0.2, color: 0xff7a2f, name: T('彈跳墊', 'Bounce pad', 'トランポリン') },
  mud: { e: 0.06, mu: 2.8, roll: 5, color: 0x7a5230, name: T('泥地', 'Mud', '泥') },
  ice: { e: 0.8, mu: 0.015, roll: 0.01, color: 0xbfe6f5, name: T('冰面', 'Ice', '氷') },
  wood: { e: 0.7, mu: 0.45, roll: 0.3, color: 0xc9955a, name: T('木板', 'Wood', '木板') },
  stone: { e: 0.6, mu: 0.4, roll: 0.3, color: 0x9aa3ab, name: T('石柱', 'Stone', '石') },
  bowl: { e: 0.3, mu: 1.3, roll: 1.8, color: 0xff7a2f, name: T('米粉碗', 'Noodle bowl', 'ビーフンの器') },
}

interface Seg {
  x0: number
  y0: number
  x1: number
  y1: number
  mat: Mat
  vx: number
  vy: number
  mesh?: THREE.Object3D
}
interface Mover {
  seg: Seg
  bx: number
  y: number
  half: number
  amp: number
  w: number
  mesh: THREE.Object3D
}
interface Water {
  x0: number
  x1: number
}

const R = 0.55
const GRAV = 17
const START_X = 0

const BALLS: { name: Tri; e: number; mu: number; tint: number }[] = [
  { name: T('軟嫩貢丸', 'Soft meatball', '柔らか貢丸'), e: 0.5, mu: 1.5, tint: 0xf3d2b0 },
  { name: T('標準貢丸', 'Classic meatball', '標準貢丸'), e: 0.68, mu: 1, tint: 0xffffff },
  { name: T('彈牙貢丸', 'Springy meatball', '弾力貢丸'), e: 0.86, mu: 0.6, tint: 0xffc9a0 },
]

interface World {
  segs: Seg[]
  movers: Mover[]
  water: Water[]
  goal: number
  bowl?: { x0: number; x1: number }
  wind: (t: number) => number
  length: number
  hint: Tri
  windy: boolean
  pillars: { x: number; h: number }[]
  killY: number
}

function buildLevel(level: number): World {
  const segs: Seg[] = []
  const movers: Mover[] = []
  const water: Water[] = []
  const pillars: { x: number; h: number }[] = []
  const add = (x0: number, y0: number, x1: number, y1: number, mat: Mat) => segs.push({ x0, y0, x1, y1, mat, vx: 0, vy: 0 })
  const flat = (x0: number, x1: number, y: number, mat: Mat) => add(x0, y, x1, y, mat)
  const pillar = (x: number, h = 3.6) => {
    pillars.push({ x, h })
    add(x - 0.9, 0, x - 0.9, h, 'stone')
    add(x - 0.9, h, x + 0.9, h, 'stone')
    add(x + 0.9, h, x + 0.9, 0, 'stone')
  }
  let goal = 80
  let hint: Tri = T('', '', '')
  let bowl: World['bowl']
  let wind: (t: number) => number = () => 0
  let length = 120
  let windy = false
  switch (level) {
    case 1:
      goal = 80
      length = 130
      flat(-30, 48, 0, 'grass')
      add(48, 0, 54, 0.8, 'grass')
      add(54, 0.8, 60, 0, 'grass')
      flat(60, 150, 0, 'grass')
      hint = T('按 ↑↓ 調整角度，按住空白鍵蓄力（力道條來回擺動），放開發射。落地前一瞬間再按空白鍵可「彈力加成」。', 'Use ↑↓ for the angle, hold Space to charge (the bar swings back and forth) and release to launch. Tap Space just before landing for a bounce boost.', '↑↓で角度、スペース長押しでチャージ（バーが往復）、離すと発射。着地直前にスペースでバウンドブースト。')
      break
    case 2:
      goal = 120
      length = 190
      flat(-30, 50, 0, 'grass')
      add(50, 0, 66, 6.5, 'wood')
      add(66, 6.5, 67, 0, 'wood')
      water.push({ x0: 67, x1: 90 })
      flat(90, 200, 0, 'grass')
      hint = T('前面有河！利用木頭斜坡把貢丸「彈」過河（掉進水裡就結束這次嘗試）。', 'A river ahead! Use the wooden ramp to launch over it — falling in ends the attempt.', '前方に川！木のスロープで飛び越えよう（落ちるとその回は終了）。')
      break
    case 3:
      goal = 200
      length = 250
      flat(-30, 36, 0, 'grass')
      flat(36, 46, 0, 'pad')
      flat(46, 62, 0, 'grass')
      flat(62, 78, 0, 'mud')
      flat(78, 94, 0, 'grass')
      flat(94, 104, 0, 'pad')
      flat(104, 120, 0, 'grass')
      flat(120, 136, 0, 'mud')
      flat(136, 148, 0, 'grass')
      flat(148, 158, 0, 'pad')
      flat(158, 260, 0, 'grass')
      hint = T('橘色彈跳墊會把你高高彈起，棕色泥地會黏住貢丸。注意落點！', 'Orange pads send you flying; brown mud makes the meatball stick. Watch your landing spots!', 'オレンジのパッドは大きく跳ね、茶色い泥はくっつきます。着地点に注意！')
      break
    case 4:
      goal = 260
      length = 320
      flat(-30, 40, 0, 'grass')
      pillar(48)
      flat(40, 78, 0, 'grass')
      pillar(84)
      flat(78, 112, 0, 'grass')
      pillar(118)
      flat(112, 134, 0, 'grass')
      // pit with a moving platform
      {
        const seg: Seg = { x0: 0, y0: 1.4, x1: 0, y1: 1.4, mat: 'wood', vx: 0, vy: 0 }
        segs.push(seg)
        movers.push({ seg, bx: 150, y: 1.4, half: 4, amp: 8, w: 0.7, mesh: new THREE.Group() })
      }
      flat(168, 340, 0, 'grass')
      pillar(200)
      pillar(236)
      hint = T('石柱會擋路也能反彈；中間的深坑要靠移動平台或一個大跳越過。', 'Stone pillars block — and bounce — you. Cross the pit with the moving platform or one big jump.', '石柱は進路をふさぎ、跳ね返します。穴は動く足場か大ジャンプで越えよう。')
      break
    default:
      goal = 300
      length = 350
      windy = true
      wind = (t) => -3.2 + Math.sin(t * 0.6) * 1.6 + Math.sin(t * 1.7) * 0.8
      flat(-30, 40, 0, 'grass')
      flat(40, 56, 0, 'pad')
      flat(56, 100, 0, 'ice')
      flat(100, 118, 0, 'grass')
      pillar(110)
      flat(118, 130, 0, 'mud')
      flat(130, 150, 0, 'grass')
      flat(150, 160, 0, 'pad')
      water.push({ x0: 160, x1: 190 })
      flat(190, 220, 0, 'grass')
      flat(220, 232, 0, 'pad')
      flat(232, 260, 0, 'ice')
      flat(260, 290, 0, 'grass')
      add(290, 0, 294, -3, 'bowl')
      add(294, -3, 304, -3, 'bowl')
      add(304, -3, 308, 0, 'bowl')
      flat(308, 360, 0, 'grass')
      bowl = { x0: 293, x1: 305 }
      hint = T('逆風、冰面、彈跳墊與河道全上場！終點的米粉碗落進去有額外分數。', 'Headwind, ice, pads and a river — all together! Land in the noodle bowl at the end for a bonus.', '向かい風・氷・パッド・川が総出演！ゴールのビーフンの器に入るとボーナス。')
      break
  }
  return { segs, movers, water, goal, bowl, wind, length, hint, windy, pillars, killY: -9 }
}

const create: GameFactory = (o: GameOptions): GameInstance => {
  const { input, cb, level } = o
  const W = buildLevel(level)
  const lang = o.getLang()
  const stage = new Stage(o.container, input, { quality: o.quality, fov: 42, near: 1, far: 900 })
  const scene = stage.scene
  scene.background = skyTexture([
    [0, '#79c6ee'],
    [0.6, '#cdeafa'],
    [1, '#fff1d4'],
  ])
  scene.fog = new THREE.Fog(0xd7edf9, 90, 420)
  const sunRig = makeSun(scene, o.quality, 0xfff1d6, 2.5, 60)
  const rand = rng(level * 23)
  const puffs = new Puffs()
  scene.add(puffs.group)

  /* ---- scenery ---- */
  const earth = lam(0x8a6a48)
  const front = 4
  const addSegMesh = (s: Seg) => {
    const len = Math.hypot(s.x1 - s.x0, s.y1 - s.y0)
    if (len < 0.01) return
    const g = new THREE.Group()
    const topColor = MATS[s.mat].color
    const slab = mesh(new THREE.BoxGeometry(len, 0.35, front * 2), std(topColor, { roughness: s.mat === 'ice' ? 0.25 : 0.85 }), 0, -0.175, 0)
    const dirt = mesh(new THREE.BoxGeometry(len, 7, front * 2), earth, 0, -3.85, 0)
    g.add(slab)
    if (s.mat === 'grass' || s.mat === 'mud' || s.mat === 'ice') g.add(dirt)
    if (s.mat === 'pad') {
      // coil springs
      for (let i = 0; i < Math.max(2, Math.floor(len / 2)); i++) g.add(mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.5, 8), std(0xe6edf2, { metalness: 0.6, roughness: 0.3 }), -len / 2 + 0.8 + i * 1.8, -0.55, 0))
      g.add(mesh(new THREE.BoxGeometry(len, 0.3, front * 2), std(0x3a4654), 0, -0.9, 0))
    }
    if (s.mat === 'stone') {
      slab.scale.set(1, 3, 1)
      slab.position.y = -0.1
    }
    g.position.set((s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2, 0)
    g.rotation.z = Math.atan2(s.y1 - s.y0, s.x1 - s.x0)
    scene.add(g)
    s.mesh = g
  }
  for (const s of W.segs) if (!W.movers.some((m) => m.seg === s)) addSegMesh(s)
  // stone pillar bodies
  for (const p of W.pillars) {
    const m = mesh(new THREE.BoxGeometry(1.8, p.h, front * 1.6), std(0xaab3bb, { roughness: 0.9 }), p.x, p.h / 2, 0)
    scene.add(m)
    scene.add(mesh(new THREE.BoxGeometry(2.2, 0.4, front * 1.7), std(0x8d979f), p.x, p.h + 0.2, 0))
  }
  // moving platforms
  for (const m of W.movers) {
    const g = new THREE.Group()
    g.add(mesh(new THREE.BoxGeometry(m.half * 2, 0.6, front * 1.6), std(MATS.wood.color), 0, -0.3, 0))
    for (const sx of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.3, 1.2, front * 1.6), std(0x8a5a2f), sx * (m.half - 0.2), 0.3, 0))
    scene.add(g)
    m.mesh = g
  }
  // water
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x2e9bd6, transparent: true, opacity: 0.82, roughness: 0.2, metalness: 0.1 })
  for (const w of W.water) {
    const mm = mesh(new THREE.BoxGeometry(w.x1 - w.x0, 5, front * 2), waterMat, (w.x0 + w.x1) / 2, -2.6, 0.2, false)
    scene.add(mm)
  }
  // pit visual (moving platform level): dark void
  if (W.movers.length) {
    const m = W.movers[0]
    scene.add(mesh(new THREE.BoxGeometry(34, 7, front * 2), std(0x2a3340), m.bx, -3.6, 0, false))
  }
  // noodle bowl
  if (W.bowl) {
    const cx = (W.bowl.x0 + W.bowl.x1) / 2
    const bowl = mesh(new THREE.SphereGeometry(8, 28, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), std(0xff7a2f, { side: THREE.DoubleSide }), cx, 3.6, 0, false)
    bowl.rotation.x = Math.PI
    bowl.scale.set(1.0, 0.45, 0.8)
    scene.add(bowl)
    const noodles = mesh(new THREE.TorusGeometry(4.2, 0.35, 8, 28), std(0xffd25e), cx, -0.4, 0, false)
    noodles.rotation.x = Math.PI / 2
    scene.add(noodles)
    const label = textSprite(T('米粉碗 +300', 'Noodle bowl +300', 'ビーフンの器 +300')[lang], '#1f3347', 'rgba(255,246,229,0.95)', 1.6)
    label.position.set(cx, 6.5, 0)
    scene.add(label)
  }
  // goal flag + distance markers
  const goalPost = new THREE.Group()
  goalPost.add(mesh(new THREE.CylinderGeometry(0.12, 0.12, 9, 8), lam(0xdddddd), 0, 4.5, 0))
  goalPost.add(mesh(new THREE.BoxGeometry(3, 1.6, 0.1), lam(0xff7a2f), 1.5, 8.2, 0))
  goalPost.position.set(START_X + W.goal, 0, 0)
  scene.add(goalPost)
  const goalLabel = textSprite(`${W.goal} m`, '#ffffff', 'rgba(255,122,47,0.95)', 1.7)
  goalLabel.position.set(START_X + W.goal, 11, 0)
  scene.add(goalLabel)
  for (let d = 20; d < W.length; d += 20) {
    const post = mesh(new THREE.BoxGeometry(0.2, 2.2, 0.2), lam(0x7a5233), START_X + d, 1.1, 2.6)
    scene.add(post)
    const s = textSprite(`${d}`, '#1f3347', 'rgba(255,246,229,0.9)', 1.1)
    s.position.set(START_X + d, 3.0, 2.6)
    scene.add(s)
  }
  // background: Hsinchu flavour
  const gate = makeEastGate()
  gate.scale.setScalar(1.6)
  gate.position.set(-14, 0, -16)
  scene.add(gate)
  for (let x = 20; x < W.length + 80; x += 70) {
    const tb = makeTurbine(34)
    tb.group.position.set(x + rand() * 20, 0, -45 - rand() * 20)
    scene.add(tb.group)
  }
  for (let x = -30; x < W.length + 100; x += 9) {
    if (rand() > 0.55) {
      const tr = makeTree(4 + rand() * 4)
      tr.position.set(x + rand() * 4, 0, -10 - rand() * 10)
      scene.add(tr)
    }
  }
  for (let x = -60; x < W.length + 160; x += 90) {
    const hill = mesh(new THREE.ConeGeometry(40 + rand() * 25, 24 + rand() * 16, 5), lam(0x6fb487), x, 6, -120 - rand() * 40, false)
    scene.add(hill)
  }
  for (let i = 0; i < 12; i++) {
    const c = cloudSprite(80 + rand() * 80, 0.8)
    c.position.set(rand() * (W.length + 100) - 30, 34 + rand() * 24, -80 - rand() * 60)
    scene.add(c)
  }
  const lamp = makeLamp()
  lamp.position.set(-6, 0, -4)
  scene.add(lamp)

  /* ---- cannon ---- */
  const cannon = new THREE.Group()
  cannon.position.set(START_X - 1.2, 0, 0)
  const base = mesh(new THREE.CylinderGeometry(1.1, 1.4, 0.9, 16), std(0x3a4654), 0, 0.45, 0)
  base.rotation.x = Math.PI / 2
  cannon.add(base)
  const barrelPivot = new THREE.Group()
  barrelPivot.position.set(0, 1.0, 0)
  const barrel = mesh(new THREE.CylinderGeometry(0.62, 0.78, 2.8, 20), std(0xe86a92, { metalness: 0.3 }), 1.4, 0, 0)
  barrel.rotation.z = -Math.PI / 2
  barrelPivot.add(barrel)
  const ring = mesh(new THREE.TorusGeometry(0.66, 0.11, 8, 20), std(0xffcb4f), 2.7, 0, 0)
  ring.rotation.y = Math.PI / 2
  barrelPivot.add(ring)
  cannon.add(barrelPivot)
  scene.add(cannon)
  // power meter bar
  const meterBack = mesh(new THREE.BoxGeometry(0.7, 6, 0.2), std(0x233447), START_X - 4.4, 3.2, 1.2, false)
  scene.add(meterBack)
  const meterFill = mesh(new THREE.BoxGeometry(0.5, 1, 0.25), std(0xff7a2f, { emissive: 0xff7a2f, emissiveIntensity: 0.4 }), START_X - 4.4, 0.2, 1.3, false)
  scene.add(meterFill)
  // trajectory preview dots
  const dotGeo = new THREE.SphereGeometry(0.16, 8, 6)
  const dotMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, fog: false })
  const dots: THREE.Mesh[] = []
  for (let i = 0; i < 26; i++) {
    const d = new THREE.Mesh(dotGeo, dotMat)
    scene.add(d)
    dots.push(d)
  }

  /* ---- ball ---- */
  let ballType = 1
  const ballRoot = new THREE.Group()
  const ballMat = meatballMaterial(BALLS[ballType].tint)
  const ballMesh = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 24), ballMat)
  ballMesh.castShadow = true
  ballRoot.add(ballMesh)
  scene.add(ballRoot)
  const trail: THREE.Mesh[] = []
  for (let i = 0; i < 18; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(R * (0.8 - i * 0.03), 8, 6), new THREE.MeshBasicMaterial({ color: 0xffb27a, transparent: true, opacity: 0.35 - i * 0.018, depthWrite: false }))
    scene.add(m)
    trail.push(m)
  }
  const trailPts: THREE.Vector3[] = []

  /* ---- state ---- */
  const ATTEMPTS = 3
  const S = {
    x: START_X,
    y: R + 0.2,
    vx: 0,
    vy: 0,
    w: 0,
    sq: 0,
    sqAng: 0,
  }
  let phase: 'aim' | 'flight' | 'rest' = 'aim'
  let angle = 45
  let charging = false
  let chargeT = 0
  let power = 0
  let attempt = 1
  let best = 0
  let bestAttempt = 0
  let t = 0
  let started = false
  let paused = false
  let done = false
  let armed = 0
  let boostCd = 0
  let perfects = 0
  let bounces = 0
  let restT = 0
  let reached = false
  let reachedT = 0
  let inBowl = false
  let bowlBonus = 0
  let lastMat: Mat = 'grass'
  let lastHud = 0
  /** keep ~24 m of world visible across, so portrait phones still see the cannon and the landing zone */
  const camZ = () => {
    const a = stage.camera.aspect
    return a >= 1.2 ? 26 : Math.min(64, (26 * 24) / (20 * Math.max(0.3, a)))
  }
  let camX = START_X + 6
  let camY = 6
  let hintShown = false
  let stopTimer = 0
  let msg: Tri | null = null
  const limitTime = 60 + level * 25

  const setAim = () => {
    S.x = START_X + Math.cos((angle * Math.PI) / 180) * 2.9 - 1.2
    S.y = 1.0 + Math.sin((angle * Math.PI) / 180) * 2.9
    S.vx = 0
    S.vy = 0
  }
  setAim()

  const score = () => Math.round(clamp(best / W.goal, 0, 1.3) * 500 + perfects * 15 + bowlBonus)

  function hud(force = false) {
    if (!force && t - lastHud < 0.1) return
    lastHud = t
    const distNow = Math.max(0, S.x - START_X)
    cb.hud({
      score: score(),
      timeText: fmtTime(Math.max(0, limitTime - t)),
      timeWarn: limitTime - t < 15,
      goal: T(`飛到 ${W.goal} 公尺：${Math.round(best)} / ${W.goal} m`, `Reach ${W.goal} m: ${Math.round(best)} / ${W.goal} m`, `${W.goal}m到達：${Math.round(best)} / ${W.goal} m`),
      progress: clamp(best / W.goal, 0, 1),
      stats: [
        { label: T('貢丸', 'Balls', '貢丸'), value: `${Math.max(0, ATTEMPTS - attempt + (phase === 'aim' ? 1 : 0))}/${ATTEMPTS}` },
        { label: T('距離', 'Dist', '距離'), value: `${Math.round(distNow)} m` },
        { label: T('角度', 'Angle', '角度'), value: `${Math.round(angle)}°` },
        { label: T('力道', 'Power', '力道'), value: `${Math.round(power * 100)}%` },
        { label: T('種類', 'Type', '種類'), value: BALLS[ballType].name[lang] },
        ...(W.windy ? [{ label: T('風', 'Wind', '風'), value: `${W.wind(t).toFixed(1)}`, warn: true }] : []),
      ],
    })
  }

  function finish(win: boolean, reason?: Tri) {
    if (done) return
    done = true
    audio.stopAllLoops()
    const raw = Math.round(clamp(best / W.goal, 0, 1.3) * 500) + (win ? 200 : 0) + perfects * 15 + bowlBonus + (win ? (ATTEMPTS - attempt) * 40 : 0)
    const maxP = 650 + 200 + 120 + (W.bowl ? 300 : 0)
    cb.finish({
      win,
      score: raw,
      grade: win ? gradeFor(raw / maxP, [0.9, 0.75, 0.55]) : 'D',
      failReason: reason,
      rows: [
        { label: T('最遠距離', 'Best distance', '最長距離'), value: `${Math.round(best)} m` },
        { label: T('使用貢丸', 'Balls used', '使用した貢丸'), value: `${Math.min(attempt, ATTEMPTS)}/${ATTEMPTS}` },
        { label: T('彈力加成', 'Bounce boosts', 'ブースト成功'), value: String(perfects) },
        { label: T('彈跳次數', 'Bounces', 'バウンド回数'), value: String(bounces) },
        ...(W.bowl ? [{ label: T('米粉碗加分', 'Bowl bonus', '器ボーナス'), value: `+${bowlBonus}` }] : []),
      ],
    })
  }

  function launch() {
    const a = (angle * Math.PI) / 180
    const v0 = 13 + 25 * power
    S.vx = Math.cos(a) * v0
    S.vy = Math.sin(a) * v0
    phase = 'flight'
    restT = 0
    stopTimer = 0
    audio.whoosh()
    audio.bounce(0.9)
    puffs.emit(new THREE.Vector3(S.x, S.y, 0.5), 10, 6, 0xffe9b0)
    if (!hintShown) {
      hintShown = true
      cb.hint(T('落地前一瞬間按空白鍵＝彈力加成！', 'Tap Space just before landing for a bounce boost!', '着地直前にスペース＝バウンドブースト！'))
    }
  }

  function endAttempt(why: Tri) {
    phase = 'rest'
    msg = why
    cb.banner(why, 1400)
    restT = 0
  }

  /* ---- physics ---- */
  function collide(s: Seg, dt: number): Mat | null {
    const dx = s.x1 - s.x0
    const dy = s.y1 - s.y0
    const l2 = dx * dx + dy * dy
    if (l2 < 1e-6) return null
    let u = ((S.x - s.x0) * dx + (S.y - s.y0) * dy) / l2
    u = clamp(u, 0, 1)
    const px = s.x0 + dx * u
    const py = s.y0 + dy * u
    let nx = S.x - px
    let ny = S.y - py
    let d = Math.hypot(nx, ny)
    if (d >= R) return null
    if (d < 1e-6) {
      const len = Math.sqrt(l2)
      nx = -dy / len
      ny = dx / len
      if (ny < 0) {
        nx = -nx
        ny = -ny
      }
      d = 0
    } else {
      nx /= d
      ny /= d
    }
    S.x += nx * (R - d)
    S.y += ny * (R - d)
    const mat = MATS[s.mat]
    const ball = BALLS[ballType]
    const rvx = S.vx - s.vx
    const rvy = S.vy - s.vy
    const vn = rvx * nx + rvy * ny
    if (vn >= 0) return s.mat
    let e = ball.e * mat.e
    if (-vn < 1.6) e = 0
    let vnOut = -vn * e
    if (s.mat === 'pad') vnOut = Math.max(vnOut, -vn > 2 ? 12.5 + ball.e * 6 : 0)
    // bounce boost timing
    let boosted = false
    if (armed > 0 && -vn > 2.5) {
      vnOut *= 1.3
      boosted = true
      armed = 0
    }
    // tangential (Coulomb) friction
    const tx = -ny
    const ty = nx
    let vt = rvx * tx + rvy * ty
    const jt = Math.min(Math.abs(vt), mat.mu * ball.mu * (1 + e) * -vn)
    vt -= Math.sign(vt) * jt
    if (boosted) vt += 2.5 * Math.sign(nx === 0 ? 1 : 1)
    S.vx = s.vx + nx * vnOut + tx * vt
    S.vy = s.vy + ny * vnOut + ty * vt
    // spin follows tangential velocity
    S.w = -vt / R
    const impact = -vn
    if (impact > 3) {
      S.sq = clamp(impact * 0.025, 0, 0.42)
      S.sqAng = Math.atan2(ny, nx)
      bounces++
      audio.bounce(clamp(impact / 20, 0.25, 1))
      lastMat = s.mat
      puffs.emit(new THREE.Vector3(S.x, S.y - R * 0.8, 0.5), clamp(Math.round(impact / 2), 3, 12), 4, s.mat === 'mud' ? 0x7a5230 : s.mat === 'ice' ? 0xdff6ff : s.mat === 'pad' ? 0xffb27a : 0xe8dcc0)
      if (boosted) {
        perfects++
        audio.coin()
        cb.banner(T('彈力加成！', 'Boost!', 'ブースト！'), 600)
      }
      if (s.mat === 'pad') audio.ding()
    }
    return s.mat
  }

  function physics(dt: number) {
    const N = 5
    const h = dt / N
    for (let i = 0; i < N; i++) {
      S.vy -= GRAV * h
      S.vx += W.wind(t) * h
      // air control
      if (!charging) {
        const c = (input.down('right') ? 1 : 0) - (input.down('left') ? 1 : 0)
        S.vx += c * 3.2 * h
      }
      S.x += S.vx * h
      S.y += S.vy * h
      let contact = false
      for (const s of W.segs) {
        const m = collide(s, h)
        if (m) {
          contact = true
          // rolling resistance
          const mat = MATS[m]
          const rest = Math.abs(S.vy) < 1.2
          if (rest && Math.abs(S.vy) < 1.2) {
            S.vx *= Math.exp(-mat.roll * BALLS[ballType].mu * h * 0.6)
            S.w = -S.vx / R
          }
        }
      }
      if (!contact) S.w *= Math.exp(-0.2 * h)
    }
  }

  function updateMovers() {
    for (const m of W.movers) {
      const cx = m.bx + m.amp * Math.sin(t * m.w)
      m.seg.x0 = cx - m.half
      m.seg.x1 = cx + m.half
      m.seg.y0 = m.seg.y1 = m.y
      m.seg.vx = m.amp * m.w * Math.cos(t * m.w)
      m.mesh.position.set(cx, m.y, 0)
    }
  }

  function groundBelow(x: number): number {
    // highest surface under x for the trajectory preview / armed check
    let best = -999
    for (const s of W.segs) {
      const lo = Math.min(s.x0, s.x1)
      const hi = Math.max(s.x0, s.x1)
      if (x < lo || x > hi || hi - lo < 0.01) continue
      const u = (x - s.x0) / (s.x1 - s.x0)
      const y = s.y0 + (s.y1 - s.y0) * u
      if (y <= S.y - R + 0.3) best = Math.max(best, y)
    }
    return best
  }

  function frame(dt: number) {
    t += dt
    updateMovers()
    if (input.rawPressed('1')) ballType = 0
    if (input.rawPressed('2')) ballType = 1
    if (input.rawPressed('3')) ballType = 2
    if (phase === 'aim' && input.pressed('extra')) ballType = (ballType + 1) % 3
    if (phase === 'aim') {
      ballMat.color.setHex(BALLS[ballType].tint)
      const da = (input.down('up') ? 1 : 0) - (input.down('down') ? 1 : 0)
      angle = clamp(angle + da * 42 * dt, 8, 80)
      if (input.down('jump')) {
        if (!charging) {
          charging = true
          chargeT = 0
        }
        chargeT += dt
        const ph = (chargeT / 1.3) % 2
        power = ph < 1 ? ph : 2 - ph
        if (Math.random() < dt * 8) audio.tick()
      } else if (charging) {
        charging = false
        if (power < 0.06) power = 0.06
        launch()
      } else {
        power = damp(power, 0, 6, dt)
      }
      if (phase === 'aim') setAim()
    } else if (phase === 'flight') {
      boostCd = Math.max(0, boostCd - dt)
      armed = Math.max(0, armed - dt)
      if (input.pressed('jump') && boostCd <= 0 && !done) {
        boostCd = 0.55
        const gb = groundBelow(S.x + S.vx * 0.12)
        const hgt = S.y - R - (gb > -900 ? gb : 0)
        if (S.vy < 1 && hgt < 3.2) armed = 0.3
        else cb.hint(T('時機太早／太晚了，等貢丸快落地再按。', 'Too early — wait until the meatball is about to land.', 'タイミングが早すぎます。着地直前に押そう。'))
      }
      physics(dt)
      best = Math.max(best, S.x - START_X)
      // water & void
      for (const w of W.water) {
        if (S.x > w.x0 && S.x < w.x1 && S.y < 0.2) {
          audio.splash()
          puffs.emit(new THREE.Vector3(S.x, 0.4, 0.5), 14, 7, 0x9ad4f5)
          S.vx = 0
          S.vy = 0
          endAttempt(T('噗通！掉進河裡了', 'Splash! Into the river', 'ボチャン！川に落ちた'))
          break
        }
      }
      if (phase === 'flight' && S.y < W.killY) endAttempt(T('掉進深坑了', 'Fell into the pit', '穴に落ちた'))
      if (phase === 'flight' && S.x < START_X - 26) endAttempt(T('往後滾太遠了', 'Rolled backwards', '後ろへ転がりすぎ'))
      // goal reached
      if (!reached && S.x - START_X >= W.goal) {
        reached = true
        reachedT = t
        audio.arrive()
        cb.banner(T(`${W.goal} 公尺達成！`, `${W.goal} m reached!`, `${W.goal}m 達成！`), 1100)
      }
      // resting?
      const sp = Math.hypot(S.vx, S.vy)
      if (phase === 'flight') {
        if (sp < 0.7 && S.y < 3 + 0.5) stopTimer += dt
        else stopTimer = 0
        if (stopTimer > 0.9) {
          if (W.bowl && S.x > W.bowl.x0 && S.x < W.bowl.x1 && S.y < -1.5) {
            inBowl = true
            bowlBonus = 300
            audio.win()
            endAttempt(T('進碗了！+300', 'In the bowl! +300', '器に入った！+300'))
          } else endAttempt(T(`停下來了：${Math.round(S.x - START_X)} m`, `Stopped at ${Math.round(S.x - START_X)} m`, `停止：${Math.round(S.x - START_X)} m`))
        }
        if (reached && t - reachedT > 6) endAttempt(T('達標！', 'Goal reached!', '達成！'))
      }
    } else {
      restT += dt
      if (restT > 1.6) {
        if (reached) {
          finish(true)
          return
        }
        if (attempt >= ATTEMPTS) {
          finish(false, T(`最遠只有 ${Math.round(best)} 公尺，目標 ${W.goal} 公尺。`, `Best was ${Math.round(best)} m; the target is ${W.goal} m.`, `最長${Math.round(best)}m。目標は${W.goal}mです。`))
          return
        }
        attempt++
        phase = 'aim'
        power = 0
        msg = null
        armed = 0
        setAim()
        trailPts.length = 0
        cb.hint(T(`第 ${attempt} 顆貢丸！按 1/2/3 可更換貢丸種類。`, `Meatball ${attempt}! Press 1/2/3 to switch type.`, `${attempt}個目！1/2/3で種類を変更。`))
      }
    }
    if (!done && t >= limitTime && !reached) finish(false, T('時間到了！', 'Time is up!', 'タイムアップ！'))
  }

  function visuals(dt: number) {
    // ball
    ballRoot.position.set(S.x, S.y, 0)
    S.sq = damp(S.sq, 0, 9, dt)
    ballRoot.rotation.z = S.sqAng - Math.PI / 2
    ballRoot.scale.set(1 + S.sq * 0.6, 1 - S.sq, 1 + S.sq * 0.6)
    ballMesh.rotation.z -= 0
    ballMesh.rotation.z += (S.w * dt) * 1.0
    if (phase === 'aim') {
      ballRoot.rotation.z = 0
      ballRoot.scale.set(1, 1, 1)
    }
    // trail
    if (phase === 'flight') {
      trailPts.unshift(new THREE.Vector3(S.x, S.y, -0.4))
      if (trailPts.length > 40) trailPts.pop()
    }
    trail.forEach((m, i) => {
      const p = trailPts[(i + 1) * 2]
      m.visible = !!p && phase === 'flight'
      if (p) m.position.copy(p)
    })
    // cannon
    barrelPivot.rotation.z = (angle * Math.PI) / 180
    cannon.visible = phase === 'aim' || phase === 'flight' || phase === 'rest'
    // meter
    const hgt = Math.max(0.05, power * 5.6)
    meterFill.scale.y = hgt
    meterFill.position.y = 0.2 + hgt / 2
    ;(meterFill.material as THREE.MeshStandardMaterial).color.setHSL(0.08 - power * 0.08, 0.95, 0.55)
    // dots preview
    const showDots = phase === 'aim'
    const v0 = 13 + 25 * Math.max(power, 0.5)
    const a = (angle * Math.PI) / 180
    dots.forEach((d, i) => {
      d.visible = showDots
      if (!showDots) return
      const tt = i * 0.12
      d.position.set(S.x + Math.cos(a) * v0 * tt, S.y + Math.sin(a) * v0 * tt - 0.5 * GRAV * tt * tt, 0)
      if (d.position.y < 0.1) d.visible = false
    })
    // wind sway of the goal flag
    goalPost.children[1].rotation.y = Math.sin(t * 5) * 0.2
    // camera
    const tx = phase === 'aim' ? START_X + (stage.camera.aspect < 1.3 ? 8 : 12) : S.x + clamp(S.vx * 0.25, -2, 7) + 4
    camX = damp(camX, tx, phase === 'aim' ? 3 : 4, dt)
    camY = damp(camY, clamp(S.y * 0.55 + 5, 5.5, 22), 3, dt)
    stage.camera.position.set(camX, camY, camZ())
    stage.camera.lookAt(camX, camY - 1.2, 0)
    sunRig.follow(new THREE.Vector3(camX, 0, 0))
    puffs.update(dt)
  }

  stage.onFrame = (dt) => {
    if (!started || paused || done) return
    frame(dt)
    visuals(dt)
    hud()
  }
  // idle render before start
  stage.camera.position.set(camX, camY, camZ())
  stage.camera.lookAt(camX, camY - 1.2, 0)
  visuals(0.016)
  stage.start()
  stage.paused = false

  if (import.meta.env.DEV)
    (window as unknown as { __bounce?: unknown }).__bounce = {
      state: () => ({ phase, x: S.x, y: S.y, vx: S.vx, vy: S.vy, best, attempt, bounces, perfects, t }),
      set: (k: string, v: number) => {
        if (k === 'angle') angle = v
        if (k === 'power') power = v
        if (k === 'ball') ballType = v
        if (k === 'rearm') {
          attempt = 1
          phase = 'aim'
          reached = false
          best = 0
          restT = 0
          power = 0
          setAim()
        }
      },
      launch: () => {
        if (phase === 'aim') {
          power = power || 0.8
          launch()
        }
      },
    }

  return {
    start() {
      started = true
      cb.hint(W.hint)
      hud(true)
    },
    setPaused(p) {
      paused = p
    },
    dispose() {
      done = true
      audio.stopAllLoops()
      stage.dispose()
    },
  }
}

export default create
void (undefined as unknown as Tri)
