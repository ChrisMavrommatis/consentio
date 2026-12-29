#!/usr/bin/env bash
# Fails if the committed dist/ is not what this source builds. Run the build: scripts first.
#
# Only true of a release: between two of them dist/ is meant to fall behind.
set -euo pipefail

if ! diff -rq build dist; then
	echo
	echo "This is a new version, and its dist/ is not what the source builds."
	echo "Run the Release workflow on the release branch, then merge that."
	exit 1
fi

echo "dist/ is what this source builds."
