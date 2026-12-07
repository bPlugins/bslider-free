<?php
if ( ! defined( 'ABSPATH' ) ) exit;

// Runs when bSlider is deleted from the Plugins screen. Sliders (the `bsb` posts) are the site's content and stay.
if ( ! defined( 'WP_UNINSTALL_PLUGIN' ) ) exit;

delete_option( 'bsb_google_fonts' );
delete_option( 'bsb_google_fonts_notice' );
// The Template Library's and Stock Images' connections.
delete_option( 'bsb_options' );
// Left by the usage-data opt-in that earlier versions had.
delete_option( 'b-slider-opt_in' );
delete_option( 'b-slider-marketing-allowed' );
delete_option( 'b-slider-redirect' );

// Left by the Black Friday banner that earlier versions had.
delete_metadata( 'user', 0, 'bsb_bfcm_2026_dismissed', '', true );
delete_metadata( 'user', 0, 'bsb_google_fonts_notice_dismissed', '', true );
