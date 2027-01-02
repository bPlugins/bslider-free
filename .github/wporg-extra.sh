# .github/wporg-extra.sh: this plugin's own rules for bpl-wporg-ci (bash, optional).
# Sourced after the shared checks. Available helpers:
#   report <error|warning> <rule-id> <message> <perl-regex> <git-pathspecs...>   (extra_source)
#   report <error|warning> <rule-id> <message> <grep -E regex> <file-globs...>   (extra_build)
#   guard <file> <perl-regex> <message>    error when a fix's code is gone from the file (extra_source)
#   annotate <error|warning> <file> <line> <message>
# Variables: SLUG, MAIN_FILE, TEXT_DOMAIN, OWN_PHP, JS_SRC; in extra_build also DIR (the build).

# Checks on the git checkout.
extra_source() {
	# Regression guards: one line per fixed bug, so it never comes back.
	# guard inc/Admin.php 'check_ajax_referer\(\s*.myp_save' "settings save lost its nonce check (1.2.1)"

	# Stored XSS: slider data comes from a text/plain script element post content can't forge (2.2.6, 360291b).
	guard src/render.php '<script type="text/plain" class="bsb-slider-data"><\?php echo esc_html\( base64_encode\( wp_json_encode\( \$attributes \) \) \)' "slider attributes are no longer printed base64 in the bsb-slider-data script element (2.2.6)"
	guard src/view.js "readSliderData\(sliderEl, 'bsb-slider-data'\)" "view.js no longer reads attributes from the bsb-slider-data script element (2.2.6)"
	# Stored XSS through the arrow SVG and Style.js CSS (Patchstack, 2.2.4, 98dcc34).
	guard src/render.php "\\\$attributes\['arrow'\]\['color'\] = '#fff';" "render.php lost the arrow colour allow-list (2.2.4)"
	guard src/render.php "str_replace\( \[ '\{', '\}', '\\\\\\\\', '/\*', '\*/' \], '', \\\$value \)" "render.php lost the CSS-breakout strip on attributes (2.2.4)"
	guard src/render.php "preg_replace\( '/\[\^A-Za-z0-9_-\]/', '', \(string\) \\\$attributes\['cId'\] \)" "render.php lost the cId clean-up (2.2.4)"
	guard src/utils/arrows.js 'left: \(size, color, direction\) => cleanSVG\(left\(safeSize\(size\), safeColor\(color\)' "arrows.js no longer passes size and colour through safeSize/safeColor (2.2.4)"
	# Stored XSS through slide titles, captions, image and video URLs (Patchstack, 2.2.4).
	guard src/render.php "\\\$slider\['title'\] = isset\( \\\$slider\['title'\] \) && is_string\( \\\$slider\['title'\] \) \? wp_kses_post\(" "slide titles are no longer run through wp_kses_post (2.2.4)"
	guard src/render.php "\\\$slider\['desc'\] = isset\( \\\$slider\['desc'\] \) && is_string\( \\\$slider\['desc'\] \) \? wp_kses_post\(" "slide descriptions are no longer run through wp_kses_post (2.2.4)"
	guard src/render.php "\\\$slider\['video'\]\['url'\] = \\\$clean_url\(" "slide video URLs are no longer cleaned (2.2.4)"
	guard src/render.php "\\\$slider\['img'\]\['url'\] = \\\$clean_url\(" "slide image URLs are no longer cleaned (2.2.4)"
	guard src/utils/config.js 'src: safeMediaUrl\(slide\?\.video\?\.url\)' "the video lightbox no longer passes URLs through safeMediaUrl (2.2.4)"
	guard includes/AcfFields.php "\\\$out\['value'\] = wp_kses_post\( trim\(" "ACF values are no longer run through wp_kses_post (2.2.4)"
	guard includes/AcfFields.php "\\\$out\['url'\]   = esc_url_raw\( trim\(" "ACF URLs are no longer run through esc_url_raw (2.2.4)"
	# Posts AJAX: nonce (logged-in users; cached pages keep working), per_page cap, signed ACF fields (2.2.4), published posts only without a password (1b70262).
	guard includes/PostsAjax.php 'if\s*\(\s*is_user_logged_in\(\)\s*&&\s*!\s*wp_verify_nonce\(\s*\$nonce,\s*self::NONCE_ACTION\s*\)\s*&&\s*!\s*wp_verify_nonce\(\s*\$nonce,\s*self::LEGACY_NONCE_ACTION\s*\)\s*\)\s*\{\s*wp_send_json_error' "b_slider_posts lost its nonce check for logged-in users (2.5.4)"
	guard includes/PostsAjax.php 'if \( \$per_page < 1 \|\| \$per_page > self::MAX_PER_PAGE \)' "bsbPosts lost its per_page cap (2.2.4)"
	guard includes/PostsAjax.php "hash_equals\( Posts::querySignature\( \\\$postsQuery \), \\\$sig \)" "bsbPosts no longer checks the signed ACF fields and excerpt length (2.2.4)"
	guard includes/Posts.php "'has_password'\s*=> false,\s*'post_status'\s*=> 'publish'" "post queries no longer limit to published posts without a password"
	guard includes/Posts.php "return in_array\( \\\$post_type, self::POST_TYPES, true \) && post_type_exists\( \\\$post_type \);" "post types are no longer limited to the allow-list (2.5.0)"
	# Password-protected and private posts through the ACF REST route (closure audit item 26).
	guard includes/AcfFields.php "if \( ! current_user_can\( 'read_post', \\\$id \) \)" "post-acf-values lost its read_post check"
	guard includes/AcfFields.php "if \( post_password_required\( \\\$id \) && ! current_user_can\( 'edit_post', \\\$id \) \)" "post-acf-values exposes password-protected posts again (2.5.0)"
	guard includes/AcfFields.php "is_protected_meta\( \\\$field_name, 'post' \)" "ACF lookups no longer skip protected meta"
	# Shortcode shows drafts, private and password-protected sliders only to those allowed.
	guard includes/custom-post.php "if \( post_password_required\( \\\$post \) \) \{\s*return get_the_password_form\( \\\$post \);" "the slider shortcode no longer checks the post password"
	guard includes/custom-post.php "case 'private':\s*if \( current_user_can\( 'read_post', \\\$post_id \) \)" "the slider shortcode shows private sliders to anyone again"
	# Template Library: nonce + edit_posts, fixed favourites option key, image host allow-list, consent (2.2.4, 2.5.0).
	guard includes/Templates/Templates.php "private static function guard\( \\\$verified \) \{\s*if \( ! \\\$verified \) \{\s*wp_send_json_error\([^;]*;\s*\}\s*if \( ! current_user_can\( 'edit_posts' \) \) \{\s*wp_send_json_error\(" "Template Library handlers lost their nonce or edit_posts check"
	guard includes/Templates/Templates.php '\$metaKey = .b_slider_favorite_templates.;' "the favourites meta key can be chosen by the request again (2.2.4)"
	guard includes/Templates/Templates.php "json_decode\( sanitize_text_field\( wp_unslash\( \\\$_POST\['favorites'\] \) \), true \)" "Template Library favorites are decoded before they are sanitized again (2.5.4)"
	guard includes/Templates/Image.php "const BPLUGINS_HOSTS = \[ 'templates\.bplugins\.com', 'b-slider\.bplugins\.com' \];" "template image import no longer limits hosts to the two bPlugins sites (2.2.4)"
	guard includes/Templates/Image.php "if \( ! in_array\( \\\$host, self::BPLUGINS_HOSTS, true \) \)" "template image import no longer checks the bPlugins host list (2.2.4)"
	guard includes/Templates/Image.php '\$tmp = download_url\( \$attachment\[.url.\],' "template image import no longer goes through download_url + media_handle_sideload (2.2.4)"
	guard includes/Templates/Image.php "if \( is_wp_error\( \\\$tmp \) \) \{\s*return \\\$this->failed\(\);" "a failed template download leaves the remote URL in the content again (2.5.5)"
	guard includes/Templates/Image.php "\\\$svg = \\\$this->clean_svg\(" "imported Iconify icons are no longer rebuilt from their drawing elements (2.5.5)"
	guard includes/Templates/Templates.php "if \( ! current_user_can\( 'upload_files' \) \) \{\s*wp_send_json_error" "users who cannot upload files can import templates again, leaving their files remote (2.5.5)"
	guard includes/custom-post.php "'rest_controller_class'\s*=> SlidersRestController::class," "the slider REST route is open to visitors again (2.5.5)"
	guard includes/SlidersRestController.php "if \( ! current_user_can\( 'edit_posts' \) \) \{\s*return \\\$this->forbidden\(\);" "the slider REST route lost its edit_posts check (2.5.5)"
	guard includes/AcfFields.php "const SENSITIVE_TYPES = \[ 'password' \];" "ACF password fields can be sent to the editor again (2.5.5)"
	guard includes/Templates/Templates.php "if \( ! self::isSafeMarkup\( \\\$content \) \) \{\s*return '';" "template markup outside the kses allow-list is repaired or passed to administrators again instead of refused (SEC-9, 2.5.7)"
	guard includes/Templates/Templates.php "if \( ! is_array\( \\\$attrs \) \) \{\s*\\\$broken = true;" "block settings that are not valid JSON are kept in template markup again (SEC-9, 2.5.7)"
	guard package.json '"i18n-pot": "wp i18n make-pot \. languages/b-slider\.pot --include=' "the .pot is made from source maps again, with strings no shipped file has (LIB-4, 2.5.7)"
	guard .github/workflows/wporg.yml "startsWith\(github\.ref, 'refs/tags/v'\)" "Plugin Check and the release checks are skipped on main and on version tags again (PROC-4, 2.5.7)"
	guard includes/Templates/Templates.php '\$remote = array_values\( array_diff\( self::remoteMediaHosts\( \$content \), Image::IMPORT_HOSTS \) \);' "templates with media on other sites are imported again (2.5.6)"
	guard includes/Templates/Templates.php "const REMOVED_TEMPLATES = \[ 43113, 43137, 42775 \];" "the Client Logos (Pro ticker), Real Estate Vimeo or Animated City (Custom HTML) templates are offered again (2.5.6, 2.5.7)"
	guard src/admin/Components/FeatureCompare.js "Pro adds the features marked Pro" "the Compare page says Pro adds every feature above again, under a table with free rows (2.5.6)"
	guard includes/AcfFields.php "'validate_callback' => 'rest_validate_request_arg'," "the ACF REST routes accept parameters of the wrong type again (2.5.6)"
	guard src/utils/assetsUrl.js "const at = path\.lastIndexOf\('/build/'\);" "the assets URL fallback depends on a /plugins/ path again (2.5.6)"
	guard src/style.scss '\.wp-block-bsb-slider \.swiper-slide \.carousel-item \{' "the Swiper carousel-item rule applies outside the slider again (2.5.6)"
	guard includes/Templates/Templates.php "check_ajax_referer\( 'b_slider_template', '_wpnonce' \);\s*if \( ! current_user_can\( 'manage_options' \) \)" "the Template Library connect step lost its nonce or manage_options check (2.5.0)"
	guard includes/Templates/Templates.php "private static function requireConsent\(\) \{\s*if \( ! self::has_consent\(\) \)" "the Template Library calls templates.bplugins.com before consent again (2.5.0)"
	guard includes/Templates/Templates.php "'user-agent' => 'bSlider/' \. B_SLIDER_PLUGIN_VERSION," "template requests send WordPress's User-Agent (the site address) again (2.5.0)"
	guard includes/Templates/Templates.php "if \( self::isProTemplate\( \\\$item \) \) \{\s*\\\$item->original_content = '';" "the Template Library sends Pro templates' markup to the free plugin again (trialware, 2.5.0)"
	guard includes/Templates/Templates.php "if \( self::isProTemplate\( \\\$template \) \) \{\s*wp_send_json_error" "the free plugin can import Pro templates again (trialware, 2.5.0)"
	guard includes/Templates/Templates.php "\\\$content  = self::cleanMarkup\( \\\$original \);" "imported template markup is no longer filtered (core/html, kses) (2.5.4)"
	# Google Fonts only after the site owner turns them on (closure: G7/G8, 2.5.0).
	guard includes/GoogleFonts.php "return \(bool\) get_option\( self::OPTION, false \);" "Google Fonts are no longer off by default (2.5.0)"
	guard src/render.php "foreach \( \( \\\$attributes\['_googleFonts'\] \? \\\$font_weights : \[\] \)" "render.php enqueues Google Fonts without the setting again (2.5.0)"
	guard includes/GoogleFonts.php "public function turnOn\(\) \{\s*check_admin_referer\( 'b_slider_google_fonts_notice' \);\s*if \( ! current_user_can\( 'manage_options' \) \)" "Turn on Google Fonts lost its nonce or capability check (2.5.0)"
	guard includes/GoogleFonts.php "public function dismissNotice\(\) \{\s*check_admin_referer\( 'b_slider_google_fonts_notice' \);\s*if \( ! current_user_can\( 'manage_options' \) \)" "the Google Fonts notice dismiss lost its nonce or capability check (2.5.0)"
	# Plyr's sprite and blank video come from the plugin, not cdn.plyr.io (closure audit item 19, 2.5.0).
	guard includes/Plugin.php "wp_add_inline_script\( 'b-slider-plyr-script', 'window\.bSliderAssetsUrl = '" "Plyr's local sprite and blank video are no longer passed in (2.5.0)"
	guard src/utils/config.js '\? \{ iconUrl: `\$\{base\}plyr/plyr\.svg`, blankVideo: `\$\{base\}plyr/blank\.mp4` \}\s*: \{ loadSprite: false, blankVideo: .. \};' "Plyr falls back to cdn.plyr.io for its sprite again (2.5.0)"
	# Escaped plugin action links (closure audit item 23), fixed version constant (never time()).
	guard includes/Plugin.php "esc_url\( \\\$dashboardLink \)" "the Dashboard action link is no longer escaped (2.5.0)"
	guard b-slider.php "define\(\s*'B_SLIDER_PLUGIN_VERSION',\s*'[0-9.]+'\s*\);" "B_SLIDER_PLUGIN_VERSION is no longer a fixed string"
	# Pro's free-plugin detection needs the stub after freemius-lite's removal (2.5.0).
	guard b-slider.php "function b_slider_fs\(\) \{\s*return null;" "the b_slider_fs() stub is gone: activating Pro would fatal (2.5.0)"
	# Free and Pro both active with OPcache: the main class must not be declared in b-slider.php (2.5.4).
	guard b-slider.php "require_once plugin_dir_path\(\s*__FILE__\s*\) \. '/includes/Plugin\.php';" "B_Slider is declared in b-slider.php again: free + Pro with OPcache would fatal (2.5.4)"
	# Posts: a contributor or a logged-out request cannot crash the page with array settings (2.5.4).
	guard includes/Posts.php "\\\$metaDateFormat       = is_string\( \\\$metaDateFormat \) \? sanitize_text_field\( \\\$metaDateFormat \) : 'M j, Y';" "arrangedPosts() no longer checks metaDateFormat is a string (2.5.4)"
}

# Checks on the built plugin.
extra_build() {
	:
}
