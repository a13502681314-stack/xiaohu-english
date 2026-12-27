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
