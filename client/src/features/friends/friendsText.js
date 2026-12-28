// Pure helpers for the friends list.
import { PRESENCE } from '@firetech/shared/constants';

export const STATUS = {
  [PRESENCE.ONLINE]: { label: 'Online', dot: 'bg-success', text: 'text-success', ring: '#4ade80', order: 0 },
  [PRESENCE.IN_MATCH]: { label: 'In match', dot: 'bg-warn', text: 'text-warn', ring: '#ffb400', order: 1 },
  [PRESENCE.OFFLINE]: { label: 'Offline', dot: 'bg-muted/50', text: 'text-muted', ring: null, order: 2 },
};

/** Friends in three groups, each sorted: [{ status, label, friends }], empty groups left out. */
export function groupFriends(list) {
  const sorted = sortFriends(list);
  return [PRESENCE.ONLINE, PRESENCE.IN_MATCH, PRESENCE.OFFLINE]
    .map((status) => ({ status, label: STATUS[status].label, friends: sorted.filter((f) => (STATUS[f.status] ? f.status : PRESENCE.OFFLINE) === status) }))
    .filter((g) => g.friends.length);
}

/** Online first, then in a match, then offline; by name inside each group. */
export function sortFriends(list) {
  return [...list].sort(
    (a, b) => (STATUS[a.status]?.order ?? 3) - (STATUS[b.status]?.order ?? 3) || a.username.localeCompare(b.username),
  );
}
