// Today's date, puzzle number and seeded random numbers.
const now = new Date();
export const dateKey = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
const EPOCH = Date.UTC(2026, 0, 1);
export const dayNumber = Math.floor((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - EPOCH) / 86400000) + 1;
export function hashStr(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
export function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export const TOTAL_LEVELS = 5;
export const STORE_KEY = 'dropdle-' + dateKey;

// Each day is all moving obstacles or all floors.
export function levelTypeFor(key) { return mulberry32(hashStr('type:' + key))() < 0.5 ? 'floors' : 'movers'; }
// For trying out either type while developing: http://localhost:4173/?type=floors (ignored on the live site)
const forced = ['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).get('type');
export const levelType = ['floors', 'movers'].includes(forced) ? forced : levelTypeFor(dateKey);
