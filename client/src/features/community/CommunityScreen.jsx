import { useEffect, useState } from 'react';
import { COMMUNITY, DIFFICULTIES, REJECT_REASONS, communityTopics } from '@firetech/shared/constants';
import GameScreen from '../../components/GameScreen.jsx';
import { arenaLook } from '../modes/arenaLook.js';
import { topicName } from '../../lib/topicName.js';
import { STATUS_TEXT, gateText, todayText, left } from './communityText.js';

const ARENA_NAMES = { 'system-design': 'System Design', cybersecurity: 'Cybersecurity' };
const FIRE = { background: 'linear-gradient(100deg, #ff5a1f, #ffb400)' };
const DIFF_HUE = { easy: '#4ade80', medium: '#ffb400', hard: '#f87171' };

/** Community Questions: write for System Design and Cybersecurity, vote on others', and see how yours are doing. */
export default function CommunityScreen({ me, profile, community, review, sending, sentAt, actions, onBack }) {
  const [tab, setTab] = useState('write');
  const level = profile?.level?.level ?? 0;

  useEffect(() => {
    actions.getCommunityMine();
  }, [actions]);

  const pending = community?.items?.filter((q) => q.status === 'pending' || q.status === 'ready').length ?? 0;

  return (
    <GameScreen
      title="Community"
      icon="✍"
      me={me}
      profile={profile}
      onClose={onBack}
      tabs={[
        { id: 'write', icon: '✍', label: 'Write' },
        { id: 'vote', icon: '🗳', label: 'Vote' },
        { id: 'mine', icon: '📜', label: 'Mine', badge: pending || null },
      ]}
      tab={tab}
      onTab={setTab}
    >
      <div className="mx-auto max-w-3xl">
        <Banner accepted={community?.accepted ?? 0} />
        {tab === 'write' && <WriteForm level={level} list={community} sending={sending} sentAt={sentAt} onSend={actions.submitCommunityQuestion} />}
        {tab === 'vote' && <Vote level={level} review={review} actions={actions} />}
        {tab === 'mine' && <Mine list={community} />}
      </div>
    </GameScreen>
  );
}

function Banner({ accepted }) {
  return (
    <div
      className="clip-corner relative overflow-hidden border border-accent/45 px-4 py-3 lg:px-5 lg:py-4"
      style={{ background: 'radial-gradient(ellipse 70% 90% at 90% 120%, #ff5a1f55, transparent 70%), linear-gradient(120deg, #ffb40022, #121216 65%)' }}
    >
      <span aria-hidden className="pointer-events-none absolute -right-2 -top-5 text-[90px] leading-none opacity-15">
        ✍
      </span>
      <p className="relative font-display text-xs font-bold uppercase tracking-[0.3em] text-accent">Community questions</p>
      <p className="relative mt-1 max-w-xl text-sm text-fg/85">
        Write questions for <b className="text-white">System Design</b> and <b className="text-white">Cybersecurity</b>. Players vote, a moderator gives the final yes, and
        accepted ones show your name in everyone&apos;s Review.
      </p>
      {accepted > 0 && (
        <p className="relative mt-2 inline-block bg-success/15 px-2 py-0.5 font-display text-xs font-bold uppercase tracking-wider text-success">
          ✍ Author · {accepted} in the game
        </p>
      )}
    </div>
  );
}

function Gate({ text, icon }) {
  return (
    <div className="clip-corner mt-4 border border-line bg-[#121216e6] p-6 text-center">
      <div aria-hidden className="text-4xl">
        {icon}
      </div>
      <p className="mx-auto mt-2 max-w-md text-sm text-fg/85">{text}</p>
    </div>
  );
}

function ArenaPick({ value, onPick, withBoth = false }) {
  const ids = [...(withBoth ? [null] : []), ...Object.keys(ARENA_NAMES)];
  return (
    <div className={`grid gap-2 ${withBoth ? 'grid-cols-3' : 'grid-cols-2'}`}>
      {ids.map((id) => {
        const look = id ? arenaLook(id) : { icon: '✦', hue: '#ffb400' };
        const on = value === id;
        return (
          <button
            key={id ?? 'all'}
            type="button"
            aria-pressed={on}
            onClick={() => onPick(id)}
            className="clip-corner-sm flex items-center justify-center gap-2 border-2 px-2 py-2 font-display text-sm font-bold uppercase tracking-wide transition-[filter] hover:brightness-125"
            style={on ? { borderColor: look.hue, background: `linear-gradient(135deg, ${look.hue}44, #121216 80%)`, boxShadow: `0 0 16px -6px ${look.hue}` } : { borderColor: `${look.hue}33`, background: '#121216e6' }}
          >
            <span aria-hidden style={{ color: look.hue }}>
              {look.icon}
            </span>
            <span className="truncate text-white">{id ? ARENA_NAMES[id] : 'Both'}</span>
          </button>
        );
      })}
    </div>
  );
}

const EMPTY = { arena: 'system-design', topic: '', difficulty: 'easy', prompt: '', options: ['', '', '', ''], correct: null, explanation: '' };
const LETTERS = ['A', 'B', 'C', 'D'];

function WriteForm({ level, list, sending, sentAt, onSend }) {
  const [q, setQ] = useState(EMPTY);
  // Sent: a fresh form (kept as it was when the server refused it).
  useEffect(() => {
    if (sentAt) setQ((cur) => ({ ...EMPTY, arena: cur.arena }));
  }, [sentAt]);
  const gate = gateText(level, 'write');
  if (gate) return <Gate icon="🔒" text={`${gate} Until then, practise the arenas: they are what you'll write about.`} />;
  const topics = communityTopics(q.arena);
  const full = list && list.today >= list.perDay;
  const set = (patch) => setQ((cur) => ({ ...cur, ...patch }));
  const input = 'clip-corner-sm w-full border border-line bg-ink/80 px-3 py-2 text-sm text-fg focus:border-accent focus:outline-none';
  const label = 'block font-display text-xs font-bold uppercase tracking-widest text-fg/75';

  return (
    <form
      className="clip-corner mt-4 space-y-4 border border-line bg-[#121216e6] p-4 lg:p-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (q.correct == null || !q.topic) return;
        onSend({ ...q });
      }}
    >
      <ArenaPick value={q.arena} onPick={(id) => set({ arena: id, topic: '' })} />
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <label className={label}>
          Topic
          <select value={q.topic} onChange={(e) => set({ topic: e.target.value })} className={`${input} mt-1 font-sans normal-case tracking-normal`} required>
            <option value="">Pick a topic…</option>
            {topics.map((t) => (
              <option key={t.topic} value={t.topic}>
                {t.chapter} · {topicName(t.topic)}
              </option>
            ))}
          </select>
        </label>
        <div className={label}>
          How hard
          <div className="mt-1 flex gap-1" role="radiogroup" aria-label="How hard">
            {DIFFICULTIES.map((d) => {
              const on = q.difficulty === d;
              return (
                <button
                  key={d}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => set({ difficulty: d })}
                  className="clip-corner-sm border px-2.5 py-2 font-display text-xs font-bold uppercase"
                  style={on ? { borderColor: DIFF_HUE[d], color: DIFF_HUE[d], background: `${DIFF_HUE[d]}22` } : { borderColor: '#ffffff1f', color: '#ffffff99' }}
                >
                  {d}
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <label className={label}>
        Question <span className="float-right font-mono text-[11px] text-muted">{left(q.prompt, COMMUNITY.PROMPT.max)}</span>
        <textarea value={q.prompt} maxLength={COMMUNITY.PROMPT.max} onChange={(e) => set({ prompt: e.target.value })} rows={3} className={`${input} mt-1 font-sans normal-case tracking-normal`} required />
      </label>
      <fieldset>
        <legend className={label}>Options · tap the letter of the right one</legend>
        <div className="mt-1 grid gap-1.5 sm:grid-cols-2">
          {q.options.map((o, i) => {
            const right = q.correct === i;
            return (
              <div key={i} className={`clip-corner-sm flex items-center gap-2 border p-1 ${right ? 'border-success bg-success/10' : 'border-line bg-ink/60'}`}>
                <label className={`grid h-8 w-8 shrink-0 cursor-pointer place-items-center font-display text-sm font-bold ${right ? 'bg-success text-ink' : 'bg-panel text-fg/80 hover:bg-accent/20'}`}>
                  <input type="radio" name="correct" checked={right} onChange={() => set({ correct: i })} aria-label={`Option ${i + 1} is right`} className="sr-only" />
                  {right ? '✓' : LETTERS[i]}
                </label>
                <input
                  value={o}
                  maxLength={COMMUNITY.OPTION.max}
                  onChange={(e) => set({ options: q.options.map((x, j) => (j === i ? e.target.value : x)) })}
                  placeholder={`Option ${i + 1}`}
                  className="min-w-0 flex-1 bg-transparent px-1 py-1.5 text-sm focus:outline-none"
                  required
                />
              </div>
            );
          })}
        </div>
      </fieldset>
      <label className={label}>
        💡 Why is it right? <span className="normal-case tracking-normal text-muted">Players read this after the round.</span>
        <span className="float-right font-mono text-[11px] text-muted">{left(q.explanation, COMMUNITY.EXPLANATION.max)}</span>
        <textarea value={q.explanation} maxLength={COMMUNITY.EXPLANATION.max} onChange={(e) => set({ explanation: e.target.value })} rows={3} className={`${input} mt-1 font-sans normal-case tracking-normal`} required />
      </label>
      <p className="text-[11px] text-muted">Write it yourself: no copied questions. Keep it about the idea, not a trick. {todayText(list)}.</p>
      <button type="submit" disabled={sending || full || q.correct == null} className="clip-corner w-full py-3.5 font-display text-lg font-bold uppercase tracking-widest text-ink hover:brightness-110 disabled:opacity-40" style={FIRE}>
        {full ? 'Come back tomorrow' : sending ? 'Sending…' : '🚀 Send for votes'}
      </button>
    </form>
  );
}

function Vote({ level, review, actions }) {
  const [arena, setArena] = useState(null);
  const [rejecting, setRejecting] = useState(false);
  const gate = gateText(level, 'review');
  const q = review?.question ?? null;
  useEffect(() => setRejecting(false), [q?.id]);
  if (gate) return <Gate icon="🔒" text={gate} />;

  const next = () => actions.nextCommunityReview(arena);
  const look = q ? arenaLook(q.arena) : null;
  return (
    <div className="mt-4 space-y-4">
      <ArenaPick value={arena} onPick={setArena} withBoth />
      {!review || review.voted ? (
        <div className="clip-corner border border-line bg-[#121216e6] p-6 text-center">
          <div aria-hidden className="text-4xl">
            {review?.voted ? '🙌' : '🗳'}
          </div>
          <p className="mt-2 text-sm text-fg/85">{review?.voted ? 'Thanks! Your vote counts.' : 'Check questions other players wrote: is the answer right and the question clear?'}</p>
          <button type="button" onClick={next} className="clip-corner-sm mt-4 px-6 py-2.5 font-display text-sm font-bold uppercase tracking-widest text-ink hover:brightness-110" style={FIRE}>
            {review?.voted ? 'Next question ▸' : '🗳 Start voting'}
          </button>
        </div>
      ) : review.pending ? (
        <p className="py-6 text-center text-sm text-muted">🔥 Finding a question…</p>
      ) : !q ? (
        <Gate icon="🎉" text="Nothing left to vote on right now. Come back later, or write one yourself!" />
      ) : (
        <article
          className="clip-corner border p-4 lg:p-5"
          style={{ borderColor: `${look.hue}66`, background: `linear-gradient(150deg, ${look.hue}26, #121216 55%)` }}
        >
          <div className="flex flex-wrap items-center gap-1.5 font-display text-[11px] font-bold uppercase tracking-wider">
            <span className="px-1.5 py-0.5" style={{ background: `${look.hue}33`, color: look.hue }}>
              {look.icon} {ARENA_NAMES[q.arena]}
            </span>
            <span className="bg-white/10 px-1.5 py-0.5 text-fg/85">{topicName(q.topic)}</span>
            <span className="px-1.5 py-0.5" style={{ background: `${DIFF_HUE[q.difficulty]}22`, color: DIFF_HUE[q.difficulty] }}>
              {q.difficulty}
            </span>
          </div>
          <p className="mt-3 text-[15px] font-semibold text-white lg:text-lg">{q.prompt}</p>
          <ul className="mt-3 grid gap-1.5 text-sm sm:grid-cols-2">
            {q.options.map((o, i) => {
              const right = o.id === q.correctOptionId;
              return (
                <li key={o.id} className={`clip-corner-sm flex items-center gap-2 border p-1 ${right ? 'border-success bg-success/10' : 'border-line bg-ink/60'}`}>
                  <span className={`grid h-7 w-7 shrink-0 place-items-center font-display text-xs font-bold ${right ? 'bg-success text-ink' : 'bg-panel text-fg/80'}`}>{right ? '✓' : LETTERS[i]}</span>
                  {o.text}
                </li>
              );
            })}
          </ul>
          <div className="mt-3 border-l-2 border-accent bg-accent/5 px-3 py-2 text-sm text-fg/85">
            <b className="font-display text-xs uppercase tracking-wider text-accent">💡 Why </b>
            {q.explanation}
          </div>
          <p className="mt-3 text-xs text-muted">Is the marked answer right, the question clear, and is it worth a round?</p>
          {!rejecting ? (
            <div className="mt-2 flex gap-2">
              <button type="button" onClick={() => actions.voteCommunityQuestion(q.id, 'approve')} className="clip-corner-sm flex-1 bg-success px-3 py-2.5 font-display text-sm font-bold uppercase tracking-wider text-ink hover:brightness-110">
                ✓ Approve
              </button>
              <button type="button" onClick={() => setRejecting(true)} className="clip-corner-sm flex-1 border-2 border-danger px-3 py-2.5 font-display text-sm font-bold uppercase tracking-wider text-danger hover:bg-danger/10">
                ✗ Reject
              </button>
            </div>
          ) : (
            <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
              {REJECT_REASONS.map((r) => (
                <button key={r.id} type="button" onClick={() => actions.voteCommunityQuestion(q.id, 'reject', r.id)} className="clip-corner-sm border border-danger/60 bg-ink/60 px-3 py-2 text-left text-sm hover:bg-danger/10">
                  {r.label}
                </button>
              ))}
              <button type="button" onClick={() => setRejecting(false)} className="text-xs text-muted underline sm:col-span-2">
                Back
              </button>
            </div>
          )}
        </article>
      )}
    </div>
  );
}

const STATUS_HUE = { pending: '#ffb400', ready: '#22d3ee', accepted: '#4ade80', rejected: '#f87171' };

function Mine({ list }) {
  if (!list) return <p className="py-6 text-center text-sm text-muted">Loading…</p>;
  if (!list.items.length) return <Gate icon="✍" text="You haven't written any yet. Your first one is a tap away in Write." />;
  return (
    <ol className="mt-4 space-y-2">
      {list.items.map((q) => {
        const look = arenaLook(q.arena);
        const hue = STATUS_HUE[q.status] ?? '#ffffff55';
        return (
          <li key={q.id} className="clip-corner-sm relative overflow-hidden border border-line bg-[#121216e6] py-2.5 pl-4 pr-3 text-sm">
            <span aria-hidden className="absolute inset-y-0 left-0 w-1" style={{ background: hue }} />
            <p className="truncate font-semibold text-white">{q.prompt}</p>
            <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
              <span style={{ color: look.hue }}>
                {look.icon} {ARENA_NAMES[q.arena]}
              </span>
              <span className="text-muted">· {topicName(q.topic)} ·</span>
              <span className="font-bold" style={{ color: hue }}>
                {STATUS_TEXT[q.status] ?? q.status}
              </span>
              {q.status === 'pending' && (
                <span className="font-mono text-muted">
                  · <span className="text-success">✓{q.approvals}</span> <span className="text-danger">✗{q.rejections}</span>
                </span>
              )}
            </p>
          </li>
        );
      })}
    </ol>
  );
}
