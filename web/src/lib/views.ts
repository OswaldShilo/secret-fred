// Small views shared by several pages (ported from reference/index.html).
import { fredrick } from './fredrick';
import { esc } from './ui';

export const organizersOnly = (organizerName: string, gid: string) =>
  `<section class="card empty-state">${fredrick('shh', 170)}<h1 style="font-size:30px">Hosts only</h1><p class="muted">Only ${esc(organizerName)}, the host, can see this page.</p><a class="btn btn-red" href="/g/home?gid=${encodeURIComponent(gid)}">Go to the overview</a></section>`;

export const errorView = (msg: string) =>
  `<section class="card empty-state">${fredrick('stuck', 160)}<h1 style="font-size:30px">Something's off</h1><p class="muted">${esc(msg)}</p><a class="btn btn-red" href="/groups">My groups</a></section>`;

export const loadingView = () => `<div class="loading"><p>Fredrick is fetching your group…</p></div>`;

// Demo-only controls ("Try an impossible setup", "simulate a friend scanning") render only with
// PUBLIC_DEMO_MODE=true. The old PUBLIC_DEMO_TOOLS name no longer turns them on.
export const demoTools = () => String(import.meta.env.PUBLIC_DEMO_MODE ?? '') === 'true';
