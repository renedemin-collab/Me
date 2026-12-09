"use strict";
// me – Klienten-Ansicht. Kategorien kommen vom Coach (Server), Bewertungen werden lokal und auf dem Server gespeichert.
const { catIcon, iso, addDays, todayDate, esc, clamp, smooth, dayLabel, DEFAULT_RATES, sceneById, themeFor,
  isHex, onColor, applyTheme: applyColors, catVal, dayScore, rateIdx, stats } = MeShared;

const SB = "https://iictpaiwrrnpbyxvbiyl.supabase.co/rest/v1/rpc/";
const SB_KEY = "sb_publishable_1goVIveBhUOlLPlrsH9Tig_shwnLuKw";
const TOKEN_KEY = "me.client.token", DATA_KEY = "me.client.data";
const $ = s => document.querySelector(s);

// ---------- Zugang ----------
// Link: client.html#k=TOKEN
// Coach-Ansicht: #coach=1&k=TOKEN – Einträge werden beim Klienten gespeichert, das Gerät des Coachs bleibt aber in seiner eigenen me-Ansicht.
const hash = new URLSearchParams(location.hash.slice(1));
const coach = hash.get("coach") === "1" || hash.get("preview") === "1";
const clientId = hash.get("c") || "";
// Gerät mit eigenem me (Coach-Handy): ein geöffneter Klienten-Link wird nicht dauerhaft gespeichert
const ownerDevice = (() => { try {
  if (localStorage.getItem("me.owner") === "1") return true;
  return Object.keys((JSON.parse(localStorage.getItem("me.v1")) || {}).days || {}).length >= 3;
} catch (e) { return false; } })();
// Coach (und eigenes Gerät): Daten nur für diese Sitzung (Tab) merken
const store = (coach || ownerDevice) ? sessionStorage : localStorage;
if (coach && hash.get("k")) sessionStorage.setItem(TOKEN_KEY, hash.get("k"));
// Zugang auch aus ?k=… (so startet die App vom iPhone-Home-Bildschirm, die einen eigenen Speicher hat)
let token = hash.get("k") || new URLSearchParams(location.search).get("k");
if (token && !coach) store.setItem(TOKEN_KEY, token);
if (ownerDevice && !coach) { try { localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(DATA_KEY); } catch (e) {} }
if (!token) token = store.getItem(TOKEN_KEY);
// Klient: Zugang sichtbar in der Adresse behalten (?k=…), damit „Zum Home-Bildschirm“ ihn mitnimmt. Coach: Adresse bleibt wie sie ist.
if (!coach && token) history.replaceState(null, "", location.pathname + "?k=" + encodeURIComponent(token));
// Eigenes App-Profil für den Klienten: startet direkt mit seinem Zugang (statt der Startseite)
if (!coach && token) {
  const abs = p => new URL(p, location.href).href;
  const mf = { name: "me", short_name: "me", start_url: abs("client.html?k=" + encodeURIComponent(token)), scope: abs("./"), id: abs("client.html"),
    display: "standalone", background_color: "#0c0c0c", theme_color: "#0c0c0c", lang: "de",
    icons: [{ src: abs("icons/icon-192.png"), sizes: "192x192", type: "image/png" }, { src: abs("icons/icon-512.png"), sizes: "512x512", type: "image/png" }, { src: abs("icons/icon-maskable-512.png"), sizes: "512x512", type: "image/png", purpose: "maskable" }] };
  // Nur für Android/Chrome. Auf dem iPhone bewusst KEIN Manifest: Safari nimmt dann die aktuelle Adresse (mit ?k=) als Start.
  const isApple = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (!isApple) {
    const link = document.createElement("link"); link.rel = "manifest";
    link.href = "data:application/manifest+json;charset=utf-8," + encodeURIComponent(JSON.stringify(mf));
    document.head.appendChild(link);
  }
}

async function rpc(fn, body) {
  const r = await fetch(SB + fn, { method: "POST", headers: { apikey: SB_KEY, "Content-Type": "application/json" }, body: JSON.stringify(body || {}) });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

// ---------- Speicher ----------
// data = { cfg: {name, cats, rates, scene, theme, motto_on, motto}, days: {iso: entry}, pending: {iso: true}, prefsPending }
function load() {
  try { const d = JSON.parse(store.getItem(DATA_KEY)); if (d && d.token === token) return d; } catch (e) {}
  return null;
}
let data = load() || { token, cfg: null, days: {}, pending: {}, prefsPending: false };
// Löschfrist 12 Monate – auch auf dem Handy (gleiche Frist wie auf dem Server)
{ const limit = iso(addDays(todayDate(), -365)); for (const k of Object.keys(data.days || {})) if (k < limit) delete data.days[k]; }
function save() {
  try { store.setItem(DATA_KEY, JSON.stringify(data)); } catch (e) { toast("Speichern fehlgeschlagen"); }
}
const cfg = () => data.cfg || { name: "", cats: [], rates: null, scene: "loewe", theme: null, motto_on: false, motto: null };
const cats = () => (cfg().cats || []).filter(c => c && c.id);
const rates = () => { const r = cfg().rates; return Array.isArray(r) && r.length === 4 ? r : DEFAULT_RATES(); };
const theme = () => { const t = cfg().theme; return t && isHex(t.bg) && isHex(t.ac) ? t : themeFor(cfg().scene); };
const dayEntry = k => data.days[k] || {};

// ---------- Teilen mit dem Coach ----------
// Der Klient entscheidet, was der Coach sieht. Nicht Geteiltes verlässt das Handy nicht (wird vor dem Senden entfernt).
const SHARE_DEFAULT = { all: true, ratings: true, routinen: true, abschluss: true, sorgen: true, zrm: true };
const share = () => ({ ...SHARE_DEFAULT, ...(data.share || {}) });
const shares = key => { const s = share(); return s.all && s[key] !== false; };
const META = ["routinen", "abschluss", "motto"];
function forCoach(e) {
  if (!e || !share().all) return {};
  const out = {};
  for (const [k, v] of Object.entries(e)) {
    if (k === "routinen") { if (shares("routinen")) out.routinen = v; }
    else if (k === "motto") { if (shares("zrm")) out.motto = v; }
    else if (k === "abschluss") {
      const a = {};
      if (shares("abschluss")) for (const f of ["gut", "dank", "neu", "done"]) if (v[f] != null && v[f] !== "") a[f] = v[f];
      if (shares("sorgen") && (v.sorgen || []).length) a.sorgen = v.sorgen;
      if (Object.keys(a).length) out.abschluss = a;
    } else if (shares("ratings")) out[k] = v;
  }
  return out;
}
// Server-Tag + Privates vom Handy zusammenführen
function mergeDay(server, local) {
  if (!local) return server;
  if (!share().all) return local;
  const m = { ...(server || {}) };
  if (!shares("ratings")) for (const [k, v] of Object.entries(local)) if (!META.includes(k)) m[k] = v;
  if (!shares("routinen") && local.routinen) m.routinen = local.routinen;
  if (!shares("zrm") && local.motto) m.motto = local.motto;
  if ((!shares("abschluss") || !shares("sorgen")) && local.abschluss) {
    const a = { ...(m.abschluss || {}) }, la = local.abschluss;
    if (!shares("abschluss")) for (const f of ["gut", "dank", "neu", "done"]) if (la[f] != null) a[f] = la[f];
    if (!shares("sorgen") && la.sorgen) a.sorgen = la.sorgen;
    m.abschluss = a;
  }
  return m;
}
const hasPrivate = e => JSON.stringify(forCoach(e)) !== JSON.stringify(e || {});

// ---------- Abgleich ----------
let syncing = false;
function setSync(t) { $("#sync").textContent = t; }
async function pull() {
  const r = await rpc("me_client_load", { p_token: token });
  if (r === null) return false;
  // Server-Einträge übernehmen, außer Tage, die hier noch nicht hochgeladen sind; Privates bleibt vom Handy
  const days = {};
  for (const [k, v] of Object.entries(r.days || {})) days[k] = mergeDay(v, data.days[k]);
  for (const [k, v] of Object.entries(data.days)) if (!(k in days) && hasPrivate(v)) days[k] = v;
  for (const k of Object.keys(data.pending)) { if (data.days[k]) days[k] = data.days[k]; else delete days[k]; }
  if (!data.share && r.share && Object.keys(r.share).length) data.share = r.share; // neues Gerät: Einstellung übernehmen
  const keepMotto = data.cfg && (data.prefsPending || !shares("zrm"));
  const prefs = keepMotto ? { motto: data.cfg.motto } : {};
  data.cfg = { name: r.name, cats: r.cats || [], rates: r.rates, scene: r.scene, theme: r.theme, motto_on: r.motto_on, motto: r.motto, zrm: r.zrm || {}, resbild: r.resbild || null, mascots: r.mascots || [], routines: r.routines || [], adhs: !!r.adhs, minor: !!r.minor, consent: r.consent || null, termine: r.termine || [], ...prefs };
  data.days = days;
  save();
  return true;
}
async function push() {
  for (const k of Object.keys(data.pending)) {
    const ok = await rpc("me_client_day", { p_token: token, p_day: k, p_data: forCoach(data.days[k] || {}) });
    if (ok === false) throw new Error("revoked");
    delete data.pending[k]; save();
  }
  if (data.sharePending) {
    // Einstellung melden und alle Tage neu übertragen – so verschwindet nicht mehr Geteiltes auch vom Server
    await rpc("me_client_share", { p_token: token, p_share: share() });
    const all = {};
    for (const [k, v] of Object.entries(data.days)) all[k] = forCoach(v);
    if (Object.keys(all).length) { const n = await rpc("me_client_day_bulk", { p_token: token, p_days: all }); if (n === -1) throw new Error("revoked"); }
    data.sharePending = false; data.prefsPending = true; save();
  }
  if (data.prefsPending) {
    const c = cfg();
    await rpc("me_client_prefs", { p_token: token, p_scene: null, p_theme: null, p_motto: shares("zrm") ? (c.motto || null) : {} });
    data.prefsPending = false; save();
  }
}
let syncAgain = false, syncFailed = false;
async function sync(first) {
  if (!token) return;
  if (syncing) { syncAgain = true; return; } // läuft gerade: danach gleich noch einmal
  syncing = true; syncAgain = false; syncFailed = false;
  try {
    await push();
    const ok = await pull();
    if (!ok) { revoked(); return; }
    setSync(Object.keys(data.pending).length ? "Noch nicht alles übertragen" : "");
    const typing = document.activeElement && document.activeElement.tagName === "TEXTAREA";
    if (first) render();
    else if (!typing && !tag.isFeeding() && !tm.isEditing() && !document.querySelector("#view-setup.active")) render(true);
  } catch (e) {
    if (String(e.message) === "revoked") { revoked(); return; }
    setSync(Object.keys(data.pending).length ? "Offline – wird übertragen, sobald Internet da ist" : "");
    syncFailed = true;
    if (first) render();
  } finally {
    syncing = false;
    if (syncAgain || (!syncFailed && Object.keys(data.pending).length)) setTimeout(() => sync(), 300);
  }
}
// Alles übertragen (z. B. bevor der Coach zurückwechselt)
async function flushAll() {
  for (let i = 0; i < 20 && (syncing || Object.keys(data.pending).length || data.prefsPending); i++) {
    if (!syncing) await sync(); else await new Promise(r => setTimeout(r, 250));
    if (syncFailed) break;
  }
}
function revoked() {
  store.removeItem(TOKEN_KEY); store.removeItem(DATA_KEY);
  token = null; show("nokey");
  $(".empty").innerHTML = "<b>Dieser Zugang ist nicht mehr aktiv.</b><br>Bitte frag deinen Coach nach einem neuen Link.";
}

// ---------- Bild ----------
let scene = null;
function resolveScene() {
  scene = sceneById(cfg().scene);
  if ($("#img-sad").getAttribute("src") !== scene.sad.src) $("#img-sad").src = scene.sad.src;
  $("#layer-mid").hidden = !scene.mid;
  if (scene.mid && $("#img-mid").getAttribute("src") !== scene.mid.src) $("#img-mid").src = scene.mid.src;
  if ($("#img-strong").getAttribute("src") !== scene.strong.src) $("#img-strong").src = scene.strong.src;
  ["#img-mane", "#img-mane2"].forEach(sel => { const el = $(sel); el.hidden = !scene.mane; if (scene.mane && el.getAttribute("src") !== scene.mane) el.src = scene.mane; });
  { const t = $("#img-tint"); t.hidden = !scene.tint; if (scene.tint && t.getAttribute("src") !== scene.tint) t.src = scene.tint; }
  $("#rays").hidden = !scene.mane; $("#beams").hidden = !scene.beam;
  $("#scene").classList.toggle("has-mane", !!scene.mane);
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
  if (scene.mid) placeLayer($(".layer.mid"), scene.mid, W, H);
  const p = placeLayer($(".layer.strong"), scene.strong, W, H);
  const gx = p.x + scene.glow.x * p.iw, gy = p.y + scene.glow.y * p.ih;
  Object.assign($("#glow").style, { left: gx + "px", top: gy + "px" });
  Object.assign($("#rays").style, { left: gx + "px", top: gy + "px" });
  Object.assign($("#beams").style, { top: gy + "px" });
  $("#beams").style.setProperty("--gx", (gx / W * 100).toFixed(2) + "%");
}
addEventListener("resize", layoutScene);
function setScene(g) {
  const r = document.documentElement.style, sc = $("#scene");
  if (g == null) { r.setProperty("--mix", 1); r.setProperty("--bright", .4); r.setProperty("--glowop", 0); r.setProperty("--mane", 0); r.setProperty("--tint", 0); sc.classList.remove("rainy", "sparkle"); return; }
  // Mit Zwischenbild (Löwe): traurig → mittel (ab ~25 %) → stark (ab ~60 %); sonst direkt überblenden
  // Bildwechsel in klaren Stufen (nie zwei Motive halb übereinander); die CSS-Übergänge blenden beim Wechsel weich über.
  // Nur deckungsgleiche Bilder (Leuchtturm) werden stufenlos überblendet.
  if (scene && scene.blend) { r.setProperty("--mid", 0); r.setProperty("--mix", smooth(.38, .62, g).toFixed(3)); }
  else if (scene && scene.mid) { r.setProperty("--mid", g >= .3 ? 1 : 0); r.setProperty("--mix", g >= .6 ? 1 : 0); }
  else { r.setProperty("--mid", 0); r.setProperty("--mix", g >= .5 ? 1 : 0); }
  // von ganz dunkel (0 %) bis hell (100 %); die Mähne beginnt ab 45 % golden zu leuchten
  r.setProperty("--bright", ((.22 + .78 * g) * ((scene && scene.light) || 1)).toFixed(3)); // helle Motive etwas gedämpft, damit die Schrift lesbar bleibt
  r.setProperty("--mane", smooth(.45, 1, g).toFixed(3));
  r.setProperty("--tint", smooth(.5, .95, g).toFixed(3)); // Farbe kommt mit der Kraft (Rose rot, Kleid roségold, König golden)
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
    ${rates().map((r, i) => `<button class="rate ${val === i ? "on" : ""} ${i === 3 ? "best" : ""}" style="--c:${esc(r.color)};--on-c:${onColor(r.color)}" data-c="${esc(c.id)}" ${sub ? `data-s="${esc(sub.id)}"` : ""} data-v="${i}" role="radio" aria-checked="${val === i}"><span class="bulb"></span>${esc(r.label)}</button>`).join("")}
  </div>`;
}
function renderMotto() {
  const el = $("#motto-card"), m = cfg().motto || {}, z = zrm(), on = cfg().motto_on;
  const img = z.bild && cfg().resbild;
  const bild = z.bild && ((m.bild || "").trim() || (img ? " " : "")), body = z.body && (m.body || "").trim();
  if (!on && (bild || body)) {
    el.hidden = false;
    el.innerHTML = `<div class="motto-actions">${bild ? `<button class="pill ${mottoShow === "bild" ? "on" : ""}" data-act="bild">Mein Bild</button>` : ""}${body ? `<button class="pill ${mottoShow === "body" ? "on" : ""}" data-act="body">Im Körper</button>` : ""}</div>${mottoExtra(bild, body)}`;
    return;
  }
  el.hidden = !on;
  if (!on) return;
  const felt = !!dayEntry(iso(cur)).motto;
  el.innerHTML = (m.text || "").trim()
    ? `<p class="motto-text">${esc(m.text.trim())}</p><div class="motto-actions"><button class="pill ${felt ? "on" : ""}" data-act="felt">${felt ? "✓ Heute gespürt" : "Motto gespürt"}</button>${bild ? `<button class="pill ghost ${mottoShow === "bild" ? "on" : ""}" data-act="bild">Mein Bild</button>` : ""}${body ? `<button class="pill ghost ${mottoShow === "body" ? "on" : ""}" data-act="body">Im Körper</button>` : ""}</div>${mottoExtra(bild, body)}`
    : `<p class="motto-empty">Dein Motto fehlt noch.</p><button class="pill" data-act="edit">Motto festlegen</button>`;
}
let mottoShow = "";
const zrm = () => cfg().zrm || {};
const mottoExtra = (bild, body) => mottoShow === "bild" && bild ? `<div class="motto-body">${cfg().resbild ? `<img class="resbild-big" src="${cfg().resbild}" alt="Mein Ressourcenbild">` : ""}${bild.trim() ? `<p>${esc(bild.trim())}</p>` : ""}</div>` : mottoShow === "body" && body ? `<p class="motto-body">${esc(body)}</p>` : "";
$("#motto-card").addEventListener("click", ev => {
  const b = ev.target.closest("[data-act]"); if (!b) return;
  if (b.dataset.act === "edit") return show("setup");
  if (b.dataset.act === "felt") {
    const k = iso(cur), e = { ...dayEntry(k) };
    if (e.motto) delete e.motto; else e.motto = 1;
    setDay(k, e);
    if (navigator.vibrate) navigator.vibrate(e.motto ? [10, 40, 10] : 8);
    return renderMotto();
  }
  mottoShow = mottoShow === b.dataset.act ? "" : b.dataset.act; renderMotto();
});
// iPhone/iPad: Anleitung „Zum Home-Bildschirm“, solange me im Browser läuft
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
function renderInstall() {
  const el = $("#ios-install"); if (!el) return;
  let hide = false; try { hide = localStorage.getItem("me.ios.hint") === "x"; } catch (e) {}
  el.hidden = !isIOS || standalone || coach || hide;
}
function renderToday() {
  renderInstall();
  const k = iso(cur), e = dayEntry(k);
  $("#day-label").textContent = dayLabel(cur);
  $("#day-next").disabled = k >= iso(todayDate());
  renderMotto();
  $("#cats").innerHTML = cats().length ? cats().map(c => {
    const v = catVal(e, c), subs = c.subs || [];
    const r = v == null ? null : rates()[rateIdx(v)];
    const head = `<div class="cat-head">
        <div class="cat-ico ${v != null ? "done" : ""}" style="--cc:${esc(c.color)}">${catIcon(c)}</div>
        <div><h2 class="cat-title">${esc(c.name)}</h2><div class="cat-sub">${r == null ? (subs.length ? subs.map(s => esc(s.name)).join(" · ") : "Wie war es heute?") : (subs.length ? "Ø " : "") + esc(r.label)}</div></div>
      </div>`;
    const plan = zrm().plans && ((cfg().motto || {}).plans || {})[c.id];
    const hint = plan && plan.trim() && v != null && v < 1.5 ? `<div class="plan-hint"><b>Dein Wenn-Dann-Plan</b>${esc(plan.trim())}</div>` : "";
    if (subs.length) {
      const sv = (e[c.id] && typeof e[c.id] === "object") ? e[c.id] : {};
      return `<article class="card cat">${head}${subs.map(s => `<div class="sub"><div class="sub-name">${esc(s.name)}</div>${rateButtons(c, s, sv[s.id], true)}</div>`).join("")}${hint}</article>`;
    }
    return `<article class="card cat">${head}${rateButtons(c, null, typeof e[c.id] === "number" ? e[c.id] : null)}${hint}</article>`;
  }).join("") : `<div class="card empty">Dein Coach hat noch keine Kategorien für dich angelegt.</div>`;

  renderBanner();
  if (cfg().adhs) tm.render(); else $("#termine").innerHTML = "";
  tag.render();
  renderScore();
}
// ---------- Maskottchen (vom Coach hochgeladen, auf jeder Seite) ----------
// immer / an guten Tagen (ab 60 %) / an schweren Tagen (unter 40 %); erst sichtbar, sobald am Tag etwas eingetragen ist
let mascotKey = "";
function renderMascots() {
  const list = (cfg().mascots || []).filter(m => m && m.img);
  const g = dayScore(dayEntry(iso(cur)), cats(), cfg().routines).g;
  // Noch nichts eingetragen (z. B. neuer Tag): keine Maskottchen
  const vis = g == null ? [] : list.filter(m => m.when === "always" || (m.when === "good" && g >= .6) || (m.when === "hard" && g < .4));
  const key = vis.map(m => m.id + m.img.length + (m.text || "") + (m.name || "")).join("|");
  if (key === mascotKey) return;
  mascotKey = key;
  $("#mascots").innerHTML = vis.map((m, i) => `<button class="mascot" data-m="${esc(m.id)}" style="--d:${i * .7}s" aria-label="${esc(m.name || "Maskottchen")}"><img src="${m.img}" alt="" draggable="false"></button>`).join("");
  placeMascots();
}
// Sprechblase: Antippen der Blase, irgendwo anders oder nach 4 s schließt sie
let bubbleT;
function closeBubble() { clearTimeout(bubbleT); document.querySelectorAll(".mascot-bubble").forEach(x => x.remove()); }
document.addEventListener("click", ev => { if (!ev.target.closest(".mascot")) closeBubble(); });
// Ziehen: Maskottchen festhalten und verschieben – Platz wird je Seite auf diesem Gerät gemerkt. Doppelt antippen = zurück.
const POS_KEY = "me.client.mascotpos";
let mpos = {}; try { mpos = JSON.parse(store.getItem(POS_KEY)) || {}; } catch (e) {}
const curMView = () => $("#mascots").dataset.view || "today";
function placeMascots() {
  const p = mpos[curMView()] || {};
  document.querySelectorAll(".mascot").forEach(el => { const o = p[el.dataset.m] || [0, 0]; el.style.setProperty("--tx", o[0] + "px"); el.style.setProperty("--ty", o[1] + "px"); });
}
function savePos(id, x, y) {
  const v = curMView(); mpos[v] = mpos[v] || {};
  if (x === 0 && y === 0) delete mpos[v][id]; else mpos[v][id] = [Math.round(x), Math.round(y)];
  try { store.setItem(POS_KEY, JSON.stringify(mpos)); } catch (e) {}
}
let drag = null, justDragged = 0, lastTap = { id: "", t: 0 };
$("#mascots").addEventListener("pointerdown", ev => {
  const el = ev.target.closest(".mascot"); if (!el || ev.target.closest(".mascot-bubble")) return;
  const o = (mpos[curMView()] || {})[el.dataset.m] || [0, 0];
  drag = { el, id: el.dataset.m, sx: ev.clientX, sy: ev.clientY, ox: o[0], oy: o[1], moved: false, pid: ev.pointerId };
});
addEventListener("pointermove", ev => {
  if (!drag || ev.pointerId !== drag.pid) return;
  const dx = ev.clientX - drag.sx, dy = ev.clientY - drag.sy;
  if (!drag.moved && Math.hypot(dx, dy) < 8) return;
  if (!drag.moved) { drag.moved = true; drag.el.classList.add("dragging"); closeBubble(); try { drag.el.setPointerCapture(drag.pid); } catch (e) {} }
  ev.preventDefault();
  // im Bildschirm halten
  drag.el.style.setProperty("--tx", "0px"); drag.el.style.setProperty("--ty", "0px");
  const r = drag.el.getBoundingClientRect(), W = innerWidth, H = innerHeight;
  const x = Math.min(W - r.right + 4, Math.max(-r.left - 4, drag.ox + dx)), y = Math.min(H - r.bottom, Math.max(-r.top + 40, drag.oy + dy));
  drag.x = x; drag.y = y;
  drag.el.style.setProperty("--tx", x + "px"); drag.el.style.setProperty("--ty", y + "px");
}, { passive: false });
function endDrag() {
  if (!drag) return;
  if (drag.moved) {
    savePos(drag.id, drag.x ?? drag.ox, drag.y ?? drag.oy);
    drag.el.classList.remove("dragging"); drag.el.classList.remove("drop"); void drag.el.offsetWidth; drag.el.classList.add("drop");
    justDragged = Date.now();
    if (navigator.vibrate) navigator.vibrate(8);
  }
  drag = null;
}
addEventListener("pointerup", endDrag); addEventListener("pointercancel", endDrag);
$("#mascots").addEventListener("click", ev => {
  if (Date.now() - justDragged < 350) { ev.stopPropagation(); return; }
  const tapped = ev.target.closest("[data-m]");
  if (tapped && !ev.target.closest(".mascot-bubble")) {
    // doppelt antippen: zurück an den Standardplatz
    if (lastTap.id === tapped.dataset.m && Date.now() - lastTap.t < 350) {
      lastTap = { id: "", t: 0 }; closeBubble(); savePos(tapped.dataset.m, 0, 0); placeMascots();
      tapped.classList.remove("drop"); void tapped.offsetWidth; tapped.classList.add("drop"); return;
    }
    lastTap = { id: tapped.dataset.m, t: Date.now() };
  }
  if (ev.target.closest(".mascot-bubble")) { ev.stopPropagation(); return closeBubble(); }
  const b = ev.target.closest("[data-m]"); if (!b) return;
  const m = (cfg().mascots || []).find(x => x.id === b.dataset.m); if (!m) return;
  const open = b.querySelector(".mascot-bubble");
  closeBubble();
  if (open) return; // zweites Antippen schließt
  const t = (m.text || "").trim() || (m.name ? `Hallo, ich bin ${m.name}!` : "Hallo!");
  const bub = document.createElement("div"); bub.className = "mascot-bubble";
  bub.innerHTML = `${m.name ? `<b>${esc(m.name)}</b>` : ""}${esc(t)}`;
  b.appendChild(bub); b.classList.remove("hop"); void b.offsetWidth; b.classList.add("hop");
  if (navigator.vibrate) navigator.vibrate(10);
  bubbleT = setTimeout(closeBubble, 4000);
});
function renderScore() {
  renderMascots();
  const k = iso(cur), e = dayEntry(k);
  const sc = dayScore(e, cats(), cfg().routines);
  setScene(sc.g);
  const name = (cfg().name || "").split(" ")[0];
  $("#pct").textContent = sc.g == null ? (name ? `Hallo ${name}!` : "Hallo!") : `${Math.round(sc.g * 100)} %`;
  $("#pct").classList.toggle("lit", sc.g != null && sc.g >= .6);
  // wie in me: „Leuchtkraft“ beim Leuchtturm, „Kraft“ beim Löwen
  $("#pct-word").hidden = sc.g == null;
  $("#pct-word").textContent = (scene && scene.word) || "Kraft";
  $("#label").textContent = sc.g == null
    ? (k === iso(todayDate()) ? "Wie geht's dir heute?" : "An diesem Tag ist nichts eingetragen.")
    : mood(sc.g) + (sc.n < cats().length ? ` · ${sc.n} von ${cats().length}` : "") + (sc.bonus ? ` · Bonus +${Math.round(sc.bonus * 100)} %` : "");
}

// ---------- Routinen + Tagesabschluss (gemeinsamer Baustein tag.js) ----------
function setDay(k, e) {
  if (Object.keys(e).length) data.days[k] = e; else delete data.days[k];
  data.pending[k] = true; save();
  clearTimeout(pushT); pushT = setTimeout(() => sync(), 1500);
}
let abForce = false; // Coach: Tagesabschluss auch vor 19 Uhr zeigen
const tag = MeTag.create($("#tag"), {
  key: () => iso(cur), entry: dayEntry, save: setDay, changed: () => renderScore(),
  routines: () => cfg().routines || [], force: () => abForce, toast: t => toast(t),
  abschlussExtra: k => cfg().adhs && k === iso(todayDate()) ? MeTermine.ahead(cfg().termine) : "",
});

// ---------- Termine (Modul ADHS, vom Coach freigeschaltet) ----------
const termine = () => cfg().termine || (data.cfg ? (data.cfg.termine = []) : []);
function upsertTermin(row) {
  const list = termine(), i = list.findIndex(x => x.id === row.id);
  if (i >= 0) list[i] = row; else list.push(row);
  save();
}
const tm = MeTermine.create($("#termine"), {
  who: "client", list: termine, toast: t => toast(t), changed: () => renderBanner(),
  save: async t => {
    const row = await rpc("me_client_termin_save", { p_token: token, p_id: t.id, p_day: t.day, p_time: t.time, p_title: t.title, p_note: t.note });
    if (!row) throw new Error("off");
    upsertTermin(row);
  },
  del: async id => { await rpc("me_client_termin_delete", { p_token: token, p_id: id }); data.cfg.termine = termine().filter(x => x.id !== id); save(); },
  done: async (id, d) => { await rpc("me_client_termin_done", { p_token: token, p_id: id, p_done: d }); const t = termine().find(x => x.id === id); if (t) t.done = d; save(); },
});
function renderBanner() {
  const on = cfg().adhs && iso(cur) === iso(todayDate());
  $("#tm-banner").innerHTML = on ? MeTermine.todayBanner(termine()) : "";
}
$("#tm-banner").addEventListener("click", async ev => {
  const b = ev.target.closest("[data-tm-done]"); if (!b) return;
  try { await rpc("me_client_termin_done", { p_token: token, p_id: b.dataset.tmDone, p_done: true }); const t = termine().find(x => x.id === b.dataset.tmDone); if (t) t.done = true; save(); toast("Erledigt ✓"); }
  catch (e) { toast("Hat nicht geklappt – Internet an?"); }
  renderBanner(); tm.render();
});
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

// ---------- Tagebuch ----------
function renderTagebuch() {
  const sees = shares("abschluss");
  $("#tb-privacy").hidden = false;
  if (coach) { $("#tb-privacy").innerHTML = sees ? "👁 Der Klient teilt sein Tagebuch mit dir" : "🔒 Der Klient teilt sein Tagebuch nicht – hier steht nur, was auf diesem Gerät liegt"; } else
  $("#tb-privacy").innerHTML = sees ? "👁 Dein Coach kann dein Tagebuch lesen · <u>ändern</u>" : "🔒 Nur für dich – dein Coach sieht dein Tagebuch nicht · <u>ändern</u>";
  $("#tagebuch").innerHTML = MeTag.tagebuch(data.days, { search: $("#tb-search").value });
  setScene(dayScore(dayEntry(iso(todayDate())), cats(), cfg().routines).g);
}
$("#tb-search").addEventListener("input", renderTagebuch);
$("#tb-privacy").addEventListener("click", () => { curView = "setup"; show("setup"); setTimeout(() => $("#s-share").scrollIntoView({ behavior: "smooth", block: "start" }), 50); });

// ---------- Statistik ----------
let range = 7;
function renderStats() {
  if (!Object.keys(data.days).length) {
    $("#stats").innerHTML = `<div class="card empty">Noch keine Einträge.<br>Bewerte unter <b>Heute</b> deinen Tag – dann siehst du hier, wie stark dein Bild über die Zeit wird.</div>`;
    setScene(null); return;
  }
  const s = stats(data.days, cats(), rates(), range, sceneById(cfg().scene).word, cfg().routines);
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
function renderShare() {
  const s = share();
  // Coach sieht den Stand des Klienten, kann ihn aber nicht ändern (die Entscheidung trifft nur der Klient)
  $("#share-coach").hidden = !coach;
  document.querySelectorAll("[data-share]").forEach(b => {
    const k = b.dataset.share;
    b.setAttribute("aria-checked", k === "all" ? s.all : (s.all && s[k] !== false));
    b.disabled = coach || (k !== "all" && !s.all);
  });
  $("#share-subs").classList.toggle("off", !s.all);
}
document.querySelectorAll("[data-share]").forEach(b => b.addEventListener("click", () => {
  if (coach) return;
  const k = b.dataset.share, s = share();
  s[k] = !(k === "all" ? s.all : s[k] !== false);
  data.share = s; data.sharePending = true; save();
  renderShare();
  toast(k === "all" ? (s.all ? "Teilen mit dem Coach an" : "Dein Coach sieht jetzt nichts mehr") : "Gespeichert");
  clearTimeout(pushT); pushT = setTimeout(() => sync(), 600);
}));
function renderSetup() {
  renderShare();
  $("#btn-revoke").hidden = coach || !(window.ME_LEGAL && window.ME_LEGAL.ready && cfg().consent && !cfg().consent.revoked);
  renderRemind();
  const c = cfg();
  const z = zrm(), m = c.motto || {};
  $("#s-motto").hidden = !c.motto_on; $("#s-bild").hidden = !z.bild; $("#s-body").hidden = !z.body; $("#s-plans").hidden = !z.plans;
  if (document.activeElement !== $("#m-text")) $("#m-text").value = m.text || "";
  if (document.activeElement !== $("#m-bild")) $("#m-bild").value = m.bild || "";
  if (document.activeElement !== $("#m-body")) $("#m-body").value = m.body || "";
  // Ressourcenbild aus dem ZRM (vom Coach hochgeladen); ohne Bild nur die Frage
  $("#m-bild-img").hidden = !c.resbild; if (c.resbild) $("#m-bild-img").src = c.resbild;
  if (z.plans && !$("#m-plans").contains(document.activeElement)) $("#m-plans").innerHTML = cats().map(k => `<div class="plan-row"><label for="p-${esc(k.id)}">${esc(k.name)}</label>
    <textarea class="field" rows="2" id="p-${esc(k.id)}" data-plan="${esc(k.id)}" placeholder="Wenn …, dann …">${esc((m.plans || {})[k.id] || "")}</textarea></div>`).join("") || `<p class="muted">Noch keine Kategorien.</p>`;
  $("#s-cats").innerHTML = cats().map(k => `<div class="cat-line"><span class="cat-ico" style="--cc:${esc(k.color)}">${catIcon(k, 20)}</span><div><b>${esc(k.name)}</b>${(k.subs || []).length ? `<div class="muted" style="margin:0">${k.subs.map(s => esc(s.name)).join(" · ")}</div>` : ""}</div></div>`).join("") || `<p class="muted">Noch keine.</p>`;
}
$("#m-text").addEventListener("input", ev => { data.cfg.motto = { ...(data.cfg.motto || {}), text: ev.target.value }; prefsChanged(); });
$("#m-bild").addEventListener("input", ev => { data.cfg.motto = { ...(data.cfg.motto || {}), bild: ev.target.value }; prefsChanged(); });
$("#m-body").addEventListener("input", ev => { data.cfg.motto = { ...(data.cfg.motto || {}), body: ev.target.value }; prefsChanged(); });
$("#m-plans").addEventListener("input", ev => {
  const id = ev.target.dataset.plan; if (!id) return;
  const m = { ...(data.cfg.motto || {}) }; m.plans = { ...(m.plans || {}), [id]: ev.target.value };
  data.cfg.motto = m; prefsChanged();
});
// ---------- Erinnerungen (Web-Push, bis zu 4 Zeiten) ----------
const PUSH_KEY = "me.client.push", DEFAULT_TIMES = ["08:00", "12:00", "15:00", "19:00"];
const pushReg = () => { try { return JSON.parse(localStorage.getItem(PUSH_KEY)); } catch (e) { return null; } };
const pushSupported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const b64ToBytes = b64 => Uint8Array.from(atob((b64 + "=".repeat((4 - b64.length % 4) % 4)).replace(/-/g, "+").replace(/_/g, "/")), ch => ch.charCodeAt(0));
function readTimes() {
  const t = [...new Set([...document.querySelectorAll("[data-rm]")].map(el => el.value).filter(v => /^\d\d:\d\d$/.test(v)))].sort().slice(0, 4);
  return t.length ? t : null; // keine Zeiten = Standard
}
function renderRemind() {
  if (coach) { $("#s-remind").hidden = true; return; } // Coach schaut nur zu – sein Handy soll keine Klienten-Erinnerungen abonnieren
  const reg = pushReg(), times = (reg && reg.times) || DEFAULT_TIMES;
  $("#rm-switch").setAttribute("aria-checked", !!reg);
  document.querySelectorAll("[data-rm]").forEach((el, i) => { if (document.activeElement !== el) el.value = times[i] || ""; });
  $("#rm-times").classList.toggle("off", !reg);
  if (!pushSupported()) { $("#rm-switch").disabled = true; $("#rm-hint").textContent = "Dieses Handy kann keine Erinnerungen empfangen. Auf dem iPhone: me zuerst zum Home-Bildschirm hinzufügen und von dort öffnen."; }
  else if (Notification.permission === "denied") $("#rm-hint").textContent = "Mitteilungen sind für me blockiert. Erlaube sie in den Handy-Einstellungen (Chrome → Website-Einstellungen → Benachrichtigungen).";
}
async function pushSave(times) {
  const sw = await navigator.serviceWorker.ready;
  let sub = await sw.pushManager.getSubscription();
  if (!sub) {
    const vapid = await rpc("me_vapid");
    sub = await sw.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(vapid) });
  }
  const j = sub.toJSON();
  const ok = await rpc("me_client_push_on", { p_token: token, p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_times: times });
  if (ok === false) throw new Error("revoked");
  localStorage.setItem(PUSH_KEY, JSON.stringify({ endpoint: j.endpoint, times }));
}
async function pushOff() {
  const reg = pushReg();
  if (reg) { try { await rpc("me_client_push_off", { p_token: token, p_endpoint: reg.endpoint }); } catch (e) {} }
  localStorage.removeItem(PUSH_KEY);
  try { const sw = await navigator.serviceWorker.ready; const sub = await sw.pushManager.getSubscription(); if (sub) await sub.unsubscribe(); } catch (e) {}
}
$("#rm-switch").onclick = async () => {
  const btn = $("#rm-switch"); btn.disabled = true;
  try {
    if (pushReg()) { await pushOff(); toast("Erinnerungen aus"); }
    else {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") toast("Ohne Erlaubnis keine Erinnerungen");
      else {
        const times = readTimes();
        await pushSave(times);
        const sw = await navigator.serviceWorker.ready;
        sw.showNotification("me", { body: `Erinnerungen sind an: ${(times || DEFAULT_TIMES).map(t => t.replace(/^0/, "")).join(" · ")} Uhr`, icon: "icons/icon-192.png", tag: "me-test" });
        toast("Erinnerungen an");
      }
    }
  } catch (e) { toast("Hat nicht geklappt – Internet an?"); }
  btn.disabled = false; renderRemind();
};
let rmT;
$("#rm-times").addEventListener("change", () => {
  if (!pushReg()) { renderRemind(); return; }
  clearTimeout(rmT);
  rmT = setTimeout(async () => {
    try { await pushSave(readTimes()); toast("Zeiten gespeichert"); } catch (e) { toast("Speichern hat nicht geklappt"); }
    renderRemind();
  }, 400);
});
$("#rm-default").onclick = async () => {
  document.querySelectorAll("[data-rm]").forEach((el, i) => { el.value = DEFAULT_TIMES[i]; });
  if (pushReg()) { try { await pushSave(null); toast("Standardzeiten gespeichert"); } catch (e) { toast("Speichern hat nicht geklappt"); } }
  renderRemind();
};

$("#btn-logout").onclick = async () => {
  if (Object.keys(data.pending).length && !confirm("Es sind noch nicht alle Bewertungen übertragen. Trotzdem abmelden?")) return;
  if (!confirm("Von diesem Gerät abmelden? Um wieder hineinzukommen, brauchst du deinen persönlichen Link.")) return;
  await pushOff();
  store.removeItem(TOKEN_KEY); store.removeItem(DATA_KEY);
  location.replace("./");
};

// ---------- Navigation ----------
function show(view, keepScroll) {
  document.querySelectorAll(".tabs button").forEach(b => b.classList.toggle("on", b.dataset.view === view));
  document.querySelectorAll(".view").forEach(v => v.classList.toggle("active", v.id === "view-" + view));
  $("#tabs").hidden = view === "nokey" || view === "consent";
  $("#mascots").hidden = view === "nokey" || view === "consent";
  $("#mascots").dataset.view = view; closeBubble(); placeMascots(); // jede Seite hat ihren eigenen Platz
  if (view !== "nokey" && view !== "consent" && data.cfg) renderMascots();
  if (!keepScroll) window.scrollTo(0, 0);
  if (view === "stats") renderStats();
  else if (view === "tagebuch") renderTagebuch();
  else if (view === "setup") { renderSetup(); setScene(dayScore(dayEntry(iso(cur)), cats()).g); }
  else if (view === "today") renderToday();
}
let curView = "today";
$("#tabs").addEventListener("click", ev => {
  const b = ev.target.closest("button"); if (b) { curView = b.dataset.view; show(curView); }
});
function render(keepScroll) {
  applyTheme(); resolveScene();
  if (needConsent()) { renderConsent(); show("consent"); setScene(null); return; }
  show(curView, keepScroll);
}

// ---------- Einwilligung (Art. 9 DSGVO) ----------
// Erst aktiv, wenn in legal.js die Angaben zum Verantwortlichen stehen. Der Coach (Ansicht des Klienten) wird nicht gefragt.
function needConsent() {
  const L = window.ME_LEGAL, c = cfg().consent;
  return !!(L && L.ready && !coach && data.cfg && (!c || c.revoked || c.version !== L.version));
}
function renderConsent() {
  const minor = !!cfg().minor, name = (cfg().name || "").split(" ")[0];
  $("#cs-title").textContent = minor ? "Einwilligung der Eltern" : "Bevor es losgeht";
  $("#cs-intro").textContent = minor
    ? `${name || "Dein Kind"} nutzt „me“ im Coaching. Weil ${name || "es"} noch nicht 16 ist, braucht es die Einwilligung eines Elternteils.`
    : `Hallo${name ? " " + name : ""}! „me“ begleitet dein Coaching. Kurz das Wichtigste zum Datenschutz:`;
  $("#cs-parent").hidden = !minor;
  $("#cs-check-text").textContent = minor
    ? "Ich bin erziehungsberechtigt und willige ein, dass die Angaben meines Kindes – auch zur Gesundheit – wie in den Datenschutzhinweisen beschrieben verarbeitet werden. Ich kann jederzeit widerrufen."
    : "Ich willige ein, dass meine Angaben – auch zur Gesundheit – wie in den Datenschutzhinweisen beschrieben verarbeitet werden. Ich kann jederzeit widerrufen.";
  checkConsent();
}
function checkConsent() {
  $("#cs-go").disabled = !$("#cs-ok").checked || (cfg().minor && !$("#cs-parent-name").value.trim());
}
$("#cs-ok").addEventListener("change", checkConsent);
$("#cs-parent-name").addEventListener("input", checkConsent);
$("#cs-go").onclick = async () => {
  const minor = !!cfg().minor;
  const c = { version: window.ME_LEGAL.version, by: minor ? "parent" : "self", ...(minor ? { parent: $("#cs-parent-name").value.trim().slice(0, 80) } : {}) };
  $("#cs-go").disabled = true;
  try {
    const ok = await rpc("me_client_consent", { p_token: token, p_consent: c });
    if (ok === false) throw new Error("x");
    data.cfg.consent = { ...c, at: new Date().toISOString() }; save();
    toast("Danke – los geht's!"); render();
  } catch (e) { toast("Hat nicht geklappt – Internet an?"); checkConsent(); }
};
$("#btn-revoke").onclick = async () => {
  if (!confirm("Einwilligung widerrufen? Dein Coach sieht dann nichts mehr, alles Geteilte wird vom Server gelöscht. Deine Einträge bleiben auf deinem Handy.")) return;
  try {
    const s = share(); s.all = false; data.share = s; data.sharePending = true; save();
    await sync();
    await rpc("me_client_consent", { p_token: token, p_consent: { version: window.ME_LEGAL.version, revoked: true } });
    data.cfg.consent = { revoked: true }; save();
    toast("Einwilligung widerrufen"); render();
  } catch (e) { toast("Hat nicht geklappt – Internet an?"); }
};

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
if (coach) {
  const bar = $("#coach-bar"); bar.hidden = false;
  $("#coach-back").href = "coach.html" + (clientId ? "#c=" + encodeURIComponent(clientId) : "");
  $("#coach-back").addEventListener("click", async ev => {
    ev.preventDefault(); const href = ev.currentTarget.href;
    clearTimeout(pushT); $("#coach-back").textContent = "Speichert …";
    await flushAll();
    if (Object.keys(data.pending).length && !confirm("Nicht alles konnte übertragen werden (Internet?). Trotzdem zurück?")) { $("#coach-back").textContent = "← Coach"; return; }
    location.href = href;
  });
  $("#btn-logout").hidden = true;
  document.body.classList.add("as-coach");
}
if (!token) { applyTheme(); resolveScene(); setScene(null); show("nokey"); }
else {
  if (data.cfg) render(); else { applyTheme(); resolveScene(); setScene(null); }
  sync(true);
}
setInterval(() => { if (!document.hidden && curView === "today" && token && $("#day-label").textContent === "Heute" && iso(cur) !== iso(todayDate())) { cur = todayDate(); renderToday(); } }, 60000);
if ("serviceWorker" in navigator && !coach) navigator.serviceWorker.register("sw.js").catch(() => {});

// Coach: Tagesabschluss vor 19 Uhr testen
$("#coach-ab").onclick = () => {
  abForce = !abForce;
  $("#coach-ab").textContent = abForce ? "Abschluss ausblenden" : "Abschluss testen";
  $("#coach-ab").classList.toggle("on", abForce);
  if (curView !== "today") { curView = "today"; show("today"); } else renderToday();
  if (abForce) setTimeout(() => { const el = $(".abschluss"); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); }, 50);
};

$("#ios-hide").onclick = () => { try { localStorage.setItem("me.ios.hint", "x"); } catch (e) {} renderInstall(); };

// Auf dem eigenen Gerät: Hinweis + Weg zurück in die eigene me
if (ownerDevice && !coach && token) {
  const bar = document.createElement("div");
  bar.className = "owner-bar";
  bar.innerHTML = '<span>Klienten-Link geöffnet</span><a href="./">← Zu meiner me</a>';
  document.body.prepend(bar);
}
