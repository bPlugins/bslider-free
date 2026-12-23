<?php
namespace B_SLIDER;

if ( ! defined( 'ABSPATH' ) ) {
	exit;}

/**
 * The bSlider dashboard pages.
 */
class AdminMenu {

	/**
	 * The Help & Demos page's hook name, from add_submenu_page(): its assets load on that page only.
	 *
	 * @var string
	 */
	private $hook = '';

	// Where "Delete data on uninstall" is kept, next to the Template Library's and Stock Images' connections.
	const OPTIONS_KEY = 'b_slider_options';
	const UNINSTALL_ACTION = 'b_slider_save_uninstall_option';

	/**
	 * Registers the menu, scripts and settings actions.
	 */
	public function __construct() {
		add_action( 'admin_enqueue_scripts', [ $this, 'adminEnqueueScripts' ] );
		add_action( 'admin_menu', [ $this, 'adminMenu' ] );
		add_action( 'wp_ajax_' . self::UNINSTALL_ACTION, [ $this, 'saveUninstallOption' ] );
	}

	/**
	 * Whether the plugin data is deleted on uninstall.
	 */
	public static function deleteDataOnUninstall() {
		return ! empty( ( (array) get_option( self::OPTIONS_KEY, [] ) )['delete_data_on_uninstall'] );
	}

	/**
	 * The Settings page's "Delete data on uninstall" switch. Administrators only.
	 */
	public function saveUninstallOption() {
		check_ajax_referer( self::UNINSTALL_ACTION, 'nonce' );

		if ( ! current_user_can( 'manage_options' ) ) {
			wp_send_json_error( __( 'Permission denied.', 'b-slider' ) );
		}

		$enabled = isset( $_POST['enabled'] ) && 'true' === sanitize_text_field( wp_unslash( $_POST['enabled'] ) );

		$options = (array) get_option( self::OPTIONS_KEY, [] );
		$options['delete_data_on_uninstall'] = $enabled;
		update_option( self::OPTIONS_KEY, $options );

		wp_send_json_success(
			[
				'enabled' => $enabled,
				'message' => $enabled
					? __( 'All plugin data will be deleted when uninstalled.', 'b-slider' )
					: __( 'Plugin data will be preserved when uninstalled.', 'b-slider' ),
			]
		);
	}

	/**
	 * Loads the dashboard scripts on the plugin's pages.
	 *
	 * @param mixed $hook The admin page hook.
	 */
	public function adminEnqueueScripts( $hook ) {
		if ( $this->hook && $hook === $this->hook ) {
			wp_enqueue_style( 'b-slider-admin-dashboard', B_SLIDER_DIR . 'build/admin-dashboard.css', [], B_SLIDER_PLUGIN_VERSION );
			// Dependencies and version come from the build; wp-util is added because the bundle calls the wp.ajax global.
			$asset = require B_SLIDER_DIR_PATH . 'build/admin-dashboard.asset.php';
			wp_enqueue_script( 'b-slider-admin-dashboard', B_SLIDER_DIR . 'build/admin-dashboard.js', array_merge( $asset['dependencies'], [ 'wp-util' ] ), $asset['version'], true );
			wp_set_script_translations( 'b-slider-admin-dashboard', 'b-slider', B_SLIDER_DIR_PATH . 'languages' );
			// The dashboard's own logo, banner and picture ship with the plugin.
			wp_add_inline_script( 'b-slider-admin-dashboard', 'window.bSliderImagesUrl = ' . wp_json_encode( B_SLIDER_ASSETS_DIR . 'images/' ) . ';', 'before' );
		}
	}

	/**
	 * Adds the dashboard page.
	 */
	public function adminMenu() {

		$this->hook = add_submenu_page(
			'edit.php?post_type=bsb',
			__( 'Help & Demos', 'b-slider' ),
			__( 'Help & Demos', 'b-slider' ),
			'manage_options',
			'b-slider',
			[ $this, 'helpPage' ]
		);
	}

	/**
	 * Prints the dashboard page.
	 */
	public function helpPage() {
		$info = [
			'version'               => B_SLIDER_PLUGIN_VERSION,
			'adminUrl'              => admin_url(),
			'deleteDataOnUninstall' => self::deleteDataOnUninstall(),
			'uninstallNonce'        => wp_create_nonce( self::UNINSTALL_ACTION ),
		];
		?>
		<div
			id='bSliderDashboard'
			data-info='<?php echo esc_attr( wp_json_encode( $info ) ); ?>'
		>
		</div>
		<?php
	}
}
new AdminMenu();