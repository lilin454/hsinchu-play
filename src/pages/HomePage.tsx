import { Link } from 'react-router-dom'
import { useT } from '../localization'
import { useStore, GAME_IDS } from '../stores/useStore'
import { HeroArt } from '../components/HeroArt'
import { Icon } from '../components/Icons'
import { Posters } from './LobbyPage'
import { CARDS } from '../data/culture-cards'
import { LANDMARKS } from '../data/hsinchu-landmarks'

export default function HomePage() {
  const { t } = useT()
  const progress = useStore((s) => s.progress)
  const cards = useStore((s) => s.cards)
  const explored = useStore((s) => s.explored)
  const cleared = GAME_IDS.reduce((n, g) => n + progress[g].cleared.length, 0)
  const quick: [string, string, string, string][] = [
    ['/play', 'home.lobby', 'gamepad', '#ff7a2f'],
    ['/explore', 'home.map', 'map', '#19b5a5'],
    ['/culture', 'home.culture', 'book', '#2ea4e0'],
    ['/collection', 'home.collection', 'trophy', '#e5a21c'],
    ['/help', 'home.help', 'info', '#8a6db3'],
  ]
  return (
    <>
      <section className="hero">
        <div className="hero-inner">
          <div>
            <span className="eyebrow">Hsinchu Play!</span>
            <h1>{t('home.welcome')}</h1>
            <div className="tag">{t('brand.tagline')}</div>
            <p className="sub">{t('home.sub')}</p>
            <div className="cta">
              <Link to="/play" className="btn">
                <Icon name="play" size={18} /> {t('home.start')}
              </Link>
              <Link to="/explore" className="btn ghost">
                <Icon name="map" size={18} /> {t('home.map')}
              </Link>
            </div>
          </div>
          <div className="art">
            <HeroArt />
          </div>
        </div>
      </section>
      <div className="page" style={{ paddingTop: 0 }}>
        <div className="quick">
          {quick.map(([to, key, icon, color]) => (
            <Link key={to} to={to}>
              <span className="qi" style={{ background: color, color: '#fff' }}>
                <Icon name={icon} size={22} />
              </span>
              {t(key)}
            </Link>
          ))}
        </div>

        <div className="progress-strip">
          <div className="pbox">
            <b>{cleared}/30</b>
            <span>{t('home.progress.games', { n: cleared, m: 30 })}</span>
            <div className="bar"><i style={{ width: `${(cleared / 30) * 100}%` }} /></div>
          </div>
          <div className="pbox">
            <b>{explored.length}/{LANDMARKS.length}</b>
            <span>{t('home.progress.map', { n: explored.length, m: LANDMARKS.length })}</span>
            <div className="bar"><i style={{ width: `${(explored.length / LANDMARKS.length) * 100}%` }} /></div>
          </div>
          <div className="pbox">
            <b>{cards.length}/{CARDS.length}</b>
            <span>{t('home.progress.cards', { n: cards.length, m: CARDS.length })}</span>
            <div className="bar"><i style={{ width: `${(cards.length / CARDS.length) * 100}%` }} /></div>
          </div>
        </div>

        <section className="story">
          <div>
            <span className="eyebrow">Story</span>
            <h2>{t('home.story.title')}</h2>
            <p>{t('home.story.body')}</p>
          </div>
          <div className="story-tags">
            {['九降風 Wind', '新竹米粉 Rice noodles', '新竹貢丸 Meatballs', '竹塹城 Zhuqian', '南寮 Coast'].map((x, i) => (
              <span key={x} className="chip" style={{ fontSize: 15, padding: '8px 16px', background: ['#d8f0fc', '#fff1c4', '#fde5cf', '#f0e1ec', '#d5f4ee'][i] }}>{x}</span>
            ))}
          </div>
        </section>

        <h2 style={{ fontSize: 'clamp(26px,4vw,36px)', marginBottom: 20 }}>{t('home.games.title')}</h2>
        <Posters />
      </div>
    </>
  )
}
