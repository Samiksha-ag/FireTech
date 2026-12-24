import { ABILITIES, LOADOUT_SIZE, unlockedAbilities } from '@firetech/shared/constants';
import { abilityHint, toggleLoadout } from './abilityText.js';

/** Knowledge Abilities to bring to casual matches: up to two, unlocked by passing chapters in practice. */
export default function AbilityPicker({ profile, arena, arenaName, onChange }) {
  const chapters = profile?.chapters ?? [];
  const loadout = profile?.loadout ?? [];
  const unlocked = unlockedAbilities(chapters, arena);

  return (
    <section className="mt-6" aria-label="Abilities">
      <h2 className="text-xs font-bold uppercase tracking-widest text-muted">
        Abilities <span className="normal-case tracking-normal">· pick up to {LOADOUT_SIZE}, each once a match (casual only)</span>
      </h2>
      <div className="mt-2 grid gap-2 sm:grid-cols-3">
        {ABILITIES.map((a) => {
          const on = loadout.includes(a.id);
          const open = unlocked.includes(a.id);
          return (
            <button
              key={a.id}
              type="button"
              aria-pressed={on}
              disabled={!open && !on}
              onClick={() => onChange(toggleLoadout(loadout, a.id))}
              className={`clip-corner-sm border-2 px-2.5 py-2 text-left disabled:opacity-45 ${on ? 'border-accent bg-accent/10' : 'border-line bg-panel'}`}
            >
              <div className="font-display text-sm font-bold uppercase tracking-wider">
                {open ? a.icon : '🔒'} {a.name}
                {on && !open && <span className="ml-1 text-[10px] text-warn">· not here yet</span>}
              </div>
              <div className="text-[11px] leading-tight text-muted">{abilityHint(a, chapters, arena, arenaName)}</div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
