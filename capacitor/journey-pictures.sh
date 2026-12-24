#!/bin/bash
# CI only (Linux): turns the journeys' video into one sheet of pictures per journey, and prints part $1 of them as notices, so the build can be looked at without signing in.
# Reading them back: join the notices "sheet 0000", "sheet 0001"… in order, base64 -d, tar x.
set -e
F=$(for f in $(find . -name journeys.mov); do echo "$(grep -cE '^(ok|DONE)' "$(dirname "$f")/result.txt") $f"; done | sort -rn | head -1 | cut -d" " -f2-); R=$(dirname "$F")/result.txt
if [ ! -f sheets.b64 ]; then
  command -v ffmpeg > /dev/null || { sudo apt-get update -qq; sudo apt-get install -y -qq ffmpeg > /dev/null; }
  mkdir -p sheets; cp "$R" sheets/
  START=$(awk '/^START/{print $2}' "$R")
  awk '/^MARK/{print $2, $3}' "$R" > marks.txt
  while read -r NAME AT && read -r _ NEXT <&3; do
    case "$NAME" in *-end) continue ;; esac
    A=$(echo "$AT - $START" | bc); LONG=$(echo "$NEXT - $AT" | bc)
    # 40 pictures spread over the journey; the switch and the refresh are short, so theirs are close together
    ffmpeg -nostdin -loglevel error -ss "$A" -t "$LONG" -i "$F" -vf "fps=40/$LONG,scale=150:-2,tile=10x4:padding=4:color=gray" -frames:v 1 -q:v 7 "sheets/$NAME.jpg" -y || true
  done < marks.txt 3< <(tail -n +2 marks.txt)
  ls "$(dirname "$F")"/[0-9][0-9].png > /dev/null 2>&1 && ffmpeg -nostdin -loglevel error -pattern_type glob -i "$(dirname "$F")/[0-9][0-9].png" -vf 'scale=220:-2,tile=8x4:padding=4:color=gray' -frames:v 1 -q:v 6 sheets/checks.jpg -y || true
  ls -l sheets; tar cf - sheets | base64 -w 3900 > sheets.b64; wc -l sheets.b64
fi
N=$(( ($1 - 1) * 10 ))
tail -n +$((N + 1)) sheets.b64 | head -10 | while read -r L; do printf '::notice title=sheet %04d::%s\n' "$N" "$L"; N=$((N + 1)); done
