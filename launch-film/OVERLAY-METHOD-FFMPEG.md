# Composite an HTML overlay on the phone take

Run these blocks in order from `launch-film/`, in one shell. Use Python 3 and FFmpeg with `libvpx-vp9`, `libx264`, and AAC. This replays **take 1’s method** with the old 29-second page. For the new look, point `PAGE` at the real-UI build and match `TAKE` and the output size to the edit.

## 1. Check the inputs

```sh
export PAGE="$PWD/test-overlay/quote-overlay-take1.html"
export TAKE="$PWD/recordings/quote-overlay-take1-1620x1080.mp4"
ffprobe -v error -show_entries stream=codec_type,width,height,avg_frame_rate,duration -of compact "$TAKE"
ffmpeg -hide_banner -codecs 2>&1 | grep -E 'libvpx-vp9|libx264'
python3 -m venv .overlay-venv
. .overlay-venv/bin/activate
python -m pip install Pillow numpy playwright
python -m playwright install chromium
mkdir -p renders
cd "$(mktemp -d "$PWD/renders/take1.XXXXXX")"
pwd
```

Use a fresh render directory so a shorter rerun cannot pick up stale frames. Take 1 is 1620×1080. Its centred speaker left space at x 56–555 against bright sky. The page uses ink, `translate(56px,153px) scale(.65)`, and Whisper word times. Check each new take before positioning the UI.

## 2. Capture each frame twice and recover alpha

The page must use `html,body{background:transparent}` and a deterministic `window.setT(t)`. No preview plate, timers, transitions, or moving backgrounds. At 25 fps, 29 seconds means 725 frames, `f0000.png` through `f0724.png`. Sample the exact endpoint separately so it adds no extra frame.

```sh
python - <<'PY'
import io, os
from pathlib import Path
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

size = (1920, 1080)
Path("alpha").mkdir()
with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(viewport={"width": 1920, "height": 1080},
                            device_scale_factor=2)
    page.goto(Path(os.environ["PAGE"]).as_uri())
    page.evaluate("async () => { await document.fonts.ready; "
                  "await Promise.all([...document.images].map(i => i.decode())); }")
    end = page.evaluate("window.TOTAL")
    count = round(end * 25)

    def shot(bg):
        page.evaluate("bg => document.body.style.background = bg", bg)
        with Image.open(io.BytesIO(page.screenshot(type="png"))) as im:
            assert im.size == (3840, 2160)
            return np.asarray(im.convert("RGB").resize(size, Image.Resampling.LANCZOS),
                              dtype=np.float32)

    for n in range(count + 1):
        page.evaluate("t => window.setT(t)", end if n == count else n / 25)
        white, black = shot("#fff"), shot("#000")
        a = np.clip(1 - (white - black).mean(axis=2, keepdims=True) / 255, 0, 1)
        if n in (0, count - 1, count):
            assert a.max() == 0, f"Nontransparent boundary: {n}"
        if n == count:
            break
        rgb = np.divide(black, a, out=np.zeros_like(black), where=a > 0)
        rgba = np.concatenate((rgb, a * 255), axis=2)
        Image.fromarray(rgba.clip(0, 255).round().astype("uint8")).save(f"alpha/f{n:04d}.png")
    browser.close()
    print(count, "RGBA frames")
PY
```

Keep both shots at the same `t`. White minus black measures how much background shows through. Use floats before subtraction. Divide the black image by alpha to undo premultiplication. Skipping this step darkens thin type. The screenshot pairs stay in memory.

## 3. Encode and test the transparent WebM

```sh
ffmpeg -framerate 25 -i alpha/f%04d.png -c:v libvpx-vp9 -pix_fmt yuva420p -auto-alt-ref 0 -b:v 0 -crf 26 overlay_alpha_1080.webm

ffmpeg -c:v libvpx-vp9 -i overlay_alpha_1080.webm \
  -vf "alphaextract,signalstats,metadata=print:key=lavfi.signalstats.YMAX:file=alpha-max.txt" \
  -an -f null -
head -2 alpha-max.txt
tail -2 alpha-max.txt

ffmpeg -f lavfi -i "testsrc2=size=1920x1080:rate=25" \
  -c:v libvpx-vp9 -i overlay_alpha_1080.webm \
  -filter_complex "[0:v][1:v]overlay=0:0:format=auto:shortest=1[v]" \
  -map "[v]" -c:v libx264 -crf 18 -pix_fmt yuv420p alpha-check.mp4
```

**Put `-c:v libvpx-vp9` immediately before `-i overlay_alpha_1080.webm` on every decode.** The default VP9 decoder can drop alpha. Use `-framerate 25` on the PNG sequence only. The WebM has timestamps.

Expect `YMAX=0` at both ends and nonzero values during cues. Play `alpha-check.mp4`: the pattern must move through all empty areas, including between letters. Check fades for black boxes and light fringes. A container alpha tag alone proves nothing.

## 4. Composite and normalise take 1

```sh
ffmpeg -i "$TAKE" -c:v libvpx-vp9 -i overlay_alpha_1080.webm \
  -filter_complex "[0:v]fps=25,scale=1620:1080[v0];[v0][1:v]overlay=0:0:format=auto:shortest=1[v]" \
  -map "[v]" -map 0:a:0 -af "loudnorm=I=-16:TP=-1.5:LRA=11" \
  -c:v libx264 -crf 18 -pix_fmt yuv420p -c:a aac -b:a 192k -ar 48000 \
  -movflags +faststart take1-composite.mp4

ffprobe -v error -show_entries stream=codec_name,width,height,avg_frame_rate,sample_rate,duration \
  -of compact take1-composite.mp4
```

`overlay=0:0` keeps the page’s pixel coordinates. The 1620-wide base clips the unused rightmost 300 px, not the left column. For the 16:9 hero master use `scale=1920:1080` on a 16:9 edit. Don’t stretch the phone shot.

`shortest=1` ends video at the shorter video input, not the mapped audio. Match durations before export. Check the last spoken word and the last frame. The MP4 is opaque. Keep the WebM for reuse. The single-pass **−16 LUFS** setting is for take 1; C and D specify **−14 LUFS** for the final hero mix.

## Effect references

The links pair creative references with local implementation choices. They don’t claim the filmmakers used FFmpeg. Only the capture, encode, check, composite, and audio steps above are needed for take 1.

| Move | Visual or editing reference | Official FFmpeg docs and use |
|---|---|---|
| Float real UI beside a speaker | [Wato](https://launchscene.app/v/wato-y-combinator-wato-watolabs-is-building-the-collaboratio) | [overlay](https://ffmpeg.org/ffmpeg-filters.html#overlay) composites straight alpha at the page origin. |
| Preserve edges on a bubble | [Maritime 0:04](https://launchscene.app/v/maritime-maritime-yc-f26-the-managed-cloud-for-ai-agents) | [alphaextract](https://ffmpeg.org/ffmpeg-filters.html#alphaextract) inspects the mask. [alphamerge](https://ffmpeg.org/ffmpeg-filters.html#alphamerge) attaches a separate grayscale mask to RGB. |
| Isolate a flat backing, if supplied | [WithAI 0:59](https://launchscene.app/v/withai-withai-yc-launch-video) | [colorkey](https://ffmpeg.org/ffmpeg-filters.html#colorkey) keys RGB. [chromakey](https://ffmpeg.org/ffmpeg-filters.html#chromakey) keys YUV. Avoid both on app paper: they can erase matching pixels. |
| Draw a leader to the scrap | [Ramp Glass 0:25–0:28](https://launchscene.app/v/ramp-glass) | Animate `scaleX` from the left in HTML. Alternatively [crop](https://ffmpeg.org/ffmpeg-filters.html#crop) a 1 px RGB strip and slide it into a clipped region with [overlay](https://ffmpeg.org/ffmpeg-filters.html#overlay) `x=...:eval=frame`. |
| Reveal a label or outline a cell | [Maritime 0:06–0:18](https://launchscene.app/v/maritime-maritime-yc-f26-the-managed-cloud-for-ai-agents), [Oxus hook](https://launchscene.app/v/oxus-oxus-modern-intelligence-for-better-audits) | [drawbox](https://ffmpeg.org/ffmpeg-filters.html#drawbox) `t=2` for a proof outline. [drawtext](https://ffmpeg.org/ffmpeg-filters.html#drawtext) for draft labels. Use DOM and SVG for final typography and rings. |
| Compare a copy with a live crop | [Composal HTML frames](https://composal.com/reflog/yc-launch-video) | [blend](https://ffmpeg.org/ffmpeg-filters.html#blend) `all_mode=difference` shows mismatched pixels on aligned frames. Black means a match. |
| Cross-dissolve between plates | [Veriad two-act structure](https://launchscene.app/v/veriad-veriad-yc-w26-launch-video) | [xfade](https://ffmpeg.org/ffmpeg-filters.html#xfade) `transition=fade:duration=0.32:offset=4` needs matching dimensions, frame rate, time base, and pixel format. Keep C’s click cuts hard. |
| Frame a native detail or punch in | [Vexo table shot](https://launchscene.app/v/vexo-introducing-vexo) | [crop](https://ffmpeg.org/ffmpeg-filters.html#crop) then [scale](https://ffmpeg.org/ffmpeg-filters.html#scale) for a fixed view. [zoompan](https://ffmpeg.org/ffmpeg-filters.html#zoompan) with `d=1:fps=25` for video. Cap the push at 110%. |
| Align a cue to speech | [Wato word captions](https://launchscene.app/v/wato-y-combinator-wato-watolabs-is-building-the-collaboratio) | [setpts](https://ffmpeg.org/ffmpeg-filters.html#setpts_002c-asetpts) `PTS-STARTPTS+1.2/TB` delays a clip 1.2 s. Retime `TL`, never speed up approval. |
| Hide an unrelated sidebar | [Ramp floating UI](https://launchscene.app/v/ramp-glass) | Prefer a crop. Otherwise [gblur](https://ffmpeg.org/ffmpeg-filters.html#gblur) only the isolated sidebar and overlay it back. Keep evidence sharp. |
| Match live-action texture | [Veriad opening](https://launchscene.app/v/veriad-veriad-yc-w26-launch-video) | [noise](https://ffmpeg.org/ffmpeg-filters.html#noise) `noise=alls=6:allf=t` varies grain each frame. Apply once, never to the matte pair. |
| Keep dialogue clear | [Composal audio](https://composal.com/reflog/yc-launch-video) | [loudnorm](https://ffmpeg.org/ffmpeg-filters.html#loudnorm) sets integrated loudness, true peak, and loudness range. |
| Export a reusable overlay | [Composal HTML workflow](https://composal.com/reflog/yc-launch-video) | [libvpx](https://ffmpeg.org/ffmpeg-codecs.html#libvpx) and [pixel format](https://ffmpeg.org/ffmpeg.html#Advanced-Video-options): `yuva420p` carries alpha, `-auto-alt-ref 0` disables alternate reference frames, `-b:v 0 -crf 26` selects constant quality. |
