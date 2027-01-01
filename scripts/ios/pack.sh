#!/bin/bash
# pack.sh <app> <entitlements> <ipa>: signs the app without a certificate, checks it and packs it.
set -euo pipefail
app="$1" rights="$2" ipa="$3"

find "$app" \( -name '*.framework' -o -name '*.dylib' -o -name '*.bundle' -o -name '*.appex' \) -depth -print0 |
  while IFS= read -r -d '' part; do
    # Resource bundles hold no program and need no signature of their own.
    case "$part" in *.bundle) [ -f "$part/Info.plist" ] && /usr/libexec/PlistBuddy -c 'Print CFBundleExecutable' "$part/Info.plist" > /dev/null 2>&1 || continue ;; esac
    codesign --force --sign - "$part"
  done
codesign --force --sign - --entitlements "$rights" --generate-entitlement-der "$app"
codesign --verify --deep --strict "$app"

signed="$(codesign -d --entitlements - --xml "$app" 2> /dev/null | plutil -convert json -o - -)"
echo "Rights: $signed"
# A free Apple account cannot sign push messages, so the app must not ask for them.
if [ "$signed" != '{"com.apple.developer.healthkit":true}' ]; then
  echo "::error::Unexpected rights of the app."
  exit 1
fi

work="$(mktemp -d)"
mkdir "$work/Payload"
ditto "$app" "$work/Payload/$(basename "$app")"
ditto -c -k --norsrc --keepParent "$work/Payload" "$ipa"
ls -lh "$ipa"
