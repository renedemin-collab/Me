"use strict";
// Sorgenfresser: rotes, gestreiftes Plüschmonster mit Reißverschluss-Mund. Frisst die Sorge des Tages.
window.Sorgenfresser = (() => {
  const teeth = (() => { let d = "M54 121 H186 V129"; for (let i = 0; i < 8; i++) d += " q-8.25 12 -16.5 0"; return d + " Z"; })();
  const stripes = [
    "M58 150 q14 -7 30 -2", "M150 152 q16 -6 34 1", "M66 178 q18 -8 36 -1", "M128 182 q20 -7 40 0",
    "M54 206 q16 -6 30 1", "M100 212 q22 -8 44 -1", "M156 204 q14 -5 30 2", "M84 96 q12 -6 24 -1", "M134 98 q12 -5 24 1",
    "M60 112 q10 -4 18 0", "M162 112 q10 -4 18 0", "M112 160 q12 -5 22 0",
  ];
  const svg = () => `
<svg class="sf" viewBox="0 0 240 270" role="img" aria-label="Sorgenfresser">
  <defs>
    <filter id="sf-fur" x="-15%" y="-15%" width="130%" height="130%">
      <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="4" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="8" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
    <radialGradient id="sf-red" cx="45%" cy="35%" r="75%">
      <stop offset="0" stop-color="#f2333d"/><stop offset=".7" stop-color="#cf1824"/><stop offset="1" stop-color="#9c0c15"/>
    </radialGradient>
    <clipPath id="sf-body"><path d="M68 56 Q120 36 172 56 Q194 72 194 112 L196 208 Q192 240 120 242 Q48 240 44 208 L46 112 Q46 72 68 56 Z"/></clipPath>
  </defs>
  <g class="sf-all">
    <!-- Hörner -->
    <path d="M64 74 C48 46 50 22 60 6 C72 24 86 44 92 64 Z" fill="#141114" filter="url(#sf-fur)"/>
    <path d="M176 74 C192 46 190 22 180 6 C168 24 154 44 148 64 Z" fill="#141114" filter="url(#sf-fur)"/>
    <!-- Füße -->
    <g filter="url(#sf-fur)"><ellipse cx="84" cy="246" rx="34" ry="20" fill="#141114"/><ellipse cx="156" cy="246" rx="34" ry="20" fill="#141114"/></g>
    <ellipse cx="74" cy="252" rx="9" ry="5" fill="#d21a26"/><ellipse cx="92" cy="254" rx="8" ry="4.5" fill="#d21a26"/>
    <ellipse cx="148" cy="254" rx="8" ry="4.5" fill="#d21a26"/><ellipse cx="166" cy="252" rx="9" ry="5" fill="#d21a26"/>
    <!-- Körper -->
    <g class="sf-body">
      <path d="M68 56 Q120 36 172 56 Q194 72 194 112 L196 208 Q192 240 120 242 Q48 240 44 208 L46 112 Q46 72 68 56 Z" fill="url(#sf-red)" filter="url(#sf-fur)"/>
      <g clip-path="url(#sf-body)" stroke="#1a0a0c" stroke-width="5" stroke-linecap="round" fill="none" opacity=".85">
        ${stripes.map(d => `<path d="${d}"/>`).join("")}
      </g>
      <!-- Haarbüschel -->
      <path d="M78 66 Q84 34 98 54 Q104 22 118 48 Q128 18 140 48 Q154 26 160 56 Q166 44 170 66 Q120 52 78 66 Z" fill="#e3202b" filter="url(#sf-fur)"/>
      <!-- Augen -->
      <g class="sf-eyes">
        <circle cx="100" cy="80" r="21" fill="#fbfaf7" stroke="#d9d4cc" stroke-width="2"/>
        <circle cx="140" cy="80" r="21" fill="#fbfaf7" stroke="#d9d4cc" stroke-width="2"/>
        <g class="sf-pupils">
          <circle cx="103" cy="72" r="9.5" fill="#111"/><circle cx="143" cy="72" r="9.5" fill="#111"/>
          <circle cx="106" cy="69" r="2.4" fill="#fff"/><circle cx="146" cy="69" r="2.4" fill="#fff"/>
        </g>
      </g>
      <!-- besorgte Falte -->
      <path class="sf-frown" d="M84 116 Q104 104 120 110 Q138 104 158 118" stroke="#1a0a0c" stroke-width="5" fill="none" stroke-linecap="round"/>
      <!-- Mund -->
      <rect class="sf-mouth" x="56" y="126" width="128" height="58" rx="18" fill="#2a0508"/>
      <ellipse class="sf-tongue" cx="120" cy="176" rx="34" ry="9" fill="#e86a7a"/>
      <path d="${teeth}" fill="#f7f4ee" stroke="#e2ddd3" stroke-width="1.5"/>
      <g class="sf-jaw">
        <line x1="58" y1="131" x2="182" y2="131" stroke="#111" stroke-width="6" stroke-dasharray="3 2"/>
        <rect x="52" y="128" width="9" height="20" rx="3" fill="#2b2b2b" transform="rotate(14 56 130)"/>
        <rect x="54.5" y="138" width="4" height="7" rx="1.5" fill="#888" transform="rotate(14 56 130)"/>
      </g>
    </g>
    <!-- Arme -->
    <g filter="url(#sf-fur)">
      <ellipse class="sf-arm-l" cx="38" cy="166" rx="25" ry="50" fill="#141114" transform="rotate(10 38 166)"/>
      <ellipse class="sf-arm-r" cx="202" cy="166" rx="25" ry="50" fill="#141114" transform="rotate(-10 202 166)"/>
    </g>
    <ellipse cx="30" cy="210" rx="7" ry="5" fill="#d21a26"/><ellipse cx="210" cy="210" rx="7" ry="5" fill="#d21a26"/>
  </g>
</svg>`;

  const wait = ms => new Promise(r => setTimeout(r, ms));
  // Zettel mit dem Text fliegt in den Mund, Mund geht zu, Sorgenfresser kaut
  async function feed(stage, fromEl, text) {
    const sf = stage.querySelector(".sf"), mouth = stage.querySelector(".sf-mouth");
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const note = document.createElement("div");
    note.className = "sf-note"; note.textContent = text.length > 140 ? text.slice(0, 137) + " …" : text;
    document.body.appendChild(note);
    const a = fromEl.getBoundingClientRect();
    Object.assign(note.style, { left: a.left + "px", top: a.top + "px", width: a.width + "px" });
    sf.classList.add("open");
    await wait(reduce ? 50 : 450);
    const m = mouth.getBoundingClientRect(), n = note.getBoundingClientRect();
    const dx = m.left + m.width / 2 - (n.left + n.width / 2), dy = m.top + m.height * .45 - (n.top + n.height / 2);
    await note.animate([
      { transform: "translate(0,0) scale(1) rotate(0)", opacity: 1 },
      { transform: `translate(${dx * .5}px, ${dy * .5 - 40}px) scale(.7) rotate(-8deg)`, opacity: 1, offset: .45 },
      { transform: `translate(${dx}px, ${dy}px) scale(.12) rotate(14deg)`, opacity: .9 },
    ], { duration: reduce ? 10 : 1100, easing: "cubic-bezier(.45,.05,.55,.95)", fill: "forwards" }).finished;
    note.remove();
    sf.classList.remove("open");
    sf.classList.add("chew");
    if (navigator.vibrate) navigator.vibrate([20, 60, 20, 60, 20]);
    await wait(reduce ? 50 : 1300);
    sf.classList.remove("chew");
    sf.classList.add("happy");
    const bubble = document.createElement("div");
    bubble.className = "sf-bubble"; bubble.textContent = "Mampf!";
    stage.appendChild(bubble);
    await wait(1600);
    bubble.remove(); sf.classList.remove("happy");
  }
  return { svg, feed };
})();
