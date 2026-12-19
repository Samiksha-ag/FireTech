import { useState } from 'react';
import { PASSWORD_MAX, PASSWORD_MIN, USERNAME_PROBLEM_MESSAGES, USERNAME_RULE, usernameProblem } from '@firetech/shared/constants';
import { signIn, signUp } from '../../lib/session.js';
import DevLogin from './DevLogin.jsx';
import { ForgotPassword } from './PasswordReset.jsx';
import Field from './Field.jsx';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Sign in or create an account. In development there is also a per-tab quick player. */
export default function AuthScreen({ onSignedIn, notice }) {
  const [mode, setMode] = useState('signin'); // signin | signup | dev
  const [form, setForm] = useState({ email: '', username: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(notice ?? null); // { message, fields }
  const signup = mode === 'signup';

  if (mode === 'dev') return <DevLogin onSignIn={onSignedIn} onBack={() => setMode('signin')} />;
  if (mode === 'forgot') return <ForgotPassword initialEmail={form.email.trim()} onBack={() => setMode('signin')} />;

  const problems = {
    email: form.email && !EMAIL.test(form.email.trim()) ? 'Enter a valid email.' : null,
    username: !signup || !form.username ? null : !USERNAME_RULE.test(form.username) ? '3–20 letters, numbers or underscores.' : (USERNAME_PROBLEM_MESSAGES[usernameProblem(form.username)] ?? null),
    password: signup && form.password && form.password.length < PASSWORD_MIN ? `At least ${PASSWORD_MIN} characters.` : null,
  };
  const complete = form.email && form.password && (!signup || form.username);
  const valid = complete && !Object.values(problems).some(Boolean);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    setError(null);
    try {
      const identity = signup
        ? await signUp({ email: form.email.trim(), username: form.username.trim(), password: form.password })
        : await signIn({ email: form.email.trim(), password: form.password });
      onSignedIn(identity);
    } catch (err) {
      setError({ message: err.message, fields: err.fields ?? [] });
      setBusy(false);
    }
  }

  const fieldError = (k) => problems[k] ?? (error?.fields?.includes(k) ? ' ' : null);

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-5 py-8">
      <h1 className="font-display text-5xl font-bold uppercase tracking-wider">
        Fire<span className="text-accent">Tech</span>
      </h1>
      <p className="mt-1 text-sm text-muted">Battle on code. Learn as you fight.</p>

      <div className="mt-8 grid grid-cols-2 gap-1" role="tablist">
        {[
          ['signin', 'Sign in'],
          ['signup', 'Create account'],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={mode === id}
            onClick={() => {
              setMode(id);
              setError(null);
            }}
            className={`clip-corner-sm border-2 py-2 font-display text-base font-bold uppercase tracking-wider ${mode === id ? 'border-accent bg-accent/10' : 'border-line bg-panel text-muted'}`}
          >
            {label}
          </button>
        ))}
      </div>

      <form className="clip-corner mt-2 space-y-4 border border-line bg-panel p-5" onSubmit={submit} noValidate>
        <Field id="email" label="Email" type="email" autoComplete="email" value={form.email} onChange={set('email')} error={fieldError('email')} />
        {signup && (
          <Field
            id="username"
            label="Player name"
            autoComplete="username"
            value={form.username}
            onChange={set('username')}
            maxLength={20}
            hint="Shown to other players. 3–20 letters, numbers or underscores."
            error={fieldError('username')}
          />
        )}
        <Field
          id="password"
          label="Password"
          type="password"
          autoComplete={signup ? 'new-password' : 'current-password'}
          value={form.password}
          onChange={set('password')}
          maxLength={PASSWORD_MAX}
          hint={signup ? `At least ${PASSWORD_MIN} characters.` : undefined}
          error={fieldError('password')}
        />
        {!signup && (
          <button type="button" onClick={() => setMode('forgot')} className="-mt-2 text-xs text-muted underline hover:text-fg">
            Forgot password?
          </button>
        )}

        {error?.message && (
          <p role="alert" className="border-l-2 border-danger pl-2 text-sm text-danger">
            {error.message}
          </p>
        )}

        <button
          type="submit"
          disabled={!valid || busy}
          className="clip-corner-sm w-full bg-accent py-3 font-display text-lg font-bold uppercase tracking-wider text-ink disabled:opacity-40"
        >
          {busy ? 'Please wait…' : signup ? 'Create account' : 'Sign in'}
        </button>
        {signup && <p className="text-center text-xs text-muted">You'll get a permanent 9-digit gaming UID.</p>}
        {signup && (
          <p className="text-center text-[11px] text-muted">
            By creating an account you agree to the{' '}
            <a href="/terms" target="_blank" rel="noreferrer" className="underline hover:text-fg">
              Terms
            </a>{' '}
            and the{' '}
            <a href="/privacy" target="_blank" rel="noreferrer" className="underline hover:text-fg">
              Privacy policy
            </a>
            .
          </p>
        )}
      </form>

      <p className="mt-4 text-center text-[11px] text-muted">
        <a href="/privacy" className="underline hover:text-fg">
          Privacy
        </a>{' '}
        ·{' '}
        <a href="/terms" className="underline hover:text-fg">
          Terms
        </a>
      </p>

      {import.meta.env.DEV && (
        <button type="button" onClick={() => setMode('dev')} className="mt-4 text-xs text-muted underline hover:text-fg">
          Dev: quick player for this tab (server must run with --dev-auth)
        </button>
      )}
    </main>
  );
}
