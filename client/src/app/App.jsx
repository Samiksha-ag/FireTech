import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import AuthScreen from '../features/auth/AuthScreen.jsx';
import HomeScreen from '../features/home/HomeScreen.jsx';
import ArenaScreen from '../features/arena/ArenaScreen.jsx';
import ResultScreen from '../features/results/ResultScreen.jsx';
import FriendsDock from '../features/friends/FriendsPanel.jsx';
import { useMatchState } from '../realtime/useMatchState.js';
import { loadIdentity, clearIdentity } from '../lib/identity.js';
import { resume, signOut } from '../lib/session.js';

const SESSION_ENDED = { message: 'Your session has ended. Please sign in again.' };

export default function App() {
  // undefined while checking the session cookie; null when signed out.
  const [identity, setIdentity] = useState(() => loadIdentity() ?? undefined);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    if (identity !== undefined) return;
    resume()
      .then((id) => setIdentity(id))
      .catch((err) => {
        setNotice({ message: err.message });
        setIdentity(null);
      });
  }, [identity]);

  const leave = useCallback(async (why) => {
    clearIdentity();
    await signOut();
    setNotice(why ?? null);
    setIdentity(null);
  }, []);

  if (identity === undefined) return <Splash />;
  if (!identity) {
    return (
      <AuthScreen
        notice={notice}
        onSignedIn={(id) => {
          setNotice(null);
          setIdentity(id);
        }}
      />
    );
  }
  return <Game key={identity.uid} identity={identity} onSignOut={() => leave()} onAuthLost={() => leave(SESSION_ENDED)} />;
}

function Splash() {
  return (
    <main className="grid min-h-screen place-items-center" aria-busy="true">
      <p className="text-2xl font-display font-bold uppercase tracking-wider">
        Fire<span className="text-accent">Tech</span>
      </p>
    </main>
  );
}

function Game({ identity, onSignOut, onAuthLost }) {
  const { state, actions } = useMatchState(identity, { onAuthLost });
  const { screen } = state;

  return (
    <>
      {(screen === 'home' || screen === 'queue') && (
        <HomeScreen
          me={state.me}
          profile={state.profile}
          arenas={state.arenas}
          screen={screen}
          queue={state.queue}
          lastQueue={state.lastQueue}
          onQueue={actions.joinQueue}
          onLeaveQueue={actions.leaveQueue}
          onSignOut={onSignOut}
        />
      )}
      {screen === 'match' && state.match && <ArenaScreen state={state} actions={actions} />}
      {screen === 'end' && state.end && (
        <ResultScreen
          me={state.me}
          end={state.end}
          characterId={state.players.find((p) => p.uid === state.me.uid)?.characterId ?? state.profile?.characterId}
          profile={state.profile}
          profileAtStart={state.profileAtStart}
          arena={state.match?.arena}
          notes={state.notes}
          friends={state.friends}
          friendActions={actions}
          onHome={actions.goHome}
          onPlayAgain={() => {
            actions.goHome();
            if (state.lastQueue) actions.joinQueue(state.lastQueue);
          }}
        />
      )}
      {/* Friends live beside the lobby and the results, never over a round in play. */}
      {screen !== 'match' && <FriendsDock me={state.me} friends={state.friends} search={state.friendSearch} actions={actions} />}
      <Toast toast={state.toast} onClear={actions.clearToast} />
    </>
  );
}

function Toast({ toast, onClear }) {
  useEffect(() => {
    if (!toast) return undefined;
    const id = setTimeout(onClear, 4000);
    return () => clearTimeout(id);
  }, [toast, onClear]);

  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          role={toast.kind === 'info' ? 'status' : 'alert'}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          className={`clip-corner-sm fixed inset-x-3 bottom-16 z-50 mx-auto max-w-md border bg-panel-2 px-4 py-3 text-sm xl:bottom-4 ${
            toast.kind === 'info' ? 'border-accent/60' : 'border-danger/60'
          }`}
        >
          {toast.message}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
