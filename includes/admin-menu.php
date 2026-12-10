<?php
namespace B_SLIDER;

if (!defined('ABSPATH')) {exit;}
if(!class_exists(__NAMESPACE__ . '\AdminMenu')) {

    class AdminMenu {

        // The Help & Demos page's hook name, from add_submenu_page(): its assets load on that page only.
        private $hook = '';

        public function __construct() {
            add_action( 'admin_enqueue_scripts', [$this, 'adminEnqueueScripts'] );
            add_action( 'admin_menu', [$this, 'adminMenu'] );
        }

        public function adminEnqueueScripts($hook) {
            if( $this->hook && $hook === $this->hook ){
                wp_enqueue_style( 'b-slider-admin-dashboard', B_SLIDER_DIR . 'build/admin-dashboard.css', [], B_SLIDER_PLUGIN_VERSION );
                // Dependencies and version come from the build; wp-util is added because the bundle calls the wp.ajax global.
                $asset = require B_SLIDER_DIR_PATH . 'build/admin-dashboard.asset.php';
                wp_enqueue_script( 'b-slider-admin-dashboard', B_SLIDER_DIR . 'build/admin-dashboard.js', array_merge( $asset['dependencies'], [ 'wp-util' ] ), $asset['version'], true );
                wp_set_script_translations( 'b-slider-admin-dashboard', 'b-slider', B_SLIDER_DIR_PATH . 'languages' ); 
                // The dashboard's own logo, banner and picture ship with the plugin.
                wp_add_inline_script( 'b-slider-admin-dashboard', 'window.bSliderImagesUrl = ' . wp_json_encode( B_SLIDER_ASSETS_DIR . 'images/' ) . ';', 'before' );
            }
        }

        public function adminMenu(){
             
            $this->hook = add_submenu_page(
                'edit.php?post_type=bsb',
                __('Help & Demos', 'b-slider'),
                __('Help & Demos', 'b-slider'),
                'manage_options',
                'b-slider',
                [$this, 'bsbHelpPage']
            );
        }

        public function bsbHelpPage()
        {?>
            <div
                id='bsbDashboard'
                data-info='<?php echo esc_attr( wp_json_encode( [
                    'version'   => B_SLIDER_PLUGIN_VERSION,
                    'adminUrl'  => admin_url(),
                ] ) ); ?>'
            >
            </div>
        <?php }
    }
    new AdminMenu();
}