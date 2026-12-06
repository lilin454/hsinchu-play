import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useT } from '../localization'
import { useStore, type Grade } from '../stores/useStore'
import { BADGES, TOTAL_LEVELS, totalLevelsCleared } from '../achievements/badges'
import { LANDMARKS } from '../data/hsinchu-landmarks'
import { Icon } from '../components/Icons'
import { ShareModal } from '../components/ShareModal'
import { makeAchievementCard, makeCertificate, makeLicense } from '../share/shareCard'

type Tab = 'badges' | 'cert'

export default function CollectionPage() {
  const { t, p, lang } = useT()
  const s = useStore()
  const [tab, setTab] = useState<Tab>('badges')
  const [make, setMake] = useState<null | { fn: () => Promise<string>; name: string }>(null)
  const grand = s.badges.includes('grand')
  const driving = s.progress.driving
  const hasLicense = driving.cleared.length > 0
  const gradeRank: Grade[] = ['S', 'A', 'B', 'C', 'D']
  const bestGrade = (gradeRank.find((g) => Object.values(driving.grade).includes(g)) ?? 'C') as Grade
  const date = new Date().toLocaleDateString(lang === 'zh' ? 'zh-TW' : lang === 'ja' ? 'ja-JP' : 'en-GB')

  return (
    <div className="page">
      <div className="page-head">
        <span className="eyebrow">Collection</span>
        <h1>{t('col.title')}</h1>
        <p>{t('col.sub')}</p>
      </div>
      <div className="seg" style={{ marginBottom: 20 }}>
        <button className={tab === 'badges' ? 'on' : ''} onClick={() => setTab('badges')}>{t('col.badges')}</button>
        <button className={tab === 'cert' ? 'on' : ''} onClick={() => setTab('cert')}>{t('col.cert')}</button>
        <Link to="/culture" className="btn small ghost" style={{ marginLeft: 6 }}>{t('col.cards')} →</Link>
      </div>

      {tab === 'badges' && (
        <div className="badge-grid">
          {BADGES.map((b) => {
            const ok = s.badges.includes(b.id)
            const [d, tot] = b.progress(s)
            return (
              <div key={b.id} className={`bcard ${ok ? 'on' : ''}`}>
                <div className="medal" style={{ ['--c' as string]: b.color }}>
                  {ok ? <Icon name="star" size={34} /> : <Icon name="lock" size={28} />}
                </div>
                <b>{p(b.name)}</b>
                <small>{p(b.condition)}</small>
                <div className="bar"><i style={{ width: `${(d / tot) * 100}%` }} /></div>
                <span className="chip">{d}/{tot}</span>
                {ok && (
                  <button
                    className="btn small ghost"
                    onClick={() =>
                      setMake({
                        name: `hsinchu-badge-${b.id}.png`,
                        fn: () => makeAchievementCard({ lang, title: p(b.name), subtitle: p(b.condition), color: b.color, nickname: s.nickname }),
                      })
                    }
                  >
                    <Icon name="share" size={14} /> {t('col.makeCard')}
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}

      {tab === 'cert' && (
        <div className="cert-wrap">
          <div className="panel" style={{ marginTop: 0 }}>
            <h3>{t('col.nickname')}</h3>
            <input className="input" value={s.nickname} maxLength={16} placeholder={t('col.nicknamePh')} onChange={(e) => s.setNickname(e.target.value)} />
          </div>
          <div className="panel">
            <h3>{t('shell.license')}</h3>
            <p style={{ color: 'var(--ink-2)' }}>{t('col.licenseLocked')}</p>
            <button
              className="btn small"
              style={{ marginTop: 12 }}
              disabled={!hasLicense}
              onClick={() =>
                setMake({
                  name: 'hsinchu-meatball-license.png',
                  fn: () =>
                    makeLicense({
                      lang,
                      nickname: s.nickname,
                      grade: bestGrade,
                      score: Object.values(driving.best).reduce((a, b) => a + b, 0),
                      levels: driving.cleared.length,
                      date,
                    }),
                })
              }
            >
              {hasLicense ? t('col.makeLicense') : <><Icon name="lock" size={14} /> {t('col.makeLicense')}</>}
            </button>
          </div>
          <div className="panel">
            <h3>{t('col.cert')}</h3>
            <p style={{ color: 'var(--ink-2)' }}>{grand ? t('col.certReady') : t('col.certLocked')}</p>
            <div className="bar" style={{ maxWidth: 360 }}>
              <i style={{ width: `${(s.badges.filter((b) => b !== 'grand').length / 10) * 100}%` }} />
            </div>
            <button
              className="btn small"
              style={{ marginTop: 12 }}
              disabled={!grand}
              onClick={() =>
                setMake({
                  name: 'hsinchu-explorer-certificate.png',
                  fn: () =>
                    makeCertificate({
                      lang,
                      nickname: s.nickname,
                      cleared: totalLevelsCleared(s),
                      totalLevels: TOTAL_LEVELS,
                      explored: s.explored.length,
                      totalPlaces: LANDMARKS.length,
                      points: s.points,
                      date,
                    }),
                })
              }
            >
              {grand ? t('col.makeCert') : <><Icon name="lock" size={14} /> {t('col.makeCert')}</>}
            </button>
          </div>
        </div>
      )}
      {make && <ShareModal make={make.fn} filename={make.name} onClose={() => setMake(null)} />}
    </div>
  )
}
