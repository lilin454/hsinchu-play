import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useT, pick, type Tri } from '../localization'
import { levelsUnlocked, useStore, type Grade } from '../stores/useStore'
import { GameArt } from '../components/GameArt'
import { Icon } from '../components/Icons'
import { ShareModal } from '../components/ShareModal'
import { CardArt } from '../components/CardArt'
import { GAME_UNLOCK_MAP, cardById } from '../data/culture-cards'
import { evaluateBadges } from '../achievements/badges'
import { makeScoreCard } from '../share/shareCard'
import { gameName, type GameMeta } from './registry'
import { Input } from './common/input'
import { audio } from './common/audio'
import { webglAvailable } from './common/engine'
import { TouchPad } from './TouchPad'
import { canFullscreen, isTouchDevice, toggleFullscreen, usePortrait } from './device'
import type { GameCallbacks, GameInstance, GameResult, HudData, QuizData } from './common/types'

type Phase = 'intro' | 'loading' | 'brief' | 'playing' | 'paused' | 'result' | 'error'

interface QuizState extends QuizData {
  resolve: (ok: boolean) => void
}

export default function GameShell({ meta }: { meta: GameMeta }) {
  const { lang, t, p } = useT()
  const store = useStore()
  const stageRef = useRef<HTMLDivElement>(null)
  const gameRef = useRef<GameInstance | null>(null)
  const input = useMemo(() => new Input(), [])
  const [phase, setPhase] = useState<Phase>('intro')
  const phaseRef = useRef<Phase>('intro')
  const setPh = (x: Phase) => {
    phaseRef.current = x
    setPhase(x)
  }
  const unlocked = levelsUnlocked(meta.id)
  const [level, setLevel] = useState(() => Math.min(5, unlocked))
  const [view, setView] = useState<'first' | 'third'>('third')
  const viewRef = useRef(view)
  const [hud, setHud] = useState<HudData>({ score: 0 })
  const [hint, setHint] = useState<{ t: Tri; id: number } | null>(null)
  const [banner, setBanner] = useState<{ t: string; id: number } | null>(null)
  const [quiz, setQuiz] = useState<QuizState | null>(null)
  const [quizPick, setQuizPick] = useState<number | null>(null)
  const [result, setResult] = useState<{ r: GameResult; newBest: boolean; cards: string[]; badges: string[]; points: number } | null>(null)
  const [share, setShare] = useState(false)
  const [noWebgl, setNoWebgl] = useState(false)
  const levelRef = useRef(level)
  levelRef.current = level
  const touch = useMemo(() => isTouchDevice(), [])
  const portrait = usePortrait()
  const [fs, setFs] = useState(!!document.fullscreenElement)
  const hintTimer = useRef<number>(0)
  const finished = useRef(false)
  const startedBy = useRef(0)

  const lvMeta = meta.levels[level - 1]
  const lockedView = lvMeta.viewLock
  const effView = lockedView ?? view
  viewRef.current = effView

  if (import.meta.env.DEV) (window as unknown as { __input?: unknown }).__input = input

  const destroy = useCallback(() => {
    audio.stopAllLoops()
    gameRef.current?.dispose()
    gameRef.current = null
    input.enabled = false
    input.clear()
  }, [input])

  const cb: GameCallbacks = useMemo(
    () => ({
      hud: (h) => setHud(h),
      hint: (tri) => {
        window.clearTimeout(hintTimer.current)
        setHint({ t: tri, id: Math.random() })
        hintTimer.current = window.setTimeout(() => setHint(null), 4200)
      },
      banner: (b, ms = 1200) => {
        const text = typeof b === 'string' ? b : pick(b, useStore.getState().lang)
        setBanner({ t: text, id: Math.random() })
        window.setTimeout(() => setBanner(null), ms)
      },
      quiz: (q) =>
        new Promise<boolean>((resolve) => {
          gameRef.current?.setPaused(true)
          input.clear()
          setQuizPick(null)
          setQuiz({ ...q, resolve })
        }),
      finish: (r) => {
        if (finished.current) return
        finished.current = true
        audio.stopAllLoops()
        gameRef.current?.setPaused(true)
        input.enabled = false
        input.clear()
        const st = useStore.getState()
        const lv = levelRef.current
        const rec = st.recordLevel(meta.id, lv, r.win, r.score, r.grade as Grade)
        const newCards: string[] = []
        if (r.win) for (const id of GAME_UNLOCK_MAP[`${meta.id}:${lv}`] ?? []) if (st.unlockCard(id)) newCards.push(id)
        const badges = evaluateBadges(st.lang)
        newCards.forEach((id) => st.pushToast({ kind: 'card', title: pick(cardById(id)!.name, st.lang), cardId: id }))
        if (r.win) audio.win()
        else audio.lose()
        setResult({ r, newBest: rec.newBest, cards: newCards, badges, points: rec.pointsGained })
        setPh('result')
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [input, meta.id],
  )

  const launch = useCallback(
    async (lv: number) => {
      const token = ++startedBy.current
      destroy()
      finished.current = false
      setResult(null)
      setHud({ score: 0 })
      setHint(null)
      setLevel(lv)
      levelRef.current = lv
      setPh('loading')
      audio.unlock()
      if (!webglAvailable() && !meta.pointerGame) {
        setNoWebgl(true)
        setPh('error')
        return
      }
      try {
        const mod = await meta.load()
        if (token !== startedBy.current || !stageRef.current) return
        const st = useStore.getState()
        const lockV = meta.levels[lv - 1].viewLock
        const inst = mod.default({
          container: stageRef.current,
          level: lv,
          view: lockV ?? viewRef.current,
          input,
          cb,
          getLang: () => useStore.getState().lang,
          quality: st.settings.quality,
          touch,
        })
        gameRef.current = inst
        setPh('brief')
      } catch (e) {
        console.error(e)
        setPh('error')
      }
    },
    [cb, destroy, input, meta, touch],
  )

  const go = () => {
    ;(document.activeElement as HTMLElement | null)?.blur?.()
    audio.unlock()
    input.enabled = true
    input.clear()
    gameRef.current?.start()
    setPh('playing')
  }
  const pause = () => {
    if (phaseRef.current !== 'playing') return
    gameRef.current?.setPaused(true)
    input.enabled = false
    input.clear()
    audio.stopAllLoops()
    setPh('paused')
  }
  const resume = () => {
    ;(document.activeElement as HTMLElement | null)?.blur?.()
    input.enabled = true
    gameRef.current?.setPaused(false)
    setPh('playing')
  }
  const backToIntro = () => {
    destroy()
    startedBy.current++
    setPh('intro')
  }
  const toggleView = () => {
    if (!meta.hasView || lockedView) return
    const nv = viewRef.current === 'first' ? 'third' : 'first'
    setView(nv)
    viewRef.current = nv
    gameRef.current?.setView?.(nv)
  }

  useEffect(() => {
    input.onKey = (k, down) => {
      if (!down) return
      if (k === 'escape') {
        if (phaseRef.current === 'playing') pause()
        else if (phaseRef.current === 'paused') resume()
      }
      if (k === 'v' && phaseRef.current === 'playing') toggleView()
    }
    return () => {
      input.onKey = undefined
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input])

  useEffect(() => {
    const onVis = () => {
      if (document.hidden) pause()
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    input.attach()
    return () => {
      startedBy.current++
      destroy()
      input.dispose()
    }
  }, [destroy, input])

  const answerQuiz = (i: number) => {
    if (!quiz || quizPick !== null) return
    setQuizPick(i)
    const ok = i === quiz.answer
    if (ok) audio.ding()
    else audio.wrong()
    window.setTimeout(() => {
      const q = quiz
      setQuiz(null)
      setQuizPick(null)
      gameRef.current?.setPaused(false)
      q.resolve(ok)
    }, 1100)
  }

  const g = gameName(meta, lang)
  const playing = phase === 'playing'
  const inGame = phase !== 'intro'

  return (
    <div className="gp">
      <div ref={stageRef} className={`gp-stage ${meta.pointerGame ? "pg" : ""}`} style={{ visibility: inGame ? 'visible' : 'hidden' }} />

      {/* ---------------- intro ---------------- */}
      {phase === 'intro' && (
        <div className="gp-intro">
          <div className="wrap">
            <div className="gp-top">
              <Link to="/play" className="btn ghost small">
                <Icon name="back" size={16} /> {t('shell.back')}
              </Link>
              <span style={{ flex: 1 }} />
              <LangMini />
            </div>
            <div className="gp-hero">
              <div className="art">
                <GameArt id={meta.id} />
              </div>
              <div>
                <span className="eyebrow">{t(meta.type)}</span>
                <h1>{g}</h1>
                <p style={{ marginTop: 10, color: 'var(--ink-2)', fontSize: 17 }}>{p(meta.pitch)}</p>
                <div className="fact">
                  <b>{t('shell.culture')}</b>
                  <p>{p(meta.intro)}</p>
                </div>
              </div>
            </div>

            <h3 style={{ marginTop: 28, fontSize: 22 }}>{t('shell.levels')}</h3>
            <div className="levels">
              {meta.levels.map((lv, i) => {
                const n = i + 1
                const locked = n > unlocked
                const pg = store.progress[meta.id]
                const gr = pg.grade[n]
                return (
                  <button key={n} className={`lvl ${level === n ? 'sel' : ''} ${locked ? 'locked' : ''}`} disabled={locked} onClick={() => setLevel(n)} aria-pressed={level === n}>
                    <span className="n">{t('shell.level', { n })}</span>
                    <b>{p(lv.name)}</b>
                    <span className="st">
                      {locked ? (
                        <>
                          <Icon name="lock" size={14} /> {t('shell.locked')}
                        </>
                      ) : pg.cleared.includes(n) ? (
                        <>
                          <span className={`grade-pill grade-${gr}`}>{gr}</span> {pg.best[n] ?? 0}
                        </>
                      ) : (
                        <>{t('lobby.play')}</>
                      )}
                    </span>
                  </button>
                )
              })}
            </div>

            <div className="panel">
              <h3>
                {t('shell.level', { n: level })} · {p(lvMeta.name)}
              </h3>
              <p>{p(lvMeta.goal)}</p>
              {meta.hasView && (
                <div style={{ marginTop: 14 }}>
                  <div style={{ fontWeight: 800, marginBottom: 6 }}>{t('shell.view')}</div>
                  <div className="seg">
                    <button className={effView === 'first' ? 'on' : ''} disabled={!!lockedView} onClick={() => setView('first')}>
                      {t('shell.view.first')}
                    </button>
                    <button className={effView === 'third' ? 'on' : ''} disabled={!!lockedView} onClick={() => setView('third')}>
                      {t('shell.view.third')}
                    </button>
                  </div>
                  {lockedView && <p style={{ fontSize: 13, color: 'var(--ink-2)', marginTop: 6 }}>{t('shell.view.locked')}</p>}
                </div>
              )}
              <div className="row" style={{ justifyContent: 'flex-start' }}>
                <button className="btn" onClick={() => launch(level)}>
                  <Icon name="play" size={18} /> {t('lobby.play')}
                </button>
              </div>
            </div>
            <Controls meta={meta} touch={touch} />
          </div>
        </div>
      )}

      {/* ---------------- HUD ---------------- */}
      {(playing || phase === 'paused') && (
        <>
          <div className="hud-top">
            <div className="hud-card">
              <div className="l">{t('shell.score')}</div>
              <div className="v">{Math.round(hud.score)}</div>
            </div>
            {hud.timeText && (
              <div className={`hud-card ${hud.timeWarn ? 'warn' : ''}`}>
                <div className="l">{t('shell.time')}</div>
                <div className="v">{hud.timeText}</div>
              </div>
            )}
            {hud.stats?.map((s, i) => (
              <div key={i} className={`hud-card ${s.warn ? 'warn' : ''}`}>
                <div className="l">{p(s.label)}</div>
                <div className="v">{s.value}</div>
              </div>
            ))}
            <div className="hud-card hud-goal" style={{ display: hud.goal ? undefined : 'none' }}>
              <div className="g">{hud.goal ? p(hud.goal) : ''}</div>
              {hud.progress !== undefined && (
                <div className="bar">
                  <i style={{ width: `${Math.round(Math.min(1, Math.max(0, hud.progress)) * 100)}%`, background: 'var(--noodle)' }} />
                </div>
              )}
            </div>
            <div className="hud-spacer" />
            <div className="hud-btns">
              {meta.hasView && !lockedView && (
                <button className="icon-btn" onClick={toggleView} aria-label={t('ctl.view')} title={`${t('ctl.view')} (V)`}>
                  <Icon name="user" />
                </button>
              )}
              {canFullscreen && (
                <button className="icon-btn" onClick={() => toggleFullscreen(setFs)} aria-label={t('shell.fullscreen')} title={t('shell.fullscreen')}>
                  <Icon name={fs ? 'x' : 'expand'} />
                </button>
              )}
              <button className="icon-btn" onClick={() => store.setSettings({ sound: !store.settings.sound })} aria-label={t('nav.sound')}>
                <Icon name={store.settings.sound ? 'vol' : 'mute'} />
              </button>
              <button className="icon-btn" onClick={pause} aria-label={t('shell.pause')}>
                <Icon name="pause" />
              </button>
            </div>
          </div>
          {hint && playing && (
            <div className={`hint ${meta.pointerGame ? 'low' : ''} ${touch ? 'tch' : ''}`} key={hint.id}>
              {p(hint.t)}
            </div>
          )}
          {banner && (
            <div className="banner" key={banner.id}>
              {banner.t}
            </div>
          )}
        </>
      )}

      {playing && touch && !meta.pointerGame && <TouchPad meta={meta} input={input} />}
      {playing && touch && portrait && meta.pointerGame && <div className="rotate-strip">{t('shell.rotate')}</div>}

      {/* ---------------- overlays ---------------- */}
      {phase === 'loading' && (
        <div className="overlay">
          <div className="modal">
            <h2 style={{ fontSize: 26 }}>{t('shell.loading')}</h2>
          </div>
        </div>
      )}

      {phase === 'error' && (
        <div className="overlay">
          <div className="modal">
            <h2 style={{ fontSize: 24 }}>{noWebgl ? t('shell.noWebgl') : t('common.errorBoundary')}</h2>
            <div className="row">
              <button className="btn" onClick={backToIntro}>
                {t('nav.back')}
              </button>
            </div>
          </div>
        </div>
      )}

      {phase === 'brief' && (
        <div className="overlay">
          <div className="modal brief">
            <span className="eyebrow">
              {g} · {t('shell.level', { n: level })}
            </span>
            <h2 style={{ fontSize: 30, margin: '4px 0 10px' }}>{p(lvMeta.name)}</h2>
            <div className="fact" style={{ marginTop: 0 }}>
              <b>{t('shell.goal')}</b>
              <p>{p(lvMeta.goal)}</p>
            </div>
            {touch && portrait && <RotateTip onFullscreen={() => toggleFullscreen(setFs, true)} />}
            <div style={{ marginTop: 14 }}>
              <Controls meta={meta} touch={touch} compact />
            </div>
            {meta.hasView && (
              <div style={{ marginTop: 12 }}>
                <div className="seg">
                  <button
                    className={effView === 'first' ? 'on' : ''}
                    disabled={!!lockedView}
                    onClick={() => {
                      setView('first')
                      viewRef.current = 'first'
                      gameRef.current?.setView?.('first')
                    }}
                  >
                    {t('shell.view.first')}
                  </button>
                  <button
                    className={effView === 'third' ? 'on' : ''}
                    disabled={!!lockedView}
                    onClick={() => {
                      setView('third')
                      viewRef.current = 'third'
                      gameRef.current?.setView?.('third')
                    }}
                  >
                    {t('shell.view.third')}
                  </button>
                </div>
              </div>
            )}
            <div className="row">
              <button className="btn ghost" onClick={backToIntro}>
                {t('shell.quit')}
              </button>
              <button className="btn" onClick={go}>
                <Icon name="play" size={18} /> {t('shell.start')}
              </button>
            </div>
          </div>
        </div>
      )}

      {phase === 'paused' && (
        <div className="overlay">
          <div className="modal">
            <h2>{t('shell.paused')}</h2>
            <div className="stack">
              <button className="btn" onClick={resume}>
                <Icon name="play" size={18} /> {t('shell.resume')}
              </button>
              <button className="btn sky" onClick={() => launch(level)}>
                <Icon name="restart" size={18} /> {t('shell.restart')}
              </button>
              <button className="btn ghost" onClick={backToIntro}>
                {t('shell.quit')}
              </button>
            </div>
            <div style={{ marginTop: 16, textAlign: 'left' }}>
              <Controls meta={meta} touch={touch} compact />
            </div>
          </div>
        </div>
      )}

      {quiz && (
        <div className="overlay" style={{ zIndex: 30 }}>
          <div className="modal">
            <span className="eyebrow">{quiz.title ? p(quiz.title) : t('shell.culture')}</span>
            <h2 style={{ fontSize: 24, margin: '6px 0' }}>{p(quiz.q)}</h2>
            <div className="quiz-opts">
              {quiz.options.map((o, i) => (
                <button key={i} className={quizPick === null ? '' : i === quiz.answer ? 'ok' : quizPick === i ? 'bad' : ''} onClick={() => answerQuiz(i)}>
                  {p(o)}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {phase === 'result' && result && (
        <div className="overlay">
          <div className="modal">
            <span className="eyebrow">
              {g} · {t('shell.level', { n: level })}
            </span>
            <h2 style={{ margin: '4px 0 14px' }}>{result.r.win ? t('shell.win') : t('shell.lose')}</h2>
            {result.r.win ? (
              <div className={`result-grade grade-${result.r.grade}`}>{result.r.grade}</div>
            ) : (
              result.r.failReason && <p style={{ color: 'var(--ink-2)', fontWeight: 700 }}>{p(result.r.failReason)}</p>
            )}
            <div style={{ marginTop: 10, fontFamily: 'var(--font-display)', fontSize: 40, fontWeight: 800 }}>
              {Math.round(result.r.score)} <small style={{ fontSize: 16, color: 'var(--ink-3)' }}>{t('common.points')}</small>
            </div>
            {result.newBest && result.r.win && <span className="chip" style={{ background: 'var(--noodle)' }}>★ {t('shell.newBest')}</span>}
            <div className="result-rows">
              {result.r.rows.map((r, i) => (
                <div key={i}>
                  <span>{p(r.label)}</span>
                  <span>{r.value}</span>
                </div>
              ))}
              <div>
                <span>+{result.points}</span>
                <span style={{ color: 'var(--ink-3)' }}>{t('rec.points')}</span>
              </div>
            </div>
            {result.cards.map((id) => {
              const c = cardById(id)!
              return (
                <Link key={id} to={`/culture?card=${id}`} className="unlock-row" style={{ textDecoration: 'none', color: 'inherit' }}>
                  <CardArt id={id} size={44} color={c.color} />
                  <div>
                    <small style={{ color: 'var(--orange-deep)' }}>{t('shell.cardUnlocked')}</small>
                    <div>{p(c.name)}</div>
                  </div>
                </Link>
              )
            })}
            <div className="row">
              {result.r.win && level < 5 && (
                <button className="btn" onClick={() => launch(level + 1)}>
                  {t('shell.next')} <Icon name="right" size={18} />
                </button>
              )}
              <button className={`btn ${result.r.win && level < 5 ? 'sky' : ''}`} onClick={() => launch(level)}>
                <Icon name="restart" size={18} /> {t('shell.retry')}
              </button>
            </div>
            <div className="row" style={{ marginTop: 10 }}>
              {result.r.win && (
                <button className="btn ghost small" onClick={() => setShare(true)}>
                  <Icon name="share" size={16} /> {t('shell.share')}
                </button>
              )}
              <button className="btn ghost small" onClick={backToIntro}>
                {t('shell.levels')}
              </button>
              <Link className="btn ghost small" to="/play">
                {t('shell.lobby')}
              </Link>
            </div>
          </div>
        </div>
      )}

      {share && result && (
        <ShareModal
          filename={`hsinchu-play-${meta.id}-L${level}.png`}
          onClose={() => setShare(false)}
          make={() =>
            makeScoreCard({
              lang,
              game: g,
              level: `${t('shell.level', { n: level })} · ${p(lvMeta.name)}`,
              score: Math.round(result.r.score),
              grade: result.r.grade,
              rows: result.r.rows.slice(0, 4).map((r) => ({ label: p(r.label), value: r.value })),
              nickname: store.nickname,
              win: result.r.win,
            })
          }
        />
      )}
    </div>
  )
}

function LangMini() {
  const { lang } = useT()
  const setLang = useStore((s) => s.setLang)
  return (
    <div className="lang-switch">
      {(['zh', 'en', 'ja'] as const).map((l) => (
        <button key={l} className={lang === l ? 'on' : ''} onClick={() => setLang(l)}>
          {l === 'zh' ? '中' : l === 'en' ? 'EN' : '日'}
        </button>
      ))}
    </div>
  )
}

function Controls({ meta, touch, compact }: { meta: GameMeta; touch: boolean; compact?: boolean }) {
  const { t, p } = useT()
  const touchRows = touch && !meta.pointerGame
  return (
    <div className={compact ? '' : 'panel'}>
      <h3 style={{ fontSize: compact ? 15 : 18 }}>{t('shell.controls')}</h3>
      {touchRows ? (
        <div className="keys touch-legend">
          {meta.touch.map((b, i) => (
            <div key={i}>
              <span className="lg">
                <Icon name={b.icon} size={18} />
              </span>{' '}
              {p(b.label)}
            </div>
          ))}
          {meta.hasView && (
            <div>
              <span className="lg">
                <Icon name="user" size={18} />
              </span>{' '}
              {t('ctl.view')}
            </div>
          )}
        </div>
      ) : (
        <div className="keys">
          {meta.keys
            .filter((k) => !(touch && /^(Space|Esc|V|Shift)$/.test(k.k)))
            .map((k, i) => (
              <div key={i}>
                <kbd>{k.k}</kbd> {p(k.d)}
              </div>
            ))}
        </div>
      )}
      {touchRows && <p style={{ fontSize: 13, color: 'var(--ink-2)', marginTop: 8 }}>{t('shell.touchHint')}</p>}
    </div>
  )
}

/** Shown on phones held upright: these games are made for landscape. */
function RotateTip({ onFullscreen }: { onFullscreen: () => void }) {
  const { t } = useT()
  return (
    <div className="rotate-tip">
      <span className="ph" aria-hidden="true" />
      <div>
        <b>{t('shell.rotate')}</b>
        {canFullscreen && (
          <button className="btn small ghost" onClick={onFullscreen}>
            {t('shell.fullscreen')}
          </button>
        )}
      </div>
    </div>
  )
}
