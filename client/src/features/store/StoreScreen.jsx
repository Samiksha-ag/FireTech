import { useEffect, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { WARDROBE, OUTFIT_SLOTS, SLOT_NAMES, ROOM_CARD, characterById, itemById } from '@firetech/shared/constants';
import GameScreen from '../../components/GameScreen.jsx';
import TurntableFigure from '../../components/TurntableFigure.jsx';
import ItemIcon from '../../components/outfit/ItemIcon.jsx';
import { Platform } from '../home/LobbyStage.jsx';
import { RARITY_LOOK, SLOT_ICONS, itemStatus, tryOn, shelf } from './storeText.js';

/**
 * The Store and Wardrobe in one: pick a category on the left, tap an item to
 * try it on your character in the middle, then buy it with coins or wear it.
 * Everything here is for looks only. Legend pieces need a high level and many
 * matches, so they mark a player who has played a lot.
 */
export default function StoreScreen({ me, profile, characterId, onBuy, onWear, onPass = null, onBuyCards = null, startTab = 'top', onClose }) {
  const [slot, setSlot] = useState(startTab);
  const [pickedId, setPickedId] = useState(null);
  const [sure, setSure] = useState(false); // buying asks twice
  const [wearNext, setWearNext] = useState(null); // put on what was just bought
  const calm = useReducedMotion();
  const c = characterById(characterId);
  const level = profile?.level.level ?? 0;
  const items = shelf(WARDROBE, slot, profile?.owned ?? []);
  const picked = pickedId ? itemById(pickedId) : null;
  const outfit = profile?.outfit ?? {};
  const status = picked ? itemStatus(picked, profile) : null;

  // Bought: wear it straight away.
  useEffect(() => {
    if (wearNext && profile?.owned?.includes(wearNext)) {
      onWear({ [itemById(wearNext).slot]: wearNext });
      setWearNext(null);
    }
  }, [wearNext, profile?.owned, onWear]);

  const pick = (id) => {
    setPickedId(id === pickedId ? null : id);
    setSure(false);
  };

  function act() {
    if (!picked) return;
    if (status.kind === 'wearing') onWear({ [picked.slot]: null });
    else if (status.kind === 'owned') onWear({ [picked.slot]: picked.id });
    else if (status.kind === 'pass') onPass?.();
    else if (status.kind === 'buy') {
      if (!sure) return setSure(true);
      setSure(false);
      setWearNext(picked.id);
      onBuy(picked.id);
    }
  }

  const tabs = [
    ...OUTFIT_SLOTS.map((s) => ({ id: s, label: SLOT_NAMES[s], icon: SLOT_ICONS[s], badge: outfit[s] ? '✓' : null })),
    ...(onBuyCards ? [{ id: 'cards', label: 'Cards', icon: '🔑', badge: profile?.roomCards ? String(profile.roomCards) : null }] : []),
  ];
  const rarity = picked ? RARITY_LOOK[picked.rarity] : null;

  return (
    <GameScreen
      title="Store"
      icon="🛒"
      me={me}
      profile={profile}
      characterId={characterId}
      onClose={onClose}
      tabs={tabs}
      tab={slot}
      onTab={(s) => {
        setSlot(s);
        setPickedId(null);
        setSure(false);
      }}
      scroll={false}
    >
      {slot === 'cards' ? (
        <CardsShelf profile={profile} onBuy={onBuyCards} />
      ) : (
      <div className="grid h-full grid-cols-[minmax(150px,38%)_1fr] gap-2 lg:gap-4 portrait:grid-cols-1 portrait:grid-rows-[46%_1fr]">
        {/* you, trying it on */}
        <div className="relative min-h-0">
          <div aria-hidden className="absolute inset-0" style={{ background: `radial-gradient(ellipse 60% 60% at 50% 62%, ${rarity?.hue ?? c.primary}33, transparent 70%)` }} />
          <div className="absolute bottom-[26%] left-1/2 top-[2%] flex -translate-x-1/2 flex-col items-center justify-end portrait:bottom-[30%]">
            <div className="relative min-h-0 flex-1">
              <TurntableFigure characterId={c.id} level={level} outfit={tryOn(outfit, picked)} emote={previewEmote(slot, picked, outfit)} emoteLoop className="h-full" />
            </div>
            <Platform hue={rarity?.hue ?? c.primary} calm={calm} />
          </div>

          {/* what you picked, and the button for it */}
          <div className="clip-corner absolute inset-x-0 bottom-0 border bg-ink/85 p-2 backdrop-blur lg:p-3" style={{ borderColor: rarity ? `${rarity.hue}88` : 'var(--color-line)' }}>
            {picked ? (
              <>
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="truncate font-display text-base font-bold uppercase tracking-wide lg:text-xl">{picked.name}</h2>
                  <span className="shrink-0 font-display text-[10px] font-bold uppercase tracking-widest lg:text-xs" style={{ color: rarity.hue }}>
                    {rarity.name}
                  </span>
                </div>
                <ActionButton status={status} item={picked} sure={sure} onClick={act} />
              </>
            ) : (
              <p className="py-1 text-center text-xs text-muted lg:text-sm">Tap an item to try it on. Everything here is just for looks.</p>
            )}
          </div>
        </div>

        {/* the items in this category */}
        <div className="grid min-h-0 auto-rows-max grid-cols-2 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-3 lg:gap-2.5 xl:grid-cols-4" role="listbox" aria-label={SLOT_NAMES[slot]}>
          {items.map((it) => (
            <ItemCard key={it.id} item={it} status={itemStatus(it, profile)} picked={it.id === pickedId} onPick={() => pick(it.id)} />
          ))}
        </div>
      </div>
      )}
    </GameScreen>
  );
}

/**
 * Room Cards: one starts one Custom Room match (the host's card; joining is
 * free). Bought with coins earned by playing, never with money.
 */
function CardsShelf({ profile, onBuy }) {
  const [count, setCount] = useState(1);
  const [sure, setSure] = useState(false);
  const have = profile?.roomCards ?? 0;
  const coins = profile?.coins ?? 0;
  const cost = ROOM_CARD.price * count;
  const short = coins < cost;
  useEffect(() => setSure(false), [count, have]);
  return (
    <div className="mx-auto grid h-full max-w-3xl items-center gap-3 sm:grid-cols-[minmax(180px,40%)_1fr]">
      <div className="clip-corner relative mx-auto aspect-[3/4] w-40 overflow-hidden border-2 border-accent shadow-[0_0_40px_-8px] shadow-orange-500 sm:w-48 lg:w-56" style={{ background: 'linear-gradient(160deg, #ff5a1f, #ffb400 55%, #1a1210)' }}>
        <div aria-hidden className="absolute inset-2 border border-ink/40" />
        <div className="absolute inset-0 flex flex-col items-center justify-center text-ink">
          <span aria-hidden className="text-5xl lg:text-6xl">🔑</span>
          <span className="mt-1 font-display text-xl font-bold uppercase tracking-[0.2em] lg:text-2xl">Room Card</span>
          <span className="font-display text-[10px] font-bold uppercase tracking-[0.3em] opacity-75">FireTech · Custom</span>
        </div>
        <span className="absolute right-2 top-2 bg-ink px-1.5 font-mono text-xs font-bold text-accent">×{have}</span>
      </div>
      <div className="clip-corner border border-line bg-panel/90 p-3 lg:p-4">
        <h2 className="font-display text-xl font-bold uppercase tracking-wider">Room Card</h2>
        <p className="mt-1 text-xs text-fg/80 lg:text-sm">Host a private match with friends: 1v1, 2v2, 3v3, 4v4 or Free-for-all. One card is used when you, the host, start a match. Joining someone's room is free.</p>
        <p className="mt-2 text-sm">
          You have <b className="text-accent">{have}</b> card{have === 1 ? '' : 's'}.
        </p>
        <div className="mt-2 flex items-center gap-2" role="group" aria-label="How many">
          <button type="button" onClick={() => setCount((n) => Math.max(1, n - 1))} disabled={count <= 1} className="clip-corner-sm size-8 border border-line font-bold disabled:opacity-40" aria-label="One fewer">
            −
          </button>
          <span className="w-8 text-center font-mono text-lg font-bold">{count}</span>
          <button type="button" onClick={() => setCount((n) => Math.min(ROOM_CARD.maxBuy, n + 1))} disabled={count >= ROOM_CARD.maxBuy} className="clip-corner-sm size-8 border border-line font-bold disabled:opacity-40" aria-label="One more">
            +
          </button>
          <span className="ml-auto font-mono text-sm">
            <span className="text-accent">◆</span> {cost}
          </span>
        </div>
        {short ? (
          <p className="clip-corner-sm mt-2 w-full border border-line py-2 text-center font-display text-sm font-bold uppercase tracking-wider text-muted">
            Need <span className="text-accent">◆ {cost - coins}</span> more · play to earn
          </p>
        ) : (
          <button
            type="button"
            onClick={() => {
              if (!sure) return setSure(true);
              setSure(false);
              onBuy(count);
            }}
            className="clip-corner-sm mt-2 w-full py-2 font-display text-sm font-bold uppercase tracking-wider text-ink lg:py-2.5 lg:text-base"
            style={{ background: 'linear-gradient(100deg, #ff5a1f, #ffb400)' }}
          >
            {sure ? `Tap again · ◆ ${cost}` : `Buy ${count} · ◆ ${cost}`}
          </button>
        )}
        <p className="mt-2 text-[10px] text-muted">Coins come only from playing. Nothing here is sold for money.</p>
      </div>
    </div>
  );
}

function ItemCard({ item, status, picked, onPick }) {
  const r = RARITY_LOOK[item.rarity];
  const legend = item.rarity === 'legend';
  return (
    <button
      type="button"
      role="option"
      aria-selected={picked}
      onClick={onPick}
      className={`clip-corner-sm relative flex flex-col border-2 p-1.5 text-left transition-transform hover:-translate-y-0.5 ${picked ? 'shadow-[0_0_22px_-4px]' : ''}`}
      style={{
        borderColor: picked ? r.hue : `${r.hue}55`,
        background: `linear-gradient(170deg, ${r.hue}${legend ? '40' : '26'}, #0d0d10 70%)`,
        color: r.hue,
      }}
    >
      <span className="relative grid aspect-[4/3] place-items-center overflow-hidden">
        {legend && <span aria-hidden className="absolute inset-2 rounded-full blur-xl" style={{ background: `${r.hue}44` }} />}
        <ItemIcon item={item} className={`relative h-full max-h-28 w-auto ${status.kind === 'locked' || status.kind === 'pass' ? 'opacity-70 saturate-75' : ''}`} />
      </span>
      <span className="mt-1 truncate font-display text-xs font-bold uppercase tracking-wide text-fg lg:text-sm">{item.name}</span>
      <span className="flex items-center justify-between gap-1 text-[10px] lg:text-xs">
        <span className="font-bold uppercase tracking-wider">{r.name}</span>
        <StatusChip status={status} item={item} />
      </span>
      {status.kind === 'wearing' && <span className="absolute left-1 top-1 bg-success px-1 font-display text-[9px] font-bold uppercase text-ink">{item.slot === 'emote' ? 'Equipped' : 'Wearing'}</span>}
    </button>
  );
}

function StatusChip({ status, item }) {
  if (status.kind === 'wearing' || status.kind === 'owned') return <span className="font-bold text-success">{item.price === 0 ? 'Free' : 'Owned'}</span>;
  if (status.kind === 'locked') return <span className="truncate text-muted">🔒 {status.why}</span>;
  if (status.kind === 'pass') return <span className="truncate font-bold text-accent">🎫 Pass · Tier {status.tier}</span>;
  return (
    <span className={`font-mono font-bold ${status.kind === 'short' ? 'text-muted' : 'text-accent'}`}>
      <span className="text-accent">◆</span> {item.price}
    </span>
  );
}

function ActionButton({ status, item, sure, onClick }) {
  const base = 'clip-corner-sm mt-1.5 w-full py-2 font-display text-sm font-bold uppercase tracking-wider lg:py-2.5 lg:text-base';
  if (status.kind === 'locked') {
    return (
      <p className={`${base} border border-line text-center text-muted`}>
        🔒 Unlocks at {status.why}
      </p>
    );
  }
  if (status.kind === 'pass') {
    return (
      <button type="button" onClick={onClick} className={`${base} border border-accent/70 bg-ink/60 text-accent hover:bg-accent/10`}>
        🎫 Tech Pass · Tier {status.tier} ▸
      </button>
    );
  }
  if (status.kind === 'short') {
    return (
      <p className={`${base} border border-line text-center text-muted`}>
        Need <span className="text-accent">◆ {status.need}</span> more · play to earn
      </p>
    );
  }
  const emote = item.slot === 'emote';
  const label = { wearing: emote ? 'Unequip' : 'Take off', owned: emote ? 'Equip for MVP' : 'Wear', buy: sure ? `Tap again · ◆ ${item.price}` : `Buy · ◆ ${item.price}` }[status.kind];
  const look = status.kind === 'buy' ? 'text-ink' : status.kind === 'wearing' ? 'border border-line bg-panel text-fg hover:border-danger hover:text-danger' : 'bg-success text-ink';
  return (
    <button type="button" onClick={onClick} className={`${base} ${look}`} style={status.kind === 'buy' ? { background: 'linear-gradient(100deg, #ff5a1f, #ffb400)' } : undefined}>
      {label}
    </button>
  );
}

/** The move on the preview: the emote you're looking at, or on the Emotes tab the one you have equipped. */
function previewEmote(slot, picked, outfit) {
  if (picked?.slot === 'emote') return picked.style;
  return slot === 'emote' && outfit.emote ? (itemById(outfit.emote)?.style ?? null) : null;
}
