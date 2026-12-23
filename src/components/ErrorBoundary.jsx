import { Component } from 'react'

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch() {
    // Error is displayed in fallback UI
  }

  render() {
    if (this.state.error) {
      return (
        <div className="page page--center pattern-bg" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24 }}>
          <div className="panel" style={{ maxWidth: 460, textAlign: 'center', padding: 32 }}>
            <h1 style={{ fontSize: 22, marginBottom: 10 }}>Не удалось загрузить страницу</h1>
            <p style={{ color: 'var(--muted)', fontSize: 14, marginBottom: 20 }}>
              Произошла ошибка при отображении экрана. Попробуйте обновить страницу или вернуться на главную.
            </p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
              <button className="btn btn--primary btn--sm" onClick={() => window.location.reload()}>Обновить</button>
              <button className="btn btn--outline btn--sm" onClick={() => { this.setState({ error: null }); window.location.href = '/' }}>На главную</button>
            </div>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
