import { Component, type ReactNode } from 'react'

export class ErrorScreen extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (!this.state.failed) return this.props.children
    return <main className="workspace"><h1>O Recall não conseguiu abrir esta tela</h1>
      <p>Confira sua conexão e tente carregar o aplicativo novamente.</p>
      <button onClick={() => location.reload()}>Recarregar Recall</button>
    </main>
  }
}
