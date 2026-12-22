#!/bin/sh
# Builds dist/LagrangeIdle.apk via Gradle. Needs: Java 17+, Gradle 8.10+, Android SDK 34.
set -e
R=$(cd "$(dirname "$0")/.." && pwd)
python3 "$R/tools/build_web.py"
gradle -p "$R/android" :app:assembleRelease --no-daemon
mkdir -p "$R/dist"
cp "$R/android/app/build/outputs/apk/release/app-release.apk" "$R/dist/LagrangeIdle.apk"
echo "Built $R/dist/LagrangeIdle.apk"
