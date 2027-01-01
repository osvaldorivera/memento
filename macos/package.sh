#!/bin/sh
set -eu
app='downloads/memento.app'
sign() {
  if [ -n "${MEMENTO_SIGN_ID:-}" ]; then
    codesign --force --timestamp --options runtime --sign "$MEMENTO_SIGN_ID" "$1"
  else
    codesign --force --sign - "$1"
  fi
}
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources"
cp macos/Info.plist "$app/Contents/Info.plist"
plutil -replace CFBundleShortVersionString -string "$1" "$app/Contents/Info.plist"
cp LICENSE THIRD-PARTY-NOTICES.md UNICODE-LICENSE.txt INSTALL.md "$app/Contents/Resources/"
cp downloads/memento.html "$app/Contents/Resources/"
node macos/icon.mjs "$app/Contents/Resources/memento.icns"
node scripts/bindings.mjs
swiftc -O -target arm64-apple-macosx15.0 -module-cache-path .build/clang -import-objc-header .build/memento.h macos/*.swift .build/Bindings.swift .build/libmemento.a -o "$app/Contents/MacOS/memento"
sign "$app"
codesign --verify --strict "$app"
ditto -c -k --keepParent "$app" downloads/memento-macos.zip
