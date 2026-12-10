<?php
namespace B_SLIDER;

if ( ! defined( 'ABSPATH' ) ) exit;

if ( ! class_exists( __NAMESPACE__ . '\GoogleFonts' ) ) {
    /**
     * Whether a font picked from the Google Fonts list is loaded from fonts.googleapis.com.
     *
     * Off by default: loading one sends each visitor's IP address to Google, so a site owner turns it on.
     * Off, a slider keeps its font-family and the browser uses the font if it has it, or the theme's.
     */
    class GoogleFonts {
        const OPTION    = 'b_slider_google_fonts';
        const NOTICE    = 'b_slider_google_fonts_notice';
        const DISMISSED = 'b_slider_google_fonts_notice_dismissed';

        public function __construct() {
            add_action( 'init', [ $this, 'registerSetting' ] );
            add_action( 'rest_api_init', [ $this, 'registerSetting' ] );
            add_action( 'enqueue_block_editor_assets', [ $this, 'editorFlag' ] );
            add_action( 'admin_notices', [ $this, 'upgradeNotice' ] );
            add_action( 'admin_post_b_slider_google_fonts_on', [ $this, 'turnOn' ] );
            add_action( 'admin_post_b_slider_google_fonts_notice_dismiss', [ $this, 'dismissNotice' ] );
            add_filter( 'removable_query_args', [ $this, 'removableQueryArgs' ] );
        }

        static function isOn() {
            return (bool) get_option( self::OPTION, false );
        }

        public function registerSetting() {
            register_setting( 'b_slider_settings', self::OPTION, [
                'type'              => 'boolean',
                'description'       => __( 'Load fonts picked in bSlider from Google Fonts.', 'b-slider' ),
                'default'           => false,
                'sanitize_callback' => 'rest_sanitize_boolean',
                'show_in_rest'      => true,
            ] );
        }

        // The editor reads the flag from here; changing it through REST needs manage_options.
        public function editorFlag() {
            $handle = generate_block_asset_handle( 'bsb/slider', 'editorScript' );

            if ( wp_script_is( $handle, 'registered' ) ) {
                wp_add_inline_script( $handle, 'window.bSliderGoogleFonts = ' . wp_json_encode( self::isOn() ) . ';', 'before' );
            }
        }

        // Sites updated from 2.4.0 or older whose sliders already use a Google font: those fonts stop loading until an admin turns them on.
        static function sliderUsesGoogleFont() {
            $found = get_option( self::NOTICE, '' );

            if ( '' === $found ) {
                global $wpdb;

                // phpcs:ignore WordPress.DB.DirectDatabaseQuery -- runs once, the answer is stored in an option.
                $contents = $wpdb->get_col( $wpdb->prepare(
                    "SELECT post_content FROM {$wpdb->posts} WHERE post_status NOT IN ( 'auto-draft', 'trash', 'inherit' ) AND post_content LIKE %s AND post_content LIKE %s LIMIT 200",
                    '%' . $wpdb->esc_like( '<!-- wp:bsb/slider' ) . '%',
                    '%' . $wpdb->esc_like( '"fontFamily":"' ) . '%'
                ) );

                $found = 'hide';
                foreach ( $contents as $content ) {
                    if ( preg_match( '/"fontFamily":"(?!Default")[^"]+"/', $content ) ) {
                        $found = 'show';
                        break;
                    }
                }

                update_option( self::NOTICE, $found, false );
            }

            return 'show' === $found;
        }

        public function upgradeNotice() {
            $screen = get_current_screen();

            // All Sliders only, and only for administrators.
            if ( ! $screen || 'edit-bsb' !== $screen->id || ! current_user_can( 'manage_options' ) ) {
                return;
            }

            // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- only picks which message to show after the nonce-checked turnOn().
            if ( isset( $_GET['b-slider-google-fonts'] ) && 'on' === sanitize_key( wp_unslash( $_GET['b-slider-google-fonts'] ) ) && self::isOn() ) {
                printf( '<div class="notice notice-success is-dismissible"><p>%s</p></div>', esc_html__( 'Google Fonts are on. Your sliders load their fonts again.', 'b-slider' ) );
                return;
            }

            if ( self::isOn() || Migration::userMeta( get_current_user_id(), self::DISMISSED, 'bsb_google_fonts_notice_dismissed' ) || ! self::sliderUsesGoogleFont() ) {
                return;
            }

            $on_url      = wp_nonce_url( admin_url( 'admin-post.php?action=b_slider_google_fonts_on' ), 'b_slider_google_fonts_notice' );
            $dismiss_url = wp_nonce_url( admin_url( 'admin-post.php?action=b_slider_google_fonts_notice_dismiss' ), 'b_slider_google_fonts_notice' );
            ?>
            <div class="notice notice-warning">
                <p><strong><?php esc_html_e( 'bSlider: Google Fonts are now off by default', 'b-slider' ); ?></strong></p>
                <p><?php esc_html_e( 'Some of your sliders use fonts from Google Fonts. Until you turn them on, those sliders show your theme’s font. Loading Google Fonts sends each visitor’s IP address to Google. You can change this later in any slider’s Style tab, under Google Fonts.', 'b-slider' ); ?></p>
                <p>
                    <a class="button button-primary" href="<?php echo esc_url( $on_url ); ?>"><?php esc_html_e( 'Turn on Google Fonts', 'b-slider' ); ?></a>
                    <a class="button" href="<?php echo esc_url( $dismiss_url ); ?>"><?php esc_html_e( 'Keep them off', 'b-slider' ); ?></a>
                </p>
            </div>
            <?php
        }

        public function turnOn() {
            check_admin_referer( 'b_slider_google_fonts_notice' );

            if ( ! current_user_can( 'manage_options' ) ) {
                wp_die( esc_html__( 'Sorry, you are not allowed to change this setting.', 'b-slider' ), 403 );
            }

            update_option( self::OPTION, true );

            wp_safe_redirect( add_query_arg( 'b-slider-google-fonts', 'on', self::backUrl() ) );
            exit;
        }

        public function dismissNotice() {
            check_admin_referer( 'b_slider_google_fonts_notice' );

            if ( ! current_user_can( 'manage_options' ) ) {
                wp_die( esc_html__( 'Sorry, you are not allowed to change this setting.', 'b-slider' ), 403 );
            }

            update_user_meta( get_current_user_id(), self::DISMISSED, 1 );

            wp_safe_redirect( self::backUrl() );
            exit;
        }

        public function removableQueryArgs( $args ) {
            $args[] = 'b-slider-google-fonts';
            return $args;
        }

        static function backUrl() {
            $back = wp_get_referer();

            return $back ? remove_query_arg( 'b-slider-google-fonts', $back ) : admin_url( 'edit.php?post_type=bsb' );
        }
    }
    new GoogleFonts();
}
