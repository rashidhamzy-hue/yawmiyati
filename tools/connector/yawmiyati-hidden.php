<?php
/**
 * Plugin Name: Yawmiyati connector (backstage only)
 * Description: This WooCommerce site only holds the Taager plugin and answers the Yawmiyati backend. Shoppers and search engines never see it.
 */
if (!defined('ABSPATH')) exit;
// Search engines stay out (header on every response, including the REST API).
add_action('send_headers', function () { header('X-Robots-Tag: noindex, nofollow', true); });
add_filter('rest_post_dispatch', function ($r) { if ($r instanceof WP_HTTP_Response) $r->header('X-Robots-Tag', 'noindex, nofollow'); return $r; });
add_filter('pre_option_blog_public', function () { return '0'; });
// Visitors see WooCommerce "Coming soon" on the whole site (wp-admin and the REST API are not affected).
add_filter('pre_option_woocommerce_coming_soon', function () { return 'yes'; });
add_filter('pre_option_woocommerce_store_pages_only', function () { return 'no'; });
// No customer features.
add_filter('pre_option_users_can_register', function () { return '0'; });
add_filter('pre_option_woocommerce_enable_myaccount_registration', function () { return 'no'; });
add_filter('pre_option_woocommerce_enable_signup_and_login_from_checkout', function () { return 'no'; });
add_filter('pre_option_woocommerce_enable_checkout_login_reminder', function () { return 'no'; });
add_filter('pre_option_woocommerce_enable_reviews', function () { return 'no'; });
add_filter('pre_option_default_comment_status', function () { return 'closed'; });
