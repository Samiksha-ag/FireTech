// Small page-wide signals between parts of the UI that don't share a parent.

/**
 * Asks the Friends panel to open: every tab, or only some (the lobby's arrow
 * shows just Friends and Recent). Anything but an array (a click event) means every tab.
 */
export const OPEN_FRIENDS = 'firetech:open-friends';
export const openFriends = (only = null) => window.dispatchEvent(new CustomEvent(OPEN_FRIENDS, { detail: { only: Array.isArray(only) ? only : null } }));
/** The lobby's arrow: opens the small Friends box, or closes it when it is open. */
export const toggleFriendsBox = (only) => window.dispatchEvent(new CustomEvent(OPEN_FRIENDS, { detail: { only, toggle: true } }));
