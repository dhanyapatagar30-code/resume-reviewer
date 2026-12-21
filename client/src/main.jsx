import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import ErrorBoundary from './components/ErrorBoundary';
import { AuthProvider, useAuth } from './lib/AuthContext';
import './index.css';

// A new key when a different person signs in (or out) clears the previous user's results.
// Keyed by email, not token, so changing your password (new token, same person) keeps your place.
function Root() {
  const { email } = useAuth();
  return <App key={email || 'signed-out'} />;
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <AuthProvider>
        <Root />
      </AuthProvider>
    </ErrorBoundary>
  </React.StrictMode>
);
