import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { CHARACTERS, characterById } from '@firetech/shared/constants';
import GameScreen from '../../components/GameScreen.jsx';
import CharacterAvatar from '../../components/CharacterAvatar.jsx';
import TurntableFigure from '../../components/TurntableFigure.jsx';
import { LOOK_TIERS, nextLook } from '../../components/characterLook.js';
import { Platform } from './LobbyStage.jsx';

/** The wardrobe: every character on the left, the one you look at turning in the middle, its story and looks on the right. */
export default function CharacterScreen({ me, profile, selected, onSelect, onClose }) {
  const level = profile?.level.level ?? 0;
  const [viewing, setViewing] = useState(selected);
  const c = characterById(viewing);
  const locked = c.unlockLevel > level;
  const chosen = c.id === selected;
  const calm = useReducedMotion();
  const next = nextLook(level);

  return (
    <GameScreen title="Characters" icon="🎭" me={me} profile={profile} characterId={selected} onClose={onClose} scroll={false}>
      <div className="grid h-full grid-cols-[minmax(132px,24%)_1fr_minmax(180px,28%)] gap-2 lg:gap-4 portrait:grid-cols-1 portrait:grid-rows-[auto_1fr_auto]">
        {/* every character */}
        <div className="grid min-h-0 auto-rows-max grid-cols-2 gap-1.5 overflow-y-auto pr-1 lg:grid-cols-3 lg:gap-2 portrait:flex portrait:overflow-x-auto" role="radiogroup" aria-label="Characters">
          {CHARACTERS.map((ch) => {
            const shut = ch.unlockLevel > level;
            const on = ch.id === viewing;
            return (
              <button
                key={ch.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setViewing(ch.id)}
                title={shut ? `${ch.name}: unlocks at level ${ch.unlockLevel}` : ch.name}
                className="clip-corner-sm relative shrink-0 border-2 portrait:w-16"
                style={{ borderColor: on ? '#ffb400' : `${ch.primary}44`, background: `linear-gradient(160deg, ${ch.secondary}99, #0d0d10)` }}
              >
                <CharacterAvatar characterId={ch.id} size={64} locked={shut} className="mx-auto block h-auto w-full" />
                {ch.id === selected && <span className="absolute left-0.5 top-0.5 bg-accent px-1 font-display text-[9px] font-bold uppercase text-ink">In use</span>}
                {shut && <span className="absolute inset-x-0 bottom-1 text-center font-mono text-[10px] font-black">🔒 {ch.unlockLevel}</span>}
              </button>
            );
          })}
        </div>

        {/* the one you're looking at, turning on its platform */}
        <div className="relative min-h-0">
          <div aria-hidden className="absolute inset-0" style={{ background: `radial-gradient(ellipse 55% 60% at 50% 60%, ${c.primary}38, transparent 70%)` }} />
          <div className="absolute bottom-[12%] left-1/2 top-[4%] flex -translate-x-1/2 flex-col items-center justify-end">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div
                key={c.id}
                className="relative min-h-0 flex-1"
                initial={calm ? false : { opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ type: 'spring', stiffness: 260, damping: 22 }}
              >
                <TurntableFigure characterId={c.id} level={locked ? 0 : level} outfit={locked ? null : profile?.outfit} className="h-full" />
              </motion.div>
            </AnimatePresence>
            <Platform hue={c.primary} calm={calm} />
          </div>
          <p className="absolute inset-x-0 bottom-0 text-center text-[10px] text-muted">⟲ Drag to turn</p>
        </div>

        {/* its story, your looks, and select */}
        <div className="clip-corner flex min-h-0 flex-col border border-line bg-panel/85 p-3 lg:p-5">
          <p className="font-mono text-2xl font-black leading-none lg:text-4xl" style={{ color: c.primary }}>
            {c.glyph}
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold uppercase leading-none tracking-wide lg:text-4xl">{c.name}</h2>
          <p className="mt-1 text-xs text-fg/75 lg:text-sm">{c.title}</p>

          <div className="mt-3 min-h-0 flex-1 overflow-y-auto">
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted">Looks you earn</p>
            <ol className="mt-1.5 space-y-1">
              {LOOK_TIERS.map((t) => {
                const have = level >= t.level;
                return (
                  <li key={t.level} className={`flex items-center justify-between gap-2 border-l-2 px-2 py-0.5 text-xs ${have ? 'border-accent text-fg' : 'border-line text-muted'}`}>
                    <span>{t.name}</span>
                    <span className="font-mono text-[10px]">{have ? '✓' : `LV ${t.level}`}</span>
                  </li>
                );
              })}
            </ol>
            {next && <p className="mt-2 text-[11px] text-muted">Next look at LV {next.level}.</p>}
          </div>

          <button
            type="button"
            disabled={locked || chosen}
            onClick={() => onSelect(c.id)}
            className="clip-corner mt-3 py-2.5 font-display text-base font-bold uppercase tracking-[0.2em] text-ink disabled:opacity-60 lg:py-3.5 lg:text-lg"
            style={{ background: locked ? '#34302c' : chosen ? '#22c55e' : 'linear-gradient(100deg, #ffb400, #ffdf6b)', color: locked ? '#a8a29a' : '#0d0d10' }}
          >
            {locked ? `🔒 Level ${c.unlockLevel}` : chosen ? '✓ In use' : 'Select'}
          </button>
          <p className="mt-1.5 text-center text-[10px] text-muted">Looks only: every character plays the same.</p>
        </div>
      </div>
    </GameScreen>
  );
}
