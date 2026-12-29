#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"
ROOT_DIR="$(cd .. && pwd)"
SDK_DIR="${ANDROID_HOME:-/opt/android-sdk}"
BUILD_TOOLS="${SDK_DIR}/build-tools/35.0.0"
PLATFORM_JAR="${SDK_DIR}/platforms/android-35/android.jar"

mkdir -p build/assets build/compiled_res build/gen build/classes build/dex
mkdir -p res/mipmap-mdpi res/mipmap-hdpi res/mipmap-xhdpi res/mipmap-xxhdpi res/mipmap-xxxhdpi

# Copy freshly built CambridgeConnect.html into Android assets
cp "${ROOT_DIR}/CambridgeConnect.html" build/assets/CambridgeConnect.html

# Sync generated icons into Android mipmap densities
for d in mdpi hdpi xhdpi xxhdpi xxxhdpi; do
  cp "${ROOT_DIR}/assets/icons/fg-${d}.png" "res/mipmap-${d}/ic_launcher_foreground.png"
  cp "${ROOT_DIR}/assets/icons/legacy-${d}.png" "res/mipmap-${d}/ic_launcher.png"
  cp "${ROOT_DIR}/assets/icons/legacy-${d}.png" "res/mipmap-${d}/ic_launcher_round.png"
done

# Create persistent release keystore if missing
KEYSTORE="cambridge-connect.jks"
if [ ! -f "$KEYSTORE" ]; then
  keytool -genkeypair -v \
    -keystore "$KEYSTORE" \
    -alias cambridge \
    -keyalg RSA \
    -keysize 2048 \
    -validity 10000 \
    -storepass Cambridge2026 \
    -keypass Cambridge2026 \
    -dname "CN=Cambridge Connect, O=Cambridge, L=India, C=IN"
fi

echo "[1/5] Compiling Android resources with aapt2..."
"${BUILD_TOOLS}/aapt2" compile --dir res -o build/compiled_res/res.zip

echo "[2/5] Linking base APK & generating R.java..."
"${BUILD_TOOLS}/aapt2" link \
  -o build/unaligned_no_dex.apk \
  -I "${PLATFORM_JAR}" \
  --manifest AndroidManifest.xml \
  -A build/assets \
  --java build/gen \
  --auto-add-overlay \
  build/compiled_res/res.zip

echo "[3/5] Compiling Java sources..."
javac --release 11 \
  -classpath "${PLATFORM_JAR}" \
  -d build/classes \
  build/gen/com/cambridge/connect/R.java \
  src/com/cambridge/connect/MainActivity.java

echo "[4/5] Converting bytecode to DEX with d8..."
"${BUILD_TOOLS}/d8" \
  --min-api 24 \
  --lib "${PLATFORM_JAR}" \
  --output build/dex \
  $(find build/classes -name '*.class')

echo "[5/5] Packaging, aligning, and signing CambridgeConnect.apk..."
cp build/unaligned_no_dex.apk build/with_dex.apk
(cd build/dex && zip -q ../with_dex.apk classes.dex)
"${BUILD_TOOLS}/zipalign" -f -p 4 build/with_dex.apk build/aligned.apk
"${BUILD_TOOLS}/apksigner" sign \
  --ks "$KEYSTORE" \
  --ks-key-alias cambridge \
  --ks-pass pass:Cambridge2026 \
  --key-pass pass:Cambridge2026 \
  --out "${ROOT_DIR}/releases/CambridgeConnect.apk" \
  build/aligned.apk

"${BUILD_TOOLS}/apksigner" verify --verbose "${ROOT_DIR}/releases/CambridgeConnect.apk"
ls -lh "${ROOT_DIR}/releases/CambridgeConnect.apk"
