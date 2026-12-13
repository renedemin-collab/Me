"use strict";
// me – Coach-Bereich: Klienten anlegen, Kategorien pflegen, Verlauf ansehen.
// Anmeldung mit dem sysSport-Zugang (Supabase Auth); Zugriff nur für Admins (RLS).
const { ICONS, catIcon, guessIcon, iso, addDays, todayDate, esc, uid, dayLabel, DEFAULT_RATES, CAT_COLORS, SCENES, THEMES, isHex, sceneById, themeFor, applyTheme,
  catVal, dayScore, rateIdx, stats } = MeShared;

const BASE = "https://iictpaiwrrnpbyxvbiyl.supabase.co";
const KEY = "sb_publishable_1goVIveBhUOlLPlrsH9Tig_shwnLuKw";
const SESSION_KEY = "me.coach.session";
const $ = s => document.querySelector(s);

// ---------- Anmeldung ----------
let session = null;
try { session = JSON.parse(localStorage.getItem(SESSION_KEY)); } catch (e) {}
function setSession(s) {
  session = s ? { access_token: s.access_token, refresh_token: s.refresh_token, expires_at: Date.now() + (s.expires_in || 3600) * 1000 } : null;
  if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session)); else localStorage.removeItem(SESSION_KEY);
  if (session) try { localStorage.setItem("me.coachdev", "1"); } catch (e) {}
}
async function auth(grant, body) {
  const r = await fetch(`${BASE}/auth/v1/token?grant_type=${grant}`, { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error_description || j.msg || "Anmeldung fehlgeschlagen");
  setSession(j); return j;
}
let refreshing = null;
async function token() {
  if (!session) throw new Error("login");
  if (Date.now() > session.expires_at - 60000) {
    refreshing = refreshing || auth("refresh_token", { refresh_token: session.refresh_token }).finally(() => { refreshing = null; });
    try { await refreshing; } catch (e) { setSession(null); throw new Error("login"); }
  }
  return session.access_token;
}
async function api(path, opt = {}) {
  const r = await fetch(`${BASE}/rest/v1/${path}`, {
    ...opt,
    headers: { apikey: KEY, Authorization: `Bearer ${await token()}`, "Content-Type": "application/json", ...(opt.prefer ? { Prefer: opt.prefer } : {}) },
  });
  if (r.status === 401) { setSession(null); throw new Error("login"); }
  if (!r.ok) throw new Error(await r.text());
  return r.status === 204 ? null : r.json();
}

// ---------- Daten ----------
let clients = [];
let daysBy = {}; // client_id -> { iso: entry }
let curId = null;
const cur = () => clients.find(c => c.id === curId);
const rates = c => Array.isArray(c.rates) && c.rates.length === 4 ? c.rates : DEFAULT_RATES();
const themeOf = c => c.theme && isHex(c.theme.bg) && isHex(c.theme.ac) ? c.theme : themeFor(c.scene);
const linkFor = c => new URL(`client.html#k=${c.token}`, location.href).href;

async function loadAll() {
  const since = iso(addDays(todayDate(), -200));
  const [cs, ds, ts, th] = await Promise.all([
    api("me_clients?select=*&order=name"),
    api(`me_client_days?select=client_id,day,data&day=gte.${since}`),
    api(`me_client_termine?select=*&day=gte.${iso(addDays(todayDate(), -30))}&order=day`),
    api("me_coach_themes?select=*&order=created_at").catch(() => []),
  ]);
  myThemes = th || [];
  clients = cs; daysBy = {};
  for (const c of clients) c.termine = ts.filter(t => t.client_id === c.id);
  for (const d of ds) (daysBy[d.client_id] = daysBy[d.client_id] || {})[d.day] = d.data;
}

// ---------- Ansichten ----------
function view(v) {
  document.querySelectorAll(".view").forEach(x => x.classList.toggle("active", x.id === "v-" + v));
  $("#btn-logout").hidden = v === "login";
  $("#title").textContent = v === "client" && cur() ? cur().name : v === "login" ? "Klienten" : "Meine Klienten";
  $("#btn-back").setAttribute("href", v === "client" ? "#" : "./");
  scrollTo(0, 0);
}
$("#btn-back").addEventListener("click", ev => {
  if ($("#v-client").classList.contains("active")) { ev.preventDefault(); curId = null; renderList(); view("list"); }
});

function renderList() {
  const now = todayDate();
  $("#list").innerHTML = clients.length ? clients.map(c => {
    const days = daysBy[c.id] || {}, keys = Object.keys(days).sort();
    const last = keys[keys.length - 1];
    const s = stats(days, c.cats || [], rates(c), 7, "Kraft", c.routines || []);
    const lastTxt = last ? "zuletzt: " + dayLabel(new Date(last + "T12:00:00")) : c.last_seen ? "noch nichts bewertet" : "Link noch nicht geöffnet";
    return `<button class="client-row ${c.active ? "" : "off"}" data-id="${c.id}">
      <span class="av">${esc(c.name.trim().slice(0, 1).toUpperCase())}</span>
      <span class="info"><b>${esc(c.name)}</b><span class="meta">${notShared(c) === "all" ? "🔒 teilt nichts · " : notShared(c).length ? "🔒 teilt teilweise · " : ""}${sceneById(c.scene).name} · ${(c.cats || []).length} Kategorien · ${lastTxt}${c.active ? "" : " · inaktiv"}</span></span>
      <span class="val">${s.avg == null ? "–" : Math.round(s.avg * 100) + " %"}<small>Ø 7 Tage</small></span>
    </button>`;
  }).join("") : `<div class="card empty">Noch keine Klienten. Leg unten den ersten an.</div>`;
  void now;
}
$("#list").addEventListener("click", ev => {
  const b = ev.target.closest("[data-id]"); if (!b) return;
  openClient(b.dataset.id);
});

$("#add-form").addEventListener("submit", async ev => {
  ev.preventDefault();
  const name = $("#add-name").value.trim(); if (!name) return;
  try {
    const [c] = await api("me_clients", { method: "POST", prefer: "return=representation", body: JSON.stringify({
      name, cats: [{ id: uid(), name: "Schlafen", icon: "schlafen", color: CAT_COLORS[0], subs: [] }], scene: "loewe" }) });
    clients.push(c); clients.sort((a, b) => a.name.localeCompare(b.name));
    $("#add-name").value = "";
    openClient(c.id, "kategorien");
    toast("Angelegt – jetzt Kategorien festlegen");
  } catch (e) { fail(e); }
});

// ---------- Klient ----------
let tab = "verlauf", range = 7;
function openClient(id, t) {
  curId = id; tab = t || "verlauf";
  view("client"); renderClient();
}
function renderClient() {
  const c = cur(); if (!c) return;
  $("#ctab-termine").hidden = !c.adhs;
  if (tab === "termine" && !c.adhs) tab = "verlauf";
  $("#btn-preview").href = `client.html#coach=1&c=${encodeURIComponent(c.id)}&k=${c.token}`;
  applyTheme(themeOf(c), rates(c));
  document.querySelectorAll("#ctabs button").forEach(b => b.classList.toggle("on", b.dataset.t === tab));
  document.querySelectorAll(".tpane").forEach(p => { p.hidden = p.id !== "t-" + tab; });
  if (tab === "verlauf") renderVerlauf();
  else if (tab === "kategorien") { renderCatEditor(); renderRoutineEditor(); renderRateEditor(); }
  else if (tab === "termine") tmCoach.render();
  else renderZugang();
}
$("#ctabs").addEventListener("click", ev => { const b = ev.target.closest("button"); if (b) { tab = b.dataset.t; renderClient(); } });

// Was der Klient nicht mit dir teilt (er entscheidet in seiner App)
const SHARE_LABELS = { ratings: "Bewertungen", routinen: "Routinen", abschluss: "Tagesabschluss & Tagebuch", sorgen: "Sorgen", zrm: "Motto & ZRM" };
function notShared(c) {
  const s = c.share || {};
  if (s.all === false) return "all";
  return Object.keys(SHARE_LABELS).filter(k => s[k] === false).map(k => SHARE_LABELS[k]);
}
function renderVerlauf() {
  { const c = cur(), ns = notShared(c), el = $("#c-share");
    el.hidden = !(ns === "all" || ns.length);
    el.innerHTML = ns === "all" ? `🔒 <b>${esc(c.name)}</b> teilt gerade nichts mit dir. Einträge bleiben nur auf dem Handy.`
      : `🔒 <b>${esc(c.name)}</b> teilt nicht: ${ns.map(esc).join(", ")}.`; }
  const c = cur(), days = daysBy[c.id] || {}, rs = rates(c), cs = c.cats || [];
  // ZRM des Klienten (nur eingeschaltete Bausteine mit Text)
  const mo = c.motto || {}, z = c.zrm || {}, t = x => (x || "").trim();
  const zparts = [
    c.motto_on && t(mo.text) ? `<p class="muted">Motto</p><p>„${esc(t(mo.text))}“</p>` : "",
    z.bild && (t(mo.bild) || c.resbild) ? `<p class="muted">Ressourcenbild</p>${c.resbild ? `<img class="zrm-img" src="${c.resbild}" alt="">` : ""}${t(mo.bild) ? `<p class="zrm-p">${esc(t(mo.bild))}</p>` : ""}` : "",
    z.body && t(mo.body) ? `<p class="muted">Im Körper</p><p class="zrm-p">${esc(t(mo.body))}</p>` : "",
    z.plans && Object.values(mo.plans || {}).some(t) ? `<p class="muted">Wenn-Dann-Pläne</p>${(c.cats || []).filter(k => t((mo.plans || {})[k.id])).map(k => `<p class="zrm-p"><b>${esc(k.name)}:</b> ${esc(t(mo.plans[k.id]))}</p>`).join("")}` : "",
  ].filter(Boolean);
  $("#c-motto").hidden = !zparts.length;
  $("#c-motto").innerHTML = zparts.join("");
  $("#c-stats").innerHTML = Object.keys(days).length ? stats(days, cs, rs, range, sceneById(c.scene).word, c.routines || []).html
    : `<div class="card empty">${c.last_seen ? "Noch keine Bewertungen." : "Der Klient hat seinen Link noch nicht geöffnet."}</div>`;
  const rows = [];
  for (let i = 0; i < range; i++) {
    const d = addDays(todayDate(), -i), e = days[iso(d)];
    if (!e) continue;
    const sc = dayScore(e, cs, c.routines || []);
    const parts = cs.map(k => {
      const v = catVal(e, k); if (v == null) return "";
      const subs = (k.subs || []).filter(s => e[k.id] && typeof e[k.id] === "object" && typeof e[k.id][s.id] === "number")
        .map(s => `${esc(s.name)} <i class="dot" style="background:${rs[e[k.id][s.id]].color}"></i>`);
      return `<span title="${esc(k.name)}"><span class="mini-ico">${catIcon(k, 15)}</span><i class="dot" style="background:${rs[rateIdx(v)].color}" title="${esc(rs[rateIdx(v)].label)}"></i>${subs.length ? ` <small>(${subs.join(", ")})</small>` : ""}</span>`;
    }).join("");
    const rl = (c.routines || []).filter(r => r && r.id && (r.name || "").trim());
    const rtHtml = rl.length && sc.rd ? `<div class="ab-show"><b>Routinen ${sc.rd}/${sc.rn}</b><div>${rl.map(r => `<span class="${e.routinen && e.routinen[r.id] ? "rt-ok" : "rt-no"}">${e.routinen && e.routinen[r.id] ? "✓" : "○"} ${esc(r.name)}</span>`).join(" · ")}</div></div>` : "";
    const ab = e.abschluss;
    const abHtml = ab ? `<div class="ab-show">${ab.done ? "<b>🌙 Abgeschlossen (+10 %)</b>" : "<b>🌙 Abschluss angefangen</b>"}
      ${[["gut", "Gut gelungen"], ["dank", "Dankbar für"], ["neu", "Neu erfahren"]].filter(([id]) => (ab[id] || "").trim()).map(([id, l]) => `<div><span>${l}:</span> ${esc(ab[id].trim())}</div>`).join("")}
      ${(ab.sorgen || []).map(x => `<div class="sorg"><span>Sorge (gefressen):</span> ${esc(x)}</div>`).join("")}</div>` : "";
    rows.push(`<div class="dayrow"><span class="d">${dayLabel(d)}</span><span class="p" style="color:${sc.g == null ? "var(--fg3)" : rs[rateIdx(sc.g * 3)].color}">${sc.g == null ? "–" : Math.round(sc.g * 100) + " %"}</span><span class="e">${parts}${e.motto ? '<span class="felt" title="Motto gespürt">★ Motto</span>' : ""}</span></div>${rtHtml}${abHtml}`);
  }
  $("#c-days").innerHTML = rows.join("") || `<p class="muted" style="margin:0">In diesem Zeitraum keine Einträge.</p>`;
}
$("#range").addEventListener("click", ev => {
  const b = ev.target.closest("button"); if (!b) return;
  range = +b.dataset.r;
  document.querySelectorAll("#range button").forEach(x => x.classList.toggle("on", x === b));
  renderVerlauf();
});

// Termine (Modul ADHS): Coach trägt ein, ändert, hakt ab
const tmCoach = MeTermine.create($("#c-termine"), {
  who: "coach", list: () => (cur() && cur().termine) || [], toast: t => toast(t),
  save: async t => {
    const c = cur(), body = { day: t.day, time: t.time, title: t.title, note: t.note };
    if (t.id) {
      const [row] = await api(`me_client_termine?id=eq.${t.id}`, { method: "PATCH", prefer: "return=representation", body: JSON.stringify({ ...body, updated_at: new Date().toISOString() }) });
      c.termine = c.termine.map(x => x.id === row.id ? row : x);
    } else {
      const [row] = await api("me_client_termine", { method: "POST", prefer: "return=representation", body: JSON.stringify({ ...body, client_id: c.id, by_coach: true }) });
      c.termine.push(row);
    }
  },
  del: async id => { await api(`me_client_termine?id=eq.${id}`, { method: "DELETE" }); cur().termine = cur().termine.filter(x => x.id !== id); },
  done: async (id, d) => { await api(`me_client_termine?id=eq.${id}`, { method: "PATCH", body: JSON.stringify({ done: d }) }); const t = cur().termine.find(x => x.id === id); if (t) t.done = d; },
});

// Speichern (gesammelt, damit nicht jeder Tastendruck einen Aufruf auslöst)
let saveT, saveFields = {};
function patch(fields, now) {
  const c = cur(); Object.assign(c, fields); Object.assign(saveFields, fields);
  clearTimeout(saveT);
  $("#saved").textContent = "Speichert …";
  saveT = setTimeout(flush, now ? 0 : 700);
}
async function flush() {
  const c = cur(), f = saveFields; saveFields = {};
  if (!c || !Object.keys(f).length) return;
  try {
    await api(`me_clients?id=eq.${c.id}`, { method: "PATCH", body: JSON.stringify(f) });
    $("#saved").textContent = "Gespeichert ✓";
  } catch (e) { Object.assign(saveFields, f); fail(e); $("#saved").textContent = "Nicht gespeichert – Internet?"; }
}
addEventListener("pagehide", flush);

// Kategorien-Editor
let pickerAt = -1;
const ccats = () => cur().cats || (cur().cats = []);
function renderCatEditor() {
  $("#s-cats").innerHTML = ccats().map((c, i) => `<div class="ecat" data-ci="${i}">
      <div class="ecat-row">
        <button class="ico-btn ${pickerAt === i ? "on" : ""}" data-act="icon" style="--cc:${esc(c.color || "#e3a54a")}" aria-label="Icon wählen">${catIcon(c)}</button>
        <input class="field name" data-f="name" value="${esc(c.name)}" maxlength="40" placeholder="Name der Kategorie">
        <input class="field hex sm" data-hex value="${esc((c.color || "#e3a54a").toLowerCase())}" maxlength="7" spellcheck="false" autocomplete="off" aria-label="Farbcode">
        <input type="color" data-f="color" value="${esc(c.color || "#e3a54a")}" aria-label="Farbe">
      </div>
      ${pickerAt === i ? `<div class="ico-grid">${Object.entries(ICONS).map(([id, [label]]) => `<button class="ico-opt ${(c.icon || guessIcon(c.name)) === id ? "on" : ""}" data-act="pick" data-icon="${id}" title="${label}" aria-label="${label}">${catIcon({ icon: id })}<span>${label}</span></button>`).join("")}</div>` : ""}
      ${(c.subs || []).length ? `<div class="esubs">${c.subs.map((s, j) => `<div class="esub"><input class="field" data-sub="${j}" value="${esc(s.name)}" maxlength="40" placeholder="Unterkategorie"><button class="x" data-act="sub-del" data-sj="${j}" aria-label="Unterkategorie löschen">×</button></div>`).join("")}</div>` : ""}
      <div class="ecat-actions">
        <button class="btn small grow" data-act="sub-add">+ Unterkategorie</button>
        <button class="btn small" data-act="up" ${i === 0 ? "disabled" : ""} aria-label="Nach oben">↑</button>
        <button class="btn small" data-act="down" ${i === ccats().length - 1 ? "disabled" : ""} aria-label="Nach unten">↓</button>
        <button class="btn small danger" data-act="del">Löschen</button>
      </div>
    </div>`).join("") || `<p class="muted">Noch keine Kategorien.</p>`;
}
const saveCats = now => patch({ cats: ccats() }, now);
$("#s-cats").addEventListener("input", ev => {
  const t = ev.target, box = t.closest(".ecat"); if (!box) return;
  const c = ccats()[+box.dataset.ci];
  // Farbe: Farbwähler und Farbcode-Feld halten sich gegenseitig aktuell
  if (t.hasAttribute("data-hex")) {
    const h = parseHex(t.value); t.classList.toggle("bad", !h && !!t.value.trim()); if (!h) return;
    c.color = h; box.querySelector('[data-f="color"]').value = h; box.querySelector(".ico-btn").style.setProperty("--cc", h);
    return saveCats();
  }
  if (t.dataset.f === "color") { const hx = box.querySelector("[data-hex]"); hx.value = t.value; hx.classList.remove("bad"); box.querySelector(".ico-btn").style.setProperty("--cc", t.value); }
  if (t.dataset.f) c[t.dataset.f] = t.value;
  else if (t.dataset.sub != null) c.subs[+t.dataset.sub].name = t.value;
  saveCats();
});
$("#s-cats").addEventListener("click", ev => {
  const b = ev.target.closest("[data-act]"); if (!b) return;
  const i = +b.closest(".ecat").dataset.ci, list = ccats(), c = list[i], act = b.dataset.act;
  if (act === "icon") { pickerAt = pickerAt === i ? -1 : i; renderCatEditor(); return; }
  if (act === "pick") { c.icon = b.dataset.icon; delete c.emoji; pickerAt = -1; saveCats(true); renderCatEditor(); return; }
  pickerAt = -1;
  if (act === "sub-add") {
    (c.subs = c.subs || []).push({ id: uid(), name: "" });
    saveCats(); renderCatEditor();
    const ins = document.querySelectorAll(`.ecat[data-ci="${i}"] [data-sub]`); ins[ins.length - 1].focus();
    return;
  }
  if (act === "sub-del") {
    const s = c.subs[+b.dataset.sj];
    if (s.name && !confirm(`Unterkategorie „${s.name}“ löschen? Bisherige Bewertungen dazu zählen dann nicht mehr.`)) return;
    c.subs.splice(+b.dataset.sj, 1);
  } else if (act === "up" && i > 0) [list[i - 1], list[i]] = [list[i], list[i - 1]];
  else if (act === "down" && i < list.length - 1) [list[i + 1], list[i]] = [list[i], list[i + 1]];
  else if (act === "del") {
    if (!confirm(`Kategorie „${c.name || "ohne Name"}“ löschen? Bisherige Bewertungen dazu zählen dann nicht mehr.`)) return;
    list.splice(i, 1);
  }
  saveCats(true); renderCatEditor();
});
$("#cat-add").onclick = () => {
  ccats().push({ id: uid(), name: "", color: CAT_COLORS[ccats().length % CAT_COLORS.length], subs: [] });
  saveCats(); renderCatEditor();
  const ins = document.querySelectorAll("#s-cats .name"); ins[ins.length - 1].focus();
};

// Bewertungsstufen
function renderRateEditor() {
  $("#s-rates").innerHTML = rates(cur()).map((r, i) => `<div class="erate" data-ri="${i}">
      <span class="rate-dot" style="background:${esc(r.color)}"></span>
      <input class="field" data-f="label" value="${esc(r.label)}" maxlength="14" aria-label="Wort Stufe ${i + 1}">
      <input class="field hex sm" data-hex value="${esc(r.color.toLowerCase())}" maxlength="7" spellcheck="false" autocomplete="off" aria-label="Farbcode Stufe ${i + 1}">
      <input type="color" data-f="color" value="${esc(r.color)}" aria-label="Farbe Stufe ${i + 1}">
    </div>`).join("");
}
$("#s-rates").addEventListener("input", ev => {
  const t = ev.target, row = t.closest(".erate"); if (!row) return;
  const rs = rates(cur()).map(r => ({ ...r }));
  if (t.hasAttribute("data-hex")) {
    const h = parseHex(t.value); t.classList.toggle("bad", !h && !!t.value.trim()); if (!h) return;
    rs[+row.dataset.ri].color = h; row.querySelector('[data-f="color"]').value = h; row.querySelector(".rate-dot").style.background = h;
    return patch({ rates: rs });
  }
  if (!t.dataset.f) return;
  if (t.dataset.f === "color") { row.querySelector("[data-hex]").value = t.value; row.querySelector(".rate-dot").style.background = t.value; }
  rs[+row.dataset.ri][t.dataset.f] = t.value;
  patch({ rates: rs });
});
// Routinen (bis zu 5)
const croutines = () => cur().routines || (cur().routines = []);
function renderRoutineEditor() {
  const list = croutines();
  $("#s-routines").innerHTML = list.map((r, i) => `<div class="esub rt-edit" data-ri="${i}">
      <input class="field" data-rt-name value="${esc(r.name)}" maxlength="60" placeholder="z. B. 10 Minuten spazieren">
      <button class="x" data-act="rt-up" ${i === 0 ? "disabled" : ""} aria-label="Nach oben">↑</button>
      <button class="x" data-act="rt-del" aria-label="Routine löschen">×</button></div>`).join("") || `<p class="muted">Noch keine Routinen.</p>`;
  $("#rt-add").disabled = list.length >= 5;
  $("#rt-add").textContent = list.length >= 5 ? "Maximal 5 Routinen" : "+ Routine";
}
$("#s-routines").addEventListener("input", ev => {
  const row = ev.target.closest("[data-ri]"); if (!row) return;
  croutines()[+row.dataset.ri].name = ev.target.value;
  patch({ routines: croutines() });
});
$("#s-routines").addEventListener("click", ev => {
  const b = ev.target.closest("[data-act]"); if (!b) return;
  const i = +b.closest("[data-ri]").dataset.ri, list = croutines();
  if (b.dataset.act === "rt-del") {
    if (list[i].name && !confirm(`Routine „${list[i].name}“ löschen?`)) return;
    list.splice(i, 1);
  } else if (b.dataset.act === "rt-up" && i > 0) [list[i - 1], list[i]] = [list[i], list[i - 1]];
  patch({ routines: list }, true); renderRoutineEditor();
});
$("#rt-add").onclick = () => {
  if (croutines().length >= 5) return;
  croutines().push({ id: uid(), name: "" });
  patch({ routines: croutines() }); renderRoutineEditor();
  const ins = document.querySelectorAll("#s-routines [data-rt-name]"); ins[ins.length - 1].focus();
};
$("#rates-reset").onclick = () => { patch({ rates: null }, true); renderRateEditor(); };

// Zugang
function renderZugang() {
  const c = cur();
  $("#c-link").value = linkFor(c);
  $("#c-minor").setAttribute("aria-checked", !!c.minor);
  $("#c-consent").textContent = consentText(c);
  $("#c-invite").value = shareText(c, linkFor(c));
  $("#c-name").value = c.name; $("#c-note").value = c.note || "";
  $("#c-scene").innerHTML = SCENES.map(s => `<option value="${s.id}" ${c.scene === s.id ? "selected" : ""}>${s.name}</option>`).join("");
  renderThemes();
  $("#c-motto-on").setAttribute("aria-checked", !!c.motto_on);
  document.querySelectorAll("[data-zrm]").forEach(b => b.setAttribute("aria-checked", !!(c.zrm || {})[b.dataset.zrm]));
  renderResbild(); renderMascots();
  $("#c-adhs").setAttribute("aria-checked", !!c.adhs);
  $("#c-active").setAttribute("aria-checked", !!c.active);
}
$("#c-name").addEventListener("input", ev => { const v = ev.target.value.trim(); if (v) { patch({ name: v }); $("#title").textContent = v; } });
$("#c-note").addEventListener("input", ev => patch({ note: ev.target.value }));
$("#c-scene").addEventListener("change", ev => { patch({ scene: ev.target.value, theme: null }, true); applyTheme(themeOf(cur()), rates(cur())); renderThemes(); });
// Farben: Vorlagen (fest + eigene), Farbwähler oder Code eintippen, eigene Vorlagen speichern
let myThemes = [];
const allThemes = () => THEMES.concat(myThemes.map(x => ({ ...x, mine: true })));
function renderThemes() {
  const t = themeOf(cur()), lc = s => (s || "").toLowerCase();
  $("#c-themes").innerHTML = allThemes().map(x => `<button class="theme ${lc(t.bg) === lc(x.bg) && lc(t.ac) === lc(x.ac) ? "on" : ""}" data-theme="${esc(x.id)}" style="--t-bg:${esc(x.bg)};--t-ac:${esc(x.ac)}"><i></i>${esc(x.name)}${x.mine ? `<b class="del" data-del-theme="${esc(x.id)}" role="button" aria-label="Vorlage löschen">×</b>` : ""}</button>`).join("");
  $("#c-accent").value = lc(t.ac); $("#c-bg").value = lc(t.bg);
  if (document.activeElement !== $("#c-accent-hex")) $("#c-accent-hex").value = lc(t.ac);
  if (document.activeElement !== $("#c-bg-hex")) $("#c-bg-hex").value = lc(t.bg);
}
function setTheme(t) { patch({ theme: t }); applyTheme(themeOf(cur()), rates(cur())); renderThemes(); }
$("#c-themes").addEventListener("click", async ev => {
  const del = ev.target.closest("[data-del-theme]");
  if (del) {
    ev.stopPropagation();
    const x = myThemes.find(y => y.id === del.dataset.delTheme); if (!x || !confirm(`Vorlage „${x.name}“ löschen? Klienten behalten ihre Farben.`)) return;
    try { await api(`me_coach_themes?id=eq.${x.id}`, { method: "DELETE" }); myThemes = myThemes.filter(y => y !== x); renderThemes(); } catch (e) { fail(e); }
    return;
  }
  const b = ev.target.closest("[data-theme]"); if (!b) return;
  const x = allThemes().find(y => y.id === b.dataset.theme); setTheme({ bg: x.bg.toLowerCase(), ac: x.ac.toLowerCase() });
});
$("#c-accent").addEventListener("input", ev => setTheme({ ...themeOf(cur()), ac: ev.target.value }));
$("#c-bg").addEventListener("input", ev => setTheme({ ...themeOf(cur()), bg: ev.target.value }));
// Code eintippen: #rgb, #rrggbb, mit oder ohne #
const parseHex = v => { let h = (v || "").trim().replace(/^#/, "").toLowerCase(); if (/^[0-9a-f]{3}$/.test(h)) h = h.split("").map(c => c + c).join(""); return /^[0-9a-f]{6}$/.test(h) ? "#" + h : null; };
[["#c-accent-hex", "ac"], ["#c-bg-hex", "bg"]].forEach(([sel, key]) => {
  $(sel).addEventListener("input", ev => { const h = parseHex(ev.target.value); ev.target.classList.toggle("bad", !h && ev.target.value.trim().length > 0); if (h) setTheme({ ...themeOf(cur()), [key]: h }); });
  $(sel).addEventListener("blur", () => renderThemes());
});
$("#c-save-theme").onclick = async () => {
  const t = themeOf(cur()), name = (prompt("Name der Farbvorlage (z. B. Oliv):", "") || "").trim().slice(0, 30);
  if (!name) return;
  try {
    const [row] = await api("me_coach_themes", { method: "POST", prefer: "return=representation", body: JSON.stringify({ name, bg: t.bg, ac: t.ac }) });
    myThemes.push(row); renderThemes(); toast(`Vorlage „${name}“ gespeichert – für alle Klienten wählbar`);
  } catch (e) { fail(e); }
};
$("#c-adhs").onclick = () => { patch({ adhs: !cur().adhs }, true); renderZugang(); $("#ctab-termine").hidden = !cur().adhs; };
document.querySelectorAll("[data-zrm]").forEach(b => { b.onclick = () => { const z = { ...(cur().zrm || {}) }; z[b.dataset.zrm] = !z[b.dataset.zrm]; patch({ zrm: z }, true); renderZugang(); }; });
// ZRM-Ressourcenbild: hochladen (verkleinert auf max. 1000 px, JPEG) und beim Klienten zeigen
// Bild robust einlesen: erst createImageBitmap, sonst über <img> (Objekt-URL, dann Daten-URL)
const readDataUrl = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(f); });
const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("img")); i.src = src; });
async function decodeImage(file) {
  try { return await createImageBitmap(file); } catch (e) {}
  const u = URL.createObjectURL(file);
  try { return await loadImg(u); } catch (e) {} finally { setTimeout(() => URL.revokeObjectURL(u), 5000); }
  return await loadImg(await readDataUrl(file));
}
function drawScaled(img, max) {
  const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
  if (!w || !h) throw new Error("leer");
  const s = Math.min(1, max / Math.max(w, h));
  const cv = document.createElement("canvas"); cv.width = Math.round(w * s); cv.height = Math.round(h * s);
  cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
  return cv;
}
function uploadError(file) {
  const t = (file.type || file.name.split(".").pop() || "").toLowerCase();
  if (/heic|heif/.test(t)) return "Dieses Format (HEIC) kann der Browser nicht lesen – bitte als JPG oder PNG speichern.";
  return `Bild konnte nicht gelesen werden${t ? " (" + t + ")" : ""} – bitte als JPG oder PNG versuchen.`;
}
// Sofort speichern und auf das Ergebnis warten
async function saveNow(fields) {
  const c = cur();
  await api(`me_clients?id=eq.${c.id}`, { method: "PATCH", body: JSON.stringify(fields) });
  Object.assign(c, fields);
}
async function shrinkImage(file, max = 1000, q = .82) {
  const bmp = await decodeImage(file);
  const cv = drawScaled(bmp, max);
  let url = cv.toDataURL("image/jpeg", q);
  if (url.length > 650000) url = cv.toDataURL("image/jpeg", .6);
  return url;
}
// Maskottchen (bis zu 4): Bild (PNG, Transparenz bleibt), Name, wann es auftaucht, Satz
const WHEN = { always: "immer", good: "an guten Tagen (ab 60 %)", hard: "an schweren Tagen (unter 40 %)" };
async function shrinkPng(file, max = 420) {
  const img = await decodeImage(file);
  let url = drawScaled(img, max).toDataURL("image/png");
  if (url.length > 450000) url = drawScaled(img, 300).toDataURL("image/png");
  return url;
}
const mascots = () => cur().mascots || (cur().mascots = []);
function renderMascots() {
  const list = mascots();
  $("#c-mascots").innerHTML = list.map((m, i) => `<div class="mascot-edit" data-mi="${i}">
      <img src="${m.img}" alt="">
      <div class="stack">
        <input class="field" data-mf="name" value="${esc(m.name || "")}" maxlength="30" placeholder="Name, z. B. Wut">
        <select class="field" data-mf="when">${Object.entries(WHEN).map(([k, l]) => `<option value="${k}" ${m.when === k ? "selected" : ""}>Zeigt sich ${l}</option>`).join("")}</select>
        <input class="field" data-mf="text" value="${esc(m.text || "")}" maxlength="120" placeholder="Sein Satz, z. B. Ich passe auf dich auf!">
        <button class="btn small danger" data-mdel>Entfernen</button>
      </div></div>`).join("");
  $("#c-mascot-add").hidden = list.length >= 4;
}
$("#c-mascot-file").addEventListener("change", async ev => {
  const f = ev.target.files[0]; ev.target.value = ""; if (!f || mascots().length >= 4) return;
  let img;
  try { img = await shrinkPng(f); } catch (e) { toast(uploadError(f)); return; }
  const list = [...mascots(), { id: uid(), name: "", img, when: mascots().length ? "hard" : "good", text: "" }];
  try { toast("Wird gespeichert …"); await saveNow({ mascots: list }); renderMascots(); toast("Maskottchen gespeichert ✓ – jetzt Namen eintragen"); }
  catch (e) { fail(e); }
});
$("#c-mascots").addEventListener("input", ev => {
  const row = ev.target.closest("[data-mi]"), f = ev.target.dataset.mf; if (!row || !f) return;
  mascots()[+row.dataset.mi][f] = ev.target.value; patch({ mascots: mascots() });
});
$("#c-mascots").addEventListener("click", ev => {
  if (!ev.target.closest("[data-mdel]")) return;
  const i = +ev.target.closest("[data-mi]").dataset.mi;
  if (!confirm("Maskottchen entfernen?")) return;
  mascots().splice(i, 1); patch({ mascots: mascots() }, true); renderMascots();
});
function renderResbild() {
  const c = cur(), on = !!(c.zrm || {}).bild;
  $("#c-resbild").hidden = !on;
  $("#c-resbild-img").hidden = !c.resbild; if (c.resbild) $("#c-resbild-img").src = c.resbild;
  $("#c-resbild-del").hidden = !c.resbild;
}
$("#c-resbild-file").addEventListener("change", async ev => {
  const f = ev.target.files[0]; ev.target.value = ""; if (!f) return;
  let url;
  try { url = await shrinkImage(f); } catch (e) { toast(uploadError(f)); return; }
  try { toast("Wird gespeichert …"); await saveNow({ resbild: url }); renderResbild(); toast("Ressourcenbild gespeichert ✓"); }
  catch (e) { fail(e); }
});
$("#c-resbild-del").onclick = () => { if (!confirm("Ressourcenbild entfernen?")) return; patch({ resbild: null }, true); renderResbild(); };
$("#c-motto-on").onclick = () => { patch({ motto_on: !cur().motto_on }, true); renderZugang(); };
$("#c-active").onclick = () => {
  if (cur().active && !confirm("Zugang sperren? Der Klient kann die App dann nicht mehr nutzen, bis du ihn wieder aktivierst.")) return;
  patch({ active: !cur().active }, true); renderZugang();
};
$("#btn-copy").onclick = async () => {
  try { await navigator.clipboard.writeText(linkFor(cur())); toast("Link kopiert"); }
  catch (e) { $("#c-link").select(); toast("Link markiert – jetzt kopieren"); }
};
// Teilen-Text: an den Klienten oder (minderjährig) an die Eltern, mit Datenschutz-Link
function shareText(c, url) {
  // Persönlicher Link zuerst (der Datenschutz-Link darunter führt nicht in die eigene Ansicht)
  const ds = new URL("datenschutz.html", location.href).href, first = c.name.trim().split(" ")[0];
  return c.minor
    ? `Hallo! Hier ist der persönliche Zugang zur App „me“ für ${first}:\n\n👉 ${url}\n\nBitte genau diesen Link auf ${first}s Handy öffnen (iPhone: in Safari) – beim ersten Öffnen bestätigt ein Elternteil kurz die Einwilligung zum Datenschutz. Danach „Zum Home-Bildschirm“ hinzufügen.\n\nDatenschutzhinweise zum Nachlesen: ${ds}`
    : `Hi ${first}! Hier ist dein persönlicher Zugang zu „me“:\n\n👉 ${url}\n\nGenau diesen Link öffnen (iPhone: in Safari), kurz die Einwilligung zum Datenschutz bestätigen und dann „Zum Home-Bildschirm“ hinzufügen.\n\nDatenschutzhinweise zum Nachlesen: ${ds}`;
}
$("#btn-copy-invite").onclick = async () => {
  const t = $("#c-invite"), text = t.value;
  try { await navigator.clipboard.writeText(text); toast("Text kopiert – jetzt in WhatsApp einfügen"); }
  catch (e) { t.focus(); t.select(); try { document.execCommand("copy"); toast("Text kopiert"); } catch (x) { toast("Text markiert – jetzt kopieren"); } }
};
$("#btn-share").onclick = async () => {
  const c = cur(), url = linkFor(c);
  if (navigator.share) { try { await navigator.share({ title: "me", text: shareText(c, url) }); } catch (e) {} }
  else { try { await navigator.clipboard.writeText(shareText(c, url)); toast("Text mit Link kopiert"); } catch (e) { $("#btn-copy").click(); } }
};
$("#c-minor").onclick = () => { patch({ minor: !cur().minor }, true); renderZugang(); };
function consentText(c) {
  const k = c.consent, L = window.ME_LEGAL;
  if (!L || !L.ready) return "Einwilligung: wird abgefragt, sobald die Angaben zum Verantwortlichen in legal.js stehen.";
  if (!k) return "⏳ Noch keine Einwilligung – wird beim ersten Öffnen abgefragt.";
  if (k.revoked) return `⛔ Einwilligung widerrufen${k.revoked_at ? " am " + new Date(k.revoked_at).toLocaleDateString("de-DE") : ""}.`;
  const d = k.at ? new Date(k.at).toLocaleDateString("de-DE") : "";
  return `✓ Einwilligung ${k.by === "parent" ? `durch Elternteil${k.parent ? " (" + k.parent + ")" : ""}` : "durch den Klienten"} am ${d}${k.version !== L.version ? " – ältere Fassung, wird neu abgefragt" : ""}.`;
}
$("#btn-newlink").onclick = async () => {
  if (!confirm("Neuen Link erzeugen? Der alte Link funktioniert dann nicht mehr – auch nicht auf dem Handy des Klienten.")) return;
  const b = new Uint8Array(18); crypto.getRandomValues(b);
  const t = Array.from(b, x => x.toString(16).padStart(2, "0")).join("");
  try { await api(`me_clients?id=eq.${cur().id}`, { method: "PATCH", body: JSON.stringify({ token: t }) }); cur().token = t; renderZugang(); toast("Neuer Link erzeugt"); }
  catch (e) { fail(e); }
};
$("#btn-del").onclick = async () => {
  const c = cur();
  if (!confirm(`„${c.name}“ mit allen Einträgen endgültig löschen?`)) return;
  if (prompt(`Zur Sicherheit den Namen eintippen: ${c.name}`) !== c.name) { toast("Nicht gelöscht"); return; }
  try {
    await api(`me_clients?id=eq.${c.id}`, { method: "DELETE" });
    clients = clients.filter(x => x !== c); delete daysBy[c.id]; curId = null;
    renderList(); view("list"); toast("Gelöscht");
  } catch (e) { fail(e); }
};

// ---------- Allgemein ----------
let tt;
function toast(msg) {
  const t = $("#toast"); t.textContent = msg; t.hidden = false;
  clearTimeout(tt); tt = setTimeout(() => { t.hidden = true; }, 2400);
}
function fail(e) {
  if (String(e.message) === "login") { view("login"); toast("Bitte neu anmelden"); return; }
  console.error(e);
  let m = ""; try { m = JSON.parse(e.message).message || ""; } catch (x) { m = /fetch|network/i.test(String(e.message)) ? "" : String(e.message || ""); }
  toast(m ? "Hat nicht geklappt: " + m.slice(0, 120) : "Hat nicht geklappt – Internet an?");
}

$("#login-form").addEventListener("submit", async ev => {
  ev.preventDefault();
  const btn = $("#l-btn"); btn.disabled = true; btn.textContent = "Moment …";
  try {
    await auth("password", { email: $("#l-mail").value.trim(), password: $("#l-pw").value });
    $("#l-pw").value = "";
    await start();
  } catch (e) { toast(e.message === "Invalid login credentials" ? "E-Mail oder Passwort falsch" : e.message); }
  btn.disabled = false; btn.textContent = "Anmelden";
});
$("#btn-logout").onclick = async () => {
  if (!confirm("Abmelden?")) return;
  await flush();
  try { await fetch(`${BASE}/auth/v1/logout`, { method: "POST", headers: { apikey: KEY, Authorization: `Bearer ${await token()}` } }); } catch (e) {}
  setSession(null); clients = []; view("login");
};

async function start() {
  applyTheme(themeFor("loewe"), DEFAULT_RATES());
  if (!session) { view("login"); return; }
  try {
    const admin = await api("rpc/me_is_coach", { method: "POST", body: "{}" });
    if (!admin) { setSession(null); view("login"); toast("Dieser Zugang hat keinen Zugriff auf die Klienten"); return; }
    await loadAll();
    renderList(); view("list");
    const back = new URLSearchParams(location.hash.slice(1)).get("c");
    if (back) { history.replaceState(null, "", location.pathname); if (clients.some(c => c.id === back)) openClient(back); }
  } catch (e) { fail(e); }
}
document.addEventListener("visibilitychange", async () => {
  if (document.hidden || !session) return;
  try { await loadAll(); if (curId && cur()) { if (tab === "verlauf") renderVerlauf(); } else renderList(); } catch (e) {}
});
start();

// Anfrage vorher (Testperson / Klient): Kategorien, Unterkategorien, Routinen, Lieblingsfarbe, Bild
const ASK = {
  test: n => `Hi ${n}! 👋

Ich habe eine kleine App entwickelt: „me“. Damit hältst du jeden Tag in wenigen Sekunden fest, wie es dir in den Bereichen geht, die dir wichtig sind – und ein Bild zeigt dir, wie deine Kraft über die Zeit wächst. 💪 Dazu tägliche Routinen zum Abhaken und abends ein kurzer Tagesabschluss.

Hättest du Lust, sie ein paar Wochen zu testen? Kostet dich 1–2 Minuten am Tag – und dein ehrliches Feedback hilft mir sehr.

Damit ich sie für dich einrichten kann, schreib mir kurz:

1️⃣ In welchen Bereichen willst du dich beobachten? (3–5 Kategorien)
z. B. Schlaf, Bewegung, Ernährung, Arbeit, Familie, Laune, Stress …

2️⃣ Gibt es dazu Unterpunkte, die du einzeln bewerten willst?
z. B. Ernährung → Frühstück, Mittag, Abend · Arbeit → Fokus, Pausen

3️⃣ Welche Routinen willst du jeden Tag schaffen? (bis zu 5)
z. B. „10 Minuten dehnen“, „2 Liter trinken“, „Handy ab 21 Uhr weg“

4️⃣ Was ist deine Lieblingsfarbe? 🎨

5️⃣ Welches Bild spricht dich am meisten an?
Löwe 🦁 · Leuchtturm · Rose 🌹 · Tänzerin 💃 · Schach ♟️ · Ninja 🥷

Stichworte reichen völlig – dann schicke ich dir deinen persönlichen Link. Deine Einträge bleiben übrigens privat: Du entscheidest selbst, was ich sehen darf. 🔒

Danke dir! 🙏`,
  client: n => `Hi ${n}! 👋

Ich richte dir gerade deine eigene me-App ein – damit kannst du jeden Tag kurz festhalten, wie es dir geht, und siehst, wie deine Kraft wächst. 💪

Damit sie richtig zu dir passt, ein paar kurze Fragen:

1️⃣ Was ist deine Lieblingsfarbe? 🎨

2️⃣ Welches Bild gefällt dir am besten?
Löwe 🦁 · Leuchtturm · Rose 🌹 · Tänzerin 💃 · Schach ♟️ · Ninja 🥷

3️⃣ Woran willst du arbeiten? Ein paar Sachen hab ich schon im Kopf – schreib mir aber gern, was dir selbst wichtig ist (z. B. Schlafen, Schule/Hausaufgaben, Sport, Handyzeit, Ernährung, Laune). Gern auch mit Unterpunkten.

4️⃣ Welche Routinen willst du jeden Tag schaffen? (bis zu 5 kleine Sachen, z. B. „10 Minuten lesen“, „Tasche am Abend packen“, „Handy um 21 Uhr weg“)

Einfach kurz zurückschreiben, Stichworte reichen – dann schick ich dir deinen persönlichen Link. 😊

Bis bald!`,
};
let askKind = "test";
function renderAsk() {
  const n = $("#ask-name").value.trim() || "[Name]";
  $("#ask-text").value = ASK[askKind](n);
  document.querySelectorAll("#ask-kind button").forEach(b => b.classList.toggle("on", b.dataset.k === askKind));
}
$("#ask-kind").addEventListener("click", ev => { const b = ev.target.closest("button"); if (!b) return; ev.preventDefault(); askKind = b.dataset.k; renderAsk(); });
$("#ask-name").addEventListener("input", renderAsk);
$("#ask-copy").onclick = async () => {
  const t = $("#ask-text");
  try { await navigator.clipboard.writeText(t.value); toast("Text kopiert – jetzt in WhatsApp einfügen"); }
  catch (e) { t.focus(); t.select(); try { document.execCommand("copy"); toast("Text kopiert"); } catch (x) { toast("Text markiert – jetzt kopieren"); } }
};
renderAsk();
