#!/usr/bin/env bash
# Сборка VCO.apk — Android-оболочка (WebView) вокруг index.html.
# Зависимости (все ставятся без Android SDK):
#   1) pip install jdk4py                       → Java + keytool
#   2) npm-пакет @postar/apktool-node           → apktool.jar + apksigner.jar (в lib/)
# ВНИМАНИЕ: index.html в assets должен быть APK-версией:
#   - CDN three.js → libs/*.js (локальные копии)
#   - firebase-скрипты удалены (игра работает офлайн)
#   - loading.jpg — локальный фон загрузки
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
JAVA_BIN="${JAVA_HOME:-$(python3 -c 'import jdk4py;print(jdk4py.JAVA_HOME)')}/bin/java"
TOOLS="${APK_TOOLS:-/tmp/apkbuild}"
PROJ="$TOOLS/vco-proj"
rm -rf "$PROJ"; mkdir -p "$PROJ"
cp -r "$HERE/smali" "$HERE/res" "$PROJ/"
cp "$HERE/AndroidManifest.xml" "$HERE/apktool.yml" "$PROJ/"
cp -r "$TOOLS/assets-src/." "$PROJ/assets/" 2>/dev/null || { echo "положи подготовленные assets в $TOOLS/assets-src (index.html + loading.jpg + libs/)"; exit 1; }
"$JAVA_BIN" -jar "$TOOLS/postar/lib/apktool.jar" b "$PROJ" -o "$TOOLS/VCO.unsigned.apk"
[ -f "$TOOLS/vco.keystore" ] || "$JAVA_HOME/bin/keytool" -genkeypair -keystore "$TOOLS/vco.keystore" -storepass vco12345 -keypass vco12345 -alias vco -dname "CN=VCO Games, O=VCO, C=RU" -keyalg RSA -keysize 2048 -validity 10000
"$JAVA_BIN" -jar "$TOOLS/postar/lib/apksigner.jar" sign --ks "$TOOLS/vco.keystore" --ks-key-alias vco --ks-pass pass:vco12345 --key-pass pass:vco12345 --out "$TOOLS/VCO.apk" "$TOOLS/VCO.unsigned.apk"
"$JAVA_BIN" -jar "$TOOLS/postar/lib/apksigner.jar" verify --verbose "$TOOLS/VCO.apk" | head -4
echo "Готово: $TOOLS/VCO.apk"
