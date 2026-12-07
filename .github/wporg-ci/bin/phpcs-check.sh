#!/usr/bin/env bash
# Escaping and translation calls in every shipped PHP file, vendored libraries included: wp.org
# reviewers read vendor/ even though Plugin Check skips it. phpcs:ignore comments do not count.
#
#   phpcs-check.sh --config <plugin-repo>/.github/wporg-ci.conf <built-dir>
#
# Needs phpcs with WordPress Coding Standards 3 (the workflow installs them).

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
[ -n "$DIR" ] && [ -n "$CONF" ] || { echo "usage: phpcs-check.sh --config <wporg-ci.conf> <built-dir>" >&2; exit 2; }
DIR="$(cd "$DIR" && pwd)" || exit 2
case "$CONF" in /*) ;; *) CONF="$PWD/$CONF" ;; esac
load_config "$CONF" "$DIR"
command -v phpcs >/dev/null || { echo "phpcs not found (composer global require wp-coding-standards/wpcs:^3)" >&2; exit 2; }
cd "$DIR" || exit 2

# The Freemius SDK is reviewed by wp.org as it is; Codestar parts a plugin leaves out never ship.
IGN='*/node_modules/*,*/freemius/*,*.asset.php'
STATUS=0
REPORT=()
[ -n "${GITHUB_ACTIONS:-}" ] && command -v cs2pr >/dev/null && REPORT=(--report=checkstyle)

run() { # label annotations(yes|no) args...
	local label="$1" ann="$2"; shift 2
	local flags=(-q --no-colors --extensions=php --ignore="$IGN" --basepath="$DIR")
	[ "$ann" = no ] && flags+=(--ignore-annotations)
	echo "== $label"
	if [ "${#REPORT[@]}" -gt 0 ]; then
		local out rc
		out=$(phpcs "${flags[@]}" "${REPORT[@]}" "$@")
		rc=$?
		echo "$out" | cs2pr --graceful-warnings || true
		[ "$rc" -eq 0 ] || STATUS=1
	else
		phpcs "${flags[@]}" "$@" || STATUS=1
	fi
}

# Our own PHP in the build: everything outside bundled libraries.
own=()
for p in *.php inc includes src build public admin app classes core blocks; do [ -e "$p" ] && own+=("$p"); done

if ! rule_off escape; then
	# phpcs:ignore comments don't count: wp.org reviewers read the code, not the annotations.
	run "Escaping at output (WordPress.Security.EscapeOutput), every shipped PHP file" no \
		--standard=WordPress --sniffs=WordPress.Security.EscapeOutput .
fi

if ! rule_off security; then
	# Errors only, and a justified phpcs:ignore is respected, as in Plugin Check.
	run "Nonces, input sanitising, prepared SQL and safe redirects (our PHP: ${own[*]})" yes -n \
		--standard=WordPress --sniffs=WordPress.Security.NonceVerification,WordPress.Security.ValidatedSanitizedInput,WordPress.Security.SafeRedirect,WordPress.DB.PreparedSQL,WordPress.DB.PreparedSQLPlaceholders,WordPress.WP.AlternativeFunctions,WordPress.PHP.DevelopmentFunctions,WordPress.PHP.DiscouragedPHPFunctions,Generic.PHP.ForbiddenFunctions \
		"${own[@]}"
fi

if ! rule_off prefix; then
	if [ "${#PREFIXES[@]}" -eq 0 ]; then
		echo "== Unique prefixes: skipped (set PREFIXES in .github/wporg-ci.conf; wp.org rejects generic global names)"
	else
		ruleset="$(mktemp -d "${TMPDIR:-/tmp}/wporg-prefix.XXXXXX")/ruleset.xml"
		{
			echo '<?xml version="1.0"?><ruleset name="prefixes"><rule ref="WordPress.NamingConventions.PrefixAllGlobals"><properties><property name="prefixes" type="array">'
			for p in "${PREFIXES[@]}"; do echo "<element value=\"$p\"/>"; done
			echo '</property></properties></rule>'
			echo '<rule ref="WordPress.NamingConventions.PrefixAllGlobals.ShortPrefixPassed"><severity>0</severity></rule></ruleset>'
		} > "$ruleset"
		run "Global functions, classes, constants, hooks and options use a unique prefix (${PREFIXES[*]})" yes -n --standard="$ruleset" "${own[@]}"
		rm -rf "$(dirname "$ruleset")"
	fi
fi

if ! rule_off phpcs-i18n; then
	# Every shipped file uses the plugin's text domain: wp.org flagged vendored csf and bfields domains too.
	# A library may keep its own domain only through PHPCS_I18N, with the reason in the config.
	[ "${#PHPCS_I18N[@]}" -gt 0 ] || PHPCS_I18N=("$TEXT_DOMAIN|.")
	for entry in "${PHPCS_I18N[@]}"; do
		domain="${entry%%|*}"
		# shellcheck disable=SC2206
		paths=(${entry#*|})
		run "Translation calls use the literal text domain '$domain' (WordPress.WP.I18n): ${paths[*]}" no \
			--standard=WordPress --sniffs=WordPress.WP.I18n --runtime-set text_domain "$domain" "${paths[@]}"
	done
fi

echo
[ "$STATUS" -eq 0 ] && echo "phpcs-check: clean" || echo "phpcs-check: problems found"
exit "$STATUS"
