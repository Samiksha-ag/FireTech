import { itemById } from '@firetech/shared/constants';

/** The move the MVP card plays: their equipped emote, or the victory pose. */
export function mvpEmote(outfit) {
  const it = outfit?.emote ? itemById(outfit.emote) : null;
  return it?.slot === 'emote' ? it.style : 'victory';
}

/** The three numbers on the MVP card. */
export function mvpStats(mvp) {
  return [
    { label: 'Points', value: String(mvp.score) },
    { label: 'Right', value: String(mvp.correct) },
    { label: 'Avg time', value: mvp.avgLatencyMs == null ? '—' : `${(mvp.avgLatencyMs / 1000).toFixed(1)}s` },
  ];
}
