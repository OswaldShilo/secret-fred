// Behaviour for layouts/App.astro: group switcher, per-group hrefs, the host-only link, the mobile drawer,
// and the scroll-highlight for /g/home's sections.
import { gidFromUrl } from './api';
import { currentUser, signOut } from './auth';
import { myGroups, type MyGroup } from './groups';
import { esc } from './ui';

const LAST = 'sf-last-gid';
const ORG_ONLY = new Set(['/g/manage']);

export function lastGid(): string {
  try {
    return localStorage.getItem(LAST) || '';
  } catch {
    return '';
  }
}

/** /g/home?gid=X#hash, keeping the page you're on when you switch groups. */
const withGid = (href: string, gid: string) => {
  const [path, hash] = href.split('#');
  return `${path}?gid=${encodeURIComponent(gid)}${hash ? '#' + hash : ''}`;
};

function setCurrent(key: string) {
  document.querySelectorAll<HTMLAnchorElement>('.sidebar [data-nav]').forEach((a) => {
    if (a.dataset.nav === key) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
}

/** /g/home: highlight Overview / My wishlist / Proof it's fair as their sections scroll into view. */
let watching: string[] = [];
function pickSection() {
  const els = watching.map((id) => document.getElementById(id)).filter((e): e is HTMLElement => !!e);
  if (!els.length) return;
  // at the bottom of the page the last panel wins (it may never reach the top); otherwise the last
  // panel whose top has passed the line just under the top bar
  const atBottom = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
  const line = 140;
  const cur = atBottom ? els[els.length - 1] : ([...els].reverse().find((el) => el.getBoundingClientRect().top <= line) ?? els[0]);
  setCurrent(cur.id);
}
/** /g/home: highlight Overview / My wishlist / Proof it's fair as their sections scroll into view. */
export function observeSections(ids: string[]) {
  const first = !watching.length;
  watching = ids;
  if (first) {
    addEventListener('scroll', () => requestAnimationFrame(pickSection), { passive: true });
    addEventListener('resize', pickSection);
    addEventListener('hashchange', () => {
      const id = location.hash.slice(1);
      if (watching.includes(id)) setCurrent(id);
    });
  }
  pickSection();
}

function switcherHTML(groups: MyGroup[], gid: string) {
  const here = location.pathname.replace(/\/$/, '');
  return `<ul role="list">${groups
    .map((g) => {
      const page = g.role !== 'organizer' && ORG_ONLY.has(here) ? '/g/home' : here.startsWith('/g/') ? here : '/g/home';
      return `<li><a href="${withGid(page, g.gid)}" ${g.gid === gid ? 'aria-current="true"' : ''}><span>${esc(g.name)}</span><span class="switch-role">${g.role === 'organizer' ? 'Host' : 'Member'}</span></a></li>`;
    })
    .join('')}</ul><a class="switch-all" href="/groups">All groups</a>`;
}

export function mountShell() {
  const gid = gidFromUrl();
  if (gid) {
    try {
      localStorage.setItem(LAST, gid);
    } catch {
      /* storage blocked */
    }
    document.querySelectorAll<HTMLAnchorElement>('[data-gid-href]').forEach((a) => (a.href = withGid(a.getAttribute('href')!, gid)));
  }

  // drawer (below 900px)
  const menu = document.getElementById('menuBtn')!;
  const scrim = document.getElementById('scrim')!;
  const setOpen = (open: boolean) => {
    document.body.classList.toggle('drawer-open', open);
    menu.setAttribute('aria-expanded', String(open));
    scrim.hidden = !open;
    if (open) document.querySelector<HTMLElement>('.sidebar a, .sidebar button')?.focus();
  };
  menu.addEventListener('click', () => setOpen(!document.body.classList.contains('drawer-open')));
  scrim.addEventListener('click', () => setOpen(false));
  document.getElementById('sidebar')!.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('a')) setOpen(false);
  });
  document.getElementById('sideSignOut')!.addEventListener('click', signOut);

  // group switcher
  const btn = document.getElementById('switchBtn');
  const list = document.getElementById('switchList');
  if (btn && list) {
    const toggle = (open: boolean) => {
      list.hidden = !open;
      btn.setAttribute('aria-expanded', String(open));
    };
    btn.addEventListener('click', () => toggle(list.hidden));
    document.addEventListener('click', (e) => {
      if (!list.hidden && !(e.target as HTMLElement).closest('#switcher')) toggle(false);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      toggle(false);
      setOpen(false);
    });
  }

  if (!currentUser()) return; // the page itself sends you to sign in
  myGroups()
    .then((groups) => {
      const g = groups.find((x) => x.gid === gid);
      const name = document.getElementById('switchName');
      if (name) name.textContent = g ? g.name : gid ? 'This group' : groups.length ? 'Pick a group' : 'No groups yet';
      if (list) list.innerHTML = switcherHTML(groups, gid);
      const org = document.getElementById('orgNav');
      if (org) org.hidden = g?.role !== 'organizer';
    })
    .catch(() => {
      const name = document.getElementById('switchName');
      if (name) name.textContent = 'This group';
    });
}
