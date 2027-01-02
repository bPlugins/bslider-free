<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

// Runs when bSlider is deleted from the Plugins screen.
if ( ! defined( 'WP_UNINSTALL_PLUGIN' ) ) {
	exit;
}

// bSlider Pro uses the same sliders and settings. While it is installed, active or not, everything stays.
// Pro shares this plugin's text domain, so a renamed Pro folder is found too.
if ( ! function_exists( 'get_plugins' ) ) {
	require_once ABSPATH . 'wp-admin/includes/plugin.php';
}
// This copy is told apart by its folder: when several plugins are deleted together, WP_UNINSTALL_PLUGIN keeps naming the first of them.
$b_slider_folder = dirname( plugin_basename( __FILE__ ) );
foreach ( get_plugins() as $b_slider_file => $b_slider_data ) {
	if ( dirname( $b_slider_file ) !== $b_slider_folder && 'b-slider' === ( $b_slider_data['TextDomain'] ?? '' ) ) {
		return;
	}
}

global $wpdb;

// On a network every site has its own sliders and its own setting, so each one is asked.
$b_slider_sites   = is_multisite() ? get_sites(
	[
		'fields' => 'ids',
		'number' => 0,
	]
) : [ get_current_blog_id() ];
$b_slider_cleaned = 0;

foreach ( $b_slider_sites as $b_slider_site ) {
	if ( is_multisite() ) {
		switch_to_blog( $b_slider_site );
	}

	// Nothing is deleted unless an administrator of the site turned on "Delete data on uninstall" (Help & Demos → Settings).
	$b_slider_options = get_option( 'b_slider_options', [] );
	if ( ! is_array( $b_slider_options ) || empty( $b_slider_options['delete_data_on_uninstall'] ) ) {
		if ( is_multisite() ) {
			restore_current_blog();
		}
		continue;
	}

	// The sliders (the `bsb` post type), in every status, with their meta and revisions.
	$b_slider_ids = get_posts(
		[
			'post_type'      => 'bsb',
			'posts_per_page' => -1,
			'fields'         => 'ids',
			'post_status'    => array_keys( get_post_stati() ),
		]
	);
	foreach ( $b_slider_ids as $b_slider_id ) {
		wp_delete_post( $b_slider_id, true );
	}

	// The mark on pictures the Template Library imported; the pictures stay in the Media Library.
	delete_post_meta_by_key( '_bsb_templates_image_hash' );
	delete_post_meta_by_key( '_b_slider_template_image_hash' );
	// The same mark on photos the Stock Images tab imported.
	delete_post_meta_by_key( '_b_slider_openverse_id' );
	delete_post_meta_by_key( '_b_slider_pixabay_id' );
	delete_post_meta_by_key( '_b_slider_unsplash_id' );

	delete_option( 'b_slider_google_fonts' );
	delete_option( 'b_slider_google_fonts_notice' );
	// The Template Library's and Stock Images' connections, and this setting.
	delete_option( 'b_slider_options' );
	delete_option( 'b_slider_db_version' );
	delete_option( 'b_slider_rewrite_version' );
	// The same settings under the names 2.5.0 used.
	delete_option( 'bsb_google_fonts' );
	delete_option( 'bsb_google_fonts_notice' );
	delete_option( 'bsb_options' );
	// Left by the usage-data opt-in that earlier versions had.
	delete_option( 'b-slider-opt_in' );
	delete_option( 'b-slider-marketing-allowed' );
	delete_option( 'b-slider-redirect' );

	// The shared list of Template Library favorites that earlier versions kept.
	delete_option( 'bsbFavoritesTemplates' );

	// Create with AI's per-user rate limit (each one expires after ten minutes anyway), under its current name and the one 2.5.0 used.
	foreach ( [ 'b_slider_ai_rate_', 'bsb_ai_rate_' ] as $b_slider_rate_prefix ) {
		$wpdb->query( $wpdb->prepare( "DELETE FROM {$wpdb->options} WHERE option_name LIKE %s OR option_name LIKE %s", $wpdb->esc_like( '_transient_' . $b_slider_rate_prefix ) . '%', $wpdb->esc_like( '_transient_timeout_' . $b_slider_rate_prefix ) . '%' ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery -- one-time cleanup on uninstall; transient names carry the user ID, so there is no API to list them.
	}

	++$b_slider_cleaned;

	if ( is_multisite() ) {
		restore_current_blog();
	}
}

// Users are shared by all sites of a network, so what is stored with them goes only when no site keeps its data.
if ( count( $b_slider_sites ) === $b_slider_cleaned ) {
	// Left by the Black Friday banner that earlier versions had, and by the Google Fonts notice.
	delete_metadata( 'user', 0, 'bsb_bfcm_2026_dismissed', '', true );
	delete_metadata( 'user', 0, 'b_slider_google_fonts_notice_dismissed', '', true );
	delete_metadata( 'user', 0, 'bsb_google_fonts_notice_dismissed', '', true );
	// Each user's own Template Library favorites.
	delete_metadata( 'user', 0, 'b_slider_favorite_templates', '', true );
	delete_metadata( 'user', 0, 'bsb_favorite_templates', '', true );
}
