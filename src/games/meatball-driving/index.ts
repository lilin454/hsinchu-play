import * as THREE from 'three'
import { T, type Tri } from '../../localization'
import { audio } from '../common/audio'
import { circleVsBox, toLocal } from '../common/collide'
import { Puffs, WindStreaks } from '../common/effects'
import { Stage } from '../common/engine'
import { makeMeatballCar } from '../common/models'
import { angleDiff, blobShadow, clamp, damp, makeSun, skyTexture, wrapAngle, cloudSprite, rng } from '../common/three-utils'
import { fmtTime, gradeFor, type GameFactory, type GameInstance, type GameOptions } from '../common/types'
import { buildWorld, type World } from './world'

const R = 1.1

const create: GameFactory = (o: GameOptions): GameInstance => {
  const { input, cb, level } = o
  const stage = new Stage(o.container, input, { quality: o.quality, fov: 62, near: 0.1, far: 1600 })
  const scene = stage.scene
  const world: World = (() => {
    const w = buildWorld(level, scene)
    return w
  })()
  scene.background = skyTexture(world.sky)
  scene.fog = new THREE.FogExp2(0xd8eefb, world.fog)
  const sunRig = makeSun(scene, o.quality, 0xfff1d6, 2.6, 46)
  const rand = rng(level * 13)
  for (let i = 0; i < 14; i++) {
    const c = cloudSprite(160 + rand() * 120, 0.85)
    c.position.set((rand() - 0.5) * 900, 130 + rand() * 80, (rand() - 0.2) * 1100)
    scene.add(c)
  }

  const puffs = new Puffs()
  scene.add(puffs.group)
  const car = makeMeatballCar(R)
  scene.add(car.root)
  const blob = blobShadow(4.2)
  scene.add(blob)
  const streaks = level === 4 ? new WindStreaks(70, 170, 0.45) : null
  if (streaks) scene.add(streaks.mesh)

  // ---- state
  const S = {
    x: world.start.x,
    z: world.start.z,
    y: 0,
    vx: 0,
    vz: 0,
    vy: 0,
    h: world.start.h,
    steer: 0,
    sq: 0,
    camH: world.start.h,
    shake: 0,
    hint: 0,
  }
  let t = 0
  let started = false
  let paused = false
  let done = false
  let view: 'first' | 'third' = o.view
  let gi = 0
  const gateS = world.gates.map((g) => world.progressOf(g.x, g.z) * world.totalLength)
  let timeBonus = 0
  let collisions = 0
  let coneHits = 0
  let offTime = 0
  let speedViol = 0
  let gatePts = 0
  let tokenPts = 0
  let quizPts = 0
  let quizRight = 0
  let tokens = 0
  let hitCooldown = 0
  let lastHud = 0
  let waitingQuiz = false
  let maxSpeed = 0
  const bumpInside = new Set<number>()
  const hintsDone = new Set<number>()
  let parkStage = 0
  let parkHold = 0
  let parkStageT = 0
  const parkScores: number[] = []
  let parkAcc = 0
  const isPark = !!world.park
  let wasAir = false
  let zoneWarned = false

  if (world.park) world.park[0].frame.material = (world.park[0].frame.material as THREE.MeshBasicMaterial).clone()
  const camLook = new THREE.Vector3()

  if (view === 'first') car.driverGroup.visible = false

  // initial hud / hint
  const goalFor = (): Tri => {
    if (isPark) return world.park![Math.min(parkStage, world.park!.length - 1)].label
    return gates()
  }
  const gates = (): Tri =>
    world.gates.length
      ? T(`檢查門 ${gi}/${world.gates.length}`, `Gates ${gi}/${world.gates.length}`, `ゲート ${gi}/${world.gates.length}`)
      : T('抵達終點', 'Reach the finish', 'ゴールを目指そう')

  const timeLimit = () => world.timeLimit + timeBonus
  const scoreNow = () => Math.max(0, gatePts + tokenPts + quizPts - collisions * 40 - coneHits * 20 - offTime * 8 - speedViol * 10)

  function hud(force = false) {
    if (!force && t - lastHud < 0.1) return
    lastHud = t
    const remaining = Math.max(0, timeLimit() - t)
    const vF = S.vx * Math.sin(S.h) + S.vz * Math.cos(S.h)
    const stats: { label: Tri; value: string; warn?: boolean }[] = [
      { label: T('時速', 'Speed', '速度'), value: `${Math.round(Math.abs(vF) * 3.6)}` },
      { label: T('碰撞', 'Crashes', '衝突'), value: String(collisions), warn: collisions >= 6 },
    ]
    if (level === 4) {
      const w = world.windAt!(t)
      const right = -Math.cos(S.h) * w.x + Math.sin(S.h) * w.z
      stats.push({ label: T('風', 'Wind', '風'), value: `${Math.round(w.strength)} ${right > 0 ? '→' : '←'}`, warn: w.strength > 10 })
      stats.push({ label: T('米粉', 'Noodles', 'ビーフン'), value: `${tokens}` })
    }
    if (isPark) stats.push({ label: T('車格', 'Bay', '枠'), value: `${Math.min(parkStage + 1, 2)}/2` })
    cb.hud({
      score: scoreNow(),
      timeText: fmtTime(remaining),
      timeWarn: remaining < 10,
      goal: goalFor(),
      progress: isPark ? parkHold / 1.1 : clamp(world.progressOf(S.x, S.z, S.hint) , 0, 1),
      stats,
    })
  }

  function crashFx(strength: number) {
    audio.crash(strength)
    S.shake = Math.min(0.6, S.shake + 0.12 * strength)
    puffs.emit(new THREE.Vector3(S.x, S.y + 0.8, S.z), 8, 4, 0xcfc7b8)
  }

  function finish(win: boolean, reason?: Tri) {
    if (done) return
    done = true
    audio.stopEngine()
    const completion = win ? 250 : 0
    const remaining = Math.max(0, timeLimit() - t)
    const timeB = win ? Math.round((remaining / timeLimit()) * 250) : 0
    let raw = completion + gatePts + tokenPts + quizPts + timeB - collisions * 40 - coneHits * 20 - offTime * 8 - speedViol * 10
    let parkRows: { label: Tri; value: string }[] = []
    let maxPossible = 250 + world.gates.length * 60 + world.tokens.length * 12 + (world.gates.filter((g) => g.quiz).length * 60) + 250
    if (isPark) {
      const ps = parkScores.reduce((a, b) => a + b, 0)
      raw = ps + (win ? 250 : 0) + timeB - collisions * 50
      maxPossible = 700 + 250 + 250
      parkRows = [{ label: T('停車精準度', 'Parking accuracy', '駐車の正確さ'), value: `${Math.round(parkAcc * 100)}%` }]
    }
    const score = Math.max(0, Math.round(raw))
    const frac = score / maxPossible
    const grade = win ? gradeFor(frac, [0.8, 0.62, 0.4]) : 'D'
    cb.finish({
      win,
      score,
      grade,
      failReason: reason,
      rows: [
        { label: T('剩餘時間', 'Time left', '残り時間'), value: fmtTime(remaining) },
        { label: T('碰撞次數', 'Collisions', '衝突回数'), value: String(collisions) },
        ...(world.gates.length ? [{ label: T('通過檢查門', 'Gates passed', '通過ゲート'), value: `${gi}/${world.gates.length}` }] : []),
        ...(world.tokens.length ? [{ label: T('收集米粉', 'Noodles collected', 'ビーフン'), value: `${tokens}/${world.tokens.length}` }] : []),
        ...(world.gates.some((g) => g.quiz) ? [{ label: T('問答答對', 'Quiz correct', 'クイズ正解'), value: `${quizRight}` }] : []),
        ...parkRows,
        { label: T('最高時速', 'Top speed', '最高速度'), value: `${Math.round(maxSpeed * 3.6)} km/h` },
      ],
    })
  }

  function step(dt: number) {
    const N = 2
    const sdt = dt / N
    const thr = input.down('up')
    const brk = input.down('down')
    const boost = input.down('boost')
    const steerIn = (input.down('left') ? 1 : 0) - (input.down('right') ? 1 : 0)
    S.steer = damp(S.steer, steerIn, 10, dt)
    hitCooldown = Math.max(0, hitCooldown - dt)

    for (let n = 0; n < N; n++) {
      const sh = Math.sin(S.h)
      const ch = Math.cos(S.h)
      // forward (sh,ch), right (-ch, sh)
      let vF = S.vx * sh + S.vz * ch
      let vR = S.vx * -ch + S.vz * sh
      const surf = world.surfaceAt(S.x, S.z, S.hint)
      const onG = S.y <= 0.03 && S.vy <= 0.2
      const maxV = (world.maxSpeed ?? 30) * (boost ? 1.28 : 1)
      if (onG) {
        if (thr) vF += (boost ? 31 : 21) * sdt * (1 - clamp(vF / maxV, 0, 1) * 0.88)
        if (brk) vF -= (vF > 0.6 ? 40 : 11) * sdt
        vF = Math.max(-7, vF)
        const rr = (0.35 + surf.drag * 1.2) * sdt
        vF = Math.abs(vF) < rr ? 0 : vF - Math.sign(vF) * rr
        vF -= vF * (0.05 + surf.drag * 0.12) * sdt
        vR *= Math.exp(-surf.grip * sdt)
      } else {
        vF -= vF * 0.03 * sdt
        vR *= Math.exp(-0.25 * sdt)
      }
      // recompose with the old basis, then add wind
      S.vx = sh * vF + -ch * vR
      S.vz = ch * vF + sh * vR
      if (world.windAt) {
        const w = world.windAt(t)
        const k = onG ? 1 : 1.7
        S.vx += w.x * sdt * 0.75 * k
        S.vz += w.z * sdt * 0.75 * k
      }
      // steering
      const sf = clamp(Math.abs(vF) / 5, 0, 1)
      let yaw = (S.steer * 1.9 * sf) / (1 + Math.abs(vF) * 0.03)
      if (vF < 0) yaw = -yaw
      if (!onG) yaw *= 0.5
      S.h += yaw * sdt
      S.h = wrapAngle(S.h)
      // jump
      if (onG && input.pressed('jump') && n === 0) {
        S.vy = 9.2
        audio.jump()
      }
      // integrate
      S.x += S.vx * sdt
      S.z += S.vz * sdt
      S.vy -= 24 * sdt
      S.y += S.vy * sdt
      if (S.y <= 0) {
        if (S.vy < -3.2) {
          S.sq = clamp(-S.vy * 0.035, 0, 0.35)
          audio.bounce(clamp(-S.vy / 9, 0.3, 1))
          puffs.emit(new THREE.Vector3(S.x, 0.3, S.z), 7, 3)
          S.vy = -S.vy * 0.36
          S.y = 0.001
        } else {
          S.vy = 0
          S.y = 0
        }
      }
      if (S.y > 0.5) wasAir = true

      // ---- collisions with solid boxes
      for (const b of world.boxes) {
        if (S.y > b.h) continue
        const c = circleVsBox(S.x, S.z, R * 0.92, b)
        if (!c) continue
        S.x += c.nx * c.pen
        S.z += c.nz * c.pen
        const vn = S.vx * c.nx + S.vz * c.nz
        if (vn < 0) {
          S.vx -= (1 + 0.42) * vn * c.nx
          S.vz -= (1 + 0.42) * vn * c.nz
          S.vx *= 0.94
          S.vz *= 0.94
          if (-vn > 2.2 && hitCooldown <= 0) {
            collisions++
            hitCooldown = 0.5
            crashFx(clamp(-vn / 8, 0.4, 1.5))
          }
        }
      }
      // ---- road rails
      if (world.railDist && world.road) {
        const nr = world.road.nearest(S.x, S.z, S.hint)
        S.hint = nr.i
        const lim = world.railDist - R * 0.9
        if (Math.abs(nr.d) > lim) {
          const sgn = Math.sign(nr.d)
          // left normal = (tz, -tx)
          const nx = nr.tz * -sgn
          const nz = -nr.tx * -sgn
          const over = Math.abs(nr.d) - lim
          S.x += nx * over
          S.z += nz * over
          const vn = S.vx * nx + S.vz * nz
          if (vn < 0) {
            S.vx -= 1.35 * vn * nx
            S.vz -= 1.35 * vn * nz
            if (-vn > 1.2 && hitCooldown <= 0) {
              collisions++
              hitCooldown = 0.6
              crashFx(clamp(-vn / 6, 0.4, 1.3))
            }
          }
        }
      } else if (world.road) {
        S.hint = world.road.nearest(S.x, S.z, S.hint).i
      }
      // ---- bumps
      world.bumps.forEach((b, i) => {
        const l = toLocal(S.x, S.z, b)
        const inside = Math.abs(l.lx) < b.hx && Math.abs(l.lz) < b.hz + R * 0.6
        if (inside && !bumpInside.has(i) && S.y < b.h + 0.2) {
          bumpInside.add(i)
          const sp = S.vx * Math.sin(S.h) + S.vz * Math.cos(S.h)
          if (sp > 2) {
            S.vy = Math.max(S.vy, clamp(sp * 0.28, 2, 8))
            S.y = Math.max(S.y, 0.05)
            S.vx *= 0.92
            S.vz *= 0.92
            S.sq = 0.18
            audio.bounce(clamp(sp / 20, 0.3, 1))
            if (sp > 15) cb.hint(T('減速丘！太快了會被彈飛。', 'Speed bump! Too fast and you will be launched.', 'スピードバンプ！速すぎると跳ね上げられます。'))
          }
        } else if (!inside) bumpInside.delete(i)
      })
    }

    // ---- cones
    for (const c of world.cones) {
      if (!c.hit) {
        const dx = S.x - c.x
        const dz = S.z - c.z
        const d = Math.hypot(dx, dz)
        if (d < R + 0.45 && S.y < 1.1) {
          c.hit = true
          const nx = -dx / (d || 1)
          const nz = -dz / (d || 1)
          const sp = Math.hypot(S.vx, S.vz)
          c.vx = nx * (3 + sp * 0.5) + S.vx * 0.5
          c.vz = nz * (3 + sp * 0.5) + S.vz * 0.5
          c.vy = 5 + sp * 0.15
          c.spin = (Math.random() - 0.5) * 14
          S.vx *= 0.93
          S.vz *= 0.93
          coneHits++
          audio.crash(0.35)
        }
      } else if (c.t < 1.6) {
        c.t += dt
        c.vy -= 22 * dt
        c.mesh.position.x += c.vx * dt
        c.mesh.position.z += c.vz * dt
        c.mesh.position.y = Math.max(0, c.mesh.position.y + c.vy * dt)
        c.mesh.rotation.x += c.spin * dt
        c.mesh.rotation.z += c.spin * 0.6 * dt
        if (c.mesh.position.y <= 0) {
          c.vx *= 0.9
          c.vz *= 0.9
          c.vy = Math.abs(c.vy) * 0.3
        }
      }
    }

    // ---- tokens
    for (const k of world.tokens) {
      if (k.got) continue
      if (Math.hypot(S.x - k.x, S.z - k.z) < R + 1.1 && S.y < 3) {
        k.got = true
        k.mesh.visible = false
        tokens++
        tokenPts += 12
        audio.coin()
      }
    }

    // ---- gates (sequential; missing one skips it)
    const prog = world.progressOf(S.x, S.z, S.hint) * world.totalLength
    while (gi < world.gates.length) {
      const g = world.gates[gi]
      const d = Math.hypot(S.x - g.x, S.z - g.z)
      if (d < g.r + 0.6 && S.y < 5) {
        gatePts += 60
        gi++
        audio.arrive()
        cb.banner(T(`檢查門 ${gi}/${world.gates.length}`, `Gate ${gi}/${world.gates.length}`, `ゲート ${gi}/${world.gates.length}`), 900)
        if (g.bonusTime) timeBonus += g.bonusTime
        g.glow?.forEach((m) => {
          m.color.set(0x4cd98a)
          m.emissive.set(0x4cd98a)
        })
        if (g.hint) cb.hint(g.hint)
        if (g.quiz) {
          waitingQuiz = true
          const gq = g.quiz
          void cb.quiz({ ...gq, title: T('新竹探索問答', 'Hsinchu quiz', '新竹クイズ') }).then((ok) => {
            waitingQuiz = false
            if (ok) {
              quizPts += 60
              quizRight++
              cb.banner(T('答對了！+60', 'Correct! +60', '正解！+60'), 900)
            }
          })
        }
      } else if (prog > gateS[gi] + 14) {
        // drove past it
        g.glow?.forEach((m) => {
          m.color.set(0xb0b8c0)
          m.emissive.set(0x555555)
        })
        gi++
        cb.hint(T('漏掉一個檢查門了！', 'You missed a gate!', 'ゲートを逃しました！'))
      } else break
    }
    // next gate pulse
    world.gates.forEach((g, i) => {
      if (!g.glow) return
      if (i === gi) g.glow[0].emissiveIntensity = 0.6 + 0.5 * Math.sin(t * 6)
      else if (i > gi) g.glow[0].emissiveIntensity = 0.25
    })

    // ---- zones (speed limit)
    if (world.zones) {
      const vF = S.vx * Math.sin(S.h) + S.vz * Math.cos(S.h)
      for (const z of world.zones) {
        if (S.z > z.zMin && S.z < z.zMax && vF > z.limit) {
          speedViol += dt * 1.2
          if (!zoneWarned) {
            zoneWarned = true
            cb.hint(T('超速了！學童區請放慢。', 'Too fast! Slow down in the school zone.', '速度超過！スクールゾーンでは減速を。'))
          }
        }
      }
    }
    if (world.road && world.surfaceAt(S.x, S.z, S.hint).off) {
      offTime += dt
      if (Math.hypot(S.vx, S.vz) > 5 && Math.random() < 0.5) puffs.emit(new THREE.Vector3(S.x, 0.3, S.z), 1, 2, 0x8fc98c)
    }

    // ---- parking
    if (world.park && parkStage < world.park.length) {
      parkStageT += dt
      const bay = world.park[parkStage]
      const l = toLocal(S.x, S.z, bay)
      const errAng = Math.abs(angleDiff(S.h, bay.rot))
      const aErr = Math.min(errAng, Math.PI - errAng)
      const sp = Math.hypot(S.vx, S.vz)
      const latOK = Math.abs(l.lx) <= bay.hw - R + 0.5
      const lonOK = Math.abs(l.lz) <= 2.0
      const angOK = aErr < (12 * Math.PI) / 180
      const mat = bay.frame.material as THREE.MeshBasicMaterial
      if (latOK && lonOK && angOK && sp < 0.9 && S.y < 0.05) {
        parkHold += dt
        mat.color.set(0xffe066)
        mat.opacity = 0.55
        if (parkHold >= 1.1) {
          const acc = clamp(1 - (Math.abs(l.lx) / 1.1) * 0.4 - (Math.abs(l.lz) / 2.0) * 0.3 - (aErr / ((12 * Math.PI) / 180)) * 0.3, 0.2, 1)
          parkAcc = parkScores.length ? (parkAcc + acc) / 2 : acc
          const timePts = clamp(1 - parkStageT / 60, 0, 1) * 100
          parkScores.push(Math.round(acc * 220 + timePts + 30))
          audio.arrive()
          mat.color.set(0x4cd98a)
          mat.opacity = 0.7
          cb.banner(T(`停好了！${Math.round(acc * 100)}%`, `Parked! ${Math.round(acc * 100)}%`, `駐車完了！${Math.round(acc * 100)}%`), 1200)
          parkStage++
          parkHold = 0
          parkStageT = 0
          if (parkStage < world.park.length) {
            const nm = world.park[parkStage].frame.material as THREE.MeshBasicMaterial
            nm.opacity = 0.35
          } else finish(true)
        }
      } else {
        parkHold = Math.max(0, parkHold - dt * 1.5)
        mat.color.set(0x4cd98a)
        mat.opacity = 0.3 + 0.12 * Math.sin(t * 5)
      }
    }

    // ---- finish
    if (!isPark && !done) {
      const f = world.finish
      if (Math.hypot(S.x - f.x, S.z - f.z) < f.r + 1 && gi >= Math.min(world.gates.length, world.gates.length)) {
        finish(true)
      }
    }
    if (t >= timeLimit() && !done) finish(false, T('時間到了！', 'Time is up!', 'タイムアップ！'))

    // ---- scripted hints
    world.hints.forEach((h, i) => {
      if (hintsDone.has(i)) return
      if (prog >= h.s || (isPark && t > 1)) {
        hintsDone.add(i)
        cb.hint(h.tri)
      }
    })
    world.tick?.(dt, t)
  }

  function updateCamera(dt: number) {
    const sp = Math.hypot(S.vx, S.vz)
    const vF = S.vx * Math.sin(S.h) + S.vz * Math.cos(S.h)
    if (view === 'first') {
      const lean = -S.steer * 0.05 * clamp(sp / 20, 0, 1)
      stage.camera.position.set(S.x + Math.sin(S.h) * 0.3, S.y + 2 * R + 0.95, S.z + Math.cos(S.h) * 0.3)
      stage.camera.rotation.order = 'YXZ'
      stage.camera.rotation.set(-0.12 + S.sq * 0.2, S.h + Math.PI, lean)
      // three: camera looks down -z; rotation.y = h + PI makes it look along +z rotated by h
      stage.camera.fov = damp(stage.camera.fov, 72 + sp * 0.5, 4, dt)
    } else {
      const vh = sp > 4 && vF > 0 ? Math.atan2(S.vx, S.vz) : S.h
      const target = S.h + angleDiff(vh, S.h) * 0.3
      S.camH += angleDiff(target, S.camH) * (1 - Math.exp(-5 * dt))
      const cfg = world.camera
      const dist = cfg.dist + sp * 0.06
      stage.camera.position.set(S.x - Math.sin(S.camH) * dist, S.y * 0.5 + cfg.height, S.z - Math.cos(S.camH) * dist)
      camLook.set(S.x + Math.sin(S.camH) * cfg.look, 1.5 + S.y * 0.5, S.z + Math.cos(S.camH) * cfg.look)
      stage.camera.lookAt(camLook)
      stage.camera.fov = damp(stage.camera.fov, 60 + sp * 0.45, 4, dt)
    }
    if (S.shake > 0.001) {
      stage.camera.position.x += (Math.random() - 0.5) * S.shake
      stage.camera.position.y += (Math.random() - 0.5) * S.shake
      S.shake *= Math.exp(-6 * dt)
    }
    stage.camera.updateProjectionMatrix()
  }

  function syncVisuals(dt: number) {
    const vF = S.vx * Math.sin(S.h) + S.vz * Math.cos(S.h)
    car.root.position.set(S.x, S.y, S.z)
    car.root.rotation.set(0, S.h, 0)
    S.sq = damp(S.sq, 0, 7, dt)
    const airStretch = clamp(Math.abs(S.vy) * 0.012, 0, 0.12) * (S.y > 0.1 ? 1 : 0)
    car.squash.scale.set(1 + S.sq * 0.7, 1 - S.sq * 1.3 + airStretch, 1 + S.sq * 0.7)
    car.squash.rotation.z = -S.steer * 0.12 * clamp(Math.abs(vF) / 15, 0, 1)
    car.update(dt, vF * dt, S.steer, vF, t)
    blob.position.set(S.x, 0.04, S.z)
    const sc = clamp(1 - S.y * 0.15, 0.4, 1)
    blob.scale.set(sc, sc, sc)
    sunRig.follow(car.root.position)
  }

  stage.onFrame = (dt) => {
    if (!started || paused || done) return
    if (!waitingQuiz) {
      t += dt
      step(dt)
      const sp = Math.hypot(S.vx, S.vz)
      maxSpeed = Math.max(maxSpeed, sp)
      audio.setEngine(clamp(sp / 30, 0, 1), input.down('up') ? 1 : 0.2)
      if (streaks && world.windAt) {
        const w = world.windAt(t)
        audio.setWind(clamp(w.strength / 16, 0, 1))
        streaks.update(dt, stage.camera.position, new THREE.Vector3(w.x * 2.2, 0, w.z * 2.2))
      }
      if (input.pressed('boost')) audio.whoosh()
    }
    puffs.update(dt)
    syncVisuals(dt)
    updateCamera(dt)
    hud()
  }

  // first frame placement
  syncVisuals(0)
  updateCamera(0)
  stage.camera.updateProjectionMatrix()
  stage.start()
  stage.paused = false
  // keep the loop running for rendering while waiting at the briefing screen
  const pre = () => {
    syncVisuals(0.016)
  }
  pre()

  const inst: GameInstance = {
    start() {
      started = true
      audio.startEngine()
      if (level === 4) audio.startWind()
      cb.banner(T('出發！', 'Go!', 'スタート！'), 900)
      hud(true)
    },
    setPaused(p) {
      paused = p
      if (!p && started && !done) {
        audio.startEngine()
        if (level === 4) audio.startWind()
      }
    },
    setView(v) {
      view = v
      car.driverGroup.visible = v !== 'first'
      stage.camera.rotation.set(0, 0, 0)
    },
    dispose() {
      done = true
      audio.stopAllLoops()
      stage.dispose()
    },
  }
  // the camera uses rotation order tricks – make sure third person starts clean
  stage.camera.rotation.order = 'XYZ'
  return inst
}

export default create
