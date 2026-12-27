import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { xpForLevel, EMOTE_COOLDOWN_MS } from '@firetech/shared/constants';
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

/** One finished match's worth of XP and coins, as the match service would apply it. */
function earn(uid, { level = 0, coins = 0 }) {
  h.profiles.applyMatchSummary({ void: false, rated: false, players: [{ uid, isBot: false, xp: xpForLevel(level), coins, placement: 2 }] });
}

describe('wardrobe', () => {
  test('buying: coins pay for it once; locked, owned and unaffordable items are refused', async () => {
    const a = await online('100000901', 'shopper');
    a.socket.emit(C.STORE_BUY, { itemId: 'tee-ember' });
    assert.equal((await a.inbox.waitFor(S.ERROR)).code, 'NOT_ENOUGH_COINS');

    earn(a.uid, { coins: 1000 });
    a.socket.emit(C.STORE_BUY, { itemId: 'tee-ember' });
    const after = await a.inbox.waitFor(S.PROFILE_UPDATE, (v) => v.owned?.includes('tee-ember'));
    assert.equal(after.coins, 850);
    a.socket.emit(C.STORE_BUY, { itemId: 'tee-ember' });
    assert.equal((await a.inbox.waitFor(S.ERROR)).code, 'ITEM_OWNED');
    assert.equal(h.profiles.get(a.uid).coins, 850, 'a second tap never spends twice');

    a.socket.emit(C.STORE_BUY, { itemId: 'blade-byte' });
    assert.equal((await a.inbox.waitFor(S.ERROR)).code, 'ITEM_LOCKED', 'level 10 item at level 0');
    earn(a.uid, { level: 60, coins: 10_000 });
    a.socket.emit(C.STORE_BUY, { itemId: 'coat-forgemaster' });
    assert.equal((await a.inbox.waitFor(S.ERROR)).code, 'ITEM_LOCKED', 'a legend also needs 300 matches');
    a.socket.emit(C.STORE_BUY, { itemId: 'no-such-thing' });
    assert.equal((await a.inbox.waitFor(S.ERROR)).code, 'INVALID_PAYLOAD');
  });

  test('wearing: only what you own (the starter tee is free), and your party sees the look', async () => {
    const a = await online('100000902', 'dresser');
    const b = await online('100000903', 'watcher');
    a.socket.emit(C.FRIEND_REQUEST, { uid: b.uid });
    await b.inbox.waitFor(S.FRIENDS_UPDATE, (v) => v.incoming.length > 0);
    b.socket.emit(C.FRIEND_RESPOND, { uid: a.uid, accept: true });
    await a.inbox.waitFor(S.FRIENDS_UPDATE, (v) => v.friends.length > 0);
    a.socket.emit(C.PARTY_INVITE, { uid: b.uid });
    const invite = await b.inbox.waitFor(S.PARTY_INVITED);
    b.socket.emit(C.PARTY_RESPOND, { partyId: invite.partyId, accept: true });
    await b.inbox.waitFor(S.PARTY_UPDATE, (v) => v.party?.members.length === 2);

    earn(a.uid, { coins: 400 });
    a.socket.emit(C.STORE_BUY, { itemId: 'wrench-patch' });
    await a.inbox.waitFor(S.PROFILE_UPDATE, (v) => v.owned?.includes('wrench-patch'));

    a.socket.emit(C.OUTFIT_SET, { outfit: { hand: 'wrench-patch', head: 'cap-shipit' } });
    assert.equal((await a.inbox.waitFor(S.ERROR)).code, 'ITEM_NOT_OWNED');
    a.socket.emit(C.OUTFIT_SET, { outfit: { top: 'wrench-patch' } });
    assert.equal((await a.inbox.waitFor(S.ERROR)).code, 'ITEM_NOT_OWNED', 'a weapon is not a top');

    a.socket.emit(C.OUTFIT_SET, { outfit: { hand: 'wrench-patch', top: 'tee-starter' } });
    const worn = await a.inbox.waitFor(S.PROFILE_UPDATE, (v) => v.outfit?.hand === 'wrench-patch');
    assert.deepEqual(worn.outfit, { top: 'tee-starter', hand: 'wrench-patch' });
    const seen = await b.inbox.waitFor(S.PARTY_UPDATE, (v) => v.party?.members.find((m) => m.uid === a.uid)?.outfit?.hand);
    assert.equal(seen.party.members.find((m) => m.uid === a.uid).outfit.hand, 'wrench-patch');

    a.socket.emit(C.OUTFIT_SET, { outfit: { top: null } });
    const off = await a.inbox.waitFor(S.PROFILE_UPDATE, (v) => v.outfit?.hand && !v.outfit.top);
    assert.deepEqual(off.outfit, { hand: 'wrench-patch' });

    b.socket.emit(C.PROFILE_GET, { uid: a.uid });
    const view = await b.inbox.waitFor(S.PROFILE_VIEW, (v) => v.uid === a.uid);
    assert.equal(view.player.outfit.hand, 'wrench-patch', 'anyone inspecting sees the outfit');
  });
});

describe('emotes', () => {
  test('an emote you own plays for the rest of your party; one every couple of seconds', async () => {
    const a = await online('100000911', 'dancer');
    const b = await online('100000912', 'watcher');
    a.socket.emit(C.PARTY_LINK, { size: 2 });
    const { code } = (await a.inbox.waitFor(S.PARTY_UPDATE, (v) => v.party?.link)).party.link;
    b.socket.emit(C.PARTY_JOIN, { code });
    await a.inbox.waitFor(S.PARTY_UPDATE, (v) => v.party?.members.length === 2);

    a.socket.emit(C.EMOTE_PLAY, { id: 'emote-hello' }); // free: everyone has it
    assert.deepEqual(await b.inbox.waitFor(S.PARTY_EMOTE), { uid: a.uid, id: 'emote-hello' });
    a.socket.emit(C.EMOTE_PLAY, { id: 'emote-hello' }); // too soon: dropped quietly
    a.socket.emit(C.EMOTE_PLAY, { id: 'emote-dance' });
    assert.equal((await a.inbox.waitFor(S.ERROR)).code, 'ITEM_NOT_OWNED');
    a.socket.emit(C.EMOTE_PLAY, { id: 'tee-ember' });
    assert.equal((await a.inbox.waitFor(S.ERROR)).code, 'INVALID_PAYLOAD', 'only emotes play');

    h.clock.advance(EMOTE_COOLDOWN_MS);
    earn(a.uid, { coins: 300 });
    a.socket.emit(C.STORE_BUY, { itemId: 'emote-cheer' });
    await a.inbox.waitFor(S.PROFILE_UPDATE, (v) => v.owned?.includes('emote-cheer'));
    a.socket.emit(C.EMOTE_PLAY, { id: 'emote-cheer' });
    assert.deepEqual(await b.inbox.waitFor(S.PARTY_EMOTE), { uid: a.uid, id: 'emote-cheer' });
    assert.equal(b.inbox.all.filter((e) => e.type === S.PARTY_EMOTE).length, 2, 'the early tap never arrived');
    assert.equal(a.inbox.all.filter((e) => e.type === S.PARTY_EMOTE).length, 0, 'your own screen plays it without the server');

    a.socket.emit(C.OUTFIT_SET, { outfit: { emote: 'emote-cheer' } }); // the MVP emote
    await a.inbox.waitFor(S.PROFILE_UPDATE, (v) => v.outfit?.emote === 'emote-cheer');
  });
});
