import { Component, type ReactNode } from 'react'

export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div style={{ padding: 32, textAlign: 'center' }}>
        <p>课堂出了点小状况，刷新页面就能继续。</p>
        <button onClick={() => location.reload()}>刷新页面</button>
      </div>
    )
  }
}
