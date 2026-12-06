import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { LANGS, useT } from '../localization'
import { useStore } from '../stores/useStore'
import { audio } from '../games/common/audio'
import { Icon } from './Icons'
import { CardArt } from './CardArt'
import { badgeById } from '../achievements/badges'

export function NavBar() {
  const { lang, t } = useT()
  const setLang = useStore((s) => s.setLang)
  const settings = useStore((s) => s.settings)
  const setSettings = useStore((s) => s.setSettings)
  const [open, setOpen] = useState(false)
  const loc = useLocation()
  useEffect(() => setOpen(false), [loc.pathname])
  const items: [string, string][] = [
    ['/home', 'nav.home'],
    ['/play', 'nav.play'],
    ['/explore', 'nav.explore'],
    ['/culture', 'nav.culture'],
    ['/collection', 'nav.collection'],
  ]
  return (
    <header className="nav">
      <Link to="/home" className="brand" aria-label={t('brand.name')}>
        <span className="brand-mark">
          <Icon name="wind" size={22} style={{ color: '#fff' }} />
        </span>
        <span>{t('brand.name')}</span>
      </Link>
      <nav className={`links ${open ? 'open' : ''}`} aria-label="main">
        {items.map(([to, key]) => (
          <NavLink key={to} to={to} className={({ isActive }) => (isActive || (to === '/play' && loc.pathname.startsWith('/play')) ? 'active' : '')}>
            {t(key)}
          </NavLink>
        ))}
      </nav>
      <div className="right">
        <div className="lang-switch" role="group" aria-label={t('nav.language')}>
          {LANGS.map((l) => (
            <button key={l.code} className={lang === l.code ? 'on' : ''} onClick={() => setLang(l.code)} aria-pressed={lang === l.code}>
              {l.code === 'zh' ? '中' : l.code === 'en' ? 'EN' : '日'}
            </button>
          ))}
        </div>
        <button
          className="icon-btn"
          aria-label={t('nav.sound')}
          onClick={() => {
            audio.unlock()
            setSettings({ sound: !settings.sound })
          }}
        >
          <Icon name={settings.sound ? 'vol' : 'mute'} />
        </button>
        <Link to="/help" className="icon-btn" aria-label={t('nav.help')} title={t('nav.help')}>
          <Icon name="info" />
        </Link>
        <button className="icon-btn burger" aria-label={t('nav.menu')} onClick={() => setOpen(!open)}>
          <Icon name={open ? 'x' : 'menu'} />
        </button>
      </div>
    </header>
  )
}

export function Footer() {
  const { t } = useT()
  return (
    <footer className="footer">
      <div className="yd">
        <img src="assets/yd-logo.png" alt={t('brand.logoCaption')} />
        <div>
          <b>{t('brand.logoCaption')}</b>
          <span>Youth Development Center of Hsinchu City</span>
        </div>
      </div>
      <span style={{ flex: 1 }} />
      <span>{t('common.footer')}</span>
      <Link to="/records">{t('nav.records')}</Link>
      <Link to="/help">{t('nav.help')}</Link>
    </footer>
  )
}

export function Toasts() {
  const toasts = useStore((s) => s.toasts)
  const dismiss = useStore((s) => s.dismissToast)
  const { t } = useT()
  useEffect(() => {
    const timers = toasts.map((x) => window.setTimeout(() => dismiss(x.id), 5200))
    return () => timers.forEach(clearTimeout)
  }, [toasts, dismiss])
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((x) => {
        const b = x.badgeId ? badgeById(x.badgeId) : undefined
        return (
          <Link key={x.id} to={x.kind === 'card' ? `/culture?card=${x.cardId}` : '/collection'} className="toast" style={{ textDecoration: 'none', color: '#fff' }} onClick={() => dismiss(x.id)}>
            <CardArt id={x.cardId ?? 'trophy'} size={40} color={b?.color ?? '#2EA4E0'} />
            <div>
              <small>{x.kind === 'badge' ? t('shell.badgeUnlocked') : t('shell.cardUnlocked')}</small>
              {x.title}
            </div>
          </Link>
        )
      })}
    </div>
  )
}

export function SiteLayout() {
  return (
    <>
      <NavBar />
      <main>
        <Outlet />
      </main>
      <Footer />
    </>
  )
}
