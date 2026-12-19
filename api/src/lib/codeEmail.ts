// The sign-in code email: plain text + simple inline-styled HTML in the brand colours.
// No images, no tracking, and no links except the site URL.

const CREAM = '#FFF8EF';
const CREAM_2 = '#FFF1DE';
const PINE = '#1F4D3A';

const EXPIRY = "Expires in 3 minutes. If you didn't ask for this, you can ignore this email.";
const FOOTER = 'Secret Fredrick, a Secret Santa app built for the WeMakeDevs × AWS Winter Hacks.';

/** s***@gmail.com: enough to tell addresses apart in logs, not enough to read them. */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf('@');
  if (at < 1) return '***';
  return `${email[0]}***${email.slice(at)}`;
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function codeEmail(code: string, siteUrl = ''): { subject: string; text: string; html: string } {
  const c = escapeHtml(code);
  const site = /^https:\/\/[a-z0-9.-]+$/i.test(siteUrl) ? siteUrl : '';
  const subject = `Your Secret Fredrick code: ${code}`;
  const text = [
    'Secret Fredrick',
    '',
    'Your sign-in code:',
    '',
    `    ${code}`,
    '',
    EXPIRY,
    '',
    '--',
    FOOTER,
    ...(site ? [site] : []),
  ].join('\n');
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:0;background:${CREAM};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${CREAM};">
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:440px;font-family:Arial,Helvetica,sans-serif;color:${PINE};">
<tr><td style="font-size:22px;font-weight:bold;padding-bottom:16px;color:${PINE};">Secret Fredrick</td></tr>
<tr><td style="font-size:16px;line-height:1.5;color:${PINE};padding-bottom:16px;">Your sign-in code:</td></tr>
<tr><td align="center" style="padding-bottom:20px;">
<div style="display:inline-block;background:${CREAM_2};border:2px solid ${PINE};border-radius:12px;padding:14px 22px;font-family:'Courier New',Courier,monospace;font-size:34px;font-weight:bold;letter-spacing:8px;color:${PINE};">${c}</div>
</td></tr>
<tr><td style="font-size:14px;line-height:1.5;color:${PINE};padding-bottom:28px;">${escapeHtml(EXPIRY)}</td></tr>
<tr><td style="font-size:12px;line-height:1.5;color:${PINE};opacity:.8;border-top:1px solid ${CREAM_2};padding-top:14px;">${escapeHtml(FOOTER)}${
    site ? `<br><a href="${site}" style="color:${PINE};">${site.replace(/^https:\/\//, '')}</a>` : ''
  }</td></tr>
</table>
</td></tr>
</table>
</body></html>`;
  return { subject, text, html };
}
