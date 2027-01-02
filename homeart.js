// Original match poster. SVG keeps the linework sharp in the phone crop,
// in the standalone page, and on stadium-sized displays.
window.HomeArt=(()=>{
  'use strict';
  const svg=(box,art,cls='')=>`<svg class="${cls}" viewBox="0 0 ${box}" aria-hidden="true" focusable="false">${art}</svg>`;
  const path=(color,d,extra='')=>`<path fill="${color}" d="${d}" ${extra}/>`;
  const linear=(name,angle,stops)=>`<linearGradient id="pn-${name}" x2="${angle[0]}" y2="${angle[1]}">${stops.map(([pos,c])=>`<stop offset="${pos}" stop-color="${c}"/>`).join('')}</linearGradient>`;
  const ink='#020d26',mid='#0838af',white='#fffefd';
  function captain(number=9){
    return svg('676 600',`<defs>
      ${linear('skin',[.83,.45],[[0,'#ffebcc'],[.24,'#f9ae7b'],[.54,'#c96651'],[.83,'#733953'],[1,'#462952']])}
      ${linear('strand',[.5,1],[[0,'#274275'],[.4,'#0f2146'],[1,'#030d25']])}
      ${linear('shirt',[.91,.31],[[0,'#94ffff'],[.14,'#2ccfff'],[.38,'#0e63ed'],[.66,'#1342cc'],[.87,'#092793'],[1,'#030e37']])}
      ${linear('sleeve',[.88,.6],[[0,'#46c4ff'],[.28,'#1274ff'],[.63,'#2245d9'],[.84,'#112b99'],[1,'#050e3e']])}
      ${linear('print',[.38,1],[[0,'#cdffff'],[.38,white],[.74,'#e0f3ff'],[1,'#749dfa']])}
      ${linear('band',[1,.2],[[0,'#ffce9f'],[.19,'#ff5c54'],[.62,'#e91639'],[1,'#7d1339']])}
      <pattern id="pn-stitch" width="6" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(-18)"><path d="M1 0v2m3 1v2" stroke="#020939" stroke-width="1.5"/></pattern>
      <pattern id="pn-chevron" width="38" height="84" patternUnits="userSpaceOnUse" patternTransform="rotate(-12)"><path fill="#01196d" d="M0 0l18 14L36 0v54L18 76 0 54Z"/></pattern>
      <path id="pn-body" d="M215 218Q282 199 355 194L408 210 451 216Q530 236 547 263L570 315 554 382 518 435 512 472 506 483 514 513 508 539 517 560 516 587 538 615H185L214 538 208 517 222 473 184 408 163 328 179 251Z"/>
      <path id="pn-left" d="M220 219C159 223 138 263 113 307L98 348 85 363 83 383 68 402 58 432Q137 481 211 484L222 444 230 414 253 349C257 303 260 254 220 219Z"/>
    </defs>
    <!-- Throw of the far arm, beyond the rib cage. -->
    ${path('url(#pn-skin)','M515 381L589 378 596 445Q591 482 627 540L664 600H534L496 470Z')}
    ${path('#512241','M534 409L596 428 592 457 563 450 583 481 558 464 605 602H504Z')}
    ${path('#ffb377','M591 418L605 495 642 559 634 558 600 504Z')}
    ${path('url(#pn-sleeve)','M470 226Q545 228 562 283L586 324 584 345 606 408Q574 434 516 432L486 377Z')}
    ${path('#052173','M551 291L578 335 548 312 581 368 551 350 570 393 540 378 506 417 495 250Z')}
    ${path('#859ad9','M515 421Q573 417 601 395L604 403Q570 429 518 429Z')}
    ${path('#f84751','M517 430Q576 423 605 404L608 412Q569 436 515 437Z')}
    ${path('#ffad75','M508 234Q553 243 562 283L588 323 587 342 610 409 603 408 579 343 581 325 554 286Q543 245 508 234')}
    <!-- Turned head, nape, ear and profile. -->
    ${path('url(#pn-skin)','M227 151L315 99 344 124Q323 158 350 191L384 208 315 238 238 256 217 226 230 195Z')}
    ${path('#3d2340','M221 190L297 118 338 122 332 159 341 177 322 169 314 146Q292 185 218 220Z')}
    ${path('#8f3d46','M238 231Q290 192 301 169L292 194 340 184 324 205Z')}
    ${path('#ffbd83','M325 148L344 175 362 197 349 195 337 178Z')}
    ${path('url(#pn-skin)','M186 68L255 42 305 74 282 150 268 164 255 183Q230 202 201 212L188 207Q184 202 186 193L179 185 181 181 175 178 177 167 164 163 163 158 180 130 178 108Z')}
    ${path('#ffddb0','M182 96L204 103 194 122 196 134 208 140 194 154 185 149 190 159 170 157 186 130 182 122Z')}
    ${path('#ffd18f','M176 168L190 167 197 172 182 174 178 173M184 184L202 183 193 192 199 204 215 205 201 210 190 205Z')}
    ${path('#c86a54','M209 114L244 105 248 147 228 160 208 182 212 153 197 148 222 137Z')}
    ${path('#8c3943','M183 102L214 86 243 103 261 143 244 164 244 147 221 145 225 126 212 105 204 118 197 110 184 117Z')}
    ${path('#532538','M180 117L190 120 217 113 197 124 185 125 181 122Z M185 130L211 126 202 130 187 132Z M181 163L193 158 189 164Z M178 178L205 173 199 177 182 181Z M191 188L204 184 198 189Z')}
    ${path('#160e21','M181 114L191 117 218 110 203 119 191 122 182 119Z M186 127L203 126 199 129 190 129 194 134 188 133Z')}
    ${path('#fffbe9','M194 130L202 129 195 132ZM202 145L226 135 214 144ZM177 110L183 117 184 132 167 158 177 164 164 163 161 158 177 129ZM175 169L175 177 180 176 178 184 184 192 185 202 190 210 201 214 213 207 199 210 188 202 187 191 182 184 183 179 178 176Z')}
    ${path('#582538','M198 213L246 187 268 158 260 185 231 201 219 205Z')}
    ${path('url(#pn-strand)','M178 101L151 110 173 87 146 92 173 69 154 67 190 50 180 43 210 38 191 26 237 30 225 19 270 25 295 8 290 23 328 20 314 28Q346 32 355 54L372 43 366 67 390 76 370 80 375 111 361 101 359 123 371 146 349 136 354 161 338 151 339 169 307 147 293 144 276 161 271 134 255 121 246 142 235 131 231 113 211 98 196 112 198 98 168 121Z')}
    ${path(ink,'M183 96L218 63 211 82 249 59 235 79 262 74 244 90 265 105 259 88 278 95 293 70 296 96 330 82 306 74 337 67 360 87 351 86 373 112 356 105 364 127 343 117 352 157 332 140 333 158 307 144 299 149 280 166 276 136 260 122 250 139 246 129 242 151 234 139 232 117 218 110 218 98 205 103 215 88 186 111 193 93 174 111Z')}
    ${path('#395589','M166 93L194 60 187 76 227 52 214 68 203 70ZM206 48L259 33 250 44 294 23 285 35 317 30 282 49 287 43 249 55 255 47ZM308 50Q353 33 358 70L344 57 345 67 328 55 338 55ZM218 84L247 60 241 69Z')}
    ${path('#86e6fa','M148 92L171 70 194 61 176 72ZM157 66L192 48 181 42 212 36 192 25 239 30 223 17 267 24 296 7 290 19 313 13 278 30 270 27 242 27 248 32 205 30 221 38 194 45 205 48 177 62 191 61ZM173 90L208 65 191 80 204 75 163 108ZM219 54L269 35 239 50ZM269 59L301 38 289 50Z')}
    ${path('#e8765b','M323 31Q348 33 355 54L375 42 368 64 394 75 371 81 377 109 368 104 362 82 368 75 358 64 366 54 354 60 340 42ZM358 115L373 147 349 134 363 139ZM330 142L353 157 349 146 359 165Z')}
    ${path('#ef8e62','M256 136Q251 113 266 111Q285 110 280 132L269 153 259 156 254 147Z')}
    ${path('#8d3943','M261 136Q255 117 270 118L277 124 272 138 268 128 264 126 267 143 261 148 257 141Z')}
    ${path('#ffe5bc','M257 131Q249 109 268 110L277 114 263 116 259 122Z M255 143L262 152 272 146 263 157 257 155Z')}
    <path d="M185 141l-2 8m20 5-2 8m19-43 3-8m76 49 2 9m-23 17-7 6m21-12-2 5M147 81l34-24m-4-9 41-11m83-13 37-5m-12 7 20 9" stroke="#d5fbff" fill="none" opacity=".86" stroke-linecap="round" stroke-width="2"/>
    <!-- Shirt. Light follows the two banks of lamps around the ground. -->
    <use href="#pn-body" fill="url(#pn-shirt)"/>
    <use href="#pn-body" fill="url(#pn-chevron)" opacity=".16"/>
    ${path('#002775','M220 231L357 204 277 240 231 248 262 300 254 330 272 384 263 424 270 484 224 541 209 531 216 474 186 396Z')}
    ${path('#267fff','M263 248Q353 201 425 222L389 223 307 247 283 296 276 263 266 276ZM251 426L294 453 261 401ZM231 554L313 505 445 458 329 499Z')}
    ${path('#051b62','M516 247L489 268 505 279 482 298 513 288 486 359 499 351 477 432 459 444 487 439 457 484 505 457 514 485 483 499 512 491 503 550 517 588 527 613 189 617 216 579 332 552 377 525 318 545 473 488 442 518 501 478 475 409 493 323Z')}
    ${path('#040f38','M531 266L550 318 553 357 525 432 507 470 474 498 500 442 474 473 516 380 512 341 524 304 502 321ZM206 582L345 533 303 561 495 501 436 545 505 528 378 570 521 555 528 615 179 611Z')}
    ${path('#0e56e5','M239 545L353 494 457 473 353 505 290 537 331 533 209 559ZM208 586L312 553 276 579 380 549 308 581 438 561 348 597 245 616Z')}
    ${path('#51c5ff','M228 251L239 225 290 211 269 217 323 218 268 233ZM235 494L270 453 257 485 285 469 210 524ZM204 557L260 534 236 555 309 518 290 540 222 562Z')}
    ${path('#1d6efe','M339 224L400 204 426 209 496 226 458 225 475 231 391 218 353 236Z')}
    ${path('#c4faff','M214 219L260 199 357 192 409 208 395 213 343 204 255 216 233 232ZM280 235L336 216 317 226 282 239Z')}
    ${path('#ff906c','M408 209L457 215 505 228 526 242 483 229Z')}
    ${path('#051545','M214 210L264 204 320 184 350 178 376 199 338 209 278 218 220 228Z')}
    ${path('#fcfff9','M216 202Q262 198 303 185L348 175 362 183 297 195 246 212 218 213Z')}
    ${path('#fe3e48','M218 213L246 212 297 195 362 183 369 190 300 201 245 218 218 220Z')}
    <path d="M364 197Q425 194 505 235L469 228 419 218 377 213 334 217Z" fill="#76bfff" opacity=".6"/>
    <g transform="matrix(1.06 -.17 .045 1 301 286)">
      ${number===9?`
      <path stroke="#001545" stroke-width="9" opacity=".5" fill="none" d="M0 30L25 0H115L141 27V178L117 206H24L1 181V154H40V167H101V121L79 136H24L0 110Z"/>
      <path fill="url(#pn-print)" fill-rule="evenodd" d="M0 27L25 0H115L141 27V178L117 206H24L1 181V154H40V168H101V121L79 136H24L0 110ZM40 36V98H91L101 88V36Z"/>
      <path d="M7 31 29 7H111L134 31V174L113 199H27L9 179M10 102L29 129H78L99 113" fill="none" stroke="#216cd9" stroke-width="2.5" opacity=".46"/>
      <path fill="#1542ae" d="M66 178H81V186L73 192 66 186Z"/>
      <path fill="#fff" d="M68 185L79 180V183L68 188Z"/>
      `:`<text x="70" y="201" text-anchor="middle" textLength="${number>9?204:131}" lengthAdjust="spacingAndGlyphs"
        font-size="270" font-family="Arial, sans-serif" font-weight="1000" fill="url(#pn-print)"
        stroke="#0f3180" stroke-width="8" paint-order="stroke">${number}</text>`}
    </g>
    ${path('#061c68','M253 285L373 322 264 305 287 374 251 338ZM474 262L450 362 459 283ZM428 367L330 420 379 390ZM258 479L458 438 333 482 375 459 294 493Z','opacity=".32"')}
    <use href="#pn-body" fill="url(#pn-stitch)" opacity=".14"/>
    <!-- Near arm and armband -->
    ${path('url(#pn-skin)','M81 395L203 450 157 545 146 613H4L45 517Z')}
    ${path('#88384b','M90 435L195 474 175 536 162 605H60L123 529 110 532 123 504 85 472Z')}
    ${path('#ffd297','M88 446L55 516 43 573 18 613H0L46 503 66 438Z')}
    ${path(ink,'M192 465L176 550 196 581 168 604 122 604 156 518 134 547 154 470Z')}
    <use href="#pn-left" fill="url(#pn-sleeve)"/>
    <use href="#pn-left" fill="url(#pn-stitch)" opacity=".24"/>
    ${path('#b5fbff','M77 388L87 360 99 346 112 304 153 245 175 228 218 217 233 230 187 235 163 250 134 291 120 324 113 344Z')}
    ${path('#40baff','M109 341L134 287 165 247 205 232 179 252 233 234 151 275 178 267 140 297 167 290 122 330 170 307Z')}
    ${path(mid,'M130 330L219 266 165 314 217 295 168 334 225 325 205 357 224 363 196 399Z')}
    ${path('#041451','M227 226Q265 252 259 347L233 424 209 485 171 476 181 413 150 351 188 377 211 377 174 366 217 367 181 351 223 358 247 285 246 307Q246 258 227 226Z')}
    ${path('#052166','M86 374Q144 404 231 410L206 496Q123 483 54 439Z')}
    ${path('url(#pn-band)','M100 340Q144 380 239 383L221 439Q124 423 78 390Z')}
    ${path('#fff6e9','M148 370Q159 375 189 381L186 393 161 386 156 400 180 407 176 418 140 406 136 398 143 376Z')}
    ${path('#d42e4a','M62 416Q124 457 215 467L212 477Q119 467 59 428Z')}
    ${path('url(#pn-print)','M58 426Q129 468 214 477L209 490Q114 475 54 439Z')}
    ${path('#b4faff','M88 361L103 338 100 362 79 402 59 434 53 438 63 409Z')}
    <g fill="none" stroke-width="1.6" stroke-linecap="round">
      <path d="M104 334Q170 370 238 373M94 337Q140 367 219 376M148 256Q183 218 234 222M84 398Q128 434 218 443" stroke="#cefbff" opacity=".6"/>
      <path d="M278 249L356 224 417 221 473 232M259 414L282 449M231 535L305 502M476 271L450 329" stroke="#9cdfff" opacity=".34"/>
    </g>`,'pn-captain');
  }
  // Night game. Three tiers of seats and a line of lamps recede into the bowl.
  function ground(){
    const bank=(x,y,angle,s)=>`<g transform="translate(${x} ${y}) rotate(${angle}) scale(${s})">
      <path fill="url(#pn-bulb)" d="M0 0H175V29H0Z"/><ellipse cx="85" cy="15" rx="280" ry="108" fill="url(#pn-halo)"/>
      <path d="M-145 18H255" stroke="#a7ffff" opacity=".8"/></g>`;
    return svg('1300 600',`<defs>
      ${linear('bowl',[.15,1],[[0,'#06152f'],[.4,'#124293'],[.72,'#0087b6'],[1,'#0d2443']])}
      <radialGradient id="pn-halo"><stop stop-color="#fff"/><stop offset=".19" stop-color="#c3ffff" stop-opacity=".78"/><stop offset=".45" stop-color="#34c4fd" stop-opacity=".46"/><stop offset="1" stop-color="#2873ff" stop-opacity="0"/></radialGradient>
      <pattern id="pn-bulb" width="11" height="10" patternUnits="userSpaceOnUse"><circle cx="5" cy="4" r="4" fill="white"/></pattern>
      <pattern id="pn-stands" width="72" height="45" patternUnits="userSpaceOnUse" patternTransform="skewY(-12)"><path d="M0 2H72M0 10H72M0 18H72M0 26H72M0 34H72M0 42H72" stroke="#60aaff" stroke-width="4" opacity=".4" stroke-dasharray="3 3 2 4 3 4"/>
      <path d="M3 6h22m7-5h22m2 10h12m-39 7h35M1 24h28m9 6h15m12 6h8M5 41h34" stroke="#defdff" stroke-dasharray="2 4 3 7" stroke-width="3" opacity=".75"/></pattern>
      <pattern id="pn-ink" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(-30)"><circle cx="3" cy="3" r="1.7" fill="#4cdcff"/></pattern>
    </defs>
    <path fill="url(#pn-bowl)" d="M0 0H1300V600H0Z"/>
    <path fill="#2095ff" opacity=".17" d="M317 600L835 0H906L411 600ZM551 600L1000 0H1226L687 600Z"/>
    <path fill="url(#pn-ink)" opacity=".32" d="M234 0H864L532 314 172 429ZM959 156L1163 0H1300V280L1210 382Z"/>
    <path fill="#071d4d" d="M0 98Q581 583 1300 117V600H0Z"/>
    <path d="M0 134Q581 626 1300 153V542H0Z" fill="url(#pn-stands)"/>
    <g fill="none">
      <path stroke="#031334" stroke-width="29" d="M0 104Q581 579 1300 116M0 272Q600 615 1300 292M0 392Q600 613 1300 401"/>
      <path stroke="#5beaff" stroke-width="3" d="M0 109Q581 584 1300 121M0 264Q600 607 1300 284M0 384Q600 605 1300 393"/>
      <path stroke="#3679dd" stroke-width="8" d="M0 279Q600 622 1300 299M0 397Q600 618 1300 406" stroke-dasharray="59 3 44 3"/>
      <path stroke="#497cbe" stroke-width="2" d="M0 36Q581 551 1300 28M148 146L150 220M240 208L244 264M324 244L330 299M514 284L516 345M1080 169L1087 240M1196 92L1210 175"/>
    </g>
    ${bank(159,183,21,.7)+bank(366,259,11,.6)+bank(539,274,2,.64)+bank(1060,194,-26,1.1)+bank(1250,94,-31,.98)}
    <path fill="#c4fcff" opacity=".08" d="M1060 220L492 600H774L1223 119ZM402 275L577 600H845L475 287Z"/>
    <g fill="#69fdec"><path d="M391 481L732 208 695 249ZM544 338L803 112H822ZM997 361L1300 122V149ZM1077 335L1300 182V188Z"/></g>
    <path d="M454 558L835 256 646 450Z M919 560L1300 300V330Z" fill="#ff304d"/>
    <path d="M591 392L748 260M440 473L774 220M989 392L1220 215" stroke="#fff" stroke-width="2" opacity=".76"/>
    `,'pn-ground');
  }
  // Condensed lettering drawn as paths to avoid any font download or reflow.
  function title(){
    const k='M0 0H23V39L43 0H69L43 46 69 100H42L26 65 23 71V100H0Z';
    const f='M0 0H59V21H24V43H53V63H24V100H0Z';
    const letters=[[0,k],[74,'M0 0H24V100H0Z'],[105,'M0 12L12 0H52L64 12V39H40V21H24V79H40V60H64V88L52 100H12L0 88Z'],[176,k],
      [270,'M0 12L12 0H55L67 12V88L55 100H12L0 88ZM24 21V79H43V21Z'],[344,f],[409,f]];
    return svg('489 100','<g fill="currentColor" fill-rule="evenodd" transform="translate(20 0) skewX(-11)">'+
      letters.map(([x,d])=>path('currentColor',d,'transform="translate('+x+')"')).join('')+'</g>','kick-type');
  }
  function ball(){
    return svg('232 184',`<defs>
      <radialGradient id="pn-panel" cx=".31" cy=".23" r=".8"><stop stop-color="#fff"/><stop offset=".5" stop-color="#dcf6ff"/><stop offset=".85" stop-color="#719de4"/><stop offset="1" stop-color="#315cbc"/></radialGradient>
      <clipPath id="pn-cut"><circle cx="124" cy="93" r="84"/></clipPath>
      </defs>
      <g transform="rotate(-16 124 93)">
      <circle cx="124" cy="93" r="84" fill="url(#pn-panel)"/>
      <g clip-path="url(#pn-cut)">
        <path d="M40 60L68 53 92 68 89 110 61 125 37 117M68 53L82 22 116 18 131 40 119 61M131 40L168 38 189 58 181 89 145 95M181 89L201 117 181 151 149 139 139 111M149 139L128 169 96 165 83 144 102 112M202 49L189 58M164 38L164 12M85 144L61 125" fill="none" stroke="#516994" stroke-width="1.7"/>
        <path fill="#071c51" d="M82 66L120 52 152 80 132 118 91 111ZM168 30L195 45 213 79 189 66ZM40 51L61 56 49 99 31 100ZM80 13L104 1 133 4 119 21 91 22ZM197 112L214 104 201 144 173 161 181 137ZM77 138L97 162 137 166 112 186 71 164Z"/>
        <path fill="#1159e4" d="M58 78L75 60 73 88 91 125 111 135 100 150 72 130 55 99ZM108 43L141 26 167 37 181 72 154 61 139 40ZM144 119L165 93 187 89 169 132 134 157Z"/>
        <path fill="#00dcc4" d="M54 75L72 62 83 53 77 64 59 88ZM142 126L173 115 129 149ZM138 31L166 30 186 63 160 43Z"/>
        <path fill="#ff4664" d="M110 37L142 22 128 33ZM78 111L101 135 85 128ZM134 156L180 123 173 143Z"/>
        <path fill="#b5f6ff" opacity=".18" d="M50 80L65 25 140 4 181 43 113 43Z"/>
      </g></g>`,'pn-ball');
  }
  return {captain,ground,title,ball};
})();
