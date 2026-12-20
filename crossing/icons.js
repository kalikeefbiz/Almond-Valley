// Stamped brass silhouettes. Small inventory pieces use their material colour.
const stamp={
  water:'<path d="M16 1C13 8 5 14 5 20a11 11 0 0 0 22 0C27 14 19 8 16 1Z"/><path fill="#e2ffff" d="M13 12Q3 24 15 27Q9 23 13 12"/>',
  food:'<path d="M4 29 26 5" stroke="currentColor" stroke-width="2"/><path d="M20 11Q19 4 29 1Q29 11 20 11M18 13Q12 11 16 3Q21 8 18 13M13 18Q7 16 11 8Q16 13 13 18M8 23Q2 21 6 13Q11 18 8 23M19 14Q23 9 31 14Q25 20 19 14M14 19Q18 14 26 19Q20 25 14 19M9 24Q13 19 21 24Q15 30 9 24"/>',
  wood:'<path d="m5 12 14-9q5-2 7 6l-14 9Q12 13 5 12M12 21l15-10q5 0 4 8L17 29Q20 23 12 21"/><circle cx="6" cy="18" r="5" fill="#ffcb85"/><circle cx="12" cy="26" r="5" fill="#e5b777"/><path fill="none" stroke="#875330" stroke-width="2" d="M7 20a2 2 0 1 1 1-3m5 11a2 2 0 1 1 1-3"/>',
  coal:'<path d="m1 19 6-9 8-6 11 3 5 11-5 9-16 2-8-3z" fill="#b7b7cc"/><path d="m2 19 8-3 6 6-3 6-10-3zm12-4 10-6 6 10-5 6-8-4zm-6-4 8-6 6 2-11 6z" fill="#454051"/><path d="m17 23 7 3-9 1zm-4-7 6-4 3 4-5 4z" fill="#282332"/>',
  metal:'<path d="m1 19 17-14 10 1-17 15z"/><path d="m1 19-1 7 12 3-1-8z" fill="#91989f"/><path d="m11 21 1 8 19-15-3-8z" fill="#75777b"/><path d="m12 21 16-14v2L12 23z" fill="#ebeff2"/>',
  parts:'<path fill-rule="evenodd" d="M12 1h8l.7 4L24 6l3-1 4 7-3 2v4l3 2-4 7-3-1-3.3 1-.7 4h-8l-.7-4L8 26l-3 1-4-7 3-2v-4l-3-2 4-7 3 1 3.3-1ZM22 16a6 6 0 1 0-12 0 6 6 0 1 0 12 0"/>',
  people:'<circle cx="16" cy="9" r="5"/><circle cx="5.7" cy="12" r="3.6"/><circle cx="26.3" cy="12" r="3.6"/><path d="M7 28v-4a9 8 0 0 1 18 0v4ZM1 26v-3q0-7 8-5-4 2-4 8ZM31 26v-3q0-7-8-5 4 2 4 8Z"/>',
  build:'<path d="m1 27 15-16 5 5L6 31zM4 8q7-7 13-6l8 8 2-1 4 5-7 7-5-5 1-2-8-7z"/><path d="m8 17-6-6 4-3 6 5zm8 5 5-5 9 9-5 5z"/>',
  research:'<path d="M9 2h14v3h-1v8l8 13q1 4-3 4H5q-4 0-3-4l8-13V5H9Zm5 3v9l-4 6q5-4 12 0l-4-6V5Zm0 18a2 2 0 1 0 0 4 2 2 0 0 0 0-4" fill-rule="evenodd"/>',
  frontier:'<path fill-rule="evenodd" d="M16 1a15 15 0 1 0 0 30 15 15 0 0 0 0-30M16 4a12 12 0 1 0 0 24 12 12 0 0 0 0-24M8 24l5-11 11-5-5 11zm7-9v3l3-3z"/>',
  fleet:'<path d="M6 9h15v3H6zm-2 5h19v8H4zM3 15H1v6h2zm21 0v5h3l2 9h3l-2-13zm-6 9 4 6h3l-4-7zm-13-1-4 7h4l4-7zM17 8l8-6 5 2-2 5-2-1-1-3-4 4zm-5-1V4H7v3z"/><path d="M6 16h7v2H6z" fill="#40271f"/>',
  heart:'<path d="M16 29C3 20-2 12 3 6Q9 0 16 8Q23 0 29 6Q34 12 16 29"/>',
  home:'<path d="m0 15 16-14 16 14-3 3-13-11L3 18zm5 3L16 9l11 9v12h-8v-9h-6v9H5z"/>',
  play:'<path d="M7 3v26L28 16Z"/>',pause:'<path d="M6 4h7v24H6zm13 0h7v24h-7z"/>',
  fast:'<path d="M2 5v22l14-11V5l15 11-15 11V16Z"/>',
  faster:'<path d="M1 5v22l10-11V5l10 11V5l11 11-11 11V16L11 27V16Z"/>',
  alert:'<path fill-rule="evenodd" d="M16 2 31 29H1zm-2 9 1 9h2l1-9zm0 11v4h4v-4z"/>',
  clock:'<path fill-rule="evenodd" d="M16 2a14 14 0 1 0 .01 0M16 5a11 11 0 1 0 .01 0M15 8v10l7 3 1-3-5-2V8Z"/>',
  medical:'<path d="M11 2h10v9h9v10h-9v9H11v-9H2V11h9z"/>',
  sun:'<circle cx="16" cy="16" r="9"/>'+Array.from({length:10},(_,i)=>'<path transform="rotate('+i*36+' 16 16)" d="M14 5l2-5 2 5Z"/>').join(''),
  rail:'<path fill-rule="evenodd" d="M6 2h20v21H6zm3 5v7h14V7zm1 10v3h3v-3zm9 0v3h3v-3zM9 24h4l-1 2h8l-1-2h4l5 7h-5l-1-2H10l-1 2H4Z"/>',
  shield:'<path d="M16 1 3 6v9q1 10 13 16 12-6 13-16V6Zm0 5 9 3v6q-1 7-9 11Z" fill-rule="evenodd"/>',
  book:'<path d="M1 5Q9 3 15 7v22q-5-4-14-2zm30 0Q23 3 17 7v22q5-4 14-2z"/>',
  leaf:'<path d="M4 27Q2 7 30 2 29 28 9 27l13-16ZM3 31 18 15 6 31Z"/>',
  case:'<path d="m16 1 13 7-13 7L3 8zM2 10l13 7v14L2 24zm28 0-13 7v14l13-7z"/>',
  wrench:'<path d="M29 11q0 10-11 9L8 30Q1 33 2 25l11-11Q9 3 22 2l-6 6 6 6 6-6Z"/>',
  map:'<path d="M1 7 10 2v23l-9 5zm11-5 8 5v23l-8-5zm10 5 9-5v23l-9 5z"/>',
  sound:'<path d="M2 12h6l9-8v24l-9-8H2zm18-2q6 6 0 12l2 2q9-8 0-16zm5-5q11 11 0 22l2 2q12-13 0-26z"/>',
}
const line={
  lock:'M6 14h20v15H6zM10 14V9a6 6 0 0 1 12 0v5M16 20v3',
  close:'M6 6l20 20M6 26 26 6',back:'M21 5 9 16l12 11',next:'M11 5l12 11-12 11',check:'M4 16l8 8L28 7',minus:'M5 16h22',plus:'M5 16h22M16 5v22',
  menu:'M4 7h24M4 16h24M4 25h24',focus:'M2 12V4h8m12 0h8v8m0 8v8h-8m-12 0H2v-8M16 11a5 5 0 1 0 .01 0',
  spin:'M6 10c6-9 23-6 23 5S9 30 4 21M3 10h10M3 10V2',
  north:'M16 3 4 28l12-7 12 7Z',bell:'M6 24V14a10 10 0 0 1 20 0v10m-23 0h26M14 29h4',
  target:'M16 6a10 10 0 1 0 .01 0M16 1v8m0 14v8M1 16h8m14 0h8',
  dust:'M3 9h16q6-5-1-6M2 16h24q5-2 2-6M5 23h16q6 5-1 6',
  hide:'M2 16Q16-4 30 16Q16 36 2 16M16 11a5 5 0 1 0 .01 0',
  flag:'M6 30V4q6-4 12 0t10 0v14q-5 4-11 0T6 18'
}
export function icon(key){
  if(key==='banner')return '<img class="crest-banner" src="'+new URL('./startup/crest_banner.webp',import.meta.url).href+'" alt="">'
  if(key==='well')return '<img class="seal" src="'+new URL('./startup/crest_mark.webp',import.meta.url).href+'" alt="">'
  return '<svg class="icon '+key+'" aria-hidden="true" viewBox="0 0 32 32" fill="currentColor">'+(stamp[key]||'<path d="'+(line[key]||line.focus)+'" stroke="currentColor" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" fill="none"/>')+'</svg>'
}
export const portrait=i=>'<span class="portrait" style="background-position:'+(i%5)*25+'% '+(i>=5?100:0)+'%"></span>'
export const symbol={generator:'coal',kitchen:'food',foundry:'metal',salvage:'wrench',
  frontier:'home',medical:'medical',shade:'sun',market:'food',office:'book',lumber:'wood',hunter:'food',farm:'leaf',
  mine:'metal',warehouse:'case',workshop:'wrench',school:'research',reclaim:'water',intake:'water',
  utility:'parts',station:'rail',heartwell:'well',watertower:'water',fabrication:'fleet'
}
