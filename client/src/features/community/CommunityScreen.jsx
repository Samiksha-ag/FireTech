import { useEffect, useId, useState } from 'react';
import { motion } from 'framer-motion';
import { COMMUNITY, DIFFICULTIES, REJECT_REASONS, communityTopics } from '@firetech/shared/constants';
import { STATUS_TEXT, gateText, todayText, left } from './communityText.js';

const ARENA_NAMES = { 'system-design': 'System Design', cybersecurity: 'Cybersecurity' };
const TABS = [
  { id: 'write', label: 'Write' },
  { id: 'review', label: 'Review' },
  { id: 'mine', label: 'Mine' },
];

/** Community Questions: write for System Design and Cybersecurity, review others', and see how yours are doing. */
export default function CommunityScreen({ profile, community, review, sending, sentAt, actions, onBack }) {
  const [tab, setTab] = useState('write');
  const underline = useId();
  const level = profile?.level?.level ?? 0;

  useEffect(() => {
    actions.getCommunityMine();
  }, [actions]);

  return (
    <main className="mx-auto max-w-xl px-4 lg:max-w-3xl pb-24 pt-5 xl:pb-10">
      <header className="flex items-center gap-3">
        <button type="button" onClick={onBack} className="clip-corner-sm border border-line px-3 py-1 text-sm font-bold uppercase" aria-label="Back to home">
          ← Back
        </button>
        <h1 className="font-display text-2xl font-bold uppercase tracking-wider">
          Community <span className="text-accent">Questions</span>
        </h1>
      </header>
      <p className="mt-1 text-xs text-muted">
        Write questions for System Design and Cybersecurity. Reviewers check them, a moderator gives the final yes, and accepted ones show your name in everyone's Battle Notes.
        {community?.accepted > 0 && ` You have ${community.accepted} in the game: ✍ Author.`}
      </p>

      <div className="mt-4 grid grid-cols-3 border-b border-line" role="tablist" aria-label="Community">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`relative py-2.5 font-display text-xs font-bold uppercase tracking-widest sm:text-sm ${tab === t.id ? 'text-accent' : 'text-muted hover:text-fg'}`}
          >
            {t.label}
            {tab === t.id && <motion.span layoutId={underline} className="absolute inset-x-4 bottom-0 h-0.5 bg-accent" />}
          </button>
        ))}
      </div>

      {tab === 'write' && <WriteForm level={level} list={community} sending={sending} sentAt={sentAt} onSend={actions.submitCommunityQuestion} />}
      {tab === 'review' && <Review level={level} review={review} actions={actions} />}
      {tab === 'mine' && <Mine list={community} />}
    </main>
  );
}

const EMPTY = { arena: 'system-design', topic: '', difficulty: 'easy', prompt: '', options: ['', '', '', ''], correct: null, explanation: '' };

function WriteForm({ level, list, sending, sentAt, onSend }) {
  const [q, setQ] = useState(EMPTY);
  // Sent: a fresh form (kept as it was when the server refused it).
  useEffect(() => {
    if (sentAt) setQ((cur) => ({ ...EMPTY, arena: cur.arena }));
  }, [sentAt]);
  const gate = gateText(level, 'write');
  if (gate) return <p className="mt-6 text-sm text-muted">{gate} Until then, review the arenas in practice: they are what you'll write about.</p>;
  const topics = communityTopics(q.arena);
  const full = list && list.today >= list.perDay;
  const set = (patch) => setQ((cur) => ({ ...cur, ...patch }));
  const input = 'clip-corner-sm w-full border border-line bg-ink px-3 py-2 text-sm';

  return (
    <form
      className="mt-4 space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (q.correct == null || !q.topic) return;
        onSend({ ...q });
      }}
    >
      <div className="grid grid-cols-2 gap-2">
        {Object.entries(ARENA_NAMES).map(([id, name]) => (
          <button key={id} type="button" aria-pressed={q.arena === id} onClick={() => set({ arena: id, topic: '' })} className={`clip-corner-sm border-2 py-2 text-sm font-bold ${q.arena === id ? 'border-accent bg-accent/10' : 'border-line bg-panel'}`}>
            {name}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <label className="text-xs text-muted">
          Topic
          <select value={q.topic} onChange={(e) => set({ topic: e.target.value })} className={`${input} mt-1`} required>
            <option value="">Pick a topic…</option>
            {topics.map((t) => (
              <option key={t.topic} value={t.topic}>
                {t.chapter} · {t.topic}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs text-muted">
          How hard
          <select value={q.difficulty} onChange={(e) => set({ difficulty: e.target.value })} className={`${input} mt-1 capitalize`}>
            {DIFFICULTIES.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="block text-xs text-muted">
        Question <span className="float-right">{left(q.prompt, COMMUNITY.PROMPT.max)}</span>
        <textarea value={q.prompt} maxLength={COMMUNITY.PROMPT.max} onChange={(e) => set({ prompt: e.target.value })} rows={3} className={`${input} mt-1`} required />
      </label>
      <fieldset>
        <legend className="text-xs text-muted">Options · tap the circle of the right one</legend>
        {q.options.map((o, i) => (
          <div key={i} className="mt-1.5 flex items-center gap-2">
            <input type="radio" name="correct" checked={q.correct === i} onChange={() => set({ correct: i })} aria-label={`Option ${i + 1} is right`} className="h-4 w-4 accent-[var(--color-accent)]" />
            <input
              value={o}
              maxLength={COMMUNITY.OPTION.max}
              onChange={(e) => set({ options: q.options.map((x, j) => (j === i ? e.target.value : x)) })}
              placeholder={`Option ${i + 1}`}
              className={input}
              required
            />
          </div>
        ))}
      </fieldset>
      <label className="block text-xs text-muted">
        Why is it right? Players read this after the round. <span className="float-right">{left(q.explanation, COMMUNITY.EXPLANATION.max)}</span>
        <textarea value={q.explanation} maxLength={COMMUNITY.EXPLANATION.max} onChange={(e) => set({ explanation: e.target.value })} rows={3} className={`${input} mt-1`} required />
      </label>
      <p className="text-[11px] text-muted">Write it yourself: no copied questions. Keep it about the idea, not a trick. {todayText(list)}.</p>
      <button type="submit" disabled={sending || full || q.correct == null} className="clip-corner w-full bg-accent py-3 font-display font-bold uppercase tracking-wider text-ink disabled:opacity-40">
        {full ? 'Come back tomorrow' : sending ? 'Sending…' : 'Send for review'}
      </button>
    </form>
  );
}

function Review({ level, review, actions }) {
  const [arena, setArena] = useState(null);
  const [rejecting, setRejecting] = useState(false);
  const gate = gateText(level, 'review');
  const q = review?.question ?? null;
  useEffect(() => setRejecting(false), [q?.id]);
  if (gate) return <p className="mt-6 text-sm text-muted">{gate}</p>;

  const next = () => actions.nextCommunityReview(arena);
  return (
    <div className="mt-4">
      <div className="flex flex-wrap gap-2 text-xs">
        {[null, ...Object.keys(ARENA_NAMES)].map((id) => (
          <button key={id ?? 'all'} type="button" aria-pressed={arena === id} onClick={() => setArena(id)} className={`clip-corner-sm border px-2.5 py-1 font-bold ${arena === id ? 'border-accent text-accent' : 'border-line text-muted'}`}>
            {id ? ARENA_NAMES[id] : 'Both'}
          </button>
        ))}
      </div>
      {!review || review.voted ? (
        <div className="mt-4 text-sm">
          {review?.voted && <p className="mb-2 text-success">Thanks! Your review counts.</p>}
          <button type="button" onClick={next} className="clip-corner-sm bg-accent px-4 py-2 font-display text-sm font-bold uppercase text-ink">
            {review?.voted ? 'Next question' : 'Start reviewing'}
          </button>
        </div>
      ) : review.pending ? (
        <p className="mt-4 text-sm text-muted">Loading…</p>
      ) : !q ? (
        <p className="mt-4 text-sm text-muted">Nothing left to review right now. Come back later, or write one yourself!</p>
      ) : (
        <article className="clip-corner mt-4 border border-line bg-panel p-4">
          <p className="text-[11px] uppercase tracking-widest text-muted">
            {ARENA_NAMES[q.arena]} · {q.topic} · {q.difficulty}
          </p>
          <p className="mt-2 font-semibold">{q.prompt}</p>
          <ul className="mt-3 space-y-1.5 text-sm">
            {q.options.map((o) => (
              <li key={o.id} className={`clip-corner-sm border px-3 py-1.5 ${o.id === q.correctOptionId ? 'border-success bg-success/10' : 'border-line'}`}>
                {o.id === q.correctOptionId ? '✓ ' : ''}
                {o.text}
              </li>
            ))}
          </ul>
          <p className="mt-2 border-l-2 border-accent pl-2.5 text-sm text-fg/85">{q.explanation}</p>
          <p className="mt-3 text-xs text-muted">Is the marked answer right, the question clear, and is it worth a round?</p>
          {!rejecting ? (
            <div className="mt-2 flex gap-2">
              <button type="button" onClick={() => actions.voteCommunityQuestion(q.id, 'approve')} className="clip-corner-sm flex-1 bg-success px-3 py-2 font-display text-sm font-bold uppercase text-ink">
                ✓ Approve
              </button>
              <button type="button" onClick={() => setRejecting(true)} className="clip-corner-sm flex-1 border border-danger px-3 py-2 font-display text-sm font-bold uppercase text-danger">
                ✗ Reject
              </button>
            </div>
          ) : (
            <div className="mt-2 grid gap-1.5">
              {REJECT_REASONS.map((r) => (
                <button key={r.id} type="button" onClick={() => actions.voteCommunityQuestion(q.id, 'reject', r.id)} className="clip-corner-sm border border-danger/60 px-3 py-1.5 text-left text-sm hover:bg-danger/10">
                  {r.label}
                </button>
              ))}
              <button type="button" onClick={() => setRejecting(false)} className="text-xs text-muted underline">
                Back
              </button>
            </div>
          )}
        </article>
      )}
    </div>
  );
}

function Mine({ list }) {
  if (!list) return <p className="mt-6 text-sm text-muted">Loading…</p>;
  if (!list.items.length) return <p className="mt-6 text-sm text-muted">You haven't written any yet.</p>;
  return (
    <ol className="mt-4 space-y-1.5">
      {list.items.map((q) => (
        <li key={q.id} className={`clip-corner-sm border px-3 py-2 text-sm ${q.status === 'accepted' ? 'border-success/60 bg-success/5' : 'border-line bg-panel'}`}>
          <p className="truncate font-semibold">{q.prompt}</p>
          <p className="text-[11px] text-muted">
            {ARENA_NAMES[q.arena]} · {q.topic} · {STATUS_TEXT[q.status] ?? q.status}
            {q.status === 'pending' && ` · ✓${q.approvals} ✗${q.rejections}`}
          </p>
        </li>
      ))}
    </ol>
  );
}
