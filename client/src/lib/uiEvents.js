// Small page-wide signals between parts of the UI that don't share a parent.

/** The lobby's "+ Invite" seat asks the Friends panel to open. */
export const OPEN_FRIENDS = 'firetech:open-friends';
export const openFriends = () => window.dispatchEvent(new Event(OPEN_FRIENDS));
