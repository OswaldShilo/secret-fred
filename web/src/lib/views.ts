// Small views shared by several pages (ported from reference/index.html).
import { fred3 } from './fredrick';
import { esc } from './ui';

export const organizersOnly = (organizerName: string, gid: string) =>
  `<section class="card empty-state">${fred3('Shh', 160, 'shh', 'hosts-only')}<h1 style="font-size:30px">Hosts only</h1><p class="muted">Only ${esc(organizerName)}, the host, can see this page.</p><a class="btn btn-red" href="/g/home?gid=${encodeURIComponent(gid)}">Go to the overview</a></section>`;

export const errorView = (msg: string) =>
  `<section class="card empty-state">${fred3('Wave', 160, 'stuck', 'err')}<h1 style="font-size:30px">Something's off</h1><p class="muted">${esc(msg)}</p><a class="btn btn-red" href="/groups">My groups</a></section>`;

/** Skeleton while a page loads (motion spec section 8): shows after 150 ms, pulses up to 3 times, then holds. */
export const loadingView = () =>
  `<div class="loading skel-page" aria-busy="true"><p class="sr-only" role="status">Fredrick is fetching your group…</p><div class="skel skel-kicker"></div><div class="skel skel-title"></div><div class="skel skel-line"></div><div class="skel-row"><div class="skel skel-card"></div><div class="skel skel-card"></div></div></div>`;

// Demo-only controls ("Try an impossible setup", "simulate a friend scanning") render only with
// PUBLIC_DEMO_MODE=true. The old PUBLIC_DEMO_TOOLS name no longer turns them on.
export const demoTools = () => String(import.meta.env.PUBLIC_DEMO_MODE ?? '') === 'true';
