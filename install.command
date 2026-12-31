#!/bin/sh
# Serves the page on this Mac only, to install the app or update it. Not needed to run it afterwards.
cd "$(dirname "$0")" || exit 1
(sleep 1; open -a "Google Chrome" http://localhost:18241/) &
echo "インストール(更新)が済んだら、このウインドウを閉じてください。"
exec python3 -m http.server 18241 --bind 127.0.0.1
