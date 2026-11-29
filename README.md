# me

Persönliche Wohlbefinden-App (PWA): Essen, Schlafen, Bewegen, Rücken – bewertet mit miserabel / naja / geht / top.
Je besser der Tag, desto heller leuchtet die Lampe im Leuchtturm. Statistik über 7 / 30 / 90 Tage.

- Läuft unter https://renedemin-collab.github.io/Me/ (GitHub Pages, Workflow `.github/workflows/pages.yml`).
- Kein Build-Schritt: `index.html`, `styles.css`, `app.js`, `sw.js`.
- Alle Einträge bleiben im Browser des Geräts (localStorage). Sicherung als JSON über das ⋯-Menü.
- Motto (ZRM): Motto-Ziel, Ressourcenbild, Embodiment, Wenn-Dann-Pläne. Motto steht auf „Heute“ und in den Erinnerungen (lokal eingefügt, nicht auf dem Server).
- Automatischer Handy-Hintergrund: App lädt 12 Varianten (Helligkeit in 10er-Stufen + Sturm) über die Edge Function `me-wallpaper` hoch und meldet die Leuchtkraft (`me_walls`). GET auf die persönliche Adresse liefert das passende Bild, z. B. für MacroDroid.
- Rücken-Erinnerungen (9:30, 11:15, 13:30, 16:00, solange Rücken heute nicht „top“ ist) laufen über Web-Push vom sysSport-Supabase-Projekt (Tabelle `me_devices`, Funktion `me-push`, pg_cron `me-ruecken-reminders`). Übertragen wird nur die heutige Rücken-Bewertung.

## Klienten (Coaching)

Eine App für beides: dein persönliches me und die Ansicht für Klienten.
- **Coach-Bereich** `coach.html` (⋯-Menü → „Klienten verwalten“): Anmeldung mit dem sysSport-Zugang, nur Admins. Klienten anlegen, Kategorien + Unterkategorien und Bewertungsstufen pflegen, Verlauf/Statistik und einzelne Tage ansehen, Link teilen, Zugang sperren, neuen Link erzeugen, Notiz (nur für dich).
- **Klienten-Ansicht** `client.html#k=TOKEN`: Der Klient öffnet seinen Link einmal, danach startet me auf seinem Handy immer in seiner Ansicht. Er schreibt sein Motto und bewertet seine Tage. Motiv (Löwe oder Leuchtturm), Farben und Kategorien legt der Coach fest.
- **Tagesabschluss** (ab 19 Uhr): drei Fragen (gut gelungen, dankbar, Neues erfahren) → „Tag abschließen“ gibt +10 % auf den Tageswert. Darunter der Sorgenfresser (`sorgenfresser.js`, SVG + Animation): Sorge eintippen, er frisst sie. Der Coach sieht Antworten und Sorgen im Verlauf.
- Tageswert = Durchschnitt aller Kategorien, Unbewertetes (auch Unterkategorien) zählt als 50 %; das Bild blendet von traurig (0 %) zu stark (100 %) über.
- Daten: sysSport-Supabase, Tabellen `me_clients`, `me_client_days` (RLS: nur Admin). Klienten haben kein Konto, sie greifen über das geheime Token per RPC zu (`me_client_load`, `me_client_day`, `me_client_prefs`). Offline-Bewertungen werden nachgereicht.
- Gemeinsamer Code: `shared.js` (Motive, Farben, Statistik), Stil `client.css`.
- Motive in der Klienten-Ansicht: Löwe in drei Bildern (traurig → `loewe-mitte.jpg` ab ~25 % → stark ab ~60 %), von ganz dunkel bis goldene Mähne (`loewe-maehne.png` als Leucht-Ebene, Lichtstrahlen, Sturm mit Raben unter 20 %), Leuchtturm mit kreisendem Lichtkegel.
- Kategorien haben Linien-Icons (`ICONS` in `shared.js`, Auswahl im Coach-Bereich); ohne gewähltes Icon wird eins anhand des Namens gewählt. Bewertungen mit Lämpchen statt Emojis.
- Weitere Motive: **Tänzerin** (traurig → sitzend → tanzend, Kleid wird roségold), **Rose** (welk → blühend, Blüte wird rot, Blätter grün), **Schach** (Bauer → Turm → König, König wird golden). Je Motiv eine Farb-Ebene (`*-farbe.png`, Mischmodus „color“) und eine Glanz-Ebene (`*-glanz.png`), die mit der Kraft zunehmen.
- **Routinen** (bis zu 5 pro Klient, vom Coach festgelegt; im eigenen me im ⋯-Menü): einmal am Tag abhaken, alle erledigt = +10 % (anteilig). **Tagebuch**-Tab: alle Tagesabschlüsse nachlesbar und durchsuchbar (Sorgen nur als Anzahl). Gemeinsamer Baustein `tag.js` + `tag.css` für eigenes me und Klienten; Bonus-Berechnung in `MeShared.dayBonus`.
- **Erinnerungen für Klienten** (Einstellen → Erinnerungen): Web-Push zu bis zu 4 eigenen Uhrzeiten, sonst 8/12/15/19 Uhr; nach erledigtem Tagesabschluss keine mehr. Server: Tabelle `me_client_push`, pg_cron `me-client-reminders`, Edge Function `me-push` (kind `client`).
- Bildwechsel in klaren Stufen (Löwe, Tänzerin, Schach: ab 30 % / 60 %; Rose ab 50 %), nur der Leuchtturm blendet stufenlos.
- Logo: „me.“ mit rotem sysSport-Punkt (#C4161C) oben links, daneben „by sysSport“ in Patua One (`fonts/`). App-Icon schwarz mit weißem „me“ und rotem Punkt.
- **Modul ADHS (Termine)**: im Coach-Bereich pro Klient einschaltbar (Zugang → „Modul ADHS“). Klient und Coach tragen Termine ein (Datum, optional Uhrzeit, Notiz). Hauptscreen: „Denk dran – heute“; Tagesabschluss: „Achtung, morgen / übermorgen steht an“; Push-Erinnerungen nennen tagsüber die Termine von heute, ab 19 Uhr die von morgen/übermorgen. `termine.js`, Tabelle `me_client_termine`, RPCs `me_client_termin_save/done/delete`.
- **ZRM-Bausteine einzeln** (Coach → Zugang): Motto-Ziel, Ressourcenbild, Embodiment (Motto im Körper), Wenn-Dann-Pläne – jeder für sich schaltbar (`motto_on` + `zrm`). Der Klient füllt sie unter Einstellen aus; Heute zeigt Motto mit „Mein Bild“/„Im Körper“, Wenn-Dann-Plan erscheint bei der Kategorie ab „naja“ abwärts. Coach sieht alles im Verlauf.
- **Teilen mit dem Coach** (Klient: Einstellen → „Was sieht mein Coach?“, Hinweis auch im Tagebuch): Hauptschalter + Bewertungen, Routinen, Tagesabschluss/Tagebuch, Sorgen, Motto/ZRM einzeln. Nicht Geteiltes wird vor dem Senden entfernt und bleibt nur auf dem Handy (`forCoach`/`mergeDay` in client.js); beim Ändern werden alle Tage neu übertragen (`me_client_day_bulk`). Termine sind immer geteilt. Der Coach sieht im Verlauf/in der Liste, was nicht geteilt wird (`me_clients.share`).
- **Zugriff nur für das Coach-Konto** (`me_is_coach()`, Konto in `private.config.me_coach_uid`) – auch andere Admins der sysSport-App sehen keine Klientendaten. **Löschfrist 12 Monate**: Tageseinträge und Termine werden täglich (pg_cron `me-retention`) und auf dem Handy des Klienten automatisch gelöscht.
- **Datenschutz & Einwilligung**: `datenschutz.html` (Datenschutzhinweise), Angaben zum Verantwortlichen nur in `legal.js` pflegen. Sobald company/address/email gesetzt sind (`ready`), fragt die Klienten-Ansicht beim ersten Öffnen die Einwilligung ab (Art. 9 DSGVO); bei „minderjährig“ (Coach → Zugang) willigt ein Elternteil mit Namen ein. Gespeichert in `me_clients.consent` (Version, Datum, wer), Widerruf unter Einstellen (schaltet Teilen aus). Teilen-Text enthält den Datenschutz-Link. `version` in legal.js erhöhen → alle werden neu gefragt.
- **Farben im Coach-Bereich**: Farbcode eintippen (z. B. `#6B8E23`, auch ohne # oder als 3-stellig), eigene Farbvorlagen speichern und für alle Klienten wiederverwenden (Tabelle `me_coach_themes`), feste Vorlage „Oliv“.
- **ZRM-Ressourcenbild = eigenes Bild** (nicht das Motiv): Coach lädt es unter Zugang → Ressourcenbild hoch (verkleinert auf max. 1000 px, JPEG, Spalte `me_clients.resbild`). Klient sieht es unter „Mein Bild“ auf Heute und bei „Mein Ressourcenbild“, Coach im Verlauf.
