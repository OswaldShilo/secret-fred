// Real, scannable QR with rounded dots and rounded finder eyes, ported from qrSVG() in reference/index.html.
// No logo in the middle (every module is drawn), finder corner radius 0.8 module, 4-module quiet zone.
// It encodes the real join URL, the same one Copy link and WhatsApp share. Uses qrcode-generator 1.4.4, byte-identical to web/public/vendor/qrcode.js.
import qrcode from 'qrcode-generator';
import { esc } from './ui';

export function qrSVG(text: string, groupName: string): string {
  const q=qrcode(0,'M'); q.addData(text); q.make();
  const n=q.getModuleCount(), c=10, pad=c*4, size=n*c+pad*2, ink='#1F4D3A';
  const finder=(r: number,cc: number)=>(r<7&&cc<7)||(r<7&&cc>=n-7)||(r>=n-7&&cc<7);
  let dots='';
  for(let r=0;r<n;r++) for(let cc=0;cc<n;cc++) if(q.isDark(r,cc)&&!finder(r,cc)) dots+=`<circle cx="${pad+cc*c+c/2}" cy="${pad+r*c+c/2}" r="${c*0.47}"/>`;
  const eye=(x: number,y: number)=>`<rect x="${x+c/2}" y="${y+c/2}" width="${c*6}" height="${c*6}" rx="${c*0.8}" fill="none" stroke="${ink}" stroke-width="${c}"/><rect x="${x+c*2}" y="${y+c*2}" width="${c*3}" height="${c*3}" rx="${c*0.4}" fill="${ink}"/>`;
  return `<svg viewBox="0 0 ${size} ${size}" role="img" aria-label="QR code that opens the invite to ${esc(groupName)}"><rect width="${size}" height="${size}" rx="${c*2}" fill="#FFF8EF"/><g fill="${ink}">${dots}</g>${eye(pad,pad)}${eye(pad+(n-7)*c,pad)}${eye(pad,pad+(n-7)*c)}</svg>`;
}
