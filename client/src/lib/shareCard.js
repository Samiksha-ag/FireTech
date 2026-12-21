// The result card a player can share after a match: an image drawn on a canvas
// (nothing leaves the browser until they pick where to share it) and a line of
// text with a link back to the site. Only what the result screen already shows:
// their username, place, arena and how many they got right.
import { ARENAS } from '@firetech/shared/constants';

export const CARD_W = 1200;
export const CARD_H = 630; // the size link previews use

const arenaName = (id) => ARENAS.find((a) => a.id === id)?.name ?? 'FireTech';

/** Everything the card says, worked out once so the picture and the text agree. */
export function cardFacts({ username, placement, of, team = false, won = false, arena, right, answered, level = null }) {
  return {
    username,
    headline: won ? 'Champion' : `#${placement}`,
    place: won ? (team ? 'Last team standing' : 'Last one standing') : team ? `Team placed ${placement} of ${of}` : `Placed ${placement} of ${of}`,
    arena: arenaName(arena),
    score: answered ? `${right}/${answered} right` : null,
    level,
  };
}

export function shareText(facts, url) {
  const what = facts.headline === 'Champion' ? `I won a ${facts.arena} battle` : `I placed ${facts.headline} in a ${facts.arena} battle`;
  return `${what} on FireTech${facts.score ? ` (${facts.score})` : ''}. Think you can beat me? ${url}`;
}

/** Draws the card. Plain canvas, so no library and nothing fetched. */
export function drawCard(canvas, facts, { accent = '#22d3ee', url = '' } = {}) {
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const g = canvas.getContext('2d');
  const font = (weight, size, family = 'Rajdhani, "Inter Variable", system-ui, sans-serif') => `${weight} ${size}px ${family}`;

  g.fillStyle = '#07090d';
  g.fillRect(0, 0, CARD_W, CARD_H);
  const glow = g.createRadialGradient(CARD_W * 0.72, CARD_H * 0.45, 20, CARD_W * 0.72, CARD_H * 0.45, 520);
  glow.addColorStop(0, `${accent}55`);
  glow.addColorStop(1, '#07090d00');
  g.fillStyle = glow;
  g.fillRect(0, 0, CARD_W, CARD_H);
  // A cut-corner frame, the same shape as the cards in the app.
  g.strokeStyle = accent;
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(40, 24);
  g.lineTo(CARD_W - 24, 24);
  g.lineTo(CARD_W - 24, CARD_H - 40);
  g.lineTo(CARD_W - 40, CARD_H - 24);
  g.lineTo(24, CARD_H - 24);
  g.lineTo(24, 40);
  g.closePath();
  g.stroke();

  g.textBaseline = 'alphabetic';
  g.fillStyle = '#e6edf3';
  g.font = font(700, 54);
  g.fillText('FIRE', 80, 120);
  const fire = g.measureText('FIRE').width;
  g.fillStyle = accent;
  g.fillText('TECH', 80 + fire, 120);

  g.fillStyle = '#8392a5';
  g.font = font(700, 30);
  g.fillText(facts.place.toUpperCase(), 80, 230);

  g.fillStyle = facts.headline === 'Champion' ? accent : '#e6edf3';
  g.font = font(700, 150);
  g.fillText(facts.headline.toUpperCase(), 72, 370);

  g.fillStyle = '#e6edf3';
  g.font = font(600, 40);
  g.fillText(facts.arena, 80, 440);
  if (facts.score) {
    g.fillStyle = accent;
    g.fillText(facts.score, 80, 495);
  }

  g.fillStyle = '#8392a5';
  g.font = font(500, 28, '"Inter Variable", system-ui, sans-serif');
  const who = facts.level === null ? facts.username : `${facts.username} · LV ${facts.level}`;
  g.fillText(who, 80, CARD_H - 70);
  if (url) {
    g.textAlign = 'right';
    g.fillStyle = '#e6edf3';
    g.fillText(url.replace(/^https?:\/\//, ''), CARD_W - 80, CARD_H - 70);
    g.textAlign = 'left';
  }
  return canvas;
}
