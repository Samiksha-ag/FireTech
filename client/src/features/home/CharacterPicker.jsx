import { CHARACTERS } from '@firetech/shared/constants';
import CharacterAvatar from '../../components/CharacterAvatar.jsx';

/** Cosmetic only. Locked characters show the level that unlocks them. */
export default function CharacterPicker({ level, selected, onSelect }) {
  return (
    <section className="mt-6">
      <h2 className="text-xs font-bold uppercase tracking-widest text-muted">Character</h2>
      <div className="-mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-8 sm:px-0" role="radiogroup">
        {CHARACTERS.map((c) => {
          const locked = c.unlockLevel > level;
          const active = c.id === selected;
          return (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={locked}
              onClick={() => onSelect(c.id)}
              className={`clip-corner-sm relative w-[72px] shrink-0 border-2 bg-panel sm:w-auto ${
                active ? 'border-accent' : 'border-line'
              } disabled:cursor-not-allowed`}
              style={active ? { borderColor: c.primary, boxShadow: `0 0 16px ${c.primary}55` } : undefined}
              title={locked ? `${c.name} — unlocks at level ${c.unlockLevel}` : `${c.name} — ${c.title}`}
            >
              <CharacterAvatar characterId={c.id} size={68} locked={locked} className="mx-auto block h-auto w-full" />
              <div className={`truncate px-1 py-1 text-center text-[11px] font-bold uppercase ${locked ? 'text-muted' : ''}`}>
                {c.name}
              </div>
              {locked && (
                <span className="absolute inset-x-0 top-1/3 text-center font-mono text-[10px] font-black text-fg">
                  🔒 LV {c.unlockLevel}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
