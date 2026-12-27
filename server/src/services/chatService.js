// Team chat, party chat, Quick Chat and voice set-up (shared/constants/chat.js).
//
// A channel is your team in a live Duo, Squad or College War match, or your
// party while you are not in a match. It is worked out again for every message
// and every voice signal, so a player who left the match or the party stops
// hearing it at once. Opponents never share a channel.
//
// Messages are passed on and forgotten. The only thing kept is each player's
// last few typed lines, in memory and for a while, so a chat report can carry
// what was said. Voice never comes through here: only the WebRTC set-up does
// (an offer and an answer per pair of players); the audio goes player to
// player, or through a TURN relay that can't read it.
import { createHmac } from 'node:crypto';
import { SERVER_EVENTS as S, ERROR_CODES as ERR } from '@firetech/shared/events';
import { CHAT, VOICE, cleanChatText, canTypeChat, canUseVoice, levelForXp } from '@firetech/shared/constants';
import { createTokenBucket } from '../lib/rateLimit.js';

const MAX_TRACKED = 20_000;

export class ChatService {
  /** uid → token bucket for messages. */
  #buckets = new Map();
  /** uid → [{ at, channel, text }], newest last: for chat reports. */
  #recent = new Map();
  /** uid → { key, muted }: players in a voice channel. */
  #voice = new Map();
  #nextId = 1;

  /**
   * @param {object} a
   * @param {object} a.out          realtime/emitters.js
   * @param {{ now(): number }} a.clock
   * @param {import('./profileStore.js').ProfileStore} a.profiles
   * @param {{ teamOf(uid): object|null, matchIdFor(uid): string|null }} a.matches
   * @param {{ of(uid): { id, members: string[] } | null }} a.parties
   * @param {{ urls: string[], secret: string } | null} [a.turn]  a coturn relay with `use-auth-secret`
   * @param {object} a.log
   */
  constructor({ out, clock, profiles, matches, parties, turn = null, log }) {
    Object.assign(this, { out, clock, profiles, matches, parties, turn, log });
  }

  // ------------------------------------------------------------ channels

  /**
   * Where `uid` can talk right now: { channel, key, members, questionOpen }, or
   * null. In a match only the team counts: party chat would let a party in a
   * Solo match tell each other answers.
   */
  #channel(uid) {
    const team = this.matches.teamOf(uid);
    if (team) return { channel: 'team', key: `team:${team.matchId}:${team.team}`, members: team.members, questionOpen: team.questionOpen };
    if (this.matches.matchIdFor(uid)) return null;
    const party = this.parties.of(uid);
    if (!party) return null;
    const members = party.members.filter((m) => m === uid || !this.matches.matchIdFor(m));
    return { channel: 'party', key: `party:${party.id}`, members, questionOpen: false };
  }

  #level(uid) {
    const p = this.profiles.get(uid);
    return p ? levelForXp(p.xp ?? 0) : -1;
  }

  // ---------------------------------------------------------------- chat

  /** chat:send. Returns an error code, or null once it went out. */
  send(uid, { channel, text, quick }) {
    const here = this.#channel(uid);
    if (!here || here.channel !== channel || here.members.length < 2) return ERR.CHAT_NO_ONE;
    let body;
    let masked = false;
    if (quick) {
      body = { quick };
    } else {
      // Like voice: strangers in a match team type from level 3, friends in a party from day one.
      if (channel === 'team' && !canTypeChat(this.#level(uid))) return ERR.CHAT_LEVEL;
      if (here.questionOpen) return ERR.CHAT_NOT_NOW;
      const cleaned = cleanChatText(text);
      if (!cleaned.ok) {
        this.out.toUser(uid, S.ERROR, { code: ERR.CHAT_INVALID, message: cleaned.why });
        return null;
      }
      body = { text: cleaned.text };
      masked = cleaned.masked;
    }

    const now = this.clock.now();
    if (this.#buckets.size > MAX_TRACKED) this.#buckets.clear();
    if (!this.#buckets.has(uid)) this.#buckets.set(uid, createTokenBucket(CHAT.RATE, now));
    if (!this.#buckets.get(uid).take(now)) return ERR.RATE_LIMITED;

    if (body.text) this.#remember(uid, { at: now, channel, text: body.text });
    const username = this.profiles.get(uid)?.username ?? uid;
    const message = { id: this.#nextId++, channel, from: { uid, username }, ...body, ...(masked ? { masked: true } : {}), at: now };
    for (const m of here.members) this.out.toUser(m, S.CHAT_MESSAGE, message);
    return null;
  }

  #remember(uid, line) {
    if (this.#recent.size > MAX_TRACKED) this.#recent.clear();
    const lines = this.#fresh(uid);
    lines.push(line);
    this.#recent.set(uid, lines.slice(-CHAT.KEEP_FOR_REPORTS));
  }

  #fresh(uid) {
    const cutoff = this.clock.now() - CHAT.KEEP_MS;
    return (this.#recent.get(uid) ?? []).filter((l) => l.at >= cutoff);
  }

  /** What `uid` typed lately, for a chat report: [{ at, channel, text }], oldest first. */
  recentFrom(uid) {
    return this.#fresh(uid).map((l) => ({ ...l }));
  }

  // --------------------------------------------------------------- voice

  /** voice:set. Joins or leaves the voice of `uid`'s channel, and sets their mic state. */
  setVoice(uid, { on, muted }) {
    const before = this.#voice.get(uid)?.key ?? null;
    if (!on) {
      this.#voice.delete(uid);
      if (before) this.#voicePeers(before);
      this.out.toUser(uid, S.VOICE_PEERS, { channel: null, peers: [] });
      return null;
    }
    const here = this.#channel(uid);
    if (!here || here.members.length < 2) return ERR.CHAT_NO_ONE;
    // A match team can be strangers, so its voice waits for level 3. A party is
    // people a friend invited, so friends can talk from their first day.
    if (here.channel === 'team' && !canUseVoice(this.#level(uid))) return ERR.VOICE_LEVEL;
    this.#voice.set(uid, { key: here.key, muted });
    if (before !== here.key) this.out.toUser(uid, S.VOICE_CONFIG, { iceServers: this.#iceServers(uid) });
    if (before && before !== here.key) this.#voicePeers(before);
    this.#voicePeers(here.key);
    return null;
  }

  /**
   * voice:signal. Passed on only between two players in the same voice channel
   * right now. Anything else is dropped without a word: it is either stale
   * (someone just left) or not ours to answer.
   */
  signal(uid, { to, signal }) {
    const mine = this.#voice.get(uid);
    const theirs = this.#voice.get(to);
    if (!mine || !theirs || mine.key !== theirs.key || to === uid) return null;
    if (this.#channel(uid)?.key !== mine.key || this.#channel(to)?.key !== mine.key) return null;
    this.out.toUser(to, S.VOICE_SIGNAL, { from: uid, signal });
    return null;
  }

  /**
   * Tells everyone in a channel who is in its voice. Players whose channel
   * changed since they joined (the match ended, they left the party) are
   * dropped from it here.
   */
  #voicePeers(key) {
    let channel = null;
    let members = [];
    for (const [uid, v] of this.#voice) {
      if (v.key !== key) continue;
      const here = this.#channel(uid);
      if (here?.key !== key) {
        this.#voice.delete(uid);
        this.out.toUser(uid, S.VOICE_PEERS, { channel: null, peers: [] });
        continue;
      }
      channel = here.channel;
      members = here.members;
    }
    const peers = [...this.#voice]
      .filter(([, v]) => v.key === key)
      .map(([uid, v]) => ({ uid, username: this.profiles.get(uid)?.username ?? uid, muted: v.muted }));
    // Channel members not in voice see who is, so they know whether to join.
    for (const m of members) this.out.toUser(m, S.VOICE_PEERS, { channel, peers });
  }

  /** STUN for everyone; TURN credentials (coturn's REST scheme) when a relay is set up. */
  #iceServers(uid) {
    const servers = [{ urls: [...VOICE.STUN_URLS] }];
    if (this.turn?.urls?.length && this.turn.secret) {
      const username = `${Math.floor(this.clock.now() / 1000) + VOICE.TURN_TTL_S}:${uid}`;
      const credential = createHmac('sha1', this.turn.secret).update(username).digest('base64');
      servers.push({ urls: [...this.turn.urls], username, credential });
    }
    return servers;
  }

  // ----------------------------------------------------------- lifecycle

  /**
   * Something changed who shares a channel (a match ended or started, someone
   * left a party): voice lists are rebuilt, dropping whoever moved on.
   */
  refresh() {
    const moved = new Set();
    for (const [uid, v] of this.#voice) if (this.#channel(uid)?.key !== v.key) moved.add(v.key);
    for (const key of moved) this.#voicePeers(key);
  }

  /** The player's last tab closed. */
  disconnected(uid) {
    const v = this.#voice.get(uid);
    this.#voice.delete(uid);
    if (v) this.#voicePeers(v.key);
  }

  /** Account deletion: nothing of theirs stays in memory. */
  forget(uid) {
    this.disconnected(uid);
    this.#recent.delete(uid);
    this.#buckets.delete(uid);
  }
}
