import * as THREE from 'three'
import { T, type Tri } from '../../localization'
import { landmarkById } from '../../data/hsinchu-landmarks'
import { audio } from '../common/audio'
import { circleVsBox, circleVsCircle, toLocal, type Box } from '../common/collide'
import { Puffs } from '../common/effects'
import { Stage } from '../common/engine'
import { makeBusCar, makeBuilding, makeBusStopSign, makeEastGate, makeBoat, makeLighthouse, makeLamp, makeMarket, makePavilion, makePerson, makeStation, makeTemple, makeTree, type BusCarModel } from '../common/models'
import { angleDiff, blobShadow, canvasTex, clamp, damp, lam, makeSun, mesh, rng, skyTexture, std, textSprite, wrapAngle, cloudSprite } from '../common/three-utils'
import { fmtTime, gradeFor, type GameFactory, type GameInstance, type GameOptions } from '../common/types'

/* ---------------------------------------------------------------- city layout */
const LINES = [0, 60, 120, 180, 240]
const HALF = 9 // half road width
const HEAD_LEN = 9
const TRAIL_LEN = 7.2
const WHEELBASE = 5.4
const HEAD_REAR_OFF = 0.3 * HEAD_LEN // rear axle is this far behind the head centre
const TRAIL_AXLE_OFF = 0.3 * TRAIL_LEN
const TRAIL_PIVOT = TRAIL_LEN / 2 + 0.65
const TRAIL_D = TRAIL_PIVOT + TRAIL_AXLE_OFF

interface StopDef {
  id: string
  name: Tri
  cx: number
  cz: number
  ax: number
  az: number
  nx: number
  nz: number
  lm: string
  build: () => THREE.Object3D | null
  mx: number
  mz: number
}

const STOPS: Record<string, StopDef> = {
  station: { id: 'station', name: T('新竹火車站', 'Hsinchu Station', '新竹駅'), cx: 30, cz: 0, ax: 1, az: 0, nx: 0, nz: 1, lm: 'hsinchu-station', build: makeStation, mx: 30, mz: 28 },
  eastgate: { id: 'eastgate', name: T('東門城', 'East Gate', '東門（迎曦門）'), cx: 60, cz: 90, ax: 0, az: 1, nx: 1, nz: 0, lm: 'yingxi-gate', build: makeEastGate, mx: 82, mz: 90 },
  temple: { id: 'temple', name: T('城隍廟', 'City God Temple', '城隍廟'), cx: 150, cz: 120, ax: 1, az: 0, nx: 0, nz: -1, lm: 'city-god-temple', build: makeTemple, mx: 150, mz: 96 },
  market: { id: 'market', name: T('東門市場', 'East Gate Market', '東門市場'), cx: 180, cz: 30, ax: 0, az: 1, nx: -1, nz: 0, lm: 'east-market', build: makeMarket, mx: 154, mz: 30 },
  park: { id: 'park', name: T('新竹公園', 'Hsinchu Park', '新竹公園'), cx: 90, cz: 180, ax: 1, az: 0, nx: 0, nz: 1, lm: 'hsinchu-park', build: makePavilion, mx: 90, mz: 204 },
  harbor: { id: 'harbor', name: T('南寮漁港', 'Nanliao Harbour', '南寮漁港'), cx: 240, cz: 210, ax: 0, az: 1, nx: 1, nz: 0, lm: 'nanliao-harbor', build: () => null, mx: 266, mz: 210 },
}

interface LevelCfg {
  stops: string[]
  start: { x: number; z: number; h: number }
  trailers: number
  time: number
  scooters: number
  tolX: number
  tolZ: number
  tolA: number
  quiz: boolean
  hint: Tri
}

const LEVELS: LevelCfg[] = [
  { stops: ['station', 'eastgate'], start: { x: 12, z: 4.5, h: Math.PI / 2 }, trailers: 0, time: 150, scooters: 0, tolX: 2.3, tolZ: 4.4, tolA: 18, quiz: false, hint: T('跟著黃色光柱找到站牌，把車頭停進黃色停靠區，停穩就會上車。', 'Follow the yellow beam to the stop, park the bus head in the yellow bay and hold still to board.', '黄色い光の柱を目印に、停車ゾーンに車体を止めると乗車します。') },
  { stops: ['station', 'eastgate', 'temple'], start: { x: 12, z: 4.5, h: Math.PI / 2 }, trailers: 0, time: 200, scooters: 3, tolX: 2.0, tolZ: 3.8, tolA: 15, quiz: false, hint: T('每上一位乘客，車身就變長一節。小心繞行街區的機車！', 'Every passenger adds a carriage. Watch out for scooters circling the blocks!', '乗客が乗るたびに車両が1つ増えます。街を周回するスクーターに注意！') },
  { stops: ['market', 'temple', 'park'], start: { x: 100, z: 64.5, h: Math.PI / 2 }, trailers: 2, time: 230, scooters: 2, tolX: 1.9, tolZ: 3.6, tolA: 14, quiz: false, hint: T('車身很長：轉彎時先往外切大一點，車尾會從內側掃過去。', 'The bus is long: swing wide first — the tail cuts inside the corner.', '車体が長い！先に外側へ大きく回らないと、後部が内側に入り込みます。') },
  { stops: ['station', 'eastgate', 'temple', 'market'], start: { x: 12, z: 4.5, h: Math.PI / 2 }, trailers: 0, time: 250, scooters: 3, tolX: 1.4, tolZ: 2.6, tolA: 10, quiz: true, hint: T('停靠區變窄了！慢慢修正，每站上車後回答新竹問答加分。', 'Bays are tighter! Creep and correct. Answer the Hsinchu quiz at each stop for bonus points.', '停車ゾーンが狭い！ゆっくり微調整。乗車後の新竹クイズでボーナス。') },
  { stops: ['station', 'eastgate', 'temple', 'market', 'park', 'harbor'], start: { x: 12, z: 4.5, h: Math.PI / 2 }, trailers: 0, time: 330, scooters: 5, tolX: 1.7, tolZ: 3.2, tolA: 13, quiz: false, hint: T('依序造訪六個景點（虛構街景）。時間有限，路線要規劃好！', 'Visit six sights in order (fictional streets). Time is limited — plan your route!', '6つの名所を順番に巡ろう（架空の街並み）。時間は限られています。') },
]

interface Unit {
  model: BusCarModel
  x: number
  z: number
  h: number
  ax: number
  az: number
  born: number
}

const create: GameFactory = (o: GameOptions): GameInstance => {
  const { input, cb, level } = o
  const cfg = LEVELS[level - 1] ?? LEVELS[0]
  const lang = o.getLang()
  const stage = new Stage(o.container, input, { quality: o.quality, fov: 58, near: 0.5, far: 1200 })
  const scene = stage.scene
  scene.background = skyTexture([
    [0, '#9fd6f3'],
    [0.55, '#d8eefb'],
    [1, '#fff3da'],
  ])
  scene.fog = new THREE.FogExp2(0xd8eefb, 0.0042)
  const sunRig = makeSun(scene, o.quality, 0xfff1d6, 2.6, 70)
  const rand = rng(level * 31 + 5)
  const boxes: Box[] = []
  const puffs = new Puffs()
  scene.add(puffs.group)

  for (let i = 0; i < 12; i++) {
    const c = cloudSprite(150 + rand() * 120, 0.8)
    c.position.set(-100 + rand() * 480, 120 + rand() * 60, -100 + rand() * 480)
    scene.add(c)
  }

  /* ---- ground, roads ---- */
  const ground = mesh(new THREE.PlaneGeometry(1400, 1400), lam(0x8fc98c), 120, -0.02, 120, false)
  ground.rotation.x = -Math.PI / 2
  ground.receiveShadow = true
  scene.add(ground)
  const sea = mesh(new THREE.PlaneGeometry(400, 600), std(0x3aa4d8, { roughness: 0.25, metalness: 0.1 }), 480, 0.01, 210, false)
  sea.rotation.x = -Math.PI / 2
  scene.add(sea)

  const roadTex = canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = '#3a4654'
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 900; i++) {
      const v = 50 + Math.random() * 36
      g.fillStyle = `rgba(${v},${v + 6},${v + 14},0.4)`
      g.fillRect(Math.random() * w, Math.random() * h, 2, 2)
    }
    g.fillStyle = '#ffd25e'
    for (let k = 0; k < 4; k++) g.fillRect(w / 2 - 2, k * 64 + 8, 4, 32)
    g.fillStyle = '#f4f1e6'
    g.fillRect(4, 0, 3, h)
    g.fillRect(w - 7, 0, 3, h)
  })
  const roadMat = new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.92 })
  const plainRoad = new THREE.MeshStandardMaterial({ color: 0x3d4958, roughness: 0.92 })
  const segGeo = new THREE.PlaneGeometry(HALF * 2, 60 - HALF * 2)
  const sqGeo = new THREE.PlaneGeometry(HALF * 2, HALF * 2)
  const place = (g: THREE.BufferGeometry, m: THREE.Material, x: number, z: number, rotZ = 0) => {
    const r = new THREE.Mesh(g, m)
    r.rotation.x = -Math.PI / 2
    r.rotation.z = rotZ
    r.position.set(x, 0.02, z)
    r.receiveShadow = true
    scene.add(r)
  }
  for (const a of LINES) {
    for (const b of LINES) place(sqGeo, plainRoad, a, b)
    for (let k = 0; k < LINES.length - 1; k++) {
      const mid = (LINES[k] + LINES[k + 1]) / 2
      place(segGeo, roadMat, a, mid, 0) // vertical road (along z)
      place(segGeo, roadMat, mid, a, Math.PI / 2) // horizontal road (along x)
    }
  }

  /* ---- blocks ---- */
  const palette = ['#f4e1c1', '#e6d3a8', '#d9e8f0', '#f2cdb8', '#cfe3d0', '#f6e6e6', '#e4dcf0']
  const lmBlocks = new Set(Object.values(STOPS).map((s) => `${Math.floor(s.mx / 60)},${Math.floor(s.mz / 60)}`))
  const slabMat = lam(0xc9cfd3)
  const addBuilding = (x: number, z: number, w: number, d: number, h: number) => {
    const b = makeBuilding(w, d, h, palette[Math.floor(rand() * palette.length)], '#8fcdf0', rand() > 0.5 ? '#7a8a99' : '#b0654f')
    b.position.set(x, 0, z)
    scene.add(b)
    boxes.push({ x, z, hx: w / 2, hz: d / 2, rot: 0, h })
  }
  for (let bi = 0; bi < 4; bi++) {
    for (let bj = 0; bj < 4; bj++) {
      const cx = bi * 60 + 30
      const cz = bj * 60 + 30
      const slab = mesh(new THREE.BoxGeometry(60 - HALF * 2, 0.12, 60 - HALF * 2), slabMat, cx, 0.03, cz, false)
      slab.receiveShadow = true
      scene.add(slab)
      const isLm = lmBlocks.has(`${bi},${bj}`)
      if (isLm) {
        // plaza: a few trees around the landmark; landmark itself added later
        for (let k = 0; k < 6; k++) {
          const t = makeTree(4 + rand() * 2)
          const px = cx + (rand() - 0.5) * 36
          const pz = cz + (rand() - 0.5) * 36
          if (Math.hypot(px - cx, pz - cz) < 11) continue
          t.position.set(px, 0, pz)
          scene.add(t)
        }
        continue
      }
      const kind = rand()
      const x0 = cx - 18.5
      const z0 = cz - 18.5
      if (kind < 0.18) {
        for (let k = 0; k < 8; k++) {
          const t = makeTree(4 + rand() * 3)
          t.position.set(cx + (rand() - 0.5) * 34, 0, cz + (rand() - 0.5) * 34)
          scene.add(t)
        }
      } else if (kind < 0.4) {
        addBuilding(cx, cz, 36, 36, 9 + rand() * 9)
      } else if (kind < 0.7) {
        const ho = rand() > 0.5
        for (const s of [-1, 1]) {
          if (ho) addBuilding(cx + s * 9.5, cz, 17, 36, 8 + rand() * 11)
          else addBuilding(cx, cz + s * 9.5, 36, 17, 8 + rand() * 11)
        }
      } else {
        for (let i = 0; i < 2; i++)
          for (let j = 0; j < 2; j++) addBuilding(x0 + 9.2 + i * 18.6, z0 + 9.2 + j * 18.6, 17, 17, 7 + rand() * 12)
      }
    }
  }
  // street trees and lamps along the roads
  for (const a of LINES) {
    for (let s = 12; s < 240; s += 24) {
      for (const side of [-1, 1]) {
        const lamp = makeLamp()
        lamp.position.set(a + side * (HALF + 0.6), 0, s + 6)
        lamp.rotation.y = side > 0 ? Math.PI : 0
        scene.add(lamp)
      }
    }
  }
  // perimeter walls (invisible) + decorative outer ring
  boxes.push({ x: -22, z: 120, hx: 12, hz: 200, rot: 0, h: 60 }, { x: 262, z: 120, hx: 12, hz: 200, rot: 0, h: 60 }, { x: 120, z: -22, hx: 200, hz: 12, rot: 0, h: 60 }, { x: 120, z: 262, hx: 200, hz: 12, rot: 0, h: 60 })
  for (let s = -10; s <= 250; s += 28) {
    for (const [px, pz] of [[-30, s], [s, -30], [s, 270]] as [number, number][]) {
      const b = makeBuilding(18, 18, 10 + rand() * 18, palette[Math.floor(rand() * palette.length)])
      b.position.set(px, 0, pz)
      scene.add(b)
    }
  }
  // sea shore decoration east of the wall
  const shore = mesh(new THREE.BoxGeometry(14, 0.3, 560), lam(0xe8d9a8), 258, 0.0, 120, false)
  scene.add(shore)

  /* ---- stops ---- */
  interface StopRT {
    def: StopDef
    bx: number
    bz: number
    rot: number
    bay: THREE.Mesh
    beam: THREE.Mesh
    person: THREE.Group
    px: number
    pz: number
    done: boolean
    accuracy: number
  }
  const bayW = 2 * (cfg.tolX + 1.4)
  const bayL = 2 * cfg.tolZ + HEAD_LEN
  const bayTex = canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = 'rgba(255,214,70,0.55)'
    g.fillRect(0, 0, w, h)
    g.strokeStyle = '#ffffff'
    g.lineWidth = 8
    g.strokeRect(4, 4, w - 8, h - 8)
    g.fillStyle = 'rgba(255,255,255,0.8)'
    g.font = '900 54px sans-serif'
    g.textAlign = 'center'
    g.fillText('BUS', w / 2, h / 2 + 18)
  })
  const stops: StopRT[] = []
  const used = new Set<string>()
  cfg.stops.forEach((id, idx) => {
    const d = STOPS[id]
    const bx = d.cx + d.nx * 4.5
    const bz = d.cz + d.nz * 4.5
    const rot = Math.atan2(d.ax, d.az)
    const bay = new THREE.Mesh(new THREE.PlaneGeometry(bayW, bayL), new THREE.MeshBasicMaterial({ map: bayTex, transparent: true, opacity: 0.3, depthWrite: false }))
    bay.rotation.x = -Math.PI / 2
    bay.rotation.z = rot
    bay.position.set(bx, 0.06, bz)
    scene.add(bay)
    const beam = mesh(new THREE.CylinderGeometry(1.5, 1.5, 40, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xffcb4f, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, fog: false }), bx, 20, bz, false)
    scene.add(beam)
    const sign = makeBusStopSign(0xff7a2f)
    sign.position.set(d.cx + d.nx * (HALF + 0.8) - d.ax * 3, 0, d.cz + d.nz * (HALF + 0.8) - d.az * 3)
    sign.rotation.y = Math.atan2(-d.nx, -d.nz)
    scene.add(sign)
    const label = textSprite(d.name[lang], '#1f3347', 'rgba(255,246,229,0.95)', 1.8)
    label.position.set(sign.position.x, 6.2, sign.position.z)
    scene.add(label)
    if (!used.has(id) && id !== 'harbor') {
      const m = d.build()
      if (m) {
        m.scale.setScalar(1.35)
        m.position.set(d.mx, 0, d.mz)
        m.rotation.y = Math.atan2(-d.nx, -d.nz)
        scene.add(m)
        const fp = id === 'park' ? 0 : id === 'eastgate' ? 6 : 11
        if (fp) boxes.push({ x: d.mx, z: d.mz, hx: fp, hz: fp * 0.8, rot: m.rotation.y, h: 12 })
      }
    }
    if (id === 'harbor') {
      const boat = makeBoat(0xffffff)
      boat.position.set(274, 0.3, 190)
      boat.rotation.y = 0.5
      scene.add(boat)
      const lh = makeLighthouse()
      lh.position.set(264, 0, 232)
      scene.add(lh)
      const boat2 = makeBoat(0xff7a2f)
      boat2.position.set(285, 0.3, 225)
      boat2.rotation.y = -0.6
      scene.add(boat2)
    }
    used.add(id)
    const person = makePerson([0xe86a92, 0x19b5a5, 0x8a6db3, 0xff7a2f][idx % 4])
    const ppx = d.cx + d.nx * (HALF + 1.6) + d.ax * 2.2
    const ppz = d.cz + d.nz * (HALF + 1.6) + d.az * 2.2
    person.position.set(ppx, 0.2, ppz)
    scene.add(person)
    stops.push({ def: d, bx, bz, rot, bay, beam, person, px: ppx, pz: ppz, done: false, accuracy: 0 })
  })

  /* ---- bus ---- */
  const head = makeBusCar('head', HEAD_LEN)
  scene.add(head.group)
  const units: Unit[] = []
  const rearBlob = blobShadow(6)
  scene.add(rearBlob)
  const S = {
    rx: cfg.start.x - Math.sin(cfg.start.h) * HEAD_REAR_OFF,
    rz: cfg.start.z - Math.cos(cfg.start.h) * HEAD_REAR_OFF,
    h: cfg.start.h,
    v: 0,
    delta: 0,
    camH: cfg.start.h,
    shake: 0,
  }
  const headC = () => ({ x: S.rx + Math.sin(S.h) * HEAD_REAR_OFF, z: S.rz + Math.cos(S.h) * HEAD_REAR_OFF })

  const hitchOf = (i: number) => {
    // rear point of the unit in front of trailer i
    if (i === 0) {
      const c = headC()
      return { x: c.x - Math.sin(S.h) * (HEAD_LEN / 2 - 0.3), z: c.z - Math.cos(S.h) * (HEAD_LEN / 2 - 0.3) }
    }
    const u = units[i - 1]
    return { x: u.x - Math.sin(u.h) * (TRAIL_LEN / 2 - 0.3), z: u.z - Math.cos(u.h) * (TRAIL_LEN / 2 - 0.3) }
  }
  function addTrailer(spawnAnim = false) {
    const model = makeBusCar('car', TRAIL_LEN)
    scene.add(model.group)
    const i = units.length
    const H = hitchOf(i)
    const dirH = i === 0 ? S.h : units[i - 1].h
    const dx = Math.sin(dirH)
    const dz = Math.cos(dirH)
    const cxp = H.x - dx * TRAIL_PIVOT
    const czp = H.z - dz * TRAIL_PIVOT
    units.push({ model, x: cxp, z: czp, h: dirH, ax: cxp - dx * TRAIL_AXLE_OFF, az: czp - dz * TRAIL_AXLE_OFF, born: spawnAnim ? stage.time : -10 })
  }
  for (let i = 0; i < cfg.trailers; i++) addTrailer()

  /* ---- scooters ---- */
  interface Scooter {
    g: THREE.Group
    path: [number, number][]
    seg: number
    x: number
    z: number
    h: number
    hold: number
    wobble: number
  }
  const scooters: Scooter[] = []
  const scooterBlocks: [number, number][] = [[1, 0], [2, 1], [1, 2], [0, 1], [3, 1], [2, 2], [1, 1]]
  for (let i = 0; i < cfg.scooters; i++) {
    const [bi, bj] = scooterBlocks[i % scooterBlocks.length]
    const cx = bi * 60 + 30
    const cz = bj * 60 + 30
    const r = 30 - 4.5
    const path: [number, number][] = i % 2 ? [[cx - r, cz - r], [cx - r, cz + r], [cx + r, cz + r], [cx + r, cz - r]] : [[cx - r, cz - r], [cx + r, cz - r], [cx + r, cz + r], [cx - r, cz + r]]
    const g = new THREE.Group()
    g.add(mesh(new THREE.BoxGeometry(0.7, 0.5, 1.9), std([0xe86a92, 0x19b5a5, 0x8a6db3, 0xffcb4f, 0x2ea4e0][i % 5]), 0, 0.7, 0))
    for (const z of [-0.7, 0.7]) {
      const w = mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12), std(0x1d2733), 0, 0.32, z)
      w.rotation.z = Math.PI / 2
      g.add(w)
    }
    const p = makePerson(0xffffff)
    p.scale.setScalar(0.85)
    p.position.set(0, 0.55, -0.1)
    g.add(p)
    scene.add(g)
    const seg = i % 4
    scooters.push({ g, path, seg, x: path[seg][0], z: path[seg][1], h: 0, hold: 0, wobble: 0 })
  }

  /* ---- state ---- */
  let t = 0
  let started = false
  let paused = false
  let done = false
  let stopIdx = 0
  let boarded = 0
  let collisions = 0
  let hitCd = 0
  let holdT = 0
  let boardAnim = -1
  let boardStart = { x: 0, z: 0 }
  let waitingQuiz = false
  let quizRight = 0
  let stopPts = 0
  let quizPts = 0
  let lastHud = 0
  let tailHint = false
  let boardedHint = false
  const accs: number[] = []
  let maxLen = HEAD_LEN
  const camPos = new THREE.Vector3()
  const camLook = new THREE.Vector3()
  let camInit = false

  const stopsLeft = () => stops.length - stopIdx
  const timeLeft = () => Math.max(0, cfg.time - t)
  const busLen = () => HEAD_LEN + units.length * (TRAIL_LEN + 0.35)
  const scoreNow = () => Math.max(0, Math.round(stopPts + quizPts - collisions * 35))
  const cur = () => stops[Math.min(stopIdx, stops.length - 1)]

  function hud(force = false) {
    if (!force && t - lastHud < 0.1) return
    lastHud = t
    const c = headC()
    const s = cur()
    const dist = Math.hypot(c.x - s.bx, c.z - s.bz)
    cb.hud({
      score: scoreNow(),
      timeText: fmtTime(timeLeft()),
      timeWarn: timeLeft() < 20,
      goal: done ? undefined : T(`前往：${s.def.name.zh}（${Math.round(dist)} m）`, `Go to: ${s.def.name.en} (${Math.round(dist)} m)`, `目的地：${s.def.name.ja}（${Math.round(dist)} m）`),
      progress: stopIdx / stops.length,
      stats: [
        { label: T('乘客', 'Passengers', '乗客'), value: `${boarded}/${stops.length}` },
        { label: T('車長', 'Length', '全長'), value: `${busLen().toFixed(0)} m` },
        { label: T('時速', 'Speed', '速度'), value: `${Math.round(Math.abs(S.v) * 3.6)}` },
        { label: T('碰撞', 'Crashes', '衝突'), value: String(collisions), warn: collisions >= 5 },
      ],
    })
  }

  function finish(win: boolean, reason?: Tri) {
    if (done) return
    done = true
    audio.stopEngine()
    const n = stops.length
    const remain = timeLeft()
    const timeB = win ? Math.round((remain / cfg.time) * 200) : 0
    const bonus = win ? 150 : 0
    const raw = stopPts + quizPts + timeB + bonus - collisions * 35
    const maxP = n * (200 + (cfg.quiz ? 80 : 0)) + 350
    const score = Math.max(0, Math.round(raw))
    const grade = win ? gradeFor(score / maxP, [0.8, 0.62, 0.4]) : 'D'
    const avg = accs.length ? accs.reduce((a, b) => a + b, 0) / accs.length : 0
    cb.finish({
      win,
      score,
      grade,
      failReason: reason,
      rows: [
        { label: T('載到乘客', 'Passengers', '乗せた乗客'), value: `${boarded}/${n}` },
        { label: T('停靠精準度', 'Stop accuracy', '停車の正確さ'), value: `${Math.round(avg * 100)}%` },
        { label: T('碰撞次數', 'Collisions', '衝突回数'), value: String(collisions) },
        { label: T('最長車身', 'Longest bus', '最長車体'), value: `${maxLen.toFixed(0)} m` },
        ...(cfg.quiz ? [{ label: T('問答答對', 'Quiz correct', 'クイズ正解'), value: `${quizRight}/${n}` }] : []),
        { label: T('剩餘時間', 'Time left', '残り時間'), value: fmtTime(remain) },
      ],
    })
  }

  function hitFx(strength: number) {
    audio.crash(strength)
    S.shake = Math.min(0.7, S.shake + 0.15 * strength)
    const c = headC()
    puffs.emit(new THREE.Vector3(c.x, 1.2, c.z), 8, 4, 0xcfc7b8)
  }
  function registerHit(strength: number) {
    if (hitCd > 0) return
    collisions++
    hitCd = 0.6
    hitFx(strength)
  }

  /* ---- physics step ---- */
  function step(dt: number) {
    hitCd = Math.max(0, hitCd - dt)
    const thr = input.down('up')
    const brk = input.down('down')
    const hand = input.down('jump')
    const boost = input.down('boost')
    const steerIn = (input.down('left') ? 1 : 0) - (input.down('right') ? 1 : 0)
    const vmax = boost ? 21 : 15.5
    // longitudinal
    if (thr) {
      if (S.v < -0.3) S.v += 14 * dt
      else S.v += (boost ? 8 : 5.6) * dt * (1 - Math.pow(clamp(S.v / vmax, 0, 1), 2))
    }
    if (brk) {
      if (S.v > 0.3) S.v -= 15 * dt
      else S.v = Math.max(-5, S.v - 4 * dt)
    }
    if (hand) S.v -= Math.sign(S.v) * Math.min(Math.abs(S.v), 22 * dt)
    if (!thr && !brk) S.v -= Math.sign(S.v) * Math.min(Math.abs(S.v), (1.5 + Math.abs(S.v) * 0.12) * dt)
    S.v = clamp(S.v, -5, 22)
    // steering: smoothed front-wheel angle, limited at speed
    const dMax = 0.62 / (1 + 0.075 * Math.abs(S.v))
    S.delta = damp(S.delta, steerIn * dMax, 7, dt)

    const N = 3
    const sdt = dt / N
    for (let n = 0; n < N; n++) {
      // bicycle model referenced to the rear axle
      S.h = wrapAngle(S.h + (S.v / WHEELBASE) * Math.tan(S.delta) * sdt)
      S.rx += Math.sin(S.h) * S.v * sdt
      S.rz += Math.cos(S.h) * S.v * sdt
      // trailers: pull each axle so it stays a fixed distance from the hitch
      for (let i = 0; i < units.length; i++) {
        const u = units[i]
        const H = hitchOf(i)
        let dx = u.ax - H.x
        let dz = u.az - H.z
        const l = Math.hypot(dx, dz) || 1
        dx /= l
        dz /= l
        u.ax = H.x + dx * TRAIL_D
        u.az = H.z + dz * TRAIL_D
        u.h = Math.atan2(-dx, -dz)
        u.x = u.ax - dx * TRAIL_AXLE_OFF
        u.z = u.az - dz * TRAIL_AXLE_OFF
      }
      collide()
    }
    if (Math.abs(S.v) > 2 && !tailHint && units.length >= 1 && Math.abs(S.delta) > 0.25) {
      tailHint = true
      cb.hint(T('看到了嗎？後車廂會沿內側切彎，轉彎要先往外開。', 'See that? The rear carriages cut the inside of the turn — swing out first.', '後ろの車両は内側を通ります。先に外側へ膨らんで曲がりましょう。'))
    }
  }

  const headOffsets = [-3.3, -1.1, 1.1, 3.3]
  const trailOffsets = [-2.6, 0, 2.6]
  function collide() {
    const R = 1.45
    // head
    let hitMax = 0
    for (let pass = 0; pass < 2; pass++) {
      const c = headC()
      const fx = Math.sin(S.h)
      const fz = Math.cos(S.h)
      for (const off of headOffsets) {
        const px = c.x + fx * off
        const pz = c.z + fz * off
        for (const b of boxes) {
          const k = circleVsBox(px, pz, R, b)
          if (!k) continue
          S.rx += k.nx * k.pen
          S.rz += k.nz * k.pen
          const vn = S.v * (fx * k.nx + fz * k.nz)
          if (vn < 0) {
            hitMax = Math.max(hitMax, -vn)
            S.v *= 0.55
          }
        }
        for (const sc of scooters) {
          const k = circleVsCircle(px, pz, R, sc.x, sc.z, 0.9)
          if (!k) continue
          S.rx += k.nx * k.pen * 0.5
          S.rz += k.nz * k.pen * 0.5
          sc.hold = 2.2
          sc.wobble = 1
          S.v *= 0.8
          hitMax = Math.max(hitMax, 3)
        }
      }
    }
    if (hitMax > 1.8) registerHit(clamp(hitMax / 8, 0.4, 1.4))
    // trailers
    for (let i = 0; i < units.length; i++) {
      const u = units[i]
      const H = hitchOf(i)
      const fx = Math.sin(u.h)
      const fz = Math.cos(u.h)
      let pushed = false
      let hh = 0
      for (const off of trailOffsets) {
        const px = u.x + fx * off
        const pz = u.z + fz * off
        for (const b of boxes) {
          const k = circleVsBox(px, pz, 1.4, b)
          if (!k) continue
          u.ax += k.nx * k.pen
          u.az += k.nz * k.pen
          pushed = true
          hh = Math.max(hh, k.pen)
        }
        for (const sc of scooters) {
          const k = circleVsCircle(px, pz, 1.4, sc.x, sc.z, 0.9)
          if (!k) continue
          u.ax += k.nx * k.pen * 0.5
          u.az += k.nz * k.pen * 0.5
          sc.hold = 2.2
          sc.wobble = 1
          pushed = true
          hh = Math.max(hh, 0.5)
        }
      }
      if (pushed) {
        let dx = u.ax - H.x
        let dz = u.az - H.z
        const l = Math.hypot(dx, dz) || 1
        dx /= l
        dz /= l
        u.ax = H.x + dx * TRAIL_D
        u.az = H.z + dz * TRAIL_D
        u.h = Math.atan2(-dx, -dz)
        u.x = u.ax - dx * TRAIL_AXLE_OFF
        u.z = u.az - dz * TRAIL_AXLE_OFF
        if (hh > 0.05) {
          registerHit(0.8)
          if (!boardedHint) {
            boardedHint = true
            cb.hint(T('車尾擦到了！下次轉彎再開寬一點。', 'Tail clipped! Take the next corner wider.', '後部が接触！次はもっと大きく回ろう。'))
          }
        }
      }
    }
  }

  function updateScooters(dt: number) {
    const c = headC()
    for (const sc of scooters) {
      sc.wobble = Math.max(0, sc.wobble - dt * 1.5)
      if (sc.hold > 0) {
        sc.hold -= dt
        continue
      }
      const tgt = sc.path[(sc.seg + 1) % 4]
      let dx = tgt[0] - sc.x
      let dz = tgt[1] - sc.z
      const d = Math.hypot(dx, dz)
      if (d < 1.2) {
        sc.seg = (sc.seg + 1) % 4
        continue
      }
      dx /= d
      dz /= d
      // yield when the bus (any circle) is just ahead
      let speed = 7.5
      const test = [{ x: c.x, z: c.z }, ...units.map((u) => ({ x: u.x, z: u.z }))]
      for (const q of test) {
        const rx = q.x - sc.x
        const rz = q.z - sc.z
        const ahead = rx * dx + rz * dz
        const side = Math.abs(rx * -dz + rz * dx)
        if (ahead > 0 && ahead < 9 && side < 3.2) speed = Math.min(speed, Math.max(0, (ahead - 4) * 1.6))
      }
      sc.x += dx * speed * dt
      sc.z += dz * speed * dt
      const th = Math.atan2(dx, dz)
      sc.h += angleDiff(th, sc.h) * Math.min(1, dt * 6)
    }
  }

  function stopLogic(dt: number) {
    if (stopIdx >= stops.length || boardAnim >= 0) return
    const s = stops[stopIdx]
    const c = headC()
    const l = toLocal(c.x, c.z, { x: s.bx, z: s.bz, rot: s.rot })
    const errA = Math.abs(angleDiff(S.h, s.rot))
    const aErr = Math.min(errA, Math.PI - errA)
    const inside = Math.abs(l.lx) <= cfg.tolX && Math.abs(l.lz) <= cfg.tolZ
    const angOK = aErr <= (cfg.tolA * Math.PI) / 180
    const mat = s.bay.material as THREE.MeshBasicMaterial
    mat.opacity = 0.5 + 0.2 * Math.sin(t * 5)
    s.beam.scale.set(1, 1, 1)
    if (inside && angOK && Math.abs(S.v) < 0.9) {
      holdT += dt
      mat.color.set(0xb7ffcf)
      mat.opacity = 0.85
      if (holdT >= 0.6) {
        const acc = clamp(1 - (Math.abs(l.lx) / cfg.tolX) * 0.35 - (Math.abs(l.lz) / cfg.tolZ) * 0.3 - (aErr / ((cfg.tolA * Math.PI) / 180)) * 0.35, 0.15, 1)
        s.accuracy = acc
        accs.push(acc)
        stopPts += Math.round(100 + acc * 100)
        boardAnim = 0
        boardStart = { x: s.px, z: s.pz }
        audio.board()
        cb.banner(T(`停靠精準度 ${Math.round(acc * 100)}%`, `Stop accuracy ${Math.round(acc * 100)}%`, `停車精度 ${Math.round(acc * 100)}%`), 1200)
        holdT = 0
      }
    } else {
      holdT = Math.max(0, holdT - dt * 2)
      mat.color.set(0xffffff)
      if (inside && !angOK && Math.abs(S.v) < 1.5) {
        // gentle nudge when you are in the zone but crooked
      }
    }
  }

  function boardingLogic(dt: number) {
    if (boardAnim < 0) return
    const s = stops[stopIdx]
    boardAnim += dt
    const c = headC()
    const f = clamp(boardAnim / 1.1, 0, 1)
    const tx = c.x
    const tz = c.z
    s.person.position.x = boardStart.x + (tx - boardStart.x) * f
    s.person.position.z = boardStart.z + (tz - boardStart.z) * f
    s.person.position.y = 0.2 + Math.abs(Math.sin(boardAnim * 14)) * 0.15 * (1 - f)
    s.person.scale.setScalar(1 - f * 0.9)
    if (f >= 1) {
      s.person.visible = false
      s.done = true
      ;(s.bay.material as THREE.MeshBasicMaterial).opacity = 0
      s.beam.visible = false
      boardAnim = -1
      boarded++
      stopIdx++
      addTrailer(true)
      maxLen = Math.max(maxLen, busLen())
      audio.ding()
      cb.hint(T(`上車了！車身變長為 ${busLen().toFixed(0)} 公尺。`, `Boarded! The bus is now ${busLen().toFixed(0)} m long.`, `乗車！車体は ${busLen().toFixed(0)} m になりました。`))
      const lm = landmarkById(s.def.lm)
      if (cfg.quiz && lm) {
        waitingQuiz = true
        void cb.quiz({ ...lm.quiz, title: T(`${s.def.name.zh}小問答`, `${s.def.name.en} quiz`, `${s.def.name.ja}クイズ`) }).then((ok) => {
          waitingQuiz = false
          if (ok) {
            quizPts += 80
            quizRight++
            cb.banner(T('答對了！+80', 'Correct! +80', '正解！+80'), 900)
          }
        })
      }
      if (stopIdx >= stops.length) {
        window.setTimeout(() => finish(true), 700)
      } else {
        const nx = stops[stopIdx]
        ;(nx.bay.material as THREE.MeshBasicMaterial).opacity = 0.5
      }
    }
  }

  function visuals(dt: number) {
    const c = headC()
    head.group.position.set(c.x, 0, c.z)
    head.group.rotation.y = S.h
    head.wheels.forEach((w, i) => {
      w.rotation.x += (S.v * dt) / 0.55
      // front wheels (first 2) steer
      if (i < 2) w.rotation.y = 0
    })
    units.forEach((u) => {
      u.model.group.position.set(u.x, 0, u.z)
      u.model.group.rotation.y = u.h
      u.model.wheels.forEach((w) => (w.rotation.x += (S.v * dt) / 0.55))
      const age = stage.time - u.born
      const k = age < 0.6 ? clamp(age / 0.6, 0.05, 1) : 1
      u.model.group.scale.set(1, k, 1)
    })
    rearBlob.position.set(c.x, 0.04, c.z)
    rearBlob.scale.set(1.6, 1.6, 1.6)
    rearBlob.rotation.z = -S.h
    for (const sc of scooters) {
      sc.g.position.set(sc.x, 0, sc.z)
      sc.g.rotation.y = sc.h
      sc.g.rotation.z = Math.sin(t * 40) * 0.2 * sc.wobble
    }
    // stop beams breathe
    stops.forEach((s, i) => {
      s.beam.visible = i === stopIdx && !done
      if (i === stopIdx) (s.beam.material as THREE.MeshBasicMaterial).opacity = 0.18 + 0.08 * Math.sin(t * 4)
      if (i !== stopIdx && !s.done) (s.bay.material as THREE.MeshBasicMaterial).opacity = 0.2
    })
    sunRig.follow(head.group.position)
    // camera
    const nUnits = units.length
    const dist = 15 + nUnits * 1.6 + Math.abs(S.v) * 0.25
    const height = 10 + nUnits * 1.2
    S.camH += angleDiff(S.h, S.camH) * (1 - Math.exp(-3.5 * dt))
    const px = c.x - Math.sin(S.camH) * dist
    const pz = c.z - Math.cos(S.camH) * dist
    if (!camInit) {
      camPos.set(px, height, pz)
      camInit = true
    } else {
      camPos.x = damp(camPos.x, px, 6, dt)
      camPos.y = damp(camPos.y, height, 3, dt)
      camPos.z = damp(camPos.z, pz, 6, dt)
    }
    stage.camera.position.copy(camPos)
    camLook.set(c.x + Math.sin(S.camH) * 6, 1.5, c.z + Math.cos(S.camH) * 6)
    if (S.shake > 0.001) {
      stage.camera.position.x += (Math.random() - 0.5) * S.shake
      stage.camera.position.y += (Math.random() - 0.5) * S.shake
      S.shake *= Math.exp(-6 * dt)
    }
    stage.camera.lookAt(camLook)
  }

  stage.onFrame = (dt) => {
    if (!started || paused || done) return
    if (!waitingQuiz) {
      t += dt
      if (boardAnim < 0) step(dt)
      else {
        S.v *= Math.exp(-6 * dt)
      }
      updateScooters(dt)
      stopLogic(dt)
      boardingLogic(dt)
      audio.setEngine(clamp(Math.abs(S.v) / 18, 0, 1), input.down('up') ? 1 : 0.2)
      if (input.rawPressed('h')) audio.horn()
      if (t >= cfg.time && !done) finish(false, T('時間到了！', 'Time is up!', 'タイムアップ！'))
    }
    puffs.update(dt)
    visuals(dt)
    hud()
  }

  if (import.meta.env.DEV) (window as unknown as { __dbg?: () => unknown }).__dbg = () => ({ S: { ...S }, c: headC(), stop: stops[stopIdx] && { bx: stops[stopIdx].bx, bz: stops[stopIdx].bz, rot: stops[stopIdx].rot }, holdT, boardAnim, stopIdx, units: units.length })
  visuals(0.016)
  stage.start()
  stage.paused = false

  return {
    start() {
      started = true
      audio.startEngine()
      cb.banner(T('出發！', 'Go!', 'スタート！'), 900)
      cb.hint(cfg.hint)
      const s = stops[0]
      ;(s.bay.material as THREE.MeshBasicMaterial).opacity = 0.5
      hud(true)
    },
    setPaused(p) {
      paused = p
      if (!p && started && !done) audio.startEngine()
    },
    dispose() {
      done = true
      audio.stopAllLoops()
      stage.dispose()
    },
  }
}

export default create
