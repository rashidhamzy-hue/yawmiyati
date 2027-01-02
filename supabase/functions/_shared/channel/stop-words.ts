// Why an ad stopped, in the owner's plain words: Telegram and the Analytics page say the same.
const STOPPED: Record<string, string> = {
  owner: "You stopped it.", order_wrong: "An order was wrong in Taager.", no_numbers: "No fresh numbers for two days.",
  ads_off: "Ads were switched off.", platform_off: "This platform was switched off.", money_changed: "The kind of money changed.", credit_ended: "The free credit ended. Nothing moves to a card.", store_hidden: "The store is hidden.", ordering_off: "Ordering is off.", quiet_opening: "The store is in its quiet opening: no ads until you end it.", page_down: "The store or its ordering is down.",
  out_of_stock: "Out of stock at Taager.", product_hidden: "The product is no longer shown.", nearly_out: "Taager has only a few left.", pieces_unknown: "One of the bundle's pieces is not in our list, so its stock is unknown.", video_retired: "The video was taken back.", price_changed: "The price changed, so the video is no longer true.", offer_ended: "The offer in the video ended.", refused_orders: "Too many of its orders were refused or false.",
  too_expensive: "It cost too much for each order.", loses_money: "Refused orders and the ad cost more than it earned.", three_bad_days: "Three days in a row were too expensive.", limit_lowered: "Your limit no longer has room for it.", stopped_there: "It was switched off in the ads account.", rejected: "The platform rejected it. Tell Claude.",
  credit_not_yet: "The free credit begins later.", no_forms: "It used its fixed sum and nobody opened the order form.", no_orders: "It used its fixed sum without one order.", overspent: "The platform took more today than its own rules allow.",
  sync_too_old: "Taager gives no quantity for Iraq, and it was last read more than 24 hours ago. Press \"Taager sync\" first.",
  sync_late: "The Taager sync is late (24 hours in Iraq, 48 elsewhere). Run Taager sync first.",
  lost_test: "The other opening won the test.", no_visitors_audience: "There is no list of past visitors yet.", brand_share: "Videos about the shop would take more than 15% of the ads.", cap_reached: "It used the amount set aside for it.",
};
export const stopWhy = (k: string): string => STOPPED[k] ?? k.replace(/_/g, " ") + ".";
