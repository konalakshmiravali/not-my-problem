"""Step 1. Turns the script into one audio file per line, and a timeline everything else follows.

A line uses your recording when there is one:
  voice/take.m4a       one recording of all the lines, with a clear pause after each
  voice/01.m4a, ...    or one file for each line, which wins over the take
Any other line is spoken by Kokoro. That voice is for drafts only: the contest wants the entrant's own.
"""
import glob
import json
import os
import re
import subprocess
import sys

import numpy as np
import soundfile as sf

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1]
RATE = 48000
script = json.load(open(f"{HERE}/script.json"))
lines = script["lines"]
os.makedirs(f"{OUT}/lines", exist_ok=True)


def load(path):
    """Reads any audio file as mono sound, without rumble."""
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", path, "-af", "highpass=f=80", "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"], check=True, capture_output=True).stdout
    return np.frombuffer(raw, np.float32).copy()


def loudness(sound, window=0.02):
    n = int(RATE * window)
    frames = sound[: len(sound) // n * n].reshape(-1, n)
    return np.sqrt((frames ** 2).mean(1) + 1e-12), window


def pauses(sound, longest_only=0.12):
    """The silent stretches inside a sound, as (start, end) in seconds."""
    level, window = loudness(sound)
    quiet = level < max(level.max() * 0.04, 1e-4)
    found, begin = [], None
    for i, silent in enumerate([*quiet, False]):
        if silent and begin is None:
            begin = i
        if not silent and begin is not None:
            if (i - begin) * window >= longest_only:
                found.append((begin * window, i * window))
            begin = None
    return found


def trim(sound):
    level, window = loudness(sound)
    loud = np.where(level > max(level.max() * 0.04, 1e-4))[0]
    return sound[max(0, int((loud[0] * window - 0.04) * RATE)): int((loud[-1] * window + 0.14) * RATE)]


def tighten(sound, longest=0.6):
    """Shortens the long silences inside a line. Words are never cut, sped up or changed."""
    kept, at = [], 0
    for begin, end in pauses(sound, longest):
        kept.append(sound[at: int((begin + longest / 2) * RATE)])
        at = int((end - longest / 2) * RATE)
    return np.concatenate([*kept, sound[at:]])


def even(sound):
    """Brings every line to the same loudness, with soft ends."""
    level, _ = loudness(sound)
    speech = level[level > level.max() * 0.1]
    sound = np.clip(sound * (0.1 / np.sqrt((speech ** 2).mean())), -0.95, 0.95)
    fade = int(RATE * 0.02)
    sound[:fade] *= np.linspace(0, 1, fade)
    sound[-fade:] *= np.linspace(1, 0, fade)
    return sound


def split(sound):
    """Cuts one recording into the script's lines, at the pauses that suit the length of each text.

    Silences need not be even: a cut costs little at a long pause, and a line costs more the
    further its length is from what its text needs at this speaker's speed.
    """
    voiced = trim(sound)
    gaps = pauses(voiced, 0.4)
    starts, ends = [0.0, *[b for _, b in gaps]], [*[a for a, _ in gaps], len(voiced) / RATE]
    if len(starts) < len(lines):
        sys.exit(f"The recording has only {len(starts)} parts, but the script has {len(lines)} lines. Leave a clear pause after every line.")
    size = [len(re.sub(r"\W", "", line["say"])) for line in lines]
    spoken = [b - a for a, b in zip(starts, ends)]
    speed = sum(spoken) / sum(size)
    best = {(0, 0): (0.0, None)}
    for done in range(1, len(lines) + 1):
        for to in range(done, len(starts) + 1):
            options = []
            for since in range(done - 1, to):
                if (done - 1, since) not in best:
                    continue
                expected = size[done - 1] * speed
                miss = (sum(spoken[since:to]) - expected) / (0.5 + 0.2 * expected)
                pause = 0 if to == len(starts) else starts[to] - ends[to - 1]
                options.append((best[done - 1, since][0] + miss ** 2 + max(0.0, 1.0 - pause) * 2, since))
            if options:
                best[done, to] = min(options)
    parts, to = [], len(starts)
    for done in range(len(lines), 0, -1):
        since = best[done, to][1]
        parts.append(voiced[max(0, int((starts[since] - 0.1) * RATE)): int((ends[to - 1] + 0.2) * RATE)])
        to = since
    return parts[::-1]


takes = {}
for path in glob.glob(f"{HERE}/voice/take.*"):
    sound = load(path)
    parts = split(sound)
    takes = {line["id"]: part for line, part in zip(lines, parts)}
for path in glob.glob(f"{HERE}/voice/[0-9][0-9].*"):
    takes[os.path.basename(path)[:2]] = load(path)

kokoro = None
now = script["start"]
timeline = []
for line in lines:
    sound = takes.get(line["id"])
    own = sound is not None
    if not own:
        if kokoro is None:
            from kokoro_onnx import Kokoro
            kokoro = Kokoro(f"{OUT}/kokoro-v1.0.onnx", f"{OUT}/voices-v1.0.bin")
        spoken, rate = kokoro.create(line["say"], voice="af_heart", speed=0.96, lang="en-us")
        sf.write(f"{OUT}/lines/tts.wav", spoken, rate)
        sound = load(f"{OUT}/lines/tts.wav")
    sound = even(tighten(trim(sound)))
    sf.write(f"{OUT}/lines/{line['id']}.wav", sound, RATE)
    length = len(sound) / RATE

    # Each caption starts where its words do: at the pause nearest to its share of the text.
    letters = [len(re.sub(r"\W", "", text.replace("$89", "eighty nine dollars").replace("3 March", "the third of March"))) for text in line["show"]]
    gaps, starts = pauses(sound), [0.0]
    for i in range(1, len(letters)):
        guess = length * sum(letters[:i]) / sum(letters)
        near = [end for _, end in gaps if abs(end - guess) < 1.6 and end > starts[-1] + 0.3]
        starts.append(min(near, key=lambda end: abs(end - guess)) if near else guess)
    timeline.append({"id": line["id"], "own": own, "start": round(now, 3), "end": round(now + length, 3),
                     "captions": [{"at": round(now + at, 3), "text": text} for at, text in zip(starts, line["show"])]})
    now += length + line["gap"]

json.dump({"length": round(now, 3), "draft": not all(one["own"] for one in timeline), "lines": timeline}, open(f"{OUT}/timeline.json", "w"), indent=1, ensure_ascii=False)
if now > 118:
    print(f"TOO LONG: {now:.1f} seconds. The video must stay under two minutes.")
print(f"{now:.1f} seconds, {sum(one['own'] for one in timeline)} of {len(lines)} lines in your voice")
for one in timeline:
    print(one["id"], one["start"], one["end"], [c["at"] for c in one["captions"]])
