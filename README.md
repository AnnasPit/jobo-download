# JoBo

JoBo ist ein Prototyp für ortsgebundenen Sport. Man checkt per GPS an einem Spielplatz ein, findet Gegner vor Ort und spielt Ranglisten- oder Casual-Matches. Ergebnisse gelten nur, wenn beide Seiten sie bestätigen.

Status: privater Prototyp. Keine Anmeldung, keine echte GPS-Prüfung, lokale PGLite-Datenbank.

## Was schon steht

- Lobby mit Avatar, Minimap und Skill-, Fairplay- und Winrate-Balken
- Check-in am Spielplatz, Spielerliste und Team Park
- Homeplay und PC-Spiel für Schnick, Schach und Darts, auch ohne Check-in
- Warteraum mit Ready, QR und Live
- Ergebnisfluss: eintragen, bestätigen, korrigieren oder nichtig
- Pflichtbewertung nach jedem Spiel, offene Bewertungen im Messenger
- Elo pro Spielmodus, getrennt nach Global, Stadt und Court
- Social mit Feed, Stories und Live
- Teams mit Logo, Einladungen und Team-Rangliste

## Stack

- TanStack Start und React 19
- Vite und Tailwind CSS v4
- PGLite mit SQL-Migrationen
- TypeScript

## Lokal starten

```bash
npm install
npm run dev
```

Die App läuft auf `http://localhost:8080`.

```bash
npm run typecheck
npm run db:migrate
```

## Hinweise

- `VITE_AUTH_ENABLED` ist im Prototyp aus. Es gibt einen Dev-User.
- Nur bestätigte Ranglisten-Spiele ändern die Elo. Casual und der Computer zählen nicht.
- Spielmodus-Wertung startet bei 1000. Unter 10 Spielen ist K 40, danach 24.
