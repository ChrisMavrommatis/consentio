#!/usr/bin/env bash
# Says whether package.json carries a version that origin has no tag for.
# Prints version= and pending=, and hands both to the workflow when there is one.
set -euo pipefail

version=$(jq -er .version package.json)

# Assigned first, so an unreachable origin fails here instead of reading as "no tag".
tag=$(git ls-remote --tags origin "refs/tags/$version")

pending=true
if [ -n "$tag" ]; then
	pending=false
fi

printf 'version=%s\npending=%s\n' "$version" "$pending" | tee -a "${GITHUB_OUTPUT:-/dev/null}"
