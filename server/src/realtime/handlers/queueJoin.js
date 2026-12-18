/** queue:join { mode, arena, ranked, characterId?, language?, partyId? }: the level picks the difficulty. */
export default function queueJoin({ uid, data, service }) {
  return service.joinQueue(uid, data);
}
