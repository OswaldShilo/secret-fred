// Real, scannable QR with rounded dots, rounded finder eyes and Fredrick in the middle (error correction H).
// Ported exactly from qrSVG() in reference/index.html (tested to decode). Finder corner radius is 0.8 module,
// quiet zone is 4 modules. Uses qrcode-generator 1.4.4, byte-identical to reference/vendor/qrcode.js.
import qrcode from 'qrcode-generator';
import { esc } from './ui';

export function qrSVG(text: string, groupName: string): string {
  const q=qrcode(0,'H'); q.addData(text); q.make();
  const n=q.getModuleCount(), c=10, pad=c*4, size=n*c+pad*2, ink='#1F4D3A';
  const finder=(r: number,cc: number)=>(r<7&&cc<7)||(r<7&&cc>=n-7)||(r>=n-7&&cc<7);
  const lo=Math.floor(n/2-n*0.13), hi=Math.ceil(n/2+n*0.13);
  const logo=(r: number,cc: number)=>r>=lo&&r<hi&&cc>=lo&&cc<hi;
  let dots='';
  for(let r=0;r<n;r++) for(let cc=0;cc<n;cc++) if(q.isDark(r,cc)&&!finder(r,cc)&&!logo(r,cc)) dots+=`<circle cx="${pad+cc*c+c/2}" cy="${pad+r*c+c/2}" r="${c*0.47}"/>`;
  const eye=(x: number,y: number)=>`<rect x="${x+c/2}" y="${y+c/2}" width="${c*6}" height="${c*6}" rx="${c*0.8}" fill="none" stroke="${ink}" stroke-width="${c}"/><rect x="${x+c*2}" y="${y+c*2}" width="${c*3}" height="${c*3}" rx="${c*0.4}" fill="${ink}"/>`;
  const mid=size/2, lr=(hi-lo)*c/2;
  const face=`<g transform="translate(${mid} ${mid}) scale(${lr/40})"><circle r="40" fill="#FFF8EF"/><circle r="36" fill="#fff" stroke="#EFE2D0" stroke-width="2"/>
    <path d="M-26 -6 Q-24 -34 4 -36 Q26 -36 34 -14 L26 -10 Q22 -22 12 -24 Q20 -16 18 -8 Z" fill="#C8323A"/><circle cx="32" cy="-10" r="6" fill="#FFF8EF"/>
    <circle cy="4" r="17" fill="#F7CDAE"/><rect x="-24" y="-12" width="44" height="10" rx="5" fill="#FFF8EF"/>
    <circle cx="-12" cy="16" r="9" fill="#fff"/><circle cx="12" cy="16" r="9" fill="#fff"/><circle cy="22" r="11" fill="#fff"/>
    <ellipse cx="-6" cy="12" rx="7" ry="4" fill="#fff"/><ellipse cx="6" cy="12" rx="7" ry="4" fill="#fff"/><circle cy="9" r="3.5" fill="#EE8E83"/>
    <path d="M-10 2 Q-7 -2 -4 2 M4 2 Q7 -2 10 2" fill="none" stroke="#3A2620" stroke-width="2" stroke-linecap="round"/></g>`;
  return `<svg viewBox="0 0 ${size} ${size}" role="img" aria-label="QR code that opens the invite to ${esc(groupName)}"><rect width="${size}" height="${size}" rx="${c*2}" fill="#FFF8EF"/><g fill="${ink}">${dots}</g>${eye(pad,pad)}${eye(pad+(n-7)*c,pad)}${eye(pad,pad+(n-7)*c)}${face}</svg>`;
}
