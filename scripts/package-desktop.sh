#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
base=https://github.com/electron/electron/releases/download/v39.2.3
folder=${RELEASE_DIR:-$(mktemp -d)}
out=${OUTPUT_DIR:-$PWD}
mkdir -p "$out"
out=$(cd "$out" && pwd)
mkdir -p "$folder"
npm run build
for os in linux win32; do
 file=electron-v39.2.3-$os-x64.zip
 (cd "$folder"
 test -f SHASUMS256.txt || curl -fsSLO "$base/SHASUMS256.txt"
 test -f "$file" || curl -fsSLO "$base/$file"
 grep "$file" SHASUMS256.txt | sha256sum -c -
 unzip -qo "$file" -d "$os")
 target=$folder/$os
 mkdir -p "$target/resources/app/apps/desktop"
 mv "$target/resources/default_app.asar" "$folder/default-$os.asar"
 cp -r apps/desktop/src "$target/resources/app/apps/desktop/"
 cp -r package.json dist "$target/resources/app/"
 cp README.md "$target/"
 for lib in react react-dom lucide-react papaparse @fontsource-variable/inter; do
 cp node_modules/$lib/LICENSE* "$target/resources/app/${lib##*/}-license.txt" || true
 done
 if [ "$os" = linux ]; then
 mv "$target/electron" "$target/Orbit"
 tar czf "$out/Orbit-Linux-x64.tar.gz" --transform='s,^linux,Orbit,' -C "$folder" linux
 else
 mv "$target/electron.exe" "$target/Orbit.exe"
 (cd "$target"; zip -q -r "$out/Orbit-Windows-x64.zip" .)
 fi
done
