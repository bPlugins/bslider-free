<?php

namespace B_SLIDER\Templates;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

require_once B_SLIDER_DIR_PATH . '/includes/Templates/Image.php';

/**
 * AJAX proxy for the Template Library.
 */
class Templates {

	const PLUGIN_SLUG = 'b-slider';

	const API = 'https://templates.bplugins.com/wp-json/gutenberg-templates/v1';

	const TIMEOUT = 8;

	// Free templates the free plugin does not offer: 43113 (Client Logos) uses the Pro ticker style, 43137 (Real Estate Vimeo) embeds videos from Vimeo, and 42775 (Animated City Slider) draws its city with Custom HTML blocks, which are not imported.
	const REMOVED_TEMPLATES = [ 43113, 43137, 42775 ];

	/**
	 * Elements refused in template markup even where kses allows them: their content is not markup, or they load or run other documents.
	 */
	const REFUSED_ELEMENTS = [ 'script', 'style', 'iframe', 'frame', 'frameset', 'object', 'embed', 'applet', 'base', 'meta', 'link', 'noscript', 'noembed', 'noframes', 'template', 'title', 'textarea', 'xmp', 'plaintext', 'svg', 'math', 'form', 'input', 'button', 'select', 'option' ];

	// bSlider's settings array; the Template Library's connection is its `template_consent` key.
	const OPTIONS_KEY = 'b_slider_options';

	/**
	 * Registers the AJAX actions.
	 */
	public function __construct() {
		add_action( 'wp_ajax_b_slider_template_consent', [ $this, 'templateConsent' ] );
		add_action( 'wp_ajax_b_slider_templates_main', [ $this, 'templatesMain' ] );
		add_action( 'wp_ajax_b_slider_templates', [ $this, 'templates' ] );
		add_action( 'wp_ajax_b_slider_template_import', [ $this, 'templateImport' ] );
		add_action( 'wp_ajax_b_slider_template_counts', [ $this, 'templateCounts' ] );
		add_action( 'wp_ajax_b_slider_template_favorites', [ $this, 'templateFavorites' ] );
	}

	/**
	 * Stops the request unless the nonce and capability check passed.
	 *
	 * @param mixed $verified Whether the nonce and capability check passed.
	 */
	private static function guard( $verified ) {
		if ( ! $verified ) {
			wp_send_json_error( __( 'Invalid Request', 'b-slider' ) );
		}

		if ( ! current_user_can( 'edit_posts' ) ) {
			wp_send_json_error( __( 'Insufficient Permissions', 'b-slider' ) );
		}
	}

	/**
	 * Connected by an administrator from the library's Connect screen; a missing key means not connected.
	 */
	public static function has_consent() {
		return ! empty( ( (array) get_option( self::OPTIONS_KEY, [] ) )['template_consent'] );
	}

	/**
	 * Connect (allow=1) or disconnect (allow=0). Administrators only.
	 */
	public function templateConsent() {
		check_ajax_referer( 'b_slider_template', '_wpnonce' );

		if ( ! current_user_can( 'manage_options' ) ) {
			wp_send_json_error( __( 'Only an administrator can connect the Template Library.', 'b-slider' ) );
		}

		$options = (array) get_option( self::OPTIONS_KEY, [] );
		$options['template_consent'] = '1' === sanitize_text_field( wp_unslash( $_POST['allow'] ?? '' ) );
		update_option( self::OPTIONS_KEY, $options );

		wp_send_json_success( [ 'granted' => self::has_consent() ] );
	}

	/**
	 * Every request to the template server; WordPress's default User-Agent would send the site's address.
	 *
	 * @param mixed $url The URL.
	 */
	public static function remoteGet( $url ) {
		return wp_safe_remote_get(
			$url,
			[
				'timeout'    => self::TIMEOUT,
				'user-agent' => 'bSlider/' . B_SLIDER_PLUGIN_VERSION,
			]
		);
	}

	/**
	 * Nothing reaches the template server until the library is connected.
	 */
	private static function requireConsent() {
		if ( ! self::has_consent() ) {
			wp_send_json_error( __( 'The Template Library is not connected.', 'b-slider' ) );
		}
	}

	/**
	 * The template type, or patterns when it is unknown.
	 *
	 * @param mixed $type The type.
	 */
	private static function type( $type ) {
		return 'pages' === $type ? 'pages' : 'patterns';
	}

	/**
	 * The one message editors see when the template server fails; the server's own error text stays out of the editor.
	 */
	private static function unreachable() {
		return __( 'Something went wrong in the Template Library. Please try again.', 'b-slider' );
	}

	/**
	 * One template of this plugin, read from the template server by its ID. The server has no single-template route, so the list is searched.
	 *
	 * @param mixed $type The type.
	 * @param mixed $id   The photo ID.
	 */
	private static function findTemplate( $type, $id ) {
		$url = add_query_arg(
			[
				'type'   => $type,
				'start'  => 0,
				'end'    => 10000,
				'limit'  => 10000,
				'plugin' => self::PLUGIN_SLUG,
				'fields' => 'ID,category,original_content',
			],
			self::API . '/blocks'
		);

		$response = self::remoteGet( $url );

		if ( is_wp_error( $response ) ) {
			return null;
		}

		$body = json_decode( wp_remote_retrieve_body( $response ) );

		if ( ! $body || ! isset( $body->patterns ) || ! is_array( $body->patterns ) ) {
			return null;
		}

		foreach ( $body->patterns as $item ) {
			if ( isset( $item->ID ) && absint( $item->ID ) === $id ) {
				return self::isRemovedTemplate( $item ) ? null : $item;
			}
		}

		return null;
	}

	/**
	 * Whether the template is one the free plugin does not offer (REMOVED_TEMPLATES): it is not listed, counted or imported.
	 *
	 * @param mixed $item The item.
	 */
	private static function isRemovedTemplate( $item ) {
		return isset( $item->ID ) && in_array( absint( $item->ID ), self::REMOVED_TEMPLATES, true );
	}

	/**
	 * Templates built with bSlider Pro need that plugin; they are listed after the free ones.
	 *
	 * @param mixed $item The item.
	 */
	private static function isProTemplate( $item ) {
		return isset( $item->category ) && is_array( $item->category ) && in_array( 'pro', $item->category, true );
	}

	/**
	 * AJAX callback: the categories and first page of templates.
	 */
	public function templatesMain() {
		self::guard( check_ajax_referer( 'b_slider_template', '_wpnonce', false ) );
		self::requireConsent();

		$type       = self::type( sanitize_text_field( wp_unslash( $_POST['type'] ?? 'patterns' ) ) );
		$typeFilter = 'patterns' === $type ? 'patterns-category' : 'pages-category';

		$response = self::remoteGet( self::API . "/taxonomy/taxonomies/plugin,type,{$typeFilter}" );

		if ( is_wp_error( $response ) ) {
			wp_send_json_error( self::unreachable() );
		}

		$body = json_decode( wp_remote_retrieve_body( $response ) );

		if ( $body && isset( $body->{$typeFilter} ) ) {
			$mine = $this->pluginCategories( $type );

			$body->{$typeFilter} = array_values(
				array_filter(
					(array) $body->{$typeFilter},
					function ( $cat ) use ( $mine ) {
						return isset( $cat->name ) && 'pro' !== $cat->name && in_array( $cat->name, $mine, true );
					}
				)
			);
		}

		wp_send_json_success( $body );
	}

	/**
	 * The template categories of this plugin.
	 *
	 * @param mixed $type The type.
	 */
	private function pluginCategories( $type ) {
		$plugin   = self::PLUGIN_SLUG;
		$response = self::remoteGet( self::API . "/blocks?type={$type}&start=0&end=1&plugin={$plugin}&fields=category&limit=1000&end=10000" );

		if ( is_wp_error( $response ) ) {
			return [];
		}

		$body = json_decode( wp_remote_retrieve_body( $response ) );

		if ( ! $body || ! isset( $body->patterns ) ) {
			return [];
		}

		$categories = [];

		foreach ( $body->patterns as $pattern ) {
			if ( ! self::isRemovedTemplate( $pattern ) && isset( $pattern->category ) && is_array( $pattern->category ) ) {
				$categories = array_merge( $categories, $pattern->category );
			}
		}

		return array_unique( $categories );
	}

	/**
	 * AJAX callback: one page of templates.
	 */
	public function templates() {
		self::guard( check_ajax_referer( 'b_slider_template', '_wpnonce', false ) );
		self::requireConsent();

		$type       = self::type( sanitize_text_field( wp_unslash( $_POST['type'] ?? 'patterns' ) ) );
		$category   = sanitize_text_field( wp_unslash( $_POST['category'] ?? 'all' ) );
		$pageNumber = max( 1, absint( wp_unslash( $_POST['pageNumber'] ?? 1 ) ) );
		$perPage    = max( 1, absint( wp_unslash( $_POST['perPage'] ?? 9 ) ) );
		$search     = sanitize_text_field( wp_unslash( $_POST['search'] ?? '' ) );
		$plugin     = self::PLUGIN_SLUG;

		$url = add_query_arg(
			[
				'type'     => $type,
				'start'    => 0,
				'end'      => 10000,
				'limit'    => 10000,
				'plugin'   => $plugin,
				'category' => rawurlencode( $category ),
				'keywords' => rawurlencode( $search ),
				'fields'   => 'ID,category,keywords,original_content,thumbnail,title,type,url,preview_url',
			],
			self::API . '/blocks'
		);

		$response = self::remoteGet( $url );

		if ( is_wp_error( $response ) ) {
			wp_send_json_error( self::unreachable() );
		}

		wp_send_json_success( self::freeFirst( json_decode( wp_remote_retrieve_body( $response ) ), $pageNumber, $perPage ) );
	}

	/**
	 * Every match is fetched and paged here, free templates first: the modal's Free filter works on each page, so mixed pages came out half empty.
	 * Titles arrive HTML-encoded ("&amp;"); the modal prints them as text.
	 * A Pro template, or one with media on another site, is listed with its thumbnail only. Its markup is not sent, and templateImport() refuses it.
	 *
	 * @param mixed $body       The response body.
	 * @param mixed $pageNumber The page number.
	 * @param mixed $perPage    The number of templates per page.
	 */
	private static function freeFirst( $body, $pageNumber, $perPage ) {
		// Anything but a list of templates is not passed on: only cleaned templates reach the browser.
		if ( ! is_object( $body ) || ! isset( $body->patterns ) || ! is_array( $body->patterns ) ) {
			return (object) [
				'patterns' => [],
				'count'    => 0,
			];
		}

		$free = [];
		$pro  = [];
		foreach ( $body->patterns as $item ) {
			if ( ! is_object( $item ) || self::isRemovedTemplate( $item ) ) {
				continue;
			}

			if ( isset( $item->title ) ) {
				$item->title = is_scalar( $item->title ) ? html_entity_decode( (string) $item->title, ENT_QUOTES, 'UTF-8' ) : '';
			}

			if ( self::isProTemplate( $item ) ) {
				$item->original_content = '';
				$pro[] = $item;
			} else {
				$free[] = $item;
			}
		}

		$body->count    = count( $free ) + count( $pro );
		$body->patterns = array_slice( array_merge( $free, $pro ), ( $pageNumber - 1 ) * $perPage, $perPage );

		foreach ( $body->patterns as $item ) {
			if ( isset( $item->original_content ) ) {
				$item->original_content = self::cleanMarkup( $item->original_content );

				// A template that shows media from another site cannot be imported (templateImport()), and is not previewed either, so browsing never loads that site.
				if ( array_diff( self::remoteMediaHosts( $item->original_content ), Image::IMPORT_HOSTS ) ) {
					$item->original_content = '';
				}
			}
		}

		return $body;
	}

	/**
	 * Template markup comes from another server, and the modal previews and inserts it.
	 * Only bSlider and core blocks are kept (not Custom HTML or Classic). The rest must pass an allow-list for every user, administrators included:
	 * markup with any element, attribute, URL or block comment outside it is refused whole (an empty string), never repaired, so nothing can be rebuilt into script.
	 * A user who may not post unfiltered HTML also gets it filtered as WordPress filters their own posts.
	 *
	 * @param mixed $content The post content.
	 */
	private static function cleanMarkup( $content ) {
		if ( ! is_string( $content ) || '' === trim( $content ) ) {
			return '';
		}

		$content = self::allowedBlocks( $content );

		if ( ! self::isSafeMarkup( $content ) ) {
			return '';
		}

		$content = self::sanitizeBlockAttributes( $content );

		// The library's script turns \" into " before parsing; markup that holds that pair could change meaning there, so it is refused.
		if ( null === $content || false !== strpos( $content, '\\"' ) ) {
			return '';
		}

		return current_user_can( 'unfiltered_html' ) ? $content : wp_kses_post( $content );
	}

	/**
	 * Whether the markup holds only what WordPress allows in a post: the elements and attributes of wp_kses_allowed_html( 'post' ) without
	 * the ones whose content is not markup (script, style, iframe, svg, title, textarea...), plain HTML comments, safe URLs and styles,
	 * and block comments whose attributes are valid JSON. The markup is read with the HTML API, which splits it as a browser does.
	 *
	 * @param string $content The template markup.
	 */
	private static function isSafeMarkup( $content ) {
		$allowed = wp_kses_allowed_html( 'post' );
		$tags    = new \WP_HTML_Tag_Processor( $content );

		while ( $tags->next_token() ) {
			$type = $tags->get_token_type();

			if ( '#text' === $type ) {
				continue;
			}

			if ( '#comment' === $type ) {
				if ( \WP_HTML_Tag_Processor::COMMENT_AS_HTML_COMMENT !== $tags->get_comment_type() || ! self::isSafeComment( $tags->get_modifiable_text() ) ) {
					return false;
				}
				continue;
			}

			if ( '#tag' !== $type ) {
				return false;
			}

			$name = strtolower( (string) $tags->get_tag() );

			if ( ! isset( $allowed[ $name ] ) || in_array( $name, self::REFUSED_ELEMENTS, true ) ) {
				return false;
			}

			if ( $tags->is_tag_closer() ) {
				continue;
			}

			foreach ( (array) $tags->get_attribute_names_with_prefix( '' ) as $attribute ) {
				$known = isset( $allowed[ $name ][ $attribute ] ) || 0 === strpos( $attribute, 'data-' ) || 0 === strpos( $attribute, 'aria-' );
				$value = $tags->get_attribute( $attribute );

				if ( ! $known || 0 === strpos( $attribute, 'on' ) || ( is_string( $value ) && self::unsafeAttribute( $attribute, $value ) ) ) {
					return false;
				}
			}
		}

		return ! $tags->paused_at_incomplete_token();
	}

	/**
	 * Whether an HTML comment is harmless: any comment that is not a block comment, or a block comment whose attributes decode as JSON.
	 *
	 * @param string $text The comment's text, between <!-- and -->.
	 */
	private static function isSafeComment( $text ) {
		if ( ! preg_match( '#^\s+/?wp:#', $text ) ) {
			return true;
		}

		if ( ! preg_match( '#^\s+/?wp:[a-z][a-z0-9_-]*(?:/[a-z][a-z0-9_-]*)?\s+(?:(\{.*\})\s+)?/?$#s', $text, $parts ) ) {
			return false;
		}

		return empty( $parts[1] ) || is_array( json_decode( $parts[1], true ) );
	}

	/**
	 * Whether an attribute value can run script: a javascript: or vbscript: URL, a data: URL other than a picture, or a CSS expression.
	 *
	 * @param string $name  The attribute name.
	 * @param string $value The decoded attribute value.
	 */
	private static function unsafeAttribute( $name, $value ) {
		$compact = strtolower( (string) preg_replace( '/[\s\x00-\x1f]+/', '', $value ) );

		if ( 'style' === $name ) {
			// An escape (\) or a comment can hide a url() from the check for other sites; no template uses either.
			return (bool) preg_match( '#expression\(|javascript:|behavior:|-moz-binding|@import|\\\\|/\*#', $compact );
		}

		if ( ! in_array( $name, [ 'href', 'src', 'srcset', 'action', 'formaction', 'xlink:href', 'poster', 'background', 'data', 'cite' ], true ) ) {
			return false;
		}

		if ( preg_match( '/^(javascript|vbscript|livescript):/', $compact ) ) {
			return true;
		}

		// Inline pictures (decorations drawn as SVG) are kept on src; any other data: URL is not.
		return 0 === strpos( $compact, 'data:' ) && ! ( in_array( $name, [ 'src', 'srcset', 'poster' ], true ) && 0 === strpos( $compact, 'data:image/' ) );
	}

	/**
	 * Block attributes are checked by what they hold: words (slide titles and descriptions) go through wp_kses_post(), addresses through
	 * esc_url_raw(), and every other text is a CSS value and is emptied when it could end its rule or load a file.
	 * A bSlider setting of another type than its default (a list where a colour belongs) is left out, so the default is used.
	 * A block comment is rewritten only when one of its values changed. Null when a block comment's attributes are not valid JSON.
	 *
	 * @param string $content The template markup.
	 * @return string|null
	 */
	private static function sanitizeBlockAttributes( $content ) {
		$broken = false;

		$content = (string) preg_replace_callback(
			'/<!--\s+(wp:([a-z][a-z0-9_\/-]*))\s+({(?:(?:[^}]+|}+(?=})|(?!}\s+\/?-->).)*+)?})\s+(\/)?-->/s',
			function ( $parts ) use ( &$broken ) {
				$attrs = json_decode( $parts[3], true );

				if ( ! is_array( $attrs ) ) {
					$broken = true;
					return '';
				}

				$clean = self::cleanAttributeValues( $attrs );

				if ( 0 === strpos( $parts[2], 'bsb/' ) ) {
					$clean = self::knownSettings( $clean, $parts[2] );
				}

				return $clean !== $attrs ? '<!-- ' . $parts[1] . ' ' . ( $clean ? serialize_block_attributes( $clean ) . ' ' : '' ) . ( isset( $parts[4] ) ? $parts[4] : '' ) . '-->' : $parts[0];
			},
			$content
		);

		return $broken ? null : $content;
	}

	/**
	 * The values with words, addresses and CSS each cleaned as what they are.
	 *
	 * @param array  $values The attribute values.
	 * @param string $parent The name of the setting that holds them.
	 */
	private static function cleanAttributeValues( $values, $parent = '' ) {
		foreach ( $values as $key => $value ) {
			$name = is_int( $key ) ? $parent : $key;

			if ( is_array( $value ) ) {
				$values[ $key ] = self::cleanAttributeValues( $value, $name );
			} elseif ( is_string( $value ) ) {
				$values[ $key ] = self::cleanAttributeText( $value, $name );
			}
		}

		return $values;
	}

	/**
	 * One text value, cleaned by the name of its setting.
	 *
	 * @param string $value The value.
	 * @param string $name  The name of the setting.
	 */
	private static function cleanAttributeText( $value, $name ) {
		$compact = strtolower( (string) preg_replace( '/[\s\x00-\x1f]+/', '', $value ) );

		if ( preg_match( '/^(javascript|vbscript|livescript):/', $compact ) ) {
			return '';
		}

		if ( preg_match( '/(?:url|link|href|src|poster|video)$/i', $name ) ) {
			// Pictures drawn as SVG inside the template and the plugin's own sample pictures are kept as they are.
			return preg_match( '#^(?:data:image/[^"\'<>\\\\{}]*|bsb-sample:n-3[789]\.jpg)$#Di', $value ) ? $value : esc_url_raw( $value );
		}

		if ( preg_match( '/(?:text|name|format|title|desc|alt|caption|content|label|placeholder|selector|anchor|service|summary|citation|value)$/i', $name ) ) {
			return false !== strpos( $value, '<' ) ? wp_kses_post( $value ) : $value;
		}

		$css = trim( (string) preg_replace( '/[\x00-\x1f\x7f]+/', ' ', $value ) );

		$rest = (string) preg_replace( '#url\(\s*(?:"data:image/[^"<>\\\\{}]*"|\'data:image/[^\'<>\\\\{}]*\')\s*\)#i', '', $css );

		return preg_match( '#[;{}<>@\\\\]|/\*|\*/|(?:url|src|image|image-set|cross-fade|element|expression|paint)\s*\(#i', $rest ) ? '' : $css;
	}

	/**
	 * A bSlider block's settings that have the type of their default, as declared in its block.json.
	 *
	 * @param array  $attrs The attribute values.
	 * @param string $block The block name.
	 */
	private static function knownSettings( $attrs, $block ) {
		$type  = \WP_Block_Type_Registry::get_instance()->get_registered( $block );
		$known = $type && is_array( $type->attributes ) ? $type->attributes : [];

		foreach ( $attrs as $key => $value ) {
			$isList = in_array( $known[ $key ]['type'] ?? '', [ 'object', 'array' ], true );

			if ( isset( $known[ $key ]['type'] ) && is_array( $value ) !== $isList ) {
				unset( $attrs[ $key ] );
			} elseif ( $isList && is_array( $known[ $key ]['default'] ?? null ) ) {
				$attrs[ $key ] = self::sameShape( $value, $known[ $key ]['default'] );
			}
		}

		return $attrs;
	}

	/**
	 * The values without those that are a list where the default is one value, or one value where the default is a list.
	 *
	 * @param array $values   The values.
	 * @param array $defaults The default values.
	 */
	private static function sameShape( $values, $defaults ) {
		foreach ( $values as $key => $value ) {
			if ( ! is_string( $key ) || ! isset( $defaults[ $key ] ) ) {
				continue;
			}

			if ( is_array( $value ) !== is_array( $defaults[ $key ] ) ) {
				unset( $values[ $key ] );
			} elseif ( is_array( $value ) ) {
				$values[ $key ] = self::sameShape( $value, $defaults[ $key ] );
			}
		}

		return $values;
	}

	/**
	 * The message for a template that shows media from other sites.
	 *
	 * @param string[] $hosts The other sites.
	 */
	private static function remoteMediaMessage( $hosts ) {
		/* translators: %s: the other sites, for example vimeo.com. */
		return sprintf( __( 'This template shows media from another site (%s), so it cannot be imported.', 'b-slider' ), implode( ', ', $hosts ) );
	}

	/**
	 * Hosts of media still loaded from another site in imported markup: pictures, videos, backgrounds and embeds.
	 * The attributes of each block comment are read as JSON and the markup with the HTML API, so an address is found however it is written
	 * (escaped, without quotes, or starting with //). A link to another site (a button, a social icon) loads nothing and is not counted.
	 *
	 * @param string $content The imported markup.
	 * @return string[]
	 */
	private static function remoteMediaHosts( $content ) {
		$local = array_filter(
			[
				wp_parse_url( home_url(), PHP_URL_HOST ),
				wp_parse_url( site_url(), PHP_URL_HOST ),
				wp_parse_url( (string) ( wp_get_upload_dir()['baseurl'] ?? '' ), PHP_URL_HOST ),
			]
		);

		$urls = [];
		$tags = new \WP_HTML_Tag_Processor( (string) $content );

		while ( $tags->next_token() ) {
			$type = $tags->get_token_type();

			if ( '#comment' === $type && preg_match( '#^\s+wp:([a-z][a-z0-9_/-]*)\s+(\{.*\})\s+/?$#s', $tags->get_modifiable_text(), $parts ) ) {
				$isLink = in_array( preg_replace( '#^core/#', '', $parts[1] ), [ 'button', 'social-link', 'navigation-link', 'navigation-submenu' ], true );
				$urls   = array_merge( $urls, self::attributeUrls( (array) json_decode( $parts[2], true ), $isLink ) );
			} elseif ( '#tag' === $type && ! $tags->is_tag_closer() ) {
				foreach ( [ 'src', 'poster', 'background' ] as $name ) {
					$urls[] = $tags->get_attribute( $name );
				}

				foreach ( explode( ',', (string) $tags->get_attribute( 'srcset' ) ) as $candidate ) {
					$urls[] = $candidate;
				}

				$urls = array_merge( $urls, self::cssUrls( (string) $tags->get_attribute( 'style' ) ) );
			}
		}

		// WordPress turns an address on a line of its own, and these shortcodes, into a player.
		$text = html_entity_decode( (string) preg_replace( '/<!--.*?-->/s', '', (string) $content ), ENT_QUOTES | ENT_HTML5, 'UTF-8' );
		preg_match_all( '#^\s*(https?://[^\s<>"]+)\s*$|<p(?: [^>]*)?>\s*(https?://[^\s<>"]+)\s*</p>#im', $text, $lines, PREG_SET_ORDER );

		foreach ( $lines as $line ) {
			$urls[] = end( $line );
		}

		preg_match_all( '#\[(?:embed|video|audio|playlist)\b[^\]]*\][^\[<]*#i', $text, $codes );
		preg_match_all( '#(?:https?:)?//[^\s"\'<>\[\]]+#i', implode( ' ', $codes[0] ), $found );

		$hosts = [];

		foreach ( array_merge( $urls, $found[0] ) as $url ) {
			$host = self::urlHost( $url );

			if ( '' !== $host && ! in_array( $host, $local, true ) ) {
				$hosts[ $host ] = true;
			}
		}

		return array_keys( $hosts );
	}

	/**
	 * The addresses in a block's attributes, without those that are only links.
	 *
	 * @param array $values The attribute values.
	 * @param bool  $isLink Whether an address here is a link, not a file.
	 * @return string[]
	 */
	private static function attributeUrls( $values, $isLink ) {
		$urls = [];

		foreach ( $values as $key => $value ) {
			$link = $isLink || preg_match( '/(?:link|href|click)$/i', (string) $key );

			if ( is_array( $value ) ) {
				$urls = array_merge( $urls, self::attributeUrls( $value, $link ) );
			} elseif ( is_string( $value ) ) {
				if ( ! $link ) {
					$urls[] = $value;
				}
				$urls = array_merge( $urls, self::cssUrls( $value ) );
			}
		}

		return $urls;
	}

	/**
	 * The addresses in the url() parts of a CSS value; pictures written into the CSS itself (data:) are left out.
	 *
	 * @param string $css The CSS.
	 * @return string[]
	 */
	private static function cssUrls( $css ) {
		preg_match_all( '/url\(\s*(?:"([^"]*)"|\'([^\']*)\'|([^)]*))/i', $css, $found, PREG_SET_ORDER );

		return array_map(
			function ( $match ) {
				return end( $match );
			},
			$found
		);
	}

	/**
	 * The host of a full address as a browser reads it, or an empty string for a relative address, a data: picture or plain text.
	 *
	 * @param mixed $url The address.
	 */
	private static function urlHost( $url ) {
		if ( ! is_string( $url ) ) {
			return '';
		}

		$url = (string) preg_replace( '/[\x00-\x1f]+/', '', trim( $url ) );

		if ( ! preg_match( '#^(?:https?:)?[/\\\\]{2}[^/\\\\]|^https?:#i', $url ) ) {
			return '';
		}

		$host = wp_parse_url( 'https://' . ltrim( preg_replace( '#^https?:#i', '', preg_split( '/\s/', $url )[0] ), '/\\' ), PHP_URL_HOST );

		return $host ? strtolower( $host ) : 'unknown';
	}

	/**
	 * Cuts the blocks that are not allowed out of the markup and leaves every other byte as it was
	 * (parse_blocks() and serialize_blocks() would turn an empty {} attribute into []).
	 * The pattern is WP_Block_Parser's block delimiter.
	 *
	 * @param mixed $content The post content.
	 */
	private static function allowedBlocks( $content ) {
		preg_match_all( '/<!--\s+(\/)?wp:([a-z][a-z0-9_-]*\/)?([a-z][a-z0-9_-]*)\s+({(?:(?:[^}]+|}+(?=})|(?!}\s+\/?-->).)*+)?}\s+)?(\/)?-->/s', $content, $tokens, PREG_SET_ORDER | PREG_OFFSET_CAPTURE );

		$kept  = '';
		$from  = 0;
		$open  = [];
		$depth = null; // While a block is being cut out: how many blocks were open around it.

		foreach ( $tokens as $token ) {
			$start  = $token[0][1];
			$end    = $start + strlen( $token[0][0] );
			$closer = isset( $token[1] ) && '/' === $token[1][0];
			$void   = isset( $token[5] ) && '/' === $token[5][0];
			$name   = ( isset( $token[2] ) && '' !== $token[2][0] ? $token[2][0] : 'core/' ) . $token[3][0];

			if ( null === $depth ) {
				$kept .= self::keptText( substr( $content, $from, $start - $from ), $open );
				$from  = $start;
			}

			if ( $closer ) {
				array_pop( $open );

				if ( null === $depth ) {
					$kept .= $token[0][0];
				} elseif ( count( $open ) === $depth ) {
					$depth = null;
				}

				if ( null === $depth ) {
					$from = $end;
				}
				continue;
			}

			$allowed = ! in_array( $name, [ 'core/html', 'core/freeform' ], true ) && preg_match( '#^(bsb|core)/#', $name );

			if ( null === $depth && ! $allowed && ! $void ) {
				$depth = count( $open );
			} elseif ( null === $depth ) {
				$kept .= $allowed ? $token[0][0] : '';
				$from  = $end;
			}

			if ( ! $void ) {
				$open[] = $name;
			}
		}

		// A block left open at the end is cut to the end.
		if ( null === $depth ) {
			$kept .= self::keptText( substr( $content, $from ), $open );
		}

		return $kept;
	}

	/**
	 * Text outside every block is Classic content: only whitespace is kept. Inside a block it is that block's HTML.
	 *
	 * @param mixed $text The text.
	 * @param mixed $open The opening block comment.
	 */
	private static function keptText( $text, $open ) {
		return ( $open || '' === trim( $text ) ) ? $text : '';
	}

	/**
	 * AJAX callback: the markup of one template, with its images imported.
	 */
	public function templateImport() {
		self::guard( check_ajax_referer( 'b_slider_template', '_wpnonce', false ) );
		self::requireConsent();

		// Only the template's ID is taken from the request; its markup is read from the template server here, never from the browser.
		$id   = absint( wp_unslash( $_POST['id'] ?? 0 ) );
		$type = self::type( sanitize_text_field( wp_unslash( $_POST['type'] ?? 'patterns' ) ) );

		$template = $id ? self::findTemplate( $type, $id ) : null;

		if ( ! $template ) {
			wp_send_json_error( self::unreachable() );
		}

		if ( self::isProTemplate( $template ) ) {
			wp_send_json_error( __( 'This template is made with bSlider Pro, a separate plugin, and cannot be imported here.', 'b-slider' ) );
		}

		$original = (string) ( $template->original_content ?? '' );
		$content  = self::cleanMarkup( $original );

		if ( '' === trim( $content ) ) {
			wp_send_json_error( '' === trim( $original ) ? self::unreachable() : __( 'This template holds markup that bSlider does not allow, so it cannot be imported.', 'b-slider' ) );
		}

		// The template's files are copied to the Media Library on import; without that right they would stay on other sites.
		if ( ! current_user_can( 'upload_files' ) ) {
			wp_send_json_error( __( 'You cannot add files to the Media Library, so this template cannot be imported. Ask an editor to import it.', 'b-slider' ) );
		}

		// Media the importer cannot bring over (a video embedded from Vimeo, a picture on another site) would load from that site on every visit.
		// This is checked before anything is copied, so a refused template leaves nothing in the Media Library.
		$remote = array_values( array_diff( self::remoteMediaHosts( $content ), Image::IMPORT_HOSTS ) );

		if ( $remote ) {
			wp_send_json_error( self::remoteMediaMessage( $remote ) );
		}

		try {
			$data = Image::instance()->maybe_import_images( $content );

			if ( is_wp_error( $data ) ) {
				wp_send_json_error( $data->get_error_message() );
			}

			// Every file must now be local; anything still on another site refuses the import.
			$remote = self::remoteMediaHosts( $data );

			if ( $remote ) {
				wp_send_json_error( self::remoteMediaMessage( $remote ) );
			}

			wp_send_json_success( $data );
		} catch ( \Throwable $th ) {
			wp_send_json_error( self::unreachable() );
		}
	}

	/**
	 * AJAX callback: the number of templates in each category.
	 */
	public function templateCounts() {
		self::guard( check_ajax_referer( 'b_slider_template', '_wpnonce', false ) );
		self::requireConsent();

		$type   = self::type( sanitize_text_field( wp_unslash( $_POST['type'] ?? 'patterns' ) ) );
		$plugin = self::PLUGIN_SLUG;

		try {
			$response = self::remoteGet( self::API . "/blocks?type={$type}&plugin={$plugin}&fields=ID,category&limit=10000&start=0&end=10000" );

			if ( is_wp_error( $response ) ) {
				wp_send_json_error( self::unreachable() );
			}

			$body = json_decode( wp_remote_retrieve_body( $response ) );

			if ( ! $body || ! isset( $body->patterns ) ) {
				wp_send_json_success(
					[
						'all'        => 0,
						'free'       => 0,
						'pro'        => 0,
						'categories' => [],
					]
				);
			}

			$counts = [
				'all'        => 0,
				'free'       => 0,
				'pro'        => 0,
				'categories' => [],
			];

			foreach ( $body->patterns as $template ) {
				if ( self::isRemovedTemplate( $template ) ) {
					continue;
				}

				$cats        = isset( $template->category ) && is_array( $template->category ) ? $template->category : [];
				$proTemplate = self::isProTemplate( $template );

				++$counts['all'];
				++$counts[ $proTemplate ? 'pro' : 'free' ];

				foreach ( $cats as $cat ) {
					if ( 'free' === $cat || 'pro' === $cat ) {
						continue;
					}

					if ( ! isset( $counts['categories'][ $cat ] ) ) {
						$counts['categories'][ $cat ] = [
							'total' => 0,
							'free' => 0,
							'pro' => 0,
						];
					}

					++$counts['categories'][ $cat ]['total'];
					++$counts['categories'][ $cat ][ $proTemplate ? 'pro' : 'free' ];
				}
			}

			wp_send_json_success( $counts );
		} catch ( \Throwable $th ) {
			wp_send_json_error( self::unreachable() );
		}
	}

	/**
	 * Each user's own favorites, in their user meta, so one editor cannot change another's.
	 */
	public function templateFavorites() {
		self::guard( check_ajax_referer( 'b_slider_template', '_wpnonce', false ) );

		$userId  = get_current_user_id();
		$metaKey = 'b_slider_favorite_templates';

		if ( isset( $_POST['favorites'] ) ) {
			$raw = json_decode( sanitize_text_field( wp_unslash( $_POST['favorites'] ) ), true );

			$favorites = [
				'patterns' => array_values( array_unique( array_map( 'absint', (array) ( $raw['patterns'] ?? [] ) ) ) ),
				'pages'    => array_values( array_unique( array_map( 'absint', (array) ( $raw['pages'] ?? [] ) ) ) ),
			];

			update_user_meta( $userId, $metaKey, $favorites );
		}

		$favorites = \B_SLIDER\Migration::userMeta( $userId, $metaKey, 'bsb_favorite_templates' );

		// Until a user saves their own, they see the shared list that earlier versions kept in an option.
		if ( ! is_array( $favorites ) ) {
			$favorites = get_option(
				'bsbFavoritesTemplates',
				[
					'patterns' => [],
					'pages' => [],
				]
			);
		}

		wp_send_json_success( $favorites );
	}
}

new Templates();
