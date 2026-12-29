#!/bin/sh
# Installs or updates the app on this machine. Data is kept.
set -eu
cd "$(dirname "$0")"

docker compose up -d --wait backend
CONVEX_SELF_HOSTED_ADMIN_KEY=$(docker compose exec -T backend ./generate_admin_key.sh | tail -n 1)
export CONVEX_SELF_HOSTED_ADMIN_KEY
docker compose run --rm --build deploy
docker compose up -d --build web

echo
port=$(docker compose port web 80)
echo "Fertig. Die App läuft auf Port ${port##*:}."
