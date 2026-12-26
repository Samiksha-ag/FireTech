import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { PASSWORD_MAX, PASSWORD_MIN, USERNAME_PROBLEM_MESSAGES, USERNAME_RULE, usernameProblem } from '@firetech/shared/constants';
import { signIn, signUp } from '../../lib/session.js';
import DevLogin from './DevLogin.jsx';
import { ForgotPassword } from './PasswordReset.jsx';
import Field from './Field.jsx';
import CharacterFigure from '../../components/CharacterFigure.jsx';
import { StageBackdrop, Platform } from '../home/LobbyStage.jsx';
import { characterById } from '@firetech/shared/constants';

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
    <main className="relative min-h-screen overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(ellipse 60% 50% at 25% 40%, #22d3ee22, transparent 70%), radial-gradient(ellipse 50% 40% at 85% 80%, #f472b61c, transparent 70%)' }} />
      <div className="relative mx-auto grid min-h-screen max-w-6xl items-center gap-6 px-4 py-6 lg:grid-cols-[1.15fr_1fr] lg:gap-10 lg:px-8">
        <Hero />
        <div className="mx-auto w-full max-w-sm">
      <div className="relative grid grid-cols-2 border border-line bg-panel p-1" role="tablist">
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
            className={`relative py-2 font-display text-base font-bold uppercase tracking-wider ${mode === id ? 'text-ink' : 'text-muted hover:text-fg'}`}
          >
            {mode === id && <motion.span layoutId="auth-tab" className="absolute inset-0 bg-accent" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
            <span className="relative">{label}</span>
          </button>
        ))}
      </div>

      <form className="clip-corner mt-2 space-y-4 border border-accent/40 bg-panel/90 p-5 shadow-[0_0_40px_-12px] shadow-accent backdrop-blur" onSubmit={submit} noValidate>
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
          className="clip-corner-sm relative w-full overflow-hidden bg-accent py-3 font-display text-lg font-bold uppercase tracking-wider text-ink disabled:opacity-40"
        >
          <span className="relative">{busy ? 'Please wait…' : signup ? '▶ Create account' : '▶ Sign in'}</span>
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
        </div>
      </div>
    </main>
  );
}

// The lineup on the sign-in page: one hero at four levels, so new players see how a look grows.
const LINEUP = [
  { id: 'kernel', level: 5, x: 14, scale: 0.78 },
  { id: 'pixel', level: 25, x: 37, scale: 0.9 },
  { id: 'cipher', level: 45, x: 63, scale: 1 },
  { id: 'glitch', level: 85, x: 86, scale: 0.84 },
];

const FEATURES = [
  ['⚔', '8-player battle royale', 'Wrong answers cost HP. The zone shrinks. Last one standing wins.'],
  ['🧠', '8 tech arenas', 'DSA, Core CS, Dev, AI, Debugging, System Design, Cyber and more.'],
  ['📘', 'Learn as you fight', 'Battle Notes explain every question after the match.'],
  ['🎙', 'Squad up', 'Duo and Squad with friends, team chat and voice.'],
];

function Hero() {
  const calm = useReducedMotion();
  return (
    <section className="min-w-0">
      <motion.h1
        initial={calm ? false : { opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="font-display text-5xl font-bold uppercase tracking-wider sm:text-6xl"
      >
        Fire<span className="text-accent drop-shadow-[0_0_18px_rgba(34,211,238,0.6)]">Tech</span>
      </motion.h1>
      <p className="mt-1 font-display text-lg font-semibold uppercase tracking-widest text-fg/90 sm:text-xl">The tech-quiz battle royale</p>
      <p className="mt-1 text-sm text-muted">Answer fast. Outlast the zone. Level up your skills.</p>

      <div className="clip-corner relative mt-4 h-[230px] overflow-hidden border border-line sm:h-[300px]" style={{ background: 'linear-gradient(180deg, #0b1220 0%, #07090d 100%)' }}>
        <StageBackdrop hue="#22d3ee" calm={calm} />
        {LINEUP.map((h, i) => {
          const c = characterById(h.id);
          return (
            <motion.div
              key={h.id}
              className="absolute flex -translate-x-1/2 flex-col items-center justify-end"
              style={{ left: `${h.x}%`, bottom: '13%', height: `${74 * h.scale}%`, zIndex: h.scale === 1 ? 3 : 2 }}
              initial={calm ? false : { opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 + i * 0.12, type: 'spring', stiffness: 200, damping: 18 }}
            >
              <CharacterFigure characterId={h.id} level={h.level} className="h-full w-auto" />
              <Platform hue={c.primary} calm={calm} />
            </motion.div>
          );
        })}
        <div className="absolute inset-x-0 bottom-1.5 flex justify-around px-2 font-mono text-[10px] text-muted sm:text-[11px]">
          {LINEUP.map((h) => (
            <span key={h.id} style={{ color: characterById(h.id).primary }}>
              LV {h.level}
            </span>
          ))}
        </div>
      </div>
      <p className="mt-2 text-center text-xs text-muted">Level up and your hero evolves: stripes, aura, wings, orbit ring, fire.</p>

      <ul className="mt-4 hidden gap-2 sm:grid sm:grid-cols-2">
        {FEATURES.map(([icon, title, text]) => (
          <li key={title} className="clip-corner-sm border border-line bg-panel/80 px-3 py-2">
            <div className="font-display text-sm font-bold uppercase tracking-wider">
              <span aria-hidden>{icon}</span> {title}
            </div>
            <div className="mt-0.5 text-[11px] leading-snug text-muted">{text}</div>
          </li>
        ))}
      </ul>
    </section>
  );
}
