import { describe, expect, it } from 'vitest';
import { commitHash, receiptRoot, sha256Hex, verifySlip } from '../src/receipt';
import { runDraw } from '../src/draw';
import { codeFrom } from '../src/constants';

describe('fairness receipt', () => {
  it('sha256 matches a known vector', async () => {
    expect(await sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  it('hash = sha256(code|giver|receiver|salt) and every slip verifies against the published list', async () => {
    const ids = ['a', 'b', 'c', 'd', 'e'];
    const res = runDraw(ids, [['a', 'b']]);
    if (!res.ok) throw new Error('expected a draw');
    const salts = Object.fromEntries(ids.map((g, i) => [g, `00000000000000${i}${i}`]));
    const hashes: Record<string, string> = {};
    for (const g of ids) hashes[g] = await commitHash('FRND26', g, res.pairs[g], salts[g]);
    expect(hashes.a).toBe(await sha256Hex(`FRND26|a|${res.pairs.a}|${salts.a}`));
    const published = Object.values(hashes).sort();
    for (const g of ids) {
      const v = await verifySlip('FRND26', g, res.pairs[g], salts[g], published);
      expect(v.index).toBeGreaterThanOrEqual(0);
      expect(v.total).toBe(5);
    }
    // A guess at someone else's receiver without their salt does not verify.
    const wrong = await verifySlip('FRND26', 'a', res.pairs.a, 'deadbeefdeadbeef', published);
    expect(wrong.index).toBe(-1);
  });

  it('root is the first 10 hex of sha256(sorted hashes joined), independent of input order', async () => {
    const hs = ['ff', '00', 'aa'];
    const root = await receiptRoot(hs);
    expect(root).toBe((await sha256Hex('00aaff')).slice(0, 10));
    expect(await receiptRoot(hs.slice().reverse())).toBe(root);
    expect(root).toMatch(/^[0-9a-f]{10}$/);
  });

  it('codeFrom reads links and typed codes', () => {
    expect(codeFrom('https://x.in/join/frnd26')).toBe('FRND26');
    expect(codeFrom(' FRND26 ')).toBe('FRND26');
    expect(codeFrom('hello')).toBeNull();
  });
});
