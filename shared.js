"use strict";
// Gemeinsame Bausteine für Klienten-Ansicht (client.js) und Coach-Bereich (coach.js).
window.MeShared = (() => {
  const pad = n => String(n).padStart(2, "0");
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const todayDate = () => { const d = new Date(); d.setHours(12, 0, 0, 0); return d; };
  const WD = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
  const MO = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];
  const esc = t => String(t ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  const uid = () => Math.random().toString(36).slice(2, 9);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const dayLabel = d => {
    const diff = Math.round((todayDate() - d) / 864e5);
    if (diff === 0) return "Heute";
    if (diff === 1) return "Gestern";
    return `${WD[d.getDay()]}, ${d.getDate()}. ${MO[d.getMonth()]}`;
  };

  const DEFAULT_RATES = () => [
    { emoji: "😣", label: "miserabel", color: "#6e6a66" },
    { emoji: "😕", label: "naja", color: "#a08f7a" },
    { emoji: "🙂", label: "gut", color: "#d0b070" },
    { emoji: "😄", label: "top", color: "#f2b632" },
  ];
  const THEMES = [
    { id: "savanne", name: "Savanne", bg: "#140e08", ac: "#f0b23a" },
    { id: "ozean", name: "Ozean", bg: "#08131f", ac: "#f4c542" },
    { id: "wald", name: "Wald", bg: "#0b1a12", ac: "#8fd16a" },
    { id: "beere", name: "Beere", bg: "#1c0b18", ac: "#ff7eb6" },
    { id: "himmel", name: "Himmel", bg: "#0d1430", ac: "#7ec8ff" },
    { id: "feuer", name: "Feuer", bg: "#1a0a06", ac: "#ff7a3d" },
    { id: "rose", name: "Rose", bg: "#1a0a0e", ac: "#e8475f" },
    { id: "rosegold", name: "Roségold", bg: "#170d0f", ac: "#f0a080" },
    { id: "oliv", name: "Oliv", bg: "#12140a", ac: "#9aab3c" },
    { id: "ninja", name: "Ninja", bg: "#0e0c0b", ac: "#c4161c" },
  ];

  // Linien-Icons für Kategorien (24er Raster, Strich in currentColor) – wie in der eigenen me-Ansicht
  const ICONS = {
    schlafen: ["Schlafen", '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>'],
    essen: ["Essen", '<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M16 21V3c-2 1.5-3 4-3 7v3h3"/>'],
    bewegen: ["Bewegen", '<circle cx="14" cy="4.5" r="1.8" fill="currentColor" stroke="none"/><path d="M8 21l3-6 3 2v4M10.5 12l1.5-4 3 2.5 3 .5M12 8l-4 1.5-1.5 3.5M11 15l1-3"/>'],
    ruecken: ["Rücken", '<rect x="9" y="2.5" width="6" height="3.2" rx="1.2"/><rect x="8.5" y="7.3" width="7" height="3.2" rx="1.2"/><rect x="8.5" y="12.1" width="7" height="3.2" rx="1.2"/><rect x="9" y="16.9" width="6" height="3.2" rx="1.2"/>'],
    arbeit: ["Arbeit", '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>'],
    familie: ["Zuhause", '<path d="M3 11l9-7 9 7M5 9.5V20h14V9.5"/><path d="M10 20v-5h4v5"/>'],
    herz: ["Herz", '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.1a4.3 4.3 0 0 1 7.5 2.7C19.5 15.4 12 20 12 20z"/>'],
    freunde: ["Menschen", '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.6 2.7-6 6-6s6 2.4 6 6"/><circle cx="17" cy="9" r="2.6"/><path d="M16 14.2c2.9.2 5 2.4 5 5.8"/>'],
    lernen: ["Lernen", '<path d="M12 6c-2-1.5-5-2-8-1.5v14c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5v-14c-3-.5-6 0-8 1.5z"/><path d="M12 6v14"/>'],
    apfel: ["Ernährung", '<path d="M12 8c-1.5-1-5-1.5-6.5 1.5S5 17 7.5 19.5 11 20.5 12 20c1 .5 2 1 4.5-.5S20 12.5 18.5 9.5 13.5 7 12 8z"/><path d="M12 8c0-2 .5-3.5 2-4.5"/>'],
    wasser: ["Trinken", '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>'],
    sport: ["Training", '<path d="M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11"/>'],
    atmen: ["Atmen", '<path d="M3 8h11a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h7"/>'],
    meditation: ["Ruhe", '<circle cx="12" cy="5" r="2"/><path d="M12 8v5M7 11l5 2 5-2M4 19c2.5-2 5-2.5 8-2.5s5.5.5 8 2.5"/>'],
    stimmung: ["Stimmung", '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5c1.8 2 5.2 2 7 0M9 9.5h.01M15 9.5h.01"/>'],
    energie: ["Energie", '<path d="M13 2.5L5 13.5h6l-1 8 8-11h-6z"/>'],
    sonne: ["Sonne", '<circle cx="12" cy="12" r="4"/><path d="M12 2.5V5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>'],
    natur: ["Natur", '<path d="M5 19C5 10 10 5 20 4c-.5 10-5.5 15-14 15z"/><path d="M5 19c3-4 6-7 10-9"/>'],
    gedanken: ["Gedanken", '<path d="M7 18a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 9.5a4.3 4.3 0 0 1-.5 8.5z"/>'],
    ziel: ["Ziel", '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>'],
    zeit: ["Zeit", '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>'],
    geld: ["Geld", '<circle cx="12" cy="12" r="9"/><path d="M15 9c-.5-1.2-1.7-2-3-2-1.7 0-3 1-3 2.5S10.3 12 12 12s3 1 3 2.5-1.3 2.5-3 2.5c-1.3 0-2.5-.8-3-2M12 5.5V7M12 17v1.5"/>'],
    handy: ["Handy", '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>'],
    musik: ["Musik", '<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>'],
    kreativ: ["Kreativ", '<path d="M4 20l1-4.5L15.5 5a2.1 2.1 0 0 1 3 3L8 18.5z"/><path d="M13.5 7l3 3"/>'],
    gesundheit: ["Gesundheit", '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>'],
    schmerz: ["Schmerz", '<rect x="2.6" y="8" width="18.8" height="8" rx="4" transform="rotate(-45 12 12)"/><path d="M10.5 10.5h.01M13.5 13.5h.01M13.5 10.5h.01M10.5 13.5h.01"/>'],
    stern: ["Stern", '<path d="M12 3l2.6 5.6 6.1.6-4.6 4.1 1.3 6L12 16.3 6.6 19.3l1.3-6L3.3 9.2l6.1-.6z"/>'],
  };
  const iconSvg = (id, size = 22) => ICONS[id] ? `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[id][1]}</svg>` : "";
  // Kategorie ohne gewähltes Icon: passendes Icon anhand des Namens, sonst Stern
  const GUESS = [[/schlaf|nacht|müde/i, "schlafen"], [/ess|mahlzeit|frühstück|mittag|abend/i, "essen"], [/ernähr|obst|gemüse/i, "apfel"],
    [/beweg|lauf|spazier|schritt/i, "bewegen"], [/sport|training|kraft|gym/i, "sport"], [/rück|wirbel/i, "ruecken"], [/arbeit|job|büro|beruf/i, "arbeit"],
    [/famil|zuhause|kind|haus/i, "familie"], [/freund|sozial|kontakt|team/i, "freunde"], [/partner|liebe|bezieh/i, "herz"], [/lern|schule|lesen|buch/i, "lernen"],
    [/trink|wasser/i, "wasser"], [/atm/i, "atmen"], [/medit|ruhe|entspann|pause|achtsam/i, "meditation"], [/stimmung|gefühl|laune/i, "stimmung"],
    [/energie|kraft/i, "energie"], [/natur|draußen|wald/i, "natur"], [/gedank|kopf|grübel/i, "gedanken"], [/ziel/i, "ziel"], [/zeit/i, "zeit"],
    [/geld|finanz/i, "geld"], [/handy|bildschirm|medien/i, "handy"], [/musik/i, "musik"], [/kreativ|malen|schreib/i, "kreativ"],
    [/gesund/i, "gesundheit"], [/schmerz|verletz/i, "schmerz"], [/sonne|licht/i, "sonne"]];
  const guessIcon = name => (GUESS.find(([re]) => re.test(name || "")) || [0, "stern"])[1];
  const catIcon = (c, size) => iconSvg(ICONS[c.icon] ? c.icon : guessIcon(c.name), size);
  const CAT_COLORS = ["#7e8fd8", "#e0705a", "#5fb0c9", "#7cc46a", "#e3a54a", "#c77dd6", "#e6c34a"];
  // Motive. fx/fy = Bildpunkt, der auf dem Schirm bei ty (Anteil der Höhe) sitzen soll.
  // zoom = Bildbreite im Verhältnis zur Bildschirmbreite, cover = Bild muss die Höhe ganz füllen.
  const SCENES = [
    { id: "loewe", name: "Löwe", word: "Kraft", theme: "savanne",
      sad: { src: "loewe-traurig.jpg", w: 1054, h: 1492, fx: .42, fy: .7, zoom: 1.15, cover: 0, ty: .34 },
      mid: { src: "loewe-mitte.jpg", w: 1100, h: 1473, fx: .47, fy: .31, zoom: 1, cover: 1, ty: .28 },
      strong: { src: "loewe-stark.jpg", w: 853, h: 1844, fx: .6, fy: .27, zoom: 1, cover: 1, ty: .26 },
      glow: { x: .5, y: .27 }, mane: "loewe-maehne.png" },
    { id: "leuchtturm", name: "Leuchtturm", word: "Leuchtkraft", theme: "ozean",
      sad: { src: "leuchtturm.jpg", w: 852, h: 1846, fx: .507, fy: .295, zoom: 1, cover: 1, ty: .295 },
      strong: { src: "leuchtturm-klar.jpg", w: 852, h: 1846, fx: .507, fy: .295, zoom: 1, cover: 1, ty: .295 },
      glow: { x: .507, y: .295 }, beam: true, blend: true },
    { id: "tanz", name: "Tänzerin", word: "Leichtigkeit", theme: "rosegold", light: .78,
      sad: { src: "tanz-traurig.jpg", w: 1100, h: 1473, fx: 0.5, fy: 0.4, zoom: 1.6, cover: 1, ty: 0.26 },
      mid: { src: "tanz-mitte.jpg", w: 1100, h: 1473, fx: 0.5, fy: 0.33, zoom: 1.6, cover: 1, ty: 0.26 },
      strong: { src: "tanz-stark.jpg", w: 1100, h: 1473, fx: 0.5, fy: 0.33, zoom: 1.6, cover: 1, ty: 0.26 },
      glow: { x: .5, y: .3 }, mane: "tanz-glanz.png", tint: "tanz-farbe.png" },
    { id: "rose", name: "Rose", word: "Blüte", theme: "rose", light: .78,
      sad: { src: "rose-traurig.jpg", w: 1100, h: 1473, fx: 0.5, fy: 0.3, zoom: 1.6, cover: 1, ty: 0.26 },
      strong: { src: "rose-stark.jpg", w: 1100, h: 1473, fx: 0.5, fy: 0.28, zoom: 1.6, cover: 1, ty: 0.26 },
      glow: { x: .5, y: .26 }, mane: "rose-glanz.png", tint: "rose-farbe.png" },
    { id: "schach", name: "Schach", word: "Stärke", theme: "savanne", light: .8,
      sad: { src: "schach-traurig.jpg", w: 1100, h: 1473, fx: 0.5, fy: 0.45, zoom: 1.15, cover: 1, ty: 0.3 },
      mid: { src: "schach-mitte.jpg", w: 1100, h: 1473, fx: 0.5, fy: 0.45, zoom: 1.15, cover: 1, ty: 0.3 },
      strong: { src: "schach-stark.jpg", w: 1100, h: 1473, fx: 0.5, fy: 0.45, zoom: 1.15, cover: 1, ty: 0.3 },
      glow: { x: .5, y: .3 }, mane: "schach-glanz.png", tint: "schach-farbe.png" },
    { id: "ninja", name: "Ninja", word: "Kampfgeist", theme: "ninja", light: .8,
      sad: { src: "ninja-traurig.jpg", w: 1100, h: 1473, fx: 0.5, fy: 0.45, zoom: 1.15, cover: 1, ty: 0.3 },
      mid: { src: "ninja-mitte.jpg", w: 1100, h: 1473, fx: 0.5, fy: 0.42, zoom: 1.15, cover: 1, ty: 0.3 },
      strong: { src: "ninja-stark.jpg", w: 1100, h: 1473, fx: 0.5, fy: 0.4, zoom: 1.15, cover: 1, ty: 0.3 },
      glow: { x: .5, y: .3 }, mane: "ninja-glanz.png", tint: "ninja-farbe.png" },
  ];
  const sceneById = id => SCENES.find(s => s.id === id) || SCENES[0];
  const themeFor = sceneId => { const t = THEMES.find(x => x.id === sceneById(sceneId).theme) || THEMES[0]; return { bg: t.bg, ac: t.ac }; };

  // Farben
  const hex2rgb = h => { const x = parseInt(String(h).slice(1), 16) || 0; return [x >> 16 & 255, x >> 8 & 255, x & 255]; };
  const rgb2hex = a => "#" + a.map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0")).join("");
  const mix = (a, b, t) => rgb2hex(hex2rgb(a).map((v, i) => v + (hex2rgb(b)[i] - v) * t));
  const lum = h => { const [r, g, b] = hex2rgb(h).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
  const onColor = h => lum(h) > .35 ? "#16110b" : "#ffffff";
  const isHex = h => /^#[0-9a-f]{6}$/i.test(h || "");
  function applyTheme(theme, rates) {
    const r = document.documentElement.style, bg = theme.bg, ac = theme.ac;
    const light = lum(bg) > .4;
    r.setProperty("--bg", bg); r.setProperty("--bg-rgb", hex2rgb(bg).join(", "));
    r.setProperty("--ac", ac); r.setProperty("--ac-rgb", hex2rgb(ac).join(", ")); r.setProperty("--on-ac", onColor(ac));
    r.setProperty("--panel", mix(bg, light ? "#000000" : "#ffffff", .07));
    r.setProperty("--panel2", mix(bg, light ? "#000000" : "#ffffff", .13));
    r.setProperty("--fg", light ? "#1c1712" : "#f1ebe3");
    r.setProperty("--fg2", light ? "#463d33" : "#c9bfb2");
    r.setProperty("--fg3", light ? "#6d6357" : "#8f8578");
    r.setProperty("--line", light ? "rgba(0,0,0,.14)" : "rgba(241,235,227,.14)");
    (rates || []).forEach((x, i) => r.setProperty("--r" + i, x.color));
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = bg;
  }

  // Werte: Kategorie (0..3), mit Unterkategorien = Durchschnitt der bewerteten Unterkategorien
  function catVal(e, c) {
    const v = e && e[c.id];
    if (v == null) return null;
    if (typeof v === "number") return v;
    const ids = c.subs && c.subs.length ? c.subs.map(s => s.id) : Object.keys(v);
    const xs = ids.map(id => v[id]).filter(x => typeof x === "number");
    return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
  }
  // Für den Tageswert: Unbewertetes zählt als Mitte (50 %), auch einzelne Unterkategorien.
  const NEUTRAL = 1.5;
  function catScore(e, c) {
    const v = e && e[c.id];
    if (typeof v === "number") return v;
    const obj = v && typeof v === "object" ? v : {};
    if (c.subs && c.subs.length) return c.subs.reduce((a, s) => a + (typeof obj[s.id] === "number" ? obj[s.id] : NEUTRAL), 0) / c.subs.length;
    const xs = Object.values(obj).filter(x => typeof x === "number");
    return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NEUTRAL;
  }
  // Tageswert = Durchschnitt aller Kategorien (unbewertet = 50 %) + Bonus; null nur, wenn am Tag gar nichts eingetragen ist
  // Zusatz zum Tageswert: Tagesabschluss erledigt +10 %, Routinen zusammen +10 % (anteilig je erledigter Routine)
  function dayBonus(e, routines) {
    const list = (routines || []).filter(r => r && r.id && (r.name || "").trim());
    const done = !!(e && e.abschluss && e.abschluss.done);
    const rd = list.filter(r => e && e.routinen && e.routinen[r.id]).length;
    return { done, rd, rn: list.length, bonus: (done ? .1 : 0) + (list.length ? .1 * rd / list.length : 0) };
  }
  function dayScore(e, cats, routines) {
    let s = 0, n = 0;
    for (const c of cats) { s += catScore(e, c); if (catVal(e, c) != null) n++; }
    const b = dayBonus(e, routines);
    const base = cats.length ? s / cats.length / 3 : .5;
    return { n, done: b.done, rd: b.rd, rn: b.rn, bonus: b.bonus, g: n || b.bonus ? Math.min(1, base + b.bonus) : null };
  }
  const rateIdx = v => clamp(Math.round(v), 0, 3);
  function daysBack(n, offset = 0) {
    const t = todayDate(), out = [];
    for (let i = n - 1 + offset; i >= offset; i--) out.push(addDays(t, -i));
    return out;
  }

  // Statistik-Bausteine (days = Objekt iso -> Eintrag)
  function stats(daysObj, cats, rates, range, kraft = "Kraft", routines = []) {
    const g = d => dayScore(daysObj[iso(d)], cats, routines).g;
    const days = daysBack(range), prev = daysBack(range, range);
    const avg = ds => { const v = ds.map(g).filter(x => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
    const a = avg(days), ap = avg(prev);
    const logged = days.filter(d => g(d) != null).length;
    let streak = 0, d = todayDate();
    if (g(d) == null) d = addDays(d, -1);
    while (g(d) != null) { streak++; d = addDays(d, -1); }
    const catStats = (ds, c) => {
      const vals = ds.map(x => catVal(daysObj[iso(x)], c)).filter(v => v != null);
      const dist = [0, 0, 0, 0]; vals.forEach(v => dist[rateIdx(v)]++);
      return { vals, dist, avg: vals.length ? vals.reduce((p, q) => p + q, 0) / vals.length : null };
    };
    const pctTxt = x => x == null ? "–" : `${Math.round(x * 100)} %`;
    let trend = "";
    if (a != null && ap != null) {
      const t = Math.round((a - ap) * 100);
      trend = Math.abs(t) < 3 ? `<span class="muted">gleich wie davor</span>` : t > 0 ? `<span class="trend-up">▲ ${t} % zu davor</span>` : `<span class="trend-down">▼ ${-t} % zu davor</span>`;
    }
    // Balken
    const W = 320, H = 150, top = 8, bottom = 18, h = H - top - bottom, n = days.length, gap = n > 40 ? 1 : 3, bw = (W - gap * (n - 1)) / n;
    let s = "";
    [.5, 1].forEach(y => { const yy = top + h * (1 - y); s += `<line x1="0" x2="${W}" y1="${yy}" y2="${yy}" stroke="currentColor" stroke-opacity=".15" stroke-dasharray="2 3"/>`; });
    days.forEach((dd, i) => {
      const v = g(dd), x = i * (bw + gap);
      if (v != null) {
        const bh = Math.max(3, h * v);
        s += `<rect x="${x.toFixed(1)}" y="${(top + h - bh).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="${Math.min(3, bw / 2).toFixed(1)}" fill="${rates[rateIdx(v * 3)].color}" fill-opacity="${(.45 + .55 * v).toFixed(2)}"><title>${dayLabel(dd)}: ${Math.round(v * 100)} %</title></rect>`;
      } else s += `<rect x="${x.toFixed(1)}" y="${top + h - 2}" width="${bw.toFixed(1)}" height="2" fill="currentColor" fill-opacity=".25"/>`;
    });
    (n <= 7 ? days.map((_, i) => i) : [0, Math.floor(n / 3), Math.floor(2 * n / 3), n - 1]).forEach(i => {
      const dd = days[i], x = i * (bw + gap) + bw / 2;
      s += `<text x="${x.toFixed(1)}" y="${H - 4}" text-anchor="middle">${n <= 7 ? WD[dd.getDay()] : `${dd.getDate()}.${dd.getMonth() + 1}.`}</text>`;
    });
    const chart = `<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" style="color:var(--fg3)">${s}</svg>`;

    const per = cats.map(c => ({ c, s: catStats(days, c), p: catStats(prev, c) }));
    const rated = per.filter(x => x.s.avg != null).sort((x, y) => y.s.avg - x.s.avg);
    const word = v => esc(rates[rateIdx(v)].label);
    const insight = rated.length >= 2 && rated[0].s.avg - rated[rated.length - 1].s.avg >= .5
      ? `<div class="card"><h3>Auf einen Blick</h3><p class="muted" style="margin:0">Am stärksten: <b style="color:var(--ac)">${esc(rated[0].c.name)}</b> · Braucht Kraft: <b style="color:var(--fg)">${esc(rated[rated.length - 1].c.name)}</b></p></div>` : "";
    const subSummary = c => {
      const rows = (c.subs || []).map(sb => {
        const xs = days.map(x => (daysObj[iso(x)] || {})[c.id]).filter(v => v && typeof v === "object" && typeof v[sb.id] === "number").map(v => v[sb.id]);
        if (!xs.length) return "";
        const av = xs.reduce((p, q) => p + q, 0) / xs.length;
        return `<div class="sub-stat"><span>${esc(sb.name)}</span><b style="color:${rates[rateIdx(av)].color}">${word(av)}</b></div>`;
      }).join("");
      return rows ? `<div class="sub-stats">${rows}</div>` : "";
    };
    const felt = days.filter(d => (daysObj[iso(d)] || {}).motto).length;
    const html = `
      <div class="kpis">
        <div class="card kpi"><b class="y">${pctTxt(a)}</b><span>Ø ${kraft}</span></div>
        <div class="card kpi"><b>${logged}<small style="font-size:14px;color:var(--fg3)">/${range}</small></b><span>Tage erfasst</span></div>
        <div class="card kpi"><b>${streak}</b><span>Tage in Folge</span></div>
      </div>
      <div class="card"><h3>${kraft} pro Tag</h3><p class="muted">${trend || "Je höher, desto stärker."}</p>${chart}</div>
      ${felt ? `<div class="card"><h3>Motto gespürt</h3><p class="muted" style="margin:0">An <b style="color:var(--ac)">${felt} von ${range}</b> Tagen bewusst ans Motto gedacht.</p></div>` : ""}
      ${insight}
      ${per.map(({ c, s: cs, p }) => {
        const tot = cs.vals.length;
        return `<div class="card">
          <div class="rubric-row">
            <div class="cat-head" style="margin:0"><div class="cat-ico ${cs.avg != null && cs.avg >= 2 ? "done" : ""}" style="--cc:${esc(c.color)}">${catIcon(c)}</div>
            <div><h3 style="margin:0">${esc(c.name)}</h3><div class="cat-sub">${tot} ${tot === 1 ? "Eintrag" : "Einträge"}${cs.avg != null && p.avg != null ? " · " + (cs.avg - p.avg > .25 ? '<span class="trend-up">besser</span>' : cs.avg - p.avg < -.25 ? "schwächer" : "stabil") : ""}</div></div></div>
            <div class="avg" style="color:${cs.avg == null ? "var(--fg3)" : rates[rateIdx(cs.avg)].color}">${cs.avg == null ? "–" : word(cs.avg)}</div>
          </div>
          ${tot ? `<div class="dist">${cs.dist.map((k, i) => k ? `<i style="width:${k / tot * 100}%;background:${rates[i].color}" title="${esc(rates[i].label)}: ${k}"></i>` : "").join("")}</div>
          <div class="legend">${cs.dist.map((k, i) => `<span style="--c:${rates[i].color}">${esc(rates[i].label)} ${k}</span>`).join("")}</div>
          ${subSummary(c)}` : `<p class="muted" style="margin:10px 0 0">In diesem Zeitraum noch nicht bewertet.</p>`}
        </div>`;
      }).join("")}`;
    return { avg: a, html };
  }

  return { pad, iso, addDays, todayDate, WD, MO, esc, uid, clamp, smooth, dayLabel,
    ICONS, iconSvg, catIcon, guessIcon, DEFAULT_RATES, THEMES, CAT_COLORS, SCENES, sceneById, themeFor, hex2rgb, mix, lum, onColor, isHex, applyTheme,
    catVal, catScore, dayScore, dayBonus, rateIdx, daysBack, stats };
})();
