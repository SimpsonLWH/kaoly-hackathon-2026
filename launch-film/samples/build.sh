#!/bin/bash
# Rebuild the overlay sample from overlay.html
# Needs: Chrome via the Aside REPL (page screenshots) OR any browser screenshot loop, Pillow, ffmpeg.
# The frame loop used the REPL:  for i in 0..149: setT(i/25), screenshot over #fff, then #000.
# This script does the parts after the screenshots exist.
set -e
S="$(cd "$(dirname "$0")" && pwd)"
TMP="${1:-$S/frames}"   # folder with w/fNNN.jpg and b/fNNN.jpg (white and black captures)

mkdir -p "$TMP/alpha"
python3 - "$TMP" <<'EOF'
import sys
from PIL import Image, ImageChops, ImageMath
S=sys.argv[1]
for i in range(150):
    n=f'{i:03d}'
    W=Image.open(f'{S}/w/f{n}.jpg').convert('RGB').resize((1920,1080), Image.LANCZOS)
    B=Image.open(f'{S}/b/f{n}.jpg').convert('RGB').resize((1920,1080), Image.LANCZOS)
    D=ImageChops.difference(W,B).convert('L')
    A=ImageChops.invert(D).point(lambda v: 0 if v < 6 else (255 if v > 249 else v))
    r,g,b=B.split()
    def div(ch):
        return ImageMath.lambda_eval(lambda a: ImageMath.imagemath_convert(ImageMath.imagemath_float(a["c"])*255/ImageMath.imagemath_max(a["a"],1),'L'), c=ch, a=A)
    Image.merge('RGBA',(div(r),div(g),div(b),A)).save(f'{S}/alpha/f{n}.png')
EOF

ffmpeg -y -framerate 25 -i "$TMP/alpha/f%03d.png" -c:v libvpx-vp9 -pix_fmt yuva420p -auto-alt-ref 0 -b:v 0 -crf 26 "$S/overlay_alpha_1080.webm"
# composite over the stand-in plate (plate.jpg = screenshot of overlay.html?plate=1&t=0)
ffmpeg -y -loop 1 -framerate 25 -i "$TMP/plate.jpg" -c:v libvpx-vp9 -i "$S/overlay_alpha_1080.webm" \
  -filter_complex "[0:v]scale=1920:1080,setsar=1[a];[a][1:v]overlay=0:0:format=auto:shortest=1[v]" \
  -map "[v]" -t 6 -c:v libx264 -preset medium -crf 18 -pix_fmt yuv420p -r 25 -an "$S/sample_composite.mp4"
ffmpeg -y -ss 3.6 -i "$S/sample_composite.mp4" -frames:v 1 "$S/poster_composite_t36.png"
