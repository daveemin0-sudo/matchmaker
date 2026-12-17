#!/usr/bin/env python3
"""Makes Hook Me by Sam's own ringtone and message sound from scratch.

Every sample is computed here (soft bell notes, no recordings and no samples taken from
anywhere), so the sounds belong to the project. See sounds/README.md for the licence.

Run:  python3 tools/make-sounds.py
Then encode (ffmpeg):
  ffmpeg -y -i build/hook_ring.wav    -c:a libvorbis -q:a 4 android/app/src/main/res/raw/hook_ring.ogg
  ffmpeg -y -i build/hook_message.wav -c:a libvorbis -q:a 4 android/app/src/main/res/raw/hook_message.ogg
  ffmpeg -y -i build/hook_ring.wav    -c:a libmp3lame -b:a 96k sounds/hook-ring.mp3
  ffmpeg -y -i build/hook_message.wav -c:a libmp3lame -b:a 96k sounds/hook-message.mp3
Only the Python standard library is used.
"""
import array
import math
import os
import wave

RATE = 44100


def note(freq, dur, amp=1.0, bright=1.0):
    """One soft bell / marimba-like note: a few partials that fade at their own pace."""
    partials = [(1.0, 1.0, 2.2), (2.0, 0.32 * bright, 3.6), (3.0, 0.10 * bright, 5.5), (4.07, 0.05 * bright, 8.0)]
    n = int(dur * RATE)
    out = [0.0] * n
    attack = int(0.004 * RATE)
    for i in range(n):
        t = i / RATE
        env_a = min(1.0, i / attack) if attack else 1.0
        s = 0.0
        for ratio, a, decay in partials:
            f = freq * ratio
            if f > RATE / 2.2:
                continue
            s += a * math.exp(-decay * t) * math.sin(2 * math.pi * f * t)
        out[i] = amp * env_a * s
    return out


def mix(buf, part, at):
    start = int(at * RATE)
    for i, v in enumerate(part):
        j = start + i
        if j >= len(buf):
            break
        buf[j] += v


def normalise(buf, peak_db):
    peak = max(abs(v) for v in buf) or 1.0
    gain = (10 ** (peak_db / 20.0)) / peak
    return [v * gain for v in buf]


def fade_tail(buf, seconds):
    n = int(seconds * RATE)
    for k in range(n):
        buf[-1 - k] *= k / n


def save(path, buf):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    pcm = array.array('h', (int(max(-1.0, min(1.0, v)) * 32767) for v in buf))
    with wave.open(path, 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(pcm.tobytes())


HZ = {'E4': 329.63, 'B4': 493.88, 'E5': 659.26, 'G#5': 830.61, 'B5': 987.77, 'C#6': 1108.73, 'E6': 1318.51}


def ringtone():
    """A warm rising call in E major, twice, then a breath. 4 seconds; Android loops it."""
    buf = [0.0] * int(4.0 * RATE)
    phrase_a = [('E5', 0.00), ('G#5', 0.15), ('B5', 0.30), ('E6', 0.45)]
    phrase_b = [('E5', 1.40), ('G#5', 1.55), ('B5', 1.70), ('C#6', 1.85), ('B5', 2.10)]
    for name, at in phrase_a + phrase_b:
        long_note = name == 'E6' or at == 2.10
        mix(buf, note(HZ[name], 1.4 if long_note else 0.9, 0.9 if long_note else 0.75), at)
    # A soft low note under each phrase, for warmth on small phone speakers.
    mix(buf, note(HZ['E4'], 1.3, 0.35, bright=0.4), 0.0)
    mix(buf, note(HZ['B4'], 1.3, 0.30, bright=0.4), 1.40)
    fade_tail(buf, 0.05)
    return normalise(buf, -1.0)


def message():
    """A short, light two-note chime for a new message."""
    buf = [0.0] * int(0.75 * RATE)
    mix(buf, note(HZ['B5'], 0.6, 0.8), 0.0)
    mix(buf, note(HZ['E6'], 0.65, 1.0), 0.09)
    fade_tail(buf, 0.04)
    return normalise(buf, -3.0)


if __name__ == '__main__':
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'build')
    save(os.path.join(root, 'hook_ring.wav'), ringtone())
    save(os.path.join(root, 'hook_message.wav'), message())
    print('wrote build/hook_ring.wav and build/hook_message.wav')
