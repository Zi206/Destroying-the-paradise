#!/usr/bin/env bash
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
sdk=${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}
: "${sdk:?Set ANDROID_HOME to an Android SDK with platform 35 and build tools 35.0.0}"
: "${STACK_KEYSTORE:?Set STACK_KEYSTORE to a PKCS12 or JKS signing file}"
: "${STACK_STORE_PASS:?Set STACK_STORE_PASS to the keystore password}"
alias_name=${STACK_KEY_ALIAS:-stack}
a="$sdk/build-tools/35.0.0"
android_jar="$sdk/platforms/android-35/android.jar"
mkdir -p "$root/build" "$root/dist"
out=$(mktemp -d "$root/build/apk.XXXXXX")
trap 'rm -rf "$out"' EXIT
src="$root/app/src/main"
"$a/aapt2" compile --dir "$src/res" -o "$out/res.zip"
"$a/aapt2" link -I "$android_jar" --manifest "$src/AndroidManifest.xml" -A "$src/assets" -o "$out/unsigned.apk" "$out/res.zip"
mkdir -p "$out/classes" "$out/dex"
java -m jdk.compiler/com.sun.tools.javac.Main -source 8 -target 8 -encoding UTF-8 -bootclasspath "$android_jar" -d "$out/classes" "$src/java/com/bubblebreak/playground/stack/MainActivity.java"
mapfile -t classes < <(find "$out/classes" -name '*.class')
"$a/d8" --min-api 26 --lib "$android_jar" --output "$out/dex" "${classes[@]}"
(cd "$out/dex" && zip -q -0 "$out/unsigned.apk" classes.dex)
"$a/zipalign" -p -f 4 "$out/unsigned.apk" "$out/aligned.apk"
"$a/apksigner" sign --ks "$STACK_KEYSTORE" --ks-key-alias "$alias_name" --ks-pass env:STACK_STORE_PASS --key-pass env:STACK_STORE_PASS --out "$out/stack.apk" "$out/aligned.apk"
"$a/apksigner" verify --verbose "$out/stack.apk"
mv "$out/stack.apk" "$root/dist/crystal-drop-v6.7.0.apk"
chmod 644 "$root/dist/crystal-drop-v6.7.0.apk"
(cd "$root/dist" && sha256sum crystal-drop-v6.7.0.apk > crystal-drop-v6.7.0.apk.sha256)
chmod 644 "$root/dist/crystal-drop-v6.7.0.apk.sha256"
