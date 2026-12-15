// Remembers which guests opened their invitation/ticket on this phone, so the venue's
// "Scan to play" QR (/play) can take them straight into the games. The games themselves
// read the active participant from sessionStorage (per tab).
const REMEMBER_KEY = 'bdg.rememberedParticipants';
const ACTIVE_KEY = 'bdg.participantAccessToken';
const MAX_REMEMBERED = 4;

export function tokenFromProfileUrl(url) {
  try { return new URL(url).pathname.split('/').filter(Boolean).at(-1) || null; } catch { return null; }
}

export function rememberedParticipants() {
  try {
    const list = JSON.parse(window.localStorage.getItem(REMEMBER_KEY) || '[]');
    return Array.isArray(list) ? list.filter((item) => item?.token && item?.fullName) : [];
  } catch { return []; }
}

// entries: [{ token, fullName, participantCode, character }]
export function rememberParticipants(entries) {
  const fresh = entries.filter((entry) => entry?.token && entry?.fullName);
  if (!fresh.length) return;
  const codes = new Set(fresh.map((entry) => entry.participantCode));
  const merged = [...fresh.map((entry) => ({ ...entry, savedAt: Date.now() })), ...rememberedParticipants().filter((item) => !codes.has(item.participantCode))].slice(0, MAX_REMEMBERED);
  try { window.localStorage.setItem(REMEMBER_KEY, JSON.stringify(merged)); } catch { /* private mode: play buttons still work in this tab */ }
}

export function activateParticipant(token) {
  try { window.sessionStorage.setItem(ACTIVE_KEY, token); } catch { /* the game shows how to reopen from the profile */ }
}

export const GAMES = [
  // Same order as the event programme: the quiz comes first.
  { path: '/quiz/battle', label: 'Quiz Battle', icon: '❓', note: 'Answer live questions on stage' },
  { path: '/games/seafood-hunter', label: 'Seafood Hunter', icon: '🦀', note: 'Catch as much seafood as you can' },
];

// Which invitation page each guest came from, so the games can send them back to it
// (to switch between the quiz and Seafood Hunter). Kept per participant token.
const INVITATION_KEY = 'bdg.invitationPaths';
const isInvitationPath = (path) => /^\/(i|invite)\/[^/]+\/?$/.test(path || '');

export function rememberInvitationPath(token, path = window.location.pathname) {
  if (!token || !isInvitationPath(path)) return;
  try {
    const map = JSON.parse(window.localStorage.getItem(INVITATION_KEY) || '{}');
    map[token] = path;
    window.localStorage.setItem(INVITATION_KEY, JSON.stringify(map));
  } catch { /* private mode: the fallback link still works */ }
}

// The guest's invitation, or the "Scan to play" game picker when it is not known.
export function invitationPathFor(token) {
  try {
    const path = JSON.parse(window.localStorage.getItem(INVITATION_KEY) || '{}')[token];
    if (isInvitationPath(path)) return path;
  } catch { /* fall through */ }
  return '/play';
}
