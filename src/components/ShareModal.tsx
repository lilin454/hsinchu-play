import { useEffect, useState } from 'react'
import { useT } from '../localization'
import { downloadDataUrl } from '../share/shareCard'
import { Icon } from './Icons'

export function ShareModal({ make, filename, onClose }: { make: () => Promise<string>; filename: string; onClose: () => void }) {
  const { t } = useT()
  const [url, setUrl] = useState<string>('')
  const [err, setErr] = useState(false)
  useEffect(() => {
    let alive = true
    make()
      .then((u) => alive && setUrl(u))
      .catch(() => alive && setErr(true))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <div className="overlay" style={{ zIndex: 400, position: 'fixed' }} onClick={onClose}>
      <div className="modal" style={{ width: 'min(760px,100%)' }} onClick={(e) => e.stopPropagation()}>
        {url ? <img src={url} alt="share card" style={{ width: '100%', borderRadius: 16, boxShadow: 'var(--shadow-s)' }} /> : <p>{err ? t('common.errorBoundary') : t('shell.loading')}</p>}
        <div className="row">
          <button className="btn" disabled={!url} onClick={() => downloadDataUrl(url, filename)}>
            <Icon name="download" size={18} /> {t('shell.download')}
          </button>
          <button className="btn ghost" onClick={onClose}>
            {t('common.close')}
          </button>
        </div>
      </div>
    </div>
  )
}
