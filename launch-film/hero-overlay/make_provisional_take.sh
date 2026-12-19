#!/bin/sh
# Builds the PROVISIONAL 1:58 master: dark slates where actor shots go, plus the real continuous screen capture (0:36-1:33).
# Usage: make_provisional_take.sh <screen-capture.webm> <start-seconds-in-capture> <out.mov>   (needs python3 + Pillow)
set -e
V="$1"; SS="$2"; OUT="$3"; D=$(mktemp -d)
python3 - "$D" <<'PY'
import sys
from PIL import Image, ImageDraw, ImageFont
d=sys.argv[1]
try: f=ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc",28); s=ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc",18)
except Exception: f=s=ImageFont.load_default()
for name,txt in [("a","PROVISIONAL: actor shots H01-O03 (0:00-0:36) need the real take"),("c","PROVISIONAL: payoff shots (1:33-1:54) need the real take")]:
    im=Image.new("RGB",(1920,1080),(17,17,17)); ImageDraw.Draw(im).text((60,60),txt,fill=(136,136,136),font=f); im.save(f"{d}/{name}.png")
im=Image.new("RGBA",(1920,1080),(0,0,0,0)); ImageDraw.Draw(im).text((1640,1050),"PROVISIONAL screen capture",fill=(150,150,150,200),font=s); im.save(f"{d}/tag.png")
PY
ffmpeg -v error -y \
 -loop 1 -framerate 25 -t 36 -i "$D/a.png" \
 -ss "$SS" -t 57 -i "$V" \
 -loop 1 -framerate 25 -t 25 -i "$D/c.png" \
 -loop 1 -framerate 25 -t 57 -i "$D/tag.png" \
 -f lavfi -i "anullsrc=r=48000:cl=stereo" \
 -filter_complex "[0:v]format=yuv420p,setsar=1[a];[1:v]fps=25,scale=1920:1080:flags=lanczos,setsar=1,trim=duration=57,setpts=PTS-STARTPTS[s];[s][3:v]overlay=0:0,format=yuv420p[b];[2:v]format=yuv420p,setsar=1[c];[a][b][c]concat=n=3:v=1:a=0[v]" \
 -map "[v]" -map 4:a -t 118 -c:v libx264 -crf 16 -pix_fmt yuv420p -r 25 -c:a pcm_s16le "$OUT"
rm -rf "$D"
