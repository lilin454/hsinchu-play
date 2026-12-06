import { useT } from '../localization'
import { useStore } from '../stores/useStore'
import { audio } from '../games/common/audio'

export default function HelpPage() {
  const { t } = useT()
  const settings = useStore((s) => s.settings)
  const set = useStore((s) => s.setSettings)
  return (
    <div className="page" style={{ maxWidth: 900 }}>
      <div className="page-head">
        <span className="eyebrow">Help</span>
        <h1>{t('help.title')}</h1>
      </div>
      <div className="panel" style={{ marginTop: 0 }}>
        <h3>{t('help.how')}</h3>
        <ul className="plain">
          {['help.how1', 'help.how2', 'help.how3', 'help.how4'].map((k) => (
            <li key={k}>{t(k)}</li>
          ))}
        </ul>
        <p style={{ marginTop: 10, color: 'var(--ink-2)', fontSize: 14 }}>{t('help.fictional')}</p>
      </div>
      <div className="panel">
        <h3>{t('help.settings')}</h3>
        <div className="setting">
          <label htmlFor="sfx">{t('help.sfx')}</label>
          <input id="sfx" type="checkbox" checked={settings.sound} onChange={(e) => { audio.unlock(); set({ sound: e.target.checked }) }} />
        </div>
        <div className="setting">
          <label htmlFor="vol">{t('help.volume')}</label>
          <input id="vol" type="range" min={0} max={1} step={0.05} value={settings.volume} onChange={(e) => { audio.unlock(); set({ volume: Number(e.target.value) }); audio.click() }} />
        </div>
        <div className="setting">
          <label>{t('help.quality')}</label>
          <div className="seg">
            <button className={settings.quality === 'high' ? 'on' : ''} onClick={() => set({ quality: 'high' })}>{t('help.quality.high')}</button>
            <button className={settings.quality === 'low' ? 'on' : ''} onClick={() => set({ quality: 'low' })}>{t('help.quality.low')}</button>
          </div>
        </div>
        <div className="setting">
          <label htmlFor="ua">{t('help.unlockAll')}</label>
          <input id="ua" type="checkbox" checked={settings.unlockAll} onChange={(e) => set({ unlockAll: e.target.checked })} />
        </div>
      </div>
      <div className="panel">
        <h3>{t('help.credits')}</h3>
        <p style={{ color: 'var(--ink-2)' }}>{t('help.credits.body')}</p>
      </div>
    </div>
  )
}
