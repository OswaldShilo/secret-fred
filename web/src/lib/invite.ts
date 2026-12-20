// Invite helpers shared by the group pages. Pure, unit-tested in web/test.
import { FREE_GIFT, budgetLabel } from './format';

/** `<site url without trailing slash, or the page origin>/join/<code>`. */
export function joinLink(code: string, siteUrl: string | undefined, origin: string): string {
  const base = (siteUrl || '').trim().replace(/\/+$/, '') || origin.replace(/\/+$/, '');
  return `${base}/join/${code}`;
}

/** The WhatsApp invite text. */
export function inviteMessage(group: { name: string; budgetInr: number; budgetType?: string; exchangeDate: string; code: string }, link: string): string {
  return `Join our Secret Santa "${group.name}" on Secret Fredrick. ${group.budgetType === 'free' ? FREE_GIFT : budgetLabel(group.budgetInr)}, swap day ${group.exchangeDate}. Tap ${link} or enter code ${group.code}.`;
}

/** Everyone except `skip`: the "Don't pair" second dropdown never offers the first person. */
export function pairChoices<T extends { sub: string; name: string }>(members: T[], skip: string): T[] {
  return members.filter((m) => m.sub !== skip);
}
