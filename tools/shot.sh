#!/bin/bash
# shot.sh outdir : renders diff/before/after pictures to PNG at their exact size
D="$(cd "$1";pwd)"; read W H < "$D/size.txt"
for n in diff before after; do
 timeout 90 google-chrome --headless=new --no-sandbox --disable-gpu --hide-scrollbars --force-device-scale-factor=2 --virtual-time-budget=3000 --window-size=$W,$H --screenshot="$D/$n.png" "file://$D/$n-pic.html" >/dev/null 2>&1
done
