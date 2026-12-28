import { motion, useReducedMotion } from 'framer-motion';
import { ARENAS, ANSWER_TIME } from '@firetech/shared/constants';
import GameScreen, { SegmentTabs } from '../../components/GameScreen.jsx';
import { matchChoice } from '../home/matchChoice.js';
import { loadLanguages } from '../../lib/preferences.js';
import { arenaLook } from './arenaLook.js';
import { LEVEL_LOOK, levelLook, canPlay } from './levelLook.js';

const secs = (ms) => `${Math.round(ms / 1000)}s`;

/**
 * One arena's page (/modes/<arena>), opened by tapping its card in Modes: the
 * question level on top (Auto, Easy, Medium, Hard) and a card per topic, Mix
 * first. A topic short of questions at the picked level is greyed out.
 */
export default function TopicScreen({ arenaId, me, profile, arenas, party, setup, onSetup, onConfirm, onClose }) {
  const arena = ARENAS.find((a) => a.id === arenaId);
  const look = arenaLook(arenaId);
  const name = arena?.name.replace(' Arena', '') ?? arenaId;
  const here = arenas?.find((a) => a.id === arenaId) ?? null;
  // Read the pick for this arena, whatever arena the lobby had before.
  const choice = matchChoice({ setup: { ...setup, arena: arenaId }, profile, arenas, party, languages: loadLanguages() });
  const { topic, difficulty, topics } = choice;
  const countsNow = topic ? topic.counts : (here?.counts ?? null);

  const pickTopic = (key) => onSetup({ arena: arenaId, topics: { ...(setup.topics ?? {}), [arenaId]: key } });
  const pickLevel = (id) => onSetup({ arena: arenaId, levels: { ...(setup.levels ?? {}), [arenaId]: id === 'auto' ? null : id } });

  const footer = (
    <div className="flex items-center gap-2 border-t border-line/70 bg-ink/80 px-2 py-1.5 backdrop-blur lg:gap-3 lg:px-4 lg:py-2.5">
      <p className="min-w-0 text-[10px] leading-snug text-fg/75 lg:text-xs">
        ⏱ Time fits each question: easy {secs(ANSWER_TIME.BASE_MS.easy)}, medium {secs(ANSWER_TIME.BASE_MS.medium)}, hard {secs(ANSWER_TIME.BASE_MS.hard)}, plus reading time for long code.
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
        <SegmentTabs
          label="Question level"
          value={difficulty ?? 'auto'}
          onChange={pickLevel}
          items={LEVEL_LOOK.map((l) => {
            const ok = canPlay(countsNow, l.id);
            return { id: l.id ?? 'auto', label: l.name, hue: l.hue, disabled: !ok, title: ok ? l.blurb : `Not enough ${l.name.toLowerCase()} questions in ${topic ? topic.title : name} yet` };
          })}
        />
      }
      footer={footer}
    >
      <div className="mb-2 flex items-baseline gap-2">
        <h2 className="font-display text-sm font-bold uppercase tracking-[0.25em] lg:text-base" style={{ color: look.hue }}>
          Pick a topic
        </h2>
        <span className="text-[11px] text-muted">{levelLook(difficulty).blurb}</span>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 lg:gap-3" role="radiogroup" aria-label={`${name} topics`}>
        <TopicCard
          title="Mix"
          sub={`Every ${name} topic`}
          icon="🎲"
          counts={here?.counts}
          level={difficulty}
          on={!topic}
          hue={look.hue}
          index={0}
          onPick={() => pickTopic(null)}
        />
        {topics.map((t, i) => (
          <TopicCard key={t.key} title={t.title} counts={t.counts} level={difficulty} on={topic?.key === t.key} hue={look.hue} index={i + 1} onPick={() => pickTopic(t.key)} />
        ))}
      </div>
    </GameScreen>
  );
}

/** A topic: its name, how many questions each level has, and whether it can be played at the picked level. */
function TopicCard({ title, sub = null, icon = null, counts, level, on, hue, index, onPick }) {
  const calm = useReducedMotion();
  const ok = canPlay(counts, level);
  return (
    <motion.button
      type="button"
      role="radio"
      aria-checked={on}
      disabled={!ok}
      onClick={onPick}
      initial={calm ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index, 12) * 0.025 }}
      className="clip-corner-sm relative flex min-h-[72px] flex-col justify-between border-2 bg-panel/90 p-2 text-left transition-colors hover:brightness-125 disabled:cursor-not-allowed disabled:opacity-40 lg:min-h-[96px] lg:p-3"
      style={{ borderColor: on ? hue : 'var(--color-line)', boxShadow: on ? `0 0 18px -6px ${hue}` : 'none', background: on ? `linear-gradient(150deg, ${hue}33, transparent 70%)` : undefined }}
    >
      {on && (
        <span className="absolute right-1.5 top-1.5 grid size-5 place-items-center text-xs font-black text-ink" style={{ background: hue }}>
          ✓
        </span>
      )}
      <span className="pr-6">
        <span className="block font-display text-sm font-bold uppercase leading-tight tracking-wide lg:text-base">
          {icon && <span className="mr-1">{icon}</span>}
          {title}
        </span>
        {sub && <span className="block text-[10px] text-muted">{sub}</span>}
      </span>
      <span className="mt-1.5 flex gap-1.5 font-mono text-[10px] lg:text-[11px]">
        {LEVEL_LOOK.filter((l) => l.id).map((l) => (
          <span key={l.id} title={`${counts?.[l.id] ?? 0} ${l.name.toLowerCase()} questions`} className={(counts?.[l.id] ?? 0) === 0 ? 'opacity-30' : ''} style={{ color: l.hue }}>
            {l.name[0]} {counts?.[l.id] ?? 0}
          </span>
        ))}
        {!ok && <span className="ml-auto text-muted">too few</span>}
      </span>
    </motion.button>
  );
}
