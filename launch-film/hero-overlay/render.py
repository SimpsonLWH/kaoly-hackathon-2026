#!/usr/bin/env python3
"""Render index.html to RGBA frames: white/black double capture at 2x, recover alpha, straight RGB.
Usage: python render.py <out_dir>   (then run the ffmpeg steps in README.md)
Frames with an identical layer state (setT returns the same key) reuse the first capture of that state.
A key of "" means no layer is visible; those frames are still captured once and asserted fully transparent."""
import io, sys
from pathlib import Path
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
out = Path(sys.argv[1]); (out / "alpha").mkdir(parents=True, exist_ok=False)
size = (1920, 1080)
with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(viewport={"width": 1920, "height": 1080}, device_scale_factor=2)
    page.goto((HERE / "index.html").as_uri())
    page.evaluate("async () => { await document.fonts.ready; "
                  "await Promise.all([...document.images].map(i => i.decode())); }")
    end = page.evaluate("window.TOTAL"); count = round(end * 25)

    def shot(bg):
        page.evaluate("bg => document.body.style.background = bg", bg)
        with Image.open(io.BytesIO(page.screenshot(type="png"))) as im:
            assert im.size == (3840, 2160)
            return np.asarray(im.convert("RGB").resize(size, Image.Resampling.LANCZOS), dtype=np.float32)

    cache = {}
    for n in range(count + 1):
        key = page.evaluate("t => window.setT(t)", end if n == count else n / 25)
        if key not in cache:
            white, black = shot("#fff"), shot("#000")
            a = np.clip(1 - (white - black).mean(axis=2, keepdims=True) / 255, 0, 1)
            if key == "":
                assert a.max() == 0, f"Nontransparent empty state at frame {n}"
            rgb = np.divide(black, a, out=np.zeros_like(black), where=a > 0)
            cache[key] = Image.fromarray(np.concatenate((rgb, a * 255), axis=2).clip(0, 255).round().astype("uint8"))
        if n in (0, count - 1, count):
            assert key == "", f"Nontransparent boundary: {n} ({key})"
        if n == count:
            break
        cache[key].save(out / "alpha" / f"f{n:04d}.png")
    browser.close()
    print(count, "RGBA frames,", len(cache), "unique states captured")
