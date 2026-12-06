import { Suspense, lazy, useEffect } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { LANGS } from './localization'
import { useStore } from './stores/useStore'
import { audio } from './games/common/audio'
import { SiteLayout, Toasts } from './components/Layout'
import LanguagePage from './pages/LanguagePage'
import HomePage from './pages/HomePage'
import LobbyPage from './pages/LobbyPage'
import GamePage from './pages/GamePage'
import CulturePage from './pages/CulturePage'
import CollectionPage from './pages/CollectionPage'
import RecordsPage from './pages/RecordsPage'
import HelpPage from './pages/HelpPage'

const ExplorePage = lazy(() => import('./pages/ExplorePage'))

function Boot() {
  const lang = useStore((s) => s.lang)
  const settings = useStore((s) => s.settings)
  useEffect(() => {
    document.documentElement.lang = LANGS.find((l) => l.code === lang)?.htmlLang ?? 'zh-Hant'
  }, [lang])
  useEffect(() => {
    audio.configure(settings.sound, settings.volume)
  }, [settings.sound, settings.volume])
  useEffect(() => {
    const unlock = () => audio.unlock()
    window.addEventListener('pointerdown', unlock, { once: true })
    window.addEventListener('keydown', unlock, { once: true })
  }, [])
  return null
}

export default function App() {
  const chosen = useStore((s) => s.langChosen)
  return (
    <HashRouter>
      <Boot />
      {!chosen ? (
        <LanguagePage />
      ) : (
        <Suspense fallback={<div className="page">…</div>}>
          <Routes>
            <Route path="/play/:gameId" element={<GamePage />} />
            <Route element={<SiteLayout />}>
              <Route path="/home" element={<HomePage />} />
              <Route path="/play" element={<LobbyPage />} />
              <Route path="/explore" element={<ExplorePage />} />
              <Route path="/culture" element={<CulturePage />} />
              <Route path="/collection" element={<CollectionPage />} />
              <Route path="/records" element={<RecordsPage />} />
              <Route path="/help" element={<HelpPage />} />
              <Route path="*" element={<Navigate to="/home" replace />} />
            </Route>
          </Routes>
        </Suspense>
      )}
      <Toasts />
    </HashRouter>
  )
}
