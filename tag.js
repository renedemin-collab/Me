"use strict";
// Tagesbausteine für beide Ansichten (eigenes me und Klienten): Routinen, Tagesabschluss mit Sorgenfresser, Tagebuch.
// Bonus: Tagesabschluss +10 %, Routinen zusammen +10 % (anteilig) – berechnet in MeShared.dayBonus.
window.MeTag = (() => {
  const { esc, dayLabel, iso, todayDate } = MeShared;
  const QUESTIONS = [
    ["gut", "Was ist mir heute gut gelungen?", "Gut gelungen"],
    ["dank", "Wofür bin ich dankbar?", "Dankbar für"],
    ["neu", "Was habe ich heute Neues erfahren?", "Neu erfahren"],
  ];
  const HOUR = 19, MAX_ROUTINES = 5;
  const abComplete = ab => QUESTIONS.every(([id]) => (ab[id] || "").trim());
  const plural = n => n === 1 ? "eine Sorge" : n + " Sorgen";

  // api: { key(): iso-Tag, entry(k): Tageseintrag, save(k, e): speichern, changed(): Wert neu anzeigen,
  //        routines(): [{id, name}], force(): Abschluss auch vor 19 Uhr zeigen, toast(text) }
  function create(root, api) {
    let feeding = false;
    const ab = k => ({ gut: "", dank: "", neu: "", sorgen: [], ...(api.entry(k).abschluss || {}) });
    const setAb = (k, a) => {
      const e = { ...api.entry(k) };
      const empty = !a.done && !QUESTIONS.some(([id]) => (a[id] || "").trim()) && !(a.sorgen || []).length;
      if (empty) delete e.abschluss; else e.abschluss = a;
      api.save(k, e);
    };
    const abVisible = k => {
      const today = iso(todayDate());
      if (api.force && api.force() && k <= today) return true;
      if (k === today) return new Date().getHours() >= HOUR || !!api.entry(k).abschluss;
      return k < today && !!api.entry(k).abschluss;
    };
    const $ = s => root.querySelector(s);

    function routinesHtml(k) {
      const list = (api.routines() || []).filter(r => r && r.id && (r.name || "").trim());
      if (!list.length) return api.setupRoutines && api.key() === iso(todayDate()) ? `<article class="card routinen rt-empty">
        <h3>Routinen <span class="bonus">+10 %</span></h3>
        <p class="muted">Lege bis zu 5 Dinge fest, die du einmal am Tag erledigen willst – alle erledigt bringen +10 %.</p>
        <button class="btn accent" data-rt-setup>Routinen festlegen</button>
      </article>` : "";
      const done = api.entry(k).routinen || {}, n = list.filter(r => done[r.id]).length;
      return `<article class="card routinen">
        <h3>Routinen <span class="bonus ${n === list.length ? "got" : ""}">${n === list.length ? "✓ +10 %" : `${n}/${list.length} · +10 %`}</span></h3>
        <div class="rt-list">${list.map(r => `<button class="rt ${done[r.id] ? "on" : ""}" data-rt="${esc(r.id)}" role="checkbox" aria-checked="${!!done[r.id]}">
          <span class="rt-box"><svg viewBox="0 0 24 24" width="16" height="16"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
          <span class="rt-name">${esc(r.name)}</span></button>`).join("")}</div>
      </article>`;
    }
    function abschlussHtml(k) {
      if (!abVisible(k)) return "";
      const a = ab(k), n = (a.sorgen || []).length;
      return `<article class="card abschluss">
        <h3>🌙 Tagesabschluss <span class="bonus ${a.done ? "got" : ""}">${a.done ? "✓ +10 %" : "+10 %"}</span></h3>
        <p class="muted">Nimm dir ein paar Minuten für deinen Tag.</p>
        ${api.abschlussExtra ? api.abschlussExtra(k) : ""}
        ${QUESTIONS.map(([id, q]) => `<div class="q"><label for="ab-${id}">${q}</label>
          <textarea class="field" id="ab-${id}" data-ab="${id}" rows="2" maxlength="500">${esc(a[id] || "")}</textarea></div>`).join("")}
        <button class="btn accent" id="ab-done" ${abComplete(a) ? "" : "disabled"} ${a.done ? "hidden" : ""}>Tag abschließen (+10 %)</button>
        <p class="ab-done-msg" ${a.done ? "" : "hidden"}>✓ Tag abgeschlossen – steht jetzt in deinem Tagebuch</p>
        <div class="sorge">
          <div class="sf-stage" id="sf-stage">${Sorgenfresser.svg()}</div>
          <label for="ab-sorge"><b>Der Sorgenfresser</b></label>
          <p class="muted">Was hat mich heute bedrückt? Schreib es auf und gib es ihm zu fressen.</p>
          <textarea class="field" id="ab-sorge" rows="3" maxlength="400" placeholder="Meine Sorge …"></textarea>
          <button class="btn" id="ab-feed" disabled>Dem Sorgenfresser geben</button>
          ${n ? `<p class="eaten">Heute schon ${plural(n)} gefressen.</p>` : ""}
        </div>
      </article>`;
    }
    function render() { const k = api.key(); root.innerHTML = routinesHtml(k) + abschlussHtml(k); }

    root.addEventListener("input", ev => {
      const t = ev.target, k = api.key();
      if (t.id === "ab-sorge") { $("#ab-feed").disabled = !t.value.trim(); return; }
      if (!t.dataset.ab) return;
      const a = ab(k); a[t.dataset.ab] = t.value;
      if (a.done && !abComplete(a)) a.done = false;
      setAb(k, a);
      $("#ab-done").disabled = !abComplete(a);
      if (!a.done) {
        $("#ab-done").hidden = false; $(".ab-done-msg").hidden = true;
        const b = $(".abschluss .bonus"); b.className = "bonus"; b.textContent = "+10 %";
        api.changed();
      }
    });
    root.addEventListener("click", async ev => {
      const k = api.key();
      if (ev.target.closest("[data-rt-setup]")) { api.setupRoutines(); return; }
      const rt = ev.target.closest("[data-rt]");
      if (rt) {
        const e = { ...api.entry(k) }, d = { ...(e.routinen || {}) };
        if (d[rt.dataset.rt]) delete d[rt.dataset.rt]; else d[rt.dataset.rt] = 1;
        if (Object.keys(d).length) e.routinen = d; else delete e.routinen;
        api.save(k, e);
        if (navigator.vibrate) navigator.vibrate(d[rt.dataset.rt] ? [10, 30, 10] : 8);
        const list = (api.routines() || []).filter(r => r && r.id && (r.name || "").trim());
        if (d[rt.dataset.rt] && list.every(r => d[r.id])) api.toast && api.toast("Alle Routinen erledigt – +10 %");
        render(); api.changed();
        return;
      }
      if (ev.target.closest("#ab-done")) {
        const a = ab(k); if (!abComplete(a)) return;
        a.done = true; setAb(k, a);
        if (navigator.vibrate) navigator.vibrate([10, 40, 10, 40, 30]);
        render(); api.changed();
        api.toast && api.toast("Tag abgeschlossen – +10 %");
        return;
      }
      const feedBtn = ev.target.closest("#ab-feed");
      if (feedBtn) {
        const ta = $("#ab-sorge"), text = ta.value.trim(); if (!text) return;
        feedBtn.disabled = true; ta.readOnly = true;
        const a = ab(k); a.sorgen = [...(a.sorgen || []), text].slice(-10); setAb(k, a);
        ta.style.visibility = "hidden";
        feeding = true;
        try { await Sorgenfresser.feed($("#sf-stage"), ta, text); } finally { feeding = false; }
        ta.value = ""; ta.readOnly = false; ta.style.visibility = "";
        let info = $(".sorge .eaten");
        if (!info) { info = document.createElement("p"); info.className = "eaten"; $(".sorge").appendChild(info); }
        info.textContent = `Heute schon ${plural(a.sorgen.length)} gefressen.`;
      }
    });
    return { render, isFeeding: () => feeding };
  }

  // Tagebuch: alle Tage mit Tagesabschluss, neueste zuerst (Sorgen sind gefressen – nur die Anzahl)
  function tagebuch(days, opts = {}) {
    const keys = Object.keys(days || {}).filter(k => {
      const a = days[k] && days[k].abschluss;
      return a && (a.done || QUESTIONS.some(([id]) => (a[id] || "").trim()));
    }).sort().reverse();
    if (!keys.length) return `<div class="card empty">${opts.empty || "Dein Tagebuch ist noch leer.<br>Ab 19 Uhr erscheint unter <b>Heute</b> der Tagesabschluss – deine Antworten landen hier."}</div>`;
    const q = (opts.search || "").trim().toLowerCase();
    const rows = keys.map(k => {
      const a = days[k].abschluss, d = new Date(k + "T12:00:00");
      const parts = QUESTIONS.filter(([id]) => (a[id] || "").trim()).map(([id, , label]) => `<div class="tb-q"><span>${label}</span><p>${esc(a[id].trim())}</p></div>`).join("");
      const text = QUESTIONS.map(([id]) => a[id] || "").join(" ").toLowerCase();
      if (q && !text.includes(q)) return "";
      const n = (a.sorgen || []).length;
      const head = dayLabel(d) === "Heute" || dayLabel(d) === "Gestern" ? `${dayLabel(d)}, ${d.getDate()}.${d.getMonth() + 1}.` : `${dayLabel(d)} ${d.getFullYear()}`;
      return `<article class="card tb-day">
        <h3>${head}${a.done ? ' <span class="tb-done">✓</span>' : ""}</h3>
        ${parts}
        ${n ? `<p class="tb-sorgen">🔥 ${plural(n)} gefressen</p>` : ""}
      </article>`;
    }).join("");
    return rows || `<div class="card empty">Nichts gefunden.</div>`;
  }

  return { QUESTIONS, HOUR, MAX_ROUTINES, create, tagebuch };
})();
