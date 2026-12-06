import * as THREE from 'three'
import { T, type Tri } from '../../localization'
import { audio } from '../common/audio'
import { WindStreaks } from '../common/effects'
import { Stage } from '../common/engine'
import { AirViz, FlightCam, FlightSim, KiteActor, RingSet, Wind, autopilot, buildScenery, type RingDef, type WindOpts } from '../common/flight'
import { makeTurbine } from '../common/models'
import { blobShadow, clamp, lam, makeSun, mesh, rng, textSprite } from '../common/three-utils'
import { fmtTime, gradeFor, type GameFactory, type GameInstance, type GameOptions } from '../common/types'

interface Obstacle {
  kind: 'balloon' | 'turbine' | 'birds'
  x: number
  y: number
  z: number
  r: number
  obj: THREE.Object3D
  ox: number
  oz: number
  rotor?: THREE.Group
  phase: number
}

interface RaceCfg {
  wind: WindOpts
  rings: RingDef[]
  skills: [number, number, number]
  time: number
  rule: 'place2' | 'place1' | 'smooth'
  obstacles: boolean
  hint: Tri
  start: { y: number }
}

/** build a ring course from waypoints; each ring faces the next one */
function course(pts: [number, number, number][], r: number): RingDef[] {
  return pts.map(([x, y, z], i) => {
    const a = pts[Math.min(i + 1, pts.length - 1)]
    const b = pts[Math.max(i - 1, 0)]
    const nx = i === pts.length - 1 ? x - b[0] : a[0] - x
    const nz = i === pts.length - 1 ? z - b[2] : a[2] - z
    const l = Math.hypot(nx, nz) || 1
    return { x, y, z, r, nx: nx / l, nz: nz / l }
  })
}

function raceCfg(level: number): RaceCfg {
  switch (level) {
    case 1:
      return {
        wind: { base: [-2, -1.5], gust: 2, seed: 3 },
        rings: course(Array.from({ length: 8 }, (_, i) => [Math.sin(i * 0.8) * 45, 30 + Math.sin(i * 1.3) * 5, 110 + i * 115] as [number, number, number]), 14),
        skills: [0.55, 0.7, 0.82],
        time: 150,
        rule: 'place2',
        obstacles: false,
        start: { y: 30 },
        hint: T('依序飛過 8 個光環，比對手先到終點！W / ↑ 俯衝加速，Shift 拉線衝刺。', 'Fly 8 rings in order and beat your rivals! Dive with W / ↑; hold Shift for a dash.', '8つのリングを順に通過し、ライバルより先にゴール！W/↑で降下加速、Shiftでダッシュ。'),
      }
    case 2:
      return {
        wind: { base: [2, -3], gust: 3, seed: 6 },
        rings: course(Array.from({ length: 8 }, (_, i) => [Math.sin(i * 0.9) * 30, i % 2 ? 50 : 16, 120 + i * 120] as [number, number, number]), 12),
        skills: [0.6, 0.72, 0.85],
        time: 170,
        rule: 'place2',
        obstacles: false,
        start: { y: 30 },
        hint: T('光環高低錯落（低 16 m／高 50 m）：提早拉升或俯衝，別等到光環前才修正。', 'Rings alternate low (16 m) and high (50 m) — start your climb or dive early.', 'リングは低い(16m)・高い(50m)が交互。早めに上昇・降下しよう。'),
      }
    case 3:
      return {
        wind: { base: [-2.5, -1], gust: 3, turb: 3.2, seed: 9 },
        rings: course(Array.from({ length: 6 }, (_, i) => [Math.sin(i * 1.1) * 35, 34, 130 + i * 140] as [number, number, number]), 14),
        skills: [0.6, 0.72, 0.8],
        time: 160,
        rule: 'smooth',
        obstacles: false,
        start: { y: 32 },
        hint: T('亂流很大！動作要輕：太大的傾斜與忽上忽下會扣平穩度，抵達時要有 70 分以上。', 'Heavy turbulence! Keep inputs gentle: hard banking and pitching cost smoothness. You need 70+ at the finish.', '乱気流が強い！大きなバンクやピッチは安定度を下げます。ゴール時に70点以上が必要。'),
      }
    case 4:
      return {
        wind: {
          base: [0, -3],
          gust: 2,
          thermals: [
            { x: 0, z: 130, r: 26, w: 5.4, top: 90 },
            { x: 30, z: 430, r: 26, w: 5.4, top: 90 },
            { x: -25, z: 720, r: 26, w: 5.4, top: 90 },
          ],
          lanes: [
            { x0: -80, x1: 80, z0: 230, z1: 400, y0: 30, y1: 70, dz: 9 },
            { x0: -80, x1: 80, z0: 540, z1: 700, y0: 30, y1: 70, dz: 9 },
          ],
          seed: 12,
        },
        rings: course(
          [
            [0, 34, 150],
            [10, 62, 260],
            [30, 58, 360],
            [30, 36, 470],
            [-10, 64, 600],
            [-25, 60, 700],
            [0, 40, 820],
          ],
          14,
        ),
        skills: [0.6, 0.72, 0.8],
        time: 170,
        rule: 'place2',
        obstacles: false,
        start: { y: 32 },
        hint: T('金色光柱是上升氣流、青綠色方塊是順風帶：穿過它們比硬飛更快！', 'Golden columns are thermals and green boxes are tailwind lanes — use them instead of brute force!', '金色の柱は上昇気流、緑の箱は追い風レーン。うまく使えば速い！'),
      }
    default:
      return {
        wind: { base: [-3, -2], gust: 3, turb: 1.5, thermals: [{ x: 20, z: 330, r: 24, w: 5, top: 90 }, { x: -15, z: 650, r: 24, w: 5, top: 90 }], seed: 15 },
        rings: course(
          [
            [0, 34, 140],
            [25, 40, 260],
            [-10, 34, 390],
            [-30, 44, 520],
            [0, 36, 650],
            [30, 40, 770],
            [0, 34, 900],
            [-20, 40, 1020],
          ],
          12,
        ),
        skills: [0.72, 0.84, 0.94],
        time: 180,
        rule: 'place1',
        obstacles: true,
        start: { y: 34 },
        hint: T('氣球、風機與鳥群擋路！碰到會被減速。決賽要拿下第 1 名。', 'Balloons, turbines and bird flocks block the way — a hit slows you down. Finish 1st!', '風船・風車・鳥の群れが障害物。当たると減速。決勝は1位が必要！'),
      }
  }
}

const RIVAL_NAMES: Tri[] = [T('米粉飛俠', 'Noodle Ace', 'ヌードルエース'), T('貢丸號', 'Meatball One', 'ミートボール号'), T('東門小旋風', 'East-Gate Whirl', '東門つむじ')]
const RIVAL_COLORS: [number, number, number][] = [
  [0x19b5a5, 0xffffff, 0x1f3347],
  [0xe86a92, 0xffe3ec, 0x8a6db3],
  [0x8a6db3, 0xffcb4f, 0xffffff],
]

const create: GameFactory = (o: GameOptions): GameInstance => {
  const { input, cb, level } = o
  const cfg = raceCfg(level)
  const lang = o.getLang()
  const stage = new Stage(o.container, input, { quality: o.quality, fov: 60, near: 0.3, far: 3500 })
  const scene = stage.scene
  const length = cfg.rings[cfg.rings.length - 1].z + 400
  buildScenery(scene, { length, coast: true, seed: level * 11, turbines: ([[110, 200], [110, 600], [110, 1000]] as [number, number][]).filter((p) => p[1] < length), quality: o.quality })
  const sunRig = makeSun(scene, 'low', 0xfff1d6, 2.4, 40)
  const wind = new Wind(cfg.wind)
  const viz = new AirViz(scene, wind)
  const rings = new RingSet(scene, cfg.rings)
  const streaks = new WindStreaks(90, 110, 0.35)
  scene.add(streaks.mesh)
  const rand = rng(level * 91)

  /* ---- finish line banner ---- */
  const last = cfg.rings[cfg.rings.length - 1]
  const fin = mesh(new THREE.BoxGeometry(70, 0.3, 3), lam(0xffffff), last.x, 0.15, last.z + 40, false)
  scene.add(fin)

  /* ---- obstacles ---- */
  const obstacles: Obstacle[] = []
  if (cfg.obstacles) {
    const place = (kind: Obstacle['kind'], x: number, y: number, z: number, r: number) => {
      const g = new THREE.Group()
      let rotor: THREE.Group | undefined
      if (kind === 'balloon') {
        g.add(mesh(new THREE.SphereGeometry(4, 20, 16), lam([0xe86a92, 0xffcb4f, 0x2ea4e0][obstacles.length % 3]), 0, 0, 0))
        g.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 6, 5), lam(0x555555), 0, -6.5, 0))
        g.add(mesh(new THREE.BoxGeometry(1.4, 1.2, 1.4), lam(0x7a5233), 0, -9.5, 0))
      } else if (kind === 'turbine') {
        const tb = makeTurbine(46)
        g.add(tb.group)
        rotor = tb.rotor
        g.position.y = -y // base stands on the ground (y is the hub height reference)
      } else {
        for (let i = 0; i < 9; i++) {
          const b = mesh(new THREE.ConeGeometry(0.5, 1.4, 4), lam(0x2b3b4f), (rand() - 0.5) * 10, (rand() - 0.5) * 5, (rand() - 0.5) * 10)
          b.rotation.x = Math.PI / 2
          g.add(b)
        }
      }
      if (kind === 'turbine') {
        g.position.set(x, 0, z)
      } else g.position.set(x, y, z)
      scene.add(g)
      obstacles.push({ kind, x, y, z, r, obj: g, ox: x, oz: z, rotor, phase: rand() * 6 })
    }
    // put obstacles close to the line between rings
    const R = cfg.rings
    for (let i = 1; i < R.length - 1; i++) {
      const a = R[i]
      const b = R[i + 1]
      const mx = (a.x + b.x) / 2
      const mz = (a.z + b.z) / 2
      const kind: Obstacle['kind'] = i % 3 === 1 ? 'balloon' : i % 3 === 2 ? 'turbine' : 'birds'
      if (kind === 'balloon') place('balloon', mx + 10, 36 + rand() * 8, mz, 7)
      if (kind === 'turbine') place('turbine', mx + 16, 46, mz, 9)
      if (kind === 'birds') place('birds', mx - 6, 36, mz, 8)
    }
    place('balloon', R[0].x - 12, 38, R[0].z - 40, 7)
  }

  /* ---- kites ---- */
  const startX = [-21, -7, 7, 21]
  const heading = 0
  const playerSim = new FlightSim(wind)
  playerSim.reset(startX[1], cfg.start.y, 0, heading, 13)
  const player = new KiteActor(playerSim, scene, [0xff7a2f, 0xffcb4f, 0x2ea4e0])
  const cam = new FlightCam(stage.camera)
  interface Rival {
    sim: FlightSim
    actor: KiteActor
    idx: number
    skill: number
    done: boolean
    doneT: number
    prev: THREE.Vector3
    misses: number
  }
  const rivals: Rival[] = [0, 2, 3].map((slot, i) => {
    const sim = new FlightSim(wind)
    sim.reset(startX[slot], cfg.start.y, 0, heading, 13)
    const label = textSprite(RIVAL_NAMES[i][lang], '#ffffff', 'rgba(31,51,71,0.8)', 1.5)
    const actor = new KiteActor(sim, scene, RIVAL_COLORS[i], label)
    return { sim, actor, idx: 0, skill: cfg.skills[i], done: false, doneT: 0, prev: sim.pos.clone(), misses: 0 }
  })
  const blob = blobShadow(6)
  scene.add(blob)
  const tmpW = new THREE.Vector3()
  const prevPos = new THREE.Vector3()
  const avoidList = obstacles.map((ob) => ({ x: ob.x, y: ob.y, z: ob.z, r: ob.r }))

  /* ---- state ---- */
  let t = 0
  let raceT = 0
  let go = false
  let countStep = 4
  let started = false
  let paused = false
  let done = false
  let ringIdx = 0
  let ringsHit = 0
  let hits = 0
  let hitCd = 0
  let crashes = 0
  let penalty = 0
  let lastHud = 0
  let finishedCount = 0
  let boostedOnce = false
  let hintShown = false
  let simRough = 0
  const smoothness = () => clamp(100 - simRough * 0.6, 0, 100)
  const timeLeft = () => Math.max(0, cfg.time - raceT - penalty)

  function rank(): number {
    // 1-based position of the player
    let ahead = 0
    const myDone = ringIdx >= cfg.rings.length
    for (const r of rivals) {
      if (r.done && !myDone) ahead++
      else if (!myDone && !r.done) {
        if (r.idx > ringIdx) ahead++
        else if (r.idx === ringIdx) {
          const R = cfg.rings[Math.min(r.idx, cfg.rings.length - 1)]
          const dr = Math.hypot(r.sim.pos.x - R.x, r.sim.pos.z - R.z)
          const dp = Math.hypot(playerSim.pos.x - R.x, playerSim.pos.z - R.z)
          if (dr < dp) ahead++
        }
      }
    }
    return ahead + 1
  }

  function hud(force = false) {
    if (!force && t - lastHud < 0.1) return
    lastHud = t
    const stats = [
      { label: T('名次', 'Place', '順位'), value: `${rank()}/4` },
      { label: T('光環', 'Rings', 'リング'), value: `${ringIdx}/${cfg.rings.length}` },
      { label: T('高度', 'Alt', '高度'), value: `${Math.round(playerSim.pos.y)} m`, warn: playerSim.pos.y < 8 },
      { label: T('空速', 'Airspd', '対気速度'), value: `${Math.round(playerSim.airspeed * 3.6)}`, warn: playerSim.airspeed < 8.5 },
      { label: T('體力', 'Stamina', 'スタミナ'), value: `${Math.round(playerSim.stamina)}%`, warn: playerSim.boostLocked },
    ]
    if (cfg.rule === 'smooth') stats.push({ label: T('平穩度', 'Smooth', '安定度'), value: `${Math.round(smoothness())}`, warn: smoothness() < 70 })
    cb.hud({
      score: Math.max(0, ringsHit * 30 - hits * 40 - crashes * 60),
      timeText: fmtTime(timeLeft()),
      timeWarn: timeLeft() < 15,
      goal: go ? T(`穿越光環 ${ringIdx}/${cfg.rings.length}`, `Rings ${ringIdx}/${cfg.rings.length}`, `リング ${ringIdx}/${cfg.rings.length}`) : T('準備起飛…', 'Get ready…', '準備…'),
      progress: ringIdx / cfg.rings.length,
      stats,
    })
  }

  function finish(win: boolean, reason?: Tri) {
    if (done) return
    done = true
    audio.stopAllLoops()
    const place = rank()
    const finished = ringIdx >= cfg.rings.length
    const placePts = finished ? [500, 350, 220, 100][place - 1] : 0
    const timeB = finished ? Math.round((timeLeft() / cfg.time) * 200) : 0
    const smoothPts = cfg.rule === 'smooth' ? Math.round(smoothness()) : 0
    const raw = placePts + timeB + smoothPts + ringsHit * 30 - hits * 40 - crashes * 60
    const maxP = 500 + 200 + cfg.rings.length * 30 + (cfg.rule === 'smooth' ? 100 : 0)
    const score = Math.max(0, raw)
    const grade = win ? gradeFor(score / maxP, [0.8, 0.62, 0.42]) : 'D'
    cb.finish({
      win,
      score,
      grade,
      failReason: reason,
      rows: [
        { label: T('最終名次', 'Final place', '最終順位'), value: finished ? `${place}/4` : '—' },
        { label: T('穿越光環', 'Rings passed', '通過リング'), value: `${ringsHit}/${cfg.rings.length}` },
        { label: T('剩餘時間', 'Time left', '残り時間'), value: fmtTime(timeLeft()) },
        ...(cfg.rule === 'smooth' ? [{ label: T('飛行平穩度', 'Smoothness', '飛行安定度'), value: `${Math.round(smoothness())}` }] : []),
        ...(cfg.obstacles ? [{ label: T('撞到障礙', 'Obstacle hits', '障害物衝突'), value: String(hits) }] : []),
        { label: T('墜地次數', 'Crashes', '墜落回数'), value: String(crashes) },
        { label: T('失誤罰時', 'Penalty time', 'ペナルティ'), value: `${penalty}s` },
      ],
    })
  }

  function endRace() {
    const finished = ringIdx >= cfg.rings.length
    if (!finished) return finish(false, T('時間到了！', 'Time is up!', 'タイムアップ！'))
    const place = rank()
    if (cfg.rule === 'smooth') {
      if (smoothness() < 70) return finish(false, T(`平穩度只有 ${Math.round(smoothness())} 分，需要 70 分以上。`, `Smoothness was ${Math.round(smoothness())} — you need 70+.`, `安定度は${Math.round(smoothness())}点。70点以上が必要です。`))
      return finish(true)
    }
    const need = cfg.rule === 'place1' ? 1 : 2
    if (place <= need) finish(true)
    else finish(false, T(`名次第 ${place}，需要前 ${need} 名。`, `You placed ${place}; you need top ${need}.`, `${place}位でした。${need}位以内が必要です。`))
  }

  function relaunch(sim: FlightSim, idx: number) {
    const R = cfg.rings[Math.min(idx, cfg.rings.length - 1)]
    sim.relaunch(Math.atan2(R.x - sim.pos.x, Math.max(10, R.z - sim.pos.z)), 18, 13)
  }

  function stepPlayer(dt: number) {
    prevPos.copy(playerSim.pos)
    const pitch = (input.down('down') ? 1 : 0) - (input.down('up') ? 1 : 0)
    const steer = (input.down('left') ? 1 : 0) - (input.down('right') ? 1 : 0)
    const was = playerSim.boosting
    const r0 = playerSim.rough
    playerSim.step(dt, t, pitch, steer, input.down('boost'))
    // smoothness: control roughness + hard banking + violent vertical motion
    simRough += playerSim.rough - r0
    simRough += Math.max(0, Math.abs(playerSim.bank) - 0.6) * 1.6 * dt + Math.max(0, Math.abs(playerSim.climb) - 4.5) * 0.18 * dt
    if (playerSim.boosting && !was) {
      audio.whoosh()
      if (!boostedOnce) {
        boostedOnce = true
        cb.hint(T('拉線衝刺耗體力，放開會恢復。', 'Dashing uses stamina; it recovers when you let go.', 'ダッシュはスタミナを消費、離すと回復します。'))
      }
    }
    if (playerSim.pos.y < 0.7) {
      crashes++
      penalty += 5
      audio.crash(1)
      cam.shake = 0.8
      cb.banner(T('墜地！罰時 5 秒', 'Crash! +5 s', '墜落！+5秒'), 1100)
      relaunch(playerSim, ringIdx)
      prevPos.copy(playerSim.pos)
    }
    if (playerSim.pos.y > 150) playerSim.vel.y -= 16 * dt
    if (Math.abs(playerSim.pos.x) > 260) playerSim.vel.x += (playerSim.pos.x > 0 ? -1 : 1) * 16 * dt
    if (playerSim.pos.z < -40) playerSim.vel.z += 14 * dt
    // rings
    if (ringIdx < cfg.rings.length) {
      const res = rings.test(ringIdx, prevPos, playerSim.pos)
      if (res === 'pass') {
        rings.mark(ringIdx, 'passed')
        ringIdx++
        ringsHit++
        audio.coin()
        cb.banner(T(`光環 ${ringIdx}/${cfg.rings.length}`, `Ring ${ringIdx}/${cfg.rings.length}`, `リング ${ringIdx}/${cfg.rings.length}`), 700)
      } else if (res === 'miss') {
        rings.mark(ringIdx, 'missed')
        ringIdx++
        penalty += 4
        audio.wrong()
        cb.banner(T('漏環！罰時 4 秒', 'Missed! +4 s', '通過ミス！+4秒'), 1000)
      }
    }
    // obstacles
    hitCd = Math.max(0, hitCd - dt)
    for (const ob of obstacles) {
      const dx = playerSim.pos.x - ob.x
      const dz = playerSim.pos.z - ob.z
      let hit = false
      if (ob.kind === 'turbine') hit = Math.hypot(dx, dz) < 3 && playerSim.pos.y < 48 ? true : Math.hypot(dx, playerSim.pos.y - 47, dz) < 10
      else hit = Math.hypot(dx, playerSim.pos.y - ob.y, dz) < ob.r
      if (hit && hitCd <= 0) {
        hitCd = 1.4
        hits++
        playerSim.vel.multiplyScalar(0.5)
        cam.shake = 0.7
        audio.crash(0.8)
        cb.banner(T('撞到了！減速', 'Hit! Slowed down', '衝突！減速'), 900)
      }
    }
    if (ringIdx >= cfg.rings.length) endRace()
  }

  function stepRivals(dt: number) {
    for (const r of rivals) {
      if (r.done) continue
      r.prev.copy(r.sim.pos)
      const R = cfg.rings[Math.min(r.idx, cfg.rings.length - 1)]
      const ctl = autopilot(r.sim, R.x + R.nx * 8, R.y, R.z + R.nz * 8, r.skill, avoidList)
      r.sim.step(dt, t, ctl.pitch, ctl.steer, ctl.boost)
      if (r.sim.pos.y < 0.7) relaunch(r.sim, r.idx)
      if (r.sim.pos.y > 150) r.sim.vel.y -= 16 * dt
      const res = rings.test(r.idx, r.prev, r.sim.pos)
      if (res) {
        r.idx++
        if (res === 'miss') r.misses++
        if (r.idx >= cfg.rings.length) {
          r.done = true
          r.doneT = raceT
          finishedCount++
        }
      }
      for (const ob of obstacles) {
        const d = Math.hypot(r.sim.pos.x - ob.x, r.sim.pos.y - (ob.kind === 'turbine' ? 40 : ob.y), r.sim.pos.z - ob.z)
        if (d < ob.r * 0.8) r.sim.vel.multiplyScalar(0.985)
      }
    }
  }

  stage.onFrame = (dt) => {
    if (!started || paused || done) {
      if (!done) cam.update(playerSim, dt)
      return
    }
    t += dt
    if (!go) {
      // countdown 3-2-1-GO
      const c = Math.ceil(3 - t)
      if (c !== countStep && c >= 1) {
        countStep = c
        cb.banner(String(c), 700)
        audio.tick()
      }
      if (t >= 3) {
        go = true
        cb.banner(T('起飛！', 'Go!', 'スタート！'), 900)
        audio.horn()
        audio.startWind()
      }
      // hold everyone in the air with idle flight so nobody drops during the countdown
      for (const s of [playerSim, ...rivals.map((r) => r.sim)]) s.step(0, t, 0, 0, false)
    } else {
      raceT += dt
      if (!hintShown && raceT > 1) {
        hintShown = true
        cb.hint(cfg.hint)
      }
      stepPlayer(dt)
      stepRivals(dt)
      if (raceT + penalty >= cfg.time && !done) endRace()
      audio.setWind(clamp(playerSim.airspeed / 28, 0.1, 1))
    }
    wind.at(playerSim.pos.x, playerSim.pos.y, playerSim.pos.z, t, tmpW)
    const rel = new THREE.Vector3().copy(tmpW).sub(playerSim.vel)
    streaks.update(dt, stage.camera.position, tmpW, rel)
    viz.update(t)
    rings.animate(ringIdx, t)
    for (const ob of obstacles) {
      if (ob.kind === 'balloon') ob.obj.position.y = ob.y + Math.sin(t * 1.2 + ob.phase) * 1.8
      if (ob.kind === 'birds') {
        const a = t * 0.8 + ob.phase
        ob.x = ob.ox + Math.cos(a) * 14
        ob.z = ob.oz + Math.sin(a) * 14
        ob.obj.position.set(ob.x, ob.y + Math.sin(a * 2) * 2, ob.z)
        ob.obj.rotation.y = -a
      }
      if (ob.rotor) ob.rotor.rotation.z += dt * 1.5
    }
    player.sync(t)
    rivals.forEach((r) => r.actor.sync(t))
    blob.position.set(playerSim.pos.x, 0.06, playerSim.pos.z)
    blob.scale.setScalar(1.2 + playerSim.pos.y * 0.05)
    ;(blob.material as THREE.MeshBasicMaterial).opacity = clamp(1 - playerSim.pos.y / 90, 0.15, 0.9)
    cam.update(playerSim, dt)
    sunRig.follow(playerSim.pos)
    hud()
  }

  player.sync(0)
  rivals.forEach((r) => r.actor.sync(0))
  cam.update(playerSim, 0.016)
  stage.start()
  stage.paused = false

  if (import.meta.env.DEV)
    (window as unknown as { __dbg?: () => unknown }).__dbg = () => ({
      t,
      raceT,
      ringIdx,
      smooth: smoothness(),
      rough: simRough,
      pos: playerSim.pos.toArray(),
      rivals: rivals.map((r) => ({ idx: r.idx, done: r.done, t: r.doneT, y: r.sim.pos.y, z: r.sim.pos.z, rough: r.sim.rough, misses: r.misses })),
      penalty,
      finishedCount,
    })

  return {
    start() {
      started = true
      hud(true)
    },
    setPaused(p) {
      paused = p
      if (!p && started && !done && go) audio.startWind()
    },
    dispose() {
      done = true
      audio.stopAllLoops()
      stage.dispose()
    },
  }
}

export default create
