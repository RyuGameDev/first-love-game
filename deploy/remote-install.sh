#!/bin/sh
# Runs on the VPS after deploy-web-preview.ps1 uploads a private staging dir.
# It never overwrites an unrelated vhost or an unmanaged web root.
set -eu

if [ "$#" -ne 4 ]; then
    echo "usage: remote-install.sh STAGE RELEASE_ID ARCHIVE_SHA256 CONFIG_SHA256" >&2
    exit 64
fi

stage=$1
release_id=$2
expected_archive_sha=$3
expected_config_sha=$4

case "$stage" in
    /tmp/first-love-preview-*) ;;
    *) echo "unsafe staging path: $stage" >&2; exit 65 ;;
esac

case "$release_id" in
    *[!A-Za-z0-9._-]*|'') echo "invalid release id" >&2; exit 65 ;;
esac

case "$expected_archive_sha$expected_config_sha" in
    *[!A-Fa-f0-9]*|'') echo "invalid checksum" >&2; exit 65 ;;
esac

web_root=/var/www/first-love-preview
releases_dir=$web_root/releases
release_dir=$releases_dir/$release_id
current_link=$web_root/current
marker=$web_root/.first-love-managed
available_dir=/etc/nginx/sites-available
enabled_dir=/etc/nginx/sites-enabled
site_name=first-love-preview.conf
available_site=$available_dir/$site_name
enabled_site=$enabled_dir/$site_name
archive=$stage/site.tar.gz
incoming_config=$stage/$site_name

cleanup_stage() {
    rm -rf -- "$stage"
}
trap cleanup_stage EXIT HUP INT TERM

fail() {
    echo "deploy refused: $*" >&2
    exit 1
}

for command_name in nginx sha256sum tar grep find readlink; do
    command -v "$command_name" >/dev/null 2>&1 || fail "missing command: $command_name"
done

[ -d "$available_dir" ] || fail "$available_dir is missing; install the Debian/Ubuntu nginx layout first"
[ -d "$enabled_dir" ] || fail "$enabled_dir is missing; install the Debian/Ubuntu nginx layout first"
[ -f "$archive" ] || fail "uploaded site archive is missing"
[ -f "$incoming_config" ] || fail "uploaded nginx config is missing"

actual_archive_sha=$(sha256sum "$archive" | awk '{print $1}')
actual_config_sha=$(sha256sum "$incoming_config" | awk '{print $1}')
[ "$actual_archive_sha" = "$expected_archive_sha" ] || fail "site archive checksum mismatch"
[ "$actual_config_sha" = "$expected_config_sha" ] || fail "nginx config checksum mismatch"

# Reject absolute paths and parent-directory traversal before extraction.
if tar -tzf "$archive" | grep -Eq '(^/|(^|/)\.\.(/|$))'; then
    fail "unsafe path found in site archive"
fi

# Audit existing production state before making any production change.
nginx -t >/dev/null 2>&1 || fail "existing nginx configuration is already invalid"

if [ -e "$available_site" ]; then
    [ -f "$available_site" ] || fail "$available_site exists but is not a regular file"
    grep -Fq '# Managed by the First Love deploy helper.' "$available_site" || fail "$available_site is not managed by this project"
    existing_config_sha=$(sha256sum "$available_site" | awk '{print $1}')
    [ "$existing_config_sha" = "$expected_config_sha" ] || fail "$available_site differs; refusing to overwrite it"
fi

if [ -e "$enabled_site" ] || [ -L "$enabled_site" ]; then
    [ -L "$enabled_site" ] || fail "$enabled_site exists but is not a symlink"
    enabled_target=$(readlink -f "$enabled_site")
    [ "$enabled_target" = "$available_site" ] || fail "$enabled_site points to an unrelated file"
fi

# An exact IP server_name elsewhere would make routing ambiguous. Ignore this
# project's own enabled symlink, but refuse every other claimant.
conflicts=$(grep -RlsE 'server_name[[:space:]]+45[.]13[.]237[.]226([[:space:];])' "$enabled_dir" 2>/dev/null || true)
for conflict in $conflicts; do
    conflict_target=$(readlink -f "$conflict" 2>/dev/null || printf '%s' "$conflict")
    [ "$conflict_target" = "$available_site" ] || fail "IP vhost already claimed by $conflict"
done

if [ -d "$web_root" ]; then
    first_entry=$(find "$web_root" -mindepth 1 -maxdepth 1 -print -quit)
    if [ -n "$first_entry" ] && [ ! -f "$marker" ]; then
        fail "$web_root contains unmanaged data"
    fi
elif [ -e "$web_root" ]; then
    fail "$web_root exists but is not a directory"
fi

if [ -e "$current_link" ] || [ -L "$current_link" ]; then
    [ -L "$current_link" ] || fail "$current_link is not a managed symlink"
    old_current=$(readlink "$current_link")
    case "$old_current" in
        releases/*) ;;
        *) fail "$current_link points outside the managed releases directory" ;;
    esac
else
    old_current=
fi

[ ! -e "$release_dir" ] && [ ! -L "$release_dir" ] || fail "release already exists: $release_id"

created_available=0
created_enabled=0
created_release=0
switched_current=0

rollback() {
    rollback_status=$?
    trap - EXIT HUP INT TERM

    if [ "$switched_current" -eq 1 ]; then
        rollback_link=$web_root/.current.rollback-$release_id
        if [ -n "$old_current" ]; then
            ln -s "$old_current" "$rollback_link"
            mv -Tf "$rollback_link" "$current_link"
        else
            rm -f -- "$current_link"
        fi
    fi

    [ "$created_enabled" -eq 0 ] || rm -f -- "$enabled_site"
    [ "$created_available" -eq 0 ] || rm -f -- "$available_site"
    [ "$created_release" -eq 0 ] || rm -rf -- "$release_dir"
    rm -rf -- "$stage"
    exit "$rollback_status"
}
trap rollback EXIT HUP INT TERM

install -d -m 0755 "$web_root" "$releases_dir"
if [ ! -f "$marker" ]; then
    printf '%s\n' 'Managed by the First Love deploy helper.' > "$marker"
    chmod 0644 "$marker"
fi

install -d -m 0755 "$release_dir"
created_release=1
tar -xzf "$archive" --no-same-owner --no-same-permissions -C "$release_dir"
[ -f "$release_dir/index.html" ] || fail "release has no index.html at its root"
find "$release_dir" -type d -exec chmod 0755 {} \;
find "$release_dir" -type f -exec chmod 0644 {} \;

if [ ! -e "$available_site" ]; then
    install -o root -g root -m 0644 "$incoming_config" "$available_site"
    created_available=1
fi

if [ ! -e "$enabled_site" ] && [ ! -L "$enabled_site" ]; then
    ln -s "$available_site" "$enabled_site"
    created_enabled=1
fi

# Test the full nginx configuration before switching the public release.
nginx -t

next_link=$web_root/.current.next-$release_id
ln -s "releases/$release_id" "$next_link"
mv -Tf "$next_link" "$current_link"
switched_current=1

if command -v systemctl >/dev/null 2>&1; then
    if systemctl is-active --quiet nginx; then
        systemctl reload nginx
    else
        systemctl start nginx
    fi
elif command -v service >/dev/null 2>&1; then
    service nginx reload || service nginx start
else
    nginx -s reload
fi

printf '%s\n' "$release_id" > "$web_root/LAST_RELEASE"
chmod 0644 "$web_root/LAST_RELEASE"

switched_current=0
created_release=0
created_available=0
created_enabled=0
trap cleanup_stage EXIT HUP INT TERM

echo "deployed_release=$release_id"
echo "web_root=$current_link"
echo "url=http://45.13.237.226/"
