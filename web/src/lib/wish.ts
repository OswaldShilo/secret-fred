// A wish row: the text plus, when the wish contains an http(s) link, the site it points to.
// Used by "My wishlist" (your own) and "My Santa slip" (the person you drew).
import { ICON, esc } from './ui';

/** "Board game https://amzn.in/x" → the text plus a safe http(s) URL, if there is one. */
export function linkOf(w: string): { text: string; url: URL | null } {
  const m = w.match(/https?:\/\/\S+/i);
  if (!m) return { text: w, url: null };
  try {
    const url = new URL(m[0]);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return { text: w, url: null };
    const text = w.replace(m[0], '').trim();
    return { text: text || url.hostname.replace(/^www\./, ''), url };
  } catch {
    return { text: w, url: null };
  }
}

/** <span class="wish-text">: the wish in bold, and its link (opens in a new tab) underneath. */
export function wishText(w: string): { html: string; text: string } {
  const { text, url } = linkOf(w);
  const link = url
    ? `<a href="${esc(url.href)}" target="_blank" rel="noopener noreferrer nofollow">${ICON.link}<span>${esc(url.hostname.replace(/^www\./, '') + url.pathname.replace(/\/$/, ''))}</span></a>`
    : '';
  return { html: `<span class="wish-text"><b>${esc(text)}</b>${link}</span>`, text };
}
