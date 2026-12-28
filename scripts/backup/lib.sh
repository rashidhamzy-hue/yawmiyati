# Shared by dump.sh and restore-test.sh. The repository and its workflow logs are PUBLIC.
# Rule: nothing a tool prints ever reaches the log. Standard output and standard error of the whole script go to a private file
# that is deleted at the end; only say() writes to the log, and it takes fixed sentences and whole numbers, never a tool's own words.
set -euo pipefail
set +x
umask 077
exec 9>&1
WORK="$(mktemp -d "${RUNNER_TEMP:-/tmp}/yaw-backup.XXXXXX")"
exec >"$WORK/private.log" 2>&1
STEP="start"; PASS=""
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PG="${PG_BIN:-/usr/lib/postgresql/17/bin}"
BUCKET="yawmiyati-backups"
NAME_RE='^yawmiyati-[0-9]{8}T[0-9]{6}Z\.dump\.gpg$'

# Second lock behind the rule above: a line that holds any secret, whole, is withheld.
say() {
  local s v
  for v in SUPABASE_DB_URL BACKUP_PASSPHRASE R2_BACKUP_ENDPOINT R2_BACKUP_ACCESS_KEY_ID R2_BACKUP_SECRET_ACCESS_KEY PASS PGPASSWORD; do
    s="${!v:-}"
    if [ -n "$s" ] && [[ "$*" == *"$s"* ]]; then printf 'A line was withheld because it held a secret.\n' >&9; return 0; fi
  done
  printf '%s\n' "$*" >&9
}
die() { : >"$WORK/said"; say "FAILED: $*"; exit 1; }
num() { [[ "${1:-}" =~ ^[0-9]+$ ]] && printf '%s' "$1" || printf '?'; }
finish() {
  local code=$?
  [ "$code" = 0 ] || [ -e "$WORK/said" ] || say "FAILED while: $STEP. No detail is printed, because this log is public."
  if declare -F cleanup >/dev/null; then cleanup || true; fi
  GNUPGHOME="$WORK/gnupg" gpgconf --kill gpg-agent || true
  rm -rf "$WORK"
  exit "$code"
}
trap finish EXIT
trap 'exit 1' INT TERM HUP

need() { local v; for v in "$@"; do [ -n "${!v:-}" ] || die "the repository secret $v is missing or empty."; done; }

check_passphrase() {
  need BACKUP_PASSPHRASE
  [[ "$BACKUP_PASSPHRASE" =~ [[:space:]] ]] && die "BACKUP_PASSPHRASE holds a space or a line break. Use letters and digits only."
  [ "${#BACKUP_PASSPHRASE}" -ge 24 ] || die "BACKUP_PASSPHRASE is shorter than 24 characters."
}
# The passphrase goes in on its own file descriptor, never on a command line.
crypt() { mkdir -p "$WORK/gnupg"; GNUPGHOME="$WORK/gnupg" gpg --batch --yes --quiet --no-tty --pinentry-mode loopback --passphrase-fd 7 "$@" 7<<<"$BACKUP_PASSPHRASE"; }
encrypt() { crypt --symmetric --cipher-algo AES256 --s2k-mode 3 --s2k-digest-algo SHA512 --s2k-count 65011712 --compress-algo none --output "$1"; }
decrypt() { crypt --decrypt "$1"; }

# Tables named in a backup's list of contents; the data of a table and the tie of a partition are lines of their own there.
toc_tables() { grep -vE ' TABLE (DATA|ATTACH) ' "$WORK/toc" | grep -cE '^[0-9]+; [0-9]+ [0-9]+ TABLE [^ ]+ '; }

r2_setup() {
  need R2_BACKUP_ENDPOINT R2_BACKUP_ACCESS_KEY_ID R2_BACKUP_SECRET_ACCESS_KEY
  local e="${R2_BACKUP_ENDPOINT%/}"
  [[ "$e" =~ ^https://[a-z0-9.-]+\.r2\.cloudflarestorage\.com$ || -n "${BACKUP_SELFTEST:-}" ]] ||
    die "R2_BACKUP_ENDPOINT must look like https://<letters and digits>.r2.cloudflarestorage.com, with nothing after it."
  export AWS_ACCESS_KEY_ID="$R2_BACKUP_ACCESS_KEY_ID" AWS_SECRET_ACCESS_KEY="$R2_BACKUP_SECRET_ACCESS_KEY" AWS_DEFAULT_REGION=auto \
    AWS_ENDPOINT_URL="$e" AWS_REQUEST_CHECKSUM_CALCULATION=when_required AWS_RESPONSE_CHECKSUM_VALIDATION=when_required \
    AWS_PAGER="" AWS_EC2_METADATA_DISABLED=true AWS_CONFIG_FILE=/dev/null AWS_SHARED_CREDENTIALS_FILE=/dev/null
}
# Every backup in the bucket, oldest first. Anything with another name is ignored and never deleted.
r2_list() {
  aws s3api list-objects-v2 --bucket "$BUCKET" --prefix yawmiyati- --query 'Contents[].Key' --output text >"$WORK/keys" 2>"$WORK/r2err" || r2_fail "read the bucket"
  tr '\t' '\n' <"$WORK/keys" | { grep -E "$NAME_RE" || true; } | sort
}
r2_fail() {
  if grep -qiE 'NoSuchBucket' "$WORK/r2err"; then die "could not $1: there is no bucket named $BUCKET."
  elif grep -qiE 'AccessDenied|Forbidden|403|Unauthorized|401|InvalidAccessKeyId|SignatureDoesNotMatch|InvalidArgument' "$WORK/r2err"; then die "could not $1: Cloudflare refused the key. Check the three R2_BACKUP secrets and that the key covers $BUCKET with Object Read & Write."
  else die "could not $1: no usable answer from Cloudflare R2."; fi
}
