import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { CHAT, QUICK_CHAT } from '@firetech/shared/constants';
import { VoiceEngine } from '../../realtime/voice.js';
import { lineText, typingBlocked, voiceBlocked, linkLabel } from './chatText.js';

const NO_VOICE = { wanted: false, joining: false, on: false, muted: false, links: {}, deafened: [], error: null };
const noop = () => () => {};

/** The voice engine's state, re-rendering when it changes. */
function useVoice(engine) {
  return useSyncExternalStore(engine?.subscribe ?? noop, engine?.getState ?? (() => NO_VOICE));
}

/**
 * Team chat (in a match) or party chat (on the home screen), with Quick Chat,
 * the text box and the voice controls. Lines from others can be muted (only
 * for you) or reported; a chat report carries what they typed.
 */
export default function ChatPanel({ channel, state, actions, level, questionOpen = false, matchId = null, className = '' }) {
  const { me } = state;
  const lines = state.chat[channel];
  const [text, setText] = useState('');
  const [menu, setMenu] = useState(null); // uid whose line menu is open
  const listRef = useRef(null);
  const blocked = typingBlocked({ level, questionOpen });

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines.length]);

  function send(e) {
    e.preventDefault();
    const t = text.trim();
    if (!t || blocked) return;
    actions.sendChat(channel, { text: t });
    setText('');
  }

  return (
    <section className={`clip-corner border border-line bg-panel ${className}`} aria-label={channel === 'team' ? 'Team chat' : 'Party chat'}>
      <VoiceBar engine={actions.voice} voice={state.voice} channel={channel} me={me} level={level} questionOpen={questionOpen} reported={state.reported} onReport={(uid) => actions.reportPlayer(uid, 'chat', matchId)} />

      <ol ref={listRef} className="max-h-40 min-h-16 space-y-1 overflow-y-auto px-3 py-2 text-sm" aria-live="polite">
        {lines.length === 0 && <li className="text-xs text-muted">Say hi to your {channel === 'team' ? 'team' : 'party'}. Only they can see this, and nothing is saved.</li>}
        {lines.map((l) => {
          const mine = l.from.uid === me.uid;
          return (
            <li key={l.id} className="leading-snug">
              {mine ? (
                <b className="text-accent">You</b>
              ) : (
                <button type="button" onClick={() => setMenu(menu === l.from.uid ? null : l.from.uid)} className="font-bold text-success hover:underline">
                  {l.from.username}
                </button>
              )}
              <span className="text-muted">: </span>
              <span className={l.quick ? 'italic' : ''}>{lineText(l)}</span>
              {menu === l.from.uid && !mine && (
                <span className="ml-2 inline-flex gap-2 text-[11px]">
                  <button
                    type="button"
                    className="text-muted underline hover:text-fg"
                    onClick={() => {
                      actions.muteChat(l.from.uid, true);
                      actions.voice?.deafen(l.from.uid, true);
                      setMenu(null);
                    }}
                  >
                    Mute
                  </button>
                  {state.reported.includes(l.from.uid) ? (
                    <span className="text-muted">Reported</span>
                  ) : (
                    <button
                      type="button"
                      className="text-danger underline"
                      onClick={() => {
                        actions.reportPlayer(l.from.uid, 'chat', matchId);
                        setMenu(null);
                      }}
                    >
                      Report
                    </button>
                  )}
                </span>
              )}
            </li>
          );
        })}
      </ol>

      <div className="flex gap-1.5 overflow-x-auto border-t border-line px-3 py-2" role="group" aria-label="Quick Chat">
        {QUICK_CHAT.map((q) => (
          <button
            key={q.id}
            type="button"
            onClick={() => actions.sendChat(channel, { quick: q.id })}
            className="clip-corner-sm shrink-0 border border-accent/50 px-2 py-1 text-xs text-accent hover:bg-accent/10"
          >
            {q.text}
          </button>
        ))}
      </div>

      <form onSubmit={send} className="flex gap-2 border-t border-line px-3 py-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={CHAT.MAX_LENGTH}
          disabled={Boolean(blocked)}
          placeholder={blocked ?? `Message your ${channel}…`}
          aria-label={`Message your ${channel}`}
          className="min-w-0 flex-1 border border-line bg-ink px-2 py-1.5 text-sm placeholder:text-muted disabled:opacity-60"
        />
        <button type="submit" disabled={Boolean(blocked) || !text.trim()} className="clip-corner-sm bg-accent px-3 font-display text-sm font-bold uppercase text-ink disabled:opacity-40">
          Send
        </button>
      </form>
    </section>
  );
}

/** Join or leave voice, your mic, and each teammate in voice (with a per-person mute). */
function VoiceBar({ engine, voice, channel, me, level, questionOpen, reported, onReport }) {
  const v = useVoice(engine);
  const blocked = voiceBlocked({ level, supported: VoiceEngine.supported() });
  const here = voice.channel === channel ? voice.peers : [];
  const others = here.filter((p) => p.uid !== me.uid);

  // Back into voice on this screen if it was on before (a match began or ended).
  useEffect(() => {
    engine?.resume();
  }, [engine, channel]);
  useEffect(() => {
    engine?.setQuestionOpen(questionOpen);
  }, [engine, questionOpen]);

  return (
    <div className="border-b border-line px-3 py-2">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-display text-sm font-bold uppercase tracking-widest text-muted">{channel === 'team' ? 'Team' : 'Party'}</h2>
        {!v.on ? (
          <>
            <button
              type="button"
              disabled={Boolean(blocked) || v.joining || !engine}
              onClick={() => engine.join()}
              className="clip-corner-sm border border-success/60 px-2 py-0.5 text-xs font-bold uppercase text-success hover:bg-success/10 disabled:opacity-40"
            >
              🎙 {v.joining ? 'Joining…' : 'Join voice'}
            </button>
            {others.length > 0 && <span className="text-xs text-muted">{others.length} in voice</span>}
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => engine.setMuted(!v.muted)}
              aria-pressed={!v.muted}
              className={`clip-corner-sm border px-2 py-0.5 text-xs font-bold uppercase ${v.muted ? 'border-danger/60 text-danger' : 'border-success/60 bg-success/10 text-success'}`}
            >
              {v.muted ? '🔇 Mic off' : '🎙 Mic on'}
            </button>
            <button type="button" onClick={() => engine.leave()} className="text-xs text-muted underline hover:text-danger">
              Leave voice
            </button>
          </>
        )}
      </div>
      {(blocked || v.error) && !v.on && <p className="mt-1 text-[11px] text-muted">{v.error ?? blocked}</p>}
      {v.on && (
        <ul className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs">
          {others.length === 0 && <li className="text-muted">Waiting for a teammate to join voice…</li>}
          {others.map((p) => {
            const deaf = v.deafened.includes(p.uid);
            return (
              <li key={p.uid} className="flex items-center gap-1">
                <span>{p.muted ? '🔇' : '🎙'}</span>
                <b>{p.username}</b>
                <span className="text-muted">{linkLabel(v.links[p.uid])}</span>
                <button type="button" onClick={() => engine.deafen(p.uid, !deaf)} className="text-muted underline hover:text-fg" aria-label={`${deaf ? 'Unmute' : 'Mute'} ${p.username}`}>
                  {deaf ? 'unmute' : 'mute'}
                </button>
                {reported.includes(p.uid) ? (
                  <span className="text-muted">reported</span>
                ) : (
                  <button type="button" onClick={() => onReport(p.uid)} className="text-danger/80 underline hover:text-danger" aria-label={`Report ${p.username}`}>
                    report
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {v.on && <p className="mt-1 text-[10px] text-muted">Voice goes straight to your teammates and is never recorded. Be kind, and report anyone who isn't.</p>}
    </div>
  );
}
