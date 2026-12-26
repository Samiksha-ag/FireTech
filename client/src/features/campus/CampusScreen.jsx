import { useEffect, useId, useState } from 'react';
import { motion } from 'framer-motion';
import { CAMPUS, graduationYears } from '@firetech/shared/constants';
import { useNow } from '../../lib/useNow.js';
import { CAMPUS_BOARDS, seasonLabel, endsText, youText, scoreText } from './campusText.js';
import { warTime, warLine, warBlocker, recordText } from './warText.js';

export default function CampusScreen({ profile, campus, verify, war = null, warEntry = null, actions, onBack }) {
  const [board, setBoard] = useState('elite');
  const underline = useId();
  const verified = profile?.campus ?? null;

  useEffect(() => {
    actions.getCampus();
  }, [actions]);
  // Just verified: the boards (and where you stand) change.
  useEffect(() => {
    if (campus?.stale) actions.getCampus();
  }, [campus?.stale, actions]);

  const rows = campus?.[board] ?? [];
  const info = CAMPUS_BOARDS.find((b) => b.id === board);
  const mine = verified?.college ?? null;

  return (
    <main className="mx-auto max-w-xl px-4 lg:max-w-3xl pb-24 pt-5 xl:pb-10">
      <header className="flex items-center gap-3">
        <button type="button" onClick={onBack} className="clip-corner-sm border border-line px-3 py-1 text-sm font-bold uppercase" aria-label="Back to home">
          ← Back
        </button>
        <h1 className="font-display text-2xl font-bold uppercase tracking-wider">
          Campus <span className="text-accent">Wars</span>
        </h1>
      </header>
      {campus?.season && (
        <p className="mt-1 text-xs text-muted">
          Season {seasonLabel(campus.season)} · {endsText(campus.endsAt - Date.now())} · the boards start over each season
        </p>
      )}

      {verified ? (
        <section className="clip-corner-sm mt-4 border border-success/50 bg-success/5 px-3 py-2.5 text-sm">
          🎓 <b>{verified.college}</b> · class of {verified.graduationYear}
          <p className="mt-1 text-xs text-muted">{youText(campus?.you ?? { college: verified.college, rankedMatches: profile.rankedMatches ?? 0, needed: CAMPUS.COUNT_AFTER_RANKED, counted: (profile.rankedMatches ?? 0) >= CAMPUS.COUNT_AFTER_RANKED })}</p>
        </section>
      ) : (
        <VerifyForm verify={verify} actions={actions} />
      )}

      <WarCard status={war} entry={warEntry} profile={profile} mine={mine} onJoin={actions.joinWar} onLeave={actions.leaveWar} />

      <div className="mt-5 grid grid-cols-3 border-b border-line" role="tablist" aria-label="Campus boards">
        {CAMPUS_BOARDS.map((b) => (
          <button
            key={b.id}
            type="button"
            role="tab"
            aria-selected={board === b.id}
            onClick={() => setBoard(b.id)}
            className={`relative py-2.5 font-display text-xs font-bold uppercase tracking-widest sm:text-sm ${board === b.id ? 'text-accent' : 'text-muted hover:text-fg'}`}
          >
            {b.label}
            {board === b.id && <motion.span layoutId={underline} className="absolute inset-x-4 bottom-0 h-0.5 bg-accent" />}
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted">{info.hint}</p>

      {!campus || (campus.pending && !campus.season) ? (
        <p className="mt-6 text-sm text-muted">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="mt-6 text-sm text-muted">
          No college here yet. Students count once they verify and play {CAMPUS.COUNT_AFTER_RANKED} ranked matches. Bring your classmates!
        </p>
      ) : (
        <ol className="mt-3 space-y-1.5" role="tabpanel">
          {rows.map((r) => (
            <li
              key={r.college}
              className={`clip-corner-sm flex items-center gap-3 border px-3 py-2 text-sm ${r.college === mine ? 'border-accent bg-accent/10' : 'border-line bg-panel'}`}
            >
              <span className="w-7 font-mono font-bold text-muted">#{r.position}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold">{r.name}</span>
                <span className="text-[11px] text-muted">
                  {r.players} {r.players === 1 ? 'player' : 'players'}
                  {r.name !== r.college ? ` · ${r.college}` : ''}
                </span>
              </span>
              <span className="text-right font-mono font-bold">
                {scoreText(board, r.score)}
                <span className="block text-[10px] font-normal uppercase text-muted">{info.unit}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </main>
  );
}

/** The weekly College War: countdown, join, and the season's standings. */
function WarCard({ status, entry, profile, mine, onJoin, onLeave }) {
  const now = useNow(1000, Boolean(status));
  const [showStandings, setShowStandings] = useState(false);
  if (!status) return null;
  const blocker = warBlocker(profile);
  const canJoin = status.phase === 'open' && !entry?.joined && !blocker;
  const standings = status.standings ?? [];

  return (
    <section className="clip-corner-sm mt-4 border border-accent/60 bg-accent/5 px-3 py-2.5" aria-label="College War">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-sm font-bold uppercase tracking-wider">
            ⚔ College War <span className="text-muted">· every {warTime(status.startsAt)}</span>
          </h2>
          <p className="mt-0.5 text-xs text-muted" aria-live="polite">
            {warLine(status, entry, now)}
          </p>
        </div>
        {canJoin && (
          <button type="button" onClick={onJoin} className="clip-corner-sm shrink-0 bg-accent px-3 py-1.5 font-display text-xs font-bold uppercase tracking-wider text-ink">
            Join
          </button>
        )}
        {status.phase === 'open' && entry?.joined && (
          <button type="button" onClick={onLeave} className="shrink-0 text-xs text-muted underline hover:text-fg">
            Leave
          </button>
        )}
      </div>
      <p className="mt-1 text-[11px] leading-tight text-muted">
        Once a week, your college's students team up {status.teamSize} at a time against another college of similar strength. No bots, no rating change, 1.5× XP. Wins go on the
        season standings.
      </p>
      {blocker && status.phase !== 'live' && <p className="mt-1 text-xs font-bold text-warn">{blocker}</p>}

      <div className="mt-2">
        <button type="button" onClick={() => setShowStandings((v) => !v)} aria-expanded={showStandings} className="text-xs font-bold text-accent hover:underline">
          {showStandings ? '▾' : '▸'} War standings · {seasonLabel(status.season)}
        </button>
        {showStandings &&
          (standings.length === 0 ? (
            <p className="mt-1.5 text-xs text-muted">No wars fought this season yet.</p>
          ) : (
            <ol className="mt-1.5 space-y-0.5 text-xs">
              {standings.map((r) => (
                <li key={r.college} className={`flex justify-between gap-2 ${r.college === mine ? 'font-bold text-accent' : ''}`}>
                  <span className="min-w-0 truncate">
                    <span className="inline-block w-7 text-muted">#{r.position}</span>
                    {r.name ?? r.college}
                  </span>
                  <span className="shrink-0 font-mono">
                    {recordText(r)} <span className="text-muted">W–L</span>
                  </span>
                </li>
              ))}
            </ol>
          ))}
      </div>
    </section>
  );
}

function VerifyForm({ verify, actions }) {
  const now = useNow(1000, Boolean(verify?.email));
  const years = graduationYears(Date.now());
  const [email, setEmail] = useState('');
  const [year, setYear] = useState(years[CAMPUS.GRAD_YEARS_BACK + 2]);
  const [code, setCode] = useState('');
  const sent = Boolean(verify?.email);
  const waitS = sent ? Math.max(0, Math.ceil((verify.resendAt - now) / 1000)) : 0;

  return (
    <section className="clip-corner-sm mt-4 border border-line bg-panel px-3 py-3" aria-label="Verify your college">
      <h2 className="font-display text-sm font-bold uppercase tracking-wider">🎓 Play for your college</h2>
      <p className="mt-1 text-xs text-muted">
        Enter your college email (ending in {CAMPUS.DOMAIN_SUFFIXES.join(' or ')}). We send it a {CAMPUS.CODE_DIGITS}-digit code. We never store the email: only a
        fingerprint of it, so it can't verify a second account.
      </p>
      {!sent ? (
        <form
          className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto_auto]"
          onSubmit={(e) => {
            e.preventDefault();
            if (email.trim()) actions.startCampusVerify({ email: email.trim(), graduationYear: Number(year) });
          }}
        >
          <label className="sr-only" htmlFor="campus-email">College email</label>
          <input
            id="campus-email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@college.ac.in"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="clip-corner-sm border border-line bg-ink px-3 py-2 text-sm"
            required
          />
          <label className="sr-only" htmlFor="campus-year">Graduation year</label>
          <select id="campus-year" value={year} onChange={(e) => setYear(e.target.value)} className="clip-corner-sm border border-line bg-ink px-2 py-2 text-sm">
            {years.map((y) => (
              <option key={y} value={y}>
                Class of {y}
              </option>
            ))}
          </select>
          <button type="submit" disabled={verify?.pending} className="clip-corner-sm bg-accent px-4 py-2 font-display text-sm font-bold uppercase text-ink disabled:opacity-40">
            {verify?.pending ? 'Sending…' : 'Send code'}
          </button>
        </form>
      ) : (
        <form
          className="mt-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (/^\d{6}$/.test(code)) actions.confirmCampusCode(code);
          }}
        >
          <p className="text-sm">
            Code sent to <b>{verify.email}</b> for <b>{verify.college}</b>. It works for {CAMPUS.CODE_TTL_MS / 60_000} minutes.
          </p>
          <div className="mt-2 flex gap-2">
            <label className="sr-only" htmlFor="campus-code">Code</label>
            <input
              id="campus-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="123456"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="clip-corner-sm w-32 border border-line bg-ink px-3 py-2 text-center font-mono text-lg tracking-[0.3em]"
            />
            <button type="submit" disabled={code.length !== 6 || verify.confirming} className="clip-corner-sm bg-accent px-4 py-2 font-display text-sm font-bold uppercase text-ink disabled:opacity-40">
              Verify
            </button>
          </div>
          <div className="mt-2 flex gap-4 text-xs">
            <button type="button" onClick={actions.cancelCampusVerify} className="text-muted underline hover:text-fg">
              Use another email
            </button>
            <span className="text-muted">{waitS > 0 ? `No email? You can ask again in ${waitS}s (check spam too).` : 'No email? Check spam, or use another email to ask again.'}</span>
          </div>
        </form>
      )}
    </section>
  );
}
