// Fredrick, the mascot (pure SVG). Ported verbatim from fredrick() in reference/index.html.
// `rm` = prefers-reduced-motion: when true the SMIL animations are left out.
import { esc } from './ui';

export type Pose = 'wave' | 'shh' | 'sealed' | 'draw' | 'fix' | 'stuck';

export function fredrick(pose?: Pose | string, size?: number, label?: string, rm: boolean = typeof window !== "undefined" && !!window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches): string {
  pose=pose||'wave'; size=size||200;
  const h=Math.round(size*250/220);
  const A=(s: string)=>rm?'':s;
  const sleeve=(d: string)=>`<path d="${d}" fill="none" stroke="#B82C34" stroke-width="24" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#C8323A" stroke-width="20" stroke-linecap="round"/>`;
  const cuff=(x: number,y: number)=>`<circle cx="${x}" cy="${y}" r="12" fill="#FFF4E6"/>`;
  const mit=(x: number,y: number)=>`<ellipse cx="${x}" cy="${y}" rx="12" ry="13" fill="#1F6B4F"/><ellipse cx="${x-3}" cy="${y-4}" rx="4" ry="3" fill="#2E8A66" opacity=".7"/>`;
  const beard=[[80,100,15],[92,116,17],[110,124,19],[128,116,17],[140,100,15],[86,130,13],[110,140,15],[134,130,13],[110,106,20],[98,132,12],[122,132,12]];
  const happy=pose!=='stuck';
  const labels: Record<string,string>={wave:'Fredrick the Santa waving hello',shh:'Fredrick the Santa holding a finger to his lips',sealed:'Fredrick the Santa holding a sealed envelope',draw:'Fredrick the Santa shaking a brass bowl of names',fix:'Fredrick the Santa tying a ribbon between two ornaments',stuck:'Fredrick the Santa scratching his head, puzzled'};
  let front='';
  if(pose==='wave'){
    front=sleeve('M66 132 Q50 160 58 184')+cuff(58,186)+mit(58,200)+
      `<g>${A('<animateTransform attributeName="transform" type="rotate" values="0 156 132;-12 156 132;0 156 132" dur="1.6s" repeatCount="indefinite"/>')}${sleeve('M156 132 Q196 122 196 92')}${cuff(196,90)}${mit(198,74)}<ellipse cx="186" cy="79" rx="5" ry="7" fill="#1F6B4F"/></g>`;
  }else if(pose==='shh'){
    front=sleeve('M154 132 Q170 160 162 184')+cuff(162,186)+mit(162,200)+
      sleeve('M66 140 Q62 124 90 124')+cuff(94,124)+`<ellipse cx="108" cy="126" rx="12" ry="11" fill="#1F6B4F"/><rect x="104" y="102" width="10" height="24" rx="5" fill="#1F6B4F"/><rect x="106" y="105" width="3" height="8" rx="1.5" fill="#2E8A66" opacity=".7"/>`;
  }else if(pose==='sealed'){
    front=sleeve('M64 132 Q54 160 76 170')+sleeve('M156 132 Q166 160 144 170')+
      `<rect x="76" y="150" width="68" height="46" rx="6" fill="#FFF4E6" stroke="#E3CFB5" stroke-width="2"/><path d="M76 153 L110 176 L144 153" fill="none" stroke="#E3CFB5" stroke-width="2"/><circle cx="110" cy="176" r="9" fill="#C8323A"/><path d="M110 170.5l1.6 3.4 3.7.4-2.8 2.5.8 3.7-3.3-1.9-3.3 1.9.8-3.7-2.8-2.5 3.7-.4z" fill="#F2B33D"/>`+
      mit(78,172)+mit(142,172);
  }else if(pose==='draw'){
    front=`<g>${A('<animateTransform attributeName="transform" type="translate" values="0 0;0 -8;0 0" dur="1s" repeatCount="indefinite"/>')}<rect x="88" y="146" width="13" height="30" rx="2" fill="#fff" stroke="#E3CFB5" transform="rotate(-14 94 160)"/><rect x="104" y="140" width="13" height="34" rx="2" fill="#fff" stroke="#E3CFB5"/><rect x="120" y="146" width="13" height="30" rx="2" fill="#fff" stroke="#E3CFB5" transform="rotate(14 126 160)"/></g>`+
      `<path d="M62 174 Q110 162 158 174 Q152 218 110 220 Q68 218 62 174 Z" fill="#F2B33D" stroke="#C98A1E" stroke-width="2.5"/><ellipse cx="110" cy="174" rx="48" ry="8" fill="#D99A26"/><path d="M76 196 Q110 204 144 196" fill="none" stroke="#C98A1E" stroke-width="2"/>`+
      sleeve('M62 132 Q48 162 66 176')+sleeve('M158 132 Q172 162 154 176')+mit(66,178)+mit(154,178);
  }else if(pose==='fix'){
    front=`<rect x="49" y="180" width="10" height="6" rx="1" fill="#C98A1E"/><circle cx="54" cy="200" r="14" fill="#F2B33D"/><circle cx="50" cy="195" r="4" fill="#fff" opacity=".5"/><rect x="161" y="180" width="10" height="6" rx="1" fill="#C98A1E"/><circle cx="166" cy="200" r="14" fill="#1F6B4F"/><circle cx="162" cy="195" r="4" fill="#fff" opacity=".35"/>`+
      `<path d="M68 198 Q110 162 152 198" fill="none" stroke="#C8323A" stroke-width="5" stroke-linecap="round" stroke-dasharray="100" stroke-dashoffset="0">${A('<animate attributeName="stroke-dashoffset" values="100;0;0" keyTimes="0;.55;1" dur="2.4s" repeatCount="indefinite"/>')}</path>`+
      sleeve('M64 132 Q74 162 96 172')+sleeve('M156 132 Q146 162 124 172')+mit(98,175)+mit(122,175);
  }else if(pose==='stuck'){
    front=sleeve('M154 132 Q170 160 162 184')+cuff(162,186)+mit(162,200)+
      `<g>${A('<animateTransform attributeName="transform" type="translate" values="0 0;2 -3;0 0" dur=".6s" repeatCount="indefinite"/>')}${sleeve('M66 132 Q38 104 62 72')}${cuff(62,70)}${mit(64,56)}</g>`+
      `<text x="174" y="54" font-size="40" font-weight="700" fill="#C8323A" font-family="Fredoka,system-ui,sans-serif">?</text>`;
  }
  const eyes=happy
    ? `<g fill="none" stroke="#3A2620" stroke-width="3.6" stroke-linecap="round"><path d="M88 84 Q94 76 100 84"/><path d="M120 84 Q126 76 132 84"/></g>`
    : `<circle cx="94" cy="82" r="4.5" fill="#3A2620"/><circle cx="126" cy="82" r="4.5" fill="#3A2620"/><circle cx="95.5" cy="80.5" r="1.4" fill="#fff"/><circle cx="127.5" cy="80.5" r="1.4" fill="#fff"/>`;
  const brows=happy
    ? `<g fill="none" stroke="#fff" stroke-width="5.5" stroke-linecap="round"><path d="M86 70 Q94 64 102 69"/><path d="M118 69 Q126 64 134 70"/></g>`
    : `<g fill="none" stroke="#fff" stroke-width="5.5" stroke-linecap="round"><path d="M86 66 Q94 68 102 72"/><path d="M118 72 Q126 68 134 66"/></g>`;
  return `<svg viewBox="0 0 220 250" width="${size}" height="${h}" role="img" aria-label="${esc(label||labels[pose as string])}">
  <ellipse cx="110" cy="240" rx="66" ry="8" fill="#000" opacity=".12"/>
  <g>${A('<animateTransform attributeName="transform" type="translate" values="0 0;0 -4;0 0" dur="3s" repeatCount="indefinite"/>')}
   <ellipse cx="86" cy="229" rx="21" ry="10" fill="#4A2C22"/><ellipse cx="134" cy="229" rx="21" ry="10" fill="#4A2C22"/>
   <rect x="77" y="200" width="22" height="26" fill="#B82C34"/><rect x="121" y="200" width="22" height="26" fill="#B82C34"/>
   <path d="M60 150 Q58 120 84 114 L136 114 Q162 120 160 150 L166 200 Q168 214 152 214 L68 214 Q52 214 54 200 Z" fill="#C8323A"/>
   <path d="M70 120 Q64 160 66 206" fill="none" stroke="#B82C34" stroke-width="3" opacity=".6"/>
   <rect x="52" y="200" width="116" height="17" rx="8.5" fill="#FFF4E6"/>
   <rect x="103" y="120" width="14" height="82" fill="#FFF4E6"/>
   <rect x="56" y="168" width="108" height="15" rx="3" fill="#3A2620"/>
   <rect x="97" y="164" width="26" height="22" rx="4" fill="none" stroke="#F2B33D" stroke-width="4"/>
   <path d="M72 114 Q110 128 148 114 L150 128 Q110 144 70 128 Z" fill="#1F6B4F"/>
   <g transform="rotate(-6 150 126)"><rect x="140" y="124" width="20" height="50" rx="5" fill="#1F6B4F"/><rect x="140" y="142" width="20" height="5" fill="#F2B33D"/><rect x="140" y="154" width="20" height="5" fill="#F2B33D"/><g stroke="#F2B33D" stroke-width="2.6" stroke-linecap="round"><path d="M144 174v8M150 174v8M156 174v8"/></g></g>
   <circle cx="110" cy="84" r="36" fill="#F7CDAE"/>
   <ellipse cx="74" cy="86" rx="6" ry="8" fill="#F2BC9C"/><ellipse cx="146" cy="86" rx="6" ry="8" fill="#F2BC9C"/>
   ${beard.map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r+2}" fill="#EADBC8"/>`).join('')}
   ${beard.map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}" fill="#FFFFFF"/>`).join('')}
   <ellipse cx="85" cy="95" rx="8" ry="5" fill="#F4A0A0" opacity=".75"/><ellipse cx="135" cy="95" rx="8" ry="5" fill="#F4A0A0" opacity=".75"/>
   <ellipse cx="97" cy="104" rx="15" ry="8.5" fill="#fff" stroke="#EADBC8" stroke-width="1.6"/><ellipse cx="123" cy="104" rx="15" ry="8.5" fill="#fff" stroke="#EADBC8" stroke-width="1.6"/>
   <circle cx="110" cy="97" r="8" fill="#EE8E83"/><circle cx="107.5" cy="94.5" r="2.4" fill="#fff" opacity=".6"/>
   ${eyes}${brows}
   <path d="M74 56 Q78 14 118 12 Q152 12 168 42 Q174 54 172 66 L160 64 Q158 48 146 38 Q150 50 148 56 Z" fill="#C8323A"/>
   <path d="M90 40 Q104 24 126 24" fill="none" stroke="#fff" stroke-width="3" opacity=".25" stroke-linecap="round"/>
   <rect x="68" y="50" width="84" height="20" rx="10" fill="#FFF4E6"/>
   <circle cx="172" cy="68" r="12" fill="#FFF4E6"/>
   ${front}
  </g></svg>`;
}

/** 3D Fredrick slot: shows the SVG Fredrick until the 3D model is ready, then fades to the model. */
export function fred3(anim: string, size: number, fallback?: Pose, key?: string, cls?: string, frame?: number, hold?: number) {
  const h = Math.round((size * 250) / 220);
  return `<div class="fred3d ${cls || ''}" data-anim="${anim}" data-key="${key || anim}"${frame ? ` data-frame="${frame}"` : ''}${hold ? ` data-hold="${hold}"` : ''} style="${cls ? '' : `width:${size}px;height:${h}px`}">${fredrick(fallback || 'wave', size)}</div>`;
}
