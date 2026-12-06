"""Generate the promo's background music: a soft pad with a plucked arpeggio, 96 BPM, in D.

Usage: python scripts/make-music.py <seconds>   (writes public/music.wav)
"""
import sys
import wave

import numpy as np

SR = 44100
SECONDS = float(sys.argv[1]) if len(sys.argv) > 1 else 26.0
BAR = 4 * 60 / 96  # 2.5 s
n = int(SR * SECONDS)
t = np.arange(n) / SR
rng = np.random.default_rng(7)


def hz(midi):
    return 440.0 * 2 ** ((midi - 69) / 12)


# Dmaj7, Bm7, Gmaj7, A6 — one chord per bar.
CHORDS = [[50, 57, 61, 64, 66], [47, 54, 57, 62, 66], [43, 50, 54, 59, 62], [45, 52, 57, 61, 66]]

left = np.zeros(n)
right = np.zeros(n)

bars = int(np.ceil(SECONDS / BAR))
for b in range(bars):
    chord = CHORDS[b % 4]
    start = b * BAR
    # Pad: detuned sines with a slow swell, overlapping into the next bar.
    seg = (t >= start) & (t < start + BAR + 0.8)
    st = t[seg] - start
    env = np.minimum(st / 0.6, 1) * np.clip((BAR + 0.8 - st) / 0.8, 0, 1)
    for note in chord[1:]:
        f = hz(note)
        tone = np.sin(2 * np.pi * f * st) + 0.6 * np.sin(2 * np.pi * f * 1.004 * st) + 0.15 * np.sin(4 * np.pi * f * st)
        left[seg] += 0.05 * env * tone
        right[seg] += 0.05 * env * np.sin(2 * np.pi * f * 0.997 * st + 0.5)
    # Bass: chord root, soft attack.
    bass = np.sin(2 * np.pi * hz(chord[0] - 12) * st) * np.minimum(st / 0.05, 1) * np.exp(-st / 1.6) * (st < BAR)
    left[seg] += 0.22 * bass
    right[seg] += 0.22 * bass
    # Arpeggio: eighth notes through the chord, an octave up, panned left and right.
    order = [1, 2, 3, 4, 3, 2, 3, 4]
    for k, idx in enumerate(order):
        on = start + k * BAR / 8
        seg2 = (t >= on) & (t < on + 0.9)
        pt = t[seg2] - on
        f = hz(chord[idx] + 12)
        pluck = (np.sin(2 * np.pi * f * pt) + 0.3 * np.sin(4 * np.pi * f * pt)) * np.exp(-pt / 0.25) * np.minimum(pt / 0.004, 1)
        pan = 0.35 if k % 2 else 0.65
        left[seg2] += 0.09 * pluck * (1 - pan) * 2
        right[seg2] += 0.09 * pluck * pan * 2

# Room: convolve with a short decaying noise tail.
ir_len = int(SR * 1.8)
ir = rng.standard_normal(ir_len) * np.exp(-np.arange(ir_len) / (SR * 0.45))
ir /= np.sqrt(np.sum(ir**2))


def reverb(x):
    size = 1 << int(np.ceil(np.log2(len(x) + ir_len)))
    wet = np.fft.irfft(np.fft.rfft(x, size) * np.fft.rfft(ir, size), size)[: len(x)]
    return x + 0.35 * wet


left, right = reverb(left), reverb(right)

fade = np.minimum(t / 1.0, 1) * np.clip((SECONDS - t) / 2.5, 0, 1)
stereo = np.stack([left * fade, right * fade], axis=1)
stereo *= 0.7 / np.max(np.abs(stereo))
assert stereo.shape == (n, 2) and np.max(np.abs(stereo)) <= 0.71

with wave.open("public/music.wav", "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((stereo * 32767).astype("<i2").tobytes())
print(f"public/music.wav: {SECONDS:.2f} s")
