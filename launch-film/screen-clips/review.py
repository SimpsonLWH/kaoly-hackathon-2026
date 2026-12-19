"""Build review files from decoded MP4s, without visiting the live app."""
import json
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent
WORK = ROOT/'.work'
BIN = '/opt/homebrew/bin/'
SAMPLES = (3.4, 9.8, 18.6, 5.75, 11.6, 10.2, 18.8, 5.0, 9.1)
RANGES = [(8,10), (10,12), (20,30), (10,14), (10,14), (8,12), (15,25), (10,15), (8,12)]


def frames(file, sample):
    probe = subprocess.check_output([BIN+'ffprobe', '-v', 'error', '-show_streams',
                                     '-of', 'json', str(file)])
    (s,) = json.loads(probe)['streams']
    assert (s['codec_type'], s['codec_name'], s['profile'], s['width'], s['height'],
            s['pix_fmt'], s['r_frame_rate'], s['avg_frame_rate']) == (
        'video', 'h264', 'High', 1920, 1080, 'yuv420p', '25/1', '25/1')
    data = file.read_bytes()
    assert 0 < data.find(b'moov') < data.find(b'mdat')
    duration, last = float(s['duration']), int(s['nb_frames'])-1
    assert round(duration*25) == last+1
    # Decode to EOF and retain just the two boundaries and one editorial sample.
    pick = min(round(sample*25), last-1)
    buf = subprocess.check_output([BIN+'ffmpeg', '-v', 'error', '-xerror', '-i', str(file),
        '-vf', f"select='eq(n,0)+eq(n,{pick})+eq(n,{last})',scale=640:360:flags=lanczos",
        '-fps_mode', 'passthrough', '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-'])
    size = 640*360*3
    assert len(buf) == 3*size
    print(file.name, duration, 's', last+1, 'frames, H.264 High, 1920x1080, 25 fps, yuv420p, no audio, faststart')
    return duration, [Image.frombytes('RGB', (640,360), buf[i:i+size]) for i in range(0,len(buf),size)]


def review():
    sheet = Image.new('RGB', (1920,1188), 'white')
    first = Image.new('RGB', (1920,1080))
    last = first.copy()
    font = ImageFont.truetype('/System/Library/Fonts/Menlo.ttc', 16)
    clips, videos = [], []
    for i, sample in enumerate(SAMPLES):
        meta = json.loads((WORK/f'{i+1}.json').read_text())
        name = meta['file']
        seconds, (a, b, c) = frames(ROOT/name, sample)
        assert meta['duration'] == seconds
        if not RANGES[i][0] <= seconds <= RANGES[i][1]:
            print('Check length:', name)
        meta['clicks'] = [click['label'] for click in meta['clicks']]
        clips.append(meta)
        x, row = i%3*640, i//3
        first.paste(a, (x,row*360))
        last.paste(c, (x,row*360))
        sheet.paste(b, (x,row*396))
        ImageDraw.Draw(sheet).text((x+13,row*396+368), name, font=font, fill='#222222')
        videos.append(f'<li><p><a href="{name}">{name}</a> ({seconds:.2f} s)</p>'
                      f'<video controls muted playsinline preload="metadata" src="{name}"></video></li>')
    first.save(WORK/'first.png')
    last.save(WORK/'last.png')
    sheet.save(ROOT/'contact-sheet.png')
    (ROOT/'clips.json').write_text(json.dumps(clips,indent=2,ensure_ascii=False)+'\n')
    (ROOT/'index.html').write_text('''<!doctype html>
<html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Br&eacute;vane screen clips</title>
<style>
body { max-width: 1080px; margin: 2rem auto; padding: 0 1rem; font: 15px Menlo, monospace }
ul { padding: 0; list-style: none } li { margin-bottom: 3rem }
video { display: block; width: 100%; aspect-ratio: 16/9 }
</style>
<h1>Br&eacute;vane screen clips</h1>
<ul>
''' + '\n'.join(videos) + '\n</ul></html>\n')


if __name__ == '__main__':
    review()
