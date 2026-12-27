"use strict";
// me – persönliches Wohlbefinden. Alle Daten bleiben lokal auf dem Gerät (localStorage).

const KEY = "me.v1";
const RATINGS = ["miserabel", "naja", "geht", "top"];
const RATE_COLORS = ["var(--r0)", "var(--r1)", "var(--r2)", "var(--r3)"];
const CATS = [
  { id: "essen", name: "Essen", sub: "Wie gut hast du gegessen?",
    subs: [{ id: "fruehstueck", name: "Frühstück" }, { id: "mittag", name: "Mittagessen" }, { id: "abend", name: "Abendessen" }, { id: "snacks", name: "Zwischensnacks" }],
    icon: '<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M16 21V3c-2 1.5-3 4-3 7v3h3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' },
  { id: "schlafen", name: "Schlafen", sub: "Wie erholsam war die Nacht?",
    icon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>' },
  { id: "bewegen", name: "Bewegen", sub: "Wie viel warst du in Bewegung?",
    icon: '<circle cx="14" cy="4.5" r="1.8" fill="currentColor"/><path d="M8 21l3-6 3 2v4M10.5 12l1.5-4 3 2.5 3 .5M12 8l-4 1.5-1.5 3.5M11 15l1-3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' },
  { id: "ruecken", name: "Rücken", sub: "Wie fühlt sich dein Rücken an?",
    subs: [{ id: "dehnen", name: "Dehnen" }, { id: "physio", name: "Physio" }, { id: "zwischendurch", name: "Zwischendurch" }],
    icon: '<rect x="9" y="2.5" width="6" height="3.2" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.7"/><rect x="8.5" y="7.3" width="7" height="3.2" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.7"/><rect x="8.5" y="12.1" width="7" height="3.2" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.7"/><rect x="9" y="16.9" width="6" height="3.2" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.7"/>' },
];
const MAX = CATS.length * 3;

const $ = s => document.querySelector(s);
const pad = n => String(n).padStart(2, "0");
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const todayDate = () => { const d = new Date(); d.setHours(12, 0, 0, 0); return d; };
const WD = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
const MO = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];

// ---------- Speicher ----------
function load() {
  try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.days) return d; } catch (e) {}
  return { v: 1, days: {} };
}
const motto = () => data.motto || (data.motto = { text: "", bild: "", body: "", plans: {} });
let data = load();
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(data)); }
  catch (e) { toast("Speichern fehlgeschlagen"); }
}
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

const dayEntry = k => data.days[k] || {};
// Wert einer Rubrik (0..3). Essen/Rücken: Durchschnitt der bewerteten Unterpunkte (alte Einträge sind eine einfache Zahl).
function catVal(e, c) {
  const v = e[c.id];
  if (v == null || typeof v === "number") return v;
  const xs = Object.values(v).filter(x => x != null);
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
}
const catById = id => CATS.find(c => c.id === id);
function dayScore(k) {
  // Unbewertetes zählt als 50 % (auch einzelne Unterpunkte), damit der Wert von der Mitte aus steigt oder fällt
  const e = dayEntry(k); let s = 0, n = 0;
  for (const c of CATS) { s += MeShared.catScore(e, c); if (catVal(e, c) != null) n++; }
  // Bonus: Tagesabschluss +10 %, Routinen zusammen +10 % (tag.js / shared.js)
  const b = MeShared.dayBonus(e, data.routinen || []);
  return { sum: s, n, bonus: b.bonus, glow: Math.min(1, s / MAX + b.bonus) };
}

// ---------- Zustand ----------
let cur = todayDate();
let range = 7;

// ---------- Leuchtturm ----------
// Lampe + Himmel: ab 70 % ohne Raben, ab 80 % ohne Wolken; Sturm = kein Licht, Regen, mehr Raben
let sceneState = { g: 0, storm: false };
function setGlow(g, storm = false) {
  sceneState = { g, storm };
  document.documentElement.style.setProperty("--b", (storm ? 0 : g).toFixed(3));
  const sc = $("#scene");
  sc.dataset.sky = g >= .8 ? "2" : g >= .7 ? "1" : "0";
  sc.classList.toggle("stormy", storm);
}
// Sturm unter 25 %: heute erst ab 15 Uhr, vergangene Tage immer
function isStorm(k, g) {
  if (g >= .25) return false;
  if (k < iso(todayDate())) return true;
  return new Date().getHours() >= 15;
}

// ---------- Heute ----------
function dayLabel(d) {
  const diff = Math.round((todayDate() - d) / 864e5);
  if (diff === 0) return "Heute";
  if (diff === 1) return "Gestern";
  return `${WD[d.getDay()]}, ${d.getDate()}. ${MO[d.getMonth()]}`;
}

function renderToday() {
  const k = iso(cur), e = dayEntry(k);
  $("#day-label").textContent = dayLabel(cur);
  $("#day-next").disabled = iso(cur) >= iso(todayDate());

  $("#cats").innerHTML = CATS.map(c => {
    const v = catVal(e, c);
    const head = `<div class="cat-head">
        <div class="cat-ico ${v != null ? "done" : ""}"><svg viewBox="0 0 24 24" width="22" height="22">${c.icon}</svg></div>
        <div><h2 class="cat-title">${c.name}</h2><div class="cat-sub">${v == null ? c.sub : (c.subs ? "Ø " : "") + RATINGS[Math.floor(v + 1e-9)]}</div></div>
      </div>`;
    const plan = (motto().plans || {})[c.id];
    const hint = plan && v != null && v < 1.5 ? `<div class="plan-hint"><b>Dein Wenn-Dann-Plan</b>${esc(plan)}</div>` : "";
    if (c.subs) {
      const sv = (e[c.id] && typeof e[c.id] === "object") ? e[c.id] : {};
      return `<article class="card cat">${head}
        ${c.subs.map(m => `<div class="meal">
          <div class="meal-name">${m.name}</div>
          <div class="rates small" role="radiogroup" aria-label="${m.name}">
            ${RATINGS.map((r, i) => `<button class="rate ${sv[m.id] === i ? "on" : ""}" data-c="${c.id}" data-s="${m.id}" data-v="${i}" role="radio" aria-checked="${sv[m.id] === i}">${r}</button>`).join("")}
          </div></div>`).join("")}
        ${hint}
      </article>`;
    }
    return `<article class="card cat">${head}
      <div class="rates" role="radiogroup" aria-label="${c.name}">
        ${RATINGS.map((r, i) => `<button class="rate ${v === i ? "on" : ""}" data-c="${c.id}" data-v="${i}" role="radio" aria-checked="${v === i}"><span class="bulb"></span>${r}</button>`).join("")}
      </div>${hint}
    </article>`;
  }).join("");

  renderMottoCard(k);
  tag.render();
  renderGlow();
}
function renderGlow() {
  const k = iso(cur);
  const sc = dayScore(k);
  const storm = isStorm(k, sc.glow);
  setGlow(sc.glow, storm);
  const pct = Math.round(sc.glow * 100);
  const el = $("#glow-pct");
  el.textContent = `${pct} %`;
  el.classList.toggle("lit", sc.glow >= .5);
  $("#glow-label").textContent = sc.n === 0
    ? (dayLabel(cur) === "Heute" ? "Wie geht's dir heute?" : "Noch nichts eingetragen")
    : sc.n < CATS.length ? `Leuchtkraft · ${sc.n} von ${CATS.length} bewertet` : "Leuchtkraft";
  if (sc.bonus) $("#glow-label").textContent += ` · Bonus +${Math.round(sc.bonus * 100)} %`;
  if (storm) $("#glow-label").textContent = "Sturm – " + $("#glow-label").textContent;
}

$("#cats").addEventListener("click", ev => {
  const b = ev.target.closest(".rate"); if (!b) return;
  const k = iso(cur), c = b.dataset.c, sub = b.dataset.s, v = +b.dataset.v;
  const e = { ...dayEntry(k) };
  if (sub) {
    const m = (e[c] && typeof e[c] === "object") ? { ...e[c] } : {};
    if (m[sub] === v) delete m[sub]; else m[sub] = v;
    if (Object.keys(m).length) e[c] = m; else delete e[c];
  } else if (e[c] === v) delete e[c]; else e[c] = v;
  if (Object.keys(e).length) data.days[k] = e; else delete data.days[k];
  save();
  if (c === "ruecken" && k === iso(todayDate())) syncRuecken();
  if (k === iso(todayDate())) syncWall();
  if (navigator.vibrate) navigator.vibrate(8);
  renderToday();
});
// Routinen + Tagesabschluss mit Sorgenfresser (gemeinsamer Baustein tag.js, wie bei den Klienten)
const tag = MeTag.create($("#tag"), {
  key: () => iso(cur),
  entry: dayEntry,
  save: (k, e) => {
    if (Object.keys(e).length) data.days[k] = e; else delete data.days[k];
    save();
    if (k === iso(todayDate())) { clearTimeout(tagWallT); tagWallT = setTimeout(syncWall, 1500); }
  },
  changed: () => renderGlow(),
  routines: () => data.routinen || [],
  toast: t => toast(t),
  setupRoutines: () => { sheet(true); const el = document.querySelector("[data-rt-slot]"); if (el) { el.scrollIntoView({ block: "center" }); el.focus(); } },
});
let tagWallT;
// Tagebuch
function renderTagebuch() { $("#tagebuch").innerHTML = MeTag.tagebuch(data.days, { search: $("#tb-search").value }); }
$("#tb-search").addEventListener("input", renderTagebuch);
// Meine Routinen (bis zu 5, im ⋯-Menü)
function renderMyRoutines() {
  const list = data.routinen || [];
  $("#my-rt").innerHTML = [1, 2, 3, 4, 5].map(i => {
    const r = list.find(x => x.id === "r" + i) || { name: "" };
    return `<input class="field" data-rt-slot="r${i}" value="${esc(r.name)}" maxlength="60" placeholder="Routine ${i}${i === 1 ? " – z. B. 10 Min. dehnen" : ""}">`;
  }).join("");
}
$("#my-rt").addEventListener("input", () => {
  data.routinen = [...document.querySelectorAll("[data-rt-slot]")].map(el => ({ id: el.dataset.rtSlot, name: el.value })).filter(r => r.name.trim());
  save(); renderToday();
});
$("#day-prev").onclick = () => { cur = addDays(cur, -1); renderToday(); };
$("#day-next").onclick = () => { if (iso(cur) < iso(todayDate())) { cur = addDays(cur, 1); renderToday(); } };
$("#day-label").onclick = () => { cur = todayDate(); renderToday(); };

// ---------- Statistik ----------
function daysBack(n, offset = 0) {
  const t = todayDate(), out = [];
  for (let i = n - 1 + offset; i >= offset; i--) out.push(addDays(t, -i));
  return out;
}
function avgGlow(days) {
  const vals = days.map(d => iso(d)).filter(k => data.days[k]).map(k => dayScore(k).glow);
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
}
function catStats(days, id) {
  const c = catById(id);
  const vals = days.map(d => catVal(dayEntry(iso(d)), c)).filter(v => v != null);
  const dist = [0, 0, 0, 0]; vals.forEach(v => dist[Math.round(v)]++);
  return { vals, dist, avg: vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null };
}
function streak() {
  let d = todayDate(), n = 0;
  if (!data.days[iso(d)]) d = addDays(d, -1); // heute noch offen zählt nicht als Bruch
  while (data.days[iso(d)]) { n++; d = addDays(d, -1); }
  return n;
}
const pctTxt = g => g == null ? "–" : `${Math.round(g * 100)} %`;
function trendTxt(now, prev) {
  if (now == null || prev == null) return "";
  const d = Math.round((now - prev) * 100);
  if (Math.abs(d) < 3) return `<span class="muted">gleich wie davor</span>`;
  return d > 0 ? `<span class="trend-up">▲ ${d} % zu davor</span>` : `<span class="trend-down">▼ ${-d} % zu davor</span>`;
}

function barChart(days) {
  const W = 320, H = 150, top = 8, bottom = 18, h = H - top - bottom;
  const n = days.length, gap = n > 40 ? 1 : 3, bw = (W - gap * (n - 1)) / n;
  let s = "";
  [0.5, 1].forEach(y => { const yy = top + h * (1 - y); s += `<line x1="0" x2="${W}" y1="${yy}" y2="${yy}" stroke="rgba(182,194,206,.12)" stroke-dasharray="2 3"/>`; });
  days.forEach((d, i) => {
    const k = iso(d), x = i * (bw + gap);
    if (data.days[k]) {
      const g = dayScore(k).glow, bh = Math.max(3, h * g);
      const op = (0.25 + 0.75 * g).toFixed(2);
      s += `<rect x="${x.toFixed(1)}" y="${(top + h - bh).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="${Math.min(3, bw / 2).toFixed(1)}" fill="${g >= .5 ? "#f4c542" : "#8fb0cf"}" fill-opacity="${op}"><title>${dayLabel(d)}: ${Math.round(g * 100)} %</title></rect>`;
    } else {
      s += `<rect x="${x.toFixed(1)}" y="${top + h - 2}" width="${bw.toFixed(1)}" height="2" fill="rgba(125,139,153,.35)"/>`;
    }
  });
  const labelIdx = n <= 7 ? days.map((_, i) => i) : [0, Math.floor(n / 3), Math.floor(2 * n / 3), n - 1];
  labelIdx.forEach(i => {
    const d = days[i], x = i * (bw + gap) + bw / 2;
    const t = n <= 7 ? WD[d.getDay()] : `${d.getDate()}.${d.getMonth() + 1}.`;
    s += `<text x="${x.toFixed(1)}" y="${H - 4}" text-anchor="middle">${t}</text>`;
  });
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${s}</svg>`;
}

function spark(days, id) {
  const W = 320, H = 36, n = days.length, pts = [];
  days.forEach((d, i) => {
    const v = catVal(dayEntry(iso(d)), catById(id));
    if (v != null) pts.push([n === 1 ? W / 2 : i / (n - 1) * W, 4 + (H - 8) * (1 - v / 3), Math.round(v)]);
  });
  if (!pts.length) return "";
  const line = pts.length > 1 ? `<polyline points="${pts.map(p => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ")}" fill="none" stroke="rgba(143,176,207,.6)" stroke-width="1.5" vector-effect="non-scaling-stroke"/>` : "";
  const dots = pts.map(p => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${n > 40 ? 1.6 : 2.6}" fill="${["#5a6572", "#8d9cab", "#c9b874", "#f4c542"][p[2]]}"/>`).join("");
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${line}${dots}</svg>`;
}

// Rubriken mit Unterpunkten (Essen, Rücken): Durchschnitt je Unterpunkt
function mealSummary(days, c) {
  const rows = c.subs.map(m => {
    const xs = days.map(d => dayEntry(iso(d))[c.id]).filter(v => v && typeof v === "object" && v[m.id] != null).map(v => v[m.id]);
    if (!xs.length) return "";
    const a = xs.reduce((x, y) => x + y, 0) / xs.length;
    return `<div class="meal-stat"><span>${m.name}</span><b style="color:${RATE_COLORS[Math.round(a)]}">${RATINGS[Math.round(a)]}</b></div>`;
  }).join("");
  return rows ? `<div class="meal-stats">${rows}</div>` : "";
}

function renderStats() {
  const days = daysBack(range), prev = daysBack(range, range);
  const logged = days.filter(d => data.days[iso(d)]).length;
  const a = avgGlow(days), ap = avgGlow(prev);

  if (!Object.keys(data.days).length) {
    $("#stats").innerHTML = `<div class="card empty">Noch keine Einträge.<br>Bewerte unter <b>Heute</b> deinen Tag – dann siehst du hier, wie hell dein Leuchtturm über die Zeit strahlt.</div>`;
    setGlow(0); return;
  }
  setGlow(a || 0, a != null && a < .25);

  const per = CATS.map(c => ({ c, s: catStats(days, c.id), p: catStats(prev, c.id) }));
  const rated = per.filter(x => x.s.avg != null).sort((x, y) => y.s.avg - x.s.avg);
  let insight = "";
  if (rated.length >= 2 && rated[0].s.avg - rated[rated.length - 1].s.avg >= .5) {
    insight = `<div class="card"><h3>Auf einen Blick</h3><p class="muted" style="margin:0">Am hellsten: <b style="color:var(--yellow)">${rated[0].c.name}</b> · Braucht Licht: <b style="color:var(--gray-100)">${rated[rated.length - 1].c.name}</b></p></div>`;
  }

  $("#stats").innerHTML = `
    <div class="kpis">
      <div class="card kpi"><b class="y">${pctTxt(a)}</b><span>Ø Leuchtkraft</span></div>
      <div class="card kpi"><b>${logged}<small style="font-size:14px;color:var(--gray-500)">/${range}</small></b><span>Tage erfasst</span></div>
      <div class="card kpi"><b>${streak()}</b><span>Tage in Folge</span></div>
    </div>
    ${motto().text ? `<div class="card"><h3>Motto gespürt</h3><p class="muted" style="margin:0">An <b style="color:var(--yellow)">${days.filter(d => dayEntry(iso(d)).motto).length} von ${range}</b> Tagen hast du bewusst an dein Motto gedacht.</p></div>` : ""}
    <div class="card">
      <h3>Leuchtkraft pro Tag</h3>
      <p class="muted">${trendTxt(a, ap) || "Je höher, desto heller die Lampe."}</p>
      ${barChart(days)}
    </div>
    ${insight}
    ${per.map(({ c, s, p }) => {
      const tot = s.vals.length;
      const word = s.avg == null ? "–" : RATINGS[Math.round(s.avg)];
      return `<div class="card">
        <div class="rubric-row">
          <div class="cat-head" style="margin:0"><div class="cat-ico ${s.avg != null && s.avg >= 2 ? "done" : ""}"><svg viewBox="0 0 24 24" width="22" height="22">${c.icon}</svg></div>
          <div><h3 style="margin:0">${c.name}</h3><div class="cat-sub">${tot} ${tot === 1 ? "Eintrag" : "Einträge"}${s.avg != null && p.avg != null ? " · " + (s.avg - p.avg > .25 ? '<span class="trend-up">besser</span>' : s.avg - p.avg < -.25 ? "schwächer" : "stabil") : ""}</div></div></div>
          <div class="avg" style="color:${s.avg == null ? "var(--gray-500)" : RATE_COLORS[Math.round(s.avg)]}">${word}</div>
        </div>
        ${tot ? `<div class="dist">${s.dist.map((n, i) => n ? `<i style="width:${n / tot * 100}%;background:${RATE_COLORS[i]}" title="${RATINGS[i]}: ${n}"></i>` : "").join("")}</div>
        <div class="legend">${s.dist.map((n, i) => `<span style="--c:${RATE_COLORS[i]}">${RATINGS[i]} ${n}</span>`).join("")}</div>
        ${spark(days, c.id)}${c.subs ? mealSummary(days, c) : ""}` : `<p class="muted" style="margin:10px 0 0">In diesem Zeitraum noch nicht bewertet.</p>`}
      </div>`;
    }).join("")}`;
}

$("#range").addEventListener("click", ev => {
  const b = ev.target.closest("button"); if (!b) return;
  range = +b.dataset.r;
  document.querySelectorAll("#range button").forEach(x => x.classList.toggle("on", x === b));
  renderStats();
});

// ---------- Navigation ----------
function show(view) {
  document.querySelectorAll(".tabs button").forEach(b => b.classList.toggle("on", b.dataset.view === view));
  document.querySelectorAll(".view").forEach(v => v.classList.toggle("active", v.id === "view-" + view));
  window.scrollTo(0, 0);
  if (view === "stats") renderStats();
  else if (view === "motto") renderMotto();
  else if (view === "tagebuch") renderTagebuch();
  else renderToday();
}
document.querySelector(".tabs").addEventListener("click", ev => {
  const b = ev.target.closest("button"); if (b) show(b.dataset.view);
});

// ---------- Motto (ZRM) ----------
const esc = t => String(t).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
let showBody = false;
function renderMottoCard(k) {
  const m = motto(), el = $("#motto-card");
  if (!m.text.trim()) {
    el.innerHTML = `<p class="motto-empty">Dein ZRM-Motto-Ziel fehlt noch.</p><div class="motto-actions"><button class="pill" data-act="edit">Motto festlegen</button></div>`;
    return;
  }
  const felt = !!dayEntry(k).motto;
  el.innerHTML = `<p class="motto-text">${esc(m.text.trim())}</p>
    <div class="motto-actions">
      <button class="pill ${felt ? "on" : ""}" data-act="felt">${felt ? "✓ Heute gespürt" : "Motto gespürt"}</button>
      ${m.body.trim() ? `<button class="pill ghost" data-act="body">${showBody ? "weniger" : "Im Körper"}</button>` : ""}
    </div>
    ${showBody && m.body.trim() ? `<p class="motto-body">${esc(m.body.trim())}</p>` : ""}`;
}
$("#motto-card").addEventListener("click", ev => {
  const b = ev.target.closest("[data-act]"); if (!b) return;
  const act = b.dataset.act, k = iso(cur);
  if (act === "edit") return show("motto");
  if (act === "body") { showBody = !showBody; return renderMottoCard(k); }
  if (act === "felt") {
    const e = { ...dayEntry(k) };
    if (e.motto) delete e.motto; else e.motto = 1;
    if (Object.keys(e).length) data.days[k] = e; else delete data.days[k];
    save(); if (navigator.vibrate) navigator.vibrate(e.motto ? [10, 40, 10] : 8);
    renderMottoCard(k);
  }
});
function renderMotto() {
  const m = motto();
  $("#m-text").value = m.text; $("#m-bild").value = m.bild; $("#m-body").value = m.body;
  $("#m-plans").innerHTML = CATS.map(c => `<div class="plan-row"><label for="p-${c.id}">${c.name}</label>
    <textarea class="field" rows="2" id="p-${c.id}" data-plan="${c.id}" placeholder="Wenn …, dann …">${esc((m.plans || {})[c.id] || "")}</textarea></div>`).join("");
}
let mt;
$("#view-motto").addEventListener("input", ev => {
  const t = ev.target, m = motto();
  if (t.id === "m-text") m.text = t.value;
  else if (t.id === "m-bild") m.bild = t.value;
  else if (t.id === "m-body") m.body = t.value;
  else if (t.dataset.plan) { m.plans = m.plans || {}; m.plans[t.dataset.plan] = t.value; }
  else return;
  clearTimeout(mt);
  mt = setTimeout(() => { save(); shareMotto(); $("#m-saved").textContent = "Gespeichert ✓"; setTimeout(() => { $("#m-saved").textContent = "Wird automatisch gespeichert."; }, 1500); }, 400);
});
// Motto für die Erinnerungen bereitlegen (der Service Worker liest es lokal – es geht nicht an den Server)
function shareMotto() {
  if (!("caches" in window)) return;
  caches.open("medata").then(c => c.put("motto", new Response(JSON.stringify({ text: motto().text.trim() }), { headers: { "Content-Type": "application/json" } }))).catch(() => {});
}
shareMotto();

// ---------- Handy-Hintergrund ----------
async function makeWallpaper(withMotto, g = sceneState.g, storm = sceneState.storm, type = "image/png") {
  const dpr = Math.min(window.devicePixelRatio || 1, 3.5);
  const W = Math.round(Math.min(screen.width, screen.height) * dpr), H = Math.round(Math.max(screen.width, screen.height) * dpr);
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const x = cv.getContext("2d");
  const b = storm ? 0 : g;
  const imgs = document.querySelectorAll(".scene-img");
  const img = imgs[g >= .8 ? 2 : g >= .7 ? 1 : 0];
  if (!img.complete) await img.decode().catch(() => {});
  // wie in der App: Bild füllt den Schirm, Lampe bei ~29,5 % Höhe
  const iw = Math.max(W, H * 852 / 1846), ih = iw * 1846 / 852;
  const ix = (W - iw) / 2, iy = H * .295 - ih * .295;
  x.fillStyle = "#08131f"; x.fillRect(0, 0, W, H);
  x.drawImage(img, ix, iy, iw, ih);
  const lx = ix + iw * .507, ly = iy + ih * .295;
  const rg = (r, stops) => { const gr = x.createRadialGradient(lx, ly, 0, lx, ly, r); stops.forEach(([o, c]) => gr.addColorStop(o, c)); return gr; };
  // Lampe aus: dunkler Fleck
  x.globalAlpha = (1 - b) * .75; x.fillStyle = rg(iw * .11, [[0, "rgba(3,8,14,.85)"], [.4, "rgba(3,8,14,.5)"], [1, "rgba(3,8,14,0)"]]); x.fillRect(0, 0, W, H);
  x.globalAlpha = 1; x.globalCompositeOperation = "screen";
  if (b > 0) {
    x.globalAlpha = b * b * .9; x.fillStyle = rg(iw * .85, [[0, "rgba(255,214,110,.55)"], [.18 / .6, "rgba(244,197,66,.2)"], [.38 / .6, "rgba(244,197,66,.06)"], [1, "rgba(244,197,66,0)"]]); x.fillRect(0, 0, W, H);
    // Lichtkegel nach links und rechts
    x.globalAlpha = b * b * .55; x.filter = `blur(${Math.round(6 * dpr)}px)`;
    for (const dir of [-1, 1]) {
      const gr = x.createLinearGradient(lx, 0, lx + dir * W * .6, 0);
      gr.addColorStop(0, "rgba(255,226,140,.8)"); gr.addColorStop(1, "rgba(244,197,66,0)");
      x.fillStyle = gr; x.beginPath(); x.moveTo(lx, ly); x.lineTo(lx + dir * W * .7, ly - ih * .05); x.lineTo(lx + dir * W * .7, ly + ih * .05); x.closePath(); x.fill();
    }
    x.filter = "none";
    x.globalAlpha = b; x.fillStyle = rg(iw * .17, [[0, "#fffbe8"], [.1 / .7, "rgba(255,236,160,.95)"], [.24 / .7, "rgba(244,197,66,.7)"], [.48 / .7, "rgba(244,197,66,.18)"], [1, "rgba(244,197,66,0)"]]); x.fillRect(0, 0, W, H);
  }
  x.globalAlpha = 1; x.globalCompositeOperation = "source-over";
  if (storm) {
    const v = x.createRadialGradient(W / 2, H * .3, 0, W / 2, H * .3, H * .8);
    v.addColorStop(0, "rgba(2,6,12,.35)"); v.addColorStop(.75, "rgba(1,3,7,.78)"); v.addColorStop(1, "rgba(1,3,7,.8)");
    x.fillStyle = v; x.fillRect(0, 0, W, H);
    const crow = document.querySelector(".crow.c1"), crow2 = document.querySelector(".crow.c2");
    [[.62, .07, .30, crow], [.05, .2, .22, crow2], [.7, .36, .15, crow], [.12, .5, .25, crow2], [.4, .14, .12, crow]].forEach(([px, py, s, el]) => {
      x.save(); x.shadowColor = "rgba(170,195,220,.7)"; x.shadowBlur = 2 * dpr; const w = W * s; x.drawImage(el, W * px, H * py, w, w * el.naturalHeight / el.naturalWidth); x.restore();
    });
    x.strokeStyle = "rgba(180,200,220,.18)"; x.lineWidth = Math.max(1, dpr * .8);
    const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
    for (let i = 0; i < 260; i++) { const rx = rnd() * W * 1.2, ry = rnd() * H, l = (20 + rnd() * 40) * dpr; x.beginPath(); x.moveTo(rx, ry); x.lineTo(rx - l * .27, ry + l); x.stroke(); }
  }
  const m = motto().text.trim();
  if (withMotto && m) {
    const fs = Math.round(W * .052), maxW = W * .78, lines = [];
    x.font = `italic ${fs}px Georgia, "Noto Serif", serif`;
    let line = "";
    for (const w of ("„" + m + "“").split(/\s+/)) { const t = line ? line + " " + w : w; if (x.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; }
    lines.push(line);
    const lh = fs * 1.35, y0 = H * .70 - (lines.length * lh) / 2;
    x.textAlign = "center"; x.textBaseline = "middle";
    x.shadowColor = "rgba(0,0,0,.85)"; x.shadowBlur = fs * .5; x.fillStyle = "rgba(230,235,240,.95)";
    lines.forEach((l, i) => x.fillText(l, W / 2, y0 + i * lh + lh / 2));
  }
  return new Promise(res => cv.toBlob(res, type, .9));
}

// ---------- Automatischer Hintergrund (Server liefert immer die passende Variante) ----------
const FN = "https://iictpaiwrrnpbyxvbiyl.supabase.co/functions/v1/me-wallpaper";
const WALL_KEY = "me.wall", WALL_VERSION = 1;
const wallReg = () => { try { return JSON.parse(localStorage.getItem(WALL_KEY)); } catch (e) { return null; } };
const wallUrl = r => `${FN}?id=${r.id}&t=${r.token}`;
const wallSig = () => JSON.stringify([WALL_VERSION, $("#wall-motto").checked ? motto().text.trim() : "", screen.width, screen.height, window.devicePixelRatio]);
const VARIANTS = ["storm", 0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
let wallBusy = false;
async function uploadWallpapers(reg, onProgress) {
  const withMotto = $("#wall-motto").checked;
  for (let i = 0; i < VARIANTS.length; i++) {
    const v = VARIANTS[i];
    const blob = v === "storm" ? await makeWallpaper(withMotto, 0.1, true, "image/jpeg") : await makeWallpaper(withMotto, v / 100, false, "image/jpeg");
    const r = await fetch(`${wallUrl(reg)}&v=${v === "storm" ? "storm" : "g" + v}`, { method: "POST", headers: { "Content-Type": "image/jpeg" }, body: blob });
    if (!r.ok) throw new Error(await r.text());
    onProgress && onProgress(i + 1, VARIANTS.length);
  }
  reg.sig = wallSig(); localStorage.setItem(WALL_KEY, JSON.stringify(reg));
}
async function syncWall() {
  const reg = wallReg(); if (!reg) return;
  try {
    const ok = await rpc("me_wall_set", { p_id: reg.id, p_token: reg.token, p_date: iso(todayDate()), p_glow: dayScore(iso(todayDate())).glow });
    if (ok === false) { localStorage.removeItem(WALL_KEY); renderWall(); return; }
    if (reg.sig !== wallSig() && !wallBusy) { wallBusy = true; try { await uploadWallpapers(reg); } finally { wallBusy = false; } }
  } catch (e) { /* offline */ }
}
function renderWall() {
  const reg = wallReg();
  $("#btn-wall-auto").setAttribute("aria-checked", !!reg);
  $("#wall-link").hidden = !reg;
  if (!wallBusy) $("#wall-status").textContent = reg ? "An. Die Adresse unten in MacroDroid eintragen." : "Für MacroDroid: eine feste Adresse, die immer den aktuellen Leuchtturm liefert.";
}
$("#btn-wall-auto").onclick = async () => {
  const btn = $("#btn-wall-auto"); if (wallBusy) return; btn.disabled = true; wallBusy = true;
  try {
    const reg = wallReg();
    if (reg) {
      await fetch(wallUrl(reg), { method: "DELETE" }).catch(() => {});
      localStorage.removeItem(WALL_KEY); toast("Automatischer Hintergrund aus");
    } else {
      $("#wall-status").textContent = "Wird eingerichtet …";
      const r = await rpc("me_wall_register");
      await rpc("me_wall_set", { p_id: r.id, p_token: r.token, p_date: iso(todayDate()), p_glow: dayScore(iso(todayDate())).glow });
      await uploadWallpapers(r, (i, n) => { $("#wall-status").textContent = `Bilder werden erstellt … ${i}/${n}`; });
      toast("Fertig – jetzt MacroDroid einrichten");
    }
  } catch (e) { toast("Hat nicht geklappt – Internet an?"); }
  wallBusy = false; btn.disabled = false; renderWall();
};
$("#btn-wall-copy").onclick = async () => {
  const reg = wallReg(); if (!reg) return;
  try { await navigator.clipboard.writeText(wallUrl(reg)); toast("Adresse kopiert"); }
  catch (e) { prompt("Adresse kopieren:", wallUrl(reg)); }
};
// Häkchen „Motto aufs Bild“ auf dem Gerät merken (sonst ist es nach jedem Neustart wieder an)
try { const m = localStorage.getItem("me.wall.motto"); if (m != null) $("#wall-motto").checked = m === "1"; } catch (e) {}
$("#wall-motto").onchange = () => { try { localStorage.setItem("me.wall.motto", $("#wall-motto").checked ? "1" : "0"); } catch (e) {} syncWall(); };
renderWall();
$("#btn-wall").onclick = async () => {
  const btn = $("#btn-wall"); btn.disabled = true; btn.textContent = "Wird erstellt …";
  try {
    const blob = await makeWallpaper($("#wall-motto").checked);
    const file = new File([blob], `me-hintergrund-${iso(todayDate())}.png`, { type: "image/png" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file.name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    toast("Bild gespeichert – in der Galerie als Hintergrund festlegen");
  } catch (e) { toast("Hat nicht geklappt"); }
  btn.disabled = false; btn.textContent = "Als Handy-Hintergrund speichern";
};

// ---------- Einstellungen ----------
const sheet = open => { $("#sheet").hidden = !open; $("#sheet-bg").hidden = !open; };
$("#btn-menu").onclick = () => sheet(true);
$("#btn-close").onclick = $("#sheet-bg").onclick = () => sheet(false);
$("#btn-export").onclick = () => {
  const blob = new Blob([JSON.stringify(data, null, 1)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = `me-sicherung-${iso(todayDate())}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast("Sicherung gespeichert");
};
$("#file-import").onchange = async ev => {
  const f = ev.target.files[0]; ev.target.value = ""; if (!f) return;
  try {
    const d = JSON.parse(await f.text());
    if (!d || typeof d.days !== "object") throw 0;
    const n = Object.keys(d.days).length;
    if (!confirm(`Sicherung mit ${n} Tagen laden? Einträge vom gleichen Tag werden überschrieben.`)) return;
    data.days = { ...data.days, ...d.days }; save(); sheet(false); show("today"); toast(`${n} Tage geladen`);
  } catch (e) { toast("Datei ist keine me-Sicherung"); }
};
$("#btn-wipe").onclick = () => {
  if (!confirm("Wirklich alle Einträge löschen? Das lässt sich nicht rückgängig machen.")) return;
  data = { v: 1, days: {} }; save(); sheet(false); show("today"); toast("Alles gelöscht");
};

// ---------- Rücken-Erinnerungen (Web-Push über den Server) ----------
const SB = "https://iictpaiwrrnpbyxvbiyl.supabase.co/rest/v1/rpc/";
const SB_KEY = "sb_publishable_1goVIveBhUOlLPlrsH9Tig_shwnLuKw";
const PUSH_KEY = "me.push";
const pushReg = () => { try { return JSON.parse(localStorage.getItem(PUSH_KEY)); } catch (e) { return null; } };
async function rpc(fn, body) {
  const r = await fetch(SB + fn, { method: "POST", headers: { apikey: SB_KEY, "Content-Type": "application/json" }, body: JSON.stringify(body || {}) });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}
const pushSupported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
function b64ToBytes(b64) {
  const s = atob((b64 + "=".repeat((4 - b64.length % 4) % 4)).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(s, ch => ch.charCodeAt(0));
}
function renderRemind() {
  const btn = $("#btn-remind"), on = !!pushReg();
  btn.setAttribute("aria-checked", on);
  if (!pushSupported()) { btn.disabled = true; $("#remind-status").textContent = "Dieses Gerät/dieser Browser kann keine Erinnerungen empfangen. Auf dem iPhone: me erst zum Home-Bildschirm hinzufügen."; }
  else if (Notification.permission === "denied") { $("#remind-status").textContent = "Mitteilungen sind für me blockiert. Erlaube sie in den Handy-Einstellungen (Chrome → Website-Einstellungen → Benachrichtigungen)."; }
}
async function syncRuecken() {
  const reg = pushReg(); if (!reg) return;
  const v = catVal(dayEntry(iso(todayDate())), catById("ruecken"));
  try {
    const ok = await rpc("me_set_ruecken", { p_id: reg.id, p_token: reg.token, p_date: iso(todayDate()), p_value: v == null ? null : Math.floor(v + 1e-9) });
    if (ok === false) { localStorage.removeItem(PUSH_KEY); renderRemind(); }
  } catch (e) { /* offline – wird beim nächsten Öffnen nachgeholt */ }
}
async function enableRemind() {
  const perm = await Notification.requestPermission();
  if (perm !== "granted") { renderRemind(); toast("Ohne Erlaubnis keine Erinnerungen"); return; }
  const sw = await navigator.serviceWorker.ready;
  const vapid = await rpc("me_vapid");
  let sub = await sw.pushManager.getSubscription();
  if (sub) await sub.unsubscribe();
  sub = await sw.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(vapid) });
  const j = sub.toJSON();
  const reg = await rpc("me_register", { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth });
  localStorage.setItem(PUSH_KEY, JSON.stringify(reg));
  await syncRuecken();
  sw.showNotification("me · Rücken", { body: "Erinnerungen sind an: 9:30, 11:15, 13:30 und 16:00 – bis Rücken auf top steht.", icon: "icons/icon-192.png", tag: "me-test" });
}
async function disableRemind() {
  const reg = pushReg();
  if (reg) { try { await rpc("me_unregister", { p_id: reg.id, p_token: reg.token }); } catch (e) {} }
  localStorage.removeItem(PUSH_KEY);
  try { const sw = await navigator.serviceWorker.ready; const sub = await sw.pushManager.getSubscription(); if (sub) await sub.unsubscribe(); } catch (e) {}
}
$("#btn-remind").onclick = async () => {
  const btn = $("#btn-remind"); btn.disabled = true;
  try {
    if (pushReg()) { await disableRemind(); toast("Erinnerungen aus"); }
    else { await enableRemind(); if (pushReg()) toast("Erinnerungen an"); }
  } catch (e) { toast("Hat nicht geklappt – Internet an?"); }
  btn.disabled = false; renderRemind();
};
renderRemind();

let tt;
function toast(msg) {
  const t = $("#toast"); t.textContent = msg; t.hidden = false;
  clearTimeout(tt); tt = setTimeout(() => { t.hidden = true; }, 2200);
}

// Neuer Tag, während die App offen ist
document.addEventListener("visibilitychange", () => {
  if (document.hidden) return;
  if ($("#view-today").classList.contains("active")) renderToday();
  syncRuecken(); syncWall();
});

const topbar = $(".top");
addEventListener("scroll", () => topbar.classList.toggle("scrolled", scrollY > 30), { passive: true });

renderMyRoutines();
renderToday();
syncRuecken();
syncWall();
// um 15 Uhr (und Mitternacht) ohne Neuladen umschalten
setInterval(() => { if (!document.hidden && $("#view-today").classList.contains("active")) renderToday(); }, 60000);
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
