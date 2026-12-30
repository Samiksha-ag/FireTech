import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import AuthScreen from '../features/auth/AuthScreen.jsx';
import HomeScreen from '../features/home/HomeScreen.jsx';
import AccountSettings from '../features/account/AccountSettings.jsx';
import ArenaScreen from '../features/arena/ArenaScreen.jsx';
import ResultScreen from '../features/results/ResultScreen.jsx';
import FriendsDock from '../features/friends/FriendsPanel.jsx';
import RotateGate from '../components/RotateGate.jsx';
import UpdateBanner from '../components/UpdateBanner.jsx';
import PartyInvite from '../features/party/PartyInvite.jsx';
import RoomInvite from '../features/room/RoomInvite.jsx';
import ChatPanel from '../features/chat/ChatPanel.jsx';
import CupInvite from '../features/cup/CupInvite.jsx';
import CupScreen from '../features/cup/CupScreen.jsx';
import NotesScreen from '../features/notes/NotesScreen.jsx';
import PlacementScreen from '../features/placement/PlacementScreen.jsx';
import SkillsScreen from '../features/skills/SkillsScreen.jsx';
import PracticeScreen from '../features/practice/PracticeScreen.jsx';
import TracksScreen from '../features/tracks/TracksScreen.jsx';
import LeaderboardScreen from '../features/leaderboard/LeaderboardScreen.jsx';
import CampusScreen from '../features/campus/CampusScreen.jsx';
import SkillCardScreen from '../features/skillcard/SkillCardScreen.jsx';
import CommunityScreen from '../features/community/CommunityScreen.jsx';
import ProfileModal from '../features/leaderboard/ProfileModal.jsx';
import TrainingScreen from '../features/training/TrainingScreen.jsx';
import FriendsScreen from '../features/friends/FriendsScreen.jsx';
import { useMatchState } from '../realtime/useMatchState.js';
import { loadIdentity, clearIdentity } from '../lib/identity.js';
import { resume, signOut } from '../lib/session.js';
import { DEFAULT_CHARACTER_ID } from '@firetech/shared/constants';
import { useRoute } from '../lib/useRoute.js';
import { loadSetup, saveSetup, loadLanguages } from '../lib/preferences.js';
import { matchChoice } from '../features/home/matchChoice.js';
import { partyCapacity, modeForInvite } from '../features/home/lobbyText.js';
import { takeJoinCode } from '../lib/partyLink.js';
import ModesScreen from '../features/modes/ModesScreen.jsx';
import TopicScreen from '../features/modes/TopicScreen.jsx';
import { arenaPage, arenaOfPage } from '../lib/routes.js';
import CharacterScreen from '../features/home/CharacterScreen.jsx';
import StoreScreen from '../features/store/StoreScreen.jsx';
import MissionsScreen from '../features/missions/MissionsScreen.jsx';
import RoomScreen from '../features/room/RoomScreen.jsx';
import MailScreen from '../features/mail/MailScreen.jsx';
import PassScreen from '../features/pass/PassScreen.jsx';
import { takeRoomCode } from '../lib/roomLink.js';
import LearnScreen from '../features/home/LearnScreen.jsx';
import EventsScreen from '../features/showdown/EventsScreen.jsx';

const SESSION_ENDED = { message: 'Your session has ended. Please sign in again.' };
const ACCOUNT_DELETED = { message: 'Your account was deleted. Thanks for playing FireTech.' };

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
  return (
    <Game
      key={identity.uid}
      identity={identity}
      onSignOut={() => leave()}
      onDeleted={() => leave(ACCOUNT_DELETED)}
      onAuthLost={(message) => leave(message ? { message } : SESSION_ENDED)}
    />
  );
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

function Game({ identity, onSignOut, onDeleted, onAuthLost }) {
  const { state, actions } = useMatchState(identity, { onAuthLost });
  const { screen } = state;
  // Pages beside the main flow, each at its own address. A search or a match always takes over.
  const { page, go: setPage, back } = useRoute();
  // The lobby's match setup (arena, mode, character), shared by the lobby and the Modes and Characters pages.
  const [setup, setSetup] = useState(loadSetup);
  const changeSetup = useCallback((patch) => {
    setSetup((current) => {
      const next = { ...current, ...patch };
      saveSetup(next);
      return next;
    });
  }, []);
  // A page opened straight from its address waits for the connection (the profile) before it asks for its data.
  const pageWaiting = page !== 'home' && screen === 'home' && !state.profile;
  const onPage = page !== 'home' && screen === 'home' && !pageWaiting;
  // Seats in the mode you'd play next: who the friends list and profiles can invite.
  const nextMode = matchChoice({ setup, profile: state.profile, arenas: state.arenas, party: state.party, languages: loadLanguages() }).mode;
  const seats = partyCapacity(nextMode);
  // Inviting a friend from Solo moves the lobby to Duo (a full Duo to Squad), so the invite always has a seat.
  const party = state.party;
  const friendActions = useMemo(
    () => ({
      ...actions,
      inviteToParty(uid) {
        const mode = modeForInvite(nextMode, party);
        if (mode && mode !== nextMode) changeSetup({ mode });
        actions.inviteToParty(uid);
      },
    }),
    [actions, nextMode, party, changeSetup],
  );
  const [accountOpen, setAccountOpen] = useState(false);
  const [storeTab, setStoreTab] = useState('top'); // the Custom Room's "Buy" opens the Store on its Cards tab
  // A cup you just made or joined opens its page.
  const cupId = state.cup?.id ?? null;
  useEffect(() => {
    if (cupId) setPage('cup');
  }, [cupId]);
  // A placement test, started here or still running in another tab, takes the page.
  const placing = Boolean(state.placement);
  useEffect(() => {
    if (placing) setPage('placement');
    else if (page === 'placement') setPage('home', { replace: true }); // refused or closed
  }, [placing]); // eslint-disable-line react-hooks/exhaustive-deps -- only a test starting or ending moves the page
  // Practice too; when it ends, back to the page it was started from.
  const practising = Boolean(state.practice);
  const [practiceFrom, setPracticeFrom] = useState('home');
  useEffect(() => {
    if (practising && page !== 'practice') {
      setPracticeFrom(page);
      setPage('practice');
    } else if (!practising && page === 'practice') setPage(practiceFrom, { replace: true }); // refused or closed
  }, [practising]); // eslint-disable-line react-hooks/exhaustive-deps -- only a session starting or ending moves the page

  // Came in through a party invite link: join once connected (the code is used once).
  const ready = state.connection === 'connected' && Boolean(state.profile);
  useEffect(() => {
    if (!ready) return;
    const code = takeJoinCode();
    if (code) actions.joinParty(code);
    const room = takeRoomCode();
    if (room) {
      actions.joinRoom(room);
      setPage('room');
    }
  }, [ready, actions]); // eslint-disable-line react-hooks/exhaustive-deps -- once, when the game connects

  const lobby = !onPage && !pageWaiting && (screen === 'home' || screen === 'queue');

  return (
    <>
      {pageWaiting && <Splash />}
      {onPage && page === 'leaderboard' && (
        <LeaderboardScreen
          me={state.me}
          profile={state.profile}
          leaderboards={state.leaderboards}
          onLoad={actions.getLeaderboard}
          onOpenProfile={actions.openProfile}
          onBack={back}
        />
      )}
      {onPage && page === 'campus' && <CampusScreen profile={state.profile} campus={state.campus} verify={state.campusVerify} war={state.war} warEntry={state.warEntry} actions={actions} onBack={back} />}
      {onPage && page === 'community' && (
        <CommunityScreen
          profile={state.profile}
          community={state.community}
          review={state.communityReview}
          sending={state.communitySending}
          sentAt={state.communitySentAt ?? null}
          actions={actions}
          onBack={back}
        />
      )}
      {onPage && page === 'skillcard' && <SkillCardScreen profile={state.profile} skillCard={state.skillCard} actions={actions} onBack={back} />}
      {onPage && page === 'notes' && (
        <NotesScreen saved={state.savedNotes} onLoad={actions.getNotes} onBack={back} onRetry={() => actions.startPractice({ kind: 'mistakes' })} />
      )}
      {onPage && page === 'skills' && (
        <SkillsScreen
          skills={state.skills}
          profile={state.profile}
          onLoad={actions.getSkills}
          onBack={back}
          onOpenNotes={() => setPage('notes')}
          onPractise={actions.startPractice}
        />
      )}
      {onPage && page === 'tracks' && (
        <TracksScreen
          me={state.me}
          profile={state.profile}
          arenas={state.arenas}
          onChoose={actions.chooseTrack}
          onPractise={state.party ? null : actions.startPractice}
          onPlacement={state.party ? null : actions.startPlacement}
          onBack={back}
        />
      )}
      {onPage && page === 'practice' && <PracticeScreen practice={state.practice} actions={actions} onClose={() => setPage(practiceFrom)} />}
      {onPage && page === 'placement' && <PlacementScreen placement={state.placement} actions={actions} onClose={back} />}
      {onPage && page === 'cup' && (
        <CupScreen
          me={state.me}
          cup={state.cup}
          friends={state.friends}
          arenas={state.arenas}
          profile={state.profile}
          defaultArena={state.lastQueue?.arena}
          defaultLanguage={state.lastQueue?.language}
          actions={actions}
          onBack={back}
        />
      )}
      {onPage && page === 'modes' && (
        <ModesScreen me={state.me} profile={state.profile} arenas={state.arenas} party={state.party} setup={setup} onSetup={changeSetup} onSetLoadout={actions.setLoadout} onRoom={() => setPage('room')} onPractice={() => setPage('learn')} onTraining={() => setPage('training')} onOpenArena={(id) => setPage(arenaPage(id))} onClose={back} />
      )}
      {onPage && arenaOfPage(page) && (
        <TopicScreen
          arenaId={arenaOfPage(page)}
          me={state.me}
          profile={state.profile}
          arenas={state.arenas}
          party={state.party}
          setup={setup}
          onSetup={changeSetup}
          onConfirm={() => setPage('home')}
          onClose={back}
        />
      )}
      {onPage && page === 'character' && (
        <CharacterScreen
          me={state.me}
          profile={state.profile}
          selected={setup.characterId ?? state.profile?.characterId ?? DEFAULT_CHARACTER_ID}
          onSelect={(characterId) => changeSetup({ characterId })}
          onClose={back}
        />
      )}
      {onPage && page === 'store' && (
        <StoreScreen
          key={storeTab}
          me={state.me}
          profile={state.profile}
          characterId={setup.characterId ?? state.profile?.characterId ?? DEFAULT_CHARACTER_ID}
          onBuy={actions.buyItem}
          onWear={actions.setOutfit}
          onPass={() => setPage('pass')}
          onBuyCards={actions.buyRoomCards}
          startTab={storeTab}
          onClose={() => {
            setStoreTab('top');
            back();
          }}
        />
      )}
      {onPage && page === 'pass' && (
        <PassScreen
          me={state.me}
          profile={state.profile}
          characterId={setup.characterId ?? state.profile?.characterId ?? DEFAULT_CHARACTER_ID}
          pass={state.pass}
          onClaim={actions.claimPass}
          onPlay={back}
          onClose={back}
        />
      )}
      {onPage && page === 'mail' && <MailScreen me={state.me} profile={state.profile} mail={state.mail} actions={actions} onClose={back} />}
      {onPage && page === 'room' && (
        <RoomScreen
          me={state.me}
          profile={state.profile}
          room={state.room}
          arenas={state.arenas}
          setup={setup}
          actions={actions}
          friends={state.friends}
          recent={state.recent}
          onStore={() => {
            setStoreTab('cards');
            setPage('store');
          }}
          onClose={back}
        />
      )}
      {onPage && page === 'missions' && (
        <MissionsScreen me={state.me} profile={state.profile} missions={state.missions} onGet={actions.getMissions} onClaim={actions.claimReward} onPlay={back} onClose={back} />
      )}
      {onPage && page === 'friends' && (
        <FriendsScreen me={state.me} profile={state.profile} friends={state.friends} blocked={state.blocked} recent={state.recent} search={state.friendSearch} party={state.party} actions={friendActions} onClose={back} />
      )}
      {onPage && page === 'training' && <TrainingScreen me={state.me} profile={state.profile} arena={setup.arena} onClose={back} />}
      {onPage && page === 'learn' && (
        <LearnScreen
          me={state.me}
          profile={state.profile}
          arenas={state.arenas}
          party={state.party}
          setup={setup}
          onSetup={changeSetup}
          onPlacement={actions.startPlacement}
          onOpenSkills={() => setPage('skills')}
          onPractise={actions.startPractice}
          onOpenTracks={() => setPage('tracks')}
          onChooseTrack={actions.chooseTrack}
          onClose={back}
        />
      )}
      {onPage && page === 'events' && (
        <EventsScreen
          me={state.me}
          profile={state.profile}
          characterId={setup.characterId ?? state.profile?.characterId}
          showdown={state.showdown}
          showdownEntry={state.showdownEntry}
          onJoinShowdown={actions.joinShowdown}
          onLeaveShowdown={actions.leaveShowdown}
          cup={state.cup}
          onOpenCup={() => setPage('cup')}
          onClose={back}
        />
      )}
      {lobby && (
        <HomeScreen
          me={state.me}
          profile={state.profile}
          arenas={state.arenas}
          online={state.online}
          showdown={state.showdown}
          showdownEntry={state.showdownEntry}
          screen={screen}
          queue={state.queue}
          party={state.party}
          onLeaveParty={actions.leaveParty}
          onLeaveGroup={() => {
            if (state.party) actions.leaveParty();
            changeSetup({ mode: 'solo' });
          }}
          partyChat={state.party?.members.length > 1 ? <ChatPanel channel="party" state={state} actions={actions} level={state.profile?.level.level ?? 0} className="bg-panel/95 backdrop-blur" /> : null}
          setup={setup}
          onOpen={setPage}
          voiceEngine={actions.voice}
          voice={state.voice}
          onOpenProfile={actions.openProfile}
          friends={state.friends}
          friendsSide={{ blocked: state.blocked, recent: state.recent, search: state.friendSearch, actions: friendActions }}
          onAddFriend={actions.requestFriend}
          onKick={actions.kickFromParty}
          onPromote={actions.promoteInParty}
          chatLast={state.chat.party.at(-1) ?? null}
          onReady={actions.setPartyReady}
          emotes={state.emotes}
          room={state.room}
          mail={state.mail}
          pass={state.pass}
          onEmote={actions.playEmote}
          missions={state.missions}
          onClaimReward={actions.claimReward}
          warOpen={state.war?.phase === 'open' && Boolean(state.profile?.campus)}
          cup={state.cup}
          onQueue={actions.joinQueue}
          onLeaveQueue={actions.leaveQueue}
          onSignOut={onSignOut}
          onOpenAccount={identity.kind === 'account' ? () => setAccountOpen(true) : null}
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
          reported={state.reported}
          matchId={state.match?.matchId}
          liked={state.liked.matchId === state.match?.matchId ? state.liked.uids : []}
          onLike={state.match && !state.match.custom ? (uid) => actions.likePlayer(state.match.matchId, uid) : null}
          onHome={actions.goHome}
          playAgainLabel={state.room ? 'Back to room' : state.cup && state.cup.status !== 'complete' ? 'Back to cup' : state.match?.showdown ? 'See the Showdown board' : null}
          onPlayAgain={() => {
            actions.goHome();
            if (state.room) return setPage('room'); // the same group, ready to go again
            if (state.match?.showdown) return; // the board is on the home screen
            if (state.cup && state.cup.status !== 'complete') return setPage('cup'); // the next duel opens by itself
            // In a party only the leader starts the search; the others follow automatically.
            const follower = state.party && state.party.leader !== state.me.uid;
            if (state.lastQueue && !follower) actions.joinQueue(state.lastQueue);
          }}
        />
      )}
      {/* Phones and tablets play sideways: held upright, this asks to turn. */}
      <RotateGate />
      {/* A deploy while this tab was open: offers a refresh, never during a round. */}
      <UpdateBanner hidden={screen === 'match'} />
      {/* Friends slide in from the right, never over a round in play. The lobby has its own Friends button; results get a corner one. */}
      {screen !== 'match' && <FriendsDock launcher={screen === 'end'} room={seats} me={state.me} friends={state.friends} blocked={state.blocked} recent={state.recent} search={state.friendSearch} party={state.party} actions={friendActions} />}
      {screen !== 'match' && <PartyInvite invites={state.partyInvites} onRespond={actions.respondParty} />}
      {screen !== 'match' && (
        <RoomInvite
          invites={state.roomInvites}
          onRespond={(code, accept) => {
            actions.respondRoomInvite(code, accept);
            if (accept && screen === 'home') setPage('room');
          }}
        />
      )}
      {screen !== 'match' && <CupInvite invites={state.cupInvites} onRespond={actions.respondCup} />}
      {screen !== 'match' && <ProfileModal
          view={state.profileView}
          me={state.me}
          friends={state.friends}
          blocked={state.blocked}
          reported={state.reported}
          party={state.party}
          room={seats}
          actions={friendActions}
          onGo={(to) => {
            actions.closeProfile();
            if (screen === 'home') setPage(to);
          }}
        />}
      <AccountSettings open={accountOpen && screen !== 'match'} me={state.me} onClose={() => setAccountOpen(false)} onDeleted={onDeleted} />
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
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -16 }}
          className={`clip-corner-sm fixed inset-x-3 top-3 z-50 mx-auto max-w-md border bg-panel-2 px-4 py-3 text-sm shadow-xl ${
            toast.kind === 'info' ? 'border-accent/60' : 'border-danger/60'
          }`}
        >
          {toast.message}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
