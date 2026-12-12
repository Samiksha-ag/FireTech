import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import DevLogin from '../features/auth/DevLogin.jsx';
import HomeScreen from '../features/home/HomeScreen.jsx';
import ArenaScreen from '../features/arena/ArenaScreen.jsx';
import ResultScreen from '../features/results/ResultScreen.jsx';
import { useMatchState } from '../realtime/useMatchState.js';
import { loadIdentity, clearIdentity } from '../lib/identity.js';

export default function App() {
  const [identity, setIdentity] = useState(loadIdentity);
  if (!identity) return <DevLogin onSignIn={setIdentity} />;
  return (
    <Game
      key={identity.uid}
      identity={identity}
      onSignOut={() => {
        clearIdentity();
        setIdentity(null);
      }}
    />
  );
}

function Game({ identity, onSignOut }) {
  const { state, actions } = useMatchState(identity);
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
          notes={state.notes}
          onHome={actions.goHome}
          onPlayAgain={() => {
            actions.goHome();
            if (state.lastQueue) actions.joinQueue(state.lastQueue);
          }}
        />
      )}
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
          role="alert"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          className="clip-corner-sm fixed inset-x-3 bottom-4 mx-auto max-w-md border border-danger/60 bg-panel-2 px-4 py-3 text-sm"
        >
          {toast.message}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
