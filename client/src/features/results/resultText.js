// What the result screen says and how it groups the standings. Plain functions,
// so they are tested without a browser.

/** Squad names for the scoreboard, by team number: "team-1" is Byte Wolves. */
export const TEAM_NAMES = Object.freeze(['Byte Wolves', 'Null Hawks', 'Stack Titans', 'Kernel Foxes', 'Pixel Rhinos', 'Cache Cobras']);

export const teamName = (team) => {
  const n = Number(String(team ?? '').replace(/\D+/g, ''));
  return n >= 1 ? TEAM_NAMES[(n - 1) % TEAM_NAMES.length] : 'Squad';
};

/** Team colours: yours teal, rivals warm. */
export const MY_HUE = '#14e0c8';
export const RIVAL_HUES = ['#ff5a1f', '#b06cff', '#f472b6', '#facc15', '#60a5fa'];

/**
 * The standings as the scoreboard shows them.
 * Teams: { kind: 'teams', mine: team, rivals: team[] }, each team
 * { id, name, hue, placement, score, players }; your team first.
 * Solo: { kind: 'solo', columns: [players, players] }, split down the middle.
 */
export function scoreboard(placements, myUid) {
  const me = placements.find((p) => p.uid === myUid);
  if (!me?.team) {
    const half = Math.ceil(placements.length / 2);
    return { kind: 'solo', columns: [placements.slice(0, half), placements.slice(half)] };
  }
  const order = [];
  const byTeam = new Map();
  for (const p of placements) {
    if (!byTeam.has(p.team)) {
      byTeam.set(p.team, []);
      order.push(p.team);
    }
    byTeam.get(p.team).push(p);
  }
  let rival = 0;
  const teams = order.map((id) => {
    const players = byTeam.get(id);
    const mine = id === me.team;
    return {
      id,
      name: teamName(id),
      hue: mine ? MY_HUE : RIVAL_HUES[rival++ % RIVAL_HUES.length],
      placement: Math.min(...players.map((p) => p.placement)),
      score: players.reduce((n, p) => n + (p.score ?? 0), 0),
      players,
      mine,
    };
  });
  return { kind: 'teams', mine: teams.find((t) => t.mine), rivals: teams.filter((t) => !t.mine) };
}

/** "2.4s", or a dash when they never answered. */
export const seconds = (ms) => (ms == null ? '—' : `${(ms / 1000).toFixed(1)}s`);

/** The big word at the top. */
export function headline({ won, placement }) {
  return won ? 'Victory' : `#${placement}`;
}
