import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { xpForLevel, PARTY_INVITE_TTL_MS, PARTY_LINK_TTL_MS } from '@firetech/shared/constants';
import { CLIENT_EVENTS as C, SERVER_EVENTS as S } from '@firetech/shared/events';
import { startHarness } from './harness.js';

let h;
beforeEach(async () => {
  h = await startHarness();
});
afterEach(async () => {
  await h.stop();
});

async function online(uid, name) {
  const p = await h.player(uid, name);
  await p.inbox.waitFor(S.FRIENDS_UPDATE);
  return p;
}

async function befriend(a, b) {
  a.socket.emit(C.FRIEND_REQUEST, { uid: b.uid });
  await b.inbox.waitFor(S.FRIENDS_UPDATE, (v) => v.incoming.length > 0);
  b.socket.emit(C.FRIEND_RESPOND, { uid: a.uid, accept: true });
  await a.inbox.waitFor(S.FRIENDS_UPDATE, (v) => v.friends.some((f) => f.uid === b.uid));
  await b.inbox.waitFor(S.FRIENDS_UPDATE, (v) => v.friends.some((f) => f.uid === a.uid));
}

/** a invites b, b accepts and taps Ready; resolves once both see b in the party, ready. */
async function party(a, b) {
  a.socket.emit(C.PARTY_INVITE, { uid: b.uid });
  const invite = await b.inbox.waitFor(S.PARTY_INVITED);
  b.socket.emit(C.PARTY_RESPOND, { partyId: invite.partyId, accept: true });
  const has = (v) => v.party?.members.some((m) => m.uid === b.uid);
  await a.inbox.waitFor(S.PARTY_UPDATE, has);
  await b.inbox.waitFor(S.PARTY_UPDATE, has);
  return ready(a, b);
}

/** b (in a's party) taps Ready; resolves once both see it. */
async function ready(a, b) {
  b.socket.emit(C.PARTY_READY, { ready: true });
  const isReady = (v) => v.party?.ready.includes(b.uid);
  await a.inbox.waitFor(S.PARTY_UPDATE, isReady);
  return b.inbox.waitFor(S.PARTY_UPDATE, isReady);
}

describe('parties', () => {
  test('invite → accept: both see the party, the inviter leads', async () => {
    const a = await online('100000401', 'leader_a');
    const b = await online('100000402', 'member_b');
    await befriend(a, b);
    a.socket.emit(C.PARTY_INVITE, { uid: b.uid });
    const pending = await a.inbox.waitFor(S.PARTY_UPDATE);
    assert.deepEqual(pending.party.invited, [b.uid]);
    const invite = await b.inbox.waitFor(S.PARTY_INVITED);
    assert.equal(invite.from.username, 'leader_a');
    b.socket.emit(C.PARTY_RESPOND, { partyId: invite.partyId, accept: true });
    const view = (await b.inbox.waitFor(S.PARTY_UPDATE)).party;
    assert.equal(view.leader, a.uid);
    assert.deepEqual(view.members.map((m) => m.username), ['leader_a', 'member_b']);
    assert.deepEqual(view.invited, []);
  });

  test('only online friends can be invited', async () => {
    const a = await online('100000403', 'asker');
    const stranger = await online('100000404', 'stranger');
    a.socket.emit(C.PARTY_INVITE, { uid: stranger.uid });
    assert.equal((await a.inbox.waitFor(S.ERROR)).code, 'NOT_FRIENDS');
    await befriend(a, stranger);
    stranger.socket.disconnect();
    await a.inbox.waitFor(S.FRIEND_PRESENCE, (e) => e.status === 'offline');
    a.socket.emit(C.PARTY_INVITE, { uid: stranger.uid });
    assert.equal((await a.inbox.waitFor(S.ERROR)).code, 'PLAYER_OFFLINE');
  });

  test('an invite lapses after a minute', async () => {
    const a = await online('100000405', 'slowpoke_a');
    const b = await online('100000406', 'slowpoke_b');
    await befriend(a, b);
    a.socket.emit(C.PARTY_INVITE, { uid: b.uid });
    const invite = await b.inbox.waitFor(S.PARTY_INVITED);
    h.clock.advance(PARTY_INVITE_TTL_MS + 1);
    b.socket.emit(C.PARTY_RESPOND, { partyId: invite.partyId, accept: true });
    assert.equal((await b.inbox.waitFor(S.ERROR)).code, 'INVITE_EXPIRED');
  });

  test('the leader queues the whole party into one match; members cannot start it', async () => {
    const a = await online('100000407', 'squad_a');
    const b = await online('100000408', 'squad_b');
    await befriend(a, b);
    await party(a, b);
    b.socket.emit(C.QUEUE_JOIN, { mode: 'solo', arena: 'dsa', language: 'python' });
    assert.equal((await b.inbox.waitFor(S.ERROR)).code, 'PARTY_LEADER_ONLY');

    a.socket.emit(C.QUEUE_JOIN, { mode: 'solo', arena: 'dsa', language: 'python' });
    await a.inbox.waitFor(S.QUEUE_STATUS);
    await b.inbox.waitFor(S.QUEUE_STATUS); // the member's screen switches to searching too
    h.clock.advance(21_000); // two humans waiting: bots fill after 20 s
    h.app.service.tickQueues();
    const [fa, fb] = await Promise.all([a.inbox.waitFor(S.MATCH_FOUND), b.inbox.waitFor(S.MATCH_FOUND)]);
    assert.equal(fa.matchId, fb.matchId);
    assert.deepEqual([...fa.party].sort(), [a.uid, b.uid]);
  });

  test('the newest player in the party sets the tier', async () => {
    const vet = await online('100000409', 'vet_lead');
    const rookie = await online('100000410', 'rookie');
    h.profiles.applyMatchSummary({ void: false, rated: false, players: [{ uid: vet.uid, isBot: false, xp: xpForLevel(12), coins: 0, placement: 2 }] });
    await befriend(vet, rookie);
    await party(vet, rookie);
    vet.socket.emit(C.QUEUE_JOIN, { mode: 'solo', arena: 'dsa' });
    await vet.inbox.waitFor(S.QUEUE_STATUS);
    h.clock.advance(21_000);
    h.app.service.tickQueues();
    assert.equal((await vet.inbox.waitFor(S.MATCH_FOUND)).difficulty, 'starter');
  });

  test('cancelling, or a member leaving, stops the search for everyone', async () => {
    const a = await online('100000411', 'cancel_a');
    const b = await online('100000412', 'cancel_b');
    await befriend(a, b);
    await party(a, b);
    a.socket.emit(C.QUEUE_JOIN, { mode: 'solo', arena: 'dsa' });
    await b.inbox.waitFor(S.QUEUE_STATUS);
    b.socket.emit(C.QUEUE_LEAVE, {});
    assert.equal((await a.inbox.waitFor(S.QUEUE_CANCELLED)).by, 'cancel_b');

    a.socket.emit(C.QUEUE_JOIN, { mode: 'solo', arena: 'dsa' });
    await b.inbox.waitFor(S.QUEUE_STATUS);
    b.socket.emit(C.PARTY_LEAVE, {});
    await a.inbox.waitFor(S.QUEUE_CANCELLED);
    await b.inbox.waitFor(S.QUEUE_CANCELLED);
    assert.equal((await b.inbox.waitFor(S.PARTY_UPDATE, (v) => v.party === null)).party, null);
    assert.equal((await a.inbox.waitFor(S.PARTY_UPDATE, (v) => v.party === null)).party, null, 'a party of one disbands');
  });

  test('when the leader goes offline the next member leads', async () => {
    const a = await online('100000413', 'lead_gone');
    const b = await online('100000414', 'heir_b');
    const c = await online('100000415', 'third_c');
    await befriend(a, b);
    await befriend(a, c);
    await party(a, b);
    await party(a, c);
    a.socket.disconnect();
    const view = await b.inbox.waitFor(S.PARTY_UPDATE, (v) => v.party?.members.length === 2 && !v.party.members.some((m) => m.uid === a.uid));
    assert.equal(view.party.leader, b.uid);
  });

  test('the others are told who left the team and why: left, went offline, or removed', async () => {
    const a = await online('100000571', 'why_lead');
    const b = await online('100000572', 'why_b');
    const c = await online('100000573', 'why_c');
    const d = await online('100000574', 'why_d');
    await befriend(a, b);
    await befriend(a, c);
    await befriend(a, d);
    await party(a, b);
    await party(a, c);
    await party(a, d);

    b.socket.emit(C.PARTY_LEAVE);
    const left = await a.inbox.waitFor(S.PARTY_UPDATE, (v) => v.left?.uid === b.uid);
    assert.deepEqual(left.left, { uid: b.uid, username: 'why_b', reason: 'left', newLeader: null });

    c.socket.disconnect();
    const off = await d.inbox.waitFor(S.PARTY_UPDATE, (v) => v.left?.uid === c.uid);
    assert.equal(off.left.reason, 'offline');

    a.socket.emit(C.PARTY_KICK, { uid: d.uid });
    // a and d were the last two: the party ends, and a (who kicked) still gets the reason
    const kicked = await a.inbox.waitFor(S.PARTY_UPDATE, (v) => v.left?.uid === d.uid);
    assert.equal(kicked.left.reason, 'kicked');
    assert.equal(kicked.left.by, a.uid);
  });

  test('when the leader leaves, the others hear who leads now', async () => {
    const a = await online('100000575', 'old_lead');
    const b = await online('100000576', 'new_lead');
    const c = await online('100000577', 'stays_c');
    await befriend(a, b);
    await befriend(a, c);
    await party(a, b);
    await party(a, c);
    a.socket.emit(C.PARTY_LEAVE);
    const view = await c.inbox.waitFor(S.PARTY_UPDATE, (v) => v.left?.uid === a.uid);
    assert.equal(view.left.newLeader, 'new_lead');
  });

  test('the party stays together after a match', async () => {
    const a = await online('100000416', 'stay_a');
    const b = await online('100000417', 'stay_b');
    await befriend(a, b);
    await party(a, b);
    a.socket.emit(C.QUEUE_JOIN, { mode: 'solo', arena: 'dsa' });
    await a.inbox.waitFor(S.QUEUE_STATUS);
    h.clock.advance(21_000);
    h.app.service.tickQueues();
    const found = await a.inbox.waitFor(S.MATCH_FOUND);
    await b.inbox.waitFor(S.MATCH_FOUND);
    for (const p of [a, b]) p.socket.emit(C.MATCH_LEAVE, { matchId: found.matchId });
    await a.inbox.waitFor(S.MATCH_LEFT);
    await b.inbox.waitFor(S.MATCH_LEFT);
    assert.deepEqual(h.app.parties.of(b.uid)?.members.sort(), [a.uid, b.uid].sort());
    assert.deepEqual(h.app.parties.of(b.uid).notReady, [b.uid], 'Ready is for one match');
    a.socket.emit(C.QUEUE_JOIN, { mode: 'solo', arena: 'dsa' });
    assert.equal((await a.inbox.waitFor(S.ERROR)).code, 'PARTY_NOT_READY');
    await ready(a, b);
    a.socket.emit(C.QUEUE_JOIN, { mode: 'solo', arena: 'dsa' });
    await b.inbox.waitFor(S.QUEUE_STATUS); // straight back in, together
  });
});

describe('team modes', () => {
  test('a party queues Duo as one team; bots fill the other seats in pairs; a trio is too big', async () => {
    const a = await online('100000491', 'duo_lead');
    const b = await online('100000492', 'duo_mate');
    const c = await online('100000493', 'third_wheel');
    await befriend(a, b);
    await befriend(a, c);
    await party(a, b);

    a.socket.emit(C.QUEUE_JOIN, { mode: 'duo', arena: 'dsa' });
    await Promise.all([a, b].map((p) => p.inbox.waitFor(S.QUEUE_STATUS)));
    h.clock.advance(20_000);
    h.app.service.tickQueues();
    const [found] = await Promise.all([a, b].map((p) => p.inbox.waitFor(S.MATCH_FOUND)));
    assert.equal(found.mode, 'duo');
    assert.equal(found.players.length, 8);
    const teamOf = Object.fromEntries(found.players.map((p) => [p.uid, p.team]));
    assert.equal(teamOf[a.uid], teamOf[b.uid], 'the party is one team');
    const sizes = Object.values(Object.groupBy(found.players, (p) => p.team)).map((t) => t.length);
    assert.deepEqual(sizes, [2, 2, 2, 2]);
    a.socket.emit(C.MATCH_LEAVE, { matchId: found.matchId });
    b.socket.emit(C.MATCH_LEAVE, { matchId: found.matchId });
    await Promise.all([a, b].map((p) => p.inbox.waitFor(S.MATCH_LEFT)));

    a.socket.emit(C.PARTY_INVITE, { uid: c.uid });
    const invite = await c.inbox.waitFor(S.PARTY_INVITED);
    c.socket.emit(C.PARTY_RESPOND, { partyId: invite.partyId, accept: true });
    await a.inbox.waitFor(S.PARTY_UPDATE, (v) => v.party?.members.length === 3);
    a.socket.emit(C.QUEUE_JOIN, { mode: 'duo', arena: 'dsa' });
    assert.equal((await a.inbox.waitFor(S.ERROR)).code, 'PARTY_TOO_BIG');
    await ready(a, b); // Ready again after the last match
    await ready(a, c);
    a.socket.emit(C.QUEUE_JOIN, { mode: 'squad', arena: 'dsa' });
    await a.inbox.waitFor(S.QUEUE_STATUS);
  });

  test('the leader kicks a member or takes back an invite; nobody else can kick', async () => {
    const a = await online('100000431', 'kick_lead');
    const b = await online('100000432', 'kick_b');
    const c = await online('100000433', 'kick_c');
    const d = await online('100000434', 'kick_d');
    await befriend(a, b);
    await befriend(a, c);
    await befriend(a, d);
    await party(a, b);
    await party(a, c);

    b.socket.emit(C.PARTY_KICK, { uid: c.uid });
    assert.equal((await b.inbox.waitFor(S.ERROR)).code, 'PARTY_LEADER_ONLY');
    a.socket.emit(C.PARTY_KICK, { uid: a.uid });
    assert.equal((await a.inbox.waitFor(S.ERROR)).code, 'FRIEND_SELF');
    a.socket.emit(C.PARTY_KICK, { uid: d.uid });
    assert.equal((await a.inbox.waitFor(S.ERROR)).code, 'NOT_PARTY_MEMBER');

    a.socket.emit(C.PARTY_KICK, { uid: c.uid });
    const gone = await c.inbox.waitFor(S.PARTY_UPDATE, (v) => v.party === null);
    assert.equal(gone.kickedBy, 'kick_lead');
    const left = await b.inbox.waitFor(S.PARTY_UPDATE, (v) => v.party?.members.length === 2);
    assert.deepEqual(left.party.members.map((m) => m.uid), [a.uid, b.uid]);

    a.socket.emit(C.PARTY_INVITE, { uid: d.uid });
    await a.inbox.waitFor(S.PARTY_UPDATE, (v) => v.party?.invited.includes(d.uid));
    a.socket.emit(C.PARTY_KICK, { uid: d.uid });
    await a.inbox.waitFor(S.PARTY_UPDATE, (v) => v.party?.invited.length === 0);

    a.socket.emit(C.PARTY_KICK, { uid: b.uid });
    assert.equal((await b.inbox.waitFor(S.PARTY_UPDATE, (v) => v.party === null)).kickedBy, 'kick_lead');
    assert.equal((await a.inbox.waitFor(S.PARTY_UPDATE, (v) => v.party === null)).party, null, 'a leader left alone has no party');
  });

  test('the leader hands the party to a member; then only the new leader can kick or hand it on', async () => {
    const a = await online('100000435', 'prom_lead');
    const b = await online('100000436', 'prom_b');
    const c = await online('100000437', 'prom_c');
    await befriend(a, b);
    await befriend(a, c);
    await party(a, b);
    await party(a, c);
    b.socket.emit(C.PARTY_PROMOTE, { uid: c.uid });
    assert.equal((await b.inbox.waitFor(S.ERROR)).code, 'PARTY_LEADER_ONLY');
    a.socket.emit(C.PARTY_PROMOTE, { uid: a.uid });
    assert.equal((await a.inbox.waitFor(S.ERROR)).code, 'FRIEND_SELF');
    a.socket.emit(C.PARTY_PROMOTE, { uid: '100000499' });
    assert.equal((await a.inbox.waitFor(S.ERROR)).code, 'NOT_PARTY_MEMBER');

    b.socket.emit(C.PARTY_READY, { ready: true });
    await a.inbox.waitFor(S.PARTY_UPDATE, (v) => v.party?.ready.includes(b.uid));
    a.socket.emit(C.PARTY_PROMOTE, { uid: b.uid });
    const handed = await c.inbox.waitFor(S.PARTY_UPDATE, (v) => v.party?.leader === b.uid);
    assert.deepEqual(handed.party.members.map((m) => m.uid), [a.uid, b.uid, c.uid], 'everyone stays');
    assert.ok(!handed.party.ready.includes(b.uid), 'the new leader needs no Ready');
    assert.ok(!handed.party.ready.includes(a.uid), 'the old leader taps it like anyone');

    a.socket.emit(C.PARTY_KICK, { uid: c.uid });
    assert.equal((await a.inbox.waitFor(S.ERROR)).code, 'PARTY_LEADER_ONLY');
    b.socket.emit(C.PARTY_KICK, { uid: c.uid });
    assert.equal((await c.inbox.waitFor(S.PARTY_UPDATE, (v) => v.party === null)).kickedBy, 'prom_b');
  });
});

describe('ready and invite links', () => {
  test('the leader can only start once every member is Ready; un-Ready stops the search', async () => {
    const a = await online('100000441', 'rdy_lead');
    const b = await online('100000442', 'rdy_b');
    await befriend(a, b);
    a.socket.emit(C.PARTY_INVITE, { uid: b.uid });
    const invite = await b.inbox.waitFor(S.PARTY_INVITED);
    b.socket.emit(C.PARTY_RESPOND, { partyId: invite.partyId, accept: true });
    const joined = await a.inbox.waitFor(S.PARTY_UPDATE, (v) => v.party?.members.length === 2);
    assert.deepEqual(joined.party.ready, []);

    a.socket.emit(C.QUEUE_JOIN, { mode: 'duo', arena: 'dsa' });
    assert.equal((await a.inbox.waitFor(S.ERROR)).code, 'PARTY_NOT_READY');
    a.socket.emit(C.PARTY_READY, { ready: true }); // the leader: nothing to do
    await ready(a, b);
    a.socket.emit(C.QUEUE_JOIN, { mode: 'duo', arena: 'dsa' });
    await b.inbox.waitFor(S.QUEUE_STATUS);
    b.socket.emit(C.PARTY_READY, { ready: false });
    await a.inbox.waitFor(S.QUEUE_CANCELLED);
    await a.inbox.waitFor(S.PARTY_UPDATE, (v) => v.party?.ready.length === 0);
    assert.equal(h.app.service.isQueued(a.uid), false, 'the search stopped');
  });

  test('an invite link lets anyone in, up to the seats it offers, until it expires', async () => {
    const a = await online('100000451', 'link_lead');
    const b = await online('100000452', 'link_b'); // not a friend
    const c = await online('100000453', 'link_c');
    a.socket.emit(C.PARTY_LINK, { size: 2 });
    const made = await a.inbox.waitFor(S.PARTY_UPDATE, (v) => v.party?.link);
    const { code } = made.party.link;
    assert.match(code, /^[A-Za-z0-9_-]{8}$/);
    assert.equal(made.party.link.size, 2);
    assert.deepEqual(made.party.members.map((m) => m.uid), [a.uid], 'a link alone keeps a party open');

    b.socket.emit(C.PARTY_LINK, { size: 2 }); // b makes their own party first: joining moves them
    await b.inbox.waitFor(S.PARTY_UPDATE, (v) => v.party?.link);
    b.socket.emit(C.PARTY_JOIN, { code });
    const both = await a.inbox.waitFor(S.PARTY_UPDATE, (v) => v.party?.members.length === 2);
    assert.equal(both.party.leader, a.uid);
    b.socket.emit(C.PARTY_LINK, { size: 2 });
    assert.equal((await b.inbox.waitFor(S.ERROR)).code, 'PARTY_LEADER_ONLY');

    c.socket.emit(C.PARTY_JOIN, { code });
    assert.equal((await c.inbox.waitFor(S.ERROR)).code, 'PARTY_FULL', 'a Duo link fills one seat');
    c.socket.emit(C.PARTY_JOIN, { code: 'AAAAAAAA' });
    assert.equal((await c.inbox.waitFor(S.ERROR)).code, 'LINK_INVALID');

    a.socket.emit(C.PARTY_LINK, { size: 4 }); // Squad now: same code, more seats
    await a.inbox.waitFor(S.PARTY_UPDATE, (v) => v.party?.link?.size === 4 && v.party.link.code === code);
    h.clock.advance(PARTY_LINK_TTL_MS + 1);
    c.socket.emit(C.PARTY_JOIN, { code });
    assert.equal((await c.inbox.waitFor(S.ERROR)).code, 'LINK_INVALID', 'expired');
  });

  test('a blocked player cannot come in through the link', async () => {
    const a = await online('100000461', 'blk_lead');
    const b = await online('100000462', 'blk_b');
    a.socket.emit(C.PLAYER_BLOCK, { uid: b.uid });
    await a.inbox.waitFor(S.BLOCKED_UPDATE, (v) => v.blocked.length === 1);
    a.socket.emit(C.PARTY_LINK, { size: 4 });
    const { code } = (await a.inbox.waitFor(S.PARTY_UPDATE, (v) => v.party?.link)).party.link;
    b.socket.emit(C.PARTY_JOIN, { code });
    assert.equal((await b.inbox.waitFor(S.ERROR)).code, 'LINK_INVALID');
    assert.equal(h.app.parties.of(b.uid), null);
  });
});
