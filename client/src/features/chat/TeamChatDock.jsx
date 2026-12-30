import { useState } from 'react';
import ChatPanel from './ChatPanel.jsx';
import { unreadCount } from './chatText.js';

/**
 * In a Duo or Squad match: a chat button with an unread count and a dot while
 * you are in voice, that opens the team chat. `inline`: it sits where it is put
 * (the match's left column, under the players) and the chat opens above it.
 */
export default function TeamChatDock({ state, actions, level, questionOpen, inline = false }) {
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(0);
  const lines = state.chat.team;
  const lastId = lines.at(-1)?.id ?? 0;
  const unread = open ? 0 : unreadCount(lines, seen, state.me.uid);
  const inVoice = state.voice.channel === 'team' && state.voice.peers.some((p) => p.uid === state.me.uid);

  function toggle() {
    setOpen(!open);
    setSeen(lastId);
  }

  return (
    <div className={inline ? 'relative z-30 shrink-0' : 'fixed bottom-3 right-3 z-30 flex flex-col items-end gap-2'}>
      {open && (
        <div className={inline ? 'absolute bottom-full left-0 mb-1.5' : ''}>
        <ChatPanel
          channel="team"
          state={state}
          actions={actions}
          level={level}
          questionOpen={questionOpen}
          matchId={state.match?.matchId ?? null}
          className="w-[min(22rem,calc(100vw-1.5rem))] shadow-2xl"
        />
        </div>
      )}
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        className={`clip-corner-sm relative border border-accent/60 bg-panel px-3 py-2 font-display text-sm font-bold uppercase tracking-wider text-accent shadow-lg hover:bg-accent/10 ${inline ? 'flex w-full items-center justify-center gap-1 py-1.5 short:py-1 lg:py-2.5' : ''}`}
      >
        💬 Team{inVoice && <span className="ml-1 text-success" aria-label="in voice">●</span>}
        {unread > 0 && <span className="absolute -right-1.5 -top-1.5 min-w-5 rounded-full bg-danger px-1 text-center text-[11px] text-white">{unread}</span>}
      </button>
    </div>
  );
}
