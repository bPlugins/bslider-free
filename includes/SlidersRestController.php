<?php
namespace B_SLIDER;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * REST controller of the slider post type: only people who can edit posts may read sliders.
 *
 * Sliders are shown on the front end by the shortcode and the block, never through wp/v2/bsb,
 * so the route stays for the block editor and is closed to visitors.
 */
class SlidersRestController extends \WP_REST_Posts_Controller {

	/**
	 * Whether the current user may list sliders.
	 *
	 * @param \WP_REST_Request $request The REST request.
	 */
	public function get_items_permissions_check( $request ) {
		if ( ! current_user_can( 'edit_posts' ) ) {
			return $this->forbidden();
		}

		return parent::get_items_permissions_check( $request );
	}

	/**
	 * Whether the current user may read one slider.
	 *
	 * @param \WP_REST_Request $request The REST request.
	 */
	public function get_item_permissions_check( $request ) {
		if ( ! current_user_can( 'edit_posts' ) ) {
			return $this->forbidden();
		}

		return parent::get_item_permissions_check( $request );
	}

	/**
	 * The error sent to visitors and users who cannot edit posts.
	 */
	private function forbidden() {
		return new \WP_Error(
			'rest_forbidden',
			__( 'Sorry, you are not allowed to view sliders.', 'b-slider' ),
			[ 'status' => rest_authorization_required_code() ]
		);
	}
}
