# Connector site files

- `robots.txt` — goes in the site root (`public_html`): search engines stay out.
- `yawmiyati-hidden.php` — goes in `wp-content/mu-plugins/` (a must-use plugin: always on, cannot be switched off in wp-admin). It sends `X-Robots-Tag: noindex, nofollow`, keeps "Discourage search engines" on, keeps WooCommerce "Coming soon" on for the whole site, and turns off registration, reviews and comments. It does not touch wp-admin or the REST API.
- `yawmiyati-orders.php` — goes in `wp-content/mu-plugins/` too: finds an order by our own order number for our server only, and refuses to make the same number twice (`docs/handoff/ORDER-NEVER-LOST.md`, section 4).

Upload with the workflow "Connector site files (Hostinger)" (inputs from the Hostinger tool `hosting_files_generate-upload-url`). Then run `node scripts/check-connector-hidden.mjs https://ops-<market>.yawmiyati.shop`.
