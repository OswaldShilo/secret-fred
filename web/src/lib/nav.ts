// Pure helpers for the sidebar group switcher (no DOM), so they can be unit-tested.

const ORG_ONLY = new Set(['/g/manage']);

/** /g/home?gid=X#hash, keeping the page you're on when you switch groups. */
export const withGid = (href: string, gid: string) => {
  const [path, hash] = href.split('#');
  return `${path}?gid=${encodeURIComponent(gid)}${hash ? '#' + hash : ''}`;
};

/** The page to land on when switching to a group where you are `role`. */
export function switchTarget(currentPath: string, role: 'organizer' | 'member'): string {
  const here = currentPath.replace(/\/$/, '');
  if (role !== 'organizer' && ORG_ONLY.has(here)) return '/g/home';
  return here.startsWith('/g/') ? here : '/g/home';
}
