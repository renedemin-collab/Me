"use strict";
// me – Klienten-Ansicht. Kategorien kommen vom Coach (Server), Bewertungen werden lokal und auf dem Server gespeichert.
const { iso, addDays, todayDate, esc, clamp, smooth, dayLabel, DEFAULT_RATES, THEMES, sceneById, SCENES, themeFor,
  isHex, onColor, applyTheme: applyColors, catVal, dayScore, rateIdx, stats } = MeShared;

const SB = "https://iictpaiwrrnpbyxvbiyl.supabase.co/rest/v1/rpc/";
const SB_KEY = "sb_publishable_1goVIveBhUOlLPlrsH9Tig_shwnLuKw";
const TOKEN_KEY = "me.client.token", DATA_KEY = "me.client.data";
const $ = s => document.querySelector(s);

// ---------- Zugang ----------
// Link: client.html#k=TOKEN (Vorschau für den Coach: #k=TOKEN&preview=1, nichts wird gespeichert)
const hash = new URLSearchParams(location.hash.slice(1));
const preview = hash.get("preview") === "1";
let token = hash.get("k");
if (token && !preview) { localStorage.setItem(TOKEN_KEY, token); }
if (!token) token = localStorage.getItem(TOKEN_KEY);
if (location.hash) history.replaceState(null, "", location.pathname);

async function rpc(fn, body) {
  const r = await fetch(SB + fn, { method: "POST", headers: { apikey: SB_KEY, "Content-Type": "application/json" }, body: JSON.stringify(body || {}) });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

// ---------- Speicher ----------
// data = { cfg: {name, cats, rates, scene, theme, motto_on, motto}, days: {iso: entry}, pending: {iso: true}, prefsPending }
function load() {
  if (preview) return null;
  try { const d = JSON.parse(localStorage.getItem(DATA_KEY)); if (d && d.token === token) return d; } catch (e) {}
  return null;
}
let data = load() || { token, cfg: null, days: {}, pending: {}, prefsPending: false };
function save() {
  if (preview) return;
  try { localStorage.setItem(DATA_KEY, JSON.stringify(data)); } catch (e) { toast("Speichern fehlgeschlagen"); }
}
const cfg = () => data.cfg || { name: "", cats: [], rates: null, scene: "loewe", theme: null, motto_on: false, motto: null };
const cats = () => (cfg().cats || []).filter(c => c && c.id);
const rates = () => { const r = cfg().rates; return Array.isArray(r) && r.length === 4 ? r : DEFAULT_RATES(); };
const theme = () => { const t = cfg().theme; return t && isHex(t.bg) && isHex(t.ac) ? t : themeFor(cfg().scene); };
const dayEntry = k => data.days[k] || {};

// ---------- Abgleich ----------
let syncing = false;
function setSync(t) { $("#sync").textContent = t; }
async function pull() {
  const r = await rpc("me_client_load", { p_token: token });
  if (r === null) return false;
  // Server-Einträge übernehmen, außer Tage, die hier noch nicht hochgeladen sind
  const days = { ...(r.days || {}) };
  for (const k of Object.keys(data.pending)) { if (data.days[k]) days[k] = data.days[k]; else delete days[k]; }
  const prefs = data.prefsPending && data.cfg ? { scene: data.cfg.scene, theme: data.cfg.theme, motto: data.cfg.motto } : {};
  data.cfg = { name: r.name, cats: r.cats || [], rates: r.rates, scene: r.scene, theme: r.theme, motto_on: r.motto_on, motto: r.motto, ...prefs };
  data.days = days;
  save();
  return true;
}
async function push() {
  if (preview) return;
  for (const k of Object.keys(data.pending)) {
    const ok = await rpc("me_client_day", { p_token: token, p_day: k, p_data: data.days[k] || {} });
    if (ok === false) throw new Error("revoked");
    delete data.pending[k]; save();
  }
  if (data.prefsPending) {
    const c = cfg();
    await rpc("me_client_prefs", { p_token: token, p_scene: c.scene, p_theme: c.theme, p_motto: c.motto || null });
    data.prefsPending = false; save();
  }
}
async function sync(first) {
  if (syncing || !token) return; syncing = true;
  try {
    await push();
    const ok = await pull();
    if (!ok) { revoked(); return; }
    setSync(Object.keys(data.pending).length ? "Noch nicht alles übertragen" : "");
    if (first || !document.querySelector("#view-setup.active")) render();
  } catch (e) {
    if (String(e.message) === "revoked") { revoked(); return; }
    setSync(Object.keys(data.pending).length ? "Offline – wird übertragen, sobald Internet da ist" : "");
    if (first) render();
  } finally { syncing = false; }
}
function revoked() {
  localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(DATA_KEY);
  token = null; show("nokey");
  $(".empty").innerHTML = "<b>Dieser Zugang ist nicht mehr aktiv.</b><br>Bitte frag deinen Coach nach einem neuen Link.";
}

// ---------- Bild ----------
let scene = null;
function resolveScene() {
  scene = sceneById(cfg().scene);
  if ($("#img-sad").getAttribute("src") !== scene.sad.src) $("#img-sad").src = scene.sad.src;
  if ($("#img-strong").getAttribute("src") !== scene.strong.src) $("#img-strong").src = scene.strong.src;
  layoutScene();
}
function placeLayer(el, m, W, H) {
  const wide = W / H > .75;
  let s = Math.max(W * m.zoom / m.w, H * m.cover / m.h);
  if (wide) s = Math.min(s, H * 1.25 / m.h * Math.max(1, m.zoom * (m.cover ? 1 : .8)));
  const iw = m.w * s, ih = m.h * s;
  let x = W / 2 - m.fx * iw, y = H * m.ty - m.fy * ih;
  if (iw >= W) x = clamp(x, W - iw, 0); else x = (W - iw) / 2;
  y = Math.min(0, y); if (m.cover && ih >= H) y = Math.max(y, H - ih);
  Object.assign(el.style, { left: x + "px", top: y + "px", width: iw + "px", height: ih + "px" });
  el.classList.toggle("fade-x", iw < W - 1);
  el.classList.toggle("fade-y", y + ih < H - 1);
  return { x, y, iw, ih };
}
function layoutScene() {
  if (!scene) return;
  const W = innerWidth, H = Math.max(innerHeight, $("#probe").offsetHeight || 0);
  placeLayer($(".layer.sad"), scene.sad, W, H);
  const p = placeLayer($(".layer.strong"), scene.strong, W, H);
  Object.assign($("#glow").style, { left: p.x + scene.glow.x * p.iw + "px", top: p.y + scene.glow.y * p.ih + "px" });
}
addEventListener("resize", layoutScene);
function setScene(g) {
  const r = document.documentElement.style, sc = $("#scene");
  if (g == null) { r.setProperty("--mix", 1); r.setProperty("--bright", .5); r.setProperty("--glowop", 0); sc.classList.remove("rainy", "sparkle"); return; }
  r.setProperty("--mix", smooth(.38, .62, g).toFixed(3));
  r.setProperty("--bright", (.55 + .5 * g).toFixed(3));
  r.setProperty("--glowop", (Math.max(0, (g - .55) / .45) ** 1.4).toFixed(3));
  sc.classList.toggle("rainy", g < .2);
  sc.classList.toggle("sparkle", g >= .85);
}
const applyTheme = () => applyColors(theme(), rates());

// ---------- Heute ----------
let cur = todayDate();
function mood(g) {
  if (g < .2) return "Ein schwerer Tag. Das darf sein.";
  if (g < .4) return "Nicht so leicht heute.";
  if (g < .6) return "Es geht aufwärts.";
  if (g < .8) return "Schon richtig gut!";
  if (g < .95) return "Stark!";
  return "Volle Kraft!";
}
function rateButtons(c, sub, val, small) {
  return `<div class="rates ${small ? "small" : ""}" role="radiogroup" aria-label="${esc(sub ? sub.name : c.name)}">
    ${rates().map((r, i) => `<button class="rate ${val === i ? "on" : ""} ${i === 3 ? "best" : ""}" style="--c:${esc(r.color)};--on-c:${onColor(r.color)}" data-c="${esc(c.id)}" ${sub ? `data-s="${esc(sub.id)}"` : ""} data-v="${i}" role="radio" aria-checked="${val === i}"><span class="emo">${esc(r.emoji)}</span>${esc(r.label)}</button>`).join("")}
  </div>`;
}
function renderMotto() {
  const el = $("#motto-card"), m = cfg().motto || {}, on = cfg().motto_on;
  el.hidden = !on;
  if (!on) return;
  el.innerHTML = (m.text || "").trim()
    ? `<p class="motto-text">${esc(m.text.trim())}</p>`
    : `<p class="motto-empty">Dein Motto fehlt noch.</p><button class="pill" data-act="edit">Motto festlegen</button>`;
}
$("#motto-card").addEventListener("click", ev => { if (ev.target.closest("[data-act=edit]")) show("setup"); });
function renderToday() {
  const k = iso(cur), e = dayEntry(k);
  $("#day-label").textContent = dayLabel(cur);
  $("#day-next").disabled = k >= iso(todayDate());
  renderMotto();
  $("#cats").innerHTML = cats().length ? cats().map(c => {
    const v = catVal(e, c), subs = c.subs || [];
    const r = v == null ? null : rates()[rateIdx(v)];
    const head = `<div class="cat-head">
        <div class="cat-ico" style="--cc:${esc(c.color)}">${esc(c.emoji || "⭐")}</div>
        <div><h2 class="cat-title">${esc(c.name)}</h2><div class="cat-sub">${r == null ? (subs.length ? subs.map(s => esc(s.name)).join(" · ") : "Wie war es heute?") : (subs.length ? "Ø " : "") + esc(r.emoji + " " + r.label)}</div></div>
      </div>`;
    if (subs.length) {
      const sv = (e[c.id] && typeof e[c.id] === "object") ? e[c.id] : {};
      return `<article class="card cat">${head}${subs.map(s => `<div class="sub"><div class="sub-name">${esc(s.name)}</div>${rateButtons(c, s, sv[s.id], true)}</div>`).join("")}</article>`;
    }
    return `<article class="card cat">${head}${rateButtons(c, null, typeof e[c.id] === "number" ? e[c.id] : null)}</article>`;
  }).join("") : `<div class="card empty">Dein Coach hat noch keine Kategorien für dich angelegt.</div>`;

  const sc = dayScore(e, cats());
  setScene(sc.g);
  const name = (cfg().name || "").split(" ")[0];
  $("#pct").textContent = sc.g == null ? (name ? `Hallo ${name}!` : "Hallo!") : `${Math.round(sc.g * 100)} %`;
  $("#pct").classList.toggle("lit", sc.g != null && sc.g >= .6);
  $("#label").textContent = sc.g == null
    ? (k === iso(todayDate()) ? "Wie geht's dir heute?" : "An diesem Tag ist nichts eingetragen.")
    : mood(sc.g) + (sc.n < cats().length ? ` · ${sc.n} von ${cats().length}` : "");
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
  data.pending[k] = true; save();
  if (navigator.vibrate) navigator.vibrate(v === 3 ? [10, 40, 10] : 8);
  renderToday();
  clearTimeout(pushT); pushT = setTimeout(() => sync(), 800);
});
let pushT;
$("#day-prev").onclick = () => { cur = addDays(cur, -1); renderToday(); };
$("#day-next").onclick = () => { if (iso(cur) < iso(todayDate())) { cur = addDays(cur, 1); renderToday(); } };
$("#day-label").onclick = () => { cur = todayDate(); renderToday(); };

// ---------- Statistik ----------
let range = 7;
function renderStats() {
  if (!Object.keys(data.days).length) {
    $("#stats").innerHTML = `<div class="card empty">Noch keine Einträge.<br>Bewerte unter <b>Heute</b> deinen Tag – dann siehst du hier, wie stark dein Bild über die Zeit wird.</div>`;
    setScene(null); return;
  }
  const s = stats(data.days, cats(), rates(), range);
  setScene(s.avg);
  $("#stats").innerHTML = s.html;
}
$("#range").addEventListener("click", ev => {
  const b = ev.target.closest("button"); if (!b) return;
  range = +b.dataset.r;
  document.querySelectorAll("#range button").forEach(x => x.classList.toggle("on", x === b));
  renderStats();
});

// ---------- Einstellen ----------
let st;
function prefsChanged() {
  data.prefsPending = true; save();
  clearTimeout(st);
  $("#saved").textContent = "Gespeichert ✓";
  st = setTimeout(() => { $("#saved").textContent = "Änderungen werden automatisch gespeichert."; sync(); }, 1200);
}
function renderSetup() {
  const c = cfg();
  $("#s-motto").hidden = !c.motto_on;
  if (document.activeElement !== $("#m-text")) $("#m-text").value = (c.motto && c.motto.text) || "";
  $("#s-scenes").innerHTML = SCENES.map(s => `<button class="scene-opt ${c.scene === s.id ? "on" : ""}" data-scene="${s.id}" aria-label="${esc(s.name)}">
      <img src="${s.strong.src}" alt=""><img class="sad" src="${s.sad.src}" alt=""><span>${esc(s.name)}</span></button>`).join("");
  const t = theme();
  $("#s-themes").innerHTML = THEMES.map(x => `<button class="theme ${t.bg === x.bg && t.ac === x.ac ? "on" : ""}" data-theme="${x.id}" style="--t-bg:${x.bg};--t-ac:${x.ac}"><i></i>${x.name}</button>`).join("");
  $("#c-accent").value = t.ac; $("#c-bg").value = t.bg;
  $("#s-cats").innerHTML = cats().map(k => `<div class="cat-line"><span class="cat-ico" style="--cc:${esc(k.color)}">${esc(k.emoji || "⭐")}</span><div><b>${esc(k.name)}</b>${(k.subs || []).length ? `<div class="muted" style="margin:0">${k.subs.map(s => esc(s.name)).join(" · ")}</div>` : ""}</div></div>`).join("") || `<p class="muted">Noch keine.</p>`;
}
$("#m-text").addEventListener("input", ev => { data.cfg.motto = { ...(data.cfg.motto || {}), text: ev.target.value }; prefsChanged(); });
$("#s-scenes").addEventListener("click", ev => {
  const b = ev.target.closest("[data-scene]"); if (!b || !data.cfg) return;
  const old = cfg().scene, wasDefault = !cfg().theme || (theme().bg === themeFor(old).bg && theme().ac === themeFor(old).ac);
  data.cfg.scene = b.dataset.scene;
  if (wasDefault) data.cfg.theme = null; // Farben passen sich dem Motiv an, solange sie nicht selbst gewählt sind
  resolveScene(); applyTheme(); renderSetup(); prefsChanged();
});
$("#s-themes").addEventListener("click", ev => {
  const b = ev.target.closest("[data-theme]"); if (!b || !data.cfg) return;
  const t = THEMES.find(x => x.id === b.dataset.theme);
  data.cfg.theme = { bg: t.bg, ac: t.ac }; applyTheme(); renderSetup(); prefsChanged();
});
$("#c-accent").addEventListener("input", ev => { data.cfg.theme = { ...theme(), ac: ev.target.value }; applyTheme(); prefsChanged(); });
$("#c-bg").addEventListener("input", ev => { data.cfg.theme = { ...theme(), bg: ev.target.value }; applyTheme(); prefsChanged(); });
$("#c-reset").onclick = () => { data.cfg.theme = null; applyTheme(); renderSetup(); prefsChanged(); };
$("#btn-logout").onclick = () => {
  if (Object.keys(data.pending).length && !confirm("Es sind noch nicht alle Bewertungen übertragen. Trotzdem abmelden?")) return;
  if (!confirm("Von diesem Gerät abmelden? Um wieder hineinzukommen, brauchst du deinen persönlichen Link.")) return;
  localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(DATA_KEY);
  location.replace("./");
};

// ---------- Navigation ----------
function show(view) {
  document.querySelectorAll(".tabs button").forEach(b => b.classList.toggle("on", b.dataset.view === view));
  document.querySelectorAll(".view").forEach(v => v.classList.toggle("active", v.id === "view-" + view));
  $("#tabs").hidden = view === "nokey";
  window.scrollTo(0, 0);
  if (view === "stats") renderStats();
  else if (view === "setup") { renderSetup(); setScene(dayScore(dayEntry(iso(cur)), cats()).g); }
  else if (view === "today") renderToday();
}
let curView = "today";
$("#tabs").addEventListener("click", ev => {
  const b = ev.target.closest("button"); if (b) { curView = b.dataset.view; show(curView); }
});
function render() { applyTheme(); resolveScene(); show(curView); }

let tt;
function toast(msg) {
  const t = $("#toast"); t.textContent = msg; t.hidden = false;
  clearTimeout(tt); tt = setTimeout(() => { t.hidden = true; }, 2200);
}
const topbar = $(".top");
addEventListener("scroll", () => topbar.classList.toggle("scrolled", scrollY > 30), { passive: true });
document.addEventListener("visibilitychange", () => { if (!document.hidden && token) { if (curView === "today") renderToday(); sync(); } });
addEventListener("online", () => sync());

// ---------- Start ----------
if (preview) $("#preview-bar").hidden = false;
if (!token) { applyTheme(); resolveScene(); setScene(null); show("nokey"); }
else {
  if (data.cfg) render(); else { applyTheme(); resolveScene(); setScene(null); }
  sync(true);
}
setInterval(() => { if (!document.hidden && curView === "today" && token && $("#day-label").textContent === "Heute" && iso(cur) !== iso(todayDate())) { cur = todayDate(); renderToday(); } }, 60000);
if ("serviceWorker" in navigator && !preview) navigator.serviceWorker.register("sw.js").catch(() => {});
