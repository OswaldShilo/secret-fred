// Small views shared by several pages (ported from reference/index.html).
import { fredrick } from './fredrick';
import { esc } from './ui';

export const organizersOnly = (organizerName: string, gid: string) =>
  `<div class="app-col"><div class="screen" style="justify-content:center;text-align:center;align-items:center">${fredrick('shh', 180)}<h1>Organizers only</h1><p class="muted">Only ${esc(organizerName)} can see this page.</p><a class="btn btn-red" href="/g/home?gid=${encodeURIComponent(gid)}">Go to my group</a></div></div>`;

export const errorView = (msg: string) =>
  `<div class="app-col"><div class="screen" style="justify-content:center;text-align:center;align-items:center">${fredrick('stuck', 170)}<h1>Something's off</h1><p class="muted">${esc(msg)}</p><a class="btn btn-red" href="/">Back home</a></div></div>`;

export const loadingView = () => `<div class="loading"><p>Fredrick is fetching your group…</p></div>`;

// PUBLIC_DEMO_MODE; PUBLIC_DEMO_TOOLS is the old name, still read from older local .env files.
export const demoTools = () => String(import.meta.env.PUBLIC_DEMO_MODE ?? import.meta.env.PUBLIC_DEMO_TOOLS ?? '') === 'true';
