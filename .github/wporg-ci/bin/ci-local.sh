#!/usr/bin/env bash
# Runs the WordPress.org compliance workflow on this machine, job by job, before you push.
#
#   .github/wporg-ci/bin/ci-local.sh [options] [<plugin-repo>]
#
#   (default)         what a pull request runs: every job on the whole plugin (lint per PR_LINT in the workflow)
#   --push            what a push runs: the source rules and lint on the lines changed since the branch left
#                     the default branch, plus uncommitted work
#   --only <jobs>     comma list of: source,lint,build,rules,plugin-check,clean-install
#   --php <versions>  clean-install PHP versions (default: the lowest supported, 7.4 or later, and 8.3)
#   --fresh           run the workflow's INSTALL_COMMAND in the build copy instead of reusing node_modules
#   --keep            keep the build copy and the unzipped plugin (printed at the end)
#
# Reads the settings from .github/workflows/wporg.yml (env: block) and .github/wporg-ci.conf.
# The build runs on a copy of the working tree (uncommitted changes included), in a folder named
# after the slug, with ../bpl-tools linked in when it sits next to the plugin.
# Set PHP_LINT to a binary of the plugin's Requires PHP version for an exact lint (as CI does), and
# WP_PATH to a local WordPress with Plugin Check active to run Plugin Check here too.

set -u
. "$(dirname "$0")/lib.sh"

ONLY="source,lint,build,rules,plugin-check,clean-install"
PUSH=""
PHPS=""
FRESH=""
KEEP=""
REPO="."
while [ $# -gt 0 ]; do
	case "$1" in
		--only) ONLY="$2"; shift 2 ;;
		--push) PUSH=1; ONLY="source,lint"; shift ;;
		--php) PHPS="$2"; shift 2 ;;
		--fresh) FRESH=1; shift ;;
		--keep) KEEP=1; shift ;;
		-h|--help) sed -n '2,18p' "$0"; exit 0 ;;
		*) REPO="$1"; shift ;;
	esac
done
REPO="$(cd "$REPO" && pwd)" || exit 2
cd "$REPO" || exit 2
CONF="$REPO/.github/wporg-ci.conf"
load_config "$CONF" "$REPO"
want() { case ",$ONLY," in *",$1,"*) return 0 ;; esac; return 1; }

# The workflow's env: block (KEY: value  # comment).
wf() {
	local v
	v=$(grep -m1 -E "^  $1:" .github/workflows/wporg.yml 2>/dev/null | sed -E "s/^  $1:[[:space:]]*//; s/[[:space:]]+#.*$//; s/^'(.*)'$/\1/; s/^\"(.*)\"$/\1/")
	echo "${v:-$2}"
}
INSTALL_COMMAND=$(wf INSTALL_COMMAND 'if [ -f package-lock.json ]; then npm ci; else npm install; fi')
BUILD_COMMAND=$(wf BUILD_COMMAND 'npm run build')
ZIP_FILE=$(wf ZIP_FILE '')
[ -n "$ZIP_FILE" ] || ZIP_FILE="$SLUG.zip"
BPL_TOOLS_REF=$(wf BPL_TOOLS_REF '')
PR_LINT=$(wf PR_LINT all)

# Where "changed" starts: where the branch left the default branch; with nothing ahead, uncommitted work.
BASE=$(DEFAULT_BRANCH="$(git symbolic-ref -q --short refs/remotes/origin/HEAD 2>/dev/null | sed 's#^origin/##')" bash "$CI_ROOT/bin/base.sh" "$REPO")
[ -n "$BASE" ] || BASE=HEAD

# PHPCS and the WordPress standards: the ones on PATH, else a private copy in the kit.
if ! command -v phpcs >/dev/null || ! phpcs -i 2>/dev/null | grep -q WordPress; then
	TOOLS="$CI_ROOT/.tools"
	if [ ! -x "$TOOLS/vendor/bin/phpcs" ] && command -v composer >/dev/null; then
		echo "Installing PHPCS, WordPress standards and PHPCompatibilityWP into $TOOLS (once)"
		mkdir -p "$TOOLS"
		( cd "$TOOLS" && echo '{}' > composer.json \
			&& composer config --no-plugins allow-plugins.dealerdirect/phpcodesniffer-composer-installer true \
			&& composer require -q --no-interaction squizlabs/php_codesniffer:^3.13 wp-coding-standards/wpcs:^3.4 phpcompatibility/phpcompatibility-wp:^2.1 ) || echo "   failed; PHPCS steps will be skipped"
	fi
	[ -x "$TOOLS/vendor/bin/phpcs" ] && PATH="$TOOLS/vendor/bin:$PATH"
fi
HAVE_PHPCS=""
command -v phpcs >/dev/null && phpcs -i 2>/dev/null | grep -q WordPress && HAVE_PHPCS=1

RESULTS=()
result() { RESULTS+=("$(printf '%-14s %s' "$1" "$2")"); }
run_job() { # name command...
	local name="$1"; shift
	echo
	echo "################ $name"
	if "$@"; then result "$name" "passed"; return 0; fi
	result "$name" "FAILED"
	return 1
}

if want source; then
	if [ -n "$PUSH" ]; then
		run_job source bash "$CI_ROOT/bin/source-check.sh" --config "$CONF" --changed "$BASE" "$REPO"
	else
		run_job source bash "$CI_ROOT/bin/source-check.sh" --config "$CONF" "$REPO"
	fi
fi

if want lint; then
	# Push: changed lines. Pull request: everything, PHPCS and ESLint per PR_LINT (all or changed).
	if [ -n "$PUSH" ]; then base="$BASE"; style_base="$BASE"; else base=""; style_base=""; [ "$PR_LINT" = changed ] && style_base="$BASE"; fi
	[ -n "${LINT_ALL:-}" ] && { base=""; style_base=""; }
	lint_all() {
		local s=0
		bash "$CI_ROOT/bin/lint.sh" --config "$CONF" ${base:+--base "$base"} php-lint "$REPO" || s=1
		if [ -n "${PHP_LINT:-}" ]; then
			PATH="$(dirname "$PHP_LINT"):$PATH" bash "$CI_ROOT/bin/lint.sh" --config "$CONF" ${base:+--base "$base"} php-lint "$REPO" || s=1
		fi
		if [ -n "$HAVE_PHPCS" ]; then
			bash "$CI_ROOT/bin/lint.sh" --config "$CONF" ${base:+--base "$base"} phpcompat "$REPO" || s=1
			bash "$CI_ROOT/bin/lint.sh" --config "$CONF" ${style_base:+--base "$style_base"} phpcs "$REPO" || s=1
		else
			echo "== PHPCS steps skipped: no phpcs with the WordPress standards (and no composer to install them)"
		fi
		bash "$CI_ROOT/bin/lint.sh" --config "$CONF" ${style_base:+--base "$style_base"} eslint "$REPO" || s=1
		bash "$CI_ROOT/bin/lint.sh" --config "$CONF" ${style_base:+--base "$style_base"} stylelint "$REPO" || s=1
		return $s
	}
	echo "lint: $([ -n "$base" ] && echo "changed lines since $base" || echo "everything"); coding standards: $([ -n "$style_base" ] && echo "changed lines since $style_base" || echo "every line")"
	run_job lint lint_all
fi

WORK="$(mktemp -d "${TMPDIR:-/tmp}/wporg-ci.XXXXXX")"
BUILD_DIR="$WORK/dist/$SLUG"
built=""
if want build || want rules || want plugin-check || want clean-install; then
	build() {
		mkdir -p "$WORK/src/$SLUG" "$WORK/dist"
		# Tracked and untracked files that git doesn't ignore: what CI would check out, plus your changes.
		git ls-files -z -co --exclude-standard | rsync -a --from0 --files-from=- "$REPO/" "$WORK/src/$SLUG/"
		if [ -n "$BPL_TOOLS_REF" ] && [ -d "$REPO/../bpl-tools" ]; then
			ln -s "$(cd "$REPO/../bpl-tools" && pwd)" "$WORK/src/bpl-tools"
			echo "bpl-tools: linked ../bpl-tools (CI uses $BPL_TOOLS_REF)"
		elif [ -n "$BPL_TOOLS_REF" ]; then
			echo "bpl-tools: cloning $BPL_TOOLS_REF (no ../bpl-tools next to the plugin)"
			git clone -q https://github.com/bPlugins/bpl-tools.git "$WORK/src/bpl-tools" \
				&& git -C "$WORK/src/bpl-tools" checkout -q "$BPL_TOOLS_REF" \
				&& ( cd "$WORK/src/bpl-tools" && npm install --omit=dev --no-audit --no-fund --legacy-peer-deps --silent ) || return 1
		fi
		cd "$WORK/src/$SLUG" || return 1
		if [ -f composer.json ] && command -v composer >/dev/null; then
			echo "+ composer install --no-dev"; composer install --no-dev --no-interaction --no-progress --quiet --optimize-autoloader || return 1
		fi
		if [ -z "$FRESH" ] && [ -d "$REPO/node_modules" ]; then
			ln -s "$REPO/node_modules" node_modules
			echo "node_modules: reusing the plugin's (--fresh runs: $INSTALL_COMMAND)"
		else
			echo "+ $INSTALL_COMMAND"; eval "$INSTALL_COMMAND" || return 1
		fi
		echo "+ $BUILD_COMMAND"; eval "$BUILD_COMMAND" || return 1
		[ -f "$ZIP_FILE" ] || { echo "The build left no zip at $ZIP_FILE"; return 1; }
		unzip -Z1 "$ZIP_FILE" > "$WORK/files.txt"
		if grep -qv "^$SLUG/" "$WORK/files.txt"; then unzip -q "$ZIP_FILE" -d "$BUILD_DIR"; else unzip -q "$ZIP_FILE" -d "$WORK/dist"; fi
		if grep -E '(^|/)(node_modules|\.git|\.github)/|\.DS_Store$' "$WORK/files.txt"; then echo "node_modules, .git, .github or .DS_Store in the zip"; return 1; fi
		echo "$(wc -l < "$WORK/files.txt" | tr -d ' ') files in $ZIP_FILE"
		cd "$REPO" || return 1
	}
	run_job build build && built=1
	cd "$REPO" || exit 2
fi

if [ -n "$built" ] && want rules; then
	rules() {
		local s=0
		REPO_DIR="$REPO" bash "$CI_ROOT/bin/wporg-check.sh" --config "$CONF" "$BUILD_DIR" --links || s=1
		if [ -n "$HAVE_PHPCS" ]; then bash "$CI_ROOT/bin/phpcs-check.sh" --config "$CONF" "$BUILD_DIR" || s=1; else echo "== phpcs-check skipped: no phpcs"; fi
		return $s
	}
	run_job rules rules
fi

if [ -n "$built" ] && want plugin-check; then
	run_job plugin-check bash "$CI_ROOT/bin/plugin-check.sh" --config "$CONF" "$BUILD_DIR"
fi

if [ -n "$built" ] && want clean-install; then
	if [ -x "$CI_ROOT/node_modules/.bin/wp-playground-cli" ]; then
		if [ -z "$PHPS" ]; then
			min=$(field "$MAIN_FILE" 'Requires PHP' | cut -d. -f1,2); min=${min:-7.4}
			low=$(printf '%s\n7.4\n' "$min" | sort -t. -k1,1n -k2,2n | tail -1)
			PHPS="$low"; [ "$low" = 8.3 ] || PHPS="$low,8.3"
		fi
		for v in ${PHPS//,/ }; do
			run_job "clean-install $v" env WPORG_OUT="$WORK/clean-install-$v" bash "$CI_ROOT/bin/clean-install.sh" --config "$CONF" "$BUILD_DIR" "$v"
		done
	else
		result clean-install "skipped (cd $CI_ROOT && npm ci && npx playwright install chromium)"
	fi
fi

echo
echo "################ Summary"
for r in "${RESULTS[@]}"; do echo "  $r"; done
if [ -n "$KEEP" ]; then
	echo "  kept: $WORK"
else
	rm -rf "$WORK"
fi
case "${RESULTS[*]}" in *FAILED*) exit 1 ;; esac
exit 0
