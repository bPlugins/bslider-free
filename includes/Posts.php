<?php
namespace B_SLIDER;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Queries and prepares posts for posts and WooCommerce sliders.
 */
class Posts {
	/**
	 * Sanitizes every value of a nested array.
	 *
	 * @param mixed $values The values.
	 */
	public static function sanitize_array( $values ) {
		if ( ! is_array( $values ) ) {
			return false;
		}

		foreach ( $values as $key => $value ) {
			if ( is_array( $value ) ) {
				$values[ $key ] = self::sanitize_array( $value );
			} else {
				$values[ $key ] = 'true' === $value ? true : ( 'false' === $value ? false : sanitize_text_field( $value ) );
			}
		}
		return $values;
	}

	/**
	 * Removes values that are not numbers.
	 *
	 * @param mixed $values The values.
	 */
	public static function filterNaN( $values ) {
		if ( ! is_array( $values ) ) {
			return [];
		}

		return array_values(
			array_map(
				'intval',
				array_filter(
					$values,
					function ( $id ) {
						return $id && is_numeric( $id );
					}
				)
			)
		);
	}

	/**
	 * Number of words in a post's content.
	 *
	 * @param mixed $content The post content.
	 */
	public static function wordCount( $content ) {
		if ( ! $content ) {
			return 0;
		}

		return count( preg_split( '/[\s]+/', preg_replace( '/(<([^>]+)>)/i', '', $content ) ) );
	}

	/**
	 * Renders a post's content without running bSlider blocks inside it.
	 *
	 * @param mixed $rawContent The post content.
	 */
	public static function applyBSBFilter( $rawContent ) {

		$textAllowedHTML = [
			'a' => [
				'href' => [],
				'title' => [],
			],
			'br' => [],
			'em' => [],
			'strong' => [],
		];
		$innerAllowedHTML = array_merge( [ 'span' => [ $textAllowedHTML ] ], $textAllowedHTML );
		$allowedHTML = array_merge( [ 'p' => [ $innerAllowedHTML ] ], $innerAllowedHTML );
		$content = wp_kses( $rawContent, $allowedHTML );
		$plainText = trim( wp_strip_all_tags( $content ? $content : '' ) );

		return apply_filters( 'b_slider_posts_excerpt_filter', $plainText, $content );
	}

	/**
	 * A post's content or excerpt as its own page shows it to the current visitor: the text goes through the
	 * the_content / get_the_excerpt filters, so membership and paywall plugins can hide it here too. The content
	 * is prepared the way WordPress prepares an automatic excerpt (wp_trim_excerpt): shortcodes and dynamic
	 * blocks removed, then the_content.
	 *
	 * @param WP_Post $item         The post.
	 * @param bool    $fromContent  True for the content, false for the manual excerpt.
	 */
	private static function publicTextOf( $item, $fromContent ) {
		static $building = [];

		// A filter that renders this same post again would come back here.
		if ( ! $item instanceof \WP_Post || isset( $building[ $item->ID ] ) ) {
			return '';
		}

		// No manual excerpt shows nothing, as before (get_the_excerpt would make one from the content).
		if ( ! $fromContent && '' === trim( (string) $item->post_excerpt ) ) {
			return '';
		}

		$building[ $item->ID ] = true;

		global $post;
		$previous = $post;
		$post     = $item; // phpcs:ignore WordPress.WP.GlobalVariablesOverride.Prohibited -- restored below.
		setup_postdata( $post );

		if ( $fromContent ) {
			$text = excerpt_remove_blocks( strip_shortcodes( $item->post_content ) );
			if ( function_exists( 'excerpt_remove_footnotes' ) ) {
				$text = excerpt_remove_footnotes( $text );
			}
			$text = apply_filters( 'the_content', $text ); // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedHooknameFound -- core hook.
		} else {
			$text = get_the_excerpt( $item );
		}

		$post = $previous; // phpcs:ignore WordPress.WP.GlobalVariablesOverride.Prohibited -- restores the global.
		if ( $previous instanceof \WP_Post ) {
			setup_postdata( $previous );
		}

		unset( $building[ $item->ID ] );

		return strip_shortcodes( (string) $text );
	}

	const ACF_ROLE_KEYS = [ 'imageField', 'buttonTextField', 'buttonLinkField', 'titleField', 'descField' ];

	// The post types a slider can show: posts, pages and WooCommerce products.
	const POST_TYPES = [ 'post', 'page', 'product' ];

	/**
	 * Whether a post type may be queried.
	 *
	 * @param mixed $post_type The post type.
	 */
	public static function isSupportedPostType( $post_type ) {
		return in_array( $post_type, self::POST_TYPES, true ) && post_type_exists( $post_type );
	}


	/**
	 * The ACF fields a slider shows for a post type.
	 *
	 * @param array $postsQuery The slider query.
	 * @param mixed $post_type  The post type.
	 */
	public static function acfFieldsToFetch( $postsQuery = [], $post_type = null ) {
		$post_type = $post_type ? $post_type : ( $postsQuery['post_type'] ?? 'post' );

		$fields = $postsQuery['selectedAcfFields'] ?? [];
		$fields = is_array( $fields ) ? array_values( $fields ) : [];

		$fields = self::allowedAcfFields( $fields, $post_type );

		foreach ( self::ACF_ROLE_KEYS as $key ) {
			$name = is_scalar( $postsQuery[ $key ] ?? null ) ? trim( (string) $postsQuery[ $key ] ) : '';

			if ( '' !== $name && ! in_array( $name, $fields, true ) && ! empty( self::allowedAcfFields( [ $name ], $post_type ) ) ) {
				$fields[] = $name;
			}
		}

		return $fields;
	}

	/**
	 * An empty or missing length is the panel's default; `(int) ''` would make it 0 words on one side only.
	 *
	 * @param mixed $postsQuery The slider query.
	 */
	public static function excerptLengthOf( $postsQuery ) {
		$length = is_array( $postsQuery ) ? ( $postsQuery['excerptLength'] ?? '' ) : '';

		return ( '' === $length || null === $length || ! is_scalar( $length ) ) ? 25 : (int) $length;
	}

	/**
	 * What a public request may not choose for itself: the post type it resolves to, the ACF fields and the excerpt length.
	 *
	 * @param mixed $postsQuery The slider query.
	 */
	public static function querySignature( $postsQuery ) {
		$postsQuery = is_array( $postsQuery ) ? $postsQuery : [];
		$post_type  = self::query( [ 'postsQuery' => $postsQuery ] )['post_type'];

		$names = array_map(
			function ( $field ) {
				return trim( (string) ( is_array( $field ) ? ( $field['name'] ?? '' ) : $field ) );
			},
			self::acfFieldsToFetch( $postsQuery, $post_type )
		);

		$names = array_values( array_unique( array_filter( $names, 'strlen' ) ) );
		sort( $names );

		return wp_hash( 'bsb_posts_query|' . $post_type . '|' . self::excerptLengthOf( $postsQuery ) . '|' . implode( ',', $names ) );
	}

	/**
	 * Keeps only the ACF fields that may be shown.
	 *
	 * @param mixed $fields    The ACF fields.
	 * @param mixed $post_type The post type.
	 */
	public static function allowedAcfFields( $fields, $post_type ) {
		if ( ! class_exists( __NAMESPACE__ . '\AcfFields' ) ) {
			return [];
		}

		return AcfFields::allowedFields( $fields, $post_type );
	}


	/**
	 * Names and links of a post's terms in a taxonomy.
	 *
	 * @param mixed $terms     The terms.
	 * @param mixed $taxonomy  The taxonomy.
	 * @param mixed $post_type The post type.
	 */
	public static function termsOfTaxonomy( $terms, $taxonomy, $post_type ) {
		// Only public taxonomies: the logged-out AJAX request can send its own filter, which must not
		// reveal which posts carry a term of a private taxonomy.
		if ( empty( $terms ) || ! is_array( $terms ) || ! taxonomy_exists( $taxonomy ) || ! is_taxonomy_viewable( $taxonomy ) ) {
			return [];
		}

		if ( ! $post_type || ! is_object_in_taxonomy( $post_type, $taxonomy ) ) {
			return [];
		}

		return array_values(
			array_filter(
				array_map( 'intval', $terms ),
				function ( $id ) use ( $taxonomy ) {
					$term = get_term( $id );

					return $term && ! is_wp_error( $term ) && $taxonomy === $term->taxonomy;
				}
			)
		);
	}

	/**
	 * Turns posts into the data the slider shows.
	 *
	 * @param mixed  $posts                The posts.
	 * @param string $post_type            The post type.
	 * @param string $fImgSize             The featured image size.
	 * @param string $metaDateFormat       The date format.
	 * @param bool   $isExcerptFromContent Whether the excerpt is taken from the content.
	 * @param int    $excerptLength        The excerpt length in words.
	 * @param array  $selectedAcfFields    The selected acf fields.
	 */
	public static function arrangedPosts( $posts, $post_type = 'post', $fImgSize = 'full', $metaDateFormat = 'M j, Y', $isExcerptFromContent = true, $excerptLength = 25, $selectedAcfFields = [] ) {

		$arranged = [];
		$excerptLength = (int) $excerptLength;

		// These come from saved attributes or the public AJAX request: a wrong type falls back to the default instead of failing.
		$fImgSize             = is_string( $fImgSize ) && in_array( $fImgSize, array_merge( get_intermediate_image_sizes(), [ 'full' ] ), true ) ? $fImgSize : 'full';
		$metaDateFormat       = is_string( $metaDateFormat ) ? sanitize_text_field( $metaDateFormat ) : 'M j, Y';
		$isExcerptFromContent = is_scalar( $isExcerptFromContent ) ? rest_sanitize_boolean( $isExcerptFromContent ) : true;
		// Only public taxonomies: this also answers logged-out AJAX requests.
		$taxOfPostType = array_filter( array_diff( get_object_taxonomies( $post_type ), array( 'post_format', 'category' ) ), 'is_taxonomy_viewable' );

		foreach ( $posts as $post ) {
			$id = isset( $post->ID ) ? sanitize_text_field( $post->ID ) : '';
			$content = preg_replace( '/(<([^>]+)>)/i', '', $post->post_content );
			$post_excerpt = isset( $post->post_excerpt ) ? sanitize_text_field( $post->post_excerpt ) : '';
			$contentWords = self::wordCount( $content );

			$thumbnail = [
				'url' => get_the_post_thumbnail_url( $post, $fImgSize ),
				'alt' => get_post_meta( get_post_thumbnail_id( $id ), '_wp_attachment_image_alt', true ),
			];

			$taxonomies = [];
			foreach ( $taxOfPostType as $key => $slug ) {
				$terms = wp_get_post_terms( $id, $slug );

				$links = '';
				foreach ( $terms as $index => $t ) {
					$link = get_term_link( $t->slug, $slug );
					$link = is_wp_error( $link ) ? '' : $link;
					$terms[ $index ]->link = $link;

					$links .= sprintf(
						"<a href='%s' rel='%s'>%s</a>",
						esc_url( $link ),
						esc_attr( $slug ),
						esc_html( $t->name )
					);
				}
				$taxonomies[ $slug ] = $links;
			}

			$text = self::publicTextOf( $post, $isExcerptFromContent );

			$contentOrExcerptArr = $isExcerptFromContent ? [
				'content' => $excerptLength > -1 ?
					wp_trim_words( self::applyBSBFilter( $text ), $excerptLength, '' ) :
					self::applyBSBFilter( $text ),
			] : [
				'excerpt' => self::applyBSBFilter( $text ),
			];

			$priceSale = ( isset( $post->post_type ) && 'product' === $post->post_type && class_exists( __NAMESPACE__ . '\AcfFields' ) )
				? AcfFields::product_price_sale_for( $id )
				: [
					'price' => '',
					'sale' => '',
					'sale_percent' => '',
				];
			$price = $priceSale['price'];
			$sale = $priceSale['sale'];
			$sale_percent = $priceSale['sale_percent'];

			$arranged[] = array_merge(
				[
					'id' => $id,
					'price' => $price,
					'sale' => $sale,
					'sale_percent' => $sale_percent,
					'link' => get_permalink( $post ),
					'name' => isset( $post->post_name ) ? sanitize_text_field( $post->post_name ) : '',
					'thumbnail' => $thumbnail,
					'title' => isset( $post->post_title ) ? sanitize_text_field( $post->post_title ) : '',
					'author' => [
						'name' => get_the_author_meta( 'display_name', isset( $post->post_author ) ? sanitize_text_field( $post->post_author ) : '' ),
						'link' => get_author_posts_url( isset( $post->post_author ) ? sanitize_text_field( $post->post_author ) : '' ),
					],
					'date' => get_the_date( $metaDateFormat, $id ),
					'dateGMT' => isset( $post->post_date_gmt ) ? sanitize_text_field( $post->post_date_gmt ) : '',
					'modifiedDate' => isset( $post->post_modified ) ? sanitize_text_field( $post->post_modified ) : '',
					'modifiedDateGMT' => isset( $post->post_modified_gmt ) ? sanitize_text_field( $post->post_modified_gmt ) : '',
					'commentCount' => isset( $post->comment_count ) ? sanitize_text_field( $post->comment_count ) : '',
					'commentStatus' => isset( $post->comment_status ) ? sanitize_text_field( $post->comment_status ) : '',
					'categories' => [
						'coma' => get_the_category_list( ', ', '', $id ),
						'space' => get_the_category_list( ' ', '', $id ),
					],
					'taxonomies' => $taxonomies,
					'acf_fields' => class_exists( __NAMESPACE__ . '\AcfFields' )
						? AcfFields::get_fields_for_post( $selectedAcfFields, $id )
						: [],
					'readTime' => [
						'min' => floor( $contentWords / 200 ),
						'sec' => floor( $contentWords % 200 / ( 200 / 60 ) ),
					],
					'status' => isset( $post->post_status ) ? sanitize_text_field( $post->post_status ) : '',
				],
				$contentOrExcerptArr
			);
		}

		return $arranged;
	}

	/**
	 * The WP_Query arguments for a slider.
	 *
	 * @param mixed $attributes The block attributes.
	 */
	public static function query( $attributes ) {
		$postsQuery           = $attributes['postsQuery'] ?? [];
		$post_type            = $postsQuery['post_type'] ?? $attributes['post_type'] ?? 'post';
		if ( ! is_string( $post_type ) || ! self::isSupportedPostType( $post_type ) ) {
			$post_type = 'post';
		}
		// -1 is the panel's "all posts"; anything above the AJAX cap is not a value the panel can set.
		$per_page             = min( (int) ( $postsQuery['per_page'] ?? $attributes['per_page'] ?? 10 ), PostsAjax::MAX_PER_PAGE );
		$orderby              = $postsQuery['orderby'] ?? $attributes['orderby'] ?? 'date';
		$orderby              = in_array( $orderby, [ 'author', 'title', 'date', 'modified' ], true ) ? $orderby : 'date';
		$order                = $postsQuery['order'] ?? $attributes['order'] ?? 'DESC';
		$order                = is_string( $order ) && 'ASC' === strtoupper( $order ) ? 'ASC' : 'DESC';
		$offset               = max( 0, (int) ( $postsQuery['offset'] ?? $attributes['offset'] ?? 0 ) );

		$selectedTaxonomies   = $postsQuery['selectedTaxonomies'] ?? [];
		$selectedTaxonomies   = is_array( $selectedTaxonomies ) ? $selectedTaxonomies : [];
		$selectedCategories   = self::filterNaN( $postsQuery['selectedCategories'] ?? [] );
		$selectedTags         = self::filterNaN( $postsQuery['selectedTags'] ?? [] );

		$termsQuery = [ 'relation' => 'AND' ];
		foreach ( $selectedTaxonomies as $taxonomy => $terms ) {
			$terms = self::termsOfTaxonomy( $terms, (string) $taxonomy, $post_type );

			if ( ! empty( $terms ) ) {
				$termsQuery[] = [
					'taxonomy'	=> $taxonomy,
					'field'		=> 'term_id',
					'terms'		=> $terms,
				];
			}
		}

		$defaultPostQuery = [];
		if ( 'post' === $post_type ) {
			$defaultPostQuery = [
				'category__in'	=> $selectedCategories,
				'tag__in'		=> $selectedTags,
			];
		} else {
			$taxFilters = [
				( 'product' === $post_type ? 'product_cat' : 'category' ) => $selectedCategories,
				( 'product' === $post_type ? 'product_tag' : 'post_tag' ) => $selectedTags,
			];

			foreach ( $taxFilters as $taxonomy => $terms ) {
				$terms = self::termsOfTaxonomy( $terms, $taxonomy, $post_type );

				if ( ! empty( $terms ) ) {
					$termsQuery[] = [
						'taxonomy' => $taxonomy,
						'field'    => 'term_id',
						'terms'    => $terms,
					];
				}
			}
		}

		// Products hidden from the shop catalogue stay hidden here too.
		if ( 'product' === $post_type && taxonomy_exists( 'product_visibility' ) ) {
			$termsQuery[] = [
				'taxonomy' => 'product_visibility',
				'field'    => 'name',
				'terms'    => [ 'exclude-from-catalog' ],
				'operator' => 'NOT IN',
			];
		}

		$query = array_merge(
			[
				'post_type'			=> $post_type,
				'posts_per_page'	=> $per_page,
				'orderby'			=> $orderby,
				'order'				=> $order,
	            // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_tax_query
				'tax_query'			=> $termsQuery,
				'offset'			=> $offset,
				'has_password'		=> false,
				'post_status'		=> 'publish',
			],
			$defaultPostQuery
		);

		if ( $per_page < 0 ) {
			$query['posts_per_page'] = -1;
			$query['nopaging']       = true;
			unset( $query['offset'] );
		}

		return $query;
	}

	/**
	 * One page of posts for a slider.
	 *
	 * @param array $attributes The block attributes.
	 * @param int   $pageNumber The page number.
	 */
	public static function getPosts( $attributes = [], $pageNumber = 1 ) {
		$postsQuery           = $attributes['postsQuery'] ?? [];
		$post_type            = $postsQuery['post_type'] ?? $attributes['post_type'] ?? 'post';
		$per_page             = (int) ( $postsQuery['per_page'] ?? $attributes['per_page'] ?? 10 );
		$offset               = (int) ( $postsQuery['offset'] ?? $attributes['offset'] ?? 0 );
		$fImgSize             = $postsQuery['fImgSize'] ?? $attributes['fImgSize'] ?? 'full';
		$metaDateFormat       = $postsQuery['metaDateFormat'] ?? $attributes['metaDateFormat'] ?? 'M j, Y';
		$isExcerptFromContent = $postsQuery['isExcerptFromContent'] ?? $attributes['isExcerptFromContent'] ?? true;
		$excerptLength        = self::excerptLengthOf( $postsQuery );
		$newArgs = self::query( $attributes );

		if ( $per_page > 0 ) {
			$newArgs['offset'] = ( $per_page * ( $pageNumber - 1 ) ) + $offset;
		}

		$posts = self::arrangedPosts(
			get_posts( $newArgs ),
			$newArgs['post_type'],
			$fImgSize,
			$metaDateFormat,
			$isExcerptFromContent,
			$excerptLength,
			self::acfFieldsToFetch( $postsQuery, $newArgs['post_type'] )
		);

		return $posts;
	}
}
