#!/usr/bin/env bash
# WordPress Plugin Check on the built plugin, from this machine (CI uses WordPress/plugin-check-action).
#
#   WP_PATH=/path/to/wordpress plugin-check.sh --config <plugin-repo>/.github/wporg-ci.conf <built-dir>
#
# Needs wp-cli and a local WordPress with the Plugin Check plugin active (Local, wp-env, MAMP…):
# Plugin Check runs on the folder by path, so the plugin is never installed on that site.
# Every check, experimental ones included; errors fail, warnings print.

set -u
. "$(dirname "$0")/lib.sh"

CONF=""
DIR=""
while [ $# -gt 0 ]; do
	case "$1" in
		--config) CONF="$2"; shift 2 ;;
		*) DIR="$1"; shift ;;
	esac
done
[ -n "$DIR" ] && [ -n "$CONF" ] || { echo "usage: WP_PATH=<wordpress> plugin-check.sh --config <wporg-ci.conf> <built-dir>" >&2; exit 2; }
DIR="$(cd "$DIR" && pwd)" || exit 2
case "$CONF" in /*) ;; *) CONF="$PWD/$CONF" ;; esac
load_config "$CONF" "$DIR"

section "Plugin Check (every check, experimental included)"
if ! command -v wp >/dev/null; then
	echo "   skipped: no wp-cli. Install it, or let CI run Plugin Check."
	exit 0
fi
WP=(wp)
[ -n "${WP_PATH:-}" ] && WP+=(--path="$WP_PATH")
if ! "${WP[@]}" plugin is-active plugin-check >/dev/null 2>&1; then
	echo "   skipped: set WP_PATH to a local WordPress with the Plugin Check plugin active (wp plugin install plugin-check --activate)"
	exit 0
fi

if [ "$MAIN_FILE" = index.php ]; then
	echo "   skipped: Plugin Check can't find a main file called index.php when it checks a folder by path"
	echo "   (it reports nothing at all). CI installs the plugin and runs Plugin Check properly."
	exit 0
fi

# CSV rows (type,file,line,code,message) -> tab-separated, messages flattened.
rows=$("${WP[@]}" plugin check "$DIR" --slug="$SLUG" --include-experimental --format=csv --fields=type,file,line,code,message 2>/dev/null \
	| python3 -I -c '
import csv, sys
for r in csv.reader(sys.stdin):
    if len(r) >= 5 and r[0] in ("ERROR", "WARNING"):
        print("\t".join([r[0], r[1], r[2] or "1", r[3], " ".join(r[4].split())[:300]]))
')
while IFS=$'\t' read -r type file line code msg; do
	[ -z "$type" ] && continue
	level=warning; [ "$type" = ERROR ] && level=error
	annotate "$level" "$file" "$line" "$msg [plugin-check: $code]"
done <<<"$rows"
finish plugin-check
