/** match:leave { matchId } — exit the match; answered with match:left. */
export default function matchLeave({ uid, data, service }) {
  return service.leave(uid, data);
}
