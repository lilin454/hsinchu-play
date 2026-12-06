import { Link } from 'react-router-dom'
import { useT } from '../localization'
import { useStore } from '../stores/useStore'
import { GAMES, gameName } from '../games/registry'
import { GameArt } from '../components/GameArt'
import { Icon } from '../components/Icons'

export function Posters() {
  const { t, p, lang } = useT()
  const progress = useStore((s) => s.progress)
  return (
    <div className="posters">
      {GAMES.map((g) => {
        const pg = progress[g.id]
        const best = Math.max(0, ...Object.values(pg.best))
        return (
          <Link key={g.id} to={`/play/${g.id}`} className="poster">
            <div className="art">
              <GameArt id={g.id} />
              <span className="chip badge-ribbon">{t(g.type)}</span>
            </div>
            <div className="body">
              <h3>{gameName(g, lang)}</h3>
              <p>{p(g.pitch)}</p>
              <div className="meta">
                <div className="stars" aria-label={t('lobby.cleared', { n: pg.cleared.length })}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <i key={n} className={pg.cleared.includes(n) ? 'on' : ''} />
                  ))}
                </div>
                <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink-2)' }}>{t('lobby.cleared', { n: pg.cleared.length })}</span>
                {best > 0 && <span className="chip">{t('lobby.best')} {best}</span>}
                <span style={{ flex: 1 }} />
                <span className="btn small" style={{ pointerEvents: 'none' }}>
                  <Icon name="play" size={14} /> {t('lobby.play')}
                </span>
              </div>
            </div>
          </Link>
        )
      })}
    </div>
  )
}

export default function LobbyPage() {
  const { t } = useT()
  return (
    <div className="page">
      <div className="page-head">
        <span className="eyebrow">Game Lobby</span>
        <h1>{t('lobby.title')}</h1>
        <p>{t('lobby.sub')}</p>
      </div>
      <Posters />
    </div>
  )
}
