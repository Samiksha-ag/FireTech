import { useEffect, useState } from 'react';
import SkillCardView from './SkillCardView.jsx';
import { cardUrl, shareText } from './skillText.js';

/** Your Proof-of-Skill card: a preview, and a switch that gives it a public link. */
export default function SkillCardScreen({ profile, skillCard, actions, onBack }) {
  const [copied, setCopied] = useState(null);
  useEffect(() => {
    actions.getSkillCard();
  }, [actions]);

  const card = skillCard?.card ?? null;
  const stats = skillCard?.stats ?? null;
  const url = card ? cardUrl(window.location.origin, card.id) : null;
  const copy = async (what, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
    } catch {
      setCopied(null);
    }
  };

  return (
    <main className="mx-auto max-w-xl px-4 lg:max-w-3xl pb-24 pt-5 xl:pb-10">
      <header className="flex items-center gap-3">
        <button type="button" onClick={onBack} className="clip-corner-sm border border-line px-3 py-1 text-sm font-bold uppercase" aria-label="Back to home">
          ← Back
        </button>
        <h1 className="font-display text-2xl font-bold uppercase tracking-wider">
          Skill <span className="text-accent">Card</span>
        </h1>
      </header>
      <p className="mt-1 text-xs text-muted">
        Proof of what you can do, for your resume or LinkedIn. Only ranked matches against real players count, and a match with the same opponent too many times in one day is
        left out.
      </p>

      {!stats || !profile ? (
        <p className="mt-6 text-sm text-muted">Loading…</p>
      ) : (
        <div className="mt-4">
          <SkillCardView owner={{ username: profile.username, characterId: profile.characterId, level: profile.level?.level ?? 0, college: profile.campus?.college ?? null }} stats={stats} />

          <section className="clip-corner-sm mt-4 border border-line bg-panel px-3 py-3" aria-label="Sharing">
            <label className="flex items-center justify-between gap-3 text-sm font-bold">
              Public link
              <input
                type="checkbox"
                role="switch"
                checked={Boolean(card)}
                onChange={(e) => {
                  setCopied(null);
                  actions.setSkillCardPublic(e.target.checked);
                }}
                className="h-5 w-5 accent-[var(--color-accent)]"
              />
            </label>
            {card ? (
              <>
                <p className="mt-2 break-all font-mono text-xs">{url}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" onClick={() => copy('link', url)} className="clip-corner-sm bg-accent px-3 py-1.5 font-display text-xs font-bold uppercase text-ink">
                    {copied === 'link' ? 'Copied ✓' : 'Copy link'}
                  </button>
                  <button type="button" onClick={() => copy('text', shareText(stats, url))} className="clip-corner-sm border border-accent px-3 py-1.5 font-display text-xs font-bold uppercase text-accent">
                    {copied === 'text' ? 'Copied ✓' : 'Copy for LinkedIn'}
                  </button>
                  <a href={url} target="_blank" rel="noreferrer" className="clip-corner-sm border border-line px-3 py-1.5 font-display text-xs font-bold uppercase">
                    Open
                  </a>
                </div>
                <p className="mt-2 text-[11px] text-muted">Anyone with the link sees this card: your username, character, level, college and the numbers above. Never your email. Turn it off and the link stops working; turning it on again makes a new one.</p>
              </>
            ) : (
              <p className="mt-1 text-[11px] text-muted">Private. Turn it on to get a link you can share.</p>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
