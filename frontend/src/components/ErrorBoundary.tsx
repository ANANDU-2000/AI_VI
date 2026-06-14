import { Component, type ErrorInfo, type ReactNode } from 'react';
import { industrial } from '../styles/industrial';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: 24, color: industrial.danger }}>
          <h2 style={{ fontSize: 16 }}>Something went wrong</h2>
          <p style={{ fontSize: 13 }}>{this.state.message}</p>
          <button type="button" onClick={() => window.location.reload()} style={{ marginTop: 12, padding: '8px 12px' }}>
            Reload
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
