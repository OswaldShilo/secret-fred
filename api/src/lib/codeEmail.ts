// The sign-in code email: plain text + an inline-styled HTML card in the brand colours and a short, warm note.
// No images at all: Gmail hides every image (even inline cid: ones) in Spam and lists them as attachments, so
// the logo is a 🎅 in a cream circle, made of text, which renders everywhere. No tracking; the only link is the
// site URL. Table layout + inline styles, so it renders the same in Gmail, Outlook and Apple Mail.

const CREAM = '#FFF8EF';
const CREAM_2 = '#FFF1DE';
const PINE = '#1F4D3A';
const RED = '#C8323A';
const GOLD = '#F2B33D';
const INK = '#2B1B17';

const EXPIRY = "Expires in 3 minutes. If you didn't ask for this, you can ignore this email.";
const FOOTER = 'Secret Fredrick, a Secret Santa app built for the WeMakeDevs × AWS Winter Hacks.';
const HELLO = 'Ho ho ho!';
const NOTE = "Here's your secret code. Fredrick carried it all the way from the North Pole, so keep it to yourself.";
const SIGN_OFF = 'Happy gifting,\nFredrick';

/** s***@gmail.com: enough to tell addresses apart in logs, not enough to read them. */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf('@');
  if (at < 1) return '***';
  return `${email[0]}***${email.slice(at)}`;
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export interface CodeEmail {
  subject: string;
  text: string;
  html: string;
}

export function codeEmail(code: string, siteUrl = ''): CodeEmail {
  const c = escapeHtml(code);
  const site = /^https:\/\/[a-z0-9.-]+$/i.test(siteUrl) ? siteUrl : '';
  const subject = `Your Secret Fredrick code: ${code}`;
  const text = [
    HELLO,
    '',
    NOTE,
    '',
    `    ${code}`,
    '',
    EXPIRY,
    '',
    SIGN_OFF,
    '',
    '--',
    FOOTER,
    ...(site ? [site] : []),
  ].join('\n');
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:0;background:${CREAM};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(NOTE)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${CREAM};">
<tr><td align="center" style="padding:28px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:460px;background:#ffffff;border-radius:20px;overflow:hidden;border:1px solid #EFE2CF;font-family:Arial,Helvetica,sans-serif;color:${INK};">
<tr><td align="center" style="background:${PINE};padding:26px 24px 20px;">
<table role="presentation" cellpadding="0" cellspacing="0" align="center"><tr><td align="center" valign="middle" width="76" height="76" style="width:76px;height:76px;border-radius:38px;background:${CREAM};border:3px solid ${GOLD};font-size:44px;line-height:76px;text-align:center;mso-line-height-rule:exactly;">&#127877;</td></tr></table>
<div style="font-size:20px;font-weight:bold;color:${CREAM};padding-top:10px;letter-spacing:.2px;">Secret Fredrick</div>
</td></tr>
<tr><td style="height:6px;background:${GOLD};font-size:0;line-height:0;">&nbsp;</td></tr>
<tr><td style="padding:26px 28px 6px;">
<div style="font-size:24px;font-weight:bold;color:${RED};padding-bottom:8px;">${HELLO}</div>
<div style="font-size:16px;line-height:1.55;color:${INK};">${escapeHtml(NOTE)}</div>
</td></tr>
<tr><td align="center" style="padding:20px 28px 18px;">
<div style="display:inline-block;background:${CREAM_2};border:2px dashed ${GOLD};border-radius:14px;padding:14px 24px;font-family:'Courier New',Courier,monospace;font-size:34px;font-weight:bold;letter-spacing:8px;color:${PINE};">${c}</div>
</td></tr>
<tr><td style="padding:0 28px 18px;font-size:14px;line-height:1.5;color:#6B5A50;">${escapeHtml(EXPIRY)}</td></tr>
<tr><td style="padding:0 28px 24px;font-size:15px;line-height:1.5;color:${INK};">${escapeHtml(SIGN_OFF).replace('\n', '<br>')} &#127877;</td></tr>
<tr><td style="padding:14px 28px 20px;font-size:12px;line-height:1.5;color:#6B5A50;background:${CREAM};border-top:1px solid #EFE2CF;">${escapeHtml(FOOTER)}${
    site ? `<br><a href="${site}" style="color:${PINE};font-weight:bold;">${site.replace(/^https:\/\//, '')}</a>` : ''
  }</td></tr>
</table>
</td></tr>
</table>
</body></html>`;
  return { subject, text, html };
}
