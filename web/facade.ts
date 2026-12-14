// Two small, original elevations for the sample properties.
function tree(x: number, y: number, s: number, shade: string) {
  return `<g transform="translate(${x} ${y}) scale(${s})">
 <path fill="${shade}" d="M0 0c-15 0-19-12-16-23q-2-13 5-20c0-14 14-27 20-4 10 4 6 18 10 25C25-7 14 0 0 0"/>
 <path d="M2 14 0-35M1-18l-9-12M1-12l13-15" stroke="#323e4d" stroke-width="1.7" fill="none"/></g>`;
}

function windowBay(x: number, y: number, shade: boolean) {
  return `<g transform="translate(${x} ${y})">
  <rect width="38" height="29" fill="#fcf2d7"/>
  <rect x="2" y="2" width="34" height="25" fill="${shade ? '#57617d' : '#8197ab'}"/>
  <path d="M2 2h34v4H6v21H2z" fill="#33425e"/>
  <path d="M19 1v27M2 11h34" stroke="#fff0d0" stroke-width="1.5"/>
  <path d="M-2 29h42" stroke="#435576" stroke-width="2"/></g>`;
}

export function facade(second: boolean) {
  const base = second ? 160 : 116;
  const floors = second ? 2 : 3;
  const bays = second ? 5 : 6;
  const wall = second ? '#d58b64' : '#f0cf9e';
  const side = second ? '#8f5b52' : '#b17f61';
  const width = 56 * bays;
  const entry = second ? 2 : 3;
  let windows = '';
  for (let floor = 0; floor < floors; floor++)
    for (let bay = 0; bay < bays; bay++) {
      if (floor === 0 && bay === entry) continue;
      windows += windowBay(9 + 56 * bay, -39 - 48 * floor, (floor * 3 + bay) % 5 < 2);
    }
  return `<svg class="elevation" viewBox="0 0 640 196" preserveAspectRatio="xMidYMid slice" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
 <defs><linearGradient id="sky" x1=".5" y1="0" x2=".5" y2="1"><stop stop-color="${second ? '#bdbfda' : '#bcd7e1'}"/><stop offset="1" stop-color="#fbebd0"/></linearGradient></defs>
 <path fill="url(#sky)" d="M0 0h640v196H0z"/>
 <circle cx="${second ? 130 : 531}" cy="59" r="35" fill="#fff2cb"/>
 <path fill="#fff4e3" opacity=".8" d="M54 52q8-13 29-8c6-19 31-19 38-3q20-2 25 11zm388-29q13-11 26-6 14-14 28 1l20 5z"/>
 <path stroke="#576386" fill="none" stroke-width="1.2" d="M187 27q6-2 9 4 4-7 9-6m12-12q6 0 9 4 3-7 9-5m168 21q6 0 9 4 3-7 9-5"/>
 <path fill="#b2b8bc" d="M0 85 51 109 128 77 257 148 373 95 462 129 555 79 640 105V196H0z"/>
 <path fill="#81939e" d="M0 105 66 132 138 100 288 153 431 108 495 128 592 97 640 112V196H0z"/>
 <path fill="#697e86" d="M0 137h30v-12h42v36h35v-22h30v57H0zm480 29v-23h32v14h24v-34h23v12h55v-16h26v77H480z"/>
 ${tree(557, 189, 1.45, '#52655e')}${tree(75, 186, 1.68, '#667964')}
 <g transform="translate(${base} 195)">
  <path fill="${side}" d="M${width} 0h60v-${floors * 48 - 13}l-60-15z"/>
  <rect width="${width}" y="-${floors * 48}" height="${floors * 48}" fill="${wall}"/>
  <path fill="#504550" d="M-7 -${floors * 48}v-7h${width + 13}l61 16v6l-66-15z"/>
  <path fill="#734c48" opacity=".3" d="M0 -${floors * 48}h${width}l-7 5H0z"/>
  ${second ? `<path fill="#41465a" d="M-9 -97 138-150l153 53z"/><path fill="#f8d5ad" d="M0-97 138-143l141 46z"/><circle cx="138" cy="-116" r="11" fill="#46516a" stroke="#fff0db" stroke-width="3"/>` : `<rect x="53" y="-171" width="88" height="22" fill="#f4d8ac"/><path fill="#ae7c5c" d="M141-171l68 21h-68z"/><path fill="none" stroke="#524954" stroke-width="4" d="M48-171h91l64 20"/>`}
  ${windows}
  ${Array.from({ length: floors }, (_, i) => `<g transform="translate(${width + 13} ${-35 - i * 48}) skewY(13)"><rect width="13" height="25" fill="#3c495f"/><rect x="24" width="13" height="25" fill="#3c495f"/></g>`).join('')}
  <g transform="translate(${entry * 56 + 3} 0)"><rect y="-41" width="50" height="41" fill="#fff1d0"/><rect x="4" y="-38" width="42" height="38" fill="#334158"/><path d="M25 0v-37M4-29h42" stroke="#ffdb9f" stroke-width="2"/><path fill="#424c5e" d="M-5-42h60v-4H-5z"/></g>
 </g>
 ${tree(114, 190, 1.27, '#475e59')}${tree(35, 195, 1.64, '#354b4a')}${tree(493, 193, 1.04, '#445e54')}${tree(587, 192, 2.01, '#36494b')}
 <path fill="#394d52" d="M0 196v-25q33-27 60 5 27-7 44 9 38-24 91 11zm640 0v-34q-43-18-64 11-27-10-50 12-39-24-89 11z"/>
 <path stroke="#3d4859" stroke-width="4" d="M0 195h640"/></svg>`;
}
