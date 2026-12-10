<?php
if ( ! defined( 'ABSPATH' ) ) exit;

// Runs when bSlider is deleted from the Plugins screen. Sliders (the `bsb` posts) are the site's content and stay.
if ( ! defined( 'WP_UNINSTALL_PLUGIN' ) ) exit;

delete_option( 'b_slider_google_fonts' );
delete_option( 'b_slider_google_fonts_notice' );
// The Template Library's and Stock Images' connections.
delete_option( 'b_slider_options' );
delete_option( 'b_slider_db_version' );
// The same settings under the names 2.5.0 used.
delete_option( 'bsb_google_fonts' );
delete_option( 'bsb_google_fonts_notice' );
delete_option( 'bsb_options' );
// Left by the usage-data opt-in that earlier versions had.
delete_option( 'b-slider-opt_in' );
delete_option( 'b-slider-marketing-allowed' );
delete_option( 'b-slider-redirect' );

// Left by the Black Friday banner that earlier versions had.
delete_metadata( 'user', 0, 'bsb_bfcm_2026_dismissed', '', true );
delete_metadata( 'user', 0, 'b_slider_google_fonts_notice_dismissed', '', true );
delete_metadata( 'user', 0, 'bsb_google_fonts_notice_dismissed', '', true );

// The Template Library's favorites: each user's own, and the shared list earlier versions kept.
// bSlider Pro still uses that shared list, so it stays while Pro is installed.
if ( ! file_exists( WP_PLUGIN_DIR . '/b-slider-pro/b-slider.php' ) ) {
	delete_option( 'bsbFavoritesTemplates' );
}
delete_metadata( 'user', 0, 'b_slider_favorite_templates', '', true );
delete_metadata( 'user', 0, 'bsb_favorite_templates', '', true );

// Create with AI's per-user rate limit (each one expires after ten minutes anyway), under its current name and the one 2.4.0 used.
global $wpdb;
foreach ( [ 'b_slider_ai_rate_', 'bsb_ai_rate_' ] as $b_slider_rate_prefix ) {
	$wpdb->query( $wpdb->prepare( "DELETE FROM {$wpdb->options} WHERE option_name LIKE %s OR option_name LIKE %s", $wpdb->esc_like( '_transient_' . $b_slider_rate_prefix ) . '%', $wpdb->esc_like( '_transient_timeout_' . $b_slider_rate_prefix ) . '%' ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery -- one-time cleanup on uninstall; transient names carry the user ID, so there is no API to list them.
}
