// Ported from reference/index.html constants.
export const ORDER_BY: Record<string, string> = {
  Pune: 'Dec 22',
  Mumbai: 'Dec 22',
  Bengaluru: 'Dec 21',
  Kochi: 'Dec 21',
  Chennai: 'Dec 21',
  Hyderabad: 'Dec 21',
  Delhi: 'Dec 20',
  Kolkata: 'Dec 20',
  Jaipur: 'Dec 20',
  Guwahati: 'Dec 19',
};
export const CITIES = Object.keys(ORDER_BY);
export const orderBy = (city: string) => ORDER_BY[city] || 'Dec 21';

export const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_RE = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/;

/** Pull a 6-character code out of a scanned QR payload or typed text. */
export function codeFrom(text: string): string | null {
  const m = String(text).match(/join\/([A-Za-z0-9]{6})/) || String(text).trim().match(/^([A-Za-z0-9]{6})$/);
  return m ? m[1].toUpperCase() : null;
}

export const LIMITS = {
  groupName: 40,
  personName: 30,
  wish: 60,
  wishes: 10,
  address: 200,
  minMembers: 3,
  maxMembers: 60,
  maxExpected: 50,
};
