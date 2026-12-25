"""Step 1. Turns the script into one audio file per line, and a timeline everything else follows.

A line uses your recording when there is one:
  voice/take.m4a       one recording, with two seconds of silence between lines or between sentences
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


def even(sound):
    """Brings every line to the same loudness, with soft ends."""
    level, _ = loudness(sound)
    speech = level[level > level.max() * 0.1]
    sound = np.clip(sound * (0.1 / np.sqrt((speech ** 2).mean())), -0.95, 0.95)
    fade = int(RATE * 0.02)
    sound[:fade] *= np.linspace(0, 1, fade)
    sound[-fade:] *= np.linspace(1, 0, fade)
    return sound


takes = {}
for path in glob.glob(f"{HERE}/voice/take.*"):
    sound = load(path)
    cuts = [p for p in pauses(sound, 1.2)]
    edges = [0, *[(a + b) / 2 for a, b in cuts], len(sound) / RATE]
    parts = [sound[int(a * RATE): int(b * RATE)] for a, b in zip(edges, edges[1:])]
    parts = [part for part in parts if loudness(part)[0].max() > 0.02]
    sentences = [len(re.split(r"(?<=[.?!])\s+(?=[A-Z])", line["say"])) for line in lines]
    if len(parts) == sum(sentences):
        # A long silence after every sentence: put each line together again, with a short pause.
        rest, parts = iter(parts), []
        for count in sentences:
            joined = [piece for _ in range(count) for piece in (trim(next(rest)), np.zeros(int(RATE * 0.35), np.float32))]
            parts.append(np.concatenate(joined[:-1]))
    if len(parts) != len(lines):
        sys.exit(f"The recording has {len(parts)} parts, but the script has {len(lines)} lines and {sum(sentences)} sentences. Leave two seconds of silence after every line, or after every sentence.")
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
    sound = even(trim(sound))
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
