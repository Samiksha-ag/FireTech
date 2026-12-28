import { motion, useReducedMotion } from 'framer-motion';
import { ARENAS, ANSWER_TIME } from '@firetech/shared/constants';
import GameScreen, { SegmentTabs } from '../../components/GameScreen.jsx';
import { matchChoice } from '../home/matchChoice.js';
import { loadLanguages } from '../../lib/preferences.js';
import { arenaLook } from './arenaLook.js';
import { LEVEL_LOOK, levelLook, canPlay } from './levelLook.js';
import { topicLook } from './topicLook.js';

const secs = (ms) => `${Math.round(ms / 1000)}s`;

/**
 * One arena's page (/modes/<arena>), opened by tapping its card in Modes: the
 * level on top (Auto, Easy, Medium, Hard) and a card per topic, Mix first. Only
 * the topics that can be played at the picked level are shown.
 */
export default function TopicScreen({ arenaId, me, profile, arenas, party, setup, onSetup, onConfirm, onClose }) {
  const arena = ARENAS.find((a) => a.id === arenaId);
  const look = arenaLook(arenaId);
  const name = arena?.name.replace(' Arena', '') ?? arenaId;
  // Read the pick for this arena, whatever arena the lobby had before.
  const choice = matchChoice({ setup: { ...setup, arena: arenaId }, profile, arenas, party, languages: loadLanguages() });
  const { topic, difficulty, topics } = choice;
  const shown = topics.filter((t) => canPlay(t.counts, difficulty));

  const pickTopic = (key) => onSetup({ arena: arenaId, topics: { ...(setup.topics ?? {}), [arenaId]: key } });
  const pickLevel = (id) => {
    const level = id === 'auto' ? null : id;
    // A topic that isn't played at the new level gives way to Mix.
    const keep = !topic || canPlay(topic.counts, level);
    onSetup({
      arena: arenaId,
      levels: { ...(setup.levels ?? {}), [arenaId]: level },
      ...(keep ? {} : { topics: { ...(setup.topics ?? {}), [arenaId]: null } }),
    });
  };

  const footer = (
    <div className="flex items-center gap-2 border-t border-line/70 bg-ink/80 px-2 py-1.5 backdrop-blur lg:gap-3 lg:px-4 lg:py-2.5">
      <p className="flex min-w-0 flex-wrap items-center gap-x-2 text-[10px] text-fg/75 lg:text-xs">
        <span>⏱ Round timer</span>
        {LEVEL_LOOK.filter((l) => l.id).map((l) => (
          <span key={l.id} style={{ color: l.hue }}>
            {l.name} {secs(ANSWER_TIME.BASE_MS[l.id])}
          </span>
        ))}
        <span className="text-muted">+ extra for long code</span>
      </p>
      <button
        type="button"
        onClick={onConfirm}
        className="clip-corner ml-auto shrink-0 px-5 py-2 font-display text-sm font-bold uppercase tracking-[0.2em] text-ink shadow-[0_0_20px_-6px] shadow-accent lg:px-10 lg:py-3 lg:text-lg"
        style={{ background: 'linear-gradient(100deg, #ffb400, #ffdf6b)' }}
      >
        ✓ Confirm
      </button>
    </div>
  );

  return (
    <GameScreen
      title={name}
      icon={look.icon}
      me={me}
      profile={profile}
      characterId={choice.characterId}
      onClose={onClose}
      topTabs={
        <SegmentTabs label="Level" value={difficulty ?? 'auto'} onChange={pickLevel} items={LEVEL_LOOK.map((l) => ({ id: l.id ?? 'auto', label: l.name, hue: l.hue, title: l.blurb }))} />
      }
      footer={footer}
    >
      <div className="mb-2 flex items-baseline gap-2">
        <h2 className="font-display text-sm font-bold uppercase tracking-[0.25em] lg:text-base" style={{ color: look.hue }}>
          Pick a topic
        </h2>
        <span className="text-[11px]" style={{ color: levelLook(difficulty).hue }}>
          {levelLook(difficulty).blurb}
        </span>
      </div>
      {/* keyed by level, so switching level deals the cards again */}
      <div key={difficulty ?? 'auto'} className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 lg:gap-3" role="radiogroup" aria-label={`${name} topics`}>
        <MixCard name={name} arenaHue={look.hue} on={!topic} onPick={() => pickTopic(null)} />
        {shown.map((t, i) => (
          <TopicCard key={t.key} look={topicLook(arenaId, t, i)} title={t.title} on={topic?.key === t.key} index={i + 1} onPick={() => pickTopic(t.key)} />
        ))}
      </div>
    </GameScreen>
  );
}

function useDeal(index) {
  const calm = useReducedMotion();
  return calm
    ? {}
    : { initial: { opacity: 0, y: 14, scale: 0.96 }, animate: { opacity: 1, y: 0, scale: 1 }, transition: { delay: Math.min(index, 14) * 0.03, type: 'spring', stiffness: 380, damping: 26 } };
}

/** The mix of every topic: a wide card in fire colours. */
function MixCard({ name, arenaHue, on, onPick }) {
  const deal = useDeal(0);
  return (
    <motion.button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onPick}
      {...deal}
      className="clip-corner group relative col-span-2 h-[92px] overflow-hidden border-2 text-left lg:h-[124px]"
      style={{
        borderColor: on ? '#ffb400' : '#ff5a1f88',
        background: `linear-gradient(115deg, #ff5a1fcc 0%, #ffb40055 45%, ${arenaHue}33 75%, #121216 100%)`,
        boxShadow: on ? '0 0 28px -4px #ffb400' : 'none',
      }}
    >
      <Sparks hue="#ffdf6b" />
      <span aria-hidden className="absolute -right-1 top-1/2 -translate-y-1/2 text-[64px] leading-none opacity-40 transition-transform duration-300 group-hover:rotate-12 group-hover:scale-110 lg:text-[92px]">
        🎲
      </span>
      {on && <Tick />}
      <span className="absolute bottom-2 left-3 lg:bottom-3 lg:left-4">
        <span className="block font-display text-2xl font-black uppercase leading-none tracking-wider text-white drop-shadow-[0_2px_8px_#ff5a1f] lg:text-4xl">Mix</span>
        <span className="mt-1 block font-display text-[10px] font-bold uppercase tracking-[0.2em] text-ink/80 lg:text-xs">Every {name} topic, shuffled</span>
      </span>
    </motion.button>
  );
}

/** One topic: its colour, icon, how far along it sits (Starter … Pro) and what it covers. */
function TopicCard({ look, title, on, index, onPick }) {
  const deal = useDeal(index);
  const { hue, icon, stage, covers } = look;
  return (
    <motion.button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onPick}
      {...deal}
      className="clip-corner group relative h-[92px] overflow-hidden border-2 text-left transition-[filter] hover:brightness-125 lg:h-[124px]"
      style={{
        borderColor: on ? '#ffb400' : `${hue}66`,
        background: `linear-gradient(150deg, ${hue}66 0%, ${hue}22 45%, #121216 100%)`,
        boxShadow: on ? `0 0 26px -4px ${hue}` : 'none',
      }}
    >
      <Sparks hue={hue} />
      <span aria-hidden className="absolute -right-1 bottom-0 text-[52px] leading-none opacity-35 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110 lg:text-[76px]" style={{ filter: `drop-shadow(0 0 12px ${hue})` }}>
        {icon}
      </span>
      <span className="absolute left-0 top-1.5 bg-ink/80 px-1.5 py-0.5 font-display text-[9px] font-bold uppercase tracking-wider lg:text-[10px]" style={{ color: stage.hue }}>
        {stage.name}
      </span>
      {on && <Tick />}
      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent px-2 pb-1.5 pt-6 lg:px-3 lg:pb-2.5">
        <span className="block pr-8 font-display text-[13px] font-bold uppercase leading-tight tracking-wide text-white lg:text-lg" style={{ textShadow: `0 0 10px ${hue}` }}>
          {title}
        </span>
        <span className="mt-0.5 block truncate pr-8 text-[9px] capitalize text-fg/70 lg:text-[11px]">{covers}</span>
      </span>
    </motion.button>
  );
}

function Tick() {
  return <span className="absolute right-1.5 top-1.5 z-10 grid size-5 place-items-center bg-accent text-xs font-black text-ink lg:size-7 lg:text-sm">✓</span>;
}

/** A faint dot grid and a light ray, in the card's colour. */
function Sparks({ hue }) {
  return (
    <>
      <span aria-hidden className="absolute inset-0 opacity-20" style={{ backgroundImage: `radial-gradient(${hue} 1px, transparent 1.5px)`, backgroundSize: '12px 12px' }} />
      <span aria-hidden className="absolute inset-0" style={{ background: `conic-gradient(from 210deg at 80% 10%, transparent 0deg, ${hue}33 12deg, transparent 28deg)` }} />
    </>
  );
}
