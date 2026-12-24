import { useEffect, useState } from 'react';
import { SERVER_URL } from '../../lib/config.js';
import SkillCardView from './SkillCardView.jsx';

/** The public page at /card/<id>: no sign-in, read from GET /api/v1/card/<id>. */
export default function SkillCardPage({ id }) {
  const [state, setState] = useState({ status: id ? 'loading' : 'missing' });

  useEffect(() => {
    if (!id) return undefined;
    let live = true;
    fetch(`${SERVER_URL}/api/v1/card/${id}`)
      .then(async (res) => {
        if (!live) return;
        if (res.ok) setState({ status: 'ok', card: (await res.json()).card });
        else setState({ status: res.status === 404 ? 'missing' : 'error' });
      })
      .catch(() => live && setState({ status: 'error' }));
    return () => {
      live = false;
    };
  }, [id]);

  return (
    <main className="mx-auto max-w-xl px-4 py-8">
      <a href="/" className="font-display text-xl font-bold uppercase tracking-wider">
        Fire<span className="text-accent">Tech</span>
      </a>
      <p className="mt-1 text-xs text-muted">Proof-of-Skill card · a real-time tech quiz battle for students</p>
      <div className="mt-5">
        {state.status === 'loading' && <p className="text-sm text-muted">Loading…</p>}
        {state.status === 'missing' && <p className="text-sm">This card doesn't exist, or its owner made it private.</p>}
        {state.status === 'error' && <p className="text-sm">Couldn't load the card. Try again in a moment.</p>}
        {state.status === 'ok' && (
          <>
            <SkillCardView owner={state.card} stats={state.card.stats} />
            <p className="mt-3 text-xs text-muted">
              Public since {new Date(state.card.since).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}. Numbers come from FireTech's own match records,
              not from the player.
            </p>
          </>
        )}
      </div>
      <a href="/" className="clip-corner-sm mt-6 inline-block bg-accent px-4 py-2 font-display text-sm font-bold uppercase text-ink">
        Play FireTech
      </a>
    </main>
  );
}
