#!/usr/bin/env bash
# Compile l'interface puis l'APK : android/build/nova.apk
# Installer : adb install -r android/build/nova.apk
set -euo pipefail
cd "$(dirname "$0")"

SDK="${ANDROID_HOME:-$HOME/Android/Sdk}"
TOOLS="$SDK/build-tools/34.0.0"
PLATFORM="$SDK/platforms/android-29/android.jar"
export JAVA_HOME="${JAVA_HOME:-$HOME/.local/share/JetBrains/Toolbox/apps/intellij-idea/jbr}"
export PATH="$JAVA_HOME/bin:$PATH"
KEYSTORE="$HOME/.android/debug.keystore"

# Repart de zéro : un build qui ne produit rien doit échouer, pas embarquer un ancien dist.
rm -rf ../dist
(cd .. && npm run build)

rm -rf build
mkdir -p build/classes build/assets
cp -r ../dist build/assets/www

"$TOOLS/aapt2" compile --dir res -o build/res.zip
"$TOOLS/aapt2" link -o build/unsigned.apk -I "$PLATFORM" --manifest AndroidManifest.xml \
  -A build/assets --min-sdk-version 26 --target-sdk-version 31 \
  --version-code 11 --version-name 2.1.5 build/res.zip
# -parameters : sans noms de paramètres, d8 34 plante sur les classes internes compilées par un JDK 21+.
javac --release 8 -parameters -Xlint:-options -cp "$PLATFORM" -d build/classes $(find src -name '*.java')
"$TOOLS/d8" --min-api 26 --lib "$PLATFORM" --output build $(find build/classes -name '*.class')
(cd build && zip -q unsigned.apk classes.dex)
"$TOOLS/zipalign" -f 4 build/unsigned.apk build/nova.apk

[ -f "$KEYSTORE" ] || keytool -genkeypair -keystore "$KEYSTORE" -storepass android -keypass android \
  -alias androiddebugkey -dname "CN=Android Debug" -keyalg RSA -validity 10000
"$TOOLS/apksigner" sign --ks "$KEYSTORE" --ks-pass pass:android build/nova.apk
echo "OK : android/build/nova.apk"
