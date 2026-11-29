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
  ];
  const CAT_COLORS = ["#7e8fd8", "#e0705a", "#5fb0c9", "#7cc46a", "#e3a54a", "#c77dd6", "#e6c34a"];
  // Motive. fx/fy = Bildpunkt, der auf dem Schirm bei ty (Anteil der Höhe) sitzen soll.
  // zoom = Bildbreite im Verhältnis zur Bildschirmbreite, cover = Bild muss die Höhe ganz füllen.
  const SCENES = [
    { id: "loewe", name: "Löwe", theme: "savanne",
      sad: { src: "loewe-traurig.jpg", w: 1054, h: 1492, fx: .42, fy: .7, zoom: 1.15, cover: 0, ty: .34 },
      strong: { src: "loewe-stark.jpg", w: 853, h: 1844, fx: .6, fy: .27, zoom: 1, cover: 1, ty: .26 },
      glow: { x: .72, y: .16 } },
    { id: "leuchtturm", name: "Leuchtturm", theme: "ozean",
      sad: { src: "leuchtturm.jpg", w: 852, h: 1846, fx: .507, fy: .295, zoom: 1, cover: 1, ty: .295 },
      strong: { src: "leuchtturm-klar.jpg", w: 852, h: 1846, fx: .507, fy: .295, zoom: 1, cover: 1, ty: .295 },
      glow: { x: .507, y: .295 } },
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
  // Tageswert = Durchschnitt der bewerteten Kategorien (0..1); unbewertete ziehen nicht runter
  function dayScore(e, cats) {
    let s = 0, n = 0;
    for (const c of cats) { const v = catVal(e, c); if (v != null) { s += v; n++; } }
    // Tagesabschluss erledigt: +10 Prozentpunkte (höchstens 100 %)
    const done = !!(e && e.abschluss && e.abschluss.done);
    return { n, done, g: n ? Math.min(1, s / n / 3 + (done ? .1 : 0)) : null };
  }
  const rateIdx = v => clamp(Math.round(v), 0, 3);
  function daysBack(n, offset = 0) {
    const t = todayDate(), out = [];
    for (let i = n - 1 + offset; i >= offset; i--) out.push(addDays(t, -i));
    return out;
  }

  // Statistik-Bausteine (days = Objekt iso -> Eintrag)
  function stats(daysObj, cats, rates, range) {
    const g = d => dayScore(daysObj[iso(d)], cats).g;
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
    const word = v => { const r = rates[rateIdx(v)]; return `${esc(r.emoji)} ${esc(r.label)}`; };
    const insight = rated.length >= 2 && rated[0].s.avg - rated[rated.length - 1].s.avg >= .5
      ? `<div class="card"><h3>Auf einen Blick</h3><p class="muted" style="margin:0">Am stärksten: <b style="color:var(--ac)">${esc(rated[0].c.emoji + " " + rated[0].c.name)}</b> · Braucht Kraft: <b style="color:var(--fg)">${esc(rated[rated.length - 1].c.emoji + " " + rated[rated.length - 1].c.name)}</b></p></div>` : "";
    const subSummary = c => {
      const rows = (c.subs || []).map(sb => {
        const xs = days.map(x => (daysObj[iso(x)] || {})[c.id]).filter(v => v && typeof v === "object" && typeof v[sb.id] === "number").map(v => v[sb.id]);
        if (!xs.length) return "";
        const av = xs.reduce((p, q) => p + q, 0) / xs.length;
        return `<div class="sub-stat"><span>${esc(sb.name)}</span><b style="color:${rates[rateIdx(av)].color}">${word(av)}</b></div>`;
      }).join("");
      return rows ? `<div class="sub-stats">${rows}</div>` : "";
    };
    const html = `
      <div class="kpis">
        <div class="card kpi"><b class="y">${pctTxt(a)}</b><span>Ø Kraft</span></div>
        <div class="card kpi"><b>${logged}<small style="font-size:14px;color:var(--fg3)">/${range}</small></b><span>Tage erfasst</span></div>
        <div class="card kpi"><b>${streak}</b><span>Tage in Folge</span></div>
      </div>
      <div class="card"><h3>Kraft pro Tag</h3><p class="muted">${trend || "Je höher, desto stärker."}</p>${chart}</div>
      ${insight}
      ${per.map(({ c, s: cs, p }) => {
        const tot = cs.vals.length;
        return `<div class="card">
          <div class="rubric-row">
            <div class="cat-head" style="margin:0"><div class="cat-ico" style="--cc:${esc(c.color)}">${esc(c.emoji || "⭐")}</div>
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
    DEFAULT_RATES, THEMES, CAT_COLORS, SCENES, sceneById, themeFor, hex2rgb, mix, lum, onColor, isHex, applyTheme,
    catVal, dayScore, rateIdx, daysBack, stats };
})();
