import React, { useState } from 'react';
import api, { errorMessage } from '../lib/api';
import { useAuth } from '../lib/AuthContext';
import { downloadBlob } from '../lib/format';

export default function AccountPanel() {
  const { email, emailVerified, applySession, logout } = useAuth();
  const [message, setMessage] = useState({ type: '', text: '' });
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState('');

  const ok = (text) => setMessage({ type: 'ok', text });
  const fail = (err, fallback) => setMessage({ type: 'error', text: errorMessage(err, fallback) });

  const resend = async () => {
    setBusy('resend');
    try {
      await api.post('/auth/resend-verification');
      ok('Verification email sent. Check your inbox.');
    } catch (err) {
      fail(err, 'Could not send the email.');
    } finally {
      setBusy('');
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    setBusy('password');
    try {
      const res = await api.post('/auth/change-password', { currentPassword: current, newPassword: next });
      applySession(res.data);
      setCurrent('');
      setNext('');
      ok('Password changed. Other devices were signed out.');
    } catch (err) {
      fail(err, 'Could not change the password.');
    } finally {
      setBusy('');
    }
  };

  const exportData = async () => {
    setBusy('export');
    try {
      const res = await api.get('/auth/export', { responseType: 'blob' });
      downloadBlob(res.data, 'resume-reviewer-data.json');
      ok('Your data was downloaded.');
    } catch (err) {
      fail(err, 'Could not export your data.');
    } finally {
      setBusy('');
    }
  };

  const deleteAccount = async (e) => {
    e.preventDefault();
    setBusy('delete');
    try {
      await api.delete('/auth/account', { data: { password: deletePassword } });
      logout('Your account and all of its scans were deleted.');
    } catch (err) {
      fail(err, 'Could not delete the account.');
      setBusy('');
    }
  };

  return (
    <div>
      {message.text && (
        <div className={message.type === 'ok' ? 'ok-banner' : 'error-banner'} role={message.type === 'ok' ? 'status' : 'alert'}>
          {message.text}
        </div>
      )}

      <section className="panel" aria-labelledby="acct-heading">
        <h2 id="acct-heading">Account</h2>
        <p className="kv"><span>Email</span><strong>{email}</strong></p>
        <p className="kv">
          <span>Status</span>
          <strong>{emailVerified ? 'Verified' : 'Not verified'}</strong>
        </p>
        {!emailVerified && (
          <button className="secondary" onClick={resend} disabled={busy === 'resend'}>
            {busy === 'resend' ? 'Sending…' : 'Resend verification email'}
          </button>
        )}
      </section>

      <form className="panel" onSubmit={changePassword}>
        <h2>Change password</h2>
        <div className="field">
          <label htmlFor="cur-pw">Current password</label>
          <input id="cur-pw" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="new-pw">New password</label>
          <input id="new-pw" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} placeholder="At least 8 characters, letters and numbers" />
        </div>
        <button className="secondary" disabled={!current || !next || busy === 'password'}>
          {busy === 'password' ? 'Saving…' : 'Change password'}
        </button>
      </form>

      <section className="panel">
        <h2>Your data</h2>
        <p className="help">Your resume text and results are stored so you can reopen past scans. Download a copy, or delete everything below.</p>
        <button className="secondary" onClick={exportData} disabled={busy === 'export'}>
          {busy === 'export' ? 'Preparing…' : 'Download my data (JSON)'}
        </button>
      </section>

      <section className="panel danger-zone">
        <h2>Delete account</h2>
        <p className="help">This permanently deletes your account, every scan, cover letter and set of interview questions. It cannot be undone.</p>
        {!confirmDelete ? (
          <button className="danger-btn" onClick={() => setConfirmDelete(true)}>Delete my account…</button>
        ) : (
          <form onSubmit={deleteAccount}>
            <div className="field">
              <label htmlFor="del-pw">Enter your password to confirm</label>
              <input id="del-pw" type="password" autoComplete="current-password" value={deletePassword} onChange={(e) => setDeletePassword(e.target.value)} />
            </div>
            <div className="action-row" style={{ marginTop: 0 }}>
              <button className="danger-btn" disabled={!deletePassword || busy === 'delete'}>
                {busy === 'delete' ? 'Deleting…' : 'Permanently delete'}
              </button>
              <button type="button" className="secondary" onClick={() => { setConfirmDelete(false); setDeletePassword(''); }}>Cancel</button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
