#!/bin/bash
# Builds CineBox for Android as an installable release APK signed with the debug key, ready to sideload.
# Needs Node, Java 17+ and the Android SDK (ANDROID_HOME or ANDROID_SDK_ROOT). Run from anywhere: mobile/scripts/make-apk.sh
set -euo pipefail
cd "$(dirname "$0")/.."

if [ -z "${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}" ]; then
  echo "This script needs the Android SDK. Set ANDROID_HOME, or run it in Codemagic's android-apk workflow." >&2
  exit 1
fi

npx expo prebuild --platform android --no-install
(cd android && ./gradlew assembleRelease --no-daemon)

cp android/app/build/outputs/apk/release/app-release.apk CineBox-android.apk
echo "Created $(pwd)/CineBox-android.apk — open it on your Android phone to install."
