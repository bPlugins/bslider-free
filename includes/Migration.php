<?php
namespace B_SLIDER;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * 2.5.0 stored its settings under bsb_* names. Copy them once to the b_slider_* names that 2.5.2 reads.
 */
class Migration {
	const VERSION_OPTION = 'b_slider_db_version';

	const RENAMED_OPTIONS = [
		'bsb_google_fonts'        => 'b_slider_google_fonts',
		'bsb_google_fonts_notice' => 'b_slider_google_fonts_notice',
	];

	/**
	 * Runs the migration on admin requests.
	 */
	public function __construct() {
		add_action( 'init', [ $this, 'migrate' ], 1 );
	}

	/**
	 * Copies the old settings once to their new names.
	 */
	public function migrate() {
		if ( version_compare( (string) get_option( self::VERSION_OPTION, '0' ), '2.5.2', '>=' ) ) {
			return;
		}

		$missing = new \stdClass();

		// Copy only when the new name is not there yet; the old rows stay.
		foreach ( self::RENAMED_OPTIONS as $old => $new ) {
			$value = get_option( $old, $missing );

			if ( $missing !== $value && get_option( $new, $missing ) === $missing ) {
				update_option( $new, $value, 'b_slider_google_fonts' === $new );
			}
		}

		// The Template Library's and Stock Images' connections; a value already saved under the new name wins.
		$old = get_option( 'bsb_options', [] );

		if ( is_array( $old ) && $old ) {
			$new = get_option( 'b_slider_options', [] );
			update_option( 'b_slider_options', array_merge( $old, is_array( $new ) ? $new : [] ) );
		}

		update_option( self::VERSION_OPTION, B_SLIDER_PLUGIN_VERSION );
	}

	/**
	 * User meta is read per user, so it falls back to the 2.5.0 name instead of being copied for every user.
	 *
	 * @param mixed $userId The user ID.
	 * @param mixed $key    The new meta key.
	 * @param mixed $oldKey The old meta key.
	 */
	public static function userMeta( $userId, $key, $oldKey ) {
		$value = get_user_meta( $userId, $key, true );

		return '' === $value ? get_user_meta( $userId, $oldKey, true ) : $value;
	}
}
new Migration();
