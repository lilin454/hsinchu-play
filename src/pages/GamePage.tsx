import { Component, type ReactNode } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { gameById } from '../games/registry'
import GameShell from '../games/GameShell'
import { translate } from '../localization'
import { useStore } from '../stores/useStore'

class Boundary extends Component<{ children: ReactNode }, { err: boolean }> {
  state = { err: false }
  static getDerivedStateFromError() {
    return { err: true }
  }
  componentDidCatch(e: unknown) {
    console.error(e)
  }
  render() {
    if (!this.state.err) return this.props.children
    const lang = useStore.getState().lang
    return (
      <div className="gp" style={{ display: 'grid', placeItems: 'center', background: 'var(--cream)' }}>
        <div className="modal">
          <h2 style={{ fontSize: 24 }}>{translate('common.errorBoundary', lang)}</h2>
          <div className="row">
            <Link className="btn" to="/play">{translate('shell.lobby', lang)}</Link>
          </div>
        </div>
      </div>
    )
  }
}

export default function GamePage() {
  const { gameId } = useParams()
  const meta = gameById(gameId ?? '')
  if (!meta) return <Navigate to="/play" replace />
  return (
    <Boundary key={meta.id}>
      <GameShell meta={meta} />
    </Boundary>
  )
}
