<?php
/**
 * Plugin Name: bSlider – Build Sliders That Bring Your Content to Life
 * Plugin URI: https://bplugins.com/products/b-slider/
 * Description: Build image, post, WooCommerce, video and block-built sliders with a block or a shortcode.
 * Version: 2.5.10
 * Requires at least: 6.6
 * Requires PHP: 7.4
 * Author: bPlugins
 * Author URI: https://bplugins.com
 * License: GPLv2 or later
 * License URI: http://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain: b-slider
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;}

	// bSlider Pro is a separate plugin that loads before this one and has everything this one has.
	// While Pro is loaded, this plugin stays active but stands aside, so the two never clash.
if ( function_exists( 'b_slider_fs' ) ) {
	return;
}

	// Tells bSlider Pro (2.4.1 and newer) that this version stands aside, so Pro leaves it active.
	define( 'B_SLIDER_YIELDS_TO_PRO', true );

	define( 'B_SLIDER_PLUGIN_VERSION', '2.5.10' );
	define( 'B_SLIDER_DIR', plugin_dir_url( __FILE__ ) );
	define( 'B_SLIDER_DIR_PATH', plugin_dir_path( __FILE__ ) );
	define( 'B_SLIDER_ASSETS_DIR', plugin_dir_url( __FILE__ ) . 'assets/' );

	define( 'B_SLIDER_JSON_IN_HTML', JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT );

	// bSlider Pro looks for this function to tell that the free plugin is loaded. It does nothing else.
	// The check stays: PHP declares a top-level function when the file is compiled, before the return above runs,
	// so without it activating this plugin while Pro is active stops with "Cannot redeclare b_slider_fs()".
if ( ! function_exists( 'b_slider_fs' ) ) {
	/**
	 * Tells bSlider Pro that the free plugin is loaded, so the two never run together.
	 */
	function b_slider_fs() {
		return null;
	}
}

	require_once plugin_dir_path( __FILE__ ) . '/includes/Posts.php';
	require_once plugin_dir_path( __FILE__ ) . '/includes/SlidersRestController.php';
	require_once plugin_dir_path( __FILE__ ) . '/includes/PostsAjax.php';
	require_once plugin_dir_path( __FILE__ ) . '/includes/AcfFields.php';
	require_once plugin_dir_path( __FILE__ ) . '/includes/AiSlides.php';
	require_once plugin_dir_path( __FILE__ ) . '/includes/StockImporter.php';
	require_once plugin_dir_path( __FILE__ ) . '/includes/GoogleFonts.php';
	require_once plugin_dir_path( __FILE__ ) . '/includes/Migration.php';

	// The editor's Template Library modal: AJAX proxy to templates.bplugins.com.
	require_once plugin_dir_path( __FILE__ ) . '/includes/Templates/Templates.php';

	// The main class. It is in its own file so that it is only declared when bSlider Pro is not loaded (see the file).
	require_once plugin_dir_path( __FILE__ ) . '/includes/Plugin.php';

	B_Slider::get_instance();
