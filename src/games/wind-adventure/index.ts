import * as THREE from 'three'
import { T, type Tri } from '../../localization'
import { audio } from '../common/audio'
import { WindStreaks } from '../common/effects'
import { Stage } from '../common/engine'
import { AirViz, FlightCam, FlightSim, KiteActor, RingSet, Wind, buildScenery, type RingDef, type Thermal  , type WindOpts } from '../common/flight'
import { blobShadow, clamp, makeSun, rng } from '../common/three-utils'
import { fmtTime, gradeFor, type GameFactory, type GameInstance, type GameOptions } from '../common/types'

type Goal = 'climb' | 'band' | 'dist'

interface LevelCfg {
  goal: Goal
  wind: WindOpts
  start: { x: number; y: number; z: number }
  rings: RingDef[]
  time: number
  /** distance goal (m) along +z */
  dist?: number
  /** altitude to reach first (level 1) */
  alt?: number
  band?: [number, number]
  bandTime?: number
  length: number
  coast: boolean
  turbines: [number, number][]
  hints: { at: number; tri: Tri }[]
}

const ring = (x: number, y: number, z: number, r = 11): RingDef => ({ x, y, z, r, nx: 0, nz: 1 })

function levelCfg(level: number): LevelCfg {
  const r = rng(level * 17)
  const thermalsAlong = (z0: number, z1: number, step: number, xs: number[], w = 4.2, rad = 22): Thermal[] => {
    const out: Thermal[] = []
    let k = 0
    for (let z = z0; z <= z1; z += step) out.push({ x: xs[k++ % xs.length] + (r() - 0.5) * 16, z: z + (r() - 0.5) * 30, r: rad + r() * 6, w: w + r() * 1.5, top: 75 + r() * 25 })
    return out
  }
  switch (level) {
    case 1:
      return {
        goal: 'climb',
        wind: { base: [0, -5], gust: 1.5, thermals: [{ x: 0, z: 45, r: 24, w: 4.8, top: 80 }, { x: -14, z: 130, r: 24, w: 4.5, top: 80 }, { x: 10, z: 205, r: 24, w: 4.5, top: 80 }], seed: 2 },
        start: { x: 0, y: 9, z: 0 },
        rings: [ring(0, 34, 70), ring(-10, 38, 150), ring(6, 34, 230)],
        time: 150,
        alt: 30,
        length: 700,
        coast: true,
        turbines: [[90, 120], [90, 260]],
        hints: [
          { at: 1.5, tri: T('頂著風起飛！按 S / ↓ 拉高機頭、W / ↑ 俯衝；黃色光柱是上升氣流。', 'Lift off into the wind! S / ↓ pitches up, W / ↑ dives. The golden columns are thermals.', '向かい風で離陸！S/↓で機首上げ、W/↑で降下。金色の柱は上昇気流です。') },
          { at: 20, tri: T('風城小知識：九降風通常指秋冬時節的強勁東北季風。', 'Fun fact: the “Jiujiang wind” usually means the strong north-east monsoon of autumn and winter.', '豆知識：「九降風」は主に秋冬に吹く強い北東季風を指します。') },
        ],
      }
    case 2:
      return {
        goal: 'band',
        wind: { base: [3, -6], gust: 4, thermals: [{ x: -40, z: 70, r: 26, w: 4.5, top: 90 }, { x: 55, z: 120, r: 26, w: 4.5, top: 90 }, { x: -25, z: 190, r: 26, w: 4.5, top: 90 }, { x: 60, z: 40, r: 24, w: 4, top: 90 }, { x: 5, z: 150, r: 24, w: 4, top: 90 }], seed: 5 },
        start: { x: 0, y: 28, z: 120 },
        rings: [],
        time: 150,
        band: [20, 40],
        bandTime: 45,
        length: 400,
        coast: true,
        turbines: [[120, 60], [120, 200]],
        hints: [
          { at: 1.5, tri: T('留在 20–40 公尺高度帶內。陣風會把你吹散，找上升氣流補高度！', 'Stay between 20 and 40 m. Gusts will push you — find thermals to refill your height!', '高度20〜40mの帯を保とう。突風に注意、上昇気流で高度を補給！') },
          { at: 30, tri: T('提示：W / ↑ 俯衝換速度，再 S / ↓ 拉起可以換回高度。', 'Tip: dive with W / ↑ for speed, then pull up with S / ↓ to trade it back for height.', 'ヒント：W/↑で加速し、S/↓で引き起こして高度に変換。') },
        ],
      }
    case 3:
      return {
        goal: 'dist',
        wind: { base: [0, 4.5], gust: 2.5, lanes: [{ x0: -70, x1: 70, z0: 120, z1: 380, y0: 12, y1: 55, dz: 10 }, { x0: -70, x1: 70, z0: 470, z1: 720, y0: 12, y1: 55, dz: 10 }, { x0: -70, x1: 70, z0: 810, z1: 1080, y0: 12, y1: 55, dz: 10 }], seed: 8 },
        start: { x: 0, y: 30, z: 0 },
        rings: [ring(0, 32, 250, 13), ring(0, 38, 600, 13), ring(0, 34, 950, 13)],
        time: 85,
        dist: 1200,
        length: 1300,
        coast: true,
        turbines: [[100, 300], [100, 650], [100, 1000]],
        hints: [
          { at: 1.5, tri: T('順風光帶（青綠色方塊）內風速更快！飛進去加速，Shift 拉線衝刺。', 'Wind inside the green lane boxes is faster! Fly in to speed up; hold Shift to pull the line.', '緑のレーン内は風が強い！飛び込んで加速、Shiftで糸を引いてダッシュ。') },
        ],
      }
    case 4:
      return {
        goal: 'dist',
        wind: { base: [0, -9], gust: 3, thermals: thermalsAlong(80, 700, 105, [-18, 20], 5.2, 24), seed: 11 },
        start: { x: 0, y: 32, z: 0 },
        rings: [],
        time: 170,
        dist: 700,
        length: 820,
        coast: true,
        turbines: [[100, 200], [100, 520]],
        hints: [
          { at: 1.5, tri: T('正面逆風！W / ↑ 俯衝才有足夠空速前進，沒高度了就找上升氣流盤旋補高。', 'Strong headwind! Dive with W / ↑ to keep airspeed, then circle a thermal when you run low.', '強い向かい風！W/↑で降下して速度を確保、高度が減ったら上昇気流で補おう。') },
          { at: 40, tri: T('風城小知識：新竹曬米粉需要乾燥又穩定的風，九降風是重要的天然條件之一。', 'Fun fact: drying rice noodles needs dry, steady wind, and the Jiujiang wind is one natural helper.', '豆知識：ビーフン干しには乾いた安定した風が必要で、九降風は大切な自然条件のひとつです。') },
        ],
      }
    default:
      return {
        goal: 'dist',
        wind: { base: [-5, -2.5], gust: 3, sea: { xMax: 0, sink: 1.7 }, thermals: thermalsAlong(160, 2950, 190, [60, 110, 80, 140], 4.8, 26), seed: 14 },
        start: { x: 80, y: 38, z: 0 },
        rings: [],
        time: 300,
        dist: 3000,
        length: 3100,
        coast: true,
        turbines: Array.from({ length: 8 }, (_, i) => [150, 200 + i * 380] as [number, number]),
        hints: [
          { at: 1.5, tri: T('沿海岸往北飛 3,000 公尺。陸地（右側）有上升氣流，海面（左側）空氣會下沉！', 'Fly 3,000 m north along the coast. Thermals rise over land (right); air sinks over the sea (left)!', '海岸沿いに北へ3,000m。陸（右）は上昇気流、海（左）は下降気流です！') },
          { at: 45, tri: T('東北季風吹向西南，會把你推向海面——要往右修正。', 'The north-east monsoon pushes you toward the sea — keep correcting to the right.', '北東モンスーンが海側へ押し流します。右へ補正し続けよう。') },
        ],
      }
  }
}

const create: GameFactory = (o: GameOptions): GameInstance => {
  const { input, cb, level } = o
  const cfg = levelCfg(level)
  const stage = new Stage(o.container, input, { quality: o.quality, fov: 60, near: 0.3, far: 3500 })
  const scene = stage.scene
  buildScenery(scene, { length: cfg.length, coast: cfg.coast, seed: level * 7, turbines: cfg.turbines, quality: o.quality })
  const sunRig = makeSun(scene, 'low', 0xfff1d6, 2.4, 40)
  const wind = new Wind(cfg.wind)
  const sim = new FlightSim(wind)
  sim.reset(cfg.start.x, cfg.start.y, cfg.start.z, level === 2 ? Math.PI : 0, 13)
  const actor = new KiteActor(sim, scene, [0xff7a2f, 0xffcb4f, 0x2ea4e0])
  const cam = new FlightCam(stage.camera)
  const viz = new AirViz(scene, wind)
  const rings = new RingSet(scene, cfg.rings)
  const streaks = new WindStreaks(90, 120, 0.4)
  scene.add(streaks.mesh)
  const blob = blobShadow(6)
  scene.add(blob)
  const tmpW = new THREE.Vector3()
  const prevPos = new THREE.Vector3()

  // altitude band visual (level 2)
  if (cfg.band) {
    for (const y of cfg.band) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), new THREE.MeshBasicMaterial({ color: y === cfg.band[0] ? 0x4cd98a : 0xff7a5a, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false, fog: false }))
      p.rotation.x = -Math.PI / 2
      p.position.set(0, y, 120)
      scene.add(p)
      const grid = new THREE.GridHelper(420, 14, 0xffffff, 0xffffff)
      ;(grid.material as THREE.Material).opacity = 0.25
      ;(grid.material as THREE.Material).transparent = true
      grid.position.set(0, y, 120)
      scene.add(grid)
    }
  }
  // distance goal marker
  if (cfg.dist) {
    const flag = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 80, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xffcb4f, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false, fog: false }))
    flag.position.set(cfg.start.x, 40, cfg.dist)
    scene.add(flag)
    const bar = new THREE.Mesh(new THREE.BoxGeometry(160, 0.3, 4), new THREE.MeshBasicMaterial({ color: 0xffffff }))
    bar.position.set(cfg.start.x, 0.2, cfg.dist)
    scene.add(bar)
  }

  /* ---- state ---- */
  let t = 0
  let started = false
  let paused = false
  let done = false
  let crashes = 0
  let ringIdx = 0
  let ringsHit = 0
  let reachedAlt = cfg.goal !== 'climb'
  let bandTime = 0
  let maxAlt = 0
  let boostedOnce = false
  let thermalHint = false
  let lastHud = 0
  let lastBoundHint = -10
  let peakClimb = 0
  let hintIdx = 0
  let distFlown = 0

  const progress = () => {
    if (cfg.goal === 'climb') return reachedAlt ? 0.34 + 0.66 * (ringIdx / cfg.rings.length) : clamp(sim.pos.y / (cfg.alt ?? 30), 0, 1) * 0.34
    if (cfg.goal === 'band') return clamp(bandTime / (cfg.bandTime ?? 45), 0, 1)
    return clamp((sim.pos.z - cfg.start.z) / ((cfg.dist ?? 1000) - cfg.start.z), 0, 1)
  }
  const goalText = (): Tri => {
    if (cfg.goal === 'climb') return reachedAlt ? T(`穿過光環 ${ringIdx}/${cfg.rings.length}`, `Rings ${ringIdx}/${cfg.rings.length}`, `リング ${ringIdx}/${cfg.rings.length}`) : T(`爬升到 ${cfg.alt} 公尺`, `Climb to ${cfg.alt} m`, `高度${cfg.alt}mまで上昇`)
    if (cfg.goal === 'band') return T(`高度帶累計 ${Math.floor(bandTime)}/${cfg.bandTime} 秒`, `In band ${Math.floor(bandTime)}/${cfg.bandTime} s`, `高度帯 ${Math.floor(bandTime)}/${cfg.bandTime} 秒`)
    return T(`飛行距離 ${Math.max(0, Math.floor(sim.pos.z))}/${cfg.dist} m`, `Distance ${Math.max(0, Math.floor(sim.pos.z))}/${cfg.dist} m`, `飛行距離 ${Math.max(0, Math.floor(sim.pos.z))}/${cfg.dist} m`)
  }
  const scoreNow = () => Math.round(progress() * 300 + ringsHit * 50 - crashes * 90)

  function hud(force = false) {
    if (!force && t - lastHud < 0.1) return
    lastHud = t
    wind.at(sim.pos.x, sim.pos.y, sim.pos.z, t, tmpW)
    const lift = tmpW.y
    const inBand = cfg.band && sim.pos.y >= cfg.band[0] && sim.pos.y <= cfg.band[1]
    cb.hud({
      score: Math.max(0, scoreNow()),
      timeText: fmtTime(Math.max(0, cfg.time - t)),
      timeWarn: cfg.time - t < 15,
      goal: goalText(),
      progress: progress(),
      stats: [
        { label: T('高度', 'Alt', '高度'), value: `${Math.round(sim.pos.y)} m`, warn: sim.pos.y < 8 || (cfg.band ? !inBand : false) },
        { label: T('空速', 'Airspd', '対気速度'), value: `${Math.round(sim.airspeed * 3.6)}`, warn: sim.airspeed < 8.5 },
        { label: T('升降', 'Climb', '昇降'), value: `${sim.climb >= 0 ? '+' : ''}${sim.climb.toFixed(1)}` },
        { label: T('空氣', 'Air', '気流'), value: lift > 0.6 ? `↑${lift.toFixed(1)}` : lift < -0.6 ? `↓${(-lift).toFixed(1)}` : '·', warn: lift < -0.6 },
        { label: T('體力', 'Stamina', 'スタミナ'), value: `${Math.round(sim.stamina)}%`, warn: sim.boostLocked },
        { label: T('墜地', 'Crashes', '墜落'), value: `${crashes}/3`, warn: crashes >= 2 },
      ],
    })
  }

  function finish(win: boolean, reason?: Tri) {
    if (done) return
    done = true
    audio.stopAllLoops()
    const remain = Math.max(0, cfg.time - t)
    const prog = progress()
    const timeB = win ? Math.round((remain / cfg.time) * 300) : 0
    const raw = Math.round(prog * 300) + (win ? 200 : 0) + timeB + ringsHit * 50 - crashes * 90
    const maxP = 300 + 200 + 300 + cfg.rings.length * 50
    const score = Math.max(0, raw)
    const grade = win ? gradeFor(score / maxP, [0.78, 0.58, 0.38]) : 'D'
    cb.finish({
      win,
      score,
      grade,
      failReason: reason,
      rows: [
        { label: T('剩餘時間', 'Time left', '残り時間'), value: fmtTime(remain) },
        { label: T('任務進度', 'Progress', '達成度'), value: `${Math.round(prog * 100)}%` },
        { label: T('最高高度', 'Peak altitude', '最高高度'), value: `${Math.round(maxAlt)} m` },
        ...(cfg.rings.length ? [{ label: T('穿越光環', 'Rings passed', '通過リング'), value: `${ringsHit}/${cfg.rings.length}` }] : []),
        { label: T('飛行距離', 'Distance flown', '飛行距離'), value: `${Math.round(distFlown)} m` },
        { label: T('墜地次數', 'Crashes', '墜落回数'), value: String(crashes) },
      ],
    })
  }

  function crash(why: Tri) {
    crashes++
    audio.crash(1)
    cam.shake = 0.8
    if (crashes >= 3) {
      finish(false, T('墜地三次，任務失敗。', 'Three crashes — mission failed.', '3回墜落。ミッション失敗。'))
      return
    }
    cb.banner(why, 1300)
    sim.relaunch(level === 2 ? Math.PI : 0, 16, 13)
    prevPos.copy(sim.pos)
  }

  function step(dt: number) {
    t += dt
    prevPos.copy(sim.pos)
    const pitch = (input.down('down') ? 1 : 0) - (input.down('up') ? 1 : 0)
    const steer = (input.down('left') ? 1 : 0) - (input.down('right') ? 1 : 0)
    const wasB = sim.boosting
    sim.step(dt, t, pitch, steer, input.down('boost'))
    if (sim.boosting && !wasB) {
      audio.whoosh()
      if (!boostedOnce) {
        boostedOnce = true
        cb.hint(T('拉線衝刺會消耗體力，放開後會慢慢恢復。', 'Pulling the line uses stamina; it recovers when you let go.', '糸を引くとスタミナを消費し、離すと回復します。'))
      }
    }
    // soft arena limits
    const lim = level === 5 ? { x0: -140, x1: 260 } : { x0: -230, x1: 230 }
    if (sim.pos.x < lim.x0 || sim.pos.x > lim.x1) {
      sim.vel.x += (sim.pos.x < lim.x0 ? 1 : -1) * 14 * dt
      if (t - lastBoundHint > 6) {
        lastBoundHint = t
        cb.hint(T('離場地太遠了，被風推回來！', 'Too far from the course — the wind pushes you back!', 'コースから離れすぎ。風が押し戻します！'))
      }
    }
    if (level === 2) {
      const d = Math.hypot(sim.pos.x, sim.pos.z - 120)
      if (d > 280) {
        sim.vel.x += (-sim.pos.x / d) * 12 * dt
        sim.vel.z += (-(sim.pos.z - 120) / d) * 12 * dt
      }
    }
    if (sim.pos.z < -60 && level !== 2) sim.vel.z += 12 * dt
    if (sim.pos.y > 140) sim.vel.y -= 14 * dt
    // ground / sea contact
    if (sim.pos.y < 0.7) {
      crash(sim.pos.x < 0 && cfg.coast ? T('掉進海裡了！重新起飛', 'Splash! Relaunching', '海に落ちた！再発進') : T('墜地！重新起飛', 'Crashed! Relaunching', '墜落！再発進'))
    }
    maxAlt = Math.max(maxAlt, sim.pos.y)
    distFlown += Math.hypot(sim.pos.x - prevPos.x, sim.pos.y - prevPos.y, sim.pos.z - prevPos.z)
    peakClimb = Math.max(peakClimb, sim.climb)

    // thermal hint
    wind.at(sim.pos.x, sim.pos.y, sim.pos.z, t, tmpW)
    if (!thermalHint && tmpW.y > 2.2) {
      thermalHint = true
      cb.hint(T('你正在上升氣流裡！維持盤旋（持續轉彎）可以一直往上。', 'You are in a thermal! Keep circling to keep climbing.', '上昇気流に入りました！旋回し続ければ上昇し続けられます。'))
      audio.ding()
    }

    // goals
    if (cfg.goal === 'climb' && !reachedAlt && sim.pos.y >= (cfg.alt ?? 30)) {
      reachedAlt = true
      audio.arrive()
      cb.banner(T(`已達 ${cfg.alt} 公尺！`, `${cfg.alt} m reached!`, `${cfg.alt}m 到達！`), 1100)
    }
    if (cfg.band) {
      if (sim.pos.y >= cfg.band[0] && sim.pos.y <= cfg.band[1]) bandTime += dt
    }
    if (ringIdx < cfg.rings.length && (reachedAlt || cfg.goal !== 'climb')) {
      const res = rings.test(ringIdx, prevPos, sim.pos)
      if (res === 'pass') {
        rings.mark(ringIdx, 'passed')
        ringIdx++
        ringsHit++
        audio.coin()
        cb.banner(T(`光環 ${ringIdx}/${cfg.rings.length}`, `Ring ${ringIdx}/${cfg.rings.length}`, `リング ${ringIdx}/${cfg.rings.length}`), 800)
      } else if (res === 'miss') {
        cb.hint(T('差一點！從光環中心穿過。', 'Close! Fly through the middle of the ring.', 'おしい！リングの中心を通ろう。'))
      }
    }
    // hints
    while (hintIdx < cfg.hints.length && t >= cfg.hints[hintIdx].at) cb.hint(cfg.hints[hintIdx++].tri)

    // win / lose
    if (cfg.goal === 'climb' && reachedAlt && ringIdx >= cfg.rings.length) finish(true)
    else if (cfg.goal === 'band' && bandTime >= (cfg.bandTime ?? 45)) finish(true)
    else if (cfg.goal === 'dist' && sim.pos.z >= (cfg.dist ?? 1000)) {
      if (cfg.rings.length && ringIdx < cfg.rings.length) {
        // rings are optional bonuses on distance levels
      }
      finish(true)
    } else if (t >= cfg.time) finish(false, T('時間到了！', 'Time is up!', 'タイムアップ！'))
  }

  stage.onFrame = (dt) => {
    if (!started || paused || done) {
      if (!done) cam.update(sim, dt)
      return
    }
    step(dt)
    audio.setWind(clamp(sim.airspeed / 28, 0.1, 1))
    wind.at(sim.pos.x, sim.pos.y, sim.pos.z, t, tmpW)
    const rel = new THREE.Vector3().copy(tmpW).sub(sim.vel)
    streaks.update(dt, stage.camera.position, tmpW, rel)
    viz.update(t)
    rings.animate(ringIdx, t)
    actor.sync(t)
    // blob shadow on the ground
    blob.position.set(sim.pos.x, 0.06, sim.pos.z)
    const s = 1.2 + sim.pos.y * 0.05
    blob.scale.setScalar(s)
    ;(blob.material as THREE.MeshBasicMaterial).opacity = clamp(1 - sim.pos.y / 90, 0.15, 0.9)
    cam.update(sim, dt)
    sunRig.follow(sim.pos)
    hud()
  }

  actor.sync(0)
  cam.update(sim, 0.016)
  stage.start()
  stage.paused = false

  if (import.meta.env.DEV) (window as unknown as { __dbg?: () => unknown }).__dbg = () => ({ pos: sim.pos.toArray(), vel: sim.vel.toArray(), air: sim.airspeed, bank: sim.bank, alpha: sim.alpha, t, crashes, bandTime, ringIdx, reachedAlt })

  return {
    start() {
      started = true
      audio.startWind()
      cb.banner(T('起飛！', 'Take off!', '離陸！'), 900)
      hud(true)
    },
    setPaused(p) {
      paused = p
      if (!p && started && !done) audio.startWind()
    },
    dispose() {
      done = true
      audio.stopAllLoops()
      stage.dispose()
    },
  }
}

export default create
