<?php
/**
 * Plugin Name: bSlider – Build Sliders That Bring Your Content to Life
 * Plugin URI: https://bplugins.com/products/b-slider/
 * Description: Build image, post, WooCommerce, video and block-built sliders with a block or a shortcode.
 * Version: 2.5.2
 * Requires at least: 6.6
 * Requires PHP: 7.4
 * Author: bPlugins
 * Author URI: https://bplugins.com
 * License: GPLv2 or later
 * License URI: http://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain: b-slider
 */

    if (!defined('ABSPATH')) {exit;}

    // bSlider Pro is a separate plugin that loads before this one and has everything this one has.
    // While Pro is loaded, this plugin stays active but stands aside, so the two never clash.
    if ( function_exists( 'b_slider_fs' ) ) {
        return;
    }

    // Tells bSlider Pro (2.4.1 and newer) that this version stands aside, so Pro leaves it active.
    define( 'B_SLIDER_YIELDS_TO_PRO', true );

    define('B_SLIDER_PLUGIN_VERSION', '2.5.2');
    define('B_SLIDER_DIR', plugin_dir_url(__FILE__));
    define('B_SLIDER_DIR_PATH', plugin_dir_path(__FILE__));
    define('B_SLIDER_ASSETS_DIR', plugin_dir_url(__FILE__) . 'assets/');

    define( 'B_SLIDER_JSON_IN_HTML', JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT );

    // bSlider Pro looks for this function to tell that the free plugin is loaded. It does nothing else.
    if ( ! function_exists( 'b_slider_fs' ) ) {
        function b_slider_fs() {
            return null;
        }
    }

    require_once plugin_dir_path(__FILE__) . '/includes/Posts.php';
    require_once plugin_dir_path(__FILE__) . '/includes/PostsAjax.php';
    require_once plugin_dir_path(__FILE__) . '/includes/AcfFields.php';
    require_once plugin_dir_path(__FILE__) . '/includes/AiSlides.php';
    require_once plugin_dir_path(__FILE__) . '/includes/StockImporter.php';
    require_once plugin_dir_path(__FILE__) . '/includes/GoogleFonts.php';
    require_once plugin_dir_path(__FILE__) . '/includes/Migration.php';

    // The editor's Template Library modal: AJAX proxy to templates.bplugins.com.
    require_once plugin_dir_path(__FILE__) . '/includes/Templates/Templates.php';

    class B_Slider{

        private static $instance;

        private function __construct(){

            $this->load_classes();
            add_action('enqueue_block_assets', [$this, 'enqueueBlockAssets']);
            add_action('admin_enqueue_scripts', [$this, 'adminEnqueueScripts']);
            add_action('enqueue_block_editor_assets', [$this, 'enqueueTemplateLibrary']);
            add_action('enqueue_block_editor_assets', [$this, 'editorAdminUrl']);
            add_action('init', [$this, 'onInit']);
            add_filter( 'plugin_action_links', [$this, 'plugin_action_links'], 10, 2 );
            add_filter('plugin_row_meta', array($this, 'insert_plugin_row_meta'), 10, 2);
            add_filter( 'register_block_type_args', [$this, 'registerBlockTypeArgs'], 10, 2 );
            add_filter( 'safe_style_css', [$this, 'allowLayerStyles'] );
        }

        public static function get_instance() {
            if ( self::$instance ){
                return self::$instance;
            }

            self::$instance = new self();
            return self::$instance;
        }

        public function load_classes () {
            require_once plugin_dir_path(__FILE__) . '/includes/admin-menu.php';
            require_once plugin_dir_path(__FILE__) . '/includes/custom-post.php';
            new B_SLIDER\CustomPost();
        }

        public function plugin_action_links($links, $file) {
            
            if( plugin_basename( __FILE__ ) == $file ) {

                $dashboardLink = admin_url( 'edit.php?post_type=bsb&page=b-slider' );

                 
                $links['go_pro'] = sprintf( '<a href="%s" style="%s" target="_blank" rel="noopener noreferrer">%s</a>', esc_url( 'https://bplugins.com/products/b-slider/pricing' ), esc_attr( 'color:#f18500;font-weight:bold' ), esc_html__( 'Go Pro!', 'b-slider' ) );

                $links['dashboard'] = sprintf( '<a href="%s" style="%s">%s</a>', esc_url( $dashboardLink ), esc_attr( 'color:#f18500;font-weight:bold' ), esc_html__( 'Dashboard!', 'b-slider' ) );
            }
 
            return $links;
        }

        public function insert_plugin_row_meta($links, $file){

            $demosLine = admin_url( 'edit.php?post_type=bsb&page=b-slider#/demos' );

            if ( plugin_basename( __FILE__ ) === $file ) {
                $links[] = sprintf( '<a href="%s" target="_blank" rel="noopener noreferrer">%s</a>', esc_url( 'https://bplugins.com/docs/b-slider/' ), esc_html__( 'Docs & FAQs', 'b-slider' ) );

                $links[] = sprintf( '<a href="%s">%s</a>', esc_url( $demosLine ), esc_html__( 'Demos', 'b-slider' ) );
            }
            return $links;
        }

        public function enqueueBlockAssets(){
            wp_register_style('b-slider-bootstrap', B_SLIDER_ASSETS_DIR . 'css/bootstrap.min.css', [], B_SLIDER_PLUGIN_VERSION);
            wp_register_style('b-slider-plyr-style', B_SLIDER_ASSETS_DIR . 'css/plyr.min.css', [], B_SLIDER_PLUGIN_VERSION);

            wp_register_script('b-slider-bootstrap', B_SLIDER_ASSETS_DIR . 'js/bootstrap.min.js', [], B_SLIDER_PLUGIN_VERSION, true);
            wp_register_script('b-slider-plyr-script', B_SLIDER_ASSETS_DIR . 'js/plyr.min.js', [], B_SLIDER_PLUGIN_VERSION, true);
            // Plyr's icons and blank video from this plugin instead of cdn.plyr.io, and the plugin's own pictures.
            wp_add_inline_script( 'b-slider-plyr-script', 'window.bSliderPlyrAssets = ' . wp_json_encode( [
                'iconUrl'    => B_SLIDER_ASSETS_DIR . 'plyr/plyr.svg',
                'blankVideo' => B_SLIDER_ASSETS_DIR . 'plyr/blank.mp4',
            ] ) . '; window.bSliderAssetsUrl = ' . wp_json_encode( B_SLIDER_ASSETS_DIR ) . ';', 'before' );
 
             
        }

        // The editor builds its admin links (Pricing, Settings → Connectors) from admin_url(), so they also work when
        // WordPress is in a subfolder or wp-admin is moved.
        public function editorAdminUrl() {
            foreach ( [ 'bsb/slider', 'bsb/slide' ] as $block ) {
                $handle = generate_block_asset_handle( $block, 'editorScript' );

                if ( wp_script_is( $handle, 'registered' ) ) {
                    wp_add_inline_script( $handle, 'window.bSliderAdminUrl = ' . wp_json_encode( admin_url() ) . ';', 'before' );
                }
            }
        }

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
                'window.bSliderTemplateLibrary = ' . wp_json_encode( [
                    'nonce'   => wp_create_nonce( 'b_slider_template' ),
                    'consent' => [
                        'granted'  => \B_SLIDER\Templates\Templates::has_consent(),
                        'canGrant' => current_user_can( 'manage_options' ),
                    ],
                ] ) . ';',
                'before'
            );
        }

        // Only the All Sliders list needs these: its Shortcode column has the copy button.
        public function adminEnqueueScripts($hook){
            $screen = get_current_screen();

            if ('edit.php' === $hook && $screen && 'edit-bsb' === $screen->id) {
                wp_enqueue_style('b-slider-admin', B_SLIDER_ASSETS_DIR . 'css/admin.css', [], B_SLIDER_PLUGIN_VERSION);
                wp_enqueue_script('b-slider-admin', B_SLIDER_ASSETS_DIR . 'js/admin.js', ['wp-i18n'], B_SLIDER_PLUGIN_VERSION, true);
                wp_set_script_translations( 'b-slider-admin', 'b-slider', B_SLIDER_DIR_PATH . 'languages' );
            }
        }

        public function allowLayerStyles( $properties ) {
            return array_merge( $properties, [ 'rotate', 'translate', 'box-sizing' ] );
        }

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

        public function onInit(){
            register_block_type( __DIR__ . '/build' );
            register_block_type( __DIR__ . '/build/Blocks/Slide' );

            // Core registers block.json scripts without a translations path, so the local JSON files need this.
            $languages = B_SLIDER_DIR_PATH . 'languages';
            wp_set_script_translations( generate_block_asset_handle( 'bsb/slider', 'editorScript' ), 'b-slider', $languages );
            wp_set_script_translations( generate_block_asset_handle( 'bsb/slider', 'viewScript' ), 'b-slider', $languages );
            wp_set_script_translations( generate_block_asset_handle( 'bsb/slide', 'editorScript' ), 'b-slider', $languages );
        }
    }
    B_Slider::get_instance();


 