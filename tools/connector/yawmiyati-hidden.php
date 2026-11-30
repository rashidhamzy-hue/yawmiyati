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

// Visitors who are not signed in never see a page: one plain "closed" page instead of any front-end page.
// Untouched: wp-admin, wp-login, the REST API (/wp-json), admin-ajax, cron, WooCommerce's authorisation and
// callback endpoints (/wc-auth/, /wc-api/, ?wc-api=) that store links such as Taager's use.
add_action('template_redirect', function () {
  if (is_user_logged_in() || wp_doing_ajax() || wp_doing_cron() || (defined('REST_REQUEST') && REST_REQUEST)) return;
  $uri = $_SERVER['REQUEST_URI'] ?? '/';
  if (isset($_GET['wc-api']) || strpos($uri, '/wc-auth/') !== false || strpos($uri, '/wc-api/') !== false) return;
  if (function_exists('nocache_headers')) nocache_headers();
  status_header(200);
  header('Content-Type: text/html; charset=utf-8');
  header('X-Robots-Tag: noindex, nofollow', true);
  echo '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><title>Closed</title></head><body style="font-family:sans-serif;margin:20vh auto;max-width:28rem;text-align:center;color:#555">This site is not open to visitors.</body></html>';
  exit;
}, 0);

