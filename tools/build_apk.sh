#!/bin/sh
# Builds dist/StarfarerIdle.apk. Needs: aapt apksigner zipalign dalvik-exchange android-sdk-platform-23 (Debian/Ubuntu packages)
set -e
R=$(cd "$(dirname "$0")/.." && pwd); B=$R/build; JAR=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
python3 "$R/tools/build_web.py"
rm -rf "$B"; mkdir -p "$B/classes" "$B/assets"; cp "$R/dist/index.html" "$B/assets/"
[ -f "$R/android/release.keystore" ] || keytool -genkeypair -keystore "$R/android/release.keystore" -storepass starfarer -keypass starfarer -alias starfarer -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Starfarer Idle"
javac -nowarn -source 8 -target 8 -bootclasspath "$JAR" -d "$B/classes" "$R"/android/src/com/starfarer/idle/*.java
dalvik-exchange --dex --min-sdk-version=24 --output="$B/classes.dex" "$B/classes"
aapt package -f -M "$R/android/AndroidManifest.xml" -S "$R/android/res" -A "$B/assets" -I "$JAR" -F "$B/unsigned.apk"
(cd "$B" && aapt add unsigned.apk classes.dex >/dev/null)
zipalign -f -p 4 "$B/unsigned.apk" "$B/aligned.apk"
apksigner sign --ks "$R/android/release.keystore" --ks-pass pass:starfarer --ks-key-alias starfarer --out "$R/dist/StarfarerIdle.apk" "$B/aligned.apk"
apksigner verify --verbose "$R/dist/StarfarerIdle.apk"
