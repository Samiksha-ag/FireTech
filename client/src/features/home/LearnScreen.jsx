import { useState } from 'react';
import { ARENAS, CURRICULUM } from '@firetech/shared/constants';
import GameScreen from '../../components/GameScreen.jsx';
import LearningPath from './LearningPath.jsx';
import TrackCard from './TrackCard.jsx';
import { matchChoice } from './matchChoice.js';
import { arenaLook } from '../modes/arenaLook.js';
import { loadLanguages } from '../../lib/preferences.js';

const TABS = [
  { id: 'path', label: 'Path', icon: '🧭' },
  { id: 'tracks', label: 'Tracks', icon: '🎯' },
];

/** Learning: chapters of the arena you picked (switch arenas on top), and your learning tracks. */
export default function LearnScreen({ me, profile, arenas, party, setup, onSetup, onPlacement = null, onOpenSkills = null, onPractise = null, onOpenTracks = null, onClose }) {
  const [tab, setTab] = useState('path');
  const choice = matchChoice({ setup, profile, arenas, party, languages: loadLanguages() });
  const { arena, language } = choice;
  const solo = !party;

  return (
    <GameScreen title="Learn" icon="📚" me={me} profile={profile} characterId={choice.characterId} onClose={onClose} tabs={TABS} tab={tab} onTab={setTab}>
      {tab === 'path' ? (
        <>
          <div className="flex gap-1.5 overflow-x-auto pb-1" role="radiogroup" aria-label="Arena">
            {ARENAS.map((a) => {
              const look = arenaLook(a.id);
              const on = a.id === arena;
              return (
                <button
                  key={a.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => onSetup({ arena: a.id })}
                  className="clip-corner-sm shrink-0 border px-2.5 py-1 font-display text-xs font-bold uppercase tracking-wider lg:text-sm"
                  style={on ? { background: look.hue, borderColor: look.hue, color: '#0d0d10' } : { borderColor: `${look.hue}66`, color: look.hue, background: '#0d0d10aa' }}
                >
                  {look.icon} {a.name.replace(' Arena', '')}
                </button>
              );
            })}
          </div>
          <div className="clip-corner mt-2 border border-line bg-panel/85 p-3 lg:p-5">
            <LearningPath
              arena={arena}
              level={choice.levelIn(arena)}
              realLevel={choice.level}
              placement={profile?.placements?.[arena] ?? null}
              onPlacement={onPlacement && choice.isOpen(arena) && solo && CURRICULUM[arena]?.length ? () => onPlacement({ arena, language }) : null}
              onOpenSkills={onOpenSkills}
              onPractise={onPractise && solo ? (chapter) => onPractise({ kind: 'chapter', arena, chapter, language }) : null}
            />
          </div>
        </>
      ) : (
        <div className="clip-corner border border-line bg-panel/85 p-3 lg:p-5">
          {profile && onOpenTracks ? (
            <TrackCard profile={profile} arenas={arenas} onOpen={onOpenTracks} onPractise={onPractise && solo ? onPractise : null} />
          ) : (
            <p className="text-sm text-muted">Loading…</p>
          )}
        </div>
      )}
    </GameScreen>
  );
}
