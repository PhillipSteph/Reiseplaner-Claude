# Deployment

Nach jeder Änderung am Code (src/, convex/, public/, index.html, Caddyfile, Dockerfile, docker-compose.yml) wird die App neu deployt, ohne dass man extra danach fragen muss.

Befehl im Projektordner:

```sh
./deploy.sh
```

Das Skript startet das Backend, deployt die Convex-Funktionen und baut das Web-Image neu. Die Daten bleiben erhalten.

- Nach dem Deployment kurz melden, dass es durchgelaufen ist, und den Port nennen, den das Skript ausgibt.
- Schlägt ein Schritt fehl, die Fehlermeldung zeigen und nicht blind erneut ausführen.
- Nur reine Lese-Aufgaben (Erklären, Suchen, Lesen) lösen kein Deployment aus.
- `.env`, `.env.db` und Zugangsdaten nie ausgeben oder ins Repo committen.
