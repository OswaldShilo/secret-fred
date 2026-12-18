// The fairness receipt (sealPairs() in reference/index.html).
// Uses Web Crypto, which exists both in browsers (secure contexts) and in Node 22 / Lambda.

export async function sha256Hex(text: string): Promise<string> {
  const buf = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const commitText = (code: string, giver: string, receiver: string, salt: string) =>
  `${code}|${giver}|${receiver}|${salt}`;

/** hash = SHA-256(code | giver | receiver | salt) */
export function commitHash(code: string, giver: string, receiver: string, salt: string): Promise<string> {
  return sha256Hex(commitText(code, giver, receiver, salt));
}

/** Receipt root = first 10 hex characters of SHA-256(sorted hashes joined). */
export async function receiptRoot(hashes: string[]): Promise<string> {
  return (await sha256Hex(hashes.slice().sort().join(''))).slice(0, 10);
}

/** Verify my slip: recompute my hash and find it on the published (sorted) list. Returns its index or -1. */
export async function verifySlip(
  code: string,
  giver: string,
  receiver: string,
  salt: string,
  published: string[],
): Promise<{ hash: string; index: number; total: number }> {
  const hash = await commitHash(code, giver, receiver, salt);
  const list = published.slice().sort();
  return { hash, index: list.indexOf(hash), total: list.length };
}
