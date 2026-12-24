#!/bin/bash
# shot.sh outdir : turns the diff, before and after pictures into PNG at their exact size
D="$(cd "$1";pwd)"
for n in diff before after; do
 read W H < "$D/size-$n.txt"
 timeout 90 "${CHROME:-google-chrome}" --headless=new --no-sandbox --disable-gpu --hide-scrollbars --force-device-scale-factor=2 --virtual-time-budget=3000 --window-size=$W,$H --screenshot="$D/$n.png" "file://$D/$n-pic.html" >/dev/null 2>&1
done
