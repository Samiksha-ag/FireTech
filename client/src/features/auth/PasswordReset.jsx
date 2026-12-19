// "Forgot password?" (ask for a link) and /reset?token=… (choose a new password).
import { useState } from 'react';
import { PASSWORD_MAX, PASSWORD_MIN } from '@firetech/shared/constants';
import { forgotPassword, resetPassword } from '../../lib/session.js';
import Field from './Field.jsx';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function Shell({ title, children }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-5 py-8">
      <h1 className="font-display text-5xl font-bold uppercase tracking-wider">
        Fire<span className="text-accent">Tech</span>
      </h1>
      <h2 className="mt-6 font-display text-xl font-bold uppercase tracking-wider">{title}</h2>
      {children}
    </main>
  );
}

const Alert = ({ children }) => (
  <p role="alert" className="border-l-2 border-danger pl-2 text-sm text-danger">
    {children}
  </p>
);

const Submit = ({ disabled, busy, children }) => (
  <button
    type="submit"
    disabled={disabled || busy}
    className="clip-corner-sm w-full bg-accent py-3 font-display text-lg font-bold uppercase tracking-wider text-ink disabled:opacity-40"
  >
    {busy ? 'Please wait…' : children}
  </button>
);

/** Asks for a reset link. The answer never says whether the email has an account. */
export function ForgotPassword({ initialEmail = '', onBack }) {
  const [email, setEmail] = useState(initialEmail);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(false);
  const valid = EMAIL.test(email.trim());

  async function submit(e) {
    e.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    setError(null);
    try {
      await forgotPassword(email.trim());
      setDone(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Shell title="Reset your password">
      {done ? (
        <div className="clip-corner mt-3 space-y-3 border border-line bg-panel p-5 text-sm">
          <p>
            If <b>{email.trim()}</b> has a FireTech account, a reset link is on its way. It works once, for 30 minutes.
          </p>
          <p className="text-muted">Nothing after a few minutes? Check spam, or ask again in 2 minutes.</p>
        </div>
      ) : (
        <form className="clip-corner mt-3 space-y-4 border border-line bg-panel p-5" onSubmit={submit} noValidate>
          <Field
            id="reset-email"
            label="Email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            hint="We'll email you a link to choose a new password."
          />
          {error && <Alert>{error}</Alert>}
          <Submit disabled={!valid} busy={busy}>
            Send reset link
          </Submit>
        </form>
      )}
      <button type="button" onClick={onBack} className="mt-4 text-sm text-muted underline hover:text-fg">
        ← Back to sign in
      </button>
    </Shell>
  );
}

/** Reads the token from /reset?token=… once, at page load, and takes it out of the address bar and history. */
export function takeResetToken() {
  const token = new URLSearchParams(window.location.search).get('token');
  window.history.replaceState(null, '', '/reset');
  return token;
}

/** /reset: the page the email links to. */
export function ResetPasswordPage({ token }) {
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(false);

  const tooShort = password && password.length < PASSWORD_MIN;
  const mismatch = again && again !== password;
  const valid = password.length >= PASSWORD_MIN && password === again;

  async function submit(e) {
    e.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    setError(null);
    try {
      await resetPassword(token, password);
      setDone(true);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <Shell title="Choose a new password">
      {!token ? (
        <p className="mt-3 text-sm text-muted">This link is incomplete. Open the link from the email again, or ask for a new one from Sign in.</p>
      ) : done ? (
        <div className="clip-corner mt-3 space-y-3 border border-line bg-panel p-5 text-sm">
          <p>Your password is changed, and every device that was signed in has been signed out.</p>
        </div>
      ) : (
        <form className="clip-corner mt-3 space-y-4 border border-line bg-panel p-5" onSubmit={submit} noValidate>
          <Field
            id="new-password"
            label="New password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            maxLength={PASSWORD_MAX}
            hint={`At least ${PASSWORD_MIN} characters.`}
            error={tooShort ? `At least ${PASSWORD_MIN} characters.` : null}
          />
          <Field
            id="new-password-again"
            label="Type it again"
            type="password"
            autoComplete="new-password"
            value={again}
            onChange={(e) => setAgain(e.target.value)}
            maxLength={PASSWORD_MAX}
            error={mismatch ? "The two passwords don't match." : null}
          />
          {error && <Alert>{error}</Alert>}
          <Submit disabled={!valid} busy={busy}>
            Save new password
          </Submit>
        </form>
      )}
      <a href="/" className="mt-4 text-sm text-muted underline hover:text-fg">
        {done ? 'Sign in →' : '← Back to FireTech'}
      </a>
    </Shell>
  );
}
