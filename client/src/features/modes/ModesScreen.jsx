import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ARENAS, MATCHMAKING, MODES, COVER_FACTOR, languageName, teamSizeFor, tierForLevel, lobbySizeFor } from '@firetech/shared/constants';
import GameScreen, { SegmentTabs } from '../../components/GameScreen.jsx';
import CharacterFigure from '../../components/CharacterFigure.jsx';
import Sheet from '../../components/Sheet.jsx';
import AbilityPicker from '../home/AbilityPicker.jsx';
import { matchChoice } from '../home/matchChoice.js';
import { loadLanguages, saveLanguages } from '../../lib/preferences.js';
import { MODE_LOOK, arenaLook, modeLook } from './arenaLook.js';
import { pickText } from './levelLook.js';

/** Pick the mode (tabs on top) and an arena: tapping its card opens its page (topics and question level). */
export default function ModesScreen({ me, profile, arenas, party, setup, onSetup, onSetLoadout = null, onRoom = null, onPractice = null, onTraining = null, onOpenArena = null, onClose }) {
  const [languages, setLanguages] = useState(loadLanguages);
  const [info, setInfo] = useState(null); // 'abilities' | 'rules'
  const choice = matchChoice({ setup, profile, arenas, party, languages });
  const { arena, mode, offered, language } = choice;
  /** Each arena's own topic and level, for its card. */
  const pickOf = (id) => {
    const c = matchChoice({ setup: { ...setup, arena: id }, profile, arenas, party, languages });
    return [c.topic, c.difficulty];
  };
  const arenaName = ARENAS.find((a) => a.id === arena)?.name.replace(' Arena', '') ?? arena;
  const loadout = profile?.loadout?.length ?? 0;

  const pickLanguage = (id) => {
    const next = { ...languages, [arena]: id };
    setLanguages(next);
    saveLanguages(next);
  };

  const footer = (
    <div className="flex items-center gap-2 border-t border-line/70 bg-ink/80 px-2 py-1.5 backdrop-blur lg:gap-3 lg:px-4 lg:py-2.5">
      {offered.length > 1 && (
        <div className="flex min-w-0 items-center gap-1.5 overflow-x-auto" role="radiogroup" aria-label="Language">
          <span className="hidden text-[10px] font-bold uppercase tracking-widest text-muted lg:inline">Language</span>
          {offered.map((id) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={language === id}
              onClick={() => pickLanguage(id)}
              className={`clip-corner-sm shrink-0 border px-2.5 py-1 font-mono text-xs font-bold lg:text-sm ${language === id ? 'border-cyan bg-cyan text-ink' : 'border-line bg-panel text-fg/80 hover:border-cyan'}`}
            >
              {languageName(id)}
            </button>
          ))}
        </div>
      )}
      {onSetLoadout && profile && (
        <button type="button" onClick={() => setInfo('abilities')} className="clip-corner-sm shrink-0 border border-violet/60 bg-violet/10 px-2.5 py-1 font-display text-xs font-bold uppercase tracking-wider text-violet lg:text-sm">
          ⚡ Abilities {loadout}/2
        </button>
      )}
      <button type="button" onClick={() => setInfo('rules')} className="clip-corner-sm shrink-0 border border-line bg-panel px-2.5 py-1 font-display text-xs font-bold uppercase tracking-wider text-fg/80 hover:border-fg/50 lg:text-sm">
        ℹ Rules
      </button>
      <button
        type="button"
        onClick={onClose}
        className="clip-corner ml-auto shrink-0 px-5 py-2 font-display text-sm font-bold uppercase tracking-[0.2em] text-ink shadow-[0_0_20px_-6px] shadow-accent lg:px-10 lg:py-3 lg:text-lg"
        style={{ background: 'linear-gradient(100deg, #ffb400, #ffdf6b)' }}
      >
        ✓ Confirm
      </button>
    </div>
  );

  return (
    <GameScreen
      title="Modes"
      icon="🎮"
      me={me}
      profile={profile}
      characterId={choice.characterId}
      onClose={onClose}
      topTabs={
        <SegmentTabs
          label="Mode"
          value={mode}
          onChange={(id) => onSetup({ mode: id })}
          items={MODE_LOOK.map((m) => ({
            id: m.id,
            label: m.name,
            hue: m.hue,
            disabled: !choice.fits(m.id),
            title: choice.fits(m.id) ? m.blurb : `Party too big (max ${teamSizeFor(m.id)})`,
          }))}
        />
      }
      footer={footer}
      scroll={false}
    >
      <div className="flex h-full flex-col gap-1.5 lg:gap-3">
      {/* two big featured arenas, then the rest two to a column; scrolls sideways */}
      <div
        className="grid min-h-0 flex-1 snap-x auto-cols-max grid-flow-col grid-rows-2 gap-2 overflow-x-auto overflow-y-hidden pb-1 lg:gap-3"
        role="radiogroup"
        aria-label="Arena"
        // A mouse wheel scrolls the cards sideways.
        onWheel={(e) => {
          if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) e.currentTarget.scrollLeft += e.deltaY;
        }}
      >
        {ARENAS.map((a, i) => (
          <ArenaCard
            key={a.id}
            big={i < 2}
            id={a.id}
            name={a.name.replace(' Arena', '')}
            tierName={tierForLevel(choice.levelIn(a.id)).name}
            open={choice.isOpen(a.id)}
            active={arena === a.id}
            index={i}
            pick={choice.isOpen(a.id) ? pickText(...pickOf(a.id)) : null}
            onPick={() => {
              onSetup({ arena: a.id });
              onOpenArena?.(a.id);
            }}
          />
        ))}
      </div>
      {/* the other ways to play and learn, bottom right */}
      <div className="flex shrink-0 justify-end gap-1.5 lg:gap-2">
        {onRoom && <SideMode icon="🔑" label="Custom" tag="Friends" onClick={onRoom} />}
        {onPractice && <SideMode icon="🎯" label="Practice" onClick={onPractice} />}
        {onTraining && <SideMode icon="📖" label="Training" tag="Learn" onClick={onTraining} />}
      </div>
      </div>

      <Sheet open={info === 'abilities'} title="Abilities" onClose={() => setInfo(null)}>
        {profile && onSetLoadout && <AbilityPicker profile={profile} arena={arena} arenaName={arenaName} onChange={onSetLoadout} />}
      </Sheet>
      <Sheet open={info === 'rules'} title={`${modeLook(mode).name} rules`} onClose={() => setInfo(null)}>
        <ModeRules mode={mode} />
        {offered.length > 1 && (
          <p className="mt-4 text-sm text-muted">
            Everyone in a match gets the same questions. You meet players who chose {languageName(language)} first; after {MATCHMAKING.LANGUAGE_MIX_AFTER_MS / 1000}s, players of
            any language, with language-free questions only.
          </p>
        )}
      </Sheet>
    </GameScreen>
  );
}

function ArenaCard({ id, name, tierName, open, active, index, big = false, pick = null, onPick }) {
  const look = arenaLook(id);
  const calm = useReducedMotion();
  return (
    <motion.button
      type="button"
      role="radio"
      aria-checked={active}
      aria-label={`${name}${open ? '' : ', coming soon'}`}
      disabled={!open}
      onClick={onPick}
      initial={calm ? false : { opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.04 }}
      className={`clip-corner group relative h-full shrink-0 snap-start overflow-hidden border-2 text-left disabled:cursor-not-allowed ${big ? 'row-span-2 aspect-[6/7] lg:aspect-[3/4]' : 'aspect-[7/5]'}`}
      style={{
        borderColor: active ? '#ffb400' : `${look.hue}55`,
        background: `linear-gradient(165deg, ${look.from} 0%, ${look.to} 85%)`,
        boxShadow: active ? '0 0 28px -4px #ffb400' : 'none',
      }}
    >
      {/* light rays and a pattern in the arena's colour */}
      <span aria-hidden className="absolute inset-0" style={{ background: `conic-gradient(from 200deg at 75% 20%, transparent 0deg, ${look.hue}40 14deg, transparent 30deg, ${look.hue}26 52deg, transparent 70deg)` }} />
      <span aria-hidden className="absolute inset-0 opacity-20" style={{ backgroundImage: `radial-gradient(${look.hue} 1px, transparent 1.5px)`, backgroundSize: '14px 14px' }} />
      <span aria-hidden className={`absolute right-[6%] top-[9%] font-mono font-black leading-none opacity-30 ${big ? 'text-[clamp(40px,12vh,120px)]' : 'text-[clamp(28px,7vh,64px)]'}`} style={{ color: look.hue, textShadow: `0 0 30px ${look.hue}` }}>
        {look.icon}
      </span>

      <span aria-hidden className={`absolute transition-transform duration-300 group-hover:scale-105 group-enabled:group-hover:-translate-y-1 ${big ? 'bottom-[15%] left-1/2 h-[64%] -translate-x-1/2' : 'bottom-[8%] right-[4%] h-[78%]'}`}>
        <CharacterFigure characterId={look.mascot} level={0} idle={!calm && active} className="h-full w-auto drop-shadow-[0_10px_20px_rgba(0,0,0,0.7)]" title="" />
      </span>

      <span className="absolute left-0 top-2 bg-ink/75 px-2 py-0.5 font-display text-[10px] font-bold uppercase tracking-wider lg:text-xs" style={{ color: look.hue }}>
        {tierName}
      </span>
      {look.fresh && open && !active && <span className="absolute right-2 top-2 bg-accent px-1.5 font-display text-[10px] font-bold uppercase tracking-wider text-ink">New</span>}
      {active && <span className="absolute right-2 top-2 grid size-6 place-items-center bg-accent font-black text-ink lg:size-8">✓</span>}

      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/70 to-transparent px-2.5 pb-2 pt-10 lg:px-4 lg:pb-3">
        <span className={`block font-display font-bold uppercase leading-none tracking-wide ${big ? 'text-lg lg:text-3xl' : 'text-sm lg:text-xl'}`} style={{ textShadow: `0 0 12px ${look.hue}88` }}>
          {name}
        </span>
        <span className={`mt-1 block truncate text-[10px] text-fg/75 lg:text-xs ${big ? '' : 'max-w-[60%]'}`}>{look.skills}</span>
        {pick && (
          <span className="mt-1 flex items-center justify-between gap-1 border-t border-white/15 pt-1 font-display text-[10px] font-bold uppercase tracking-wider lg:text-xs" style={{ color: look.hue }}>
            <span className="truncate">📚 {pick}</span>
            <span className="shrink-0 text-fg/80">▸</span>
          </span>
        )}
      </span>

      {!open && (
        <span className="absolute inset-0 grid place-items-center bg-black/60">
          <span className="clip-corner-sm border border-line bg-ink/80 px-3 py-1 font-display text-xs font-bold uppercase tracking-wider text-muted">🔒 Coming soon</span>
        </span>
      )}
    </motion.button>
  );
}

function ModeRules({ mode }) {
  const notes = 'After the match, Battle Notes explain every question you faced.';
  if (mode === MODES.SOLO) {
    return (
      <ul className="space-y-2 text-sm text-fg/85">
        <li>👤 {lobbySizeFor(MODES.SOLO)} players drop in with 100 HP each. Bots take the seats nobody fills.</li>
        <li>💥 Every wrong or late answer costs HP, and the zone grows each round.</li>
        <li>🏆 Last one standing wins. Ranked unlocks at level 5.</li>
        <li>📘 {notes}</li>
      </ul>
    );
  }
  return (
    <ul className="space-y-2 text-sm text-fg/85">
      <li>👥 {lobbySizeFor(mode)} players in teams of {teamSizeFor(mode)}, 100 HP each. Your party is one team; random players, then bots, fill the empty seats.</li>
      <li>🛡 Cover: when a teammate answers right, your wrong answer costs only {Math.round(COVER_FACTOR * 100)}% of the damage.</li>
      <li>🏆 A team is out when its last player falls; the last team standing wins. Duo and Squad are casual.</li>
      <li>📘 {notes}</li>
    </ul>
  );
}

/** Custom, Practice and Training: small buttons under the arena cards, bottom right. */
function SideMode({ icon, label, tag = null, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="clip-corner-sm flex items-center gap-1.5 border border-line bg-ink/80 px-2.5 py-1 font-display text-xs font-bold uppercase tracking-wider text-fg/90 backdrop-blur hover:border-accent hover:text-accent lg:px-4 lg:py-2 lg:text-sm"
    >
      <span aria-hidden>{icon}</span>
      {label}
      {tag && <span className="hidden bg-success/90 px-1 py-px font-sans text-[9px] font-bold normal-case leading-none tracking-normal text-ink lg:inline">{tag}</span>}
    </button>
  );
}
