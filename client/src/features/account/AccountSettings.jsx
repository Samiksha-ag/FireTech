// Account settings: change your password, or delete your account. Opened from
// the home screen; only for real accounts (dev identities have no password).
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { PASSWORD_MAX, PASSWORD_MIN } from '@firetech/shared/constants';
import { changePassword, deleteAccount } from '../../lib/session.js';
import Field from '../auth/Field.jsx';

const CONFIRM_WORD = 'DELETE';

/** The server's message when it names this field. */
const fieldError = (err, field) => (err?.fields?.includes(field) ? err.message : null);

const Alert = ({ children }) => (
  <p role="alert" className="border-l-2 border-danger pl-2 text-sm text-danger">
    {children}
  </p>
);

export default function AccountSettings({ open, me, onClose, onDeleted }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <button type="button" aria-label="Close account settings" className="absolute inset-0 bg-ink/75" onClick={onClose} />
          <motion.section
            role="dialog"
            aria-modal="true"
            aria-label="Account settings"
            initial={{ scale: 0.95, y: 10 }}
            animate={{ scale: 1, y: 0 }}
            className="clip-corner relative w-full max-w-sm border border-line bg-panel p-5"
          >
            <button type="button" onClick={onClose} className="absolute right-2 top-1 px-2 text-xl text-muted hover:text-fg" aria-label="Close account settings">
              ×
            </button>
            <h2 className="font-display text-xl font-bold uppercase tracking-wider">Account</h2>
            <p className="mt-1 text-xs text-muted">
              {me.username} · <span className="font-mono">UID {me.uid}</span>
            </p>
            <ChangePassword />
            <DeleteAccount onDeleted={onDeleted} />
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function ChangePassword() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(false);
  const tooShort = next.length > 0 && next.length < PASSWORD_MIN;
  const valid = current.length > 0 && next.length >= PASSWORD_MIN && next.length <= PASSWORD_MAX;

  async function submit(e) {
    e.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    setError(null);
    try {
      await changePassword(current, next);
      setDone(true);
      setCurrent('');
      setNext('');
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  const edit = (set) => (e) => {
    set(e.target.value);
    setDone(false);
  };
  const general = error && !error.fields?.length ? error.message : null;
  return (
    <form className="mt-5 space-y-3 border-t border-line pt-4" onSubmit={submit} noValidate>
      <h3 className="text-[11px] font-bold uppercase tracking-widest text-muted">Change password</h3>
      <Field
        id="settings-current"
        label="Current password"
        type="password"
        autoComplete="current-password"
        value={current}
        onChange={edit(setCurrent)}
        error={fieldError(error, 'currentPassword')}
      />
      <Field
        id="settings-new"
        label="New password"
        type="password"
        autoComplete="new-password"
        maxLength={PASSWORD_MAX}
        value={next}
        onChange={edit(setNext)}
        error={tooShort ? `At least ${PASSWORD_MIN} characters.` : fieldError(error, 'password')}
        hint="Your other devices will be signed out."
      />
      {general && <Alert>{general}</Alert>}
      {done && (
        <p role="status" className="border-l-2 border-success pl-2 text-sm text-success">
          Password changed. Other devices are signed out.
        </p>
      )}
      <button
        type="submit"
        disabled={!valid || busy}
        className="clip-corner-sm w-full bg-accent py-2.5 font-display font-bold uppercase tracking-wider text-ink disabled:opacity-40"
      >
        {busy ? 'Please wait…' : 'Change password'}
      </button>
    </form>
  );
}

function DeleteAccount({ onDeleted }) {
  const [opened, setOpened] = useState(false);
  const [password, setPassword] = useState('');
  const [word, setWord] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const valid = password.length > 0 && word.trim().toUpperCase() === CONFIRM_WORD;

  async function submit(e) {
    e.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    setError(null);
    try {
      await deleteAccount(password);
      onDeleted();
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  }

  if (!opened) {
    return (
      <div className="mt-5 border-t border-line pt-4">
        <button type="button" onClick={() => setOpened(true)} className="text-sm text-danger underline hover:opacity-80">
          Delete my account…
        </button>
      </div>
    );
  }
  const general = error && !error.fields?.length ? error.message : null;
  return (
    <form className="mt-5 space-y-3 border-t border-danger/50 pt-4" onSubmit={submit} noValidate>
      <h3 className="text-[11px] font-bold uppercase tracking-widest text-danger">Delete account</h3>
      <p className="text-sm text-muted">
        This removes your email, password, profile, level, rank, friends and blocks for good. Results of matches you played stay in other
        players&apos; history. It can&apos;t be undone.
      </p>
      <Field
        id="delete-password"
        label="Your password"
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        error={fieldError(error, 'currentPassword') ?? fieldError(error, 'password')}
      />
      <Field id="delete-word" label={`Type ${CONFIRM_WORD} to confirm`} autoComplete="off" value={word} onChange={(e) => setWord(e.target.value)} />
      {general && <Alert>{general}</Alert>}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setOpened(false)}
          className="clip-corner-sm flex-1 border border-line py-2.5 font-display font-bold uppercase tracking-wider text-muted hover:text-fg"
        >
          Keep it
        </button>
        <button
          type="submit"
          disabled={!valid || busy}
          className="clip-corner-sm flex-1 bg-danger py-2.5 font-display font-bold uppercase tracking-wider text-white disabled:opacity-40"
        >
          {busy ? 'Deleting…' : 'Delete forever'}
        </button>
      </div>
    </form>
  );
}
