import { AnimatePresence, motion } from 'framer-motion';
import { ARENAS, roomFormatById } from '@firetech/shared/constants';
import CharacterAvatar from '../../components/CharacterAvatar.jsx';
import { useNow } from '../../lib/useNow.js';
import { arenaLook } from '../modes/arenaLook.js';

/** Someone asked you into their Custom Room: at the top of the screen until answered or expired. */
export default function RoomInvite({ invites, onRespond }) {
  const now = useNow(500);
  const invite = [...invites].reverse().find((i) => i.expiresAt > now);
  const seconds = invite ? Math.ceil((invite.expiresAt - now) / 1000) : 0;
  const look = invite ? arenaLook(invite.arena) : null;

  return (
    <AnimatePresence>
      {invite && (
        <motion.div
          key={invite.code}
          role="alertdialog"
          aria-label="Room invite"
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -16 }}
          className="clip-corner fixed inset-x-3 top-3 z-50 mx-auto flex max-w-md items-center gap-3 border-2 border-accent bg-panel-2 p-3 shadow-xl"
          style={{ boxShadow: '0 0 28px -6px #ffb400' }}
        >
          <div className="overflow-hidden border border-line">
            <CharacterAvatar characterId={invite.from.characterId} size={44} />
          </div>
          <div className="min-w-0 flex-1 text-sm">
            <div>
              <span className="font-bold">{invite.from.username}</span> invited you to a 🔑 Custom Room
            </div>
            <div className="truncate font-mono text-[11px] text-muted">
              <span style={{ color: look.hue }}>{ARENAS.find((a) => a.id === invite.arena)?.name.replace(' Arena', '') ?? invite.arena}</span> · {roomFormatById(invite.format)?.name ?? invite.format} · {invite.players}/
              {invite.max} in · {seconds}s
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <button type="button" onClick={() => onRespond(invite.code, true)} className="clip-corner-sm bg-accent px-3 py-1 font-display text-xs font-bold uppercase text-ink">
              Join
            </button>
            <button type="button" onClick={() => onRespond(invite.code, false)} className="px-2 text-[11px] text-muted hover:text-fg">
              Decline
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
