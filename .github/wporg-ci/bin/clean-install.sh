#!/usr/bin/env bash
# Clean-install test: the built plugin on a fresh WordPress (Playground) with WP_DEBUG on.
#
#   clean-install.sh --config <plugin-repo>/.github/wporg-ci.conf <built-dir> [php-version]
#
# Activates the plugin from wp-admin, opens every admin screen it adds, the block editor and a
# front-end page, and fails on PHP notices (shown or logged), activation output, missing plugin
# files, JS errors, iframes in wp-admin, or requests to hosts the readme does not disclose.
# Needs `npm ci` in this repo and a Playwright Chromium (npx playwright install chromium).

set -euo pipefail
. "$(dirname "$0")/lib.sh"

CONF=""
ARGS=()
while [ $# -gt 0 ]; do
	case "$1" in
		--config) CONF="$2"; shift 2 ;;
		*) ARGS+=("$1"); shift ;;
	esac
done
[ "${#ARGS[@]}" -ge 1 ] && [ -n "$CONF" ] || { echo "usage: clean-install.sh --config <wporg-ci.conf> <built-dir> [php]" >&2; exit 2; }
PLUGIN_DIR="$(cd "${ARGS[0]}" && pwd)"
PHP="${ARGS[1]:-8.3}"
case "$CONF" in /*) ;; *) CONF="$PWD/$CONF" ;; esac
load_config "$CONF" "$PLUGIN_DIR"

PORT="${WPORG_PORT:-9400}"
OUT="${WPORG_OUT:-$CI_ROOT/clean-install/out}"
rm -rf "$OUT" && mkdir -p "$OUT"
BIN="$CI_ROOT/node_modules/.bin"
[ -x "$BIN/wp-playground-cli" ] || { echo "Run npm ci in $CI_ROOT first" >&2; exit 2; }

# The seed step publishes a page with FRONT_CONTENT and records the PHP version; Playground ignores
# --php unless the blueprint pins it too.
BLUEPRINT="$OUT/blueprint.json"
FRONT_CONTENT="$FRONT_CONTENT" node -e '
const fs = require("fs");
const [, out, php] = process.argv;
const content = JSON.stringify(process.env.FRONT_CONTENT || "<!-- wp:paragraph --><p>Clean install</p><!-- /wp:paragraph -->");
const code = `<?php require "/wordpress/wp-load.php"; require_once ABSPATH . "wp-admin/includes/plugin.php"; activate_plugin("hello.php");
$id = wp_insert_post(["post_type" => "page", "post_status" => "publish", "post_title" => "Front", "post_name" => "front", "post_content" => ${content.replace(/\$/g, "\\$")}]);
wp_insert_post(["post_type" => "page", "post_status" => "publish", "post_title" => "Plain", "post_name" => "plain", "post_content" => "<!-- wp:paragraph --><p>No plugin content here.</p><!-- /wp:paragraph -->"]);
file_put_contents("/wordpress/wp-content/ci-out/seed.txt", "page=" . $id . "\\nphp=" . PHP_VERSION . "\\n");`;
fs.writeFileSync(out, JSON.stringify({
	$schema: "https://playground.wordpress.net/blueprint-schema.json",
	preferredVersions: { php, wp: "latest" },
	landingPage: "/wp-admin/plugins.php",
	steps: [
		{ step: "defineWpConfigConsts", consts: { WP_DEBUG: true, WP_DEBUG_LOG: "/wordpress/wp-content/ci-out/debug.log", WP_DEBUG_DISPLAY: true } },
		{ step: "runPHP", code },
	],
}, null, 2));
' "$BLUEPRINT" "$PHP"

"$BIN/wp-playground-cli" server \
	--php="$PHP" --wp=latest --port="$PORT" \
	--mount="$PLUGIN_DIR:/wordpress/wp-content/plugins/$SLUG" \
	--mount="$OUT:/wordpress/wp-content/ci-out" \
	--blueprint="$BLUEPRINT" \
	--verbosity=quiet > "$OUT/server.log" 2>&1 &
SERVER=$!
trap 'kill $SERVER 2>/dev/null || true' EXIT

for _ in $(seq 1 120); do
	if [ -f "$OUT/seed.txt" ] && curl -s -o /dev/null "http://127.0.0.1:$PORT/wp-login.php"; then break; fi
	if ! kill -0 $SERVER 2>/dev/null; then cat "$OUT/server.log"; exit 1; fi
	sleep 2
done
[ -f "$OUT/seed.txt" ] || { echo "Playground did not start"; cat "$OUT/server.log"; exit 1; }
grep -q "^php=$PHP\." "$OUT/seed.txt" || { echo "::error::expected PHP $PHP, got $(grep '^php=' "$OUT/seed.txt")"; exit 1; }
echo "running on $(grep '^php=' "$OUT/seed.txt")"

screens=""
for s in ${ADMIN_SCREENS[@]+"${ADMIN_SCREENS[@]}"}; do screens="$screens$s"$'\n'; done

WPORG_URL="http://127.0.0.1:$PORT" WPORG_OUT="$OUT" WPORG_PLUGIN_DIR="$PLUGIN_DIR" \
	WPORG_SLUG="$SLUG" WPORG_MAIN="$MAIN_FILE" WPORG_FRONT_SELECTOR="$FRONT_SELECTOR" WPORG_SCREENS="$screens" \
	"$BIN/playwright" test -c "$CI_ROOT/clean-install/playwright.config.ts"
