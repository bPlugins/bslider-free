#!/usr/bin/env bash
# wp.org rules checked on the built plugin (the unzipped release, not the repo).
# Covers what wp.org reviewers flagged on bPlugins plugins (Dec 2026) and Plugin Check does not.
#
#   wporg-check.sh --config <plugin-repo>/.github/wporg-ci.conf <built-dir> [--links]
#
# Plugin rules: extra_build() in .github/wporg-extra.sh, next to the config.
# Exit 1 on any error. Prints GitHub annotations when GITHUB_ACTIONS is set.

set -u
. "$(dirname "$0")/lib.sh"

CONF=""
DIR=""
LINKS=""
while [ $# -gt 0 ]; do
	case "$1" in
		--config) CONF="$2"; shift 2 ;;
		--links) LINKS=1; shift ;;
		*) DIR="$1"; shift ;;
	esac
done
[ -n "$DIR" ] && [ -n "$CONF" ] || { echo "usage: wporg-check.sh --config <wporg-ci.conf> <built-dir> [--links]" >&2; exit 2; }
DIR="$(cd "$DIR" && pwd)" || exit 2
case "$CONF" in /*) ;; *) CONF="$PWD/$CONF" ;; esac
load_config "$CONF" "$DIR"
STRIP_PREFIX="$DIR"
MAIN="$DIR/$MAIN_FILE"
README="$DIR/readme.txt"
[ -f "$MAIN" ] || { echo "Not a $SLUG build: $MAIN missing" >&2; exit 2; }

# grep -rn over shipped text files; prints file:line:match. The Freemius SDK is accepted as it is.
scan() { # regex [include-globs...]
	local regex="$1"; shift
	local includes=() glob
	for glob in "$@"; do includes+=(--include="$glob"); done
	grep -rnIoE ${includes[@]+"${includes[@]}"} --exclude-dir=freemius --exclude-dir=node_modules "$regex" "$DIR" 2>/dev/null || true
}

report() { # level rule-id message regex [globs...]
	local level="$1" id="$2" msg="$3" regex="$4"; shift 4
	rule_off "$id" && return
	local hit file rest line match
	while IFS= read -r hit; do
		[ -z "$hit" ] && continue
		case "$hit" in
			'+more '*) rest="${hit#+more }"; echo "   ... ${rest%% *} more [$id] in ${rest#* }" | sed "s#$DIR/##"; continue ;;
		esac
		file="${hit%%:*}"; rest="${hit#*:}"
		line="${rest%%:*}"; match="${rest#*:}"
		# A Google Fonts link built from a setting is allowed only off by default, behind an opt-in.
		if [ "$id" = cdn ] && [[ "$match" == *fonts.googleapis.com/css* ]] && [[ "$match" == *'${'* ]]; then
			annotate warning "$file" "$line" "Google Fonts link builder: it must be off by default, turned on by the site owner, and listed under External Services [google-fonts]: ${match:0:120}"
			continue
		fi
		annotate "$level" "$file" "$line" "$msg [$id]: ${match:0:160}"
	done < <(scan "$regex" "$@" | dedupe)
}

# Minified files repeat a hit many times: keep each match once per file, and at most 5 per file.
dedupe() {
	awk '{
		f = $0; sub(/:.*/, "", f)
		m = $0; sub(/^[^:]*:[0-9]+:/, "", m)
		if (seen[f SUBSEP m]++) next
		if (++n[f] <= 5) print; else more[f]++
	} END { for (f in more) print "+more " more[f] " " f }'
}

section "Remote files (Guideline 8: no CDN-hosted JS, CSS, fonts or libraries)"
report error cdn "Remote asset host" \
	'(https?:)?//(cdn\.jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com|www\.gstatic\.com|fonts\.gstatic\.com|fonts\.googleapis\.com|ajax\.googleapis\.com|code\.jquery\.com|maxcdn\.bootstrapcdn\.com|stackpath\.bootstrapcdn\.com|use\.fontawesome\.com|kit\.fontawesome\.com|cdn\.tailwindcss\.com|rawgit\.com|cdn\.rawgit\.com|checkout\.freemius\.com/checkout\.min\.js)[^"'"'"' )]*' \
	'*.php' '*.js' '*.mjs' '*.css' '*.html' '*.json'
report error remote-media "Remote media host" \
	'https?://([a-z0-9-]+\.)*(unsplash\.com|picsum\.photos|ibb\.co|imgur\.com|pexels\.com|placehold\.co|placeholder\.com|ps\.w\.org|cdn\.plyr\.io|interactive-examples\.mdn\.mozilla\.net|files\.vidstack\.io|storage\.googleapis\.com|[a-z0-9-]+\.googleusercontent\.com|i\.ytimg\.com|img\.youtube\.com|images\.pexels\.com|cdn\.pixabay\.com)[^"'"'"' )]*' \
	'*.php' '*.js' '*.css' '*.json'

section "Locked features (Guideline 5: no licence or plan checks, no Pro-lock leftovers)"
report error licence-check "Licence or plan check" \
	'(can_use_premium_code|is_paying(_or_trial)?|is__premium_only|is_plan(_or_trial)?__premium_only|->is_plan\(|is_premium\(\)|premium_only\()' '*.php' '*.js'
report error plan-flag "Plan flag in shipped code" '\b(isPremium|isPro)\b' '*.php' '*.js'
report error pro-lock "Plan tier value" "'tier'[[:space:]]*=>" '*.php'
report error pro-lock "Locked Pro row or badge" \
	"bfields-row--locked|bfields-badge--pro|bfields-repeater--locked|'pro'[[:space:]]*=>[[:space:]]*(true|!empty)" '*.php' '*.js' '*.css'
report error pro-controls-index "Pro-lock CSS (import bpl-tools ProControls per component, not the index)" \
	'\.(bplProIdentifier|labelPro|bplProGroupBtn|bplProModal|bPlProAds|bPlAdvertiseCard|radioControlRadioControlPro)\b' '*.css'

section "Activation must not change other plugins"
report error deactivate "deactivate_plugins() call" 'deactivate_plugins[[:space:]]*\(' '*.php'

section "File locations (use plugin_dir_url/plugins_url/plugin_dir_path)"
report error hardcoded-dir "Hardcoded directory constant" '\b(WP_CONTENT_DIR|WP_CONTENT_URL|WP_PLUGIN_DIR|WP_PLUGIN_URL|WPMU_PLUGIN_DIR)\b' '*.php'
report warning hardcoded-dir "content_url() builds plugin URLs from wp-content" 'content_url[[:space:]]*\(' '*.php'

section "Review links must not be filtered to 5 stars"
report error review-filter "Filtered review link" 'reviews/\?filter=[0-9]' '*.php' '*.js' '*.txt'

if ! rule_off text-domain; then
	section "Text domains in shipped JS (bundles use '$TEXT_DOMAIN')"
	for b in ${BUNDLE_DIRS[@]+"${BUNDLE_DIRS[@]}"}; do
		bundle="$DIR/$b"
		[ -d "$bundle" ] || continue
		while IFS= read -r hit; do
			[ -z "$hit" ] && continue
			case "$hit" in '+more '*) rest="${hit#+more }"; echo "   ... ${rest%% *} more [text-domain] in ${rest#* }" | sed "s#$DIR/##"; continue ;; esac
			rest="${hit#*:}"
			annotate error "${hit%%:*}" "${rest%%:*}" "Translation call without a text domain (often from a bpl-tools component) [text-domain]: ${rest#*:}"
		done < <(grep -rnoE --include='*.js' '\.(__|_x)\)\("([^"\\]|\\.){1,60}"\)' "$bundle" | dedupe)
		while IFS= read -r hit; do
			[ -z "$hit" ] && continue
			annotate error "${hit%%:*}" 1 "Foreign text domain in block.json [text-domain]: ${hit#*:}"
		done < <(grep -rnoE --include='block.json' '"textdomain": ?"[a-z0-9-]+"' "$bundle" | grep -v "\"$TEXT_DOMAIN\"" | sed 's/:1:/:/' | sort -u | head -20)
	done
fi

section "Public AJAX handlers (review each: no option/transient names or TTLs from the request)"
report warning nopriv "wp_ajax_nopriv handler" "wp_ajax_nopriv_[A-Za-z0-9_]+" '*.php'

if ! rule_off strings; then
	section "Upsell text and translations (Guideline 5: no stale strings, no free feature called Pro)"
	while IFS='|' read -r level file msg; do
		[ -n "$level" ] && annotate "$level" "$file" 1 "$msg [strings]"
	done < <(python3 -I "$CI_ROOT/bin/wporg-strings.py" "$DIR" "$TEXT_DOMAIN")
fi

section "Embeds (Guideline 7: no iframes or video embeds in plugin UI)"
if ! rule_off iframe || ! rule_off video-embed; then
	embed_files() {
		if [ "${#EMBED_BUILD[@]}" -eq 0 ]; then
			find "$DIR" -type f \( -name '*.php' -o -name '*.js' -o -name '*.html' -o -name '*.json' \) -not -path '*/freemius/*' -not -path '*/node_modules/*' -print0
		else
			local g
			for g in "${EMBED_BUILD[@]}"; do find "$DIR" -type f -path "$DIR/$g" -print0; done
		fi
	}
	while IFS= read -r hit; do
		[ -z "$hit" ] && continue
		file="${hit%%:*}"; rest="${hit#*:}"
		case "$rest" in
			*iframe*) id=iframe; msg="Iframe in plugin UI" ;;
			*) id=video-embed; msg="Video embed host" ;;
		esac
		rule_off "$id" || annotate error "$file" "${rest%%:*}" "$msg [$id]: ${rest#*:}"
	done < <(embed_files | xargs -0 grep -nIoE '<iframe[[:space:]>]|(createElement|jsxs?)\)?\([[:space:]]*["'"'"']iframe["'"'"']|(youtube(-nocookie)?\.com/embed|player\.vimeo\.com|fast\.wistia\.(net|com)|loom\.com/embed|dailymotion\.com/embed)' 2>/dev/null | cut -c1-400)
fi

section "Freemius checkout opens in a new tab (its page loads Google Analytics)"
report error freemius-checkout "Bundled Freemius Checkout JS (link to checkout.freemius.com in a new tab instead)" \
	'FS\.Checkout|freemius-checkout-js|matchesPluginID|fs-checkout-iframe' '*.js'

section "Admin and post type (menu below Settings, no single-block lock, no core includes)"
if ! rule_off menu-position; then
	while IFS= read -r hit; do
		[ -z "$hit" ] && continue
		pos="${hit##*=>}"; pos="${pos//[^0-9]/}"
		[ -n "$pos" ] && [ "$pos" -lt 81 ] && annotate error "${hit%%:*}" "$(echo "$hit" | cut -d: -f2)" "menu_position $pos sits among the core menus; use 81 or more [menu-position]"
	done < <(grep -rnoE --include='*.php' --exclude-dir=freemius --exclude-dir=vendor "'menu_position'[[:space:]]*=>[[:space:]]*[0-9]+" "$DIR" 2>/dev/null)
fi
report error template-lock "Post type locked to one block (template_lock)" "'template_lock'[[:space:]]*=>|->template_lock[[:space:]]*=[^=]" '*.php'
report error allowed-blocks "Block types restricted (allowed_block_types)" "allowed_block_types(_all)?['\"]" '*.php'
report error core-include "Direct include of a WordPress core file" 'require(_once)?[[:space:](]*ABSPATH[[:space:]]*\.[[:space:]]*WPINC' '*.php'
report error core-include "Core file include wp.org flags (use the core API that loads it)" '(require|include)(_once)?[^;]*(wp-admin/includes/(update|image|media)\.php|class-simplepie\.php|class-wp-editor\.php)' '*.php'

if [ "$FREEMIUS" = sdk ] && ! rule_off freemius; then
	section "Freemius SDK (no pricing page, no remote checkout, uninstall through Freemius)"
	grep -qE "'pricing'[[:space:]]*=>[[:space:]]*false" "$MAIN" || annotate error "$MAIN" 1 "Freemius menu needs 'pricing' => false (its pricing page loads Google Analytics and remote checkout) [freemius]"
	grep -qE "add_filter\([[:space:]]*'pricing_url'" "$MAIN" || annotate error "$MAIN" 1 "Freemius needs a 'pricing_url' filter, or it still registers its own pricing page (reachable by URL) [freemius]"
	[ -f "$DIR/uninstall.php" ] && annotate error "$DIR/uninstall.php" 1 "Freemius forbids a root uninstall.php (WordPress skips its uninstall hook); clean up from its 'after_uninstall' action [freemius]"
fi

if ! rule_off guard; then
	section "Direct access guard in every shipped PHP file (build/render.php and libraries included)"
	if command -v php >/dev/null; then
		guard_files=()
		while IFS= read -r -d '' f; do
			case "$f" in *.asset.php|*/freemius/*|*/vendor/composer/*|*/vendor/autoload.php) continue ;; esac
			guard_files+=("$f")
		done < <(find "$DIR" -name '*.php' -not -path '*/node_modules/*' -print0)
		if [ "${#guard_files[@]}" -gt 0 ]; then
			while IFS=$'\t' read -r level file line msg; do
				[ -n "$level" ] && annotate "$level" "$file" "$line" "$msg [guard]"
			done < <(php "$CI_ROOT/bin/source-check.php" guard "${guard_files[@]}")
		fi
	else
		echo "   skipped: no php binary"
	fi
fi

section "Excluded library parts (Codestar fields and classes that load remote files or core includes)"
while IFS= read -r csf; do
	for f in map typography code_editor icon link; do
		[ -d "$csf/fields/$f" ] && annotate error "$csf/fields/$f" 1 "Unused Codestar $f field ships (CDN or core-file include); exclude it, see bpl-codestar [codestar]"
	done
	for c in comment customize nav-menu profile shortcode taxonomy widget; do
		[ -f "$csf/classes/$c-options.class.php" ] && annotate warning "$csf/classes/$c-options.class.php" 1 "Codestar $c options class ships; exclude it unless the plugin uses it [codestar]"
	done
	v=$(field "$csf/codestar-framework.php" 'Version')
	[ -z "$v" ] || grep -qE "Codestar Framework" "$README" || annotate error "$README" 1 "Third-Party Libraries must list the bundled Codestar Framework $v [codestar]"
done < <(find "$DIR" -type f -name codestar-framework.php -not -path '*/node_modules/*' -exec dirname {} \; 2>/dev/null)

section "Readme and headers"
stable=$(field "$README" 'Stable tag')
version=$(field "$MAIN" 'Version')
[ -n "$version" ] || annotate error "$MAIN" 1 "Plugin header has no Version [versions]"
[ "$stable" = "$version" ] || annotate error "$README" 1 "Stable tag ($stable) differs from the plugin Version ($version) [versions]"
if [ -n "$VERSION_CONSTANT" ]; then
	# Every quoted version in the define, a WP_DEBUG ternary included.
	constants=$(grep -oE "define\([[:space:]]*['\"]$VERSION_CONSTANT['\"][^;]*" "$MAIN" | grep -oE "['\"][0-9]+(\.[0-9]+)+[^'\"]*['\"]" | tr -d "'\"" | sort -u)
	[ -n "$constants" ] || annotate error "$MAIN" 1 "$VERSION_CONSTANT is not defined as a literal version in $MAIN_FILE [versions]"
	for c in $constants; do
		[ "$c" = "$version" ] || annotate error "$MAIN" 1 "$VERSION_CONSTANT ($c) differs from Version ($version) [versions]"
	done
fi
if [ -f "$DIR/composer.json" ]; then
	composer_v=$(grep -m1 -oE '"version"[[:space:]]*:[[:space:]]*"[^"]+"' "$DIR/composer.json" | sed -E 's/.*"([^"]+)"$/\1/')
	[ -z "$composer_v" ] || [ "$composer_v" = "$version" ] || annotate error "$DIR/composer.json" 1 "composer.json version ($composer_v) differs from Version ($version) [versions]"
fi
for key in 'Requires at least' 'Requires PHP'; do
	r=$(field "$README" "$key"); h=$(field "$MAIN" "$key")
	[[ "$r" =~ ^[0-9]+\.[0-9]+(\.[0-9]+)?$ ]] || annotate error "$README" 1 "$key must be a plain version, found \"$r\" [headers]"
	if [ -z "$h" ]; then
		annotate error "$MAIN" 1 "Plugin header has no $key (readme says $r) [headers]"
	elif [ "$r" != "$h" ]; then
		annotate error "$MAIN" 1 "$key differs: readme $r, header $h [headers]"
	fi
done
for key in 'License' 'Text Domain'; do
	[ -n "$(field "$MAIN" "$key")" ] || annotate error "$MAIN" 1 "Plugin header has no $key [headers]"
done
td=$(field "$MAIN" 'Text Domain')
[ -z "$td" ] || [ "$td" = "$TEXT_DOMAIN" ] || annotate error "$MAIN" 1 "Text Domain header ($td) differs from the slug's text domain ($TEXT_DOMAIN) [headers]"
if ! rule_off source-tag; then
	grep -qF "v$version" "$README" || annotate error "$README" 1 "Readme must name this release's git tag v$version (the public source of the compiled files) [source-tag]"
fi
for s in ${README_SECTIONS[@]+"${README_SECTIONS[@]}"}; do
	grep -qiE "^== $s ==" "$README" || annotate error "$README" 1 "Readme section == $s == is missing [readme-sections]"
done
# wp.org appends unknown sections to the Description, then cuts the whole at 2,500 words from the end,
# where the External Services disclosures sit.
words=$(awk '
	/^== / { s = $0; sub(/^== */, "", s); sub(/ *==.*$/, "", s); next }
	s != "" && s !~ /^(Installation|Frequently Asked Questions|Screenshots|Changelog|Upgrade Notice)$/ { n += NF }
	END { print n + 0 }' "$README")
if [ "$words" -gt 2500 ]; then
	annotate error "$README" 1 "Description + custom sections are $words words; wp.org cuts everything past 2,500 (the disclosures at the end go first) [readme-words]"
elif [ "$words" -gt 2470 ]; then
	annotate warning "$README" 1 "Description + custom sections are $words of 2,500 words; trim before adding text [readme-words]"
fi
echo "   Description + custom sections: $words / 2500 words"

section "Blocks (apiVersion 3 is required from WordPress 7.0)"
while IFS= read -r json; do
	api=$(grep -oE '"apiVersion":[[:space:]]*[0-9]+' "$json" | grep -oE '[0-9]+$')
	[ "${api:-0}" -ge 3 ] || annotate error "$json" 1 "block.json apiVersion is ${api:-missing}, needs 3 [block-api]"
done < <(find "$DIR" -name block.json -not -path '*/node_modules/*')

section "Hidden and junk files (shipping src/ and build config is fine: it is the readable source)"
while IFS= read -r f; do
	annotate error "$f" 1 "Hidden, log or archive file in the release [dev-files]"
done < <(find "$DIR" \( -name '.*' -o -name 'node_modules' -o -name '*.log' -o -name '*.zip' -o -name '*.tar.gz' -o -name 'Thumbs.db' -o -name '*.bak' -o -name '*.sql' \) -not -path "$DIR" | head -20)

if [ -n "$LINKS" ] && ! rule_off readme-links; then
	section "Readme links (wp.org reports links that return 404)"
	while IFS= read -r url; do
		# "[" means the pattern cut a query such as request[author]=; "*" is a wildcard host. Neither is a link.
		[[ "$url" == *"["* || "$url" == *"*"* ]] && continue
		# Example addresses in docs and FAQs (https://example.com/file.pdf) aren't links.
		[[ "$url" =~ ^https?://([a-z0-9-]+\.)*example\.(com|org|net)(/|$) ]] && continue
		# Cloudflare sites answer 520 to a browser-like agent from curl but 200 to curl's own; others want an agent.
		code=$(curl -s -o /dev/null -w '%{http_code}' -L --max-time 20 "$url") || true
		case "$code" in 2??) ;; *) code=$(curl -s -o /dev/null -w '%{http_code}' -L --max-time 20 -A 'Mozilla/5.0 (compatible; wporg-check)' "$url") || true ;; esac
		[ -n "$code" ] || code=000
		case "$code" in
			2??) ;;
			404|410) annotate error "$README" 1 "Readme link returns $code [readme-links]: $url" ;;
			*) annotate warning "$README" 1 "Readme link returns $code (check by hand) [readme-links]: $url" ;;
		esac
	done < <({ grep -oE 'https?://[^] )>"`]+' "$README"; grep -m8 -iE '^[[:space:]*]*(Plugin URI|Author URI|License URI|Update URI):' "$MAIN" | grep -oE 'https?://[^ "]+'; } | sed -E 's/[.,;]+$//' | sort -u)
fi

if command -v python3 >/dev/null; then
	section "Outside hosts, bundled libraries, minified files, missing files, readme extras, CSS (guidelines.py)"
	skip=""
	for r in undocumented-host self-updater libraries library-licence library-version library-readme core-library minified missing-files readme-extra hide-notices cdn; do
		rule_off "$r" && skip="$skip,$r"
	done
	offline=""; [ -n "${WPORG_OFFLINE:-}" ] && offline=--offline
	while IFS='|' read -r level rule file line msg; do
		[ -n "$level" ] && annotate "$level" "$DIR/$file" "$line" "$msg [$rule]"
	done < <(python3 -I "$CI_ROOT/bin/guidelines.py" --build "$DIR" --repo "${REPO_DIR:-$(dirname "$CONF")/..}" --slug "$SLUG" --main "$MAIN_FILE" --hosts "$(dirname "$CONF")/wporg-hosts.txt" --skip "${skip#,}" $offline)
fi

load_extra
if declare -F extra_build >/dev/null; then
	section "Plugin rules (.github/wporg-extra.sh)"
	extra_build
fi

finish wporg-check
