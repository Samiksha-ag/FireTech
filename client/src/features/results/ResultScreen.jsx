import { motion } from 'framer-motion';

export default function ResultScreen({ me, end, onPlayAgain, onHome }) {
  if (end.void) {
    return (
      <main className="mx-auto max-w-md px-4 pt-16 text-center">
        <h1 className="text-3xl font-black uppercase tracking-wider">Match voided</h1>
        <p className="mt-2 text-muted">Everyone disconnected. No rating change.</p>
        <button type="button" onClick={onHome} className="clip-corner mt-8 w-full bg-accent py-3 font-black uppercase text-ink">
          Home
        </button>
      </main>
    );
  }

  const { you, placements } = end;
  const won = you.placement === 1;
  const ratingDelta = you.ratingAfter - you.ratingBefore;

  return (
    <main className="mx-auto max-w-md px-4 pb-10 pt-10">
      <motion.section
        initial={{ opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.35 }}
        className="text-center"
      >
        <p className="text-xs font-bold uppercase tracking-widest text-muted">{won ? 'Last one standing' : 'Match over'}</p>
        <h1 className={`mt-1 text-5xl font-black uppercase tracking-wider ${won ? 'text-accent' : ''}`}>
          {won ? 'Victory' : `#${you.placement}`}
        </h1>
        <p className="mt-1 text-sm text-muted">of {placements.length}</p>
      </motion.section>

      <dl className="mt-6 grid grid-cols-3 gap-2 text-center">
        <Stat label="XP" value={`+${you.xp}`} />
        <Stat label="Coins" value={`+${you.coins}`} />
        <Stat label="Rating" value={ratingDelta === 0 ? '±0' : ratingDelta > 0 ? `+${ratingDelta}` : `${ratingDelta}`} />
      </dl>
      {ratingDelta === 0 && <p className="mt-2 text-center text-xs text-muted">Casual and bot matches never change rating.</p>}

      <ol className="mt-6 space-y-1.5">
        {placements.map((p, i) => (
          <motion.li
            key={p.uid}
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.25 + i * 0.05 }}
            className={`clip-corner-sm flex items-center gap-3 border px-3 py-2 text-sm ${
              p.uid === me.uid ? 'border-accent bg-accent/10' : 'border-line bg-panel'
            }`}
          >
            <span className="w-6 font-mono font-bold tabular-nums">#{p.placement}</span>
            <span className="flex-1 truncate font-semibold">
              {p.username}
              {p.isBot && <span className="ml-2 border border-line px-1 text-[10px] uppercase text-muted">bot</span>}
            </span>
            <span className="font-mono tabular-nums text-muted">{p.score} pts</span>
          </motion.li>
        ))}
      </ol>

      <div className="mt-8 grid grid-cols-2 gap-2">
        <button type="button" onClick={onHome} className="clip-corner-sm border border-line py-3 font-bold uppercase">
          Home
        </button>
        <button type="button" onClick={onPlayAgain} className="clip-corner-sm bg-accent py-3 font-black uppercase text-ink">
          Play again
        </button>
      </div>
    </main>
  );
}

function Stat({ label, value }) {
  return (
    <div className="clip-corner-sm border border-line bg-panel py-3">
      <dt className="text-[10px] font-bold uppercase tracking-widest text-muted">{label}</dt>
      <dd className="mt-0.5 font-mono text-lg font-bold tabular-nums">{value}</dd>
    </div>
  );
}
