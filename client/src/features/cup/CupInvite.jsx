import { AnimatePresence, motion } from 'framer-motion';
import { ARENAS, CUP_MAX_PLAYERS } from '@firetech/shared/constants';
import CharacterAvatar from '../../components/CharacterAvatar.jsx';
import { useNow } from '../../lib/useNow.js';

/** A friend's Friends Cup invite, at the top of the screen until answered or expired. */
export default function CupInvite({ invites, onRespond }) {
  const now = useNow(500);
  const invite = [...invites].reverse().find((i) => i.expiresAt > now);
  const seconds = invite ? Math.ceil((invite.expiresAt - now) / 1000) : 0;
  const arena = invite && ARENAS.find((a) => a.id === invite.arena)?.name.replace(' Arena', '');

  return (
    <AnimatePresence>
      {invite && (
        <motion.div
          key={invite.cupId}
          role="alertdialog"
          aria-label="Cup invite"
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -16 }}
          className="clip-corner fixed inset-x-3 top-24 z-50 mx-auto flex max-w-md items-center gap-3 border-2 border-warn bg-panel-2 p-3 shadow-xl"
        >
          <div className="overflow-hidden border border-line">
            <CharacterAvatar characterId={invite.from.characterId} size={44} />
          </div>
          <div className="min-w-0 flex-1 text-sm">
            <div>
              <span className="font-bold">{invite.from.username}</span> invited you to a Friends Cup ⚔
            </div>
            <div className="font-mono text-[11px] text-muted">
              {arena} · {invite.size}/{CUP_MAX_PLAYERS} in · {seconds}s
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <button type="button" onClick={() => onRespond(invite.cupId, true)} className="clip-corner-sm bg-warn px-3 py-1 font-display text-xs font-bold uppercase text-ink">
              Join
            </button>
            <button type="button" onClick={() => onRespond(invite.cupId, false)} className="px-2 text-[11px] text-muted hover:text-fg">
              Decline
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
