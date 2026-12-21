// Splitting a lobby into teams. Parties are never split; solo players fill the
// gaps, and bots fill whatever is left.

/**
 * First-fit decreasing: the biggest party first, each into the first team with
 * room. For these sizes (teams of 2 or 4, parties no bigger than a team) it
 * finds a packing whenever one exists, except for rare squad mixes it then
 * simply doesn't group (the queue tries other tickets).
 * @param {number[]} sizes   party sizes, in ticket order
 * @returns {number[][] | null} ticket indexes per team, or null if they don't fit
 */
export function packTeams(sizes, teamSize, teams) {
  const bins = Array.from({ length: teams }, () => ({ free: teamSize, items: [] }));
  const order = sizes.map((size, i) => ({ size, i })).sort((a, b) => b.size - a.size || a.i - b.i);
  for (const { size, i } of order) {
    const bin = bins.find((b) => b.free >= size);
    if (!bin) return null;
    bin.free -= size;
    bin.items.push(i);
  }
  return bins.map((b) => b.items);
}

/**
 * Team ids for every player: humans by party, then bots into the free slots.
 * @param {{ members: { uid: string }[] }[]} tickets
 * @param {string[]} botUids
 * @returns {Map<string, string>} uid → "team-1", "team-2", …
 */
export function assignTeams(tickets, botUids, teamSize) {
  const teams = (tickets.reduce((n, t) => n + t.members.length, 0) + botUids.length) / teamSize;
  if (!Number.isInteger(teams) || teams < 2) throw new RangeError(`${teamSize}-player teams don't divide this lobby`);
  const packed = packTeams(tickets.map((t) => t.members.length), teamSize, teams);
  if (!packed) throw new RangeError('These parties do not fit into teams');
  const teamOf = new Map();
  const bots = [...botUids];
  packed.forEach((items, i) => {
    const id = `team-${i + 1}`;
    for (const t of items) for (const m of tickets[t].members) teamOf.set(m.uid, id);
    let free = teamSize - items.reduce((n, t) => n + tickets[t].members.length, 0);
    while (free-- > 0) teamOf.set(bots.shift(), id);
  });
  return teamOf;
}
