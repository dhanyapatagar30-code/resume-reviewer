import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import api, { errorMessage } from './api';

const AuthContext = createContext(null);

function readParams() {
  const p = new URLSearchParams(window.location.search);
  return { verify: p.get('verify'), reset: p.get('reset') };
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(localStorage.getItem('rr_token'));
  const [email, setEmail] = useState(localStorage.getItem('rr_email'));
  const [emailVerified, setEmailVerified] = useState(localStorage.getItem('rr_verified') === '1');
  const [notice, setNotice] = useState('');
  const [resetToken, setResetToken] = useState(null);
  const handledUrl = useRef(false);

  const applySession = useCallback((data) => {
    localStorage.setItem('rr_token', data.token);
    localStorage.setItem('rr_email', data.email);
    localStorage.setItem('rr_verified', data.emailVerified ? '1' : '0');
    setToken(data.token);
    setEmail(data.email);
    setEmailVerified(Boolean(data.emailVerified));
  }, []);

  const logout = useCallback((message = '') => {
    localStorage.removeItem('rr_token');
    localStorage.removeItem('rr_email');
    localStorage.removeItem('rr_verified');
    setToken(null);
    setEmail(null);
    setEmailVerified(false);
    setNotice(typeof message === 'string' ? message : '');
  }, []);

  const login = async (emailInput, password) => {
    const res = await api.post('/auth/login', { email: emailInput, password });
    applySession(res.data);
  };

  const register = async (emailInput, password) => {
    const res = await api.post('/auth/register', { email: emailInput, password });
    applySession(res.data);
  };

  // Any API call that comes back 401 while signed in ends the session cleanly.
  useEffect(() => {
    const onUnauthorized = () => logout('Your session expired. Sign in again.');
    window.addEventListener('rr:unauthorized', onUnauthorized);
    return () => window.removeEventListener('rr:unauthorized', onUnauthorized);
  }, [logout]);

  // Handle ?verify=TOKEN and ?reset=TOKEN links from emails (once).
  useEffect(() => {
    if (handledUrl.current) return;
    handledUrl.current = true;
    const { verify, reset } = readParams();
    if (!verify && !reset) return;
    window.history.replaceState({}, '', window.location.pathname);
    if (reset) setResetToken(reset);
    if (verify) {
      api
        .post('/auth/verify-email', { token: verify })
        .then(() => {
          setEmailVerified(true);
          localStorage.setItem('rr_verified', '1');
          setNotice('Email verified. Thank you.');
        })
        .catch((err) => setNotice(errorMessage(err, 'Could not verify that link.')));
    }
  }, []);

  const value = {
    token,
    email,
    emailVerified,
    notice,
    dismissNotice: () => setNotice(''),
    setNotice,
    resetToken,
    clearResetToken: () => setResetToken(null),
    login,
    register,
    logout,
    applySession,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
