<?php
namespace B_SLIDER;

if ( ! defined( 'ABSPATH' ) ) {
	exit;}

/**
 * The bsb post type and its shortcode.
 */
class CustomPost {
	/**
	 * Legacy name, kept so existing sliders keep working. The shortcode name below is kept for the same reason.
	 *
	 * @var string
	 */
	public $post_type = 'bsb';

	/**
	 * Registers the post type, shortcode and admin columns.
	 */
	public function __construct() {
		add_action( 'init', [ $this, 'onInit' ], 20 );
		add_shortcode( 'bsb-slider', [ $this, 'onAddShortcode' ], 20 );
		add_filter( 'manage_bsb_posts_columns', [ $this, 'manageLPBPostsColumns' ], 10 );
		add_action( 'manage_bsb_posts_custom_column', [ $this, 'manageSliderCustomColumns' ], 10, 2 );
		add_action( 'use_block_editor_for_post', [ $this, 'useBlockEditorForPost' ], 999, 2 );
	}

	/**
	 * Registers the post type and the shortcode.
	 */
	public function onInit() {
		$menuIcon = "<svg width='24px' height='24px' viewBox='0 0 24 24' fill='none' xmlns='http://www.w3.org/2000/svg'><path d='M8.5 9.5L6 12L8.5 14.5' stroke='#fff' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/><path d='M15.5 9.5L18 12L15.5 14.5' stroke='#fff' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/><path d='M2 15V9C2 6.79086 3.79086 5 6 5H18C20.2091 5 22 6.79086 22 9V15C22 17.2091 20.2091 19 18 19H6C3.79086 19 2 17.2091 2 15Z' stroke='#fff' stroke-width='1.5'/></svg>";

		register_post_type(
			$this->post_type,
			[
				'labels'				=> [
					'name'			=> __( 'bSlider', 'b-slider' ),
					'singular_name'	=> __( 'bSlider', 'b-slider' ),
					'menu_name'     => __( 'bSlider', 'b-slider' ),
					'all_items'     => __( 'All Sliders', 'b-slider' ),
					'add_new'		=> __( 'Add New', 'b-slider' ),
					'add_new_item'	=> __( ' &#8627; Add New Slider', 'b-slider' ),
					'edit_item'		=> __( 'Edit', 'b-slider' ),
					'new_item'		=> __( 'New', 'b-slider' ),
					'view_item'		=> __( 'View', 'b-slider' ),
					'item_published' => __( 'Publish Slider', 'b-slider' ),
					'item_updated'	=> __( 'Update Slider', 'b-slider' ),
					'item_trashed'  => __( 'Slider trashed', 'b-slider' ),
					'search_items'	=> __( 'Search', 'b-slider' ),
					'not_found'		=> __( 'Sorry, we couldn\'t find the slider you are looking for.', 'b-slider' ),
				],
				'public'				=> false,
				'show_ui'				=> true,
				'show_in_rest'			=> true,
				// The block editor reads sliders through REST; visitors may not (see SlidersRestController).
				'rest_controller_class'	=> SlidersRestController::class,
				'publicly_queryable'	=> false,
				'exclude_from_search'	=> true,
				'menu_icon'				=> 'data:image/svg+xml;base64,' . base64_encode( $menuIcon ), // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_encode -- WordPress takes a menu icon as a base64 data URI.
				'has_archive'			=> false,
				'hierarchical'			=> false,
				'capability_type'		=> 'page',
				// No front-end URLs: the post type is not public, and a /bsb/ rule would take over the site's own /bsb/<child>/ pages.
				'rewrite'				=> false,
				'supports'				=> [ 'title', 'editor' ],
				'template'				=> [ [ 'bsb/slider' ] ],
			]
		);
	}

	/**
	 * Renders the slider of the shortcode.
	 *
	 * @param mixed $atts The shortcode attributes.
	 */
	public function onAddShortcode( $atts ) {
		if ( empty( $atts['id'] ) ) {
			return '';
		}
		$post_id = (int) $atts['id'];
		$post = get_post( $post_id );
		if ( ! $post ) {
			return '';
		}
		if ( $this->post_type !== $post->post_type ) {
			return '';
		}
		if ( post_password_required( $post ) ) {
			return get_the_password_form( $post );
		}
		switch ( $post->post_status ) {
			case 'publish':
				return $this->displayContent( $post );
			case 'private':
				if ( current_user_can( 'read_post', $post_id ) ) {
					return $this->displayContent( $post );
				}
				return '';
			case 'draft':
			case 'pending':
			case 'future':
				if ( current_user_can( 'edit_post', $post_id ) ) {
					return $this->displayContent( $post );
				}
				return '';
			default:
				return '';
		}
	}

	/**
	 * Shows the shortcode under the slider title.
	 *
	 * @param mixed $post The post.
	 */
	public function displayContent( $post ) {
		// A slider post may hold a Shortcode block that points back at itself (or at a post that
		// points back), which would render forever. A post already being rendered shows nothing.
		static $rendering = [];

		if ( isset( $rendering[ $post->ID ] ) ) {
			return '';
		}
		$rendering[ $post->ID ] = true;

		// The shortcode shows only the slider blocks of the slider post. Other blocks placed
		// around a slider are not shown, since the post type has no public page of its own.
		$output = $this->renderSliders( parse_blocks( $post->post_content ) );

		unset( $rendering[ $post->ID ] );

		return $output;
	}

	/**
	 * Renders the slider blocks in a list of blocks, including sliders inside other blocks
	 * such as a Group or Columns. The blocks around a slider are not rendered.
	 *
	 * @param array $blocks Blocks from parse_blocks().
	 * @return string The sliders' HTML.
	 */
	private function renderSliders( $blocks ) {
		$output = '';

		foreach ( $blocks as $block ) {
			if ( 'bsb/slider' === ( $block['blockName'] ?? '' ) ) {
				$output .= render_block( $block );
			} elseif ( ! empty( $block['innerBlocks'] ) ) {
				$output .= $this->renderSliders( $block['innerBlocks'] );
			}
		}

		return $output;
	}

	/**
	 * Adds the Shortcode column.
	 *
	 * @param mixed $defaults The columns.
	 */
	public function manageLPBPostsColumns( $defaults ) {
		unset( $defaults['date'] );
		$defaults['shortcode'] = __( 'Shortcode', 'b-slider' );
		$defaults['date'] = __( 'Date', 'b-slider' );
		return $defaults;
	}

	/**
	 * Prints the Shortcode column.
	 *
	 * @param mixed $column_name The column name.
	 * @param mixed $post_ID     The post ID.
	 */
	public function manageSliderCustomColumns( $column_name, $post_ID ) {
		if ( 'shortcode' === $column_name ) {
			?>
			<div class="bSliderFrontShortcode" id="bSliderFrontShortcode-<?php echo esc_attr( $post_ID ); ?>">
				<input value="<?php echo esc_attr( '[bsb-slider id=' . $post_ID . ']' ); ?>" onclick="bSliderHandleShortcode( <?php echo intval( $post_ID ); ?> )">
				<span class="b-slider-tooltip"><?php echo esc_html__( 'Copy To Clipboard', 'b-slider' ); ?></span>
			</div>
			<?php
		}
	}

	/**
	 * Uses the block editor for sliders.
	 *
	 * @param bool    $useBlockEditor Whether the block editor is used.
	 * @param WP_Post $post           The post.
	 */
	public function useBlockEditorForPost( $useBlockEditor, $post ) {
		if ( $this->post_type === $post->post_type ) {
			return true;
		}
		return $useBlockEditor;
	}
}