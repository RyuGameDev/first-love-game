#!/usr/bin/env bash
# Build an isolated arm64 Expo development APK on the configured VPS.
set -Eeuo pipefail

if [[ $# -ne 3 ]]; then
  echo "usage: build-android-dev-vps.sh ARCHIVE_NAME RELEASE_ID ARCHIVE_SHA256" >&2
  exit 64
fi

archive_name=$1
release_id=$2
expected_sha=$3

case "$archive_name" in
  first-love-dev-source-*.tar.gz) ;;
  *) echo "invalid archive name: $archive_name" >&2; exit 65 ;;
esac

case "$release_id" in
  *[!A-Za-z0-9._-]*|'') echo "invalid release id: $release_id" >&2; exit 65 ;;
esac

case "$expected_sha" in
  *[!A-Fa-f0-9]*|'') echo "invalid archive checksum" >&2; exit 65 ;;
esac

build_root=/root/first-love-builds
archive=$build_root/incoming/$archive_name
release_dir=$build_root/releases/$release_id
log_file=$release_dir/build.log

[[ -f "$archive" ]] || { echo "archive missing: $archive" >&2; exit 66; }
[[ ! -e "$release_dir" ]] || { echo "release already exists: $release_dir" >&2; exit 66; }

actual_sha=$(sha256sum "$archive" | awk '{print $1}')
[[ "$actual_sha" == "$expected_sha" ]] || {
  echo "archive checksum mismatch: $actual_sha" >&2
  exit 66
}

if tar -tzf "$archive" | grep -Eq '(^/|(^|/)\.\.(/|$))'; then
  echo "unsafe path found in archive" >&2
  exit 66
fi

install -d -m 0700 "$release_dir"
exec >"$log_file" 2>&1

on_error() {
  status=$?
  printf 'BUILD_FAILED exit=%s\n' "$status"
  exit "$status"
}
trap on_error ERR

export JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64
export ANDROID_HOME=/opt/android-sdk
export ANDROID_SDK_ROOT=/opt/android-sdk
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
export NODE_ENV=development
export CI=1
export GRADLE_OPTS='-Dorg.gradle.daemon=false -Dorg.gradle.workers.max=2 -Xmx6g -Dfile.encoding=UTF-8'

echo "BUILD_RELEASE=$release_id"
echo "SOURCE_SHA256=$actual_sha"
echo "STARTED_AT=$(date --iso-8601=seconds)"

tar -xzf "$archive" --no-same-owner --no-same-permissions -C "$release_dir"
cd "$release_dir"

npm ci
npx expo install --check
npx expo-doctor
npm run typecheck
npm run validate:story
npm run test:save-restart
npx expo prebuild --platform android --clean --no-install

cd android
./gradlew --no-daemon --max-workers=2 :app:assembleDebug -PreactNativeArchitectures=arm64-v8a

apk=app/build/outputs/apk/debug/app-debug.apk
[[ -f "$apk" ]] || { echo "APK missing after successful Gradle run" >&2; exit 67; }

package_name=$($ANDROID_HOME/build-tools/36.0.0/aapt dump badging "$apk" | sed -n "s/^package: name='\([^']*\)'.*/\1/p" | head -n 1)
[[ "$package_name" == "com.ryudev.firstlove" ]] || {
  echo "unexpected APK package: $package_name" >&2
  exit 67
}

unzip -t "$apk"
apk_sha=$(sha256sum "$apk" | awk '{print $1}')
apk_size=$(stat -c '%s' "$apk")

echo "APK_PATH=$release_dir/android/$apk"
echo "APK_PACKAGE=$package_name"
echo "APK_BYTES=$apk_size"
echo "APK_SHA256=$apk_sha"
echo "FINISHED_AT=$(date --iso-8601=seconds)"
echo "BUILD_COMPLETE"
