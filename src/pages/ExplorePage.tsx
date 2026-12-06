import { useEffect, useMemo, useState } from 'react'
import L from 'leaflet'
import { MapContainer, Marker, TileLayer, Tooltip, useMap } from 'react-leaflet'
import { useT } from '../localization'
import { useStore } from '../stores/useStore'
import { CATEGORY_UI, LANDMARKS, ZONES, landmarkDesc, landmarkName, navUrl, type Landmark, type ZoneId } from '../data/hsinchu-landmarks'
import { cardById } from '../data/culture-cards'
import { evaluateBadges, badgeById } from '../achievements/badges'
import { Icon } from '../components/Icons'
import { CardArt } from '../components/CardArt'
import { audio } from '../games/common/audio'

const pinIcon = (color: string, done: boolean, active: boolean) =>
  L.divIcon({
    className: 'pin-wrap',
    html: `<div class="pin ${active ? 'active' : ''}" style="--c:${color}"><span>${done ? '✓' : ''}</span></div>`,
    iconSize: [36, 44],
    iconAnchor: [18, 42],
    tooltipAnchor: [0, -36],
  })

function FlyTo({ target }: { target: Landmark | null }) {
  const map = useMap()
  useEffect(() => {
    if (target) map.flyTo([target.latitude, target.longitude], Math.max(map.getZoom(), 14), { duration: 0.8 })
  }, [target, map])
  return null
}

function Resizer() {
  const map = useMap()
  useEffect(() => {
    const t = setTimeout(() => map.invalidateSize(), 200)
    return () => clearTimeout(t)
  }, [map])
  return null
}

export default function ExplorePage() {
  const { t, p, lang } = useT()
  const explored = useStore((s) => s.explored)
  const [zone, setZone] = useState<ZoneId | 'all'>('all')
  const [sel, setSel] = useState<Landmark | null>(null)
  const [answer, setAnswer] = useState<number | null>(null)
  const [imgFail, setImgFail] = useState(false)

  const list = useMemo(() => LANDMARKS.filter((l) => zone === 'all' || l.zone === zone), [zone])
  const zoneColor = (z: ZoneId) => ZONES.find((x) => x.id === z)!.color

  useEffect(() => {
    setAnswer(null)
    setImgFail(false)
  }, [sel])

  const answerQuiz = (i: number) => {
    if (!sel || answer !== null || explored.includes(sel.id)) return
    setAnswer(i)
    if (i === sel.quiz.answer) {
      audio.ding()
      const st = useStore.getState()
      st.exploreLandmark(sel.id)
      if (sel.cardId && st.unlockCard(sel.cardId)) {
        st.pushToast({ kind: 'card', title: p(cardById(sel.cardId)!.name), cardId: sel.cardId })
      }
      evaluateBadges(lang)
    } else {
      audio.wrong()
      window.setTimeout(() => setAnswer(null), 900)
    }
  }

  const done = sel ? explored.includes(sel.id) : false

  return (
    <div className="page explore">
      <div className="page-head" style={{ marginBottom: 14 }}>
        <span className="eyebrow">OpenStreetMap</span>
        <h1>{t('explore.title')}</h1>
        <p>{t('explore.sub')}</p>
      </div>

      <div className="zone-row">
        <button className={`zchip ${zone === 'all' ? 'on' : ''}`} onClick={() => setZone('all')}>{t('explore.all')}</button>
        {ZONES.map((z) => {
          const ls = LANDMARKS.filter((l) => l.zone === z.id)
          const n = ls.filter((l) => explored.includes(l.id)).length
          const got = useStore.getState().badges.includes(z.badgeId)
          return (
            <button key={z.id} className={`zchip ${zone === z.id ? 'on' : ''}`} style={{ ['--c' as string]: z.color }} onClick={() => setZone(z.id)}>
              <i style={{ background: z.color }} />
              {t(z.ui)} <b>{n}/{ls.length}</b> {got && <Icon name="star" size={14} />}
            </button>
          )
        })}
      </div>

      <div className="map-layout">
        <div className="map-box">
          <MapContainer center={[24.8, 120.95]} zoom={12} minZoom={10} maxZoom={18} scrollWheelZoom style={{ height: '100%', width: '100%' }}>
            <TileLayer
              url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
              maxZoom={19}
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors'
            />
            <Resizer />
            <FlyTo target={sel} />
            {list.map((l) => (
              <Marker
                key={l.id}
                position={[l.latitude, l.longitude]}
                icon={pinIcon(zoneColor(l.zone), explored.includes(l.id), sel?.id === l.id)}
                eventHandlers={{ click: () => setSel(l) }}
                keyboard
                title={landmarkName(l, lang)}
              >
                <Tooltip direction="top" offset={[0, 0]}>{landmarkName(l, lang)}</Tooltip>
              </Marker>
            ))}
          </MapContainer>
        </div>

        <aside className="side">
          {sel ? (
            <div className="detail">
              <button className="btn ghost small" onClick={() => setSel(null)}><Icon name="back" size={14} /> {t('explore.all')}</button>
              {sel.image && !imgFail ? (
                <div className="photo">
                  <img src={sel.image} alt={landmarkName(sel, lang)} onError={() => setImgFail(true)} loading="lazy" />
                  {sel.imageCredit && (
                    <a href={sel.imageCredit.url} target="_blank" rel="noreferrer">{t('explore.photoCredit')}: {sel.imageCredit.label}</a>
                  )}
                </div>
              ) : (
                <div className="photo ph" style={{ background: zoneColor(sel.zone) }}>
                  <CardArt id={sel.id} size={90} color="transparent" />
                </div>
              )}
              <span className="chip" style={{ background: zoneColor(sel.zone), color: '#fff', border: 0, alignSelf: 'flex-start' }}>{t(CATEGORY_UI[sel.category])}</span>
              <h2>{landmarkName(sel, lang)}</h2>
              <p className="names">{sel.name} · {sel.name_en} · {sel.name_ja}</p>
              <p>{landmarkDesc(sel, lang)}</p>
              <div className="fact"><p>{p(sel.cultural_information)}</p></div>

              <div className="mission">
                <b>{t('explore.mission')}</b>
                {done ? (
                  <p className="okline"><Icon name="check" size={18} /> {t('explore.done')}</p>
                ) : (
                  <>
                    <p style={{ fontSize: 13, color: 'var(--ink-2)' }}>{t('explore.mission.q')}</p>
                    <p style={{ fontWeight: 800, marginTop: 6 }}>{p(sel.quiz.q)}</p>
                    <div className="quiz-opts" style={{ marginTop: 8 }}>
                      {sel.quiz.options.map((o, i) => (
                        <button key={i} className={answer === null ? '' : i === sel.quiz.answer ? 'ok' : answer === i ? 'bad' : ''} onClick={() => answerQuiz(i)}>
                          {p(o)}
                        </button>
                      ))}
                    </div>
                    {answer !== null && answer !== sel.quiz.answer && <p style={{ color: '#c0392b', fontWeight: 700, marginTop: 6 }}>{t('explore.wrong')}</p>}
                  </>
                )}
                {done && answer !== null && <p className="okline">{t('explore.correct')}</p>}
              </div>

              <div className="links">
                <a className="btn small sky" href={navUrl(sel.latitude, sel.longitude)} target="_blank" rel="noreferrer"><Icon name="pin" size={14} /> {t('explore.navigate')}</a>
                <a className="btn small ghost" href={sel.external_map_url} target="_blank" rel="noreferrer">{t('explore.openOsm')}</a>
              </div>
              <p className="src">
                {t('explore.source')}: <a href={sel.official_source.url} target="_blank" rel="noreferrer">{sel.official_source.label}</a>
                <br />
                {t('explore.coords')}: {sel.latitude.toFixed(5)}, {sel.longitude.toFixed(5)}
                <br />
                <span style={{ opacity: 0.8 }}>{sel.coordSource}</span>
              </p>
            </div>
          ) : (
            <div className="list">
              {list.map((l) => {
                const ok = explored.includes(l.id)
                return (
                  <button key={l.id} className="litem" onClick={() => setSel(l)}>
                    <CardArt id={l.id} size={42} color={zoneColor(l.zone)} />
                    <span>
                      <b>{landmarkName(l, lang)}</b>
                      <small>{t(CATEGORY_UI[l.category])}</small>
                    </span>
                    <span className={`state ${ok ? 'ok' : ''}`}>{ok ? t('explore.explored') : t('explore.unexplored')}</span>
                  </button>
                )
              })}
              <div className="zones">
                <b>{t('explore.zones')}</b>
                {ZONES.map((z) => {
                  const ls = LANDMARKS.filter((l) => l.zone === z.id)
                  const n = ls.filter((l) => explored.includes(l.id)).length
                  const bd = badgeById(z.badgeId)
                  const got = useStore.getState().badges.includes(z.badgeId)
                  return (
                    <div key={z.id} className="zrow">
                      <span>{t(z.ui)}</span>
                      <div className="bar"><i style={{ width: `${(n / ls.length) * 100}%`, background: z.color }} /></div>
                      <small>{got ? `★ ${p(bd!.name)}` : `${n}/${ls.length}`}</small>
                    </div>
                  )
                })}
                <p style={{ fontSize: 12, color: 'var(--ink-3)', marginTop: 10 }}>{t('explore.noteOsm')}</p>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}
