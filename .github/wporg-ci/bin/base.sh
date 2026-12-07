#!/usr/bin/env bash
# Prints the commit that "changed files" are measured from, for lint.sh --base:
#   a pull request: its base commit; a push: the commit before it; a new branch: where it left the default branch.
# Prints nothing when none of those can be found (lint then checks every file).
#
#   base.sh [<repo>]     reads PR_BASE, BEFORE and DEFAULT_BRANCH from the environment

set -u
cd "${1:-.}" || exit 0
if [ -n "${PR_BASE:-}" ] && git cat-file -e "$PR_BASE^{commit}" 2>/dev/null; then
	echo "$PR_BASE"
elif [ -n "${BEFORE:-}" ] && ! echo "$BEFORE" | grep -qE '^0+$' && git cat-file -e "$BEFORE^{commit}" 2>/dev/null; then
	echo "$BEFORE"
else
	branch="${DEFAULT_BRANCH:-main}"
	git fetch -q --no-tags origin "$branch" 2>/dev/null || true
	mb=$(git merge-base HEAD "origin/$branch" 2>/dev/null) || true
	[ -n "$mb" ] && [ "$mb" != "$(git rev-parse HEAD)" ] && echo "$mb"
fi
exit 0
