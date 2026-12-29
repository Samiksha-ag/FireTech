// Owns the socket for the session and turns server events into reducer
// actions. Components get `state` and a small set of actions — never the socket.
import { useEffect, useMemo, useReducer, useRef } from 'react';
import { CLIENT_EVENTS as C, ERROR_CODES as ERR, ERROR_MESSAGES, SERVER_EVENTS as S } from '@firetech/shared/events';
import { createSocket } from './socket.js';
import { VoiceEngine } from './voice.js';
import { matchReducer, initialState } from './matchReducer.js';
import { storedMatch } from '../lib/identity.js';
import { play, soundFor } from '../lib/sound.js';

export function useMatchState(identity, { onAuthLost } = {}) {
  const [state, dispatch] = useReducer(matchReducer, identity, initialState);
  const socketRef = useRef(null);
  const voiceRef = useRef(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const authLostRef = useRef(onAuthLost);
  authLostRef.current = onAuthLost;

  useEffect(() => {
    const socket = createSocket(identity);
    socketRef.current = socket;
    const voice = new VoiceEngine({ emit: (event, payload) => socket.emit(event, payload), myUid: identity.uid });
    voiceRef.current = voice;
    const at = () => Date.now();

    socket.on('connect', () => {
      dispatch({ type: 'conn:connected' });
      const matchId = storedMatch.get();
      if (matchId) socket.emit(C.MATCH_REJOIN, { matchId });
    });
    socket.on('disconnect', (reason) => {
      dispatch({ type: 'conn:lost' });
      // The server cut us off (a moderator suspended the account): try again, and the handshake says why.
      if (reason === 'io server disconnect') socket.connect();
    });
    socket.on('connect_error', (err) => {
      // A refused handshake means the session is gone (or dev auth is off): back to sign-in.
      if (err.message === 'UNAUTHENTICATED') return authLostRef.current?.();
      if (err.message === ERR.ACCOUNT_SUSPENDED) return authLostRef.current?.(ERROR_MESSAGES.ACCOUNT_SUSPENDED);
      if (err.message === ERR.ACCOUNT_DELETED) return authLostRef.current?.(ERROR_MESSAGES.ACCOUNT_DELETED); // from another tab
      const message = err.message === ERR.TOO_MANY_TABS ? ERROR_MESSAGES.TOO_MANY_TABS : `Cannot reach the server (${err.message}).`;
      dispatch({ type: 'conn:failed', payload: { message } });
    });

    // Voice set-up goes straight to the engine; the peer list goes to the reducer too, for the UI.
    socket.on(S.VOICE_CONFIG, (payload) => voice.onConfig(payload));
    socket.on(S.VOICE_SIGNAL, (payload) => voice.onSignal(payload));
    socket.on(S.VOICE_PEERS, (payload) => voice.onPeers(payload));
    // A refused join (nobody to talk to, or team voice below level 3) must not leave the mic button stuck on "joining".
    socket.on(S.ERROR, (payload) => {
      if (payload?.code === 'VOICE_LEVEL' || payload?.code === 'CHAT_NO_ONE') voice.onRefused(payload.message);
    });

    for (const type of Object.values(S)) {
      if (type === S.VOICE_SIGNAL || type === S.VOICE_CONFIG) continue;
      socket.on(type, (payload) => {
        if (type === S.MATCH_FOUND) {
          storedMatch.set(payload.matchId);
          socket.emit(C.MATCH_READY, { matchId: payload.matchId });
        }
        if (type === S.MATCH_END || type === S.MATCH_LEFT) storedMatch.clear();
        if (type === S.ERROR && ['MATCH_OVER', 'NOT_A_PARTICIPANT', 'GRACE_EXPIRED'].includes(payload.code)) storedMatch.clear();
        dispatch({ type, payload, receivedAt: at() });
        const sound = soundFor(type, payload, identity.uid);
        if (sound) play(sound);
      });
    }

    return () => {
      voice.destroy();
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [identity]);

  const actions = useMemo(() => {
    const emit = (event, payload) => socketRef.current?.emit(event, payload);
    return {
      joinQueue(settings) {
        dispatch({ type: 'local:queue', payload: settings });
        emit(C.QUEUE_JOIN, { mode: 'solo', ranked: false, ...settings });
      },
      leaveQueue() {
        emit(C.QUEUE_LEAVE, {});
        dispatch({ type: 'local:leaveQueue' });
      },
      select(optionId) {
        dispatch({ type: 'local:select', payload: { optionId } });
      },
      submit(optionId) {
        const { match, round } = stateRef.current;
        if (!match || !round || round.submitted) return;
        dispatch({ type: 'local:submit', payload: { optionId } });
        play('lockIn');
        emit(C.ANSWER_SUBMIT, { matchId: match.matchId, roundIndex: round.roundIndex, optionId, clientSentAt: Date.now() });
      },
      /** A Knowledge Ability, before answering this round. */
      activateAbility(ability) {
        const { match, round } = stateRef.current;
        if (!match || !round || round.submitted || round.ability) return;
        emit(C.ABILITY_USE, { matchId: match.matchId, roundIndex: round.roundIndex, ability });
      },
      setLoadout(abilities) {
        emit(C.LOADOUT_SET, { abilities });
      },
      /** Exit button. The server answers with match:left, which takes us home. */
      leaveMatch() {
        const { match } = stateRef.current;
        if (match) emit(C.MATCH_LEAVE, { matchId: match.matchId });
      },
      goHome() {
        dispatch({ type: 'local:home' });
      },
      clearToast() {
        dispatch({ type: 'local:clearToast' });
      },
      searchFriend(uid) {
        dispatch({ type: 'local:friendSearch', payload: { uid } });
        emit(C.FRIEND_SEARCH, { uid });
      },
      getNotes(before = null) {
        dispatch({ type: 'local:notes', payload: { before } });
        emit(C.NOTES_GET, before ? { before } : {});
      },
      getSkills() {
        dispatch({ type: 'local:skills' });
        emit(C.SKILLS_GET, {});
      },
      startPlacement({ arena, language }) {
        dispatch({ type: 'local:placementStart', payload: { arena } });
        emit(C.PLACEMENT_START, { arena, ...(language ? { language } : {}) });
      },
      answerPlacement(optionId) {
        const p = stateRef.current.placement;
        if (!p?.question || p.picked || p.reveal) return;
        dispatch({ type: 'local:placementPick', payload: { optionId } });
        play('lockIn');
        emit(C.PLACEMENT_ANSWER, { step: p.step, optionId });
      },
      nextPlacement() {
        emit(C.PLACEMENT_NEXT, {});
      },
      quitPlacement() {
        emit(C.PLACEMENT_QUIT, {});
      },
      closePlacement() {
        dispatch({ type: 'local:placementClose' });
      },
      /** Follow a learning track (saved to the account), or null for none. */
      chooseTrack(track) {
        emit(C.TRACK_CHOOSE, { track });
      },
      /** { kind: 'chapter', arena, chapter (its level), language } or { kind: 'mistakes', arena? } */
      startPractice(request) {
        dispatch({ type: 'local:practiceStart', payload: request });
        emit(C.PRACTICE_START, Object.fromEntries(Object.entries(request).filter(([, v]) => v != null)));
      },
      answerPractice(optionId) {
        const p = stateRef.current.practice;
        if (!p?.question || p.picked || p.reveal) return;
        dispatch({ type: 'local:practicePick', payload: { optionId } });
        emit(C.PRACTICE_ANSWER, { step: p.step, optionId });
      },
      nextPractice() {
        emit(C.PRACTICE_NEXT, {});
      },
      quitPractice() {
        emit(C.PRACTICE_QUIT, {});
      },
      showPracticeSummary() {
        dispatch({ type: 'local:practiceSummary' });
      },
      closePractice() {
        dispatch({ type: 'local:practiceClose' });
      },
      getRecent() {
        dispatch({ type: 'local:recent' });
        emit(C.RECENT_GET, {});
      },
      clearFriendSearch() {
        dispatch({ type: 'local:clearFriendSearch' });
      },
      requestFriend(uid) {
        emit(C.FRIEND_REQUEST, { uid });
      },
      respondFriend(uid, accept) {
        emit(C.FRIEND_RESPOND, { uid, accept });
      },
      removeFriend(uid) {
        emit(C.FRIEND_REMOVE, { uid });
      },
      inviteToParty(uid) {
        emit(C.PARTY_INVITE, { uid });
      },
      respondParty(partyId, accept) {
        dispatch({ type: 'local:partyAnswered', payload: { partyId } });
        emit(C.PARTY_RESPOND, { partyId, accept });
      },
      createCup({ arena, language }) {
        emit(C.CUP_CREATE, { arena, ...(language ? { language } : {}) });
      },
      inviteToCup(uid) {
        emit(C.CUP_INVITE, { uid });
      },
      respondCup(cupId, accept) {
        dispatch({ type: 'local:cupAnswered', payload: { cupId } });
        emit(C.CUP_RESPOND, { cupId, accept });
      },
      startCup() {
        emit(C.CUP_START, {});
      },
      leaveCup() {
        emit(C.CUP_LEAVE, {});
      },
      leaveParty() {
        emit(C.PARTY_LEAVE, {});
      },
      getMissions() {
        emit(C.MISSIONS_GET, {});
      },
      /** kind 'mission' (with id), 'bonus' or 'login'. */
      claimReward(kind, id) {
        emit(C.REWARD_CLAIM, kind === 'mission' ? { kind, id } : { kind });
      },
      /** Store: buy a Wardrobe item with coins. */
      buyItem(itemId) {
        emit(C.STORE_BUY, { itemId });
      },
      /** Store: buy Room Cards (one starts one Custom Room match). */
      buyRoomCards(count = 1) {
        emit(C.ROOM_CARD_BUY, { count });
      },
      /** Wardrobe: { slot: itemId | null } wears or takes off. */
      setOutfit(outfit) {
        emit(C.OUTFIT_SET, { outfit });
      },
      /** Leader only: remove a member from the party. */
      kickFromParty(uid) {
        emit(C.PARTY_KICK, { uid });
      },
      /** The leader hands the party to another member. */
      promoteInParty(uid) {
        emit(C.PARTY_PROMOTE, { uid });
      },
      /** Mail: open one (it's read), take its coins (id null: all of them), delete it (id null: every finished one). */
      readMail(id) {
        emit(C.MAIL_READ, { id });
      },
      claimMail(id = null) {
        emit(C.MAIL_CLAIM, { id });
      },
      deleteMail(id = null) {
        emit(C.MAIL_DELETE, { id });
      },
      /** Tech Pass: take one tier's reward, or (null) every tier reached. */
      claimPass(tier = null) {
        emit(C.PASS_CLAIM, { tier });
      },
      /** Custom Rooms: host one ({ mode, arena, language, bots }), join by code, and the rest. */
      createRoom(settings) {
        emit(C.ROOM_CREATE, settings);
      },
      joinRoom(code) {
        emit(C.ROOM_JOIN, { code });
      },
      leaveRoom() {
        emit(C.ROOM_LEAVE, {});
      },
      kickFromRoom(uid) {
        emit(C.ROOM_KICK, { uid });
      },
      setRoom(settings) {
        emit(C.ROOM_SETTINGS, settings);
      },
      /** Ask a friend or a recent player into your room. */
      inviteToRoom(uid) {
        emit(C.ROOM_INVITE, { uid });
      },
      /** Join the room an invite is for, or let the invite go. */
      respondRoomInvite(code, accept) {
        dispatch({ type: 'local:roomInviteAnswered', payload: { code } });
        if (accept) emit(C.ROOM_JOIN, { code });
      },
      pickRoomTeam(team) {
        emit(C.ROOM_TEAM, { team });
      },
      startRoom() {
        emit(C.ROOM_START, {});
      },
      /** Play an emote on your lobby character; with `share`, your party sees it too. */
      playEmote(id, { share = false } = {}) {
        dispatch({ type: 'local:emote', payload: { uid: identity.uid, id, at: Date.now() } });
        if (share) emit(C.EMOTE_PLAY, { id });
      },
      /** A member (not the leader): ready for the leader to start, or not. */
      setPartyReady(ready) {
        emit(C.PARTY_READY, { ready });
      },
      /** Leader: make (or refresh) the party's invite link, offering `size` seats in all. */
      makePartyLink(size) {
        emit(C.PARTY_LINK, { size });
      },
      /** Opened an invite link. */
      joinParty(code) {
        emit(C.PARTY_JOIN, { code });
      },
      getCampus() {
        dispatch({ type: 'local:campus' });
        emit(C.CAMPUS_GET, {});
      },
      startCampusVerify({ email, graduationYear }) {
        dispatch({ type: 'local:campusStart' });
        emit(C.CAMPUS_VERIFY_START, { email, graduationYear });
      },
      confirmCampusCode(code) {
        dispatch({ type: 'local:campusConfirm' });
        emit(C.CAMPUS_VERIFY_CONFIRM, { code });
      },
      cancelCampusVerify() {
        dispatch({ type: 'local:campusCancel' });
      },
      joinShowdown() {
        emit(C.SHOWDOWN_JOIN, {});
      },
      leaveShowdown() {
        emit(C.SHOWDOWN_LEAVE, {});
      },
      joinWar() {
        emit(C.WAR_JOIN, {});
      },
      leaveWar() {
        emit(C.WAR_LEAVE, {});
      },
      submitCommunityQuestion(question) {
        dispatch({ type: 'local:communitySend' });
        emit(C.COMMUNITY_SUBMIT, question);
      },
      getCommunityMine() {
        emit(C.COMMUNITY_MINE, {});
      },
      nextCommunityReview(arena) {
        dispatch({ type: 'local:communityReview' });
        emit(C.COMMUNITY_REVIEW_NEXT, arena ? { arena } : {});
      },
      voteCommunityQuestion(id, verdict, reason) {
        emit(C.COMMUNITY_VOTE, { id, verdict, ...(reason ? { reason } : {}) });
      },
      getSkillCard() {
        emit(C.SKILL_CARD_GET, {});
      },
      setSkillCardPublic(on) {
        emit(C.SKILL_CARD_SET, { public: Boolean(on) });
      },
      getLeaderboard(board, scope = 'region') {
        emit(C.LEADERBOARD_GET, { board, scope });
      },
      openProfile(uid) {
        dispatch({ type: 'local:openProfile', payload: { uid } });
        emit(C.PROFILE_GET, { uid });
      },
      closeProfile() {
        dispatch({ type: 'local:closeProfile' });
      },
      /** Like another player of your match (during it or just after). */
      likePlayer(matchId, uid) {
        emit(C.MATCH_LIKE, { matchId, uid });
      },
      blockPlayer(uid) {
        emit(C.PLAYER_BLOCK, { uid });
      },
      unblockPlayer(uid) {
        emit(C.PLAYER_UNBLOCK, { uid });
      },
      reportPlayer(uid, reason, matchId) {
        emit(C.PLAYER_REPORT, { uid, reason, ...(matchId ? { matchId } : {}) });
      },
      /** Team or party chat: { text } (level 3+, between rounds) or { quick: id }. */
      sendChat(channel, message) {
        emit(C.CHAT_SEND, { channel, ...message });
      },
      /** Hide a player's chat lines for this session (it doesn't tell them). */
      muteChat(uid, muted) {
        dispatch({ type: 'local:chatMute', payload: { uid, muted } });
      },
      /** The voice engine (realtime/voice.js): join, leave, mute; read it with useVoice. */
      get voice() {
        return voiceRef.current;
      },
    };
  }, []);

  return { state, actions };
}
