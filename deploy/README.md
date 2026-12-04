# Deployment auf dem Heimserver

Ablauf bei jedem Tag `v*` (siehe `.github/workflows/release.yml`):

1. CI (Backend-Tests, Frontend-Lint/Typecheck/Tests/Build)
2. Images `ghcr.io/enessosa/fintrace-backend` und `-frontend` mit Versions-Tag und `latest` bauen und pushen
3. Self-hosted Runner `optiplex-fintrace` (Labels `self-hosted, optiplex, fintrace`) in `/srv/fintrace`:
   Datenbank-Backup (`pg_dump`, 14 Tage aufbewahrt) → `docker compose pull` → `up -d` → Health-Check

## Einmalige Einrichtung

```bash
sudo bash deploy/setup-runner.sh
```

Das Skript

- lädt den aktuellen GitHub-Actions-Runner (SHA256-geprüft) nach `/opt/actions-runner-fintrace`,
  registriert ihn für `enessosa/FinTrace` und startet ihn als systemd-Dienst unter `github-runner`,
- legt `/srv/fintrace` mit `compose.yaml`, `backups/` und einer `.env` mit zufälligem DB-Passwort an.

Die Images sind öffentlich (öffentliches Repo), der Server braucht also kein `docker login`.
Falls das Repo privat wird: Paket-Sichtbarkeit auf GitHub anpassen oder auf dem Server
`docker login ghcr.io` für `github-runner` einrichten.

## Manuell

```bash
cd /srv/fintrace
FINTRACE_VERSION=0.1.0 docker compose pull && FINTRACE_VERSION=0.1.0 docker compose up -d
```

Wiederherstellen eines Backups:

```bash
gunzip -c backups/fintrace-<datum>.sql.gz | docker compose exec -T postgres psql -U fintrace -d fintrace
```

App: <http://optiplex:8590> (Port über `APP_PORT` in `.env` änderbar).
