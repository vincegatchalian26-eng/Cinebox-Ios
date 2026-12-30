#!/bin/bash
# Builds an unsigned release IPA (Payload/CineBox.app) for manual signing, e.g. with ESign.
# Requires macOS with Xcode and CocoaPods. Run from anywhere: mobile/scripts/make-unsigned-ipa.sh
set -euo pipefail
cd "$(dirname "$0")/.."

if [ "$(uname)" != "Darwin" ]; then
  echo "This script needs macOS (Xcode). On Linux, use .github/workflows/build-ios-ipa.yml instead." >&2
  exit 1
fi

if [ ! -d ios/CineBox.xcodeproj ] && [ ! -d ios/CineBox ]; then
  npx expo prebuild --platform ios --no-install
fi
(cd ios && pod install)

xcodebuild \
  -workspace ios/CineBox.xcworkspace \
  -scheme CineBox \
  -configuration Release \
  -destination 'generic/platform=iOS' \
  -derivedDataPath ios/build \
  CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY="" \
  clean build

rm -rf Payload CineBox-unsigned.ipa
mkdir Payload
cp -R ios/build/Build/Products/Release-iphoneos/CineBox.app Payload/
zip -qry CineBox-unsigned.ipa Payload
rm -rf Payload

echo "Created $(pwd)/CineBox-unsigned.ipa — import this file into ESign and sign it."
