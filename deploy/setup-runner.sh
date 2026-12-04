#!/usr/bin/env bash
# Einmalige Einrichtung auf dem Heimserver (optiplex): Self-hosted GitHub Actions Runner für
# enessosa/FinTrace als systemd-Dienst + Deploy-Ordner /srv/fintrace. Idempotent.
#
#   sudo bash deploy/setup-runner.sh
#
# Nutzt denselben Benutzer github-runner wie MediaSystem/OpenRole (homeserver/setup-root.sh).
set -euo pipefail

OWNER=enessosa
REPO=FinTrace
NAME=fintrace
ADMIN=enes
RUNNER_USER=github-runner
DIR=/opt/actions-runner-$NAME
SRV=/srv/$NAME
HERE="$(cd "$(dirname "$0")" && pwd)"

[ "$(id -u)" = 0 ] || { echo "Bitte mit sudo ausführen"; exit 1; }
id "$RUNNER_USER" >/dev/null 2>&1 || { echo "Benutzer $RUNNER_USER fehlt – erst homeserver/setup-root.sh ausführen"; exit 1; }

echo "== Runner-Download (neueste Version, SHA256-Prüfung)"
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
curl -fsSL https://api.github.com/repos/actions/runner/releases/latest -o "$work/release.json"
read -r VERSION URL DIGEST BODYSHA < <(python3 -I - "$work/release.json" <<'PY'
import json, re, sys
r = json.load(open(sys.argv[1]))
v = r["tag_name"].lstrip("v")
name = f"actions-runner-linux-x64-{v}.tar.gz"
a = next(a for a in r["assets"] if a["name"] == name)
digest = (a.get("digest") or "").removeprefix("sha256:") or "-"
m = re.search(r"<!-- BEGIN SHA linux-x64 -->([0-9a-f]{64})<!-- END SHA linux-x64 -->", r.get("body") or "")
print(v, a["browser_download_url"], digest, m.group(1) if m else "-")
PY
)
echo "Version $VERSION"
[ "$DIGEST" != "-" ] || [ "$BODYSHA" != "-" ] || { echo "Keine Prüfsumme gefunden"; exit 1; }

echo "== Runner $NAME ($OWNER/$REPO) in $DIR"
install -d -o "$RUNNER_USER" -g "$RUNNER_USER" -m 0750 "$DIR"
if [ ! -f "$DIR/.runner" ]; then
  curl -fsSL "$URL" -o "$work/runner.tar.gz"
  actual=$(sha256sum "$work/runner.tar.gz" | cut -d' ' -f1)
  for expected in "$DIGEST" "$BODYSHA"; do
    [ "$expected" = "-" ] && continue
    [ "$actual" = "$expected" ] || { echo "SHA256 stimmt NICHT: $actual != $expected"; exit 1; }
  done
  echo "SHA256 ok: $actual"
  tar -xzf "$work/runner.tar.gz" -C "$DIR"
  chown -R "$RUNNER_USER:$RUNNER_USER" "$DIR"
  token=$(sudo -H -u "$ADMIN" gh api -X POST "repos/$OWNER/$REPO/actions/runners/registration-token" --jq .token)
  ( cd "$DIR" && sudo -u "$RUNNER_USER" HOME=/var/lib/$RUNNER_USER ./config.sh --unattended \
      --url "https://github.com/$OWNER/$REPO" --token "$token" \
      --name "optiplex-$NAME" --labels "optiplex,$NAME" --work _work --replace )
  unset token
fi
if [ ! -f "$DIR/.service" ]; then
  ( cd "$DIR" && ./svc.sh install "$RUNNER_USER" )
fi
svc=$(cat "$DIR/.service")
systemctl enable --now "$svc"
systemctl is-active "$svc"

echo "== Deploy-Ordner $SRV"
install -d -o "$ADMIN" -g "$RUNNER_USER" -m 0750 "$SRV"
install -d -o "$ADMIN" -g "$RUNNER_USER" -m 2770 "$SRV/backups"
install -o "$ADMIN" -g "$RUNNER_USER" -m 0644 "$HERE/compose.yaml" "$SRV/compose.yaml"
if [ ! -f "$SRV/.env" ]; then
  pw=$(python3 -c 'import secrets; print(secrets.token_urlsafe(24))')
  sed "s/^POSTGRES_PASSWORD=.*/POSTGRES_PASSWORD=$pw/" "$HERE/.env.example" > "$SRV/.env"
  chown "$ADMIN:$RUNNER_USER" "$SRV/.env"; chmod 0640 "$SRV/.env"
  echo ".env mit zufälligem Datenbank-Passwort angelegt"
fi

echo "FERTIG – Release auslösen mit: git tag v0.1.0 && git push origin v0.1.0"
