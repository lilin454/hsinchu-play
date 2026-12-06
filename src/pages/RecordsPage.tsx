import { useT } from '../localization'
import { GAME_IDS, useStore } from '../stores/useStore'
import { GAMES, gameName } from '../games/registry'

export default function RecordsPage() {
  const { t, p, lang } = useT()
  const s = useStore()
  const plays = GAME_IDS.reduce((n, g) => n + s.progress[g].plays, 0)
  const cleared = GAME_IDS.reduce((n, g) => n + s.progress[g].cleared.length, 0)
  return (
    <div className="page">
      <div className="page-head">
        <span className="eyebrow">Records</span>
        <h1>{t('rec.title')}</h1>
      </div>
      <div className="progress-strip" style={{ marginTop: 0, marginBottom: 24 }}>
        <div className="pbox"><b>{s.points}</b><span>{t('rec.points')}</span></div>
        <div className="pbox"><b>{plays}</b><span>{t('rec.plays')}</span></div>
        <div className="pbox"><b>{cleared}/30</b><span>{t('rec.cleared')}</span></div>
      </div>
      {plays === 0 && <p className="chip">{t('rec.noData')}</p>}
      <div className="rec-grid">
        {GAMES.map((g) => {
          const pg = s.progress[g.id]
          return (
            <div key={g.id} className="panel" style={{ marginTop: 0 }}>
              <h3>{gameName(g, lang)}</h3>
              <table className="rec">
                <thead>
                  <tr><th>{t('rec.level')}</th><th /><th>{t('rec.best')}</th><th>{t('rec.grade')}</th></tr>
                </thead>
                <tbody>
                  {g.levels.map((lv, i) => {
                    const n = i + 1
                    return (
                      <tr key={n} className={pg.cleared.includes(n) ? 'ok' : ''}>
                        <td>{n}</td>
                        <td>{p(lv.name)}</td>
                        <td>{pg.best[n] ?? '—'}</td>
                        <td>{pg.grade[n] ? <span className={`grade-pill grade-${pg.grade[n]}`}>{pg.grade[n]}</span> : '—'}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )
        })}
      </div>
      <button
        className="btn ghost small"
        style={{ marginTop: 24 }}
        onClick={() => {
          if (window.confirm(t('rec.resetConfirm'))) s.resetAll()
        }}
      >
        {t('rec.reset')}
      </button>
    </div>
  )
}
