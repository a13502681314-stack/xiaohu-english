// 小狐跃过草地，朝下一面旗子出发。
window.FOX_SCENE = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 165" width="100%" style="display:block;height:auto" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="trail-sky" x2="0" y2="1">
      <stop stop-color="#76d8f2"/><stop offset=".62" stop-color="#c7f5e3"/><stop offset="1" stop-color="#fffacf"/>
    </linearGradient>
    <linearGradient id="trail-earth" x2="0" y2="1">
      <stop stop-color="#ae5d3d"/><stop offset=".55" stop-color="#de8650"/><stop offset="1" stop-color="#ffb867"/>
    </linearGradient>
    <linearGradient id="trail-grass" x2="0" y2="1">
      <stop stop-color="#b9ec50"/><stop offset="1" stop-color="#48be5e"/>
    </linearGradient>
    <radialGradient id="trail-fur" cx=".42" cy=".15" r=".83">
      <stop stop-color="#ffba47"/><stop offset=".64" stop-color="#ff8a24"/><stop offset="1" stop-color="#f15b20"/>
    </radialGradient>
    <linearGradient id="trail-gold" x2="0" y2="1">
      <stop stop-color="#fff77b"/><stop offset="1" stop-color="#ffad13"/>
    </linearGradient>
    <g id="trail-star" stroke-linejoin="round">
      <path d="M0-10 3-3 10-2 5 3 6 10 0 7-6 10-5 3-10-2-3-3Z" fill="#e79018" stroke="#fff" stroke-width="5"/>
      <path d="M0-11 3-4 10-3 5 2 6 8 0 5-6 8-5 2-10-3-3-4Z" fill="url(#trail-gold)" stroke="#ffc12d" stroke-width="1.4"/>
      <path d="m-2-4 2-4" stroke="white" stroke-width="2" stroke-linecap="round"/>
    </g>
    <path id="trail-spark" fill="#fff" d="M0-6Q.8-.7 5 0 .8.7 0 6-.8.7-5 0-.8-.7 0-6Z"/>
    <path id="trail-cloud" fill="#fff" d="M0 0C-7-1-6-12 5-12 6-24 19-28 28-21 40-42 68-30 67-13 82-16 89 0 76 0Z"/>
    <g id="trail-isle">
      <path d="M-55 0-50 21Q-48 30-40 32L-9 43Q0 46 10 42L42 31Q49 29 51 20L55 0Z" fill="url(#trail-earth)"/>
      <path d="M-50 21Q-47 33-31 34L-6 44Q4 46 14 41L34 34Q-18 39-50 21Z" fill="#bd6948"/>
      <path d="M-32 16h6m-1 6h9m27 1h5m16-4h6M1 35h5" stroke="#fcb776" stroke-width="3" stroke-linecap="round"/>
      <path d="M-58 0Q-59 12-51 12T-38 10Q-30 18-19 13Q-7 22 3 14Q12 20 21 13Q36 18 41 11Q59 16 58 0Z" fill="#329456"/>
      <path d="M-58-2Q-59 11-49 9L-38 7Q-29 14-19 10Q-9 18 3 11Q13 15 21 10Q34 15 41 8Q59 13 58-2Z" fill="url(#trail-grass)"/>
      <ellipse cy="-2" rx="58" ry="9" fill="#c8f65c"/>
      <ellipse cy="-3" rx="54" ry="6.8" fill="#a6e94b"/>
      <path d="m-49-2 7-1m5 5 9-1m44 1 7-1m17-4 4 1" stroke="#e9ff87" stroke-width="2" stroke-linecap="round"/>
    </g>
    <g id="trail-bloom">
      <path d="M0 0v9M0 9q-6 0-6-5 5 0 6 5M0 9q6-1 6-5-5 0-6 5" fill="#329752" stroke="#329752" stroke-width="1.3"/>
      <path d="M0-2v4M-2 0h4" stroke="white" stroke-linecap="round" stroke-width="4"/>
      <circle r="2" fill="#ffb52e"/>
    </g>
  </defs>
  <path fill="url(#trail-sky)" d="M0 0h360v165H0z"/>
  <g transform="translate(40 32)">
    <circle r="29" fill="#fffbd1" opacity=".23"/>
    <path d="M0-25v5M0 20v5M-25 0h5m40 0h5M-18-18l4 4m28 28 4 4M18-18l-4 4m-28 28-4 4" stroke="#fff9bd" stroke-width="3" stroke-linecap="round"/>
    <circle r="15" fill="#fff18d" stroke="#fffbc8" stroke-width="3"/>
  </g>
  <use href="#trail-cloud" transform="translate(-22 63) scale(.95)"/>
  <use href="#trail-cloud" transform="translate(74 29) scale(.55)" opacity=".82"/>
  <use href="#trail-cloud" transform="translate(277 34) scale(.82)"/>
  <use href="#trail-cloud" transform="translate(336 58) scale(.66)"/>
  <path d="M0 73Q36 62 71 106C119 166 119 90 162 110S211 87 249 92Q298 96 360 62V165H0Z" fill="#91e3c1"/>
  <path d="M0 138Q50 85 104 125T184 136Q213 114 232 121T305 95L360 77V165H0Z" fill="#67cfaa"/>
  <path d="M0 165V94Q6 64 18 76T29 99Q44 92 49 113L101 165Q97 149 117 149 146 136 163 165H201Q207 143 220 149Q228 124 247 137Q256 110 280 125L360 96V165Z" fill="#42b792"/>
  <path d="M5 88l7-5m18 24 6-3m191 47 5-5m23-10 6-4" stroke="#89e2aa" stroke-width="3.5" stroke-linecap="round"/>
  <path d="M67 120Q174-34 292 103" stroke="#fff" stroke-width="3.3" stroke-linecap="round" stroke-dasharray="4 7" fill="none"/>
  <use href="#trail-isle" transform="translate(33 125) scale(1.1)"/>
  <use href="#trail-isle" transform="translate(175 155) scale(.73)"/>
  <use href="#trail-isle" transform="translate(324 108) scale(1.05 1.2)"/>
  <use href="#trail-bloom" transform="translate(20 111) scale(1.25)"/>
  <use href="#trail-bloom" transform="translate(34 115) scale(.86)"/>
  <use href="#trail-bloom" transform="translate(348 93)"/>
  <ellipse cx="326" cy="104" rx="13" ry="2.5" fill="#73c844"/>
  <rect x="317" y="46" width="5" height="58" rx="2.5" fill="#bd6843"/>
  <path d="M319 51v49" stroke="#ffbd69" stroke-width="2"/>
  <path d="M320 50Q327 46 336 50T356 51L350 60 356 69Q347 73 337 69T320 69Z" fill="#f44750"/>
  <path d="M320 50Q327 46 336 50T356 51L350 60Q344 61 336 58T320 57Z" fill="#ff7861"/>
  <circle cx="319.5" cy="45" r="4.8" fill="url(#trail-gold)" stroke="#fff6b7" stroke-width="1.5"/>
  <use href="#trail-spark" transform="translate(335 60) scale(1.2)"/>
  <g stroke-linecap="round" stroke-linejoin="round">
    <!-- Tail, legs, scarf and outstretched paws -->
    <path d="M149 93C119 103 117 73 83 76 93 83 78 111 114 117Q138 121 149 103Z" fill="url(#trail-fur)" stroke="#d95723" stroke-width="1.6"/>
    <path d="M85 77Q99 75 111 83L101 84 110 92 100 92 105 102Q93 99 89 94Z" fill="#fff3da"/>
    <path d="M116 101Q127 110 137 104" fill="none" stroke="#ffad3c" stroke-width="5"/>
    <path d="M150 103Q129 102 127 120C126 129 137 130 140 121L156 115Z" fill="#d96328" stroke="#b94822" stroke-width="1.5"/>
    <path d="M127 119Q134 116 140 122C136 131 125 127 127 119Z" fill="#713829"/>
    <path d="M178 97Q185 110 195 103Q203 97 208 104T202 117Q178 131 165 111Z" fill="#fc7923" stroke="#c94e20" stroke-width="1.7"/>
    <path d="M196 103Q205 96 209 106T201 117Q196 113 196 103Z" fill="#713829"/>
    <path d="M149 78C137 84 132 108 149 116 171 127 188 107 183 86Z" fill="url(#trail-fur)" stroke="#cd4c1a" stroke-width="1.6"/>
    <path d="M161 92Q149 109 165 117Q185 112 181 95Z" fill="#fff3da"/>
    <path d="M146 80Q125 83 111 65L125 64 120 56Q140 67 155 67Z" fill="#128e88"/>
    <path d="M147 84Q132 87 125 96L125 86 116 85Q129 76 147 77Z" fill="#1ac2ae"/>
    <path d="M149 90C136 94 131 88 122 83 112 78 108 88 115 94Q133 111 149 103M185 92Q207 95 219 75C226 65 214 58 209 66L192 76" fill="#ff8b25" stroke="#c94e20" stroke-width="1.5"/>
    <path d="M122 83C112 77 107 89 116 94Q122 94 126 86ZM210 66C217 57 226 67 219 75Q208 75 208 68Z" fill="#713829"/>
    <path d="M145 79Q168 92 191 80L192 89Q167 104 143 89Z" fill="#16bba7" stroke="#087c76" stroke-width="1.7"/>
    <circle cx="178" cy="94" r="5.2" fill="url(#trail-gold)" stroke="#eb8d17" stroke-width="1.5"/>
    <!-- Oversized head -->
    <g transform="rotate(-8 172 57)">
      <path d="M136 51Q125 34 132 16Q135 10 159 32Q173 28 187 33Q207 14 211 20Q216 36 208 53L214 63 208 64 212 68Q197 89 173 89 141 88 128 67L134 64 128 61Z" fill="url(#trail-fur)" stroke="#d5521c" stroke-width="1.8"/>
      <path d="M138 43Q133 34 136 22L151 35ZM196 36 207 26Q210 34 205 44Z" fill="#bd462b"/>
      <path d="M140 41 138 29 148 36ZM198 37 205 32 204 41Z" fill="#ff9876"/>
      <path d="M130 61Q148 55 175 69 196 55 213 63L206 64 210 68Q200 84 175 88 146 87 130 67L136 64Z" fill="#fff6df"/>
      <g fill="#442718">
        <ellipse cx="158" cy="55" rx="4.8" ry="6.3"/>
        <ellipse cx="193" cy="55" rx="4.8" ry="6.3"/>
        <path d="M171 64Q176 61 181 64 181 70 176 70T171 64"/>
        <path d="M169 72Q176 75 184 72 177 87 169 72Z" stroke="#442718" stroke-width="2"/>
      </g>
      <path d="M172 76Q176 74 181 76 177 82 172 76Z" fill="#ff7874"/>
      <g fill="white">
        <circle cx="159.5" cy="53" r="1.8"/><circle cx="194.5" cy="53" r="1.8"/>
        <ellipse cx="175" cy="65" rx="2.2" ry=".9" opacity=".6"/>
      </g>
      <g fill="#ff9c73">
        <ellipse cx="148" cy="65" rx="6" ry="3"/><ellipse cx="201" cy="65" rx="5" ry="3"/>
      </g>
      <path d="M153 46q3-3 6-2m31 0q4-1 6 2" stroke="#c95423" stroke-width="2.3" fill="none"/>
    </g>
    <path d="M101 129H81m24 6H94m-22-17h-8" stroke="white" stroke-width="3"/>
  </g>
  <use href="#trail-star" transform="translate(96 48) rotate(-14) scale(.8)"/>
  <use href="#trail-star" transform="translate(242 29) rotate(13) scale(1.16)"/>
  <use href="#trail-star" transform="translate(287 61) rotate(16) scale(.72)"/>
  <use href="#trail-spark" transform="translate(225 18) scale(.7)"/>
  <use href="#trail-spark" transform="translate(267 37)"/>
  <use href="#trail-spark" transform="translate(227 103)"/>
  <use href="#trail-spark" transform="translate(77 57) scale(.75)"/>
</svg>`;

// 六个单元的风景卡片，各图可独立内联。
window.FOX_MAP_ART = (() => {
  const star = (x, y, scale = 1) => `<path fill="#fffde5" transform="translate(${x} ${y}) scale(${scale})" d="M0-7Q1-1 6 0 1 1 0 7-1 1-6 0-1-1 0-7Z"/>`;
  const eyes = (x, y, d, color = '#42261c') => [x - d, x + d].map(a =>
    `<ellipse cx="${a}" cy="${y}" rx="3.5" ry="4.6" fill="${color}"/><circle cx="${a + 1}" cy="${y - 1.5}" r="1.35" fill="white"/>`).join('');
  const sky = [
    ['#55cde8','#baf6eb','#7ae0c4','#37bf95'],
    ['#ffc172','#fff3b7','#afdf76','#68bf65'],
    ['#54cba5','#defaaa','#8cde68','#34ad70'],
    ['#ff9a9e','#ffe3a8','#c3dc70','#78be66'],
    ['#79beff','#def9ff','#b3b0fe','#807fe6'],
    ['#bc98ee','#ffdfed','#fb9eb5','#ee83a0'],
  ];
  const art = [
    `<g transform="translate(-7 0)">
      <path d="M52 91Q53 59 78 60T104 91Z" fill="#f76c1c" stroke="#c85421" stroke-width="1.7"/>
      <path d="M66 85Q66 65 80 64T96 85Z" fill="#fff8e8"/>
      <path d="M95 71Q116 68 119 49L132 53Q129 78 104 86Z" fill="#ff9428" stroke="#d6571c" stroke-width="1.7"/>
      <g transform="rotate(19 126 49)">
        <path d="M118 57C108 49 113 42 117 44 115 36 124 36 124 39 130 32 133 39 132 42 142 39 138 54 133 57Z" fill="#70392c"/>
        <circle cx="126" cy="49" r="4" fill="#ffb58e"/>
        <path d="M139 35l4-5m-2 11 7-2" stroke="#fff" stroke-width="2.7"/>
      </g>
      <path d="M52 58L49 75Q77 87 106 69L105 56Z" fill="#128b89"/>
      <path d="M46 55Q19 45 18 59L26 58 23 67 48 64" fill="#12b9ac"/>
      <circle cx="83" cy="77" r="4.5" fill="#ffcd47" stroke="#e49226"/>
      <g transform="rotate(-6 74 39)">
        <path d="M40 38Q34 16 40 6Q42 2 61 18Q75 13 89 18Q108 3 110 8Q116 20 108 38L115 48 110 49 113 54Q97 73 75 72T35 52L40 49 34 46Z" fill="#ff8b25" stroke="#ce541d" stroke-width="2"/>
        <path d="M44 29Q40 21 43 13L55 22ZM96 23 107 14Q109 23 104 31Z" fill="#bf4823"/>
        <path d="M46 28 44 19 51 24ZM99 24 105 19 104 28Z" fill="#ffac8e"/>
        <path d="M48 33Q71 13 100 32Q81 6 48 33" fill="#ffad38"/>
        <path d="M36 46Q54 42 76 56 93 44 113 48L108 49 112 54Q75 91 37 52L42 49Z" fill="#fff8e6"/>
        ${eyes(76,41,15)}
        <path d="M57 34q3-3 6-2m25 0q3-1 6 2" stroke="#af4c24" stroke-width="2" fill="none"/>
        <path d="M71 51Q76 48 81 51 76 59 71 51M69 57Q76 60 83 57 76 72 69 57" fill="#41271c"/>
        <path d="M73 61Q76 59 79 61 76 65 73 61" fill="#ff9186"/>
        <ellipse cx="51" cy="50" rx="5" ry="2.5" fill="#ff997c"/><ellipse cx="101" cy="51" rx="5" ry="2.5" fill="#ff997c"/>
      </g>
    </g>`,
    `<path d="M19 76V51M136 76V48" stroke="#9d623a" stroke-width="5"/>
    <path d="M17 16Q11 20 4 44C-2 67 39 66 34 44Q26 12 17 16" fill="#5bb867"/>
    <path d="M127 53Q119 36 137 24Q151 20 155 46T127 53" fill="#399b57"/>
    <path d="M14 28 10 39M134 32l-4 9" stroke="#a7e24e" stroke-width="4"/>
    <ellipse cx="78" cy="76" rx="62" ry="6" fill="#429b54"/>
    <path d="M39 42H124V74H39Z" fill="#ffe2a4" stroke="#bb6638" stroke-width="1.6"/>
    <path d="M40 39H123V51H40Z" fill="#ffc769"/>
    <path d="M105 30V11h13v24" fill="#bf5343"/>
    <rect x="102" y="8" width="19" height="5" rx="2" fill="#f7784d"/>
    <path d="M78 18H116L134 42H77Z" fill="#dc393a" stroke="#ad3831" stroke-width="2"/>
    <path d="M95 24h22M103 32h20" stroke="#ff7852" stroke-width="3"/>
    <path d="M37 74V40L69 10 101 40V74Z" fill="#fff5cd" stroke="#d48b46" stroke-width="1.5"/>
    <path d="M32 42 69 9 106 42" stroke="#a73430" stroke-width="10" fill="none"/>
    <path d="M32 40 69 7 106 40" stroke="#fa5145" stroke-width="8" fill="none"/>
    <path d="M37 34 68 6" stroke="#ff9870" stroke-width="2.5"/>
    <circle cx="69" cy="32" r="7" fill="#5fcada" stroke="#b46739" stroke-width="3"/>
    <path d="M58 74V56C58 40 80 40 80 56V74Z" fill="#19ae9d" stroke="#1d8079" stroke-width="2"/>
    <circle cx="74" cy="61" r="2" fill="#ffdd4b"/>
    <path d="M106 53h13v12h-13Z" fill="#5fcada" stroke="white" stroke-width="2.5"/>
    <path d="M55 85 62 74H78L88 85Z" fill="#ffda88"/>
    <path d="M11 79Q12 67 25 70 40 54 51 73L52 79ZM93 79Q94 68 104 71 116 59 127 71 139 67 142 79Z" fill="#86d54a"/>
    <path d="M26 74h1m10-5h1m74 5h1m8-5h1" stroke="#fff6bb" stroke-width="4"/>`,
    `<g stroke="#218c5d" stroke-width="6"><path d="M18 87 31-4M138 85 126-5M157 74 149 1"/></g>
    <g fill="#218e63"><path d="M24 32Q17 7 0 10 6 28 24 32M24 40Q21 11 52 2 42 27 24 40M132 30Q136 2 151 4 151 21 132 30M130 29Q122 5 99 5 109 26 130 29"/></g>
    <path d="M40 89Q43 59 80 56T120 89" fill="#213241"/>
    <circle cx="49" cy="24" r="15" fill="#253744"/><circle cx="111" cy="24" r="15" fill="#253744"/>
    <ellipse cx="80" cy="45" rx="44" ry="34" fill="#e7ece6" stroke="#283f47" stroke-width="1.6"/>
    <ellipse cx="80" cy="43" rx="43" ry="31" fill="#fffdf3"/>
    <ellipse cx="61" cy="43" rx="11" ry="14" transform="rotate(34 61 43)" fill="#2f3e4b"/>
    <ellipse cx="99" cy="43" rx="11" ry="14" transform="rotate(-34 99 43)" fill="#2f3e4b"/>
    ${eyes(80,42,17,'#101b2b')}
    <ellipse cx="80" cy="54" rx="5" ry="3.5" fill="#213241"/>
    <path d="M73 59Q76 63 80 59Q84 63 87 59" fill="none" stroke="#213241" stroke-width="2"/>
    <ellipse cx="51" cy="56" rx="5" ry="2.8" fill="#ffad9a"/><ellipse cx="109" cy="56" rx="5" ry="2.8" fill="#ffad9a"/>
    <path d="M46 89 92 63" stroke="#4ba22a" stroke-width="5"/>
    <path d="M90 65Q106 55 117 64 108 72 90 65M88 65Q79 70 80 82 91 77 88 65" fill="#79c836"/>
    <ellipse cx="56" cy="80" rx="14" ry="11" fill="#283848"/>
    <path d="M0 85V52Q20 50 26 74L49 85M160 85V49Q140 52 138 71L115 85" fill="#219966"/>`,
    `<path d="M80 80V50" stroke="#297f4f" stroke-width="7"/>
    <path d="M78 78Q44 81 39 54 71 54 78 78M83 78Q89 56 120 55 116 80 83 78" fill="#2a9753"/>
    <path d="M71 73 53 62M90 73 108 62" stroke="#9ada52" stroke-width="2"/>
    ${Array.from({length:8},(_,i)=>`<ellipse transform="rotate(${i*45} 80 37)" cx="80" cy="17" rx="11" ry="14" fill="#ed4e52"/>`).join('')}
    ${Array.from({length:8},(_,i)=>`<ellipse transform="rotate(${i*45} 80 37)" cx="80" cy="16" rx="10" ry="12" fill="#ff735d"/>`).join('')}
    <circle cx="80" cy="37" r="20" fill="#ffdb41" stroke="#f99a25" stroke-width="2"/>
    ${eyes(80,35,8)}
    <path d="M75 43Q80 50 85 43" stroke="#75352a" stroke-width="2" fill="none"/>
    <g transform="rotate(-19 125 28)">
      <ellipse cx="123" cy="18" rx="5" ry="8" fill="#fff9e8"/>
      <ellipse cx="132" cy="20" rx="6" ry="7" fill="#fff9e8"/>
      <ellipse cx="127" cy="29" rx="11" ry="8" fill="#ffde54" stroke="#623e34" stroke-width="2"/>
      <path d="M128 23v12m6-10v8" stroke="#60392d" stroke-width="3"/>
      <circle cx="121" cy="28" r="1.8" fill="#553327"/>
    </g>
    <path d="M139 32q16 0 15 17" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="3 5"/>
    <path d="M17 71V53M32 77V68M136 82V62" stroke="#28774d" stroke-width="3"/>
    <path d="M13 48h8m-4-4v8m115 5h8m-4-4v8" stroke="white" stroke-width="9"/>
    <path d="M17 48h.1M136 57h.1M32 64h.1" stroke="#ffc22b" stroke-width="7"/>`,
    `${['#ff5776','#ff9c37','#ffe247','#65d477','#2eb9e5','#8963de'].map((color,i)=>`<path d="M${20+7*i} 70a${60-7*i} ${60-7*i} 0 0 1 ${120-14*i} 0" fill="none" stroke="${color}" stroke-width="8"/>`).join('')}
    <path d="M-4 85V70Q-1 55 12 59C14 41 43 39 48 58Q66 54 68 70Q85 69 86 85M81 85Q84 70 98 71Q98 56 113 58C120 33 145 38 148 56Q161 54 164 70V85" fill="#fffdf8"/>
    <path d="M-3 84Q28 73 50 81Q75 70 88 83Q119 71 140 78Q158 69 164 74V86H-3Z" fill="#e2ecff"/>
    ${eyes(30,61,8)}${eyes(131,60,8)}
    <path d="M26 67q4 5 8 0m93-1q4 5 8 0" stroke="#614258" stroke-width="2" fill="none"/>
    ${star(80,66,1.4)}`,
    `<ellipse cx="80" cy="76" rx="58" ry="7" fill="#bc5e99"/>
    <ellipse cx="80" cy="73" rx="58" ry="7" fill="#f4fcff"/>
    <path d="M34 39H126V67Q126 75 80 75T34 67Z" fill="#f0a144" stroke="#b75e34" stroke-width="1.5"/>
    <path d="M35 57Q80 68 125 57V63Q80 74 35 63Z" fill="#fff4c5"/>
    <path d="M32 39C32 25 128 25 128 39V49Q121 60 113 49C112 60 99 61 97 51Q88 59 80 52 71 68 61 52 51 59 46 49 33 58 32 46Z" fill="#fff8e9" stroke="#e48870" stroke-width="1.3"/>
    <ellipse cx="80" cy="39" rx="44" ry="8" fill="#ffa1ae"/>
    ${['#36b8ce','#fa5571','#956bdf'].map((color,i)=>`<g transform="translate(${57+i*23} ${i===1?0:4})">
      <rect x="-4" y="17" width="8" height="22" rx="2" fill="${color}"/>
      <path d="M-3 24l6-3m-6 10 6-3" stroke="#fff" stroke-width="2"/>
      <path d="M0 16Q-10 14 0 2 10 14 0 16" fill="#ffb32c" stroke="#ff7e2e" stroke-width="1.3"/>
      <circle cy="12" r="2.4" fill="#fffacc"/>
    </g>`).join('')}
    <path d="M18 38l-5-4m128 10 5-7" stroke="#ffde4a" stroke-width="4"/>
    <path d="M32 15l-4 5m105 3 6-3" stroke="#f14882" stroke-width="4"/>
    <path d="M20 57l-4 2m123-3 5 3" stroke="#57d6d4" stroke-width="4"/>`
  ];
  return art.map((scene,i) => {
    const [top,bottom,hill,ground] = sky[i];
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 84" width="100%" style="display:block;height:auto" aria-hidden="true" focusable="false" stroke-linejoin="round" stroke-linecap="round">
      <defs><linearGradient id="fox-land-${i}" x2="0" y2="1"><stop stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient></defs>
      <path fill="url(#fox-land-${i})" d="M0 0H160V84H0Z"/>
      <path fill="#fff" opacity=".72" d="M0 17Q11 11 16 24Q27 24 27 31H0ZM135 36Q135 26 144 27Q148 16 160 20V36Z"/>
      <path fill="${hill}" d="M0 43Q25 43 60 63T128 54Q150 42 160 47V84H0Z"/>
      <path fill="${ground}" d="M0 65Q24 52 74 68T160 59V84H0Z"/>
      ${scene}${star(15,14,.8)}${star(147,13,.67)}
    </svg>`;
  });
})();
