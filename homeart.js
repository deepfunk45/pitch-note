// Original vector artwork. The leading foot and ball are closest to the camera.
window.homeArt=function homeArt(kid){
  const id=kid?'pn-junior':'pn-strike';
  const ink='#091842',skin='#ffbd81',shade='#db694c',ice='#89eaff';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 390" fill="none" aria-hidden="true" focusable="false" stroke-linejoin="round" stroke-linecap="round">
  <defs>
    <radialGradient id="${id}-ball" cx=".28" cy=".2" r=".79">
      <stop stop-color="white"/><stop offset=".53" stop-color="#f5fbff"/><stop offset=".8" stop-color="#aad8fe"/><stop offset="1" stop-color="#6c91d4"/>
    </radialGradient>
    <linearGradient id="${id}-kit" x1="0" y1="0" x2=".83" y2=".81">
      <stop stop-color="#139aff"/><stop offset=".52" stop-color="#145dff"/><stop offset="1" stop-color="#1134bb"/>
    </linearGradient>
    <linearGradient id="${id}-trail" x1="0" y1="0" x2="1" y2=".2">
      <stop stop-color="${ice}"/><stop offset="1" stop-color="#23ceff" stop-opacity="0"/>
    </linearGradient>
  </defs>

  <!-- Converging tapered lanes and the swing of the boot -->
  <path fill="#071d6c" opacity=".42" d="M39 263 487 14 252 183l246-63L76 323Z"/>
  <path fill="url(#${id}-trail)" opacity=".52" d="M34 274 466 26 191 207 487 86 62 291ZM102 331 500 224 368 274Z"/>
  <path d="m58 176 114-54-65 36Zm26-60 82-41-46 31ZM325 59l107-44-65 36ZM200 307l170-45-91 34Z" fill="#57cdfd" opacity=".7"/>
  <path fill="#fff" d="m123 115 59-28-27 18ZM348 49l42-20-30 18ZM390 197l96-24-35 13ZM40 205l71-33-40 24Z"/>
  <path fill="#ff4259" d="m35 191 72-40-29 24ZM337 72l151-61-77 43ZM328 303l123-27-82 27Z"/>
  <path d="M468 119C481 204 349 258 97 282 372 271 518 205 468 119Z" fill="#00bcff"/>
  <path d="M476 130C499 204 364 265 174 279 344 267 520 212 476 130Z" fill="white"/>
  <path d="M488 161C479 229 344 265 217 279 363 264 497 227 488 161Z" fill="#ff4f64"/>
  <path d="m91 246 27-60 1 45 52-47-30 57 62-9-55 34 73 28-74 1 37 35-65-22-8 25-28-65Z" fill="#ffb616"/>
  <path d="m97 255 10-40 9 35 45-49-32 61 48 6-39 13 49 22-53-9 19 25-57-10Z" fill="#fff79a"/>
  <path d="m108 259 35-29-18 37 46 16-43 1 13 18-43-17Z" fill="#fff"/>

  <g stroke="${ink}" stroke-width="4">
    <!-- Far arm, a bent elbow balancing the kick -->
    <path fill="${skin}" d="M185 119q-15 12-33 31l-13 14-28-9-9-12-12-3-10 5-3 6 2 6 4 6 5 5 9 3 11 1q32 23 44 21c14-8 42-24 55-50Z"/>
    <path fill="${shade}" stroke="none" d="M107 161q21 19 37 21l15-19 27-24 6 14-41 38q-7 3-44-21l-14-2-6-4 15 1Z"/>
    <path fill="#fff0c6" stroke="none" d="m109 157 31 10-5 4Zm39 8 26-29 3 5Z"/>
    <path d="M97 156l-7-5-7 2q-3-7 12-6l8 7m-23 3 10-2 3 4m-9 3 9-3 3 4m-6 4 6-4 3 3m43 10-3-9" stroke="#853c36" stroke-width="2"/>

    <!-- Extended arm, wrist and separated fingers -->
    <path fill="${skin}" d="m309 91 46 11 48-22 21-16 12-2q7-1 5 4l-10 6 12-2 16-4q9 0 3 6l-17 7 19-2q11 0 5 5l-22 6 15 1q6 3 0 6l-23 1 12 4q4 5-3 5l-27-6-14 1-46 30q-5 3-16 3l-46-8Z"/>
    <path fill="${shade}" stroke="none" d="M305 116q29 8 48 6c13-13 39-21 53-30l13 3 26-4-13 5 11 6-21-5-16 1-48 31-12 2-44-8Z"/>
    <path d="M318 95q25 10 37 9l44-20-24 16-21 8 2 3-35-10Z" fill="#fff4cc" stroke="none"/>
    <path d="m424 77 8-5m-3 10 16-3m-14 8 16 1m-96 26 3-9m57-19 5-5" stroke="#954533" stroke-width="2"/>

    <!-- Back leg -->
    <path fill="${skin}" d="M285 227c20 22 36 31 51 44l11 14 29-13-15-23-16-31-30-8Z"/>
    <path d="M292 229q29 25 46 26l20 20-11 6-9-12-43-34Z" fill="${shade}" stroke="none"/>
    <path fill="#ff354e" d="M338 277c12-2 24-9 32-19l8 6c8 17 8 26 12 47l12 26-23 13-18-29q-15-14-23-44Z"/>
    <path fill="#a50e49" stroke="none" d="M345 287q14 17 28 27l15 25 9-4-4 6-13 6-17-28q-15-15-18-32Z"/>
    <path fill="#ff9568" stroke="none" d="M369 276q12 24 19 35l-6-28-6-14Z"/>
    <path stroke="none" fill="white" d="M342 279q18-5 29-18l4 5q-12 15-31 19Z"/>
    <path stroke="none" fill="${ice}" d="M344 285q18-4 31-19l2 5q-10 13-31 18Z"/>
    <path fill="#ffe33f" d="m375 341-8 11-28 8q-10 4-8 12 18 9 53-4l26-7-3-19-7-10q-4 9-18 13Z"/>
    <path fill="#0c2551" d="M333 371q15 4 48-8l28-9 1 8-6 2 1 5-6 2-3-5-19 5v4l-6 1-2-4-16 4-2 5h-6l-1-4-10-2Z" stroke-width="2.5"/>
    <path fill="white" stroke="none" d="m338 366 29-10 6-8 5 3-11 8Z"/>
    <path d="m375 358 15-3-1-5 11-7 4 6-10 3 1 5-19 4Z" fill="#173a93" stroke="none"/>
    <path stroke-width="2" d="m368 353 8 2m-12 0 7 3m-12-1 7 3"/>

    <!-- Shorts -->
    <path fill="#fff" d="M231 185c26-25 46-29 76-21l12 18-3 4c18 11 29 28 40 41-5 13-27 30-42 33l-29-26c-13 7-38 6-56-2L215 205Z"/>
    <path fill="#8ea7df" stroke="none" d="m238 195 40-17 35-1 2 7-54 26 26 19 2-15 27-16-18 20 34 21-13-2 5 8 10 2-19 10-28-27-13 5Z"/>
    <path fill="#3d5aaf" stroke="none" d="m264 208 26 22-16 4-11-14Zm25 21 18 12 6 13Z"/>
    <path fill="#144fdf" stroke="none" d="M337 208q-10 17-37 27l-5-5q21-8 36-29Z"/>
    <path fill="#ff344e" stroke="none" d="M343 216q-10 15-36 25l-4-4q19-7 36-26Z"/>

    <!-- Shirt, including the sleeves and collar -->
    <path fill="url(#${id}-kit)" d="m213 93 17-3 26-13 28-1 8 3 8-2 27 8c1 15-3 34-14 50l-26-5 4 19 20 11-1 7 9 10c-20 0-46 19-68 34l-17-7-22-46-14-5-6 6q-16-10-31-32l21-17 16-7Z"/>
    <path fill="#072787" stroke="none" d="m214 109 1 23 14 28 26 25-17-8 24 12 29-19-27 9 23-20-17 4 17-14-2-17-13-20 22 12 17 2 8-11-8 17-27-6 5 24 18 12-1 6 8 7q-26 6-59 31l-21-9-24-42-11-6 1-11-12-4 8-7 10 5Z"/>
    <path fill="#388ffc" stroke="none" d="m215 93 13 23-14 8 3-11-15 18-20-10-12 3 22-16Zm45-13 29 1 33 7-6 11-16-8 3 13-15-10-1 12-20-10-4 11-13-6Z"/>
    <path fill="${ice}" stroke="none" d="m168 126 18-14 26-15-8 10-13 3-2 6Zm99-46 16-1 10 3 7-2 19 6-13 1-13-2-12 2Z"/>
    <path fill="#ebf9ff" stroke="none" d="M165 127q12 16 27 28l6-6q-16-11-27-27ZM315 84c2 16-4 34-14 45l11 3q14-22 13-45Z"/>
    <path fill="#ff4154" stroke="none" d="m172 122 4-4q15 17 25 22l-3 8q-18-13-26-26ZM315 84q2 24-14 45l-6-1q14-19 13-46Z"/>
    <path d="m208 112-7 17 6-2 6 28m78-70q-7 12-6 27l-5-8 5 20m5 28 6 11 9-2m-18-19-11-9" stroke="#0b3289" stroke-width="2.5"/>
    <path fill="white" d="M207 96q10 16 37 25 23-24 16-42l-16-3Z" stroke-width="3"/>
    <path fill="#ff4356" stroke="none" d="M212 96q8 14 31 20 12-11 14-27l-10 4-9 12Z"/>
    <path fill="${skin}" d="m217 84 4 14 21 12 13-22-12-20Z" stroke-width="3"/>
    <path fill="${shade}" stroke="none" d="m220 85 4 13 15 8 6-5-12-3 11-17Z"/>
    <path fill="white" d="M-14-17 11-17 16-12 15 14 9 20-13 20-15 11 5 11 6 4H-11L-16-1-16-12Zm9 8v6H6v-6Z" fill-rule="evenodd" stroke="none" transform="translate(252 145) rotate(-26) skewX(-5)"/>
    <path d="m225 143 4 9 13 11m24-48 7 5 5 17-4 17" stroke="#47abff" stroke-width="2.5"/>

    <!-- Swing leg and boot -->
    <path fill="white" d="M280 221q-29 17-46 13l-29-47q13-11 28-12l25 3 13 11 10 3" />
    <path d="M237 185q19-3 31 10l-8 2 15 4-4 8 12 9-38 12Z" fill="#b6cdf4" stroke="none"/>
    <path fill="#5874c6" d="M201 190c9-16 28-16 42 3 11 15 11 32-1 38l-39-6Z" stroke-width="3"/>
    <path fill="${skin}" d="m191 194 18-9q19-5 30 21l3 15-26 15-24-1c-20-2-17-27-1-41Z"/>
    <path fill="${shade}" stroke="none" d="m193 227 27-18 7-14 11 24-24 15Z"/>
    <path fill="#fff2c8" stroke="none" d="m189 205 7-10 15-6 10 3-12 3Z"/>
    <path fill="#ff3451" d="M185 209q20 1 32 27l-36 29-27-20Z"/>
    <path fill="#ad1241" stroke="none" d="M158 244q19 6 41-19l14 11-31 25Z"/>
    <path fill="#fff" stroke="none" d="M184 211q20 5 30 25l-7 5q-11-21-29-24Z"/>
    <path fill="#4eb9ff" stroke="none" d="M178 217q18 4 29 24l-4 3q-14-22-29-23Z"/>
    <path fill="#ffdf30" d="M151 239q14-4 23 9l10 10-5 19-21 18-20 1-5-12q4-28 18-45Z"/>
    <path fill="#fff" stroke="none" d="M142 272q5-20 14-30h7l7 6-12 6-3 13Z"/>
    <path fill="#f87d24" stroke="none" d="m145 276 34-20-3 18-20 17-14 2Z"/>
    <path d="m151 262 8-10 1 6 12-7-9 13-1-5Z" fill="#143aa1" stroke="none"/>
    <path d="m149 247 7 4m-10 1 6 4m-8 2 5 3" stroke-width="2"/>
    <path fill="#0a224e" d="M181 255q12 8 9 16l-6 13-15 14-15 3-10-4 9-14Z" stroke-width="3"/>
    <path d="m181 264 3 3m-12 7 4 3m-14 8 4 3m13-3 5-6m-18 15 5-2" stroke="#ffb839" stroke-width="4"/>

    <!-- Face -->
    <path d="M187 46q-6 15 3 24l-1 10q7 11 15 17l10 2q14-4 24-19l4-6c16-2 17-26 4-22l-9 2-8-23Z" fill="${skin}"/>
    <path d="M191 52q-6 8 3 16l-2 11 12 14 12 1-6-9 10-6-5-21Z" fill="#ffe1a7" stroke="none"/>
    <path fill="${shade}" stroke="none" d="M193 53q8 12 9 12l8-12 10 9 3 12 5-11 1 14-10 15q13-7 17-16l3-7 5 2 5-6-4-6-6 2-7-22Z"/>
    <path d="M191 63q0 9 8 9v-5Zm18 3v6q14 1 14-10Z" fill="white" stroke="none"/>
    <path d="m191 63 7 4m11-1q6-3 13-4" stroke-width="2.7"/>
    <path d="m191 58 8 5m10-1 13-6" stroke-width="3"/>
    <ellipse fill="${ink}" stroke="none" cx="195.5" cy="68" rx="2.4" ry="3.8"/>
    <ellipse fill="${ink}" stroke="none" cx="213.5" cy="68.5" rx="3.3" ry="4.3"/>
    <path d="M195 67h.1m18 0h.3" stroke="#fff" stroke-width="1.6"/>
    <path d="m202 69-3 6 4 1m37-13q3-8 7-3l-3 5" stroke="#9d493c" stroke-width="1.8"/>
    <path d="${kid?'M202 83q6 7 14-3Z':'M202 83q4-3 13-2l1 1'}" stroke-width="2.5" fill="white"/>
    <path fill="#131d45" d="M185 58q-10-9-2-23l-9-3 15-5-4-9 16 3 9-13 4 8 17-8-3 8 21-4-7 10 25 5-13 6 11 6-13 3 5 12-9-3q-8 0-11 12l-3-1-6-20-3 8-6-8-16 13 2-10Z"/>
    <path fill="#334477" stroke="none" d="m184 40 8-5 12-11-1 6 17-13-6 12 25-12-13 14 20-5 9 2-16 5 10 7-19-4-11 4 2-6-26 12 5-6-13 6Zm48 1 13 4-7 3-3 5Z"/>
    <path fill="${ice}" stroke="none" d="m187 32 9-3-4-6 11 1-3 4-6 3Zm20-10 3-8 2 5ZM238 24l13 2-7 2Z"/>
  </g>

  <!-- Match ball -->
  <g transform="translate(82 284) rotate(-14)">
    <circle r="68" fill="#071743"/>
    <circle r="64" fill="url(#${id}-ball)"/>
    <g stroke="#142653" stroke-width="2.5" fill="#0c204d">
      <path d="M-6-27 17-11 9 16-19 15-28-10Z"/>
      <path d="M-6-27-8-50M17-11l24-11M9 16l15 20M-19 15l-16 19M-28-10l-21-10" fill="none"/>
      <path d="M-26-59q17-8 33-5v11l-16 8-17-6ZM39-22l9-15 7 2q10 15 10 33L50-5ZM16 38l23-5 9 9q-10 13-29 19l-8-10ZM-41 25l18 20-8 10q-12-8-20-17l1-9ZM-59-26l14-6 1 16-11 18-9 2q-2-17 5-30Z"/>
      <path d="M-26-51q-11 2-19 19M7-53q21 2 41 16M50-5q1 18-11 38M11 51q-17 7-35-6M-55 2l6 28" fill="none" stroke-width="1.8"/>
    </g>
    <path d="m-21-11 17-12 14 10-15-4Z" fill="#415784"/>
    <path d="M-61 19q4 19 27 34 23 14 47 7Q-37 57-61 19Z" fill="${ice}"/>
    <path d="M-60-20q13-36 54-42-35 9-54 42" fill="white"/>
  </g>
  <path fill="white" d="m37 344-17 17 25-13ZM16 313l-13 8 14-2Zm88 46-24 15 37-14Z"/>
  <path fill="#ffdd50" d="m174 295 40 28-26-24ZM51 188l21 22-3-15Zm97 149 10 19 4-10Zm-26-120 13-30-13 15Z"/>
  <path d="M22 315q25 48 106 21-67 35-106-21Z" fill="#76edff"/>
  </svg>`;
};

// The same night ground runs behind the home poster and the team sheet.
// Draw the stands in perspective. Small reusable patterns keep the SVG cheap.
window.matchGround=function matchGround(){
  return `<svg class="night-ground" aria-hidden="true" viewBox="0 0 1200 400" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
   <defs>
    <linearGradient id="pnSky" x2="0" y2="1"><stop offset="0" stop-color="#08133d"/><stop offset=".48" stop-color="#184dde"/><stop offset=".8" stop-color="#82d5ff"/><stop offset="1" stop-color="#123788"/></linearGradient>
    <linearGradient id="pnField" x2=".12" y2="1"><stop offset="0" stop-color="#39c2ab"/><stop offset=".28" stop-color="#128579"/><stop offset="1" stop-color="#082949"/></linearGradient>
    <radialGradient id="pnLamp"><stop offset="0" stop-color="#fff"/><stop offset=".06" stop-color="#cafaff"/><stop offset=".24" stop-color="#88d7ff" stop-opacity=".68"/><stop offset=".58" stop-color="#5cd4ff" stop-opacity=".21"/><stop offset="1" stop-color="#377aff" stop-opacity="0"/></radialGradient>
    <linearGradient id="pnBeam" x2=".46" y2="1"><stop offset="0" stop-color="#d2fbff" stop-opacity=".6"/><stop offset="1" stop-color="#396bff" stop-opacity="0"/></linearGradient>
    <pattern id="pnStand" width="58" height="17" patternUnits="userSpaceOnUse">
     <rect width="58" height="17" fill="#081746"/>
     <path stroke="#325fc7" stroke-dasharray="2 1 5 8 1 1 3 5" stroke-width="3" d="M0 3h58m-71 8h71"/>
     <path stroke="#688bd4" stroke-dasharray="1 6 3 7 5 5 2 9" stroke-width="2" d="M1 7h57M-9 15h67"/>
     <path stroke="#fff0dc" stroke-dasharray="2 21 1 10 2 9" stroke-width="1.5" d="M8 3h50M0 12h58"/>
     <path stroke="#cf486c" stroke-dasharray="4 28 2 30" stroke-width="2" d="M13 7h45M39 15h19"/>
    </pattern>
    <pattern id="pnBulbs" width="10" height="10" patternUnits="userSpaceOnUse"><rect x="1" y="1" width="8" height="8" rx="2" fill="white"/></pattern>
   </defs>
   <path fill="url(#pnSky)" d="M0 0h1200v400H0z"/>
   <g fill="none" stroke="#5fd4ff" opacity=".4">
    <path d="M812 0 433 303 922 0m55 0L515 333 1100 0m48 0L643 289 1200 17"/>
    <path stroke-width="5" d="M599 217 937 0M1012 0 738 169"/>
   </g>
   <path fill="#071335" d="M0 85Q839 345 1200 52v290H0Z"/>
   <path fill="url(#pnStand)" d="M0 131Q787 329 1200 103v218H0Z"/>
   <path fill="none" stroke="#2d54a1" stroke-width="9" d="M0 108Q837 367 1200 75"/>
   <path fill="none" stroke="#a9d8ff" stroke-width="2" d="M0 104Q837 363 1200 71"/>
   <path fill="none" stroke="#041945" stroke-width="16" d="M0 204Q710 346 1200 181"/>
   <path fill="none" stroke="#1e7fff" stroke-width="6" d="M0 201Q710 343 1200 178"/>
   <path fill="none" stroke="#bdeaff" stroke-width="3" stroke-dasharray="46 7 8 7" d="M0 200Q710 342 1200 177"/>
   <path fill="#0b46bd" d="M0 308Q627 322 1200 301v30H0Z"/>
   <path fill="none" stroke="#b1e0ff" stroke-width="5" stroke-dasharray="18 3 5 24" d="M0 312Q627 326 1200 305"/>
   <path fill="url(#pnField)" d="M0 314Q627 328 1200 310v90H0Z"/>
   <path fill="#83e8ae" opacity=".18" d="m364 318 70 1-396 81H0v-25Zm168 2 69 1-153 79H225Zm153 0h81l171 80H721Zm161-2 60-2 294 55v29h-45Z"/>
   <path stroke="#cef8f1" opacity=".65" fill="none" stroke-width="2" d="m117 400 381-74 702-7M706 324l64 76M0 338Q590 309 1200 333"/>
   <ellipse cx="729" cy="349" rx="155" ry="14" fill="none" stroke="#bff6fb" stroke-width="2" opacity=".76"/>
   ${[[194,116,11],[499,173,3],[753,169,-7],[1102,100,-25]].map(([x,y,a])=>`
    <g transform="translate(${x} ${y}) rotate(${a})">
      <path d="M-72 6-238 267 211 248 69 4Z" fill="url(#pnBeam)" opacity=".61"/>
      <path d="M-43 3-124 252 -36 246 0 3ZM36 3 93 231 134 254 63 4Z" fill="url(#pnBeam)" opacity=".4"/>
      <ellipse rx="246" ry="185" fill="url(#pnLamp)"/>
      <rect x="-77" y="-13" width="154" height="26" fill="#b9f8ff" opacity=".39"/>
      <rect x="-70" y="-10" width="140" height="20" fill="url(#pnBulbs)"/>
      <path fill="#fff" opacity=".87" d="M-220 0-2-2 0-45 2-2 210 0 2 2 0 41-2 2Z"/>
    </g>`).join('')}
   <path fill="#154aff" opacity=".18" d="M0 0h1200v400H0z"/>
  </svg>`;
};

// Original kit, with the current centre-forward's number. Keep it separate
// from the backdrop so a narrow viewport can move the shirt, not the copy.
window.matchShirt=function matchShirt(number){
  const n=Number.isSafeInteger(number)?number:9;
  return `<svg xmlns:xlink="http://www.w3.org/1999/xlink" class="match-shirt" viewBox="0 0 440 440" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
   <defs>
    <linearGradient id="pnBody" x1="0" y1=".35" x2="1" y2=".61">
     <stop offset="0" stop-color="#051864"/><stop offset=".07" stop-color="#134cff"/><stop offset=".19" stop-color="#071b8e"/>
     <stop offset=".34" stop-color="#155aff"/><stop offset=".51" stop-color="#1b65ff"/><stop offset=".67" stop-color="#0b40e5"/>
     <stop offset=".79" stop-color="#08229e"/><stop offset=".85" stop-color="#092fc7"/><stop offset="1" stop-color="#07175c"/>
    </linearGradient>
    <linearGradient id="pnSilk" x1=".28" y1="0" x2=".57" y2="1">
     <stop offset="0" stop-color="#95fcff" stop-opacity=".94"/><stop offset=".085" stop-color="#4997ff" stop-opacity=".44"/>
     <stop offset=".24" stop-color="#346bff" stop-opacity="0"/><stop offset=".74" stop-color="#030c5d" stop-opacity=".07"/>
     <stop offset="1" stop-color="#000d48" stop-opacity=".77"/>
    </linearGradient>
    <pattern id="pnKnit" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="skewX(-10)">
     <path fill="#fff" opacity=".14" d="M0 1h1.4v2H0zM4 4h1v2H4Z"/>
    </pattern>
    <path id="pnKitOutline" d="M173 22Q217 16 263 23L337 45Q369 52 385 98L424 173Q390 202 349 210L333 183Q327 202 331 244L329 281L336 301L333 331L347 404Q306 421 249 413T95 407L102 363L99 338L107 312L105 252L110 192L106 172L89 202Q53 195 14 168L54 87Q65 58 104 44Z"/>
    <clipPath id="pnCut"><use xlink:href="#pnKitOutline"/></clipPath>
   </defs>
   <g transform="rotate(8 220 215)">
    <use xlink:href="#pnKitOutline" fill="url(#pnBody)" stroke="#6ebfff" stroke-width="2"/>
    <g clip-path="url(#pnCut)">
     <path fill="none" stroke="#67eaff" stroke-width="10" opacity=".1" d="M58 122 215 76 386 119M60 138 215 92 386 135M67 318 238 279 409 322M67 334 238 295 409 338M67 350 238 311 409 354"/>
     <path fill="#071256" opacity=".57" d="M75 56Q121 93 105 177L74 223 104 220 128 307 117 192Q143 102 75 56ZM363 63Q326 92 320 169L311 270 344 172 366 254 376 211 346 141ZM117 235Q147 310 186 339L134 315 185 399 109 333ZM337 248 283 331 334 299 251 386 357 339Z"/>
     <path fill="#53a4ff" opacity=".48" d="M62 75 21 167 37 170ZM90 70 123 117 102 98ZM349 85 361 60 410 164 385 136ZM124 176 172 338 129 256ZM299 82 341 52 295 105ZM109 304Q149 344 208 347L148 332ZM331 300 267 358 315 331ZM104 367 190 363 159 357Z"/>
     <path fill="url(#pnSilk)" d="M0 0h440v440H0z"/>
     <path fill="#fff" d="M21 115Q71 154 115 156L102 191Q55 187 5 147ZM336 161Q386 152 411 120L435 151Q402 185 343 195Z"/>
     <path fill="#ff2844" d="M17 129Q47 159 106 169L100 181Q53 177 10 141ZM337 174Q397 163 420 132L428 143Q399 175 340 186Z"/>
     <path fill="#fff" d="m65 65 106-44 7 11L73 66Zm202-46 102 44-19 1-92-35Z"/>
     <path fill="url(#pnKnit)" d="M0 0h440v440H0z"/>
     <path stroke="#89d8ff" fill="none" opacity=".8" d="M75 59Q144 116 110 191M361 57Q306 114 333 187M92 395Q164 393 239 402T346 393"/>
    </g>
    <path fill="#061863" stroke="#8bd5ff" stroke-width="2" d="M163 24Q216 10 273 24Q222 85 163 24Z"/>
    <path stroke="#f2fbff" fill="none" stroke-width="9" d="M164 24Q219 69 272 24"/>
    <path stroke="#ff344e" fill="none" stroke-width="5" d="M161 28Q220 77 275 28"/>
    <g text-anchor="middle" fill="#f0fbff" font-family="Arial,DejaVu Sans,sans-serif" font-weight="900">
     <text x="221" y="104" letter-spacing="3" font-size="21">YOKOHAMA</text>
     <text x="220" y="242" transform="translate(49 -10) scale(.78 1.25)" font-size="${n>99?104:n>9?134:176}" stroke="#081884" stroke-width="4" paint-order="stroke">${n}</text>
    </g>
   </g>
  </svg>`;
};
