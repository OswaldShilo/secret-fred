import { describe, expect, it } from 'vitest';
import { codeEmail, maskEmail } from '../src/lib/codeEmail';

const SITE = 'https://d1ac0c5tbxnpt.cloudfront.net';

describe('sign-in code email', () => {
  it('masks addresses for logs', () => {
    expect(maskEmail('secretfredrick.wemakedevs@gmail.com')).toBe('s***@gmail.com');
    expect(maskEmail('a@b.in')).toBe('a***@b.in');
    expect(maskEmail('not-an-email')).toBe('***');
    expect(maskEmail('')).toBe('***');
  });

  it('puts the code in the subject and both bodies, with the expiry line and footer', () => {
    const m = codeEmail('482913', SITE);
    expect(m.subject).toBe('Your Secret Fredrick code: 482913');
    for (const body of [m.text, m.html]) {
      expect(body).toContain('482913');
      expect(body).toContain(
        'Secret Fredrick, a Secret Santa app built for the WeMakeDevs × AWS Winter Hacks.',
      );
    }
    expect(m.text).toContain("Expires in 3 minutes. If you didn't ask for this, you can ignore this email.");
    expect(m.html).toContain('#FFF8EF');
    expect(m.html).toContain('#1F4D3A');
  });

  it('greets warmly, with a Santa logo made of text (Gmail hides all images in Spam)', () => {
    const m = codeEmail('482913', SITE);
    expect(m.text.startsWith('Ho ho ho!')).toBe(true);
    expect(m.html).toContain('Ho ho ho!');
    expect(m.html).toContain('&#127877;');
    expect(m).not.toHaveProperty('attachments');
  });

  it('has no images at all and no links except the site URL', () => {
    const { html, text } = codeEmail('482913', SITE);
    expect(html).not.toMatch(/<img/i);
    expect(html).toContain(`<a href="${SITE}"`);
    expect(html.replaceAll(SITE, '')).not.toMatch(/https?:\/\//);
    expect(text.replaceAll(SITE, '')).not.toMatch(/https?:\/\//);
  });

  it('drops a site URL that is not a plain https origin, and escapes the code', () => {
    expect(codeEmail('1', 'javascript:alert(1)').html).not.toContain('javascript:');
    expect(codeEmail('<b>1</b>').html).toContain('&lt;b&gt;1&lt;/b&gt;');
  });
});
