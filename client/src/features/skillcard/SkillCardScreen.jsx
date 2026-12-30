import { useEffect, useState } from 'react';
import GameScreen from '../../components/GameScreen.jsx';
import SkillCardView from './SkillCardView.jsx';
import { cardUrl, shareText } from './skillText.js';

/** Your Proof-of-Skill card: a preview, and a switch that gives it a public link. */
export default function SkillCardScreen({ me = null, profile, skillCard, actions, onBack }) {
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

  const on = Boolean(card);
  return (
    <GameScreen title="Skill Card" icon="🪪" me={me} profile={profile} onClose={onBack}>
      {!stats || !profile ? (
        <p className="p-3 text-sm text-muted">Loading…</p>
      ) : (
        <div className="mx-auto grid max-w-5xl gap-3 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-5">
          <div>
            <div
              className="clip-corner relative overflow-hidden border border-accent/40 p-2 lg:p-3"
              style={{ background: 'radial-gradient(ellipse 80% 60% at 50% 120%, #ff5a1f40, transparent 70%), linear-gradient(160deg, #ffb4001a, #121216 60%)', boxShadow: '0 0 40px -18px #ffb400' }}
            >
              <SkillCardView owner={{ username: profile.username, characterId: profile.characterId, level: profile.level?.level ?? 0, college: profile.campus?.college ?? null }} stats={stats} />
            </div>
            <p className="mt-2 text-[11px] text-muted lg:text-xs">
              Only ranked matches against real players count, and a match with the same opponent too many times in one day is left out.
            </p>
          </div>

          <section className="clip-corner relative h-fit overflow-hidden border border-line bg-[#121216e6] p-3 lg:p-5" aria-label="Sharing">
            <h2 className="font-display text-lg font-bold uppercase tracking-wider text-white lg:text-2xl">
              Proof of <span className="text-accent">skill</span>
            </h2>
            <p className="mt-1 text-xs text-fg/75 lg:text-sm">Put it on your resume or LinkedIn: real numbers from real matches.</p>

            <label className="clip-corner-sm mt-3 flex cursor-pointer items-center justify-between gap-3 border border-line bg-ink/60 px-3 py-2.5">
              <span className="leading-tight">
                <span className="block font-display text-sm font-bold uppercase tracking-wider text-white">🔗 Public link</span>
                <span className={`text-[11px] ${on ? 'text-success' : 'text-muted'}`}>{on ? 'On: anyone with the link can see it' : 'Private: turn on to share'}</span>
              </span>
              <input
                type="checkbox"
                role="switch"
                checked={on}
                onChange={(e) => {
                  setCopied(null);
                  actions.setSkillCardPublic(e.target.checked);
                }}
                className="peer sr-only"
              />
              <span aria-hidden className={`relative h-6 w-11 shrink-0 rounded-full border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-accent ${on ? 'border-accent bg-accent/80' : 'border-line bg-ink'}`}>
                <span className={`absolute top-0.5 size-[18px] rounded-full bg-white shadow transition-all ${on ? 'left-[22px]' : 'left-0.5'}`} />
              </span>
            </label>

            {on && (
              <>
                <p className="mt-3 break-all border border-line bg-ink/80 px-2.5 py-1.5 font-mono text-xs text-fg/85">{url}</p>
                <div className="mt-2 grid grid-cols-2 gap-1.5">
                  <button type="button" onClick={() => copy('link', url)} className="clip-corner-sm py-2 font-display text-xs font-bold uppercase tracking-wider text-ink hover:brightness-110" style={{ background: 'linear-gradient(100deg, #ff5a1f, #ffb400)' }}>
                    {copied === 'link' ? 'Copied ✓' : '📋 Copy link'}
                  </button>
                  <button type="button" onClick={() => copy('text', shareText(stats, url))} className="clip-corner-sm border border-[#38bdf8]/70 bg-[#38bdf8]/10 py-2 font-display text-xs font-bold uppercase tracking-wider text-[#38bdf8] hover:bg-[#38bdf8]/20">
                    {copied === 'text' ? 'Copied ✓' : 'in · For LinkedIn'}
                  </button>
                  <a href={url} target="_blank" rel="noreferrer" className="clip-corner-sm col-span-2 border border-line bg-ink/60 py-2 text-center font-display text-xs font-bold uppercase tracking-wider hover:border-accent">
                    Open my card ↗
                  </a>
                </div>
                <p className="mt-2 text-[11px] text-muted">Anyone with the link sees this card: your username, character, level, college and the numbers on it. Never your email. Turn it off and the link stops working; turning it on again makes a new one.</p>
              </>
            )}
          </section>
        </div>
      )}
    </GameScreen>
  );
}
