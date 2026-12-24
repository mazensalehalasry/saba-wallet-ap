#!/bin/bash
# CI only (Linux): turns the journeys' video into one sheet of pictures per journey, and prints part $1 of them as notices, so the build can be looked at without signing in.
# Reading them back: join the notices "sheet 0000", "sheet 0001"… in order, base64 -d, tar x.
set -e
F=$(for f in $(find . -name journeys.mov); do n=$(grep -cE '^(ok|DONE)' "$(dirname "$f")/result.txt" || true); case "$f" in *xcode-27*) [ "$n" -lt 5 ] || n=$((n + 1000)) ;; esac; echo "$n $f"; done | sort -rn | head -1 | cut -d" " -f2-); R=$(dirname "$F")/result.txt
if [ ! -f sheets.b64 ]; then
  command -v ffmpeg > /dev/null || { sudo apt-get update -qq; sudo apt-get install -y -qq ffmpeg > /dev/null; }
  mkdir -p sheets; cp "$R" sheets/
  START=$(awk '/^START/{print $2}' "$R")
  awk '/^MARK/{print $2, $3}' "$R" > marks.txt
  while read -r NAME AT && read -r _ NEXT <&3; do
    case "$NAME" in *-end) continue ;; esac
    A=$(echo "$AT - $START" | bc); LONG=$(echo "$NEXT - $AT" | bc)
    # 40 pictures spread over the journey; the switch and the refresh are short, so theirs are close together
    # what the eye sees as a blink: the light of three places in every frame, 30 a second (the picture on the front pages, the header, the quick actions)
    case "$NAME" in *1c-*|*1d-*|*2c-*|*2b-*) for C in art:0.8:0.30:0.1:0.26 head:1:0.08:0:0.055 quick:0.9:0.09:0.05:0.395; do IFS=: read -r P W H X Y <<< "$C"
      echo "$NAME $P $(ffmpeg -nostdin -loglevel error -ss "$A" -t "$LONG" -i "$F" -vf "fps=30,crop=iw*$W:ih*$H:iw*$X:ih*$Y,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-" -f null - | awk -F= '/YAVG/{printf "%d ", $2 + 0.5}')" >> sheets/light.txt; done ;; esac
    case "$NAME" in *-f) ffmpeg -nostdin -loglevel error -ss "$A" -t 3 -i "$F" -vf "fps=20,scale=100:-2,tile=15x4:padding=3:color=gray" -frames:v 1 -q:v 10 "sheets/$NAME.jpg" -y || true; continue ;; esac
    ffmpeg -nostdin -loglevel error -ss "$A" -t "$LONG" -i "$F" -vf "fps=40/$LONG,scale=150:-2,tile=10x4:padding=4:color=gray" -frames:v 1 -q:v 9 "sheets/$NAME.jpg" -y || true
  done < marks.txt 3< <(tail -n +2 marks.txt)
  ls "$(dirname "$F")"/[0-9][0-9].png > /dev/null 2>&1 && ffmpeg -nostdin -loglevel error -pattern_type glob -i "$(dirname "$F")/[0-9][0-9].png" -vf 'scale=220:-2,tile=8x4:padding=4:color=gray' -frames:v 1 -q:v 6 sheets/checks.jpg -y || true
  ls "$(dirname "$F")"/{Default,Dark,TintedLight,TintedDark,ClearLight,ClearDark}.png > /dev/null 2>&1 && (cd "$(dirname "$F")" && ffmpeg -nostdin -loglevel error -i Default.png -i Dark.png -i TintedLight.png -i TintedDark.png -i ClearLight.png -i ClearDark.png -filter_complex 'color=0x8899aa:s=960x640,format=rgb24[b];[0]scale=300:-1[a0];[1]scale=300:-1[a1];[2]scale=300:-1[a2];[3]scale=300:-1[a3];[4]scale=300:-1[a4];[5]scale=300:-1[a5];[b][a0]overlay=10:10[c0];[c0][a1]overlay=330:10[c1];[c1][a2]overlay=650:10[c2];[c2][a3]overlay=10:330[c3];[c3][a4]overlay=330:330[c4];[c4][a5]overlay=650:330' -frames:v 1 -q:v 3 "$OLDPWD/sheets/icon.jpg" -y) || true
  ls "$(dirname "$F")"/look-*.png > /dev/null 2>&1 && ffmpeg -nostdin -loglevel error -pattern_type glob -i "$(dirname "$F")/look-*.png" -vf 'scale=300:-2,tile=8x2:padding=4:color=gray' -frames:v 1 -q:v 5 sheets/look.jpg -y || true
  ls -l sheets; tar cf - sheets/result.txt $(ls sheets/light.txt sheets/look.jpg 2> /dev/null) $(ls sheets/*2c-back1-f.jpg sheets/*2c-back2-f.jpg sheets/*2b-enter-f.jpg 2> /dev/null) $(ls sheets/*.jpg | grep -v -e look -e '-f.jpg') | base64 -w 3900 > sheets.b64; wc -l sheets.b64
fi
N=$(( ($1 - 1) * 10 ))
tail -n +$((N + 1)) sheets.b64 | head -10 | while read -r L; do printf '::notice title=sheet %04d::%s\n' "$N" "$L"; N=$((N + 1)); done
