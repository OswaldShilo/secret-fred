// The draw bowl (docs/enhance/motion-spec.md moment 5): a wide Santa Red bowl with a gold rim band, six BLANK
// cream slips, a cloth dome lid with gold seams and the wax seal at the front. The slips carry no names and no
// pair data: the host's page never holds any (rule 1). Used by components/DrawBowl.astro and /g/manage.
// Paint order matters: inner rim → slips → bowl front, so a slip moving down disappears behind the rim.

/** The six slip start offsets (dx, dy, rotation°) relative to the bowl's mouth, from the spec. */
export const SLIPS: [number, number, number][] = [
  [-96, -64, -18],
  [-54, -94, 12],
  [-16, -72, -8],
  [28, -104, 22],
  [68, -76, -14],
  [96, -54, 16],
];

const SEAL =
  '<path d="M35 3c5 0 7 4 11 5s9-1 12 3 1 8 3 11 6 6 5 11-5 6-6 10 1 9-3 12-8 0-11 2-6 6-11 6-7-4-11-5-9 1-12-3-1-8-3-11-6-6-5-11 5-6 6-10-1-9 3-12 8 0 11-2 6-6 11-6z" fill="#C8323A"/><circle cx="35" cy="35" r="20" fill="none" stroke="#8E1F26" stroke-width="2"/><path d="M35 22l3.8 8.3 9 .9-6.8 6 2 8.9L35 41.4l-8 4.7 2-8.9-6.8-6 9-.9z" fill="#F2B33D"/>';

/** sealed: the resting state after names are picked (lid on, seal on, no slips). */
export function bowlSVG(sealed = false, id = 'drawBowl'): string {
  const slips = SLIPS.map(
    (_, i) =>
      `<g class="slip" data-i="${i}"><g class="slip-paper"><rect x="146" y="106" width="28" height="18" rx="2" fill="#FFF8EF" stroke="#E7D6BC"/><path d="M146 112h28" stroke="#E7D6BC"/></g></g>`,
  ).join('');
  return `<svg class="draw-bowl${sealed ? ' sealed' : ''}" id="${id}" viewBox="0 0 320 230" role="img" aria-label="${sealed ? 'The names bowl, sealed' : 'The names bowl'}">
    <g class="bowl-body">
      <ellipse cx="160" cy="214" rx="96" ry="9" fill="rgba(0,0,0,.18)"/>
      <ellipse cx="160" cy="118" rx="118" ry="22" fill="#8E1F26"/>
      ${slips}
      <path d="M42 118c0 54 52 92 118 92s118-38 118-92c0 12-52 24-118 24S42 130 42 118z" fill="#C8323A"/>
      <path d="M42 118c0 12 52 24 118 24s118-12 118-24v9c0 12-52 24-118 24S42 139 42 127z" fill="#F2B33D"/>
      <path d="M70 150c18 22 52 36 90 36" stroke="rgba(255,248,239,.25)" stroke-width="6" fill="none" stroke-linecap="round"/>
      <g class="lid">
        <path d="M44 120c0-58 52-96 116-96s116 38 116 96c0 12-52 22-116 22S44 132 44 120z" fill="#F7E3DC"/>
        <path d="M160 26v116M100 38c-16 26-20 58-14 98M220 38c16 26 20 58 14 98" stroke="#F2B33D" stroke-width="2.5" fill="none"/>
        <circle cx="160" cy="22" r="7" fill="#F2B33D"/>
      </g>
      <svg class="bowl-seal" x="136" y="108" width="48" height="48" viewBox="0 0 70 70">${SEAL}</svg>
    </g>
  </svg>`;
}
