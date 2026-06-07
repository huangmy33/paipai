import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  error: Error | null
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('页面渲染出错:', error, info)
  }

  render() {
    if (this.state.error) {
      return (
        <div
          style={{
            minHeight: '100svh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
            background: '#0c0e17',
            color: '#f1f3f8',
            fontFamily: 'system-ui, sans-serif',
          }}
        >
          <div style={{ maxWidth: 480, textAlign: 'center' }}>
            <h1 style={{ fontSize: '1.25rem', marginBottom: 12 }}>页面加载失败</h1>
            <p style={{ color: '#9aa3b8', marginBottom: 16, lineHeight: 1.6 }}>
              {this.state.error.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{
                padding: '10px 20px',
                borderRadius: 8,
                border: '1px solid #a78bfa',
                background: 'rgba(167,139,250,0.15)',
                color: '#a78bfa',
                cursor: 'pointer',
              }}
            >
              刷新重试
            </button>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}
