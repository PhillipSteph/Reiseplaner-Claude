# Reiseplaner

Gemeinsame Reiseplanung als PWA: Gruppen mit Einladungs-Code, Ausgaben mit
Abrechnung und Rückzahlungen, Events, Notizen mit Checklisten.

Vite, React, TypeScript, Tailwind CSS und Convex.

## Auf einem Server betreiben

Benötigt Docker mit Compose. Den Projektordner auf den Server kopieren und dort:

```
sudo ./deploy.sh
```

Die App läuft danach auf `http://<IP-des-Servers>:8080`. Für einen anderen Port
eine Datei `.env` mit `WEB_PORT=9000` anlegen. Nach Änderungen am Code dasselbe
Skript erneut ausführen, die Daten bleiben erhalten.

- Nur der Web-Port ist freigegeben. Datenbank und Verwaltungsschnittstelle sind
  von außen nicht erreichbar.
- Docker umgeht Firewalls wie `ufw`: Der Port ist sofort im Netzwerk offen.
- Die Daten liegen im Docker-Volume `reiseplaner_data`. `docker compose down`
  behält sie, `docker compose down -v` **löscht sie**. Es gibt keine
  automatische Sicherung.

## Vor einer Freigabe ins Internet

- **HTTPS einrichten**, sonst werden Passwörter unverschlüsselt übertragen. Mit
  einer Domain, die auf den Server zeigt: in `docker-compose.yml` bei `web`
  `SITE_ADDRESS=reise.example.de` setzen, als Ports `80:80` und `443:443`
  freigeben und ein Volume für `/data` ergänzen (dort liegen die Zertifikate).
  Caddy holt das Zertifikat dann selbst.
- Jeder, der die Seite erreicht, kann ein Konto erstellen. Gruppen sieht man nur
  mit Einladungs-Code.
- Ein vergessenes Passwort kann man nicht zurücksetzen.

## Entwickeln

```
npm install
npm run dev
```

Die Entwicklungsdatenbank ist von der auf dem Server getrennt.

## Aufbau

- `convex/schema.ts` – Datenbankschema
- `convex/*.ts` – Queries und Mutations je Bereich
- `convex/model/balances.ts` – Saldo- und Ausgleichsberechnung in ganzen Cent
- `convex/model/access.ts` – Zugriffsprüfung
- `src/views/` – die Seiten der App

## Anmeldung

Benutzername und Passwort über Convex Auth. Jedes Mitglied gehört zu einem Konto
(`members.userId`); die Prüfung steht in `convex/model/access.ts`. Personen, die
nur mit Namen eingetragen wurden, können beim Beitritt mit dem Einladungs-Code
übernommen werden.

## PWA

Der Service Worker und die Installation auf dem Handy setzen HTTPS voraus. Über
`http://` im Heimnetz läuft die App als normale Webseite.
