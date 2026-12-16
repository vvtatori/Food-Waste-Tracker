#!/usr/bin/env bash
# Pull a tested, static frontend release from this public GitHub repository.
set -euo pipefail
umask 022

repo="vvtatori/Food-Waste-Tracker"
root="${SITE_ROOT:-/var/www/food-waste-tracker}"
state="${STATE_DIRECTORY:-/var/lib/food-waste-frontend}"
archive_name="tracker-frontend.tar.gz"
tmp="$(mktemp -d "$state/check.XXXXXX")"
trap 'rm -rf -- "$tmp"' EXIT

# This public API request uses no AWS credentials or GitHub token.
curl_args=(--silent --show-error --location --proto '=https' --proto-redir '=https')
status="$(curl "${curl_args[@]}" --max-time 20 \
  --header 'Accept: application/vnd.github+json' \
  --output "$tmp/release.json" --write-out '%{http_code}' \
  "https://api.github.com/repos/$repo/releases/latest")"

if [[ "$status" == 404 ]]; then
  echo "No frontend release yet."
  exit 0
fi
if [[ "$status" != 200 ]]; then
  echo "GitHub release lookup returned HTTP $status." >&2
  exit 1
fi

# Accept only frontend releases with the expected Asset digest and full commit ID.
release="$(python3 - "$tmp/release.json" "$archive_name" <<'PY'
import json
import re
import sys

with open(sys.argv[1], encoding="utf-8") as file:
    release = json.load(file)

tag = release.get("tag_name", "")
if not re.fullmatch(r"web-[0-9a-f]{40}", tag):
    sys.exit(0)

for asset in release.get("assets", []):
    if asset.get("name") == sys.argv[2]:
        digest = asset.get("digest") or ""
        if re.fullmatch(r"sha256:[0-9a-f]{64}", digest):
            print(tag, digest.removeprefix("sha256:"))
            sys.exit(0)
sys.exit("Frontend release is missing its asset or GitHub SHA-256 digest.")
PY
)"

if [[ -z "$release" ]]; then
  echo "The latest GitHub release is not a frontend release; leaving the site unchanged."
  exit 0
fi

read -r tag digest <<< "$release"
sha="${tag#web-}"
if [[ -f "$root/deploy-version.txt" ]] && [[ "$(<"$root/deploy-version.txt")" == "$sha" ]]; then
  exit 0
fi

curl "${curl_args[@]}" --fail --max-time 60 --output "$tmp/frontend.tgz" \
  "https://github.com/$repo/releases/download/$tag/$archive_name"
printf '%s  %s\n' "$digest" "$tmp/frontend.tgz" | sha256sum --check --status

mkdir "$tmp/site"
python3 - "$tmp/frontend.tgz" "$tmp/site" <<'PY'
from pathlib import PurePosixPath
import sys
import tarfile

with tarfile.open(sys.argv[1], "r:gz") as archive:
    entries = archive.getmembers()
    if any(
        not (member.isfile() or member.isdir())
        or any(part.startswith(".") for part in PurePosixPath(member.name).parts)
        for member in entries
    ):
        sys.exit("Unexpected files in the static build.")
    archive.extractall(sys.argv[2], filter="data")
PY

test -s "$tmp/site/index.html"
test -d "$tmp/site/assets"
[[ "$(<"$tmp/site/deploy-version.txt")" == "$sha" ]]
mv "$tmp/site/index.html" "$tmp/index.html"
mv "$tmp/site/deploy-version.txt" "$tmp/deploy-version.txt"

# Copy assets first. The old page and its assets remain usable until the new index is ready.
cp -R -- "$tmp/site/." "$root/"
install -m 0644 "$tmp/index.html" "$root/.index.next"
install -m 0644 "$tmp/deploy-version.txt" "$root/.version.next"
mv -f -- "$root/.index.next" "$root/index.html"
mv -f -- "$root/.version.next" "$root/deploy-version.txt"
echo "Published frontend commit $sha."
