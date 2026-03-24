import { Component } from 'react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('[ErrorBoundary]', error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <div
          className="min-h-[120px] flex flex-col items-center justify-center gap-2 p-4 text-center text-sm rounded-lg border"
          style={{ color: '#fca5a5', background: 'rgba(69, 10, 10, 0.35)', borderColor: 'rgba(127, 29, 29, 0.5)' }}
        >
          <p>Something went wrong in this panel.</p>
          <button
            type="button"
            className="text-xs underline"
            style={{ color: 'var(--text-secondary)' }}
            onClick={() => this.setState({ error: null })}
          >
            Try again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
