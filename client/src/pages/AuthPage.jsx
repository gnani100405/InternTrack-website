import { useState } from 'react';
import { useAuth } from '../AuthContext.jsx';
import { api } from '../api.js';
import { STATUSES } from '../utils.js';

export default function AuthPage() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const isRegister = mode === 'register';
  const isForgot = mode === 'forgot';
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    setBusy(true);
    try {
      if (isForgot) {
        const result = await api.requestPasswordReset(form.email);
        setMessage(result.message);
      } else if (isRegister) await register(form);
      else await login({ email: form.email, password: form.password });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth">
      <div className="auth-card">
        <div className="brand-strip" aria-hidden="true">
          {STATUSES.map((s) => (
            <span key={s} data-status={s} />
          ))}
        </div>
        <h1>InternTrack</h1>
        <p className="lede">Keep every internship and job application, deadline and interview stage in one place.</p>

        <form onSubmit={onSubmit} noValidate>
          {isRegister && (
            <label>
              Name
              <input value={form.name} onChange={set('name')} autoComplete="name" required />
            </label>
          )}
          <label>
            Email
            <input type="email" value={form.email} onChange={set('email')} autoComplete="email" required />
          </label>
          {!isForgot && (
            <label>
              Password
              <input
                type="password"
                value={form.password}
                onChange={set('password')}
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                minLength={8}
                required
              />
              {isRegister && <small>At least 8 characters.</small>}
            </label>
          )}

          {error && <p className="banner error" role="alert">{error}</p>}
          {message && <p className="banner success" role="status">{message}</p>}

          <button className="btn primary" disabled={busy}>
            {busy ? 'Please wait…' : isForgot ? 'Send reset link' : isRegister ? 'Create account' : 'Sign in'}
          </button>
        </form>

        {mode === 'login' && (
          <p className="switch">
            <button type="button" className="link" onClick={() => { setMode('forgot'); setError(''); setMessage(''); }}>
              Forgot password?
            </button>
          </p>
        )}

        <p className="switch">
          {isForgot ? 'Remembered it?' : isRegister ? 'Already have an account?' : 'New here?'}{' '}
          <button
            type="button"
            className="link"
            onClick={() => {
              setMode(isForgot || isRegister ? 'login' : 'register');
              setError('');
              setMessage('');
            }}
          >
            {isForgot || isRegister ? 'Sign in' : 'Create an account'}
          </button>
        </p>
      </div>
    </main>
  );
}
