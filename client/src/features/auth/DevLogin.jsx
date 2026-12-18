import { useState } from 'react';
import { USERNAME_RULE } from '@firetech/shared/constants';
import { createIdentity } from '../../lib/identity.js';

/** Development sign-in: pick a name, get a random 9-digit UID for this tab. */
export default function DevLogin({ onSignIn, onBack }) {
  const [name, setName] = useState('');
  const valid = USERNAME_RULE.test(name);

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-5">
      <h1 className="font-display text-5xl font-bold uppercase tracking-wider">
        Fire<span className="text-accent">Tech</span>
      </h1>
      <p className="mt-1 text-sm text-muted">Play. Compete. Learn. Dominate.</p>

      <form
        className="clip-corner mt-8 border border-line bg-panel p-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) onSignIn(createIdentity(name));
        }}
      >
        <label htmlFor="username" className="text-xs font-bold uppercase tracking-widest text-muted">
          Player name
        </label>
        <input
          id="username"
          autoFocus
          autoComplete="off"
          value={name}
          onChange={(e) => setName(e.target.value.trim())}
          maxLength={20}
          className="mt-2 w-full border border-line bg-ink px-3 py-2.5 text-[15px] outline-none focus:border-accent"
          placeholder="e.g. code_ninja"
        />
        <p className={`mt-2 text-xs ${name && !valid ? 'text-danger' : 'text-muted'}`}>
          3–20 letters, numbers or underscores.
        </p>
        <button
          type="submit"
          disabled={!valid}
          className="clip-corner-sm mt-4 w-full bg-accent py-3 font-display font-bold uppercase tracking-wider text-ink disabled:opacity-40"
        >
          Enter
        </button>
      </form>
      <p className="mt-4 text-xs text-muted">
        Dev quick player: each browser tab is its own player, nothing is saved, and it only works when the server runs
        with --dev-auth.
      </p>
      {onBack && (
        <button type="button" onClick={onBack} className="mt-3 self-start text-xs text-muted underline hover:text-fg">
          ← Back to sign in
        </button>
      )}
    </main>
  );
}
