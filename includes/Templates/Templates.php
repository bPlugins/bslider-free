<?php

namespace B_SLIDER\Templates;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

require_once B_SLIDER_DIR_PATH . '/includes/Templates/Image.php';

class Templates {

	const PLUGIN_SLUG = 'b-slider';

	const API = 'https://templates.bplugins.com/wp-json/gutenberg-templates/v1';

	const TIMEOUT = 8;

	// bSlider's settings array; the Template Library's connection is its `template_consent` key.
	const OPTIONS_KEY = 'b_slider_options';

	public function __construct() {
		add_action( 'wp_ajax_b_slider_template_consent', [ $this, 'templateConsent' ] );
		add_action( 'wp_ajax_b_slider_templates_main', [ $this, 'templatesMain' ] );
		add_action( 'wp_ajax_b_slider_templates', [ $this, 'templates' ] );
		add_action( 'wp_ajax_b_slider_template_import', [ $this, 'templateImport' ] );
		add_action( 'wp_ajax_b_slider_template_counts', [ $this, 'templateCounts' ] );
		add_action( 'wp_ajax_b_slider_template_favorites', [ $this, 'templateFavorites' ] );
	}

	private static function guard( $verified ) {
		if ( ! $verified ) {
			wp_send_json_error( 'Invalid Request' );
		}

		if ( ! current_user_can( 'edit_posts' ) ) {
			wp_send_json_error( 'Insufficient Permissions' );
		}
	}

	// Connected by an administrator from the library's Connect screen; a missing key means not connected.
	public static function has_consent() {
		return ! empty( ( (array) get_option( self::OPTIONS_KEY, [] ) )['template_consent'] );
	}

	// Connect (allow=1) or disconnect (allow=0). Administrators only.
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

	// Every request to the template server; WordPress's default User-Agent would send the site's address.
	public static function remoteGet( $url ) {
		return wp_safe_remote_get( $url, [
			'timeout'    => self::TIMEOUT,
			'user-agent' => 'bSlider/' . B_SLIDER_PLUGIN_VERSION,
		] );
	}

	// Nothing reaches the template server until the library is connected.
	private static function requireConsent() {
		if ( ! self::has_consent() ) {
			wp_send_json_error( __( 'The Template Library is not connected.', 'b-slider' ) );
		}
	}

	private static function type( $type ) {
		return 'pages' === $type ? 'pages' : 'patterns';
	}

	// The one message editors see when the template server fails; the server's own error text stays out of the editor.
	private static function unreachable() {
		return __( 'Something went wrong in the Template Library. Please try again.', 'b-slider' );
	}

	// One template of this plugin, read from the template server by its ID. The server has no single-template route, so the list is searched.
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
				return $item;
			}
		}

		return null;
	}

	// Templates built with bSlider Pro need that plugin; they are listed after the free ones.
	private static function isProTemplate( $item ) {
		return isset( $item->category ) && is_array( $item->category ) && in_array( 'pro', $item->category, true );
	}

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

			$body->{$typeFilter} = array_values( array_filter( $body->{$typeFilter}, function ( $cat ) use ( $mine ) {
				return 'pro' !== $cat->name && in_array( $cat->name, $mine, true );
			} ) );
		}

		wp_send_json_success( $body );
	}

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
			if ( isset( $pattern->category ) && is_array( $pattern->category ) ) {
				$categories = array_merge( $categories, $pattern->category );
			}
		}

		return array_unique( $categories );
	}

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
	 * A Pro template is listed with its thumbnail only. Its markup is not sent, and templateImport() refuses it.
	 */
	private static function freeFirst( $body, $pageNumber, $perPage ) {
		if ( ! $body || ! isset( $body->patterns ) || ! is_array( $body->patterns ) ) {
			return $body;
		}

		$free = [];
		$pro  = [];
		foreach ( $body->patterns as $item ) {
			if ( isset( $item->title ) ) {
				$item->title = html_entity_decode( $item->title, ENT_QUOTES, 'UTF-8' );
			}

			if ( self::isProTemplate( $item ) ) {
				$item->original_content = '';
				$pro[] = $item;
			} else {
				$free[] = $item;
			}
		}

		$body->count    = count( $body->patterns );
		$body->patterns = array_slice( array_merge( $free, $pro ), ( $pageNumber - 1 ) * $perPage, $perPage );

		return $body;
	}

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

		$content = isset( $template->original_content ) && is_string( $template->original_content ) ? $template->original_content : '';

		if ( '' === trim( $content ) ) {
			wp_send_json_error( self::unreachable() );
		}

		try {
			$data = current_user_can( 'upload_files' ) ? Image::instance()->maybe_import_images( $content ) : $content;

			wp_send_json_success( $data );
		} catch ( \Throwable $th ) {
			wp_send_json_error( self::unreachable() );
		}
	}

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
				wp_send_json_success( [
					'all'        => 0,
					'free'       => 0,
					'pro'        => 0,
					'categories' => [],
				] );
			}

			$counts = [
				'all'        => 0,
				'free'       => 0,
				'pro'        => 0,
				'categories' => [],
			];

			foreach ( $body->patterns as $template ) {
				$cats  = isset( $template->category ) && is_array( $template->category ) ? $template->category : [];
				$isPro = self::isProTemplate( $template );

				$counts['all']++;
				$counts[ $isPro ? 'pro' : 'free' ]++;

				foreach ( $cats as $cat ) {
					if ( 'free' === $cat || 'pro' === $cat ) {
						continue;
					}

					if ( ! isset( $counts['categories'][ $cat ] ) ) {
						$counts['categories'][ $cat ] = [ 'total' => 0, 'free' => 0, 'pro' => 0 ];
					}

					$counts['categories'][ $cat ]['total']++;
					$counts['categories'][ $cat ][ $isPro ? 'pro' : 'free' ]++;
				}
			}

			wp_send_json_success( $counts );
		} catch ( \Throwable $th ) {
			wp_send_json_error( self::unreachable() );
		}
	}

	// Each user's own favorites, in their user meta, so one editor cannot change another's.
	public function templateFavorites() {
		self::guard( check_ajax_referer( 'b_slider_template', '_wpnonce', false ) );

		$userId  = get_current_user_id();
		$metaKey = 'b_slider_favorite_templates';

		if ( isset( $_POST['favorites'] ) ) {
			// phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- a JSON string, and every decoded value is hard-cast through absint() below.
			$raw = json_decode( wp_unslash( $_POST['favorites'] ), true );

			$favorites = [
				'patterns' => array_values( array_unique( array_map( 'absint', (array) ( $raw['patterns'] ?? [] ) ) ) ),
				'pages'    => array_values( array_unique( array_map( 'absint', (array) ( $raw['pages'] ?? [] ) ) ) ),
			];

			update_user_meta( $userId, $metaKey, $favorites );
		}

		$favorites = \B_SLIDER\Migration::userMeta( $userId, $metaKey, 'bsb_favorite_templates' );

		// Until a user saves their own, they see the shared list that earlier versions kept in an option.
		if ( ! is_array( $favorites ) ) {
			$favorites = get_option( 'bsbFavoritesTemplates', [ 'patterns' => [], 'pages' => [] ] );
		}

		wp_send_json_success( $favorites );
	}
}

new Templates();
