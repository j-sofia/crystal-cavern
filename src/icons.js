const paths = {
  trophy:`<g stroke-linejoin="round" stroke="#351b36" stroke-width="3">
    <path fill="#ffb831" fill-rule="evenodd" d="M4 11h56q1 26-28 26T4 11Zm6 6q2 14 22 14t22-14Z"/>
    <path fill="#dc721e" d="M28 34h8v10l8 6H20l8-6Z"/>
    <path fill="#ffc633" d="M15 7h34c0 23-6 34-17 34S15 30 15 7Z"/>
    <path fill="#fff09a" stroke="none" d="M18 9h8l1 25q-8-7-9-25Z"/>
    <path fill="#ff9724" stroke="none" d="M41 9h6q0 25-14 29 9-8 8-29Z"/>
    <rect x="12" y="4" width="40" height="8" rx="3" fill="#ffdf58"/>
    <path fill="#63f7ff" stroke-width="2" d="m32 15 8 10-8 10-8-10Z"/>
    <path fill="#008ae0" stroke="none" d="m32 17 6 8-6 8Z"/>
    <path fill="white" stroke="none" d="m32 17-6 8h6Z"/>
    <path fill="#ffc537" d="M18 49h28l3 10H15Z"/>
    <path stroke="#fff6a6" d="M21 52h22"/>
  </g>`,
  shop:`<g stroke="#331a35" stroke-width="4" stroke-linejoin="round"><path d="M10 24h44v33H10Z" fill="#ffd77a"/><path d="M24 38h16v19H24Z" fill="#894634"/><path d="M4 24 14 7h36l10 17v4q-6 10-14 1-7 10-14 0-7 10-14 0-7 10-14-1Z" fill="#ff6050"/><path d="M18 24 23 8h8v16q-5 8-13 0M46 24 41 8h-8v16q6 8 13 0" stroke="none" fill="#fff9c5"/></g>`,
  coin:`<g transform="rotate(23 32 32)">
    <circle cx="32" cy="34" r="27.6" fill="#b4510e" stroke="#55291e" stroke-width="3"/>
    <circle cx="32" cy="29.5" r="26" fill="#ffb306" stroke="#ffe775" stroke-width="3.6"/>
    <circle cx="32" cy="30" r="19.5" fill="#f19609" stroke="#cb640b" stroke-width="2.7"/>
    <path fill="#ffbf1d" d="M14 30a18 18 0 0 1 31-12L21 45a18 18 0 0 1-7-15"/>
    <path fill="#fff9ae" d="M9 21Q18-1 40 5l-2 4Q20 5 13 24Z"/>
    <path fill="#bd500b" d="m32 15 5 10 11 2-8 8 2 11-10-5-10 5 2-11-8-8 11-2Z"/>
    <path fill="#ffed66" d="m32 13 5 10 11 2-8 8 2 11-10-5-10 5 2-11-8-8 11-2Z"/>
    <path fill="#fffda6" d="m32 13 5 10-13 10-8-8 11-2Z"/></g>`,
  bag:`<g stroke="#301d27" stroke-width="3" stroke-linejoin="round">
    <path d="M24 14V9Q24 2 31 2h3q7 0 7 7v5h-6V9h-6v5Z" fill="#c67730"/>
    <rect x="3" y="28" width="58" height="26" rx="7" fill="#88402a"/>
    <path d="M4 37h56M7 33h51" stroke="#eba347"/>
    <rect x="11" y="12" width="42" height="48" rx="10" fill="#9c4b2c"/>
    <path d="M16 31h32v17q0 7-6 7H22q-6 0-6-7Z" fill="#d5732a" stroke="none"/>
    <path d="M10 23Q9 10 19 10h26q10 0 9 13l-2 7q-20 10-40 0Z" fill="#e28b31"/>
    <path d="M13 22q0-9 8-9h22q8 0 9 8l-1 2q-20-5-38 0Z" fill="#ffb64a" stroke="none"/>
    <rect x="19" y="40" width="26" height="14" rx="4" fill="#f49a33"/>
    <path d="M21 45h22" stroke="#9a452b"/>
    <path fill="#89442c" d="M27 19h10v20H27z"/>
    <rect x="25" y="26" width="14" height="11" rx="2" fill="#ffdb56" stroke-width="2.5"/>
    <path d="M30 31.5h4" stroke-linecap="round"/></g>`,
  pick:`<g stroke="#282037" stroke-width="3.4" stroke-linejoin="round">
    <path fill="#a25228" d="m7 54 35-41 8 7-35 41-7-1Z"/>
    <path stroke="#f6af54" stroke-width="3" d="m12 54 27-32"/>
    <path fill="#8da1be" d="M7 12Q30 0 47 17q13 13 10 36L45 32l-9-10-9-5Z"/>
    <path fill="#ecfcff" stroke="none" d="m11 12 16-1 13 5-5 4-10-5ZM46 25l5-1 4 20Z"/>
    <path fill="#ffb229" d="m31 20 10-12 12 10-10 12Z"/>
    <path stroke="#ffe877" d="m34 20 8-9"/></g>`,
  upgrade:`<g transform="translate(-3 3) scale(.91)">INNER</g>
    <path fill="#78fc73" stroke="#112639" stroke-width="3" stroke-linejoin="round" d="M54 2 42 17h7v12h10V17h5Z"/>`,
  map:`<g stroke="#172338" stroke-width="3.2" stroke-linejoin="round">
    <path fill="#fff0b2" d="m3 16 17-8 21 7 15-7 6 40-18 9-22-7-19 8Z"/>
    <path fill="#d8a358" stroke="none" d="m20 10 21 7 3 38-22-7Z"/>
    <path fill="none" d="m20 10 2 39m19-33 3 39" opacity=".51"/>
    <path fill="#6cc986" stroke="none" d="m7 18 11-5v12L6 34ZM26 35l11-12 2 12-5 9-7-1ZM47 42l10-5 2 10-13 6Z"/>
    <path d="M11 46c4-11 11 2 20-8s3-15 14-15" stroke="#9b4c27" stroke-dasharray="3 5" stroke-linecap="round" fill="none"/>
    <path fill="#ff5c53" d="M46 3a12 12 0 0 0-11 16l11 17 11-17A12 12 0 0 0 46 3Z"/>
    <circle cx="46" cy="15" r="4.4" fill="#fffac3" stroke="none"/></g>`,
  magnet:`<g transform="rotate(31 32 32)" stroke="#20162e" stroke-width="3.5">
    <path fill="#f24956" d="M8 9h16v27a8 8 0 0 0 16 0V9h16v27a24 24 0 0 1-48 0Z"/>
    <path d="M8 7h16v15H8zm32 0h16v15H40z" fill="#b4e2fc"/>
    <path d="M12 25v11q1 15 17 20" fill="none" stroke="#ff8c80"/></g>`,
  crystal:`<path fill="currentColor" d="M28 2 46 20 41 51 25 62 10 48 13 19Z"/><path fill="#fff" opacity=".74" d="m28 2-1 22-14-5z"/><path fill="#fff" opacity=".32" d="M28 2 46 20l-19 4ZM27 24 13 19l-3 29 15 14Z"/><path fill="#27167c" opacity=".3" d="M10 48 25 62l16-11-15-7Z"/><path fill="currentColor" stroke="#182642" stroke-width="2" d="m55 28 6 14-11 16-16-1 7-20Z"/><path fill="#fff" opacity=".64" d="m55 28-6 14-8-5Z"/>`,
  audio:`<path fill="currentColor" d="M6 23h12L33 9q4-3 4 2v42q0 5-4 2L18 41H6Z"/><path d="M45 22q8 10 0 20m7-27q14 17 0 34" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>`,
  mute:`<path fill="currentColor" d="M6 23h12L33 9q4-3 4 2v42q0 5-4 2L18 41H6Z"/><path d="m45 25 13 14m-13 0 13-14" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>`,
  pause:`<g fill="currentColor"><rect x="13" y="10" width="14" height="44" rx="4"/><rect x="37" y="10" width="14" height="44" rx="4"/></g>`,
  close:`<path d="m15 15 34 34m0-34L15 49" stroke="currentColor" stroke-width="8" stroke-linecap="round"/>`,
  left:`<path fill="#12203b" stroke="#e6ebff" stroke-width="4" d="M12 28q0-22 20-22t20 22v8q0 22-20 22T12 36Z"/><path fill="#ffd262" d="M14 27Q14 9 30 8v19Z"/><path stroke="#e6ebff" stroke-width="3" d="M12 28h40M32 7v21"/>`,
  right:`<g transform="translate(64 0) scale(-1 1)">MOUSE</g>`,
  lock:`<rect x="11" y="26" width="42" height="33" rx="7" fill="currentColor"/><path d="M19 32V20a13 13 0 0 1 26 0v12" stroke-width="7" stroke="currentColor" fill="none"/><circle cx="32" cy="42" r="5" fill="#243454"/>`
};
paths.upgrade=paths.upgrade.replace("INNER",paths.pick);
paths.right=paths.right.replace("MOUSE",paths.left.replace('#ffd262','#5fedff'));
export function icon(key){
  return '<svg aria-hidden="true" class="icon '+key+'" viewBox="0 0 64 64">'+paths[key]+'</svg>';
}
paths.boot=`<g transform="rotate(-15 32 32)" stroke="#13172f" stroke-width="3.4" stroke-linejoin="round"><path d="M16 7h27v29l14 8v12H10V41l6-12Z" fill="#b65325"/><path d="M14 5h31v12H14zM13 27l29 3v8l-31-4Z" fill="#e5843e"/><rect x="27" y="27" width="11" height="10" fill="#ffde69"/><path fill="#edb25a" d="m41 34 11 4q8 2 8 13H37l-3-9Z"/><path d="M9 49h51v9H9Z" fill="#636785"/></g>`;
paths.glove=`<g transform="rotate(-18 32 32)" stroke="#181a32" stroke-width="3" stroke-linejoin="round"><path d="M17 49 6 29c-3-8 6-12 10-6l3 5V12q3-10 10-3 3-9 10-3 7-3 10 5 10 0 8 8l-2 17-9 14Z" fill="#c16234"/><path fill="#fba749" d="M23 21h28l-2 14-12 6-13-7Z"/><path d="M29 9v10M39 7v12m10-7v9"/><path d="M15 45h35v14H15Z" fill="#168fad"/><rect x="27" y="45" width="12" height="14" fill="#ffdf71"/></g>`;
paths.lens=`<g stroke="#201637" stroke-width="3.5"><path d="m33 40 9-9 19 20-9 10Z" fill="#9f4c29"/><circle cx="26" cy="26" r="22" fill="#ffbd3d"/><circle cx="26" cy="26" r="15.5" fill="#3ddcff"/><path d="m15 26 11-11m-4 17 11-11" stroke="#d6faff" stroke-width="5" stroke-linecap="round"/></g>`;

paths.dash='<path fill="#ffcc50" stroke="#241939" stroke-width="4" stroke-linejoin="round" d="M11 8L34 32 11 56H25L49 32 25 8ZM21 32H5l-3-9h11z"/><path fill="#fff" d="M36 10h7l18 22-18 22h-7l18-22Z"/>';
paths.jump='<path fill="#6df4ff" stroke="#e4fcff" stroke-width="3" stroke-linejoin="round" d="M32 5 6 31h17v14h18V31h17Z"/><path fill="#6df4ff" d="M23 50h18v4H23zm0 7h18v2H23z"/>';
paths.slide='<g fill="none" stroke-linejoin="round" stroke-linecap="round"><circle cx="14" cy="13" r="8" fill="#e4fcff"/><path stroke="#e4fcff" stroke-width="8" d="m17 26 13 15 13-11 13 12M21 30h10l6-8M18 27 7 40"/><path stroke="#6df4ff" stroke-width="5" d="M15 51h42M4 59h29"/></g>';

paths.vac='<g transform="rotate(34 32 32)" stroke="#122743" stroke-linejoin="round" stroke-width="3"><rect x="16" y="14" width="32" height="31" rx="9" fill="#405380"/><path fill="#faaa34" d="M19 16 13 5h38l-6 11zM14 35h36v8H14z"/><path stroke="#62faff" stroke-width="4" d="M23 21v10m9-10v10m9-10v10"/><path fill="#9cecff" d="M22 44h20v5a10 10 0 0 1-20 0z"/><path stroke="#ffeda0" d="M16 7h32"/></g>';

paths.book=`<g stroke-linejoin="round" stroke="#151630" stroke-width="3">
  <path fill="#73382f" d="M9 8h43l4 5v43l-4 4H12l-5-5V13Z"/>
  <path fill="#ffe2a0" d="M10 47h43v10H10Q4 52 10 47Z"/>
  <path fill="#ad5034" d="M7 51V10q0-5 7-5h40v42H13q-4 0-6 4Z"/>
  <path fill="#71382e" d="M15 6v40"/><path fill="#ffca51" d="M6 12h10v6H6zm0 22h10v6H6z"/>
  <path fill="#ffe691" d="M34 10l13 16-13 16-13-16Z"/>
  <path fill="#1dd9ed" d="M34 15l8 11-8 11-8-11Z"/>
  <path fill="#fff" stroke="none" d="M34 17v9h-6Z"/>
  <path fill="#ff5569" d="M37 50h9v13l-4-3-5 3Z" stroke-width="2"/>
</g>`;
