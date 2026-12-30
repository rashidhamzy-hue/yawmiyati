<?php
// Practice site only: two WooCommerce keys (one may write, one may only read), three products, and where WooCommerce keeps its orders.
global $wpdb; $hpos = ($args[0] ?? 'hpos') === 'hpos';
foreach (['a' => 'read_write', 'b' => 'read'] as $c => $may) {
  $key = 'ck_' . str_repeat($c, 40);
  $wpdb->delete($wpdb->prefix . 'woocommerce_api_keys', ['description' => $c]);
  $wpdb->insert($wpdb->prefix . 'woocommerce_api_keys', ['user_id' => 1, 'description' => $c, 'permissions' => $may, 'consumer_key' => wc_api_hash($key), 'consumer_secret' => 'cs_' . str_repeat($c, 40), 'truncated_key' => substr($key, -7)]);
}
for ($i = 1; $i <= 3; $i++) if (!wc_get_product_id_by_sku('T' . $i)) { $p = new WC_Product_Simple(); $p->set_name('t' . $i); $p->set_sku('T' . $i); $p->set_regular_price('10'); $p->save(); }
wc_get_container()->get(\Automattic\WooCommerce\Internal\DataStores\Orders\DataSynchronizer::class)->create_database_tables();
// Every start is an empty order list: WooCommerce refuses to change the place while orders are there.
$wpdb->query("DELETE m FROM {$wpdb->postmeta} m JOIN {$wpdb->posts} p ON p.ID = m.post_id WHERE p.post_type IN ('shop_order', 'shop_order_placehold')"); $wpdb->query("DELETE FROM {$wpdb->posts} WHERE post_type IN ('shop_order', 'shop_order_placehold')");
foreach (['wc_orders', 'wc_orders_meta', 'wc_order_addresses', 'wc_order_operational_data'] as $t) $wpdb->query("DELETE FROM {$wpdb->prefix}$t WHERE 1 = 1");
update_option('woocommerce_custom_orders_table_data_sync_enabled', 'no'); update_option('woocommerce_custom_orders_table_enabled', $hpos ? 'yes' : 'no');
echo WC()->version . ' ' . get_option('woocommerce_custom_orders_table_enabled') . "\n";
