import { Component, type ReactNode } from 'react';

/** Shows a crash as a message instead of leaving the page blank. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error?: Error }> {
  state: { error?: Error } = {};

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main>
        <h1>D2 Seal Tracker</h1>
        <div role="alert" className="error">
          <strong>Something broke while showing your Seals</strong>
          <p>{this.state.error.message}</p>
          <p>
            <button type="button" onClick={() => window.location.reload()}>
              Reload
            </button>
          </p>
        </div>
      </main>
    );
  }
}
