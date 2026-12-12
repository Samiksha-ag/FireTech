/** queue:leave {} */
export default function queueLeave({ uid, service }) {
  return service.leaveQueue(uid);
}
