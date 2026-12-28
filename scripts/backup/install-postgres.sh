#!/usr/bin/env bash
# PostgreSQL 17 from PostgreSQL's own package site (GitHub's machines carry 16, which refuses to copy a newer database). No secret is present in this step.
set -euo pipefail
case "${1:-}" in postgresql-17|postgresql-client-17) ;; *) echo "usage: $0 postgresql-17|postgresql-client-17"; exit 2;; esac
sudo apt-get update -q >/dev/null && sudo apt-get install -y -q postgresql-common ca-certificates >/dev/null
sudo /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y >/dev/null
echo "create_main_cluster = false" | sudo tee -a /etc/postgresql-common/createcluster.conf >/dev/null
sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -q "$1" >/dev/null
/usr/lib/postgresql/17/bin/pg_dump --version
