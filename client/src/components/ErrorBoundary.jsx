import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.error('UI error:', error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="shell">
        <div className="panel" role="alert">
          <h2>Something broke</h2>
          <p style={{ margin: '0 0 16px', color: 'var(--text-secondary)' }}>
            The page hit an unexpected error. Your saved scans are safe. Reload to continue.
          </p>
          <button className="secondary" onClick={() => window.location.reload()}>
            Reload page
          </button>
        </div>
      </div>
    );
  }
}
