#!/usr/bin/env bash
# Checks that an image does not run as root and that the service in it works (NFR-9).
# Usage: scripts/check-container.sh <image>
set -euo pipefail

image="$1"

user_id="$(docker run --rm --entrypoint id "$image" -u)"
if [ "$user_id" = "0" ]; then
    echo "✗ The image runs as root"
    exit 1
fi
echo "✓ Runs as user $user_id, not root"

container="$(docker run --rm --detach --init --publish 127.0.0.1::3000 "$image")"
trap 'docker stop "$container" > /dev/null' EXIT
address="http://$(docker port "$container" 3000/tcp)"

for _ in {1..50}; do
    docker logs "$container" | grep --quiet '"event":"started"' && break
    sleep 0.2
done

created="$(curl --silent --show-error --fail --data '{"long_url":"https://example.com/docs"}' \
    "$address/links")"
code="$(sed -E 's/.*"code":"([^"]+)".*/\1/' <<< "$created")"
location="$(curl --silent --show-error --output /dev/null --write-out '%{http_code} %{redirect_url}' "$address/s/$code")"
if [ "$location" != "302 https://example.com/docs" ]; then
    echo "✗ Expected a redirect to the long URL, got: $location"
    exit 1
fi
echo "✓ Creates a short link and redirects it"
