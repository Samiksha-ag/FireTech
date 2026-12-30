import { useEffect } from 'react';
import { characterById } from '@firetech/shared/constants';
import CharacterAvatar from './CharacterAvatar.jsx';

/**
 * A full-screen game page, the same frame everywhere: a top bar with you, your
 * coins, the page's title and ✕; an optional rail of tabs on the left; the
 * content; and an optional figure on the right. Esc closes.
 */
export default function GameScreen({ title, icon = null, me = null, profile = null, characterId = null, onClose, tabs = null, tab = null, onTab = null, topTabs = null, aside = null, footer = null, children, scroll = true, bodyClassName = '' }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('[aria-modal="true"]') && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <main className="relative flex h-dvh w-full flex-col overflow-hidden select-none">
      <GameBackdrop />

      <header className="relative z-10 flex h-12 shrink-0 items-center gap-2 px-2 lg:h-16 lg:gap-3 lg:px-4">
        {me && <MiniProfile me={me} profile={profile} characterId={characterId ?? profile?.characterId} />}
        {profile && (
          <span className="clip-corner-sm hidden items-center gap-1.5 border border-accent/40 bg-ink/70 px-2.5 py-1 font-mono text-sm font-bold sm:flex" title="Coins">
            <span className="text-accent">◆</span> {profile.coins}
          </span>
        )}
        {topTabs && <div className="mx-auto min-w-0">{topTabs}</div>}
        <div className={`flex shrink-0 items-center gap-2 lg:gap-3 ${topTabs ? '' : 'ml-auto'}`}>
          <h1 className="flex items-center gap-2 font-display text-base font-bold uppercase tracking-wider lg:text-2xl">
            {icon && (
              <span aria-hidden className="grid size-6 place-items-center bg-accent text-sm text-ink lg:size-8 lg:text-base">
                {icon}
              </span>
            )}
            {title}
          </h1>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            title="Close (Esc)"
            className="grid size-9 place-items-center border border-line bg-ink/70 text-xl leading-none text-fg/90 hover:border-danger hover:text-danger lg:size-11 lg:text-2xl"
          >
            ✕
          </button>
        </div>
      </header>

      <div className="relative z-10 flex min-h-0 flex-1 gap-2 px-2 pb-2 lg:gap-4 lg:px-4 lg:pb-4 portrait:flex-col">
        {tabs && <TabRail tabs={tabs} tab={tab} onTab={onTab} />}
        <section className={`min-h-0 min-w-0 flex-1 ${scroll ? 'overflow-y-auto' : 'overflow-hidden'} ${bodyClassName}`}>{children}</section>
        {aside && <aside className="relative hidden w-[24%] max-w-sm shrink-0 md:block portrait:hidden">{aside}</aside>}
      </div>

      {footer && <div className="relative z-10 shrink-0">{footer}</div>}
    </main>
  );
}

/** Molten Forge: a charcoal room with ember light from the top right, a teal glow low left and gold slashes, behind every game page. */
export function GameBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute inset-0" style={{ background: 'linear-gradient(160deg, #1b1512 0%, #0f0e11 55%, #0a0a0c 100%)' }} />
      <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 60% 70% at 85% 10%, #ff5a1f40, transparent 70%), radial-gradient(ellipse 50% 50% at 10% 100%, #14e0c81f, transparent 70%)' }} />
      <div
        className="absolute inset-0 opacity-[0.06]"
        style={{ backgroundImage: 'repeating-linear-gradient(135deg, #fff 0 1px, transparent 1px 22px)' }}
      />
      {/* gold slashes in the top-right corner */}
      <div className="absolute -right-6 top-3 h-1 w-24 rotate-[35deg] bg-accent/80" />
      <div className="absolute -right-2 top-8 h-0.5 w-16 rotate-[35deg] bg-accent/50" />
    </div>
  );
}

function MiniProfile({ me, profile, characterId }) {
  const c = characterById(characterId);
  return (
    <div className="clip-corner-sm flex min-w-0 items-center gap-2 py-0.5 pl-0.5 pr-3" style={{ background: `linear-gradient(100deg, ${c.secondary}cc, #0d0d1099 80%)` }}>
      <span className="shrink-0 overflow-hidden border-2" style={{ borderColor: c.primary }}>
        <CharacterAvatar characterId={c.id} size={32} />
      </span>
      <span className="min-w-0 leading-tight">
        <span className="block max-w-28 truncate font-display text-sm font-bold uppercase tracking-wide">{me.username}</span>
        {profile && <span className="block font-mono text-[10px] text-accent">LV {profile.level.level}</span>}
      </span>
    </div>
  );
}

/** The left rail of tabs: the open one in gold. On an upright phone it becomes a row on top. */
export function TabRail({ tabs, tab, onTab }) {
  return (
    <nav
      role="tablist"
      aria-orientation="vertical"
      className="flex w-28 shrink-0 flex-col gap-1.5 overflow-y-auto lg:w-48 lg:gap-2 portrait:w-auto portrait:flex-row portrait:overflow-x-auto"
    >
      {tabs.map((t) => {
        const on = t.id === tab;
        return (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onTab(t.id)}
            className={`clip-corner-sm relative flex shrink-0 items-center justify-between gap-2 border px-2.5 py-2 text-left font-display text-xs font-bold uppercase tracking-wider lg:px-4 lg:py-3.5 lg:text-base ${
              on ? 'border-accent bg-accent text-ink shadow-[0_0_18px_-4px] shadow-accent' : 'border-line bg-panel/85 text-fg/85 hover:border-accent/60'
            }`}
          >
            <span className="line-clamp-2 min-w-0 leading-tight">
              {t.icon && <span aria-hidden>{t.icon} </span>}
              {t.label}
            </span>
            {t.badge ? <span className={`px-1 font-mono text-[10px] ${on ? 'bg-ink text-accent' : 'bg-danger text-white'}`}>{t.badge}</span> : null}
            {on && <span aria-hidden className="absolute -left-px bottom-1 top-1 w-1 bg-ink/40" />}
          </button>
        );
      })}
    </nav>
  );
}

/** Tabs in a row at the top (Solo · Duo · Squad, Level · Rank), each with its own colour. */
export function SegmentTabs({ items, value, onChange, label }) {
  return (
    <div role="tablist" aria-label={label} className="clip-corner-sm flex border border-line bg-ink/70 p-0.5">
      {items.map((it) => {
        const on = it.id === value;
        return (
          <button
            key={it.id}
            type="button"
            role="tab"
            aria-selected={on}
            disabled={it.disabled}
            title={it.title}
            onClick={() => onChange(it.id)}
            className="relative px-3 py-1 font-display text-xs font-bold uppercase tracking-widest disabled:opacity-35 lg:px-6 lg:py-1.5 lg:text-base"
            style={on ? { background: it.hue ?? 'var(--color-accent)', color: '#0d0d10' } : { color: it.hue ?? 'var(--color-fg)' }}
          >
            {it.label}
          </button>
        );
      })}
    </div>
  );
}
