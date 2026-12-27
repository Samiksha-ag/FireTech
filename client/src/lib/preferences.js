// Small choices worth remembering across visits, kept in this browser only.
const LANGUAGE_KEY = 'firetech.languages'; // { [arenaId]: languageId }

export function loadLanguages() {
  try {
    const v = JSON.parse(localStorage.getItem(LANGUAGE_KEY));
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
}

export function saveLanguages(byArena) {
  try {
    localStorage.setItem(LANGUAGE_KEY, JSON.stringify(byArena));
  } catch {
    // Private mode or storage full: the choice just isn't remembered.
  }
}

// The lobby's match setup: arena, mode and character, kept between pages and visits.
const SETUP_KEY = 'firetech.setup';

export function loadSetup() {
  try {
    const v = JSON.parse(localStorage.getItem(SETUP_KEY));
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
}

export function saveSetup(setup) {
  try {
    localStorage.setItem(SETUP_KEY, JSON.stringify(setup));
  } catch {
    // Not remembered; the lobby falls back to the defaults.
  }
}
