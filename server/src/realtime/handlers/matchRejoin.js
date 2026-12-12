/** match:rejoin { matchId } — answered with one full match:state snapshot. */
export default function matchRejoin({ uid, data, service }) {
  return service.rejoin(uid, data);
}
