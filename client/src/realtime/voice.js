// Voice for your team or party: one WebRTC call per teammate (a mesh; teams
// are at most five). The server only passes the set-up along (one offer and
// one answer per pair, with network candidates inside: no trickle, which keeps
// it to two messages). The audio goes player to player, or through a TURN
// relay when the network needs one, and is never recorded.
//
// Who calls whom: the lower uid makes the offer, so two players never call
// each other at once.
import { CLIENT_EVENTS as C } from '@firetech/shared/events';
import { VOICE } from '@firetech/shared/constants';

/** How long to wait for network candidates before sending what we have. */
const GATHER_MS = 2500;

const NOT_SUPPORTED = 'Voice needs a browser with microphone access over https (or localhost).';
const BLOCKED = 'The microphone is blocked. Allow it for this site in the browser settings, then try again.';

function waitForCandidates(pc) {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      pc.removeEventListener('icegatheringstatechange', check);
      resolve();
    };
    const check = () => pc.iceGatheringState === 'complete' && done();
    const timer = setTimeout(done, GATHER_MS);
    pc.addEventListener('icegatheringstatechange', check);
  });
}

export class VoiceEngine {
  #emit;
  #me;
  #listeners = new Set();
  #stream = null;
  #iceServers = [{ urls: [...VOICE.STUN_URLS] }];
  /** uid → { pc, audio } */
  #calls = new Map();
  #peerMuted = new Set();
  #speakerOff = false;
  #joinTimer = null;
  #questionOpen = false;
  #state = { wanted: false, joining: false, on: false, muted: false, speakerOff: false, links: {}, deafened: [], error: null };

  /** @param {{ emit(event, payload): void, myUid: string }} a */
  constructor({ emit, myUid }) {
    this.#emit = emit;
    this.#me = myUid;
  }

  // ------------------------------------------------------------ for the UI

  subscribe = (fn) => {
    this.#listeners.add(fn);
    return () => this.#listeners.delete(fn);
  };

  getState = () => this.#state;

  #set(patch) {
    this.#state = { ...this.#state, ...patch };
    for (const fn of this.#listeners) fn();
  }

  static supported() {
    return typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia) && typeof RTCPeerConnection !== 'undefined';
  }

  /** Asks for the mic (the browser shows its own prompt), then joins the channel's voice. */
  async join({ muted = false } = {}) {
    if (!VoiceEngine.supported()) return this.#set({ error: NOT_SUPPORTED });
    this.#set({ joining: true, error: null });
    try {
      this.#stream ??= await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });
    } catch {
      return this.#set({ joining: false, error: BLOCKED });
    }
    this.#set({ wanted: true, muted });
    this.#applyMic();
    this.#emit(C.VOICE_SET, { on: true, muted });
    clearTimeout(this.#joinTimer);
    // No answer from the server (connection dropped): don't stay on "joining" forever.
    this.#joinTimer = setTimeout(() => this.#state.joining && !this.#state.on && this.onRefused('Could not reach the voice server. Try again.'), 10_000);
  }

  /**
   * Back in voice on a new screen (a match began, or ended back to the party)
   * when the player had it on: the server dropped them from the old channel.
   */
  resume() {
    if (this.#state.wanted && this.#stream && !this.#state.on) this.#emit(C.VOICE_SET, { on: true, muted: this.#state.muted });
  }

  leave() {
    this.#emit(C.VOICE_SET, { on: false, muted: this.#state.muted });
    this.#hangUpAll();
    this.#stream?.getTracks().forEach((t) => t.stop());
    this.#stream = null;
    this.#set({ wanted: false, joining: false, on: false, links: {} });
  }

  setMuted(muted) {
    this.#set({ muted });
    this.#applyMic();
    if (this.#state.on) this.#emit(C.VOICE_SET, { on: true, muted });
  }

  /** Stop hearing one teammate (only on this device). */
  deafen(uid, off) {
    if (off) this.#peerMuted.add(uid);
    else this.#peerMuted.delete(uid);
    const call = this.#calls.get(uid);
    if (call) call.audio.muted = off || this.#speakerOff;
    this.#set({ deafened: [...this.#peerMuted] });
  }

  /** The speaker: off stops hearing everyone (only on this device), including teammates who join later. */
  setSpeaker(off) {
    this.#speakerOff = off;
    for (const [uid, call] of this.#calls) call.audio.muted = off || this.#peerMuted.has(uid);
    this.#set({ speakerOff: off });
  }

  /** VOICE.DURING_ROUNDS false: every mic goes quiet while a question is open. */
  setQuestionOpen(open) {
    this.#questionOpen = open;
    this.#applyMic();
  }

  #applyMic() {
    const live = !this.#state.muted && (VOICE.DURING_ROUNDS || !this.#questionOpen);
    this.#stream?.getAudioTracks().forEach((t) => (t.enabled = live));
  }

  // ------------------------------------------------------ server events

  onConfig({ iceServers }) {
    if (Array.isArray(iceServers) && iceServers.length) this.#iceServers = iceServers;
  }

  /** voice:peers: who is in this channel's voice. Calls the new ones, hangs up on the gone. */
  onPeers({ channel, peers }) {
    const inVoice = Boolean(channel) && peers.some((p) => p.uid === this.#me);
    if (!inVoice) {
      this.#hangUpAll();
      return this.#set({ on: false, joining: false, links: {} });
    }
    this.#set({ on: true, joining: false });
    const others = new Set(peers.filter((p) => p.uid !== this.#me).map((p) => p.uid));
    for (const uid of [...this.#calls.keys()]) if (!others.has(uid)) this.#hangUp(uid);
    for (const uid of others) if (!this.#calls.has(uid) && this.#me < uid) this.#call(uid);
  }

  /** The server refused to put us in voice: stop waiting, release the mic, and say why. */
  onRefused(message) {
    if (!this.#state.joining && !(this.#state.wanted && !this.#state.on)) return; // a chat refusal, not ours
    this.#hangUpAll();
    this.#stream?.getTracks().forEach((t) => t.stop());
    this.#stream = null;
    this.#set({ wanted: false, joining: false, on: false, links: {}, error: message ?? 'Voice is not available right now.' });
  }

  async onSignal({ from, signal }) {
    if (!this.#state.on || !this.#stream) return;
    try {
      if (signal.type === 'offer') {
        this.#hangUp(from); // a fresh offer replaces whatever we had with them
        const { pc } = this.#open(from);
        await pc.setRemoteDescription({ type: 'offer', sdp: signal.sdp });
        await pc.setLocalDescription(await pc.createAnswer());
        await waitForCandidates(pc);
        this.#emit(C.VOICE_SIGNAL, { to: from, signal: { type: 'answer', sdp: pc.localDescription.sdp } });
      } else if (signal.type === 'answer') {
        const call = this.#calls.get(from);
        if (call?.pc.signalingState === 'have-local-offer') await call.pc.setRemoteDescription({ type: 'answer', sdp: signal.sdp });
      }
    } catch {
      this.#link(from, 'failed');
    }
  }

  // ------------------------------------------------------------- calls

  async #call(uid) {
    const { pc } = this.#open(uid);
    try {
      await pc.setLocalDescription(await pc.createOffer());
      await waitForCandidates(pc);
      if (this.#calls.get(uid)?.pc === pc) this.#emit(C.VOICE_SIGNAL, { to: uid, signal: { type: 'offer', sdp: pc.localDescription.sdp } });
    } catch {
      this.#link(uid, 'failed');
    }
  }

  #open(uid) {
    const pc = new RTCPeerConnection({ iceServers: this.#iceServers });
    const audio = new Audio();
    audio.autoplay = true;
    audio.muted = this.#speakerOff || this.#peerMuted.has(uid);
    for (const track of this.#stream.getAudioTracks()) pc.addTrack(track, this.#stream);
    pc.ontrack = (e) => {
      audio.srcObject = e.streams[0] ?? new MediaStream([e.track]);
      audio.play().catch(() => {}); // the join click already allowed playback
    };
    pc.onconnectionstatechange = () => {
      const s = pc.connectionState;
      this.#link(uid, s === 'connected' ? 'connected' : s === 'failed' ? 'failed' : s === 'closed' ? null : 'connecting');
    };
    const call = { pc, audio };
    this.#calls.set(uid, call);
    this.#link(uid, 'connecting');
    return call;
  }

  #link(uid, status) {
    const links = { ...this.#state.links };
    if (status) links[uid] = status;
    else delete links[uid];
    this.#set({ links });
  }

  #hangUp(uid) {
    const call = this.#calls.get(uid);
    if (!call) return;
    this.#calls.delete(uid);
    call.pc.onconnectionstatechange = null;
    call.pc.close();
    call.audio.srcObject = null;
    this.#link(uid, null);
  }

  #hangUpAll() {
    for (const uid of [...this.#calls.keys()]) this.#hangUp(uid);
  }

  /** The session ended (sign-out, socket closed). */
  destroy() {
    clearTimeout(this.#joinTimer);
    this.#hangUpAll();
    this.#stream?.getTracks().forEach((t) => t.stop());
    this.#stream = null;
    this.#listeners.clear();
  }
}
