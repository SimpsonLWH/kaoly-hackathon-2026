import bisect
import json
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent
W, H, FPS = 1920, 1080, 25
FF = '/opt/homebrew/bin/'


def cursor():
    icon = Image.new('RGBA', (96, 120))
    pts = [(6, 6), (6, 85), (26, 66), (43, 105), (59, 98), (42, 60), (70, 60)]
    pen = ImageDraw.Draw(icon)
    pen.polygon(pts, fill='#101010')
    pen.line(pts + pts[:1], fill='white', width=6, joint='curve')
    return icon.resize((24, 30), Image.Resampling.LANCZOS)


def ease(t):
    t = max(0, min(1, t))
    return t*t*(3-2*t)


def mix(a, b, u):
    return [v+(w-v)*u for v, w in zip(a, b)]


def camera(take, t):
    camera = (0, 0, 1)
    if t >= take.get('pdfAt', float('inf')):
        return camera
    for z in take['zooms']:
        if z['at'] > t:
            break
        s = z['scale']
        x = min(W*(s-1), max(0, s*z['x']-W/2))
        y = min(H*(s-1), max(0, s*z['y']-H/2))
        camera = mix(camera, (x, y, s), ease((t-z['at'])/480))
    return camera


def render(folder):
    take = json.loads((folder/'take.json').read_text())
    out = folder/take['file']
    args = [FF+'ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24',
            '-s', '1920x1080', '-r', str(FPS), '-i', '-', '-an', '-c:v', 'libx264',
            '-profile:v', 'high', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p',
            '-movflags', '+faststart', str(out)]
    arrow = cursor()
    prev = key = None
    t = 0
    with subprocess.Popen(args, stdin=subprocess.PIPE) as proc:
        while t < take['end']:
            for a, b in take['cuts']:
                if a <= t < b:
                    t = b
            idx = max(0, bisect.bisect_right(take['frames'], take['start']+t)-1)
            if idx != prev:
                src = Image.open(folder/f'{idx}.png').convert('RGB')
                assert src.size == (W, H)
                prev = idx
            x, y, s = camera(take, t)
            if key != (idx, x, y, s):
                key = (idx, x, y, s)
                box = (x/s, y/s, min(W, (x+W)/s), min(H, (y+H)/s))
                base = src if s == 1 else src.resize((W, H), Image.Resampling.BICUBIC, box)
            pos = take['pointer']
            for m in take['moves']:
                if m['at'] > t:
                    break
                pos = mix(m['from'], m['to'], ease((t-m['at'])/m['ms']))
            frame = base.copy()
            frame.paste(arrow, (round(pos[0]*s-x)-2, round(pos[1]*s-y)-2), arrow)
            proc.stdin.write(frame.tobytes())
            t += 1000//FPS
    if proc.returncode:
        raise RuntimeError('encode failed')
    info = json.loads(subprocess.check_output([FF+'ffprobe', '-v', 'error', '-show_streams',
                                               '-of', 'json', str(out)]))
    stream, = info['streams']
    assert [stream[k] for k in ('codec_name','profile','width','height','pix_fmt','r_frame_rate')] == [
        'h264','High',W,H,'yuv420p','25/1']
    print(out.name, stream['duration'], stream['nb_frames'], 'frames', stream['profile'])
    out.replace(ROOT/out.name)
    meta = {k:take[k] for k in ('file','startURL','typedText','clicks')}
    meta.update(duration=float(stream['duration']), zoomTargets=[z['target'] for z in take['zooms']])
    (ROOT/'.work'/f"{take['id']}.json").write_text(json.dumps(meta,indent=2,ensure_ascii=False))


if __name__ == '__main__':
    render(Path(sys.argv[1]))
