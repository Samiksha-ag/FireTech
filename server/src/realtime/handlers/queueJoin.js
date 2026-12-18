/** queue:join { mode, arena, ranked, characterId?, language? }: the level picks the difficulty; a party leader queues the party. */
export default function queueJoin({ uid, data, service }) {
  return service.joinQueue(uid, data);
}
