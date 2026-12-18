import { MAX_PARTY_SIZE } from '@firetech/shared/constants';
import CharacterAvatar from '../../components/CharacterAvatar.jsx';

/** Your party on the home screen: who is in, who leads, empty seats, and Leave. */
export default function PartyBar({ party, me, onLeave }) {
  const empty = Math.max(0, MAX_PARTY_SIZE - party.members.length);
  return (
    <section className="clip-corner mt-4 border border-success/50 bg-success/5 p-3" aria-label="Your party">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-sm font-bold uppercase tracking-widest text-success">
          Party <span className="font-mono text-xs">{party.members.length}/{MAX_PARTY_SIZE}</span>
        </h2>
        <button type="button" onClick={onLeave} className="text-xs text-muted underline hover:text-danger">
          Leave party
        </button>
      </div>
      <ul className="mt-2 grid grid-cols-4 gap-2">
        {party.members.map((m) => (
          <li key={m.uid} className="text-center">
            <div className={`relative mx-auto w-fit overflow-hidden border-2 ${m.uid === me.uid ? 'border-accent' : 'border-line'}`}>
              <CharacterAvatar characterId={m.characterId} size={52} />
              {m.uid === party.leader && (
                <span className="absolute right-0 top-0 bg-warn px-0.5 text-[9px] font-bold leading-tight text-ink" title="Leader">
                  ★
                </span>
              )}
            </div>
            <div className="mt-0.5 truncate text-[11px] font-semibold">{m.username}</div>
            <div className="font-mono text-[9px] text-muted">LV {m.level}</div>
          </li>
        ))}
        {Array.from({ length: empty }, (_, i) => (
          <li key={`empty-${i}`} className="text-center">
            <div className="mx-auto grid size-[56px] place-items-center border-2 border-dashed border-line text-lg text-muted" aria-hidden>
              +
            </div>
            <div className="mt-0.5 text-[10px] text-muted">{i === 0 && party.invited.length ? 'Invited…' : 'Open'}</div>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[11px] text-muted">
        You land in the same match, but it is still every player for themselves. Invite online friends from the Friends list.
      </p>
    </section>
  );
}
