#!/usr/bin/env bash
# Build the production image and run the same HTTP suite used for local development.
set -euo pipefail
cd "$(dirname "$0")/.."

image=$(docker build --quiet .)
container=$(docker run -d -p 127.0.0.1::8080 "$image")
cleanup() {
    if [[ $? != 0 ]]; then docker logs --tail 80 "$container" >&2 || true; fi
    docker rm -f "$container" >/dev/null || true
}
trap cleanup EXIT
base="http://$(docker port "$container" 8080/tcp)"
export NO_PROXY=127.0.0.1 no_proxy=127.0.0.1
for _ in {1..60}; do
    if curl --fail --silent --max-time 3 "$base/" >/dev/null; then
        python3 scripts/smoke_routes.py "$base"
        exit 0
    fi
    if [[ $(docker inspect --format '{{.State.Running}}' "$container") != true ]]; then
        echo "FlightJournal stopped during startup." >&2
        exit 1
    fi
    sleep 1
done
echo "Timed out waiting for FlightJournal on $base." >&2
exit 1
