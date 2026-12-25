"""Step 3. Turns the recording and the narration into the finished video.

  python docs/video/render.py OUT

The footage is 1920 by 960 with smooth zooms. Captions sit in a band below it, so they never
cover the page.
"""
import json
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor

import cv2
import numpy as np
import soundfile as sf
from PIL import Image, ImageDraw, ImageFont

OUT = sys.argv[1]
FPS, RATE = 30, 48000
WIDTH, HEIGHT, FOOTAGE = 1920, 1080, 960
SCREEN_W, SCREEN_H, SCALE = 1600, 800, 2
PAPER, INK, SOFT = (243, 236, 221), (42, 37, 32), (98, 88, 75)
SITE = "nmp-case.konalakshmiravali.workers.dev"
SOURCE = "Source: US Consumer Financial Protection Bureau, 2026 report to Congress"
WORKERS = 4
timeline = json.load(open(f"{OUT}/timeline.json"))
log = json.load(open(f"{OUT}/capture.json"))
FRAMES = int(timeline["length"] * FPS)


def font(size, name="Inter", style="SemiBold"):
    path = subprocess.run(["fc-match", "-f", "%{file}", f"{name}:style={style}"], capture_output=True, text=True).stdout
    return ImageFont.truetype(path, size)


# Shown on the picture and in the file name, so that only the real thing can be submitted.
MARK = "DRAFT VOICE" if timeline["draft"] else "" if log.get("take") == "real" else "REHEARSAL"


def smooth(x):
    x = min(1.0, max(0.0, x))
    return x * x * x * (x * (6 * x - 15) + 10)


# When each moment of the video was recorded, with the waits left out.
jumps, removed = [], 0.0
for begin, end in sorted(log["cuts"]):
    jumps.append((begin - log["zero"] - removed, end - begin))
    removed += end - begin


def source_frame(t):
    recorded = log["zero"] + t + sum(gap for moment, gap in jumps if moment <= t + 1e-6)
    return max(0, int((recorded - log["recordingStarted"]) * FPS))


def fit(box):
    """The smallest 2:1 view that holds a box, inside the screen."""
    w = min(SCREEN_W, max(box["w"], box["h"] * 2, 760))
    h = w / 2
    x = min(max(box["x"] + box["w"] / 2 - w / 2, 0), SCREEN_W - w)
    y = min(max(box["y"] + box["h"] / 2 - h / 2, 0), SCREEN_H - h)
    return np.array([x, y, w])


views = []
for key in sorted(log["views"], key=lambda one: one["at"]):
    views.append({"at": key["at"], "ease": key["ease"], "to": fit(key["box"])})


def view(t):
    now = views[0]["to"]
    for i, key in enumerate(views):
        if key["at"] > t:
            break
        until = min(t, views[i + 1]["at"]) if i + 1 < len(views) else t
        now = now + (key["to"] - now) * (smooth((until - key["at"]) / key["ease"]) if key["ease"] else 1.0)
    return now


def cursor(t):
    keys = log["cursor"]
    if t < keys[0]["at"] or t > keys[-1]["at"]:
        return None
    spot = keys[0]
    for before, after in zip(keys, keys[1:]):
        if t >= after["at"]:
            spot = after
            continue
        travel = min(0.7, after["at"] - before["at"])
        k = smooth((t - (after["at"] - travel)) / travel) if travel else 1
        return before["x"] + (after["x"] - before["x"]) * k, before["y"] + (after["y"] - before["y"]) * k
    return spot["x"], spot["y"]


def layer(width, height, draw, zoom=1):
    """Draws something as colour and coverage, ready to lay over a frame."""
    image = Image.new("RGBA", (width * zoom, height * zoom), (0, 0, 0, 0))
    draw(ImageDraw.Draw(image), zoom)
    pixels = np.asarray(image.resize((width, height), Image.LANCZOS)).astype(np.float32)
    return pixels[..., :3], pixels[..., 3:] / 255


def lay(frame, piece, x, y, strength=1.0):
    colour, cover = piece
    h, w = cover.shape[:2]
    x0, y0, x1, y1 = max(x, 0), max(y, 0), min(x + w, frame.shape[1]), min(y + h, frame.shape[0])
    if x0 >= x1 or y0 >= y1:
        return
    c, a = colour[y0 - y:y1 - y, x0 - x:x1 - x], cover[y0 - y:y1 - y, x0 - x:x1 - x] * strength
    frame[y0:y1, x0:x1] = (frame[y0:y1, x0:x1] * (1 - a) + c * a).astype(np.uint8)


def band(text):
    face = font(42)
    image = Image.new("RGB", (WIDTH, HEIGHT - FOOTAGE), INK)
    draw = ImageDraw.Draw(image)
    rows = [text]
    if draw.textlength(text, face) > 1500:
        words = text.split()
        split = min(range(1, len(words)), key=lambda i: abs(draw.textlength(" ".join(words[:i]), face) - draw.textlength(" ".join(words[i:]), face)))
        rows = [" ".join(words[:split]), " ".join(words[split:])]
    for i, row in enumerate(rows):
        draw.text((WIDTH / 2, (HEIGHT - FOOTAGE) / 2 + (i - (len(rows) - 1) / 2) * 52), row, PAPER, face, anchor="mm")
    if MARK:
        draw.text((24, HEIGHT - FOOTAGE - 14), MARK, (190, 160, 90), font(20), anchor="ls")
    return np.asarray(image)


captions = [caption for line in timeline["lines"] for caption in line["captions"]]
for caption, after in zip(captions, [*captions[1:], None]):
    caption["until"] = after["at"] if after else timeline["length"]
for line in timeline["lines"]:
    line["captions"][-1]["until"] = min(line["captions"][-1]["until"], line["end"] + 0.7)

ARROW = [(2, 2), (2, 40), (11, 32), (17, 46), (24, 43), (18, 29), (30, 29)]


def arrow(draw, zoom):
    points = [(x * zoom, y * zoom) for x, y in ARROW]
    draw.polygon(points, fill=(20, 20, 20, 255))
    draw.line([*points, points[0]], fill=(255, 255, 255, 255), width=int(2.6 * zoom), joint="curve")


def note(draw, zoom):
    draw.rounded_rectangle((0, 0, 1010 * zoom, 52 * zoom), 6 * zoom, fill=(*INK, 225))
    draw.text((505 * zoom, 26 * zoom), SOURCE, PAPER, font(24 * zoom, style="Medium"), anchor="mm")


def ending():
    image = Image.new("RGB", (WIDTH, HEIGHT), PAPER)
    draw = ImageDraw.Draw(image)
    draw.text((WIDTH / 2, 470), "Not My Problem", INK, font(128, "Georgia", "Bold"), anchor="mm")
    draw.text((WIDTH / 2, 590), "Zero didn't mean paid.", SOFT, font(50, "Georgia", "Italic"), anchor="mm")
    draw.text((WIDTH / 2, 720), SITE, (31, 58, 95), font(40, style="Medium"), anchor="mm")
    if MARK:
        draw.text((24, HEIGHT - 14), MARK, (140, 100, 30), font(20), anchor="ls")
    return np.asarray(image)


def render(part):
    first, last = FRAMES * part // WORKERS, FRAMES * (part + 1) // WORKERS
    cv2.setNumThreads(1)
    video = cv2.VideoCapture(f"{OUT}/capture.mkv")
    reached = source_frame(first / FPS)
    video.set(cv2.CAP_PROP_POS_FRAMES, reached)
    ok, picture = video.read()
    pointer, source, closing = layer(48, 60, arrow, 4), layer(1010, 52, note, 2), ending()
    empty, drawn = band(""), {}
    claim = next(line for line in timeline["lines"] if line["id"] == "05")["captions"][-1]
    finish = timeline["length"] - 2.3
    encoder = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{WIDTH}x{HEIGHT}", "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-threads", "1", "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-vf", "scale=out_color_matrix=bt709", f"{OUT}/part{part}.mp4"], stdin=subprocess.PIPE)
    for index in range(first, last):
        t = index / FPS
        wanted = source_frame(t)
        while reached < wanted:
            if not video.grab():
                break
            reached += 1
            if reached == wanted:
                picture = video.retrieve()[1]
        x, y, w = view(t)
        size = w * SCALE / WIDTH
        move = np.array([[size, 0, x * SCALE + size / 2 - 0.5], [0, size, y * SCALE + size / 2 - 0.5]])
        shrink = picture
        if size > 1.3:  # keep small text clean when the view is wide
            shrink = cv2.GaussianBlur(picture, (0, 0), 0.32 * size)
        shot = cv2.warpAffine(shrink, move, (WIDTH, FOOTAGE), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
        frame = np.empty((HEIGHT, WIDTH, 3), np.uint8)
        frame[:FOOTAGE] = cv2.cvtColor(shot, cv2.COLOR_BGR2RGB)
        for click in log["clicks"]:
            age = (t - click["at"]) / 0.45
            if 0 <= age < 1:
                centre = (int((click["x"] - x) / w * WIDTH), int((click["y"] - y) / w * WIDTH))
                over = frame[:FOOTAGE].copy()
                cv2.circle(over, centre, int(14 + 44 * age), (199, 119, 0), 6, cv2.LINE_AA)
                frame[:FOOTAGE] = cv2.addWeighted(over, 1 - age, frame[:FOOTAGE], age, 0)
        spot = cursor(t)
        if spot:
            stage = frame[:FOOTAGE]
            lay(stage, pointer, int((spot[0] - x) / w * WIDTH), int((spot[1] - y) / w * WIDTH))
        if claim["at"] <= t < claim["until"] + 0.3:
            lay(frame, source, (WIDTH - 1010) // 2, FOOTAGE - 76, smooth((t - claim["at"]) / 0.4) * smooth((claim["until"] + 0.3 - t) / 0.3))
        text = next((c["text"] for c in captions if c["at"] - 0.05 <= t < c["until"] - 0.05), "")
        if text not in drawn:
            drawn[text] = band(text) if text else empty
        frame[FOOTAGE:] = drawn[text]
        if t > finish:
            k = smooth((t - finish) / 0.6)
            frame = cv2.addWeighted(closing, k, frame, 1 - k, 0)
        encoder.stdin.write(frame.tobytes())
    encoder.stdin.close()
    if encoder.wait():
        raise RuntimeError("ffmpeg stopped")


def paper_sound():
    n = int(RATE * 0.5)
    t = np.linspace(0, 1, n)
    noise = np.random.default_rng(1).normal(size=n)
    noise = np.convolve(noise, np.ones(6) / 6, "same") - np.convolve(noise, np.ones(60) / 60, "same")
    return noise * np.sin(np.pi * t) ** 2 * 0.07


def stamp_sound():
    t = np.arange(int(RATE * 0.4)) / RATE
    thud = np.sin(2 * np.pi * (70 * t + 14 * (1 - np.exp(-t * 30)) / 3)) * np.exp(-t * 16)
    tap = np.random.default_rng(2).normal(size=len(t)) * np.exp(-t * 130) * 0.18
    return (thud + tap) * 0.38


def soundtrack():
    mix = np.zeros(int(timeline["length"] * RATE) + RATE, np.float32)
    pieces = [(sf.read(f"{OUT}/lines/{line['id']}.wav")[0], line["start"]) for line in timeline["lines"]]
    pieces += [({"paper": paper_sound, "stamp": stamp_sound}[one["name"]](), one["at"]) for one in log["sounds"]]
    for sound, start in pieces:
        begin = int(start * RATE)
        mix[begin: begin + len(sound)] += sound
    sf.write(f"{OUT}/mix.wav", mix[: int(timeline["length"] * RATE)], RATE)


if __name__ == "__main__":
    soundtrack()
    with ProcessPoolExecutor(WORKERS) as pool:
        list(pool.map(render, range(WORKERS)))
    open(f"{OUT}/parts.txt", "w").write("".join(f"file part{i}.mp4\n" for i in range(WORKERS)))
    target = "I=-14:TP=-1.5:LRA=11"
    heard = subprocess.run(["ffmpeg", "-hide_banner", "-i", f"{OUT}/mix.wav", "-af", f"loudnorm={target}:print_format=json", "-f", "null", "-"], capture_output=True, text=True).stderr
    level = json.loads(heard[heard.rindex("{"):heard.rindex("}") + 1])
    even = f"loudnorm={target}:linear=true:measured_I={level['input_i']}:measured_TP={level['input_tp']}:measured_LRA={level['input_lra']}:measured_thresh={level['input_thresh']}:offset={level['target_offset']}"
    name = f"{OUT}/not-my-problem{'-' + MARK.replace(' ', '-') if MARK else ''}.mp4"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-i", f"{OUT}/parts.txt", "-i", f"{OUT}/mix.wav", "-c:v", "copy", "-af", even, "-ar", str(RATE), "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-shortest", name], check=True)
    print(name)
