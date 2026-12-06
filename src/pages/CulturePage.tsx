import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useT } from '../localization'
import { useStore } from '../stores/useStore'
import { CARDS, cardById, type CultureCard } from '../data/culture-cards'
import { CardArt } from '../components/CardArt'
import { Icon } from '../components/Icons'
import { GAMES, gameName } from '../games/registry'

export function unlockText(c: CultureCard, t: (k: string, p?: Record<string, string | number>) => string, lang: 'zh' | 'en' | 'ja') {
  const parts: string[] = []
  for (const u of c.unlockBy) {
    const g = GAMES.find((x) => x.id === u.game)!
    parts.push(`${gameName(g, lang)} · ${t('shell.level', { n: u.level })}`)
  }
  if (c.kind === 'landmark') parts.push(`${t('nav.explore')} → ${t('explore.mission')}`)
  return parts.join(' / ')
}

export default function CulturePage() {
  const { t, p, lang } = useT()
  const have = useStore((s) => s.cards)
  const [params, setParams] = useSearchParams()
  const [open, setOpen] = useState<string | null>(params.get('card'))
  useEffect(() => {
    const c = params.get('card')
    if (c) setOpen(c)
  }, [params])
  const close = () => {
    setOpen(null)
    if (params.get('card')) setParams({}, { replace: true })
  }
  const card = open ? cardById(open) : undefined
  const unlocked = card ? have.includes(card.id) : false

  return (
    <div className="page">
      <div className="page-head">
        <span className="eyebrow">Explorer Cards</span>
        <h1>{t('culture.title')}</h1>
        <p>{t('culture.sub')}</p>
        <p style={{ marginTop: 10 }}>
          <span className="chip">{t('culture.count', { n: have.length, m: CARDS.length })}</span>
        </p>
      </div>
      <div className="card-grid">
        {CARDS.map((c) => {
          const ok = have.includes(c.id)
          return (
            <button key={c.id} className={`xcard ${ok ? '' : 'locked'}`} onClick={() => setOpen(c.id)} style={{ ['--c' as string]: c.color }}>
              <div className="xthumb" style={{ background: ok && c.image ? undefined : c.color }}>
                {ok && c.image ? <img src={c.image} alt="" loading="lazy" onError={(e) => ((e.currentTarget.style.display = 'none'))} /> : null}
                <CardArt id={c.id} size={72} color="transparent" />
                {!ok && (
                  <span className="lockmark">
                    <Icon name="lock" size={22} />
                  </span>
                )}
              </div>
              <div className="xbody">
                <small>{c.kind === 'culture' ? 'CULTURE' : 'PLACE'}</small>
                <b>{ok ? p(c.name) : '？？？'}</b>
                <span>{ok ? t('culture.unlocked') : t('culture.locked')}</span>
              </div>
            </button>
          )
        })}
      </div>

      {card && (
        <div className="overlay" style={{ position: 'fixed', zIndex: 200 }} onClick={close}>
          <div className="modal cardmodal" onClick={(e) => e.stopPropagation()} style={{ textAlign: 'left' }}>
            <button className="icon-btn" style={{ position: 'absolute', right: 14, top: 14 }} onClick={close} aria-label={t('culture.close')}>
              <Icon name="x" />
            </button>
            {unlocked ? (
              <>
                <div className="cm-head" style={{ background: card.color }}>
                  {card.image && <img src={card.image} alt={p(card.name)} onError={(e) => (e.currentTarget.style.display = 'none')} />}
                  <CardArt id={card.id} size={88} color="rgba(255,255,255,.18)" />
                </div>
                {card.imageCredit && card.image && (
                  <a className="credit" href={card.imageCredit.url} target="_blank" rel="noreferrer">
                    {t('explore.photoCredit')}: {card.imageCredit.label}
                  </a>
                )}
                <h2 style={{ fontSize: 30, marginTop: 8 }}>{p(card.name)}</h2>
                <p className="names">{card.name.zh} · {card.name.en} · {card.name.ja}</p>
                <p style={{ marginTop: 12 }}>{p(card.body)}</p>
                <div className="fact" style={{ marginTop: 14 }}>
                  <b>{t('culture.trivia')}</b>
                  <p>{p(card.trivia)}</p>
                </div>
                {card.pending && (
                  <p className="pending">
                    <b>[{t('culture.pending')}]</b> {p(card.pending)}
                  </p>
                )}
                <div className="srcs">
                  <b>{t('culture.sources')}</b>
                  {card.sources.map((s) => (
                    <a key={s.url} href={s.url} target="_blank" rel="noreferrer">
                      {s.label} <Icon name="external" size={13} />
                    </a>
                  ))}
                </div>
                <p style={{ fontSize: 12, color: 'var(--ink-3)', marginTop: 10 }}>{t('culture.sourceNote')}</p>
              </>
            ) : (
              <>
                <div className="cm-head" style={{ background: 'var(--ink-3)' }}>
                  <Icon name="lock" size={56} />
                </div>
                <h2 style={{ marginTop: 14 }}>{t('culture.locked')}</h2>
                <div className="fact" style={{ marginTop: 14 }}>
                  <b>{t('culture.unlockHow')}</b>
                  <p>{unlockText(card, t, lang) || '—'}</p>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
