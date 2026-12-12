/** match:ready { matchId } */
export default function matchReady({ uid, data, service }) {
  return service.ready(uid, data);
}
