import { LANGS, useT } from '../localization'
import { useStore } from '../stores/useStore'

export default function LanguagePage() {
  const { t } = useT()
  const choose = useStore((s) => s.chooseLang)
  const setLang = useStore((s) => s.setLang)
  const winds = Array.from({ length: 12 }, (_, i) => ({
    top: `${8 + ((i * 37) % 70)}%`,
    w: 80 + ((i * 53) % 140),
    d: 6 + ((i * 7) % 9),
    delay: -((i * 5) % 11),
  }))
  return (
    <div className="gate">
      <div className="winds" aria-hidden="true">
        {winds.map((w, i) => (
          <i key={i} style={{ top: w.top, width: w.w, animationDuration: `${w.d}s`, animationDelay: `${w.delay}s` }} />
        ))}
      </div>
      <div className="card">
        <span className="eyebrow">HSINCHU PLAY!</span>
        <h1>{t('lang.welcome')}</h1>
        <p className="sub">{t('lang.sub')}</p>
        <div className="langs">
          {LANGS.map((l) => (
            <button key={l.code} onClick={() => choose(l.code)} onMouseEnter={() => setLang(l.code)} onFocus={() => setLang(l.code)} lang={l.htmlLang}>
              <span>{l.label}</span>
              <small>{l.native}</small>
            </button>
          ))}
        </div>
        <p className="gate-note">{t('lang.hint')}</p>
        <img className="yd-logo" src="assets/yd-logo.png" alt={t('brand.logoCaption')} />
      </div>
    </div>
  )
}
