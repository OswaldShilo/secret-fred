// Small text helpers shared by pages. Pure, unit-tested in web/test.

/** plural(1, 'person', 'people') → "1 person"; plural(3, 'person', 'people') → "3 people". */
export function plural(n: number, one: string, many = one + 's'): string {
  return `${n} ${n === 1 ? one : many}`;
}
export const people = (n: number) => plural(n, 'person', 'people');

export const MIN_DRAW = 3;

/** Why the draw can't run yet, or '' when it can. */
export function drawBlocker(memberCount: number): string {
  if (memberCount >= MIN_DRAW) return '';
  return `Need at least ${MIN_DRAW} people — ${memberCount} joined`;
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
/**
 * Sort key for free-text exchange dates ("Fri 25 Dec", "Dec 25", "2 Jan"): the next such day on or after
 * `now` minus 60 days, so a just-passed exchange still sorts first. Unreadable dates sort last.
 */
export function exchangeTime(text: string, now = new Date()): number {
  const s = text.toLowerCase();
  const m = s.match(/(\d{1,2})\s*([a-z]{3})/) ?? s.match(/([a-z]{3})[a-z]*\s*(\d{1,2})/);
  if (!m) return Infinity;
  const [day, mon] = /\d/.test(m[1]) ? [+m[1], m[2]] : [+m[2], m[1]];
  const month = MONTHS.indexOf(mon);
  if (month < 0 || day < 1 || day > 31) return Infinity;
  const floor = now.getTime() - 60 * 864e5;
  let t = new Date(now.getFullYear(), month, day).getTime();
  if (t < floor) t = new Date(now.getFullYear() + 1, month, day).getTime();
  return t;
}

/** "3 of 10 joined": the target never shows below the real count. */
export function joinedOf(count: number, expected: number | undefined): string {
  return `${count} of ${Math.max(expected || count, count)} joined`;
}

/** Money the Indian way: inr(1000) → "₹1,000", inr(150000) → "₹1,50,000". Use it wherever money shows. */
export function inr(amount: number): string {
  return '₹' + Math.round(Number(amount) || 0).toLocaleString('en-IN');
}

/** The invite preview's first line: the host's name when known, never "You invited you to". */
export function inviteKicker(hostName: string): string {
  const n = hostName.trim();
  return `${n || 'Your host'} invited you to`;
}

/**
 * The city to preselect on /join: your own (profile) city if it's on the list, else the host's, else ''
 * (nothing preselected, so the form asks you to pick one instead of silently defaulting to the first city).
 */
export function defaultCity(profileCity: string | undefined, hostCity: string | undefined, cities: readonly string[]): string {
  for (const c of [profileCity, hostCity]) if (c && cities.includes(c)) return c;
  return '';
}

/** The full line: on the invite preview and in the WhatsApp text. */
export const FREE_GIFT = 'Free gift: a letter, note or voice message';
/** Short form for tiles, chips and headers, where the full line would wrap. */
export const FREE_SHORT = 'Free gift';
/** In a tile or table: "₹800", or "Free gift". */
export function budgetText(amount: number, type?: string | null): string {
  return type === 'free' ? FREE_SHORT : inr(amount);
}
/** In a chip or header: "Budget ₹800", or "Free gift". */
export function budgetLabel(amount: number, type?: string | null): string {
  return type === 'free' ? FREE_SHORT : `Budget ${inr(amount)}`;
}
