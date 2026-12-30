#!/usr/bin/env bash
# A practice order site on this machine: the newest WordPress and WooCommerce with our own files from tools/connector/, for scripts/order-site-test.ts.
# Nothing here touches a real site. Needs php (mysqli, curl, gd), mariadb-server, curl, unzip. Usage: scripts/local-woo/up.sh <empty folder> [hpos|posts]
set -euo pipefail
W=$(mkdir -p "$1" && cd "$1" && pwd); MODE=${2:-hpos}; HERE=$(cd "$(dirname "$0")/../.." && pwd); mkdir -p "$W/dl" "$W/run"
wp() { php -d memory_limit=1G -d error_reporting=0 "$W/dl/wp-cli.phar" --allow-root --path="$W/site/wordpress" "$@"; }
if [ ! -d "$W/site" ]; then
  curl -fsSL -o "$W/dl/wp.zip" https://wordpress.org/latest.zip & curl -fsSL -o "$W/dl/woo.zip" https://downloads.wordpress.org/plugin/woocommerce.zip &
  curl -fsSL -o "$W/dl/wp-cli.phar" https://raw.githubusercontent.com/wp-cli/builds/gh-pages/phar/wp-cli.phar & wait
  unzip -q "$W/dl/wp.zip" -d "$W/site"; unzip -q "$W/dl/woo.zip" -d "$W/site/wordpress/wp-content/plugins"
fi
[ -d "$W/db" ] || mariadb-install-db --no-defaults --user="$(id -un)" --datadir="$W/db" --auth-root-authentication-method=normal >/dev/null
if ! mariadb-admin --no-defaults -uroot -S "$W/run/s.sock" ping >/dev/null 2>&1; then
  setsid mariadbd --no-defaults --user="$(id -un)" --datadir="$W/db" --socket="$W/run/s.sock" --port=33306 --bind-address=127.0.0.1 --pid-file="$W/run/pid" >"$W/db.log" 2>&1 &
  for _ in $(seq 40); do mariadb-admin --no-defaults -uroot -S "$W/run/s.sock" ping >/dev/null 2>&1 && break; sleep .5; done
fi
mariadb --no-defaults -uroot -S "$W/run/s.sock" -e "create database if not exists wp; create user if not exists 'wp'@'127.0.0.1' identified by 'wp'; create user if not exists 'wp'@'localhost' identified by 'wp'; grant all on wp.* to 'wp'@'127.0.0.1'; grant all on wp.* to 'wp'@'localhost'"
if [ ! -f "$W/site/wordpress/wp-config.php" ]; then
  wp config create --dbname=wp --dbuser=wp --dbpass=wp --dbhost=127.0.0.1:33306 --skip-check
  sed -i "s/^<?php/<?php \$_SERVER['HTTPS']='on';/" "$W/site/wordpress/wp-config.php" # the real sites answer over https only
  wp core install --url=http://127.0.0.1:8099 --title=ops --admin_user=a --admin_password=a --admin_email=a@example.com --skip-email
  wp plugin activate woocommerce; wp rewrite structure '/%postname%/'
fi
mkdir -p "$W/site/wordpress/wp-content/mu-plugins"; cp "$HERE"/tools/connector/*.php "$W/site/wordpress/wp-content/mu-plugins/"
wp eval-file "$HERE/scripts/local-woo/prepare.php" "$MODE"
[ -f "$W/run/php.pid" ] && kill "$(cat "$W/run/php.pid")" 2>/dev/null && sleep 1 || true
cd "$W/site/wordpress"; PHP_CLI_SERVER_WORKERS=12 setsid php -d memory_limit=512M -S 127.0.0.1:8099 -t . >"$W/php.log" 2>&1 & echo $! >"$W/run/php.pid"; sleep 1; echo "http://127.0.0.1:8099 ($MODE)"
