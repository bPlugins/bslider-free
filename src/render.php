<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

call_user_func(
	function ( $attributes, $content, $block ) {

		// Style.js writes these settings into a <style> tag, and any contributor can save them by hand. Curly brackets,
		// backslashes and comment marks are dropped, so nothing can close the rule it sits in. A value that still holds
		// ; < > @ or a CSS function not listed here (url(), image-set() …) is not a colour, size, gradient or font,
		// so it is dropped whole and the slider's default is used, as is a setting whose name holds anything but letters,
		// digits, - and _. The button's label (`button.text`) is not CSS and keeps its wording.
		// The slides and the post query are cleaned further down. Keep in step with cssSafe() in utils/functions.js.
		$css_functions = [ 'rgb', 'rgba', 'hsl', 'hsla', 'hwb', 'lab', 'lch', 'oklab', 'oklch', 'color', 'color-mix', 'var', 'calc', 'min', 'max', 'clamp', 'linear-gradient', 'radial-gradient', 'conic-gradient', 'repeating-linear-gradient', 'repeating-radial-gradient', 'repeating-conic-gradient', 'cubic-bezier', 'light-dark', 'steps', 'translate', 'translatex', 'translatey', 'rotate', 'scale', 'skew', 'blur', 'brightness', 'contrast', 'drop-shadow', 'grayscale', 'saturate', 'opacity' ];

		// A quote opens a CSS string that swallows the rules after it: a CSS value with one is dropped, a font name
		// (saved without quotes) loses them, and the keyword-only typography settings keep letters, digits, spaces
		// and hyphens only. Settings that hold words or links (…text, …link, …url, …name, …format, …title) keep theirs.
		$css_safe = function ( $value, $is_label = false, $key = '' ) use ( &$css_safe, $css_functions ) {
			if ( is_array( $value ) ) {
				$clean = [];

				foreach ( $value as $sub_key => $item ) {
					if ( is_int( $sub_key ) ) {
						$clean[ $sub_key ] = $css_safe( $item, false, $key );
					} elseif ( preg_match( '/^[A-Za-z0-9_-]+$/', $sub_key ) ) {
						$clean[ $sub_key ] = $css_safe( $item, $is_label && 'text' === $sub_key, $sub_key );
					}
				}

				return $clean;
			}

			if ( ! is_string( $value ) ) {
				return $value;
			}

			$value = str_replace( [ '{', '}', '\\', '/*', '*/' ], '', $value );

			if ( $is_label ) {
				return $value;
			}

			// Comment marks are checked again: removing them once can join `//**` into a new `/*`.
			if ( preg_match( '~[;<>@]|/\*|\*/~', $value ) ) {
				return '';
			}

			if ( 'fontFamily' === $key ) {
				$value = str_replace( [ '"', "'" ], '', $value );
			}

			if ( in_array( $key, [ 'fontWeight', 'fontStyle', 'textTransform', 'textDecoration' ], true ) && ! preg_match( '/^[A-Za-z0-9 -]*$/', $value ) ) {
				return '';
			}

			if ( ! preg_match( '/(text|link|url|name|format|title)$/i', (string) $key ) && preg_match( '/["\']/', $value ) ) {
				return '';
			}

			preg_match_all( '/(-?[a-z][a-z0-9-]*)?\s*\(/i', $value, $calls );

			foreach ( $calls[1] as $name ) {
				if ( '' !== $name && ! in_array( strtolower( $name ), $css_functions, true ) ) {
					return '';
				}
			}

			return $value;
		};

		foreach ( $attributes as $key => $value ) {
			if ( ! in_array( $key, [ 'sliders', 'postsQuery' ], true ) ) {
				$attributes[ $key ] = 'button' === $key && is_array( $value ) ? array_merge( $css_safe( $value, false, $key ), isset( $value['text'] ) ? [ 'text' => $css_safe( $value['text'], true ) ] : [] ) : $css_safe( $value, false, $key );
			}
		}

		// The slider id goes into CSS selectors and the wrapper's id.
		$attributes['cId'] = isset( $attributes['cId'] ) && is_scalar( $attributes['cId'] ) ? preg_replace( '/[^A-Za-z0-9_-]/', '', (string) $attributes['cId'] ) : '';

		// Both end up inside quoted SVG attributes in arrows.js, so only a number and a colour without quotes or & pass ($css_safe above has checked the rest).
		if ( isset( $attributes['arrow'] ) && is_array( $attributes['arrow'] ) ) {
			if ( isset( $attributes['arrow']['size'] ) ) {
				$size = is_numeric( $attributes['arrow']['size'] ) ? abs( (float) $attributes['arrow']['size'] ) : 24;
				$attributes['arrow']['size'] = is_finite( $size ) ? $size : 24;
			}

			if ( isset( $attributes['arrow']['color'] ) && ( ! is_string( $attributes['arrow']['color'] ) || '' === trim( $attributes['arrow']['color'] ) || preg_match( '/["\'&]/', $attributes['arrow']['color'] ) ) ) {
				$attributes['arrow']['color'] = '#fff';
			}
		}

		if ( isset( $attributes['arrowNext'] ) ) {
			$attributes['arrowNext'] = is_array( $attributes['arrowNext'] ) ? array_filter(
				array_intersect_key(
					$attributes['arrowNext'],
					[
						'color' => 0,
						'bgType' => 0,
						'bg' => 0,
						'gradient' => 0,
					]
				),
				function ( $v ) {
					return is_string( $v ) && ! preg_match( '/[<>{};]/', $v );
				}
			) : [];
		}

		if ( isset( $attributes['breakpoints'] ) ) {
				$attributes['breakpoints'] = is_array( $attributes['breakpoints'] ) ? array_map(
					'absint',
					array_intersect_key(
						$attributes['breakpoints'],
						[
							'tablet' => 0,
							'mobile' => 0,
						]
					)
				) : [];
		}

		$wrapper_extra = empty( $attributes['breakpoints'] ) ? [] : [ 'class' => 'bsb-custom-bp' ];

		$b_slider_reveal = isset( $attributes['firstReveal'] ) ? $attributes['firstReveal'] : '';
		if ( in_array( $b_slider_reveal, [ 'fade', 'zoom', 'up', 'wipe' ], true ) ) {
				$wrapper_extra['data-bsb-reveal'] = $b_slider_reveal;
		}

		$b_slider_arrow_anim = isset( $attributes['arrowAnim'] ) ? $attributes['arrowAnim'] : '';
		if ( in_array( $b_slider_arrow_anim, [ 'fade', 'slide', 'zoom' ], true ) ) {
				$wrapper_extra['data-bsb-arrow-anim'] = $b_slider_arrow_anim;
				$wrapper_extra['data-bsb-arrow-on']   = isset( $attributes['arrowAnimOn'] ) && 'hover' === $attributes['arrowAnimOn'] ? 'hover' : 'view';
		}

		// The browser builds Google Fonts links only when the site has turned them on (Settings: Load Google Fonts).
		$attributes['_googleFonts'] = \B_SLIDER\GoogleFonts::isOn();

		// Pro settings that nothing in this plugin reads, and the arrow animation, which only the wrapper's data-bsb-arrow-*
		// attributes above use. They stay saved in the block and are only left out of the data printed for view.js.
		$attributes = array_diff_key(
			$attributes,
			array_flip(
				[
					'listLayout',
					'socialQuery',
					'woocommerceQuery',
					'headerNameTypo',
					'headerNameColor',
					'headerBioTypo',
					'headerBioColor',
					'headerFollowersTypo',
					'headerFollowersColor',
					'headerBtnTypo',
					'headerBtnColors',
					'likesCommentsTypo',
					'likesCommentsColor',
					'playIconColor',
					'playIconBg',
					'playIconHoverBg',
					'cardLayout',
					'cardPadding',
					'cardRadius',
					'btnTypo',
					'btnHovColors',
					'btnPadding',
					'btnBorder',
					'btnRadius',
					'isArrowFollowSlide',
					'isMouseDrag',
					'slideInnerGap',
					'slideInnerGapDevice',
					'tickerSpeed',
					'isLazyLoad',
					'arrowAnim',
					'arrowAnimOn',
				]
			)
		);

		if ( 'blocks' === ( isset( $attributes['sourceType'] ) ? $attributes['sourceType'] : '' ) ) {

				// The slides reach the browser as a string that JS drops in with innerHTML, so nothing
				// downstream expands shortcodes for us the way `the_content` would. A Shortcode block
				// inside a slide is saved as its literal text, and without this it renders as that text.
				$attributes['_blocksHtml'] = do_shortcode( $content );

				// view.js fires the page's load events again for scripts of other plugins' blocks in the slides. Slides made only of
				// WordPress's and this plugin's own blocks do not need that, and the second run reaches every listener on the page.
				$needs_events = function ( $blocks ) use ( &$needs_events ) {
					foreach ( $blocks as $inner ) {
						$name = (string) ( $inner['blockName'] ?? '' );

						if ( '' === $name ? '' !== trim( (string) ( $inner['innerHTML'] ?? '' ) ) : ( ! preg_match( '~^(?:core|bsb)/~', $name ) || in_array( $name, [ 'core/html', 'core/shortcode', 'core/freeform', 'core/embed', 'core/block', 'core/pattern' ], true ) ) ) {
							return true;
						}

						if ( $needs_events( (array) ( $inner['innerBlocks'] ?? [] ) ) ) {
							return true;
						}
					}

					return false;
				};
				$attributes['_pageEvents'] = ! isset( $block->parsed_block['innerBlocks'] ) || $needs_events( (array) $block->parsed_block['innerBlocks'] );
				$font_weights = [];

			if ( preg_match_all( '~style="([^"]*)"~', $content, $style_matches ) ) {
				foreach ( $style_matches[1] as $style_value ) {
					if ( ! preg_match( '~font-family:\s*(?:\'|&\#039;|&quot;|")([A-Za-z][A-Za-z \-]{0,50})(?:\'|&\#039;|&quot;|")~', $style_value, $family_match ) ) {
						continue;
					}

					$family = $family_match[1];
					$weight = 400;

					if ( preg_match( '~font-weight:\s*(\d{3}|bold|normal)\b~', $style_value, $weight_match ) ) {
						$weight = 'bold' === $weight_match[1] ? 700 : ( 'normal' === $weight_match[1] ? 400 : (int) $weight_match[1] );
					}

					$font_weights[ $family ][ max( 100, min( 900, $weight ) ) ] = true;
				}
			}

			if ( preg_match_all( '~font-family:\s*(?:\'|&\#039;|&quot;|")([A-Za-z][A-Za-z \-]{0,50})(?:\'|&\#039;|&quot;|")~', $content, $matches ) ) {
				foreach ( array_unique( $matches[1] ) as $family ) {
					$font_weights[ $family ][400] = true;
				}
			}

			foreach ( ( $attributes['_googleFonts'] ? $font_weights : [] ) as $family => $weights ) {
				foreach ( array_keys( $weights ) as $weight ) {
					$handle = 'b-slider-font-' . sanitize_title( $family ) . ( 400 === $weight ? '' : '-' . $weight );
					$query  = str_replace( ' ', '+', $family ) . ( 400 === $weight ? '' : ':wght@' . $weight );

					if ( ! wp_style_is( $handle, 'registered' ) ) {
						// phpcs:disable WordPress.WP.EnqueuedResourceParameters.MissingVersion
						wp_register_style(
							$handle,
							// wporg-ci-ignore cdn: A Google font the user picked, loaded only when an admin has turned Google Fonts on.
							'https://fonts.googleapis.com/css2?family=' . $query . '&display=swap',
							[],
							null
						);
						// phpcs:enable WordPress.WP.EnqueuedResourceParameters.MissingVersion
					}

					wp_enqueue_style( $handle );
				}
			}
			?>
		<div
				<?php echo wp_kses_post( get_block_wrapper_attributes( $wrapper_extra ) ); ?>
			id='bsbCarousel-<?php echo esc_attr( isset( $attributes['cId'] ) ? $attributes['cId'] : '' ); ?>'
			data-nonce='<?php echo esc_attr( wp_json_encode( wp_create_nonce( \B_SLIDER\PostsAjax::NONCE_ACTION ) ) ); ?>'
			data-totalposts='0'
		><script type="text/plain" class="bsb-slider-data"><?php echo esc_html( base64_encode( wp_json_encode( $attributes ) ) ); // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_encode -- Carries the block attributes to view.js unchanged; not obfuscation. ?></script></div>
				<?php
				return;
		}

		$sliders = [];
		$posts_query = isset( $attributes['postsQuery'] ) ? $attributes['postsQuery'] : [];

		// kses stores a non-admin's `&` as `&amp;`, which the hex-escaped JSON no longer lets the browser undo.
		// esc_url_raw strips the quotes and angle brackets the decode could bring back.
		$clean_url = function ( $url ) {
			return esc_url_raw( html_entity_decode( $url, ENT_QUOTES | ENT_HTML5, 'UTF-8' ) );
		};

		// Each slide is cleaned as a whole and then appended, so a list saved with out-of-order keys cannot
		// pair one slide's cleaned fields with another's raw ones.
		foreach ( ( isset( $attributes['sliders'] ) && is_array( $attributes['sliders'] ) ? array_values( $attributes['sliders'] ) : [] ) as $slider ) {
			if ( ! is_array( $slider ) ) {
				continue;
			}

			$slider['title'] = isset( $slider['title'] ) && is_string( $slider['title'] ) ? wp_kses_post( $slider['title'] ) : '';
			$slider['desc'] = isset( $slider['desc'] ) && is_string( $slider['desc'] ) ? wp_kses_post( $slider['desc'] ) : '';

			// A slide without a picture (a video slide has none until a poster is picked) still needs the key: view.js reads its address.
			if ( ! isset( $slider['img'] ) || ! is_array( $slider['img'] ) ) {
				$slider['img'] = [ 'url' => '' ];
			}

			if ( isset( $slider['img'] ) && is_array( $slider['img'] ) ) {
				foreach ( [ 'caption', 'title' ] as $key ) {
					if ( isset( $slider['img'][ $key ] ) && is_string( $slider['img'][ $key ] ) ) {
						$slider['img'][ $key ] = wp_strip_all_tags( $slider['img'][ $key ] );
					}
				}

				if ( isset( $slider['img']['url'] ) && is_string( $slider['img']['url'] ) ) {
					// The new-slider pictures ship with the plugin: `bsb-sample:n-39.jpg`, or the old bPlugins address in blocks saved before 2.5.0.
					if ( preg_match( '~^(?:bsb-sample:|https://templates\.bplugins\.com/wp-content/uploads/2025/02/)(n-3[789]\.jpg)$~', $slider['img']['url'], $placeholder ) ) {
						$slider['img']['url'] = B_SLIDER_ASSETS_DIR . 'images/' . $placeholder[1];
					}

					$slider['img']['url'] = $clean_url( $slider['img']['url'] );
				}
			}

			// The lightbox and the video player load this URL, so it has to be a clean URL.
			if ( isset( $slider['video']['url'] ) && is_string( $slider['video']['url'] ) ) {
				$slider['video']['url'] = $clean_url( $slider['video']['url'] );
			}

			$sliders[] = $slider;
		}

		$attributes['sliders'] = $sliders;

		if ( isset( $attributes['button']['text'] ) && is_string( $attributes['button']['text'] ) ) {
			$attributes['button']['text'] = wp_kses_post( $attributes['button']['text'] );
		}

		// Image and video sliders show their own slides, so they print an empty post list and run no query. Every other
		// source keeps it: view.js (Layout.js) draws a slider with an empty or unknown source only when posts are found.
		$posts       = [];
		$total_posts = 0;

		if ( ! in_array( isset( $attributes['sourceType'] ) ? $attributes['sourceType'] : '', [ 'image', 'video' ], true ) ) {
			$query = \B_SLIDER\Posts::query( $attributes );

			$post_type = $query['post_type'];
			$fimg_size = isset( $posts_query['fImgSize'] ) ? $posts_query['fImgSize'] : 'full';
			$meta_date_format = isset( $posts_query['metaDateFormat'] ) ? $posts_query['metaDateFormat'] : 'M j, Y';
			$is_excerpt_from_content = isset( $posts_query['isExcerptFromContent'] ) ? $posts_query['isExcerptFromContent'] : true;
			$excerpt_length = \B_SLIDER\Posts::excerptLengthOf( $posts_query );

			$selected_acf_fields = \B_SLIDER\Posts::acfFieldsToFetch( $posts_query, $post_type );

			// The AJAX pages send the query back from the browser, so its ACF fields and excerpt length are signed here and checked in PostsAjax.
			if ( is_array( $posts_query ) ) {
				$attributes['postsQuery'] = array_merge( $posts_query, [ 'querySig' => \B_SLIDER\Posts::querySignature( $posts_query ) ] );
			}

			$posts = \B_SLIDER\Posts::arrangedPosts( get_posts( $query ), $post_type, $fimg_size, $meta_date_format, $is_excerpt_from_content, $excerpt_length, $selected_acf_fields );

			// How many posts match in all, for the pagination: one ID is fetched and the database counts the rest.
			$count_args = array_merge(
				$query,
				[
					'posts_per_page' => 1,
					'fields' => 'ids',
					'no_found_rows' => false,
					'ignore_sticky_posts' => true,
				]
			);
			unset( $count_args['offset'], $count_args['nopaging'] );
			// The query leaves out the first `offset` posts, so the pages must not count them.
			$total_posts = max( 0, ( new \WP_Query( $count_args ) )->found_posts - (int) ( $query['offset'] ?? 0 ) );
		}

		?>
	<div
			<?php echo wp_kses_post( get_block_wrapper_attributes( $wrapper_extra ) ); ?>
		id='bsbCarousel-<?php echo esc_attr( isset( $attributes['cId'] ) ? $attributes['cId'] : '' ); ?>'
		data-nonce='<?php echo esc_attr( wp_json_encode( wp_create_nonce( \B_SLIDER\PostsAjax::NONCE_ACTION ), B_SLIDER_JSON_IN_HTML ) ); ?>'
		data-totalposts='<?php echo esc_attr( $total_posts ); ?>'
	>
		<script type="text/plain" class="bsb-slider-data"><?php echo esc_html( base64_encode( wp_json_encode( $attributes ) ) ); // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_encode -- Carries the block attributes to view.js unchanged; not obfuscation. ?></script>
		<script type="text/plain" class="bsb-slider-posts"><?php echo esc_html( base64_encode( wp_json_encode( $posts ) ) ); // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_encode -- Carries the first page of posts to view.js unchanged; not obfuscation. ?></script>
	</div>
			<?php
	},
	$attributes,
	$content,
	isset( $block ) ? $block : null
);
