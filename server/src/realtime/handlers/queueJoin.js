/** queue:join { mode, arena, difficulty, ranked, partyId? } */
export default function queueJoin({ uid, data, service }) {
  return service.joinQueue(uid, data);
}
