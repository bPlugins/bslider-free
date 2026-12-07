#!/usr/bin/env bash
# wp.org and security rules checked on a plugin's git checkout (no build needed).
# Covers what Plugin Check cannot see, or sees only in minified bundles.
#
#   source-check.sh [--config <file>] [--diff-base <git-ref>] [--changed <git-ref>] [<plugin-repo>]
#
# --changed reports only findings on lines added or edited since <git-ref> (CI does this on pushes;
# pull requests check everything).
# Config: <plugin-repo>/.github/wporg-ci.conf. Plugin rules: .github/wporg-extra.sh (extra_source).
# Exit 1 on any error. Prints GitHub annotations when GITHUB_ACTIONS is set.

set -u
. "$(dirname "$0")/lib.sh"

CONF=""
DIFF_BASE=""
CHANGED_BASE=""
REPO="."
while [ $# -gt 0 ]; do
	case "$1" in
		--config) CONF="$2"; shift 2 ;;
		--diff-base) DIFF_BASE="$2"; shift 2 ;;
		--changed) CHANGED_BASE="$2"; shift 2 ;;
		*) REPO="$1"; shift ;;
	esac
done
cd "$REPO" || exit 2
git rev-parse --git-dir >/dev/null 2>&1 || { echo "$REPO is not a git checkout" >&2; exit 2; }
[ -n "$CONF" ] || CONF=".github/wporg-ci.conf"
case "$CONF" in /*) ;; *) CONF="$PWD/$CONF" ;; esac
load_config "$CONF" .
[ -n "$CHANGED_BASE" ] && changed_init "$CHANGED_BASE"

# Tracked files by glob, NUL-separated, minus tooling, tests and EXCLUDE_PATHS. A glob starting with
# ":!" excludes. Excludes are applied here, not as git pathspecs: git 2.54 drops every match of
# 'src/*.js' when ':!foo/*' is given too.
files() {
	local inc=() ex=('tests/*' 'tools/*' 'bin/*' 'node_modules/*' '*/node_modules/*' '.github/*') p
	for p in "$@"; do
		case "$p" in ':!'*) ex+=("${p#:!}") ;; *) inc+=("$p") ;; esac
	done
	for p in ${EXCLUDE_PATHS[@]+"${EXCLUDE_PATHS[@]}"}; do ex+=("${p%/}" "${p%/}/*"); done
	# Tracked files plus new ones not yet committed (a push is checked before it is made, locally).
	git ls-files -z -co --exclude-standard -- "${inc[@]}" | perl -0 -ne '
		BEGIN { @re = map { my $g = quotemeta($_); $g =~ s/\\\*/.*/g; qr/^$g$/ } split /\n/, shift }
		chomp(my $f = $_); print "$f\0" unless grep { $f =~ $_ } @re' "$(printf '%s\n' "${ex[@]}")"
}

# report level rule-id message perl-regex pathspecs...   (the regex runs per line)
report() {
	local level="$1" id="$2" msg="$3" regex="$4"; shift 4
	rule_off "$id" && return
	local file line match
	while IFS=$'\t' read -r file line match; do
		[ -z "$file" ] && continue
		annotate "$level" "$file" "$line" "$msg [$id]: ${match:0:160}"
	# Whole-line comments (//, #, * and /* lines) are not code. A hit is skipped when its line or the line
	# above says "wporg-ci-ignore <rule-id>: <reason>" (the reason is required).
	done < <(files "$@" | xargs -0 perl -ne 'BEGIN { ($re, $id) = (shift, shift) }
		my $ign = qr/wporg-ci-ignore\s+[\w,\s-]*\b\Q$id\E\b[\w,\s-]*:\s*\S/;
		if (!m{^\s*(//|#(?!\[)|\*|/\*)} && /$re/ && !/$ign/ && $prev !~ $ign) { (my $m = $&) =~ s/\s+/ /g; print "$ARGV\t$.\t$m\n" }
		} continue { $prev = $_; if (eof) { close ARGV; $prev = "" }' "$regex" "$id" 2>/dev/null)
}

php_check() { # rule-id mode pathspecs...
	local id="$1" mode="$2"; shift 2
	rule_off "$id" && return
	local list=() f level file line msg
	while IFS= read -r -d '' f; do
		case "$f" in *.asset.php) continue ;; esac
		list+=("$f")
	done < <(files "$@")
	[ "${#list[@]}" -eq 0 ] && return
	while IFS=$'\t' read -r level file line msg; do
		[ -z "$level" ] && continue
		# "wporg-ci-ignore <rule-id>: <reason>" on the line or the line above accepts it.
		if sed -n "$(( line > 1 ? line - 1 : 1 )),${line}p" "$file" 2>/dev/null | grep -qE "wporg-ci-ignore[[:space:]]+[[:alnum:], _-]*\b$id\b[[:alnum:], _-]*:[[:space:]]*[^[:space:]]"; then
			continue
		fi
		annotate "$level" "$file" "$line" "$msg [$id]"
	done < <(php "$CI_ROOT/bin/source-check.php" "$mode" "${list[@]}")
}

# guard file perl-regex message: an error when a fix's code is gone from the file (use in extra_source)
guard() { [ -f "$1" ] && perl -0777 -ne 'BEGIN { $re = shift } exit(/$re/ ? 0 : 1)' "$2" "$1" || annotate error "$1" 1 "regression: $3"; }

SHIPPED_PHP=('*.php')
JS=("${JS_SRC[@]}")

section "Direct access guard (first statement, exit or die, nothing combined with it)"
php_check guard guard "${SHIPPED_PHP[@]}"

section "AJAX and admin-post handlers (nonce + capability, vendored libraries included)"
php_check handlers handlers "${SHIPPED_PHP[@]}"

section "REST routes (a real permission_callback, never __return_true)"
php_check rest rest "${SHIPPED_PHP[@]}"

section "Saves need a capability as well as a nonce; settings need a sanitize callback"
php_check nonce-cap noncecap "${SHIPPED_PHP[@]}"
php_check settings-sanitize settings "${OWN_PHP[@]}"

section "Shortcodes show only posts the visitor may read; output buffers are closed"
php_check shortcode-visibility shortcodes "${OWN_PHP[@]}"
php_check ob-start obstart "${OWN_PHP[@]}"

section "Bundled PHP libraries are guarded against another plugin's copy"
php_check library-conflict classguard 'vendor/*.php' 'lib/*.php' 'libs/*.php' 'includes/vendor/*.php' ':!vendor/freemius/*' ':!freemius/*' ':!vendor/composer/*' ':!vendor/autoload.php'

section "Request-chosen keys and methods"
report error request-key "Option or transient key taken from the request" \
	'\b(get|update|delete|add)_(site_)?(option|transient)\s*\([^,;]*\$_(GET|POST|REQUEST|COOKIE)' "${OWN_PHP[@]}"
php_check request-key optionkeys "${SHIPPED_PHP[@]}"
php_check ssrf ssrf "${OWN_PHP[@]}"
report error request-method "Method or function name taken from the request" \
	'(call_user_func(_array)?\s*\([^;]*\$_(GET|POST|REQUEST)|->\{?\s*\$_(GET|POST|REQUEST))' "${OWN_PHP[@]}"

section "Unsafe PHP"
report error unserialize "unserialize() (use JSON)" '(?<![\w>:])unserialize\s*\(' "${OWN_PHP[@]}"
report warning remote-get "wp_remote_* fetch (use wp_safe_remote_* and a host allowlist)" '\bwp_remote_(get|post|head|request)\s*\(' "${OWN_PHP[@]}"
report warning first-block "First parsed block used unchecked (find the plugin's own block by name)" 'parse_blocks\s*\([^;]*\)\s*\[0\]|\$blocks\s*\[\s*0\s*\]' "${OWN_PHP[@]}"
report error core-include "Direct include of a WordPress core file" 'require(_once)?[\s(]*ABSPATH\s*\.\s*WPINC' "${OWN_PHP[@]}"
report error core-include "Core file include wp.org flags (use the core API that loads it)" '(require|include)(_once)?\b[^;]*(wp-admin/includes/update\.php|class-simplepie\.php|class-wp-editor\.php)' "${OWN_PHP[@]}"
report warning core-include "wp-admin/includes file loaded: only right before the function that needs it, never on every request" '(require|include)(_once)?\b[^;]*wp-admin/includes/(image|media|file)\.php' "${OWN_PHP[@]}"
report error extract "extract() on data (assign the keys you need)" '(?<![\w>:])extract\s*\(\s*\$' "${OWN_PHP[@]}"
report error eval "eval() or create_function()" '(?<![\w>:$])(eval|create_function)\s*\(' "${OWN_PHP[@]}"

report error obfuscation "Obfuscated code (Guideline 4: code must be human-readable)" '(eval\s*\(\s*(base64_decode|gzinflate|gzuncompress|str_rot13|gzdecode)|(?<![\w>:])(gzinflate|str_rot13|gzuncompress)\s*\(|eval\(function\(p,a,c,k,e,[rd]\))' "${OWN_PHP[@]}" "${JS[@]}"
report warning obfuscation "Long base64 string in code (ship readable code or a real asset file)" '["\x27][A-Za-z0-9+/]{400,}={0,2}["\x27]' "${OWN_PHP[@]}"
report error http-api "curl or file_get_contents() on a URL (use the WordPress HTTP API)" '(?<![\w>:])curl_(init|exec|setopt)\s*\(|(?<![\w>:])file_get_contents\s*\(\s*["\x27]https?:' "${OWN_PHP[@]}"
report warning superglobal-whole "Whole superglobal processed at once (sanitize each key you use)" '(foreach\s*\(\s*\$_(POST|GET|REQUEST)\b|array_map\s*\([^;]*,\s*(wp_unslash\s*\(\s*)?\$_(POST|GET|REQUEST)\s*\)|filter_input\s*\([^;]*(FILTER_DEFAULT|FILTER_UNSAFE_RAW))' "${OWN_PHP[@]}"
report error escape-url "esc_url_raw() is for saving, not output (use esc_url())" '(echo|print)\s+esc_url_raw\s*\(' "${OWN_PHP[@]}"
report error heredoc "HEREDOC/NOWDOC (wp.org can't review its escaping; build the string and escape it)" '<<<\s*["\x27]?[A-Za-z_]' "${OWN_PHP[@]}"
report error sslverify "TLS verification turned off" "['\"]sslverify['\"]\s*=>\s*(false|0)|CURLOPT_SSL_VERIFY(PEER|HOST)\s*,\s*(false|0)" "${OWN_PHP[@]}"
report error session "PHP sessions (break page caching; use user meta, transients or cookies)" '(?<![\w>:])session_start\s*\(' "${OWN_PHP[@]}"
report error self-updater "Updates or update checks from another server (Guideline 8; wp.org serves updates)" \
	"(pre_set_site_transient_update_plugins|site_transient_update_plugins|['\"]plugins_api['\"]|upgrader_pre_download|Puc_v\d|PucFactory|YahnisElsts|['\"]auto_update_plugin['\"])" "${OWN_PHP[@]}" 'vendor/*.php' ':!vendor/freemius/*'
report error upload "Uploads must go through wp_handle_upload() with a type check" '(?<![\w>:])move_uploaded_file\s*\(|ALLOW_UNFILTERED_UPLOADS' "${OWN_PHP[@]}"
report warning upload "upload_mimes filter: SVG and other added types must be sanitised (SVG can carry script)" "add_filter\s*\(\s*['\"]upload_mimes['\"]" "${OWN_PHP[@]}"
report error role-from-request "User role taken from the request (privilege escalation)" '[\x27"]role[\x27"]\s*=>\s*[^,;]*\$_(POST|GET|REQUEST)|(set|add)_role\s*\([^;]*\$_(POST|GET|REQUEST)' "${OWN_PHP[@]}"
report warning safe-redirect "wp_redirect() (use wp_safe_redirect() unless the target is checked)" '(?<![\w>:])wp_redirect\s*\(' "${OWN_PHP[@]}"
report error debug-settings "Changes PHP settings for the whole site (ini_set, error_reporting, set_time_limit, timezone)" "(?<![\w>:])(error_reporting|set_time_limit|date_default_timezone_set)\s*\(|ini_set\s*\(" "${OWN_PHP[@]}"
report warning debug-code "Debug output left in shipped code" '(?<![\w>:])(var_dump|var_export|print_r|debug_print_backtrace)\s*\((?![^;]*,\s*true\s*\))|(?<![\w>:])error_log\s*\(' "${OWN_PHP[@]}"
report error short-open-tag "Short open tag <? (use <?php)" '<\?(?!php|=|xml)\s' "${OWN_PHP[@]}"
if ! rule_off unprepared-sql; then
	# Table names can't be placeholders: {$table}, $wpdb->prefix and esc_sql() identifiers are fine.
	while IFS=$'\t' read -r file line match; do
		[ -n "$file" ] && annotate error "$file" "$line" "SQL built with variables but not through \$wpdb->prepare() [unprepared-sql]: ${match:0:160}"
	done < <(files "${OWN_PHP[@]}" | xargs -0 perl -ne '
		next if m{^\s*(//|#|\*|/\*)} || /wporg-ci-ignore\s+[\w,\s-]*unprepared-sql[\w,\s-]*:\s*\S/;
		# Schema statements (CREATE/ALTER/DROP TABLE) take identifiers and column lists, never placeholders.
		if (/\$wpdb->(query|get_results|get_var|get_row|get_col)\s*\((.*)$/ && $2 !~ /prepare\s*\(/ && $2 !~ /^\s*["\x27]\s*(CREATE|ALTER|DROP)\s+TABLE/i) {
			(my $q = $2) =~ s/esc_sql\s*\([^)]*\)//g;
			$q =~ s/\{?\$wpdb->\w+\}?//g;
			$q =~ s/\{?\$(this->)?\w*(table|tbl)\w*\}?//gi;
			if ($q =~ /\$\w/) { (my $m = $&) =~ s/\s+/ /g; print "$ARGV\t$.\t$_" }
		}
	} continue { close ARGV if eof' 2>/dev/null)
fi
report error unquoted-attribute "Unquoted HTML attribute value (esc_attr() can't stop attribute injection without quotes)" '\b[a-zA-Z-]+=<\?php\s' "${OWN_PHP[@]}"
report warning powered-by "Front-end credit link (Guideline 10: off by default, opt-in only)" '(?i)powered\s+by\s*(<a|<\?php|["\x27]\s*\.|\{)' "${OWN_PHP[@]}" "${JS[@]}"
report warning hardcoded-dir "Hardcoded wp-content path (use plugins_url(), content_url() or wp_upload_dir())" "['\"]/?wp-content/(plugins|uploads)/" "${OWN_PHP[@]}" "${JS[@]}"

section "Trialware (Guideline 5: no locks, plan flags or Pro-lock CSS in free)"
report error plan-flag "Plan flag" '\b(isPremium|isPro)\b' "${JS[@]}" "${OWN_PHP[@]}"
report error plan-flag "Plan check call" '(?<![\w$])(is_?[Pp]ro|is_?[Pp]remium|is_trial|isTrial)\s*\(' "${JS[@]}" "${OWN_PHP[@]}"
report warning plan-flag "Pro-installed check (only an upsell may depend on it; never a free feature)" '\b(hasPro|has_pro|isProActive|is_pro_active|pro_is_active)\b' "${JS[@]}" "${OWN_PHP[@]}"
report error licence-check "A filter that could unlock a feature, or licence-key handling" \
	"apply_filters\\s*\\(\\s*['\"][^'\"]*(premium|licen[cs]e|is_pro|_pro_|unlock)[^'\"]*['\"]|\\b(license_key|licenseKey|activate_license|check_license|licence_key)\\b" "${OWN_PHP[@]}" "${JS[@]}"
report error pro-lock "Read-only or disabled control tied to a plan" '(readOnly|readonly|disabled)\s*[=:]\s*\{?\s*!?\s*(isPremium|isPro|is_pro|hasPro|premium|pro)\b' "${JS[@]}" "${OWN_PHP[@]}"
report error licence-check "Licence or plan check" \
	'(can_use_premium_code|is_paying(_or_trial)?|is__premium_only|is_plan(_or_trial)?__premium_only|->is_plan\(|is_premium\(\)|premium_only\()' "${OWN_PHP[@]}" "${JS[@]}"
report warning pro-lock "Pro marker: fine on an upsell or FAQ entry, never on a control whose code ships in free" "'pro'\\s*=>\\s*true|'tier'\\s*=>" "${OWN_PHP[@]}" "${JS[@]}" "${STYLE_SRC[@]}"
report error pro-controls-index "bpl-tools ProControls index import pulls the Pro-lock CSS (import one component, e.g. ProControls/PremiumPanel)" \
	'bpl-tools/ProControls(/index(\.[jt]sx?)?)?["\x27]' "${JS[@]}"
report error template-lock "Post type locked to one block" "'template_lock'\\s*=>|->template_lock\\s*=[^=]" "${OWN_PHP[@]}"
report error allowed-blocks "Block types restricted (core blocks must stay available)" '\ballowed_block_types(_all)?\b' "${OWN_PHP[@]}"
report error template-lock "Editor template or block list locked in JS (core blocks must stay available)" \
	'\btemplateLock\s*[:=]\s*["\x27](all|insert|contentOnly)["\x27]|\ballowedBlockTypes\s*:' "${JS[@]}"
report warning locked-text "\"locked\" or \"unlock\" in user-facing text (upsells name Pro-only features, never lock free ones)" \
	'\b(__|_x|esc_html__|esc_attr__|esc_html_e|esc_attr_e|_e)\s*\(\s*(["\x27])[^"\x27]*\b([Ll]ocked|[Uu]nlock)' "${JS[@]}" "${OWN_PHP[@]}"

section "Asset versions (stable between requests; a file's mtime or build hash busts the cache)"
report error asset-version "Asset version changes on every request" \
	"(define\\(\\s*['\"][A-Z0-9_]*VERSION['\"]\\s*,[^;]*\\b(time|microtime|rand|mt_rand|uniqid)\\s*\\(|wp_(enqueue|register)_(script|style)(_module)?\\([^;]*\\b(time|microtime|rand|mt_rand|uniqid)\\(\\))" "${OWN_PHP[@]}"

section "Activation and admin"
report error deactivate "Activates or deactivates another plugin (use the Requires Plugins header for dependencies)" '(?<![\w>:])(de)?activate_plugins?\s*\(' "${OWN_PHP[@]}"
report error menu-position "Admin menu among the core menus (menu_position below 81)" "['\"]menu_position['\"]\s*=>\s*(?:[0-7]?\d|80)\b" "${OWN_PHP[@]}"
report error menu-position "add_menu_page() position below 81" 'add_menu_page\s*\((?:[^,;]*,){5}\s*(?:[0-7]?\d|80)(?:\.\d+)?\s*\)' "${OWN_PHP[@]}"
report error review-filter "Filtered review link" 'reviews/\?filter=[0-9]' "${OWN_PHP[@]}" "${JS[@]}" 'readme.txt'
report error hide-notices "Hides other plugins' admin notices" "remove_all_actions\\s*\\(\\s*['\"](admin_notices|all_admin_notices|network_admin_notices)" "${OWN_PHP[@]}"

section "Embeds (Guideline 7: no iframes or video embeds in plugin UI; link out in a new tab)"
report error iframe "Iframe in plugin UI" '<iframe\b|createElement\(\s*["\x27]iframe["\x27]' "${EMBED_SOURCE[@]}"
report error video-embed "Video embed host" '(youtube(-nocookie)?\.com/embed|player\.vimeo\.com|fast\.wistia\.(net|com)|loom\.com/embed|dailymotion\.com/embed)' "${EMBED_SOURCE[@]}"

section "Remote files (Guideline 8: nothing from a CDN)"
report error cdn "Remote asset host" \
	'(https?:)?//(cdn\.jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com|fonts\.gstatic\.com|fonts\.googleapis\.com|ajax\.googleapis\.com|code\.jquery\.com|maxcdn\.bootstrapcdn\.com|stackpath\.bootstrapcdn\.com|use\.fontawesome\.com|kit\.fontawesome\.com|cdn\.tailwindcss\.com|cdn\.rawgit\.com|cdn\.plyr\.io)' \
	"${OWN_PHP[@]}" "${JS[@]}" "${STYLE_SRC[@]}"

section "Scripts and styles load through the enqueue API, from the plugin"
report error remote-enqueue "Script or style enqueued from another host (Guideline 8)" \
	"wp_(enqueue|register)_(script|style)(_module)?\\s*\\([^;]*['\"](https?:)?//" "${OWN_PHP[@]}"
report error script-tag "<script src> or <link rel=stylesheet> printed by hand (enqueue it)" \
	'<script[^>]+src\s*=|<link[^>]+rel\s*=\s*["\x27]?stylesheet' "${OWN_PHP[@]}"
report warning inline-script "Inline <script> or <style> printed by hand (use wp_add_inline_script() / wp_add_inline_style())" \
	"(echo|print|printf|\\?>)\\s*['\"]?\\s*<(script|style)\\b(?![^>]*type=[\"']application/(ld\\+)?json)" "${OWN_PHP[@]}"
report warning dangerous-html "HTML set from a variable (sanitize it first, e.g. DOMPurify or wp.escapeHtml)" \
	'dangerouslySetInnerHTML\s*=\s*\{\s*\{\s*__html\s*:\s*(?![^}]*(sanitize|DOMPurify|purify|escape|__\(|_x\())|\.innerHTML\s*=\s*(?![\x27"`]\s*[\x27"`])' "${JS[@]}"
report error js-eval "eval() or new Function() in JS" '(?<![\w.$])(eval\s*\(|new\s+Function\s*\()' "${JS[@]}"
report warning debug-code "console.log left in shipped JS" '\bconsole\.(log|debug|dir)\s*\(' "${JS[@]}"

if ! rule_off css-in-style; then
	section "Values inside <style> need CSS validation, not esc_attr()"
	while IFS=$'\t' read -r file line msg; do
		[ -z "$file" ] && continue
		annotate warning "$file" "$line" "$msg [css-in-style]"
	done < <(files "${OWN_PHP[@]}" | xargs -0 perl -0777 -ne '
		while (/<style\b(.*?)<\/style>/gs) {
			my ($body, $start) = ($1, $-[1]);
			while ($body =~ /echo\s+(esc_attr|esc_html|sanitize_text_field)\s*\(/g) {
				my $line = 1 + (substr($_, 0, $start + $-[0]) =~ tr/\n//);
				print "$ARGV\t$line\t$1() inside <style> does not stop CSS injection; validate each value (colours, sizes, URLs)\n";
			}
		}')
fi

if ! rule_off activation-redirect; then
	section "Activation redirects only after a single, explicit activation"
	while IFS= read -r -d '' f; do
		grep -qE "activated_plugin|activation_redirect|_do_activation_redirect|register_activation_hook" "$f" || continue
		grep -qE "wp_(safe_)?redirect" "$f" || continue
		grep -qE "activate-multi|is_network_admin|WP_CLI|wp_doing_ajax|DOING_AJAX" "$f" && continue
		annotate warning "$f" 1 "Redirect after activation without a check for bulk, network, WP-CLI or AJAX activation (activate-multi) [activation-redirect]"
	done < <(files "${OWN_PHP[@]}")
fi

if ! rule_off locked-text; then
	section "Readme and translations never call a free feature locked"
	report warning legal-claim "Legal-compliance claim in the readme (wp.org asks plugins not to promise GDPR or other compliance)" '(?i)\b(GDPR|CCPA|HIPAA|ADA|WCAG)[- ]?(compliant|compliance|ready|certified)' 'readme.txt'
	report warning locked-text "\"locked\", \"unlock\" or \"Pro only\" in the readme (name Pro-only features, never lock free ones)" '(?<![Nn]o )(?<![Nn]ot )(?<![Nn]ever )\b([Ll]ocked|[Uu]nlock\w*|[Pp]ro[- ]only)\b' 'readme.txt'
fi

if ! rule_off text-domain; then
	section "Text domain in JS source (literal '$TEXT_DOMAIN')"
	while IFS=$'\t' read -r file line msg; do
		[ -z "$file" ] && continue
		annotate error "$file" "$line" "$msg [text-domain]"
	done < <(files "${JS[@]}" | DOMAIN="$TEXT_DOMAIN" xargs -0 perl -0777 -ne '
		my $s = qr/(?:\x27(?:\\.|[^\x27\\])*\x27|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`)/;
		while (/\b(__|_x|_n|_nx)\(((?:[^()]|\((?2)\))*)\)/g) {
			my ($fn, $args, $pos) = ($1, $2, $-[0]);
			next if $args =~ /^\s*\w+\s*[:?]/ || substr($_, 0, $pos) =~ /(function|const|let|var)\s*$/;
			my ($last) = ($args =~ /($s)\s*,?\s*$/);
			my $line = 1 + (substr($_, 0, $pos) =~ tr/\n//);
			(my $call = substr("$fn($args)", 0, 90)) =~ s/\s+/ /g;
			if (!defined $last || $args !~ /,/) { print "$ARGV\t$line\tTranslation call without a text domain: $call\n"; next; }
			(my $d = $last) =~ s/^.(.*).$/$1/s;
			next if $d eq $ENV{DOMAIN};
			print "$ARGV\t$line\tText domain must be the literal \x27$ENV{DOMAIN}\x27: $call\n";
		}')
fi

if ! rule_off i18n-literal; then
	section "Translation calls in JS source (real wp.i18n functions, literal text)"
	while IFS=$'\t' read -r file line msg; do
		[ -z "$file" ] && continue
		annotate error "$file" "$line" "$msg [i18n-literal]"
	done < <(files "${JS[@]}" | xargs -0 perl -0777 -ne '
		my $s = qr/(?:\x27(?:\\.|[^\x27\\])*\x27|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\\x24]|\x24(?!\{))*`)/;
		while (/(?:\bfunction\s+(__|_x|_n|_nx)\s*\(|\b(?:const|let|var)\s+(__|_x|_n|_nx)\s*=)/g) {
			my $line = 1 + (substr($_, 0, $-[0]) =~ tr/\n//);
			print "$ARGV\t$line\tDo not define a local $+(): import it from \@wordpress/i18n so the text is translated\n";
		}
		while (/(?<![\w.])(__|_x|_n|_nx)\(((?:[^()]|\((?2)\))*)\)/g) {
			my ($fn, $args, $pos) = ($1, $2, $-[0]);
			next if substr($_, 0, $pos) =~ /(function|const|let|var)\s*$/ || $args =~ /^\s*\w+\s*[:?]/;
			next if $args =~ /^\s*$s/;
			my $line = 1 + (substr($_, 0, $pos) =~ tr/\n//);
			(my $call = substr("$fn($args)", 0, 90)) =~ s/\s+/ /g;
			print "$ARGV\t$line\tTranslated text must be a string literal (gettext cannot extract a variable): $call\n";
		}')
fi

section "PHP version (shipped code runs on the header's Requires PHP)"
req_php=$(field "$MAIN_FILE" 'Requires PHP')
if [ -z "$req_php" ]; then
	annotate error "$MAIN_FILE" 1 "Plugin header has no Requires PHP [php-version]"
else
	req_mm=$(echo "$req_php" | cut -d. -f1,2)
	# PHP 8+ functions are a fatal "undefined function" on older PHP (WordPress polyfills only a few).
	# WordPress polyfills some of them: str_* from 5.9, array_is_list from 6.5, array_find/any/all from 6.8.
	req_wp=$(field "$MAIN_FILE" 'Requires at least'); [ -n "$req_wp" ] || req_wp=$(field readme.txt 'Requires at least')
	wp_at_least() { [ "$(printf '%s\n%s\n' "$1" "${req_wp:-0}" | sort -t. -k1,1n -k2,2n | head -1)" = "$1" ]; }
	php8='get_debug_type|get_resource_id|fdiv|preg_last_error_msg|json_validate|mb_str_pad|mb_trim|mb_ltrim|mb_rtrim|mb_ucfirst|mb_lcfirst|array_first|array_last|enum_exists'
	wp_at_least 5.9 || php8="$php8|str_contains|str_starts_with|str_ends_with"
	wp_at_least 6.5 || php8="$php8|array_is_list"
	wp_at_least 6.8 || php8="$php8|array_find|array_find_key|array_any|array_all"
	case "$req_mm" in
		7.*) report error php8-function "PHP 8+ function, but Requires PHP is $req_php (and Requires at least ${req_wp:-?} doesn't polyfill it)" "(?<![\\w>:\$\\\\])(?<!function )($php8)\\s*\\(" "${SHIPPED_PHP[@]}" ;;
	esac
	lint_bin=""
	for cand in ${PHP_LINT:+"$PHP_LINT"} "php$req_mm" php; do
		v=$("$cand" -r 'echo PHP_MAJOR_VERSION . "." . PHP_MINOR_VERSION;' 2>/dev/null) || continue
		[ "$v" = "$req_mm" ] && { lint_bin="$cand"; break; }
	done
	if [ -n "$lint_bin" ]; then
		while IFS= read -r -d '' f; do
			out=$("$lint_bin" -n -l "$f" 2>&1) && continue
			line=$(echo "$out" | grep -oE 'on line [0-9]+' | head -1 | grep -oE '[0-9]+')
			annotate error "$f" "${line:-1}" "Does not parse on PHP $req_mm [php-lint]: $(echo "$out" | grep -m1 -iE 'error' | sed -E 's/ in .* on line [0-9]+//')"
		done < <(files "${SHIPPED_PHP[@]}")
	elif [ -n "${GITHUB_ACTIONS:-}" ]; then
		annotate error "$MAIN_FILE" 1 "No PHP $req_mm binary to lint with (set up PHP $req_mm or PHP_LINT) [php-lint]"
	else
		echo "   lint skipped: no PHP $req_mm binary (set PHP_LINT=/path/to/php$req_mm)"
	fi
fi

if ! rule_off committed-zip; then
	section "Release zips are built, never committed (a stale zip hides what the build leaves out)"
	while IFS= read -r -d '' f; do
		annotate error "$f" 1 "Archive committed to git: zip -r updates it in place, so old files survive every build; delete it from the repo and ignore it [committed-zip]"
	done < <(git ls-files -z -- '*.zip' '*.tar.gz' '*.rar' '*.7z')
fi

section "Pinned bpl-tools commit (every workflow builds with the same one)"
pins=$(grep -hoE "ref: [0-9a-f]{40}" .github/workflows/*.yml 2>/dev/null | sort -u)
[ "$(echo "$pins" | grep -c .)" -le 1 ] || annotate error ".github/workflows" 1 "bpl-tools is pinned to different commits: $(echo $pins) [bpl-tools-pin]"

if [ -n "$DIFF_BASE" ] && [ "${#BUILT_ELSEWHERE[@]}" -gt 0 ]; then
	section "Folders built in other repos (changes must come from their own build)"
	for entry in "${BUILT_ELSEWHERE[@]}"; do
		dir="${entry%%|*}"; why="${entry#*|}"
		changed=$(git diff --name-only "$DIFF_BASE"...HEAD -- "$dir" 2>/dev/null)
		[ -z "$changed" ] && continue
		annotate warning "$(echo "$changed" | head -1)" 1 "$(echo "$changed" | wc -l | tr -d ' ') file(s) changed in $dir/: $why [built-elsewhere]"
	done
fi

load_extra
if declare -F extra_source >/dev/null; then
	section "Plugin rules and regression guards (.github/wporg-extra.sh)"
	extra_source
fi

finish source-check
