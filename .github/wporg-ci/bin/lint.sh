#!/usr/bin/env bash
# PHP and JS lint, the way dokan-lite runs it: syntax and PHP-version compatibility on every file,
# coding standards on the files a change touches.
#
#   lint.sh [--config <file>] [--base <git-ref>] <step> [<plugin-repo>]
#
# Steps:
#   php-lint    php -l on every shipped PHP file with the php on PATH (CI runs the lowest and latest PHP)
#   phpcompat   PHPCompatibilityWP on every shipped PHP file: nothing newer than the header's Requires PHP
#   phpcs       WordPress coding standards (the plugin's phpcs.xml[.dist], else the bPlugins house style)
#               on the PHP files changed since --base; every file when no base is given
#   eslint      ESLint on the changed JS files under JS_SRC (needs the plugin's node_modules)
#   stylelint   Stylelint on the changed CSS/SCSS files under STYLE_SRC (when LINT_CSS=true)
#   all         all of the above
#
# Exit 1 on any error. Prints GitHub annotations when GITHUB_ACTIONS is set.

set -u
. "$(dirname "$0")/lib.sh"

CONF=""
BASE=""
STEP=""
REPO="."
while [ $# -gt 0 ]; do
	case "$1" in
		--config) CONF="$2"; shift 2 ;;
		--base) BASE="$2"; shift 2 ;;
		php-lint|phpcompat|phpcs|eslint|stylelint|all) STEP="$1"; shift ;;
		*) REPO="$1"; shift ;;
	esac
done
[ -n "$STEP" ] || { echo "usage: lint.sh [--config <file>] [--base <ref>] php-lint|phpcompat|phpcs|eslint|stylelint|all [<repo>]" >&2; exit 2; }
cd "$REPO" || exit 2
[ -n "$CONF" ] || CONF=".github/wporg-ci.conf"
case "$CONF" in /*) ;; *) CONF="$PWD/$CONF" ;; esac
load_config "$CONF" .
STATUS=0
MERGE_BASE=""
if [ -n "$BASE" ]; then
	MERGE_BASE=$(git merge-base "$BASE" HEAD 2>/dev/null) || MERGE_BASE="$BASE"
fi

# Tracked files matching globs, minus tooling, tests and EXCLUDE_PATHS (one per line).
tracked() {
	git ls-files -- "$@" | while IFS= read -r f; do
		case "$f" in tests/*|tools/*|bin/*|node_modules/*|*/node_modules/*|.github/*|*.asset.php) continue ;; esac
		skip=""
		for p in ${EXCLUDE_PATHS[@]+"${EXCLUDE_PATHS[@]}"}; do case "$f" in "${p%/}"|"${p%/}"/*) skip=1 ;; esac; done
		[ -z "$skip" ] && [ -f "$f" ] && echo "$f"
	done
}

# Files changed since BASE (or every tracked file without a base), limited to globs: committed,
# uncommitted and new files alike, measured from where the branch left BASE.
changed() {
	if [ -z "$BASE" ]; then
		tracked "$@"
		return
	fi
	{ git diff --name-only --diff-filter=ACMR "$MERGE_BASE" -- "$@"; git ls-files --others --exclude-standard -- "$@"; } 2>/dev/null | sort -u | while IFS= read -r f; do
		case "$f" in tests/*|tools/*|bin/*|node_modules/*|*/node_modules/*|.github/*|vendor/*|*.asset.php) continue ;; esac
		skip=""
		for p in ${EXCLUDE_PATHS[@]+"${EXCLUDE_PATHS[@]}"}; do case "$f" in "${p%/}"|"${p%/}"/*) skip=1 ;; esac; done
		[ -z "$skip" ] && [ -f "$f" ] && echo "$f"
	done
}

phpcs_bin() {
	command -v phpcs >/dev/null || { echo "phpcs not found (composer global require wp-coding-standards/wpcs:^3 phpcompatibility/phpcompatibility-wp:^2)" >&2; return 1; }
}

# phpcs with checkstyle annotations on GitHub, plain output locally.
run_phpcs() {
	if [ -n "${GITHUB_ACTIONS:-}" ] && command -v cs2pr >/dev/null; then
		local out rc
		out=$(phpcs -q --no-colors --report=checkstyle "$@")
		rc=$?
		echo "$out" | cs2pr --graceful-warnings || true
		return $rc
	fi
	phpcs -q --no-colors "$@"
}

# wp.org reviewers ask for prefixes of at least 4 characters.
short_prefixes() {
	local p
	for p in ${PREFIXES[@]+"${PREFIXES[@]}"}; do
		[ "${#p}" -ge 4 ] || annotate warning "${CONF#"$PWD"/}" 1 "PREFIXES: \"$p\" is shorter than 4 characters; wp.org asks for a longer, unique prefix (e.g. the plugin slug) [prefix]"
	done
}

req_php() { field "$MAIN_FILE" 'Requires PHP' | cut -d. -f1,2; }

step_php_lint() {
	section "php -l on $([ -n "$BASE" ] && echo "the PHP files changed since $BASE" || echo "every shipped PHP file") (PHP $(php -r 'echo PHP_VERSION;'))"
	local f out line bad=0
	while IFS= read -r f; do
		out=$(php -n -l "$f" 2>&1) && continue
		line=$(echo "$out" | grep -oE 'on line [0-9]+' | head -1 | grep -oE '[0-9]+')
		annotate error "$f" "${line:-1}" "PHP $(php -r 'echo PHP_MAJOR_VERSION.".".PHP_MINOR_VERSION;') syntax error [php-lint]: $(echo "$out" | grep -m1 -iE 'error' | sed -E 's/ in .* on line [0-9]+//')"
		bad=1
	done < <(changed '*.php')
	[ "$bad" -eq 0 ] && echo "   clean" || STATUS=1
}

step_phpcompat() {
	local min
	min=$(req_php)
	[ -n "$min" ] || min=7.4
	section "PHPCompatibilityWP: nothing newer than PHP $min (the header's Requires PHP) on $([ -n "$BASE" ] && echo "the lines changed since $BASE" || echo "every shipped PHP file, vendored libraries included")"
	phpcs_bin || { STATUS=1; return; }
	local list=()
	while IFS= read -r f; do
		case "$f" in vendor/freemius/*|freemius/*) continue ;; esac
		list+=("$f")
	done < <(changed '*.php')
	[ "${#list[@]}" -gt 0 ] || { echo "   no PHP files to check"; return; }
	if [ -n "$BASE" ]; then
		phpcs -q --no-colors --report=json --standard=PHPCompatibilityWP --runtime-set testVersion "$min-" -n "${list[@]}" 2>/dev/null \
			| python3 -I "$CI_ROOT/bin/diff-filter.py" --base "$MERGE_BASE" --tool phpcs --repo "$PWD" || STATUS=1
	else
		run_phpcs --standard=PHPCompatibilityWP --runtime-set testVersion "$min-" -n "${list[@]}" || STATUS=1
	fi
}

step_phpcs() {
	section "WordPress coding standards on $([ -n "$BASE" ] && echo "the lines changed since $BASE" || echo "every line of every PHP file")"
	phpcs_bin || { STATUS=1; return; }
	local list=() f
	while IFS= read -r f; do list+=("$f"); done < <(changed '*.php' | grep -vE '^(vendor|lib|libs|freemius)/')
	[ "${#list[@]}" -gt 0 ] || { echo "   no PHP files to check"; return; }
	local standard=""
	for f in phpcs.xml .phpcs.xml phpcs.xml.dist .phpcs.xml.dist; do [ -f "$f" ] && { standard="$f"; break; }; done
	local ruleset
	ruleset="$(mktemp -d "${TMPDIR:-/tmp}/wporg-phpcs.XXXXXX")/ruleset.xml"
	{
		echo '<?xml version="1.0"?><ruleset name="wporg-ci">'
		echo "<config name=\"minimum_wp_version\" value=\"$(field "$MAIN_FILE" 'Requires at least')\"/>"
		if [ -n "$standard" ]; then
			echo "<rule ref=\"$PWD/$standard\"/>"
		else
			echo "<rule ref=\"$CI_ROOT/standards/phpcs.xml\"/>"
		fi
		echo "<rule ref=\"WordPress.WP.I18n\"><properties><property name=\"text_domain\" type=\"array\"><element value=\"$TEXT_DOMAIN\"/></property></properties></rule>"
		if [ "${#PREFIXES[@]}" -gt 0 ]; then
			echo '<rule ref="WordPress.NamingConventions.PrefixAllGlobals"><properties><property name="prefixes" type="array">'
			for p in "${PREFIXES[@]}"; do echo "<element value=\"$p\"/>"; done
			echo '</property></properties></rule>'
			# A short prefix is reported once (below), not on line 1 of every file.
			echo '<rule ref="WordPress.NamingConventions.PrefixAllGlobals.ShortPrefixPassed"><severity>0</severity></rule>'
		fi
		echo '</ruleset>'
	} > "$ruleset"
	echo "   ruleset: ${standard:-bPlugins house style (standards/phpcs.xml)}; ${#list[@]} file(s)"
	short_prefixes
	if [ -n "$BASE" ]; then
		# Only the lines this change adds or edits: new code is held to the standard, old code doesn't block.
		phpcs -q --no-colors --report=json --standard="$ruleset" "${list[@]}" 2>/dev/null \
			| python3 -I "$CI_ROOT/bin/diff-filter.py" --base "$MERGE_BASE" --tool phpcs --repo "$PWD" || STATUS=1
	else
		run_phpcs --standard="$ruleset" --runtime-set ignore_warnings_on_exit 1 "${list[@]}" || STATUS=1
	fi
	rm -rf "$(dirname "$ruleset")"
}

step_eslint() {
	section "ESLint on $([ -n "$BASE" ] && echo "the lines changed since $BASE" || echo "every JS file") under ${JS_SRC[*]}"
	local list=() f
	while IFS= read -r f; do list+=("$f"); done < <(changed "${JS_SRC[@]}")
	[ "${#list[@]}" -gt 0 ] || { echo "   no JS files to check"; return; }
	[ -d node_modules ] || { echo "   skipped: run the plugin's npm install first"; return; }
	local cmd=()
	if ls .eslintrc* eslint.config.* >/dev/null 2>&1 || grep -q '"eslintConfig"' package.json 2>/dev/null; then
		[ -x node_modules/.bin/eslint ] && cmd=(node_modules/.bin/eslint)
	fi
	[ "${#cmd[@]}" -gt 0 ] || { [ -x node_modules/.bin/wp-scripts ] && cmd=(node_modules/.bin/wp-scripts lint-js); }
	[ "${#cmd[@]}" -gt 0 ] || { echo "   skipped: no eslint or @wordpress/scripts in node_modules"; return; }
	if [ -n "$BASE" ]; then
		"${cmd[@]}" --format json "${list[@]}" 2>/dev/null \
			| python3 -I "$CI_ROOT/bin/diff-filter.py" --base "$MERGE_BASE" --tool eslint --repo "$PWD"
		local rc=$?
	else
		"${cmd[@]}" --quiet "${list[@]}"
		local rc=$?
	fi
	[ "$rc" -eq 0 ] || STATUS=1
}

step_stylelint() {
	[ "${LINT_CSS:-false}" = true ] || { section "Stylelint (off: set LINT_CSS=true in .github/wporg-ci.conf)"; return; }
	section "Stylelint on $([ -n "$BASE" ] && echo "the style files changed since $BASE" || echo "every style file") under ${STYLE_SRC[*]}"
	local list=() f
	while IFS= read -r f; do list+=("$f"); done < <(changed "${STYLE_SRC[@]}")
	[ "${#list[@]}" -gt 0 ] || { echo "   no style files to check"; return; }
	[ -x node_modules/.bin/wp-scripts ] || { echo "   skipped: no @wordpress/scripts in node_modules"; return; }
	node_modules/.bin/wp-scripts lint-style --quiet "${list[@]}" || STATUS=1
}

case "$STEP" in
	php-lint) step_php_lint ;;
	phpcompat) step_phpcompat ;;
	phpcs) step_phpcs ;;
	eslint) step_eslint ;;
	stylelint) step_stylelint ;;
	all) step_php_lint; step_phpcompat; step_phpcs; step_eslint; step_stylelint ;;
esac

echo
[ "$STATUS" -eq 0 ] && echo "lint $STEP: clean" || echo "lint $STEP: problems found"
exit "$STATUS"
