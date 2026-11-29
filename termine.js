"use strict";
// Modul „ADHS“: Termine (Arzttermine, Schulaufgaben …) – Klient und Coach tragen ein.
// Hinweise: heute auf dem Hauptscreen, morgen/übermorgen im Tagesabschluss.
window.MeTermine = (() => {
  const { esc, iso, addDays, todayDate, WD } = MeShared;
  const today = () => iso(todayDate());
  const rel = k => {
    const diff = Math.round((new Date(k + "T12:00:00") - todayDate()) / 864e5);
    if (diff === 0) return "Heute";
    if (diff === 1) return "Morgen";
    if (diff === 2) return "Übermorgen";
    if (diff === -1) return "Gestern";
    const d = new Date(k + "T12:00:00");
    return `${WD[d.getDay()]}, ${d.getDate()}.${d.getMonth() + 1}.`;
  };
  const sort = list => [...list].sort((a, b) => (a.day + (a.time || "99:99")).localeCompare(b.day + (b.time || "99:99")));
  const on = (list, k) => sort((list || []).filter(t => t.day === k && !t.done));
  const line = t => `${t.time ? `<b>${esc(t.time)}</b> ` : ""}${esc(t.title)}`;

  // „Denk dran – heute: …“ (Hauptscreen)
  function todayBanner(list) {
    const ts = on(list, today());
    if (!ts.length) return "";
    return `<div class="card tm-banner"><div class="tm-b-head">📌 Denk dran – heute</div>
      ${ts.map(t => `<button class="tm-b-row" data-tm-done="${esc(t.id)}"><span class="tm-box"></span><span>${line(t)}</span></button>`).join("")}</div>`;
  }
  // „Achtung, morgen / übermorgen“ (Tagesabschluss)
  function ahead(list) {
    const m = on(list, iso(addDays(todayDate(), 1))), u = on(list, iso(addDays(todayDate(), 2)));
    if (!m.length && !u.length) return "";
    const block = (label, ts) => ts.length ? `<div class="tm-ah"><b>Achtung, ${label} steht an:</b><ul>${ts.map(t => `<li>${line(t)}</li>`).join("")}</ul></div>` : "";
    return `<div class="tm-ahead">${block("morgen", m)}${block("übermorgen", u)}<p class="muted">Leg dir heute Abend schon bereit, was du dafür brauchst.</p></div>`;
  }

  // Termine-Karte mit Eintragen, Ändern, Abhaken, Löschen.
  // api: { list(), save({id, day, time, title, note}) → Promise<Zeile>, del(id), done(id, bool), who: "client"|"coach", toast(t) }
  function create(root, api) {
    let editing = null, showAll = false, busy = false;
    const $ = s => root.querySelector(s);
    function form(t) {
      return `<form class="tm-form" data-tm-form>
        <input class="field" name="title" maxlength="120" placeholder="Was steht an? z. B. Zahnarzt, Mathe-Hausaufgabe" value="${esc(t.title || "")}" required>
        <div class="tm-row2"><input class="field" type="date" name="day" value="${esc(t.day || today())}" required><input class="field" type="time" name="time" value="${esc(t.time || "")}"></div>
        <input class="field" name="note" maxlength="500" placeholder="Notiz (optional), z. B. Karte mitnehmen" value="${esc(t.note || "")}">
        <div class="tm-row2"><button class="btn accent" type="submit">${t.id ? "Speichern" : "Eintragen"}</button><button class="btn" type="button" data-tm-cancel>Abbrechen</button></div>
        ${t.id ? `<button class="btn danger" type="button" data-tm-del="${esc(t.id)}">Termin löschen</button>` : ""}
      </form>`;
    }
    function render() {
      const all = sort(api.list() || []), k = today();
      const upcoming = all.filter(t => t.day >= k);
      const soon = showAll ? upcoming : upcoming.filter(t => t.day <= iso(addDays(todayDate(), 14)));
      const past = all.filter(t => t.day < k && t.day >= iso(addDays(todayDate(), -7)));
      let html = `<article class="card termine"><h3>📅 Termine ${editing ? "" : `<button class="pill tm-add" data-tm-new>+ Termin</button>`}</h3>`;
      if (editing === "new") html += form({});
      if (!soon.length && editing !== "new") html += `<p class="muted" style="margin:6px 0 0">Keine Termine in den nächsten zwei Wochen. Trag Arzttermine, Schulaufgaben oder Abgaben ein – du wirst rechtzeitig erinnert.</p>`;
      let lastDay = "";
      for (const t of soon) {
        if (t.day !== lastDay) { html += `<div class="tm-day">${rel(t.day)}${rel(t.day).includes(",") ? "" : ` <small>${t.day.slice(8, 10)}.${t.day.slice(5, 7)}.</small>`}</div>`; lastDay = t.day; }
        if (editing === t.id) { html += form(t); continue; }
        html += `<div class="tm-item ${t.done ? "done" : ""}">
          <button class="tm-check" data-tm-done="${esc(t.id)}" aria-label="Erledigt"><span class="tm-box"></span></button>
          <button class="tm-text" data-tm-edit="${esc(t.id)}"><span class="tm-title">${line(t)}</span>${t.note ? `<span class="tm-note">${esc(t.note)}</span>` : ""}${t.by_coach && api.who === "client" ? `<span class="tm-by">vom Coach</span>` : ""}${!t.by_coach && api.who === "coach" ? `<span class="tm-by">vom Klienten</span>` : ""}</button>
        </div>`;
      }
      if (!showAll && upcoming.length > soon.length) html += `<button class="btn ghost" data-tm-all>Alle ${upcoming.length} Termine anzeigen</button>`;
      if (api.who === "coach" && past.length) html += `<div class="tm-day">Letzte 7 Tage</div>` + past.map(t => `<div class="tm-item past ${t.done ? "done" : ""}"><span class="tm-box sm"></span><span class="tm-text"><span class="tm-title">${rel(t.day)} · ${line(t)}</span></span></div>`).join("");
      html += `</article>`;
      root.innerHTML = html;
      const f = $("[data-tm-form] [name=title]"); if (f && !f.value) f.focus();
    }
    root.addEventListener("click", async ev => {
      const el = ev.target.closest("[data-tm-new],[data-tm-edit],[data-tm-cancel],[data-tm-del],[data-tm-done],[data-tm-all]");
      if (!el || busy) return;
      if (el.hasAttribute("data-tm-new")) { editing = "new"; return render(); }
      if (el.hasAttribute("data-tm-edit")) { editing = el.dataset.tmEdit; return render(); }
      if (el.hasAttribute("data-tm-cancel")) { editing = null; return render(); }
      if (el.hasAttribute("data-tm-all")) { showAll = true; return render(); }
      busy = true;
      try {
        if (el.hasAttribute("data-tm-del")) {
          if (confirm("Termin löschen?")) { await api.del(el.dataset.tmDel); editing = null; }
        } else if (el.hasAttribute("data-tm-done")) {
          const t = (api.list() || []).find(x => x.id === el.dataset.tmDone);
          if (t) { await api.done(t.id, !t.done); if (navigator.vibrate) navigator.vibrate(t.done ? [10, 30, 10] : 8); }
        }
      } catch (e) { api.toast && api.toast("Hat nicht geklappt – Internet an?"); }
      busy = false; render(); api.changed && api.changed();
    });
    root.addEventListener("submit", async ev => {
      ev.preventDefault();
      const f = ev.target, t = { id: editing === "new" ? null : editing, day: f.day.value, time: f.time.value || null, title: f.title.value.trim(), note: f.note.value.trim() || null };
      if (!t.title || !t.day || busy) return;
      busy = true;
      try { await api.save(t); editing = null; api.toast && api.toast("Termin gespeichert"); }
      catch (e) { api.toast && api.toast("Speichern hat nicht geklappt – Internet an?"); }
      busy = false; render(); api.changed && api.changed();
    });
    return { render, isEditing: () => !!editing };
  }
  return { create, todayBanner, ahead, rel };
})();
