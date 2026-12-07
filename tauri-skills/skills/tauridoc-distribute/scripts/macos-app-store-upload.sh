#!/usr/bin/env sh
# Source: references/distribute/app-store.md (macOS Build / Upload)
# Requires: APPNAME, a "Mac Installer Distribution" signing identity, APPLE_API_KEY_ID, APPLE_API_ISSUER,
# and the key saved as AuthKey_<APPLE_API_KEY_ID>.p8 in ./private_keys, ~/private_keys, ~/.private_keys or ~/.appstoreconnect/private_keys
set -e
cargo tauri build --no-bundle
cargo tauri bundle --bundles app --target universal-apple-darwin --config src-tauri/tauri.appstore.conf.json
xcrun productbuild --sign "<certificate signing identity>" --component "target/universal-apple-darwin/release/bundle/macos/$APPNAME.app" /Applications "$APPNAME.pkg"
xcrun altool --upload-app --type macos --file "$APPNAME.pkg" --apiKey $APPLE_API_KEY_ID --apiIssuer $APPLE_API_ISSUER
