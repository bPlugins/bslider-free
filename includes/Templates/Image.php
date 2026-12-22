<?php

namespace B_SLIDER\Templates;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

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

	private static $instance = null;

	public function maybe_import_images( $content ) {
		preg_match_all( '#\bhttps?://[^,\s()<>]+(?:\([\w\d]+\)|([^,[:punct:]\s]|/))#', $content, $match );

		$all_links = array_unique( $match[0] );

		if ( empty( $all_links ) ) {
			return $content;
		}

		$link_mapping	= array();
		$image_links	= array();

		foreach ( $all_links as $key => $link ) {
			if ( $this->is_valid_image( $link ) ) {

				if (
					false === strpos( $link, '-150x' ) &&
					false === strpos( $link, '-300x' ) &&
					false === strpos( $link, '-1024x' )
				) {
					$image_links[] = $link;
				}
			}
		}

		if ( ! empty( $image_links ) ) {
			foreach ( array_slice( $image_links, 0, self::MAX_IMAGES ) as $key => $image_url ) {
				$image = array(
					'url'	=> $this->source_url( $image_url ),
					'id'	=> 0,
				);
				$downloaded_image = $this->import( $image );

				$link_mapping[ $image_url ] = $downloaded_image['url'];
			}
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

	private function get_saved_image( $attachment ) {

		global $wpdb;

		// New imports are marked with the prefixed key; pictures that earlier versions imported still carry the old one.
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Runs once per image on import; no core API finds an attachment by this meta.
		$post_id = $wpdb->get_var( $wpdb->prepare( 'SELECT `post_id` FROM `' . $wpdb->postmeta . '` WHERE `meta_key` IN ( %s, %s ) AND `meta_value` = %s LIMIT 1;', self::HASH_KEY, self::LEGACY_HASH_KEY, $this->get_hash_image( $attachment['url'] ) ) );

		if ( empty( $post_id ) ) {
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

		add_filter( 'http_request_args', $userAgent );
		$tmp = download_url( $attachment['url'], 30 );
		remove_filter( 'http_request_args', $userAgent );

		if ( is_wp_error( $tmp ) ) {
			return $attachment;
		}

		// Unsplash URLs have no file extension: name the file by the image type read from its content, and keep the URL if it is not an image.
		if ( ! preg_match( '/\.(jpe?g|png|gif|webp)$/i', $filename ) ) {
			$ext = self::MIMES[ (string) wp_get_image_mime( $tmp ) ] ?? '';

			if ( ! $ext ) {
				wp_delete_file( $tmp );
				return $attachment;
			}

			$filename .= '.' . $ext;
		}

		$post_id = media_handle_sideload(
			array(
				'name'     => $filename,
				'tmp_name' => $tmp,
			),
			0
		);

		if ( is_wp_error( $post_id ) ) {
			wp_delete_file( $tmp );
			return $attachment;
		}

		update_post_meta( $post_id, self::HASH_KEY, $this->get_hash_image( $attachment['url'] ) );

		$new_attachment = array(
			'id'	=> $post_id,
			'url'	=> wp_get_attachment_url( $post_id ),
		);

		return $new_attachment;
	}

	// The same picture is written with &amp; in HTML and \u0026 in block attributes; both download one URL.
	private function source_url( $link ) {
		return str_replace( [ '&amp;', '\u0026' ], '&', $link );
	}

	public function get_hash_image( $attachment_url ) {
		return sha1( $attachment_url );
	}

	public static function instance() {
		if ( null === self::$instance ) {
			self::$instance = new self();
		}
		return self::$instance;
	}

	public function is_valid_image( $link = '' ) {
		$host = strtolower( (string) wp_parse_url( $link, PHP_URL_HOST ) );
		$path = (string) wp_parse_url( $link, PHP_URL_PATH );

		// Unsplash photos used in templates are imported too, so visitors never load them from Unsplash.
		if ( 'images.unsplash.com' === $host ) {
			return 'https' === wp_parse_url( $link, PHP_URL_SCHEME ) && (bool) preg_match( '#^/photo-[\w-]+$#', $path );
		}

		// The other template images are hosted on these two bPlugins sites (see the readme's Template Library entry).
		if ( ! in_array( $host, [ 'templates.bplugins.com', 'b-slider.bplugins.com' ], true ) ) {
			return false;
		}

		return (bool) preg_match( '/\.(jpe?g|png|gif)$/i', $path );
	}
}
