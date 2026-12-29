#!/usr/bin/env bash
# Imports and publishes the QA workflows in n8n running under Docker Compose.
# Usage: ./install.sh COMPOSE_DIR [SERVICE_NAME] [--overwrite]
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
OVERWRITE=0; ARGS=()
for a in "$@"; do if [ "$a" = "--overwrite" ]; then OVERWRITE=1; else ARGS+=("$a"); fi; done
COMPOSE_DIR="${ARGS[0]:-}"; SERVICE="${ARGS[1]:-n8n}"
PUBLISH_ORDER=(qa02Config qa03Rules qa01Orchestrator qa04SubmitResult qa06Errors qa11TrialFindings qa12TrialFixes qa13TrialRetest qa05Watchdog)

die() { echo "ERROR: $*" >&2; exit 1; }
[ -n "$COMPOSE_DIR" ] || die "pass the directory that contains compose.yaml, for example ./install.sh ~/docker/n8n"
cd "$COMPOSE_DIR" || die "directory $COMPOSE_DIR does not exist"

RUNNING="$(docker compose ps --status running --services)" || die "docker compose does not work in $COMPOSE_DIR"
grep -qx "$SERVICE" <<<"$RUNNING" || die "service '$SERVICE' is not running. Running services: ${RUNNING//$'\n'/, }"
in_n8n() { docker compose exec -T "$SERVICE" "$@"; }

VERSION="$(in_n8n n8n --version | tail -n 1 | tr -d '\r')"
echo "n8n version: $VERSION"
case "$VERSION" in
  2.4[5-9].*|2.[5-9][0-9].*|2.[1-9][0-9][0-9].*|3.*) ;;
  *) [ "${SKIP_VERSION_CHECK:-0}" = 1 ] || die "the files need n8n 2.45 or later (2.x or 3.x). Update n8n, or run with SKIP_VERSION_CHECK=1 at your own risk." ;;
esac

EXISTING="$(in_n8n n8n list:workflow --onlyId)"
if grep -q "qa01Orchestrator" <<<"$EXISTING"; then
  [ "$OVERWRITE" = 1 ] || die "these workflows are already in n8n. Importing again overwrites your changes, including the stage configuration. If you want that, add --overwrite."
fi

echo "Importing workflows..."
chmod -R a+rX "$HERE/workflows"
TARGET="/tmp/qa-workflows-$(date +%s)"
docker compose cp "$HERE/workflows" "$SERVICE:$TARGET"
in_n8n n8n import:workflow --separate --input="$TARGET"

for id in "${PUBLISH_ORDER[@]}"; do
  echo "Publishing $id..."
  in_n8n n8n publish:workflow --id="$id" || true
done

PUBLISHED="$(in_n8n n8n list:workflow --active=true --onlyId)"
MISSING=()
for id in "${PUBLISH_ORDER[@]}"; do grep -q "$id" <<<"$PUBLISHED" || MISSING+=("$id"); done
[ ${#MISSING[@]} -eq 0 ] || die "could not publish: ${MISSING[*]}. The reason is in the messages above."

echo "Restarting n8n..."
docker compose restart "$SERVICE"
echo
echo "Done. Open n8n and run by hand: first QA 00 Setup, then QA 90 Self-test."
echo "QA 14 Explore is not published: it needs the Antigravity runner service first, see docs/setup.md."
