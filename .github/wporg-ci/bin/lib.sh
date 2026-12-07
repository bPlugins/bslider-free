# Shared by the check scripts: config, annotations, rule switches. Sourced, never run.
# Works on macOS bash 3.2 (no associative arrays, no mapfile).

ERRORS=0
WARNINGS=0
CI_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

# Defaults; .github/wporg-ci.conf in the plugin repo overrides them. See templates/wporg-ci.conf.
config_defaults() {
	SLUG=""
	MAIN_FILE=""
	TEXT_DOMAIN=""
	VERSION_CONSTANT=""
	FREEMIUS="none"            # none | sdk (Freemius WordPress SDK) | lite (bPlugins freemius-lite)
	EXCLUDE_PATHS=()           # repo paths never shipped (old copies, demos); left out of every source check
	OWN_PHP=()                 # our PHP, as git pathspecs (default: all PHP outside vendor/ and freemius/)
	JS_SRC=('src/*.js' 'src/*.jsx' 'src/*.ts' 'src/*.tsx')
	STYLE_SRC=('src/*.scss' 'src/*.css')
	EMBED_SOURCE=()            # where "no iframes or video embeds" applies (default: OWN_PHP + JS_SRC)
	EMBED_BUILD=()             # the same in the build, as find -path globs (default: every file)
	BUNDLE_DIRS=('build')      # built JS folders whose translation calls must use TEXT_DOMAIN
	README_SECTIONS=('External Services' 'Third-Party Libraries' 'Source Code')
	BUILT_ELSEWHERE=()         # "dir|why": folders synced from another repo, never edited here
	PHPCS_I18N=()              # "domain|path path": text domain per path in the build (default: TEXT_DOMAIN for our PHP)
	IGNORE_RULES=()            # rule ids to skip, each with a reason in a comment
	FRONT_CONTENT=""           # block markup for the clean-install front-end page
	FRONT_SELECTOR=""          # element that must be on that page
	ADMIN_SCREENS=()           # extra wp-admin paths the clean install opens
	PREFIXES=()                # unique prefixes for global functions, classes, constants, hooks and options (PHPCS)
	LINT_CSS=false             # Stylelint on changed style files
	EXTRA_FILE=""
}

# load_config <conf> <repo-or-build-dir>
load_config() {
	config_defaults
	local conf="$1" dir="$2"
	if [ -n "$conf" ] && [ -f "$conf" ]; then
		# shellcheck source=/dev/null
		. "$conf"
	elif [ -n "$conf" ]; then
		echo "Config $conf not found" >&2
		exit 2
	fi
	if [ -z "$SLUG" ]; then
		echo "SLUG is not set (add .github/wporg-ci.conf, see templates/wporg-ci.conf)" >&2
		exit 2
	fi
	[ -n "$MAIN_FILE" ] || MAIN_FILE="$SLUG.php"
	[ -n "$TEXT_DOMAIN" ] || TEXT_DOMAIN="$SLUG"
	[ "${#OWN_PHP[@]}" -gt 0 ] || OWN_PHP=('*.php' ':!vendor/*' ':!freemius/*')
	[ "${#EMBED_SOURCE[@]}" -gt 0 ] || EMBED_SOURCE=("${OWN_PHP[@]}" "${JS_SRC[@]}")
	if [ -z "$EXTRA_FILE" ] && [ -n "$conf" ]; then
		EXTRA_FILE="$(dirname "$conf")/wporg-extra.sh"
	fi
	[ -f "$MAIN_FILE" ] || [ -f "$dir/$MAIN_FILE" ] || { echo "Main file $MAIN_FILE not found in $dir" >&2; exit 2; }
}

rule_off() { # id
	local r
	for r in ${IGNORE_RULES[@]+"${IGNORE_RULES[@]}"}; do [ "$r" = "$1" ] && return 0; done
	return 1
}

# Changed-code mode (pushes): only findings on lines added or edited since <base> count. A new file counts
# in full. changed_init <base> writes the map "file:line" / "file:*" that annotate() checks.
CHANGED_MAP=""
changed_init() {
	local base="$1" mb
	mb=$(git merge-base "$base" HEAD 2>/dev/null) || mb="$base"
	CHANGED_MAP="$(mktemp -d "${TMPDIR:-/tmp}/wporg-changed.XXXXXX")/map"
	{
		git diff -U0 "$mb" -- . 2>/dev/null | perl -ne '
			if (m{^\+\+\+ b/(.*)$}) { $f = $1; next }
			if (/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/ && defined $f) { my ($s, $c) = ($1, defined $2 ? $2 : 1); print "$f:$_\n" for $s .. $s + $c - 1 }'
		git diff --name-only --diff-filter=A "$mb" -- . 2>/dev/null | sed 's/$/:*/'
		git ls-files --others --exclude-standard 2>/dev/null | sed 's/$/:*/'
	} > "$CHANGED_MAP"
	echo "   changed code only: $(grep -c . "$CHANGED_MAP" | tr -d ' ') changed line(s) since ${base:0:12}"
}

annotate() { # level file line message
	local level="$1" file="$2" line="$3" msg="$4"
	[ -n "${STRIP_PREFIX:-}" ] && file="${file#"$STRIP_PREFIX"/}"
	if [ -n "$CHANGED_MAP" ] && ! grep -qxF -e "$file:$line" -e "$file:*" "$CHANGED_MAP"; then
		return 0
	fi
	if [ -n "${GITHUB_ACTIONS:-}" ]; then
		# The file path is relative to the plugin; the workflow checks it out under a folder.
		echo "::$level file=${ANNOTATE_PREFIX:-}$file,line=$line::$msg"
	else
		echo "[$level] $file:$line $msg"
	fi
	if [ "$level" = error ]; then ERRORS=$((ERRORS + 1)); else WARNINGS=$((WARNINGS + 1)); fi
}

section() { echo "== $*"; }

finish() { # script-name
	echo
	echo "$1: $ERRORS error(s), $WARNINGS warning(s)"
	[ "$ERRORS" -eq 0 ]
}

# Header or readme field: field <file> <name>
field() { grep -m1 -iE "^[[:space:]*#@]*$2:" "$1" 2>/dev/null | sed -E "s/^[[:space:]*#@]*$2:[[:space:]]*//I" | tr -d '\r' | sed -E 's/[[:space:]]+$//'; }

load_extra() {
	if [ -n "$EXTRA_FILE" ] && [ -f "$EXTRA_FILE" ]; then
		# shellcheck source=/dev/null
		. "$EXTRA_FILE"
	fi
}
