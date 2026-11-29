# me

Persönliche Wohlbefinden-App (PWA): Essen, Schlafen, Bewegen, Rücken – bewertet mit miserabel / naja / geht / top.
Je besser der Tag, desto heller leuchtet die Lampe im Leuchtturm. Statistik über 7 / 30 / 90 Tage.

- Läuft unter https://renedemin-collab.github.io/Me/ (GitHub Pages, Workflow `.github/workflows/pages.yml`).
- Kein Build-Schritt: `index.html`, `styles.css`, `app.js`, `sw.js`.
- Alle Einträge bleiben im Browser des Geräts (localStorage). Sicherung als JSON über das ⋯-Menü.
- Motto (ZRM): Motto-Ziel, Ressourcenbild, Embodiment, Wenn-Dann-Pläne. Motto steht auf „Heute“ und in den Erinnerungen (lokal eingefügt, nicht auf dem Server).
- Automatischer Handy-Hintergrund: App lädt 12 Varianten (Helligkeit in 10er-Stufen + Sturm) über die Edge Function `me-wallpaper` hoch und meldet die Leuchtkraft (`me_walls`). GET auf die persönliche Adresse liefert das passende Bild, z. B. für MacroDroid.
- Rücken-Erinnerungen (9:30, 11:15, 13:30, 16:00, solange Rücken heute nicht „top“ ist) laufen über Web-Push vom sysSport-Supabase-Projekt (Tabelle `me_devices`, Funktion `me-push`, pg_cron `me-ruecken-reminders`). Übertragen wird nur die heutige Rücken-Bewertung.
