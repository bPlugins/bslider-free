<?php
namespace B_SLIDER;

if ( ! defined( 'ABSPATH' ) ) exit;
if(!class_exists( __NAMESPACE__ . '\PostsAjax' )){
    class PostsAjax{
        const MAX_PER_PAGE = 100;

        const NONCE_ACTION = 'b_slider_posts';

        // The action and nonce names of 2.5.0 and older, for pages a cache saved before the update.
        const LEGACY_ACTION = 'bsbPosts';
        const LEGACY_NONCE_ACTION = 'bsb_posts';

        public function __construct(){
            foreach ( [ 'b_slider_posts', self::LEGACY_ACTION ] as $action ) {
                add_action( 'wp_ajax_' . $action, [$this, 'posts'] );
                add_action( 'wp_ajax_nopriv_' . $action, [$this, 'posts'] );
            }
        }

        private function cappedQuery( $postsQuery ){
            $per_page = isset( $postsQuery['per_page'] ) ? (int) $postsQuery['per_page'] : 10;

            if ( $per_page < 1 || $per_page > self::MAX_PER_PAGE ) {
                $per_page = self::MAX_PER_PAGE;
            }

            $postsQuery['per_page'] = $per_page;

            return $postsQuery;
        }

        // ACF fields and excerpt length come from the browser, so they only count when render.php signed them.
        private function verifiedQuery( $postsQuery ){
            $sig = isset( $postsQuery['querySig'] ) && is_string( $postsQuery['querySig'] ) ? $postsQuery['querySig'] : '';

            if ( '' !== $sig && hash_equals( Posts::querySignature( $postsQuery ), $sig ) ) {
                return $postsQuery;
            }

            unset( $postsQuery['selectedAcfFields'] );
            foreach ( Posts::ACF_ROLE_KEYS as $key ) {
                unset( $postsQuery[ $key ] );
            }
            $postsQuery['excerptLength'] = 25;

            return $postsQuery;
        }

        public function posts(){
            $nonce = isset( $_POST['_wpnonce'] ) ? sanitize_text_field( wp_unslash( $_POST['_wpnonce'] ) ) : '';

            // Read-only and limited to published posts. A cached page keeps its nonce past the nonce's 24-hour life,
            // so visitors who are not logged in (the ones page caches serve) are not asked for one.
            if( is_user_logged_in() && !wp_verify_nonce( $nonce, self::NONCE_ACTION ) && !wp_verify_nonce( $nonce, self::LEGACY_NONCE_ACTION )){
                wp_send_json_error( 'Invalid Request' );
            }

            $postsQuery = isset( $_POST['queryAttr'] ) ? Posts::sanitize_array( map_deep( wp_unslash( $_POST['queryAttr'] ), 'sanitize_text_field' ) ) : [];
            $postsQuery = is_array( $postsQuery ) ? $postsQuery : [];
            $pageNumber = isset( $_POST['pageNumber'] ) ? (int) sanitize_text_field( wp_unslash( $_POST['pageNumber'] ) ) : 1;
            $pageNumber = max( 1, $pageNumber );

            wp_send_json_success( Posts::getPosts( [ 'postsQuery' => $this->verifiedQuery( $this->cappedQuery( $postsQuery ) ) ], $pageNumber ) );
        }
    }
    new PostsAjax();
}