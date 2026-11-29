"use strict";
// Angaben für Datenschutzerklärung und Einwilligung – NUR HIER pflegen.
// Solange company, address und email leer sind, wird keine Einwilligung abgefragt (ready = false).
// version erhöhen, wenn sich der Text wesentlich ändert → Klienten werden erneut gefragt.
window.ME_LEGAL = (() => {
  const L = {
    company: "FIGHTER4personality GmbH",
    address: "Am Moosfeld 13, 81829 München",
    email: "rene.demin@systemischer-sport.coach", // E-Mail für Datenschutzfragen
    represented: "vertreten durch den Geschäftsführer René Demin · Amtsgericht München, HRB 277158",
    contact: "René Demin", // Ansprechpartner für den Datenschutz (bzw. Datenschutzbeauftragter, falls bestellt)
    contactRole: "Ansprechpartner für den Datenschutz",
    version: "2026-11-29",
  };
  L.ready = !!(L.company && L.address && L.email);
  return L;
})();
