<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * The main plugin class. It lives in its own file, loaded by b-slider.php after the check for bSlider Pro:
 * PHP declares a class in the main file as soon as that file is compiled, and with OPcache that clashes with
 * Pro's B_Slider when both plugins are active ("Cannot declare class B_Slider").
 */
class B_Slider {

	/**
	 * The single instance of the plugin class.
	 *
	 * @var B_Slider|null
	 */
	private static $instance;

	/**
	 * Loads the classes and registers the hooks.
	 */
	private function __construct() {

		$this->load_classes();
		add_action( 'enqueue_block_assets', [ $this, 'enqueueBlockAssets' ] );
		add_action( 'admin_enqueue_scripts', [ $this, 'adminEnqueueScripts' ] );
		add_action( 'enqueue_block_editor_assets', [ $this, 'enqueueTemplateLibrary' ] );
		add_action( 'enqueue_block_editor_assets', [ $this, 'editorAdminUrl' ] );
		add_action( 'init', [ $this, 'onInit' ] );
		add_filter( 'plugin_action_links', [ $this, 'plugin_action_links' ], 10, 2 );
		add_filter( 'plugin_row_meta', array( $this, 'insert_plugin_row_meta' ), 10, 2 );
		add_filter( 'register_block_type_args', [ $this, 'registerBlockTypeArgs' ], 10, 2 );
		add_filter( 'safe_style_css', [ $this, 'allowLayerStyles' ] );
		add_filter( 'safecss_filter_attr_allow_css', [ $this, 'allowColorFunctions' ], 10, 2 );
	}

	/**
	 * The single instance of the plugin class.
	 */
	public static function get_instance() {
		if ( self::$instance ) {
			return self::$instance;
		}

		self::$instance = new self();
		return self::$instance;
	}

	/**
	 * Loads the classes that are started from here.
	 */
	public function load_classes() {
		require_once B_SLIDER_DIR_PATH . 'includes/admin-menu.php';
		require_once B_SLIDER_DIR_PATH . 'includes/custom-post.php';
		new B_SLIDER\CustomPost();
	}

	/**
	 * Adds the Dashboard link to the plugin row.
	 *
	 * @param mixed $links The links.
	 * @param mixed $file  The plugin file.
	 */
	public function plugin_action_links( $links, $file ) {

		if ( plugin_basename( B_SLIDER_DIR_PATH . 'b-slider.php' ) === $file ) {

			$dashboardLink = admin_url( 'edit.php?post_type=bsb&page=b-slider' );

			$links['go_pro'] = sprintf( '<a href="%s" target="_blank" rel="noopener noreferrer">%s</a>', esc_url( 'https://bplugins.com/products/b-slider/pricing' ), esc_html__( 'Go Pro', 'b-slider' ) );

			$links['dashboard'] = sprintf( '<a href="%s">%s</a>', esc_url( $dashboardLink ), esc_html__( 'Dashboard', 'b-slider' ) );
		}

		return $links;
	}

	/**
	 * Adds the Docs and Support links to the plugin row.
	 *
	 * @param mixed $links The links.
	 * @param mixed $file  The plugin file.
	 */
	public function insert_plugin_row_meta( $links, $file ) {

		$demosLine = admin_url( 'edit.php?post_type=bsb&page=b-slider#/demos' );

		if ( plugin_basename( B_SLIDER_DIR_PATH . 'b-slider.php' ) === $file ) {
			$links[] = sprintf( '<a href="%s" target="_blank" rel="noopener noreferrer">%s</a>', esc_url( 'https://bplugins.com/docs/b-slider/' ), esc_html__( 'Docs & FAQs', 'b-slider' ) );

			$links[] = sprintf( '<a href="%s">%s</a>', esc_url( $demosLine ), esc_html__( 'Demos', 'b-slider' ) );
		}
		return $links;
	}

	/**
	 * Registers the scripts and styles the block uses.
	 */
	public function enqueueBlockAssets() {
		wp_register_style( 'b-slider-bootstrap', B_SLIDER_ASSETS_DIR . 'css/bootstrap.min.css', [], B_SLIDER_PLUGIN_VERSION );
		wp_register_style( 'b-slider-plyr-style', B_SLIDER_ASSETS_DIR . 'css/plyr.min.css', [], B_SLIDER_PLUGIN_VERSION );

		// Bootstrap's Carousel only (src/bootstrap-carousel.js): the Default layout uses nothing else from Bootstrap.
		wp_register_script( 'b-slider-bootstrap', B_SLIDER_DIR . 'build/bootstrap-carousel.js', [], B_SLIDER_PLUGIN_VERSION, true );
		wp_register_script( 'b-slider-plyr-script', B_SLIDER_ASSETS_DIR . 'js/plyr.min.js', [], B_SLIDER_PLUGIN_VERSION, true );
		// The plugin's assets/ folder for the scripts: Plyr's icons and blank video (not cdn.plyr.io) and the plugin's own pictures.
		wp_add_inline_script( 'b-slider-plyr-script', 'window.bSliderAssetsUrl = ' . wp_json_encode( B_SLIDER_ASSETS_DIR ) . ';', 'before' );
	}

	/**
	 * The editor builds its admin links (Pricing, Settings → Connectors) from admin_url(), so they also work when
	 * WordPress is in a subfolder or wp-admin is moved.
	 */
	public function editorAdminUrl() {
		foreach ( [ 'bsb/slider', 'bsb/slide' ] as $block ) {
			$handle = generate_block_asset_handle( $block, 'editorScript' );

			if ( wp_script_is( $handle, 'registered' ) ) {
				wp_add_inline_script( $handle, 'window.bSliderAdminUrl = ' . wp_json_encode( admin_url() ) . ';', 'before' );
			}
		}
	}

	/**
	 * Loads the Template Library in the block editor.
	 */
	public function enqueueTemplateLibrary() {
		if ( ! current_user_can( 'edit_posts' ) ) {
			return;
		}

		$assetFile = B_SLIDER_DIR_PATH . 'build/template-library.asset.php';

		if ( ! file_exists( $assetFile ) ) {
			return;
		}

		$asset = require $assetFile;

		// In the header, not the footer — the same as the reference implementation. The block
		// editor prints its own scripts before the footer of the admin page is reached, and a
		// footer-bound script enqueued from `enqueue_block_editor_assets` can miss that pass
		// entirely: WordPress goes on reporting it as enqueued while the tag is never printed.
		wp_enqueue_script(
			'b-slider-template-library',
			B_SLIDER_DIR . 'build/template-library.js',
			array_merge( $asset['dependencies'], [ 'wp-util' ] ),
			$asset['version'],
			false
		);

		wp_enqueue_style(
			'b-slider-template-library',
			B_SLIDER_DIR . 'build/template-library.css',
			[],
			$asset['version']
		);

		wp_set_script_translations( 'b-slider-template-library', 'b-slider', B_SLIDER_DIR_PATH . 'languages' );

		// The AJAX nonce, and whether an administrator has connected the library (nothing is
		// requested from templates.bplugins.com before that). Pro templates are listed but cannot be imported (see Templates::templateImport()).
		wp_add_inline_script(
			'b-slider-template-library',
			'window.bSliderTemplateLibrary = ' . wp_json_encode(
				[
					'nonce'   => wp_create_nonce( 'b_slider_template' ),
					'consent' => [
						'granted'  => \B_SLIDER\Templates\Templates::has_consent(),
						'canGrant' => current_user_can( 'manage_options' ),
					],
				]
			) . ';',
			'before'
		);
	}

	/**
	 * Only the All Sliders list needs these: its Shortcode column has the copy button.
	 *
	 * @param mixed $hook The admin page hook.
	 */
	public function adminEnqueueScripts( $hook ) {
		$screen = get_current_screen();

		if ( 'edit.php' === $hook && $screen && 'edit-bsb' === $screen->id ) {
			wp_enqueue_style( 'b-slider-admin', B_SLIDER_ASSETS_DIR . 'css/admin.css', [], B_SLIDER_PLUGIN_VERSION );
			wp_enqueue_script( 'b-slider-admin', B_SLIDER_ASSETS_DIR . 'js/admin.js', [ 'wp-i18n' ], B_SLIDER_PLUGIN_VERSION, true );
			wp_set_script_translations( 'b-slider-admin', 'b-slider', B_SLIDER_DIR_PATH . 'languages' );
		}
	}

	/**
	 * Allows the CSS properties that slide layers save.
	 *
	 * @param mixed $properties The allowed CSS properties.
	 */
	public function allowLayerStyles( $properties ) {
		return array_merge( $properties, [ 'rotate', 'translate', 'box-sizing', 'inset' ] );
	}

	/**
	 * Allows see-through colours (rgba() and hsla() with plain numbers) and gradients of them in the styles of slides saved by users
	 * without unfiltered_html. WordPress drops them, which loses the slide's overlay and leaves an invalid block. The rest of the value
	 * passes the same check WordPress makes.
	 *
	 * @param bool   $allow Whether WordPress allows the CSS.
	 * @param string $css   The CSS without the functions that WordPress allows.
	 */
	public function allowColorFunctions( $allow, $css ) {
		if ( $allow || ! is_string( $css ) ) {
			return $allow;
		}

		$rest = preg_replace( '/\b(?:rgb|hsl)a?\([\d\s.,%\/]+\)/i', '', $css );
		$rest = preg_replace( '/\b(?:repeating-)?(?:linear|radial|conic)-gradient\([^()&=}\\\\]*\)/i', '', (string) $rest );

		return ! preg_match( '%[\\\\(&=}]|/\*%', $rest );
	}

	/**
	 * Adds the shared settings to the plugin's block types.
	 *
	 * @param mixed $args The query arguments.
	 * @param mixed $name The block name.
	 */
	public function registerBlockTypeArgs( $args, $name ) {
		$incapable = [ 'core/shortcode', 'core/html', 'core/freeform', 'core/missing' ];
		if ( in_array( $name, $incapable, true ) ) {
			return $args;
		}

		if ( ! isset( $args['attributes'] ) ) {
			$args['attributes'] = [];
		}
		$args['attributes']['bsbLayer'] = [
			'type'    => 'object',
			'default' => [],
		];
		return $args;
	}

	/**
	 * Registers the blocks.
	 */
	public function onInit() {
		register_block_type( B_SLIDER_DIR_PATH . 'build' );
		register_block_type( B_SLIDER_DIR_PATH . 'build/Blocks/Slide' );

		// Core registers block.json scripts without a translations path, so the local JSON files need this.
		$languages = B_SLIDER_DIR_PATH . 'languages';
		wp_set_script_translations( generate_block_asset_handle( 'bsb/slider', 'editorScript' ), 'b-slider', $languages );
		wp_set_script_translations( generate_block_asset_handle( 'bsb/slider', 'viewScript' ), 'b-slider', $languages );
		wp_set_script_translations( generate_block_asset_handle( 'bsb/slide', 'editorScript' ), 'b-slider', $languages );
	}
}
