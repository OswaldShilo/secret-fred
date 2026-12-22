// Gift ideas for the wishlist: tap "+" on one and it lands in the "Add a wish" box, ready to tweak and add.
// Matched to the group's budget; a Free group (letter, note or voice message) gets made-by-you ideas.
// Pure, unit-tested in web/test.
import { LIMITS } from '@secret-fredrick/shared';

const FREE = [
  'A handwritten letter',
  'A voice note with a memory of us',
  'A playlist made for me',
  'A doodle or drawing',
  'A short poem',
  'Your favourite recipe, written out',
  'A photo collage',
  'A list of 10 things you like about me',
  'A book recommendation with a note',
  'A video message',
  'A homemade card',
  'A song you think I would love',
];
const SMALL = [
  'Scented candle',
  'Ceramic coffee mug',
  'Box of chocolates',
  'Small indoor plant',
  'Notebook and nice pen',
  'Fairy lights',
  'Cosy socks',
  'Keychain with my initial',
  'Pack of stickers',
  'Herbal tea sampler',
  'Phone stand',
  'Bookmark set',
];
const MID = [
  'Paperback I have been wanting',
  'Coffee beans from a local roaster',
  'Desk organiser',
  'Board game for two',
  'Insulated water bottle',
  'Wireless mouse',
  'Scarf or beanie',
  'Bath and body gift set',
  'Puzzle (500 pieces)',
  'Instant-camera film',
  'Plant with a nice pot',
  'Travel pouch',
];
const BIG = [
  'Wireless earbuds',
  'Bluetooth speaker',
  'Smart LED bulb',
  'Hardcover box set',
  'Desk lamp',
  'Power bank',
  'Fitness band',
  'Perfume',
  'Weekend bag',
  'Mechanical keyboard keycaps',
  'Cooking class voucher',
  'Hoodie from a brand I like',
];

/** The pool for a group: free ideas, or by budget (₹ under 700 / under 1500 / more). */
export function ideaPool(budgetInr: number, budgetType?: string): string[] {
  if (budgetType === 'free') return FREE;
  if (budgetInr < 700) return SMALL;
  if (budgetInr < 1500) return [...MID, ...SMALL.slice(0, 4)];
  return [...BIG, ...MID.slice(0, 4)];
}

/** `n` ideas not already on the list (case-insensitive), starting at `offset` so "More ideas" rotates. */
export function pickIdeas(pool: string[], have: string[], n = 8, offset = 0): string[] {
  const taken = new Set(have.map((w) => w.trim().toLowerCase()));
  const free = pool.filter((i) => !taken.has(i.toLowerCase()) && i.length <= LIMITS.wish);
  if (!free.length) return [];
  const start = ((offset % free.length) + free.length) % free.length;
  return [...free.slice(start), ...free.slice(0, start)].slice(0, Math.min(n, free.length));
}
