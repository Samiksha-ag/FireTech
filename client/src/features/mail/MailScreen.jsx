import { useEffect, useState } from 'react';
import GameScreen from '../../components/GameScreen.jsx';
import { MAIL_ICONS, sentText, expiryText, coinsWaiting, cardsWaiting, giftsWaiting, giftText } from './mailText.js';

/**
 * 📬 Mail: gifts and news from FireTech. Open a mail to read it; mail with
 * coins has a Claim button (or Claim all). Read mail with nothing left to
 * claim can be deleted.
 */
export default function MailScreen({ me, profile, mail, actions, onClose }) {
  const list = mail ?? [];
  const [openId, setOpenId] = useState(null);
  const open = list.find((m) => m.id === openId) ?? null;
  const now = Date.now();
  const waiting = giftText({ coins: coinsWaiting(list), roomCards: cardsWaiting(list) });
  const gifts = giftsWaiting(list);
  const holds = (m) => (m.coins > 0 || m.roomCards > 0) && !m.claimed;
  const finished = list.filter((m) => m.read && !holds(m)).length;

  // Opening a mail reads it.
  useEffect(() => {
    if (open && !open.read) actions.readMail(open.id);
  }, [open, actions]);
  // The first mail opens by itself on a wide screen.
  useEffect(() => {
    if (!openId && list.length && window.matchMedia?.('(min-width: 640px)').matches) setOpenId(list[0].id);
  }, [openId, list]);

  const footer = (
    <div className="flex items-center gap-2 border-t border-line/70 bg-ink/80 px-2 py-1.5 backdrop-blur lg:px-4 lg:py-2.5">
      <button
        type="button"
        disabled={!finished}
        onClick={() => {
          actions.deleteMail(null);
          setOpenId(null);
        }}
        className="clip-corner-sm border border-line bg-panel px-2.5 py-1 font-display text-xs font-bold uppercase tracking-wider text-fg/80 hover:border-danger hover:text-danger disabled:opacity-40 lg:text-sm"
      >
        🗑 Delete read
      </button>
      <button
        type="button"
        disabled={!gifts}
        onClick={() => actions.claimMail(null)}
        className="clip-corner ml-auto px-5 py-2 font-display text-sm font-bold uppercase tracking-[0.2em] text-ink disabled:opacity-40 lg:px-8 lg:text-base"
        style={{ background: 'linear-gradient(100deg, #ff5a1f, #ffb400)' }}
      >
        Claim all{waiting ? ` · ${waiting}` : ''}
      </button>
    </div>
  );

  return (
    <GameScreen title="Mail" icon="📬" me={me} profile={profile} onClose={onClose} footer={footer}>
      {mail === null ? (
        <p className="py-10 text-center text-muted">Opening your mail…</p>
      ) : !list.length ? (
        <div className="py-12 text-center">
          <p className="text-4xl" aria-hidden>
            📭
          </p>
          <p className="mt-2 font-display text-lg font-bold uppercase tracking-wider">No mail</p>
          <p className="text-sm text-muted">Gifts and news from FireTech land here.</p>
        </div>
      ) : (
        <div className="grid h-full min-h-0 gap-2 sm:grid-cols-[minmax(200px,38%)_1fr] lg:gap-3">
          <ul className={`min-h-0 space-y-1 overflow-y-auto pr-1 ${open ? 'hidden sm:block' : ''}`} aria-label="Inbox">
            {list.map((m) => {
              const coins = holds(m);
              return (
                <li key={m.id}>
                  <button
                    type="button"
                    onClick={() => setOpenId(m.id)}
                    aria-current={m.id === openId}
                    className={`clip-corner-sm flex w-full items-center gap-2 border px-2 py-1.5 text-left ${m.id === openId ? 'border-accent bg-accent/10' : 'border-line bg-panel/85 hover:border-fg/40'}`}
                  >
                    <span aria-hidden className="grid size-9 shrink-0 place-items-center bg-ink/70 text-lg">
                      {MAIL_ICONS[m.kind] ?? '✉'}
                    </span>
                    <span className="min-w-0 flex-1 leading-tight">
                      <span className={`block truncate text-sm ${m.read ? 'text-fg/75' : 'font-bold text-fg'}`}>{m.title}</span>
                      <span className="text-[10px] text-muted">{sentText(m.sentAt, now)}</span>
                    </span>
                    {coins && <span className="shrink-0 font-mono text-xs font-bold text-accent">{giftText(m)}</span>}
                    {!m.read && <span className="size-2 shrink-0 rounded-full bg-danger" aria-label="Unread" />}
                  </button>
                </li>
              );
            })}
          </ul>

          {open ? (
            <article className="clip-corner flex min-h-0 flex-col border border-line bg-panel/90 p-3 lg:p-5">
              <button type="button" onClick={() => setOpenId(null)} className="mb-1 self-start text-xs text-muted hover:text-fg sm:hidden">
                ◂ Inbox
              </button>
              <div className="flex items-start gap-2">
                <span aria-hidden className="text-3xl">
                  {MAIL_ICONS[open.kind] ?? '✉'}
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-xl font-bold uppercase leading-tight tracking-wide lg:text-2xl">{open.title}</h2>
                  <p className="text-[11px] text-muted">
                    From the FireTech team · {sentText(open.sentAt, now)}
                    {open.expiresAt ? ` · ${expiryText(open.expiresAt, now)}` : ''}
                  </p>
                </div>
              </div>
              <p className="mt-3 min-h-0 flex-1 overflow-y-auto whitespace-pre-line text-sm leading-relaxed text-fg/90">{open.body}</p>
              <div className="mt-3 flex items-center gap-2 border-t border-line/60 pt-2">
                {giftText(open) && (
                  <span className={`clip-corner-sm border px-2.5 py-1 font-mono text-base font-bold ${open.claimed ? 'border-line text-muted line-through' : 'border-accent text-accent'}`}>{giftText(open)}</span>
                )}
                {holds(open) ? (
                  <button
                    type="button"
                    onClick={() => actions.claimMail(open.id)}
                    className="clip-corner ml-auto px-6 py-2 font-display font-bold uppercase tracking-[0.2em] text-ink"
                    style={{ background: 'linear-gradient(100deg, #ff5a1f, #ffb400)' }}
                  >
                    Claim
                  </button>
                ) : (
                  <>
                    {giftText(open) && <span className="text-xs text-success">✓ Claimed</span>}
                    <button
                      type="button"
                      onClick={() => {
                        actions.deleteMail(open.id);
                        setOpenId(null);
                      }}
                      className="ml-auto text-xs text-muted underline hover:text-danger"
                    >
                      Delete
                    </button>
                  </>
                )}
              </div>
            </article>
          ) : (
            <p className="hidden self-center text-center text-sm text-muted sm:block">Pick a mail to read it.</p>
          )}
        </div>
      )}
    </GameScreen>
  );
}
