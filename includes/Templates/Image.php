<?php

namespace B_SLIDER\Templates;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Imports the images of a template into the Media Library.
 */
class Image {
	const MAX_IMAGES = 30;

	// Marks a picture imported from a template, so importing it again reuses it.
	const HASH_KEY        = '_b_slider_template_image_hash';
	const LEGACY_HASH_KEY = '_bsb_templates_image_hash';

	// Image types a template picture may be saved as, by the type read from the downloaded file.
	const MIMES = [
		'image/jpeg' => 'jpg',
		'image/png'  => 'png',
		'image/gif'  => 'gif',
		'image/webp' => 'webp',
	];

	// The hosts of the pictures, videos and icons in the template catalog. Everything else stays as it is.
	const BPLUGINS_HOSTS = [ 'templates.bplugins.com', 'b-slider.bplugins.com' ];

	// Every host whose files the importer copies to the Media Library.
	const IMPORT_HOSTS = [ 'templates.bplugins.com', 'b-slider.bplugins.com', 'images.unsplash.com', 'assets.mixkit.co', 'api.iconify.design' ];

	// Largest icon accepted from Iconify, in bytes.
	const MAX_SVG_BYTES = 102400;

	// The SVG elements and attributes an imported icon keeps; every other part of the file is dropped.
	const SVG_TAGS = [ 'svg', 'g', 'path', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'rect' ];

	const SVG_ATTRS = [ 'width', 'height', 'viewBox', 'fill', 'fill-opacity', 'fill-rule', 'clip-rule', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit', 'stroke-dasharray', 'stroke-dashoffset', 'stroke-opacity', 'opacity', 'color', 'transform', 'd', 'cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'points' ];

	/**
	 * The shared instance.
	 *
	 * @var Image|null
	 */
	private static $instance = null;

	/**
	 * Imports the template's pictures, videos and icons and points the markup to them.
	 *
	 * Returns a WP_Error when the template has too many files or one cannot be imported, so nothing is left on the template's hosts.
	 *
	 * @param mixed $content The post content.
	 * @return string|\WP_Error
	 */
	public function maybe_import_images( $content ) {
		preg_match_all( '#\bhttps?://[^,\s()<>]+(?:\([\w\d]+\)|([^,[:punct:]\s]|/))#', $content, $match );

		$all_links = array_unique( $match[0] );

		if ( empty( $all_links ) ) {
			return $content;
		}

		$link_mapping	= array();
		$image_links	= array();

		foreach ( $all_links as $link ) {
			if ( $this->is_valid_image( $link ) ) {
				$image_links[] = $link;
			}
		}

		// The same file written with &amp; and with \u0026 counts once.
		$files = array_unique( array_map( [ $this, 'source_url' ], array_map( [ $this, 'full_size_url' ], $image_links ) ) );

		if ( count( $files ) > self::MAX_IMAGES ) {
			return new \WP_Error(
				'b_slider_too_many_files',
				/* translators: %d: the largest number of pictures, videos and icons in one template. */
				sprintf( __( 'This template has more than %d pictures, videos and icons, so it cannot be imported.', 'b-slider' ), self::MAX_IMAGES )
			);
		}

		foreach ( $image_links as $image_url ) {
			$image = array(
				// A resized copy (photo-300x200.jpg) is imported from its full-size file.
				'url'	=> $this->source_url( $this->full_size_url( $image_url ) ),
				'id'	=> 0,
			);
			$downloaded_image = $this->import( $image );

			if ( is_wp_error( $downloaded_image ) ) {
				return $downloaded_image;
			}

			$link_mapping[ $image_url ] = $downloaded_image['url'];
		}

		foreach ( $link_mapping as $old_url => $new_url ) {
			$old_url = (string) $old_url;
			$content = str_replace( $old_url, $new_url, $content );

			$old_url = str_replace( '/', '/\\', $old_url );
			$new_url = str_replace( '/', '/\\', $new_url );
			$content = str_replace( $old_url, $new_url, $content );
		}
		return $content;
	}

	/**
	 * An attachment imported earlier from the same image.
	 *
	 * @param mixed $attachment The image URL and ID.
	 */
	private function get_saved_image( $attachment ) {

		global $wpdb;

		// New imports are marked with the prefixed key; pictures that earlier versions imported still carry the old one.
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Runs once per image on import; no core API finds an attachment by this meta.
		$post_id = $wpdb->get_var( $wpdb->prepare( 'SELECT `post_id` FROM `' . $wpdb->postmeta . '` WHERE `meta_key` IN ( %s, %s ) AND `meta_value` = %s LIMIT 1;', self::HASH_KEY, self::LEGACY_HASH_KEY, $this->get_hash_image( $attachment['url'] ) ) );

		// Icons share file names across colours and sizes, so they are found by their URL only.
		if ( empty( $post_id ) && 'icon' !== $this->kind( $attachment['url'] ) ) {
			$filename = basename( (string) wp_parse_url( $attachment['url'], PHP_URL_PATH ) );
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Runs once per image on import; no core API finds an attachment by file name.
			$post_id = $wpdb->get_var( $wpdb->prepare( "SELECT post_id FROM {$wpdb->postmeta} WHERE meta_key = '_wp_attached_file' AND meta_value LIKE %s", '%/' . $wpdb->esc_like( $filename ) . '%' ) );
		}

		if ( $post_id ) {
			$new_attachment = array(
				'id'	=> $post_id,
				'url'	=> wp_get_attachment_url( $post_id ),
			);

			return array(
				'status'		=> true,
				'attachment'	=> $new_attachment,
			);
		}

		return array(
			'status'		=> false,
			'attachment'	=> $attachment,
		);
	}

	/**
	 * Imports one picture, video or icon to the Media Library.
	 *
	 * @param mixed $attachment The file URL and ID.
	 * @return array|\WP_Error The imported file's URL and ID.
	 */
	public function import( $attachment ) {

		$saved_image = $this->get_saved_image( $attachment );

		if ( $saved_image['status'] ) {
			return $saved_image['attachment'];
		}

		$filename = sanitize_file_name( basename( (string) wp_parse_url( $attachment['url'], PHP_URL_PATH ) ) );

		// admin-ajax has these loaded already; anywhere else they are loaded once here.
		if ( ! function_exists( 'media_handle_sideload' ) ) {
			require_once ABSPATH . 'wp-admin/includes/file.php';
			require_once ABSPATH . 'wp-admin/includes/media.php';
			require_once ABSPATH . 'wp-admin/includes/image.php';
		}

		// download_url() takes no request args; this keeps the site's address out of the User-Agent.
		$userAgent = function ( $args ) {
			$args['user-agent'] = 'bSlider/' . B_SLIDER_PLUGIN_VERSION;
			return $args;
		};

		$kind = $this->kind( $attachment['url'] );

		add_filter( 'http_request_args', $userAgent );
		$tmp = download_url( $attachment['url'], 'video' === $kind ? 120 : 30 );
		remove_filter( 'http_request_args', $userAgent );

		if ( is_wp_error( $tmp ) ) {
			return $this->failed();
		}

		if ( 'video' === $kind ) {
			// An MP4 file starts with an "ftyp" box; anything else is refused.
			$check = wp_check_filetype_and_ext( $tmp, $filename, [ 'mp4' => 'video/mp4' ] );
			$head  = (string) file_get_contents( $tmp, false, null, 0, 12 ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- Reads the first bytes of a local temporary file.

			if ( 'video/mp4' !== $check['type'] || 'ftyp' !== substr( $head, 4, 4 ) ) {
				wp_delete_file( $tmp );
				return $this->failed();
			}
		} elseif ( 'icon' === $kind ) {
			// The icon is rebuilt from a short list of drawing elements, so no script, link or style from the file is kept.
			$svg = $this->clean_svg( (string) file_get_contents( $tmp ) ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- Reads a local temporary file.

			if ( '' === $svg || false === file_put_contents( $tmp, $svg ) ) { // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_file_put_contents -- Rewrites a local temporary file.
				wp_delete_file( $tmp );
				return $this->failed();
			}

			$filename = sanitize_file_name( basename( (string) wp_parse_url( $attachment['url'], PHP_URL_PATH ), '.svg' ) . '-' . substr( $this->get_hash_image( $attachment['url'] ), 0, 8 ) . '.svg' );
		} elseif ( ! preg_match( '/\.(jpe?g|png|gif|webp)$/i', $filename ) ) {
			// Unsplash URLs have no file extension: name the file by the image type read from its content, and refuse it if it is not an image.
			$ext = self::MIMES[ (string) wp_get_image_mime( $tmp ) ] ?? '';

			if ( ! $ext ) {
				wp_delete_file( $tmp );
				return $this->failed();
			}

			$filename .= '.' . $ext;
		}

		// WordPress does not take SVG uploads; this allows it only for the icon cleaned above, only during this call.
		$allowSvg = function ( $mimes ) {
			$mimes['svg'] = 'image/svg+xml';
			return $mimes;
		};

		if ( 'icon' === $kind ) {
			add_filter( 'upload_mimes', $allowSvg );
		}

		$post_id = media_handle_sideload(
			array(
				'name'     => $filename,
				'tmp_name' => $tmp,
			),
			0
		);

		if ( 'icon' === $kind ) {
			remove_filter( 'upload_mimes', $allowSvg );
		}

		if ( is_wp_error( $post_id ) ) {
			wp_delete_file( $tmp );
			return $this->failed();
		}

		update_post_meta( $post_id, self::HASH_KEY, $this->get_hash_image( $attachment['url'] ) );

		$new_attachment = array(
			'id'	=> $post_id,
			'url'	=> wp_get_attachment_url( $post_id ),
		);

		return $new_attachment;
	}

	/**
	 * The error returned when a file cannot be downloaded or is not what its URL says.
	 */
	private function failed() {
		return new \WP_Error( 'b_slider_import_failed', __( 'A picture, video or icon of this template could not be imported. Please try again.', 'b-slider' ) );
	}

	/**
	 * What a template URL points to: a video, an icon or a picture.
	 *
	 * @param string $link The URL.
	 */
	private function kind( $link ) {
		$host = strtolower( (string) wp_parse_url( $link, PHP_URL_HOST ) );

		if ( 'assets.mixkit.co' === $host ) {
			return 'video';
		}

		return 'api.iconify.design' === $host ? 'icon' : 'image';
	}

	/**
	 * The full-size file of a resized copy on the bPlugins hosts (photo-300x200.jpg becomes photo.jpg).
	 *
	 * @param string $link The URL.
	 */
	private function full_size_url( $link ) {
		if ( ! in_array( strtolower( (string) wp_parse_url( $link, PHP_URL_HOST ) ), self::BPLUGINS_HOSTS, true ) ) {
			return $link;
		}

		return (string) preg_replace( '/-\d+x\d+(\.(?:jpe?g|png|gif|webp))$/i', '$1', $link );
	}

	/**
	 * An icon rebuilt from its drawing elements only, or '' if the file is not a plain SVG icon.
	 *
	 * @param string $svg The downloaded file.
	 */
	private function clean_svg( $svg ) {
		if ( '' === $svg || strlen( $svg ) > self::MAX_SVG_BYTES || ! class_exists( 'DOMDocument' ) || false !== stripos( $svg, '<!DOCTYPE' ) ) {
			return '';
		}

		$previous = libxml_use_internal_errors( true );
		$doc      = new \DOMDocument();
		$loaded   = $doc->loadXML( $svg, LIBXML_NONET );
		libxml_clear_errors();
		libxml_use_internal_errors( $previous );

		if ( ! $loaded || ! $doc->documentElement || 'svg' !== $doc->documentElement->localName ) {
			return '';
		}

		return $this->svg_element( $doc->documentElement );
	}

	/**
	 * One SVG element with its allowed attributes and children.
	 *
	 * @param \DOMElement $element The element.
	 */
	private function svg_element( \DOMElement $element ) {
		$tag = $element->localName;

		if ( ! in_array( $tag, self::SVG_TAGS, true ) ) {
			return '';
		}

		$out = '<' . $tag . ( 'svg' === $tag ? ' xmlns="http://www.w3.org/2000/svg"' : '' );

		foreach ( $element->attributes as $attribute ) {
			$value = (string) $attribute->value;

			if ( ! in_array( $attribute->name, self::SVG_ATTRS, true ) || preg_match( '/url\s*\(|script|[<>&"]/i', $value ) ) {
				continue;
			}

			$out .= ' ' . $attribute->name . '="' . esc_attr( $value ) . '"';
		}

		$out .= '>';

		foreach ( $element->childNodes as $child ) {
			if ( $child instanceof \DOMElement ) {
				$out .= $this->svg_element( $child );
			}
		}

		return $out . '</' . $tag . '>';
	}

	/**
	 * The same picture is written with &amp; in HTML and \u0026 in block attributes; both download one URL.
	 *
	 * @param mixed $link The URL.
	 */
	private function source_url( $link ) {
		return str_replace( [ '&amp;', '\u0026' ], '&', $link );
	}

	/**
	 * The hash that identifies an image URL.
	 *
	 * @param mixed $attachment_url The image URL.
	 */
	public function get_hash_image( $attachment_url ) {
		return sha1( $attachment_url );
	}

	/**
	 * The shared instance.
	 */
	public static function instance() {
		if ( null === self::$instance ) {
			self::$instance = new self();
		}
		return self::$instance;
	}

	/**
	 * Whether a URL is a template picture, video or icon that is imported.
	 *
	 * @param string $link The URL.
	 */
	public function is_valid_image( $link = '' ) {
		$host   = strtolower( (string) wp_parse_url( $link, PHP_URL_HOST ) );
		$path   = (string) wp_parse_url( $link, PHP_URL_PATH );
		$secure = 'https' === wp_parse_url( $link, PHP_URL_SCHEME );

		// The free Mixkit clips some templates play, so visitors never load them from Mixkit.
		if ( 'assets.mixkit.co' === $host ) {
			return $secure && (bool) preg_match( '#^/videos/\d+/\d+-\d+\.mp4$#', $path );
		}

		// Iconify icons some templates show; each colour and size is its own file.
		if ( 'api.iconify.design' === $host ) {
			return $secure && (bool) preg_match( '#^/[a-z0-9-]+/[a-z0-9-]+\.svg$#', $path );
		}

		// Unsplash photos used in templates are imported too, so visitors never load them from Unsplash.
		if ( 'images.unsplash.com' === $host ) {
			return 'https' === wp_parse_url( $link, PHP_URL_SCHEME ) && (bool) preg_match( '#^/photo-[\w-]+$#', $path );
		}

		// The other template images are hosted on these two bPlugins sites (see the readme's Template Library entry).
		if ( ! in_array( $host, self::BPLUGINS_HOSTS, true ) ) {
			return false;
		}

		return (bool) preg_match( '/\.(jpe?g|png|gif|webp)$/i', $path );
	}
}
