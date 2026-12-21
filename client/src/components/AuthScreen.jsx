import React, { useState } from 'react';
import { useAuth } from '../lib/AuthContext';
import api, { errorMessage } from '../lib/api';

const COPY = {
  login: { title: 'Sign in', button: 'Sign in' },
  register: { title: 'Create account', button: 'Create account' },
  forgot: { title: 'Reset password', button: 'Email me a reset link' },
  reset: { title: 'Choose a new password', button: 'Save new password' },
};

export default function AuthScreen() {
  const { login, register, notice, dismissNotice, setNotice, resetToken, clearResetToken } = useAuth();
  const [chosenMode, setMode] = useState('login');
  // A reset link always wins, even if it finishes loading after this screen first rendered.
  const mode = resetToken ? 'reset' : chosenMode;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const switchMode = (next) => {
    setMode(next);
    setError('');
    dismissNotice();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (mode !== 'reset' && !email.trim()) return setError('Enter your email address.');
    if (mode !== 'forgot' && !password) return setError('Enter a password.');
    if ((mode === 'register' || mode === 'reset') && (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password))) {
      return setError('Use at least 8 characters, with a letter and a number.');
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else if (mode === 'register') {
        await register(email, password);
      } else if (mode === 'forgot') {
        await api.post('/auth/forgot-password', { email });
        setNotice('If that email has an account, a reset link is on its way.');
        setMode('login');
      } else {
        await api.post('/auth/reset-password', { token: resetToken, password });
        clearResetToken();
        setPassword('');
        setNotice('Password updated. Sign in with your new password.');
        setMode('login');
      }
    } catch (err) {
      setError(errorMessage(err, 'Something went wrong. Try again.'));
    } finally {
      setLoading(false);
    }
  };

  const passwordAutocomplete = mode === 'login' ? 'current-password' : 'new-password';

  return (
    <main className="auth-wrap">
      <div className="brand">
        <span className="dot" aria-hidden="true" />
        <span>Resume Reviewer</span>
      </div>
      <p className="tagline">Scan your resume against the ATS before a recruiter does.</p>

      {notice && (
        <div className="ok-banner" role="status">
          {notice}
          <button className="link-btn" onClick={dismissNotice} aria-label="Dismiss message">Dismiss</button>
        </div>
      )}
      {error && <div className="error-banner" role="alert">{error}</div>}

      <form className="panel" onSubmit={handleSubmit} noValidate>
        <h1 className="auth-title">{COPY[mode].title}</h1>

        {mode !== 'reset' && (
          <div className="field">
            <label htmlFor="auth-email">Email</label>
            <input
              id="auth-email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
            />
          </div>
        )}

        {mode !== 'forgot' && (
          <div className="field">
            <label htmlFor="auth-password">{mode === 'reset' ? 'New password' : 'Password'}</label>
            <input
              id="auth-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete={passwordAutocomplete}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'login' ? 'Your password' : 'At least 8 characters, letters and numbers'}
            />
            <label className="check-row">
              <input type="checkbox" checked={showPassword} onChange={(e) => setShowPassword(e.target.checked)} />
              Show password
            </label>
          </div>
        )}

        <button className="primary" disabled={loading}>
          {loading ? 'Please wait…' : COPY[mode].button}
        </button>
      </form>

      <div className="switch-link">
        {mode === 'login' && (
          <>
            <button className="link-btn" onClick={() => switchMode('forgot')}>Forgot your password?</button>
            <br />
            Don't have an account? <button className="link-btn" onClick={() => switchMode('register')}>Create one</button>
          </>
        )}
        {mode === 'register' && (
          <>Already have an account? <button className="link-btn" onClick={() => switchMode('login')}>Sign in</button></>
        )}
        {(mode === 'forgot' || mode === 'reset') && (
          <button className="link-btn" onClick={() => { clearResetToken(); switchMode('login'); }}>Back to sign in</button>
        )}
      </div>
    </main>
  );
}
