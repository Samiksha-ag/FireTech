import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { LoginCalendar } from './MissionsScreen.jsx';

const SEEN_KEY = 'firetech.loginPopup';

function seenToday(day) {
  try {
    return localStorage.getItem(SEEN_KEY) === day;
  } catch {
    return false;
  }
}

/**
 * The first lobby visit of a day: today's login reward, front and centre.
 * Shown once a day (closing it is remembered); the reward also waits on the Missions page.
 */
export default function LoginPopup({ missions, onClaim }) {
  const [closed, setClosed] = useState(false);
  const login = missions?.login;
  const open = Boolean(login && !login.claimedToday && !closed && !seenToday(missions.day));

  const close = () => {
    try {
      localStorage.setItem(SEEN_KEY, missions.day);
    } catch {
      // private mode: it just shows again next time
    }
    setClosed(true);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 grid place-items-center bg-ink/80 p-3 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.section
            role="dialog"
            aria-modal="true"
            aria-label="Daily login reward"
            initial={{ scale: 0.9, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0 }}
            className="clip-corner relative w-full max-w-3xl border-2 border-accent bg-panel p-3 shadow-[0_0_60px_-10px] shadow-orange-500 lg:p-6"
          >
            <button type="button" onClick={close} aria-label="Close" className="absolute right-2 top-2 grid size-8 place-items-center border border-line text-lg hover:border-danger hover:text-danger">
              ✕
            </button>
            <p className="font-display text-xs font-bold uppercase tracking-[0.3em] text-cyan">Welcome back</p>
            <h2 className="font-display text-2xl font-bold uppercase tracking-wide lg:text-4xl">
              Day {login.streak} reward: <span className="text-accent">◆ {login.coins}</span>
            </h2>
            <p className="mb-3 text-xs text-fg/75 lg:text-sm">Come back every day for a bigger reward. Day 7 is the big chest.</p>
            <LoginCalendar
              login={login}
              onClaim={() => {
                onClaim('login');
                close();
              }}
            />
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
