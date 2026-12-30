<?php
/**
 * Plugin Name: Yawmiyati orders (backstage only)
 * Description: Finds an order by Yawmiyati's own order number and refuses to make the same order twice. docs/handoff/ORDER-NEVER-LOST.md.
 */
if (!defined('ABSPATH')) exit;

const YM_ORDER_NUMBER = '/^[A-Z]{2}-[0-9]{7}$/';

/**
 * The orders with this number, oldest first. Orders in the bin count too: what arrived once is never made again.
 * It asks the table WooCommerce itself keeps orders in, by our number, so the number of orders does not matter.
 * It throws when the database does not answer: "I could not look" is never told as "it is not here".
 */
function ym_orders_by_number(string $number): array {
  global $wpdb;
  if (!preg_match(YM_ORDER_NUMBER, $number)) return [];
  $own = class_exists('\\Automattic\\WooCommerce\\Utilities\\OrderUtil') && \Automattic\WooCommerce\Utilities\OrderUtil::custom_orders_table_usage_is_enabled();
  $table = $own ? $wpdb->prefix . 'wc_orders_meta' : $wpdb->postmeta; $id = $own ? 'order_id' : 'post_id';
  $ids = $wpdb->get_col($wpdb->prepare("SELECT DISTINCT $id FROM $table WHERE meta_key = 'ym_order_number' AND meta_value = %s ORDER BY $id LIMIT 5", $number));
  if ($wpdb->last_error) throw new RuntimeException('ym_order_search');
  $found = [];
  foreach ($ids as $one) { $o = wc_get_order((int) $one); if ($o && $o->get_type() === 'shop_order') $found[] = $o; }
  return $found;
}
function ym_order_answer(array $orders): array {
  $o = $orders[0] ?? null;
  return ['id' => $o ? $o->get_id() : null, 'event' => $o ? (string) $o->get_meta('ym_event_id') : null, 'count' => count($orders)];
}

// GET /wp-json/wc-ym/v1/order?number=SA-1234567 with the WooCommerce key ("wc-" makes WooCommerce check the key itself).
// Answers {id, event, count}; id null = this number is not here. Nothing about a person.
add_action('rest_api_init', function () {
  register_rest_route('wc-ym/v1', '/order', [
    'methods' => 'GET',
    'permission_callback' => function () { return function_exists('wc_rest_check_post_permissions') && wc_rest_check_post_permissions('shop_order', 'read'); },
    'args' => ['number' => ['required' => true, 'type' => 'string', 'validate_callback' => function ($v) { return is_string($v) && preg_match(YM_ORDER_NUMBER, $v) === 1; }]],
    'callback' => function ($request) {
      try { $r = new WP_REST_Response(ym_order_answer(ym_orders_by_number($request['number']))); } catch (Throwable $e) { return new WP_Error('ym_order_search', 'The search failed.', ['status' => 503]); }
      $r->header('Cache-Control', 'no-store'); return $r;
    },
  ]);
});

// Making an order: one at a time for each number, and never a second one. The lock is the database's own and ends with the request, whatever happens.
add_filter('woocommerce_rest_pre_insert_shop_order_object', function ($order, $request, $creating) {
  if (!$creating || is_wp_error($order)) return $order;
  $number = '';
  foreach ((array) $request['meta_data'] as $m) if (is_array($m) && ($m['key'] ?? '') === 'ym_order_number') $number = (string) ($m['value'] ?? '');
  if (!preg_match(YM_ORDER_NUMBER, $number)) return $order; // not one of ours: nothing changes
  global $wpdb;
  $got = $wpdb->get_var($wpdb->prepare('SELECT GET_LOCK(%s, 10)', 'ym_order_' . DB_NAME . $wpdb->prefix . $number));
  // Another request is making this very order right now. 503 = "ask again": the sender looks first.
  if ((string) $got !== '1') return new WP_Error('ym_order_busy', 'This order is being made.', ['status' => 503]);
  try { $there = ym_orders_by_number($number); } catch (Throwable $e) { return new WP_Error('ym_order_search', 'The search failed.', ['status' => 503]); }
  return $there ? new WP_Error('ym_order_exists', 'This order is here already.', ['status' => 409] + ym_order_answer($there)) : $order;
}, 10, 3);

// ---- the watcher's look (docs/handoff/WATCH.md) ----
// POST /wp-json/wc-ym/v1/look with the WooCommerce key. POST, because WooCommerce lets only a key that may write use it: the same right an order needs.
// It changes nothing. Answers which version of this file runs here, whether the site can look for an order, and, when asked ("daily"), what waits for an
// update and when the certificates end. No order, no product, nothing about a person.
function ym_certificate_end(string $host): ?string {
  $c = stream_context_create(['ssl' => ['capture_peer_cert' => true, 'SNI_enabled' => true, 'peer_name' => $host]]);
  $s = @stream_socket_client('ssl://' . $host . ':443', $no, $why, 8, STREAM_CLIENT_CONNECT, $c);
  if (!$s) return null;
  $cert = openssl_x509_parse(stream_context_get_params($s)['options']['ssl']['peer_certificate']); fclose($s);
  return isset($cert['validTo_time_t']) ? gmdate('c', $cert['validTo_time_t']) : null;
}
function ym_waiting_updates(): array {
  $wait = [];
  $core = get_site_transient('update_core');
  foreach ((array) ($core->updates ?? []) as $u) if (($u->response ?? '') === 'upgrade') { $wait[] = ['what' => 'WordPress', 'to' => (string) ($u->current ?? '')]; break; }
  $plugins = get_site_transient('update_plugins');
  if (!function_exists('get_plugins')) require_once ABSPATH . 'wp-admin/includes/plugin.php';
  $names = get_plugins();
  foreach ((array) ($plugins->response ?? []) as $file => $u) $wait[] = ['what' => mb_substr(wp_strip_all_tags((string) ($names[$file]['Name'] ?? $file)), 0, 60), 'to' => (string) ($u->new_version ?? '')];
  return $wait;
}
add_action('rest_api_init', function () {
  register_rest_route('wc-ym/v1', '/look', [
    'methods' => 'POST',
    'permission_callback' => function () { return function_exists('wc_rest_check_post_permissions') && wc_rest_check_post_permissions('shop_order', 'create'); },
    'callback' => function ($request) {
      $say = ['file' => substr(hash_file('sha256', __FILE__), 0, 16)];
      try { ym_orders_by_number('XX-0000000'); $say['search'] = true; } catch (Throwable $e) { $say['search'] = false; }
      if ($request->get_param('daily') === true) {
        $host = (string) wp_parse_url(home_url(), PHP_URL_HOST); $shop = preg_replace('/^ops-[a-z]{2}\./', '', $host);
        $say['updates'] = ym_waiting_updates(); $say['certificates'] = [];
        foreach (array_unique([$host, $shop]) as $h) $say['certificates'][] = ['host' => $h, 'ends' => ym_certificate_end($h)];
      }
      $r = new WP_REST_Response($say); $r->header('Cache-Control', 'no-store'); return $r;
    },
  ]);
});
