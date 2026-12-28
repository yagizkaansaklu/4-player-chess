const paths={
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6.5V12l4 2"/>',
  sound:'<path d="M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  mute:'<path d="M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6"/>',
  book:'<path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5Q17 3 12 6v14"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  join:'<path d="M13 4h7v16h-7M3 12h12m-5-5 5 5-5 5"/>',
  person:'<circle cx="12" cy="7" r="4"/><path d="M4 21v-2q0-5 8-5t8 5v2"/>',
  arrow:'<path d="M4 12h16m-7-7 7 7-7 7"/>',
  link:'<path d="m10 14 4-4m-3-3 2-2a4.25 4.25 0 0 1 6 6l-3 3m-3 3-2 2a4.25 4.25 0 0 1-6-6l3-3"/>',
  local:'<rect x="2" y="4" width="20" height="14" rx="2"/><path d="M8 21h8m-4-3v3"/>',
  cross:'<path d="m6 6 12 12M18 6 6 18"/>',
  copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5V3H3v12h2"/>',
  undo:'<path d="M4 10h10a6 6 0 0 1 0 12H9M9 5l-5 5 5 5"/>',
  flag:'<path d="M5 21V4c5-4 9 4 15 0v10c-6 4-10-4-15 0"/>',
  rotate:'<path d="M20 8a9 9 0 0 0-16 0m0-5v5h5m-5 8a9 9 0 0 0 16 0m0 5v-5h-5"/>',
  tick:'<path d="m4 12 5 5L20 6"/>',
  infinity:'<path d="M12 12C7 4 2 7 2 12s5 8 10 0 10-5 10 0-5 8-10 0Z"/>',
  group:'<circle cx="9" cy="8" r="3.5"/><path d="M2 20q0-6 7-6t7 6M16 5a3.5 3.5 0 0 1 0 6m2 4q4 1 4 5"/>'
}
export const icon=(n,size=19)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[n]}</svg>`
const body={
 P:'<path d="M15 38c0-6 6-6 6-14h-3l1-4c-8-6-3-16 5-16s13 10 5 16l1 4h-3c0 8 6 8 6 14z"/><path d="M18 24h12"/>',
 R:'<path d="M12 37v-3l4-3V18l-5-4V5h6v5h4V5h6v5h4V5h6v9l-5 4v13l4 3v3z"/><path d="M16 18h16m-16 13h16"/>',
 B:'<path d="M12 37q1-5 9-7v-3C8 20 19 13 22 8a3 3 0 1 1 4 0c5 5 13 14 1 19v3q8 2 9 7Z"/><path d="M19 28h10m-8-15 5 7"/>',
 N:'<path d="M10 37q1-6 8-10c5-3 6-6 6-9l-9 6q-3 5-7 1l-2-3 7-11 6-3 1-5 6 5q13 3 12 29Z"/><path d="M25 9q9 5 9 20M16 15l2-1M9 22l1-1"/>',
 Q:'<path d="M14 37v-4q0-8-8-21l12 10 6-14 6 14 12-10q-8 13-8 21v4Z"/><path d="M14 32q10-4 20 0"/><circle cx="6" cy="11" r="3"/><circle cx="42" cy="11" r="3"/><circle cx="24" cy="7" r="3"/>',
 K:'<path d="M22 16V9h-4V5h4V2h4v3h4v4h-4v7Z"/><path d="M13 37v-5C-2 18 14 9 24 17c10-8 26 1 11 15v5Z"/><path d="M13 32q11-5 22 0M24 17v11"/>'
}
export function piece(t,p){
  const pawn=t==='P'
  return `<svg class="stone c${p}" viewBox="0 0 48 48" aria-hidden="true">
  <g transform="${pawn?'translate(4 7) scale(.83)':'translate(0 1)'}" stroke="#17191e" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round" fill="currentColor">
    ${body[t]}
    <path d="M8 43v-2q0-5 6-5h20q6 0 6 5v2Z"/>
    <path d="M10 41h28" stroke="black" opacity=".22" stroke-width="2.4"/>
    <path d="M15 38h15" stroke="white" opacity=".34" stroke-width="1.5"/>
  </g></svg>`
}
export function modeArt(team){
  const pawn=(x,y,p)=>`<g transform="translate(${x} ${y})" class="c${p}" stroke="#1a1b21" stroke-width="1.6" fill="currentColor"><path d="M-9 11q-1-4 4-6l2-5a6 6 0 1 1 6 0l2 5q5 2 4 6Z"/><path d="M-5 5H5"/><path d="M-2-6l1-1" stroke="white" opacity=".55" stroke-linecap="round"/></g>`
  return `<svg class="modeArt" viewBox="0 0 100 38" aria-hidden="true">${team?
    pawn(26,14,2)+pawn(16,22,0)+pawn(74,14,3)+pawn(84,22,1)+'<path d="m44 13 12 12m0-12L44 25" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>':
    pawn(18,19,0)+pawn(39,19,1)+pawn(60,19,2)+pawn(81,19,3)}</svg>`
}
