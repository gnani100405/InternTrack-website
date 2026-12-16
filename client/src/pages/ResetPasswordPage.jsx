import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (password.length < 8) return setError('Password must be at least 8 characters.');
    if (password !== confirm) return setError('Passwords do not match.');

    setBusy(true);
    try {
      await api.resetPassword(token, password);
      setDone(true);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth">
      <div className="auth-card">
        <h1>Choose a new password</h1>
        <p className="lede">Reset links expire after one hour and can only be used once.</p>
        {!token ? (
          <p className="banner error" role="alert">This reset link is missing or invalid. Request a new one.</p>
        ) : done ? (
          <>
            <p className="banner success" role="status">Your password has been reset.</p>
            <Link className="btn primary reset-link" to="/login">Return to sign in</Link>
          </>
        ) : (
          <form onSubmit={submit} noValidate>
            <label>
              New password
              <input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
            </label>
            <label>
              Confirm new password
              <input type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required minLength={8} />
            </label>
            {error && <p className="banner error" role="alert">{error}</p>}
            <button className="btn primary" disabled={busy}>{busy ? 'Updating…' : 'Reset password'}</button>
          </form>
        )}
        {!done && <p className="switch"><Link className="link" to="/login">Back to sign in</Link></p>}
      </div>
    </main>
  );
}
