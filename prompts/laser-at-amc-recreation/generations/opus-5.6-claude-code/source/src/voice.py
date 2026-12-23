"""Narration with the stock Kokoro voice 'af_heart' (Apache 2.0), one wav per phrase -> work/au/vo_XX.wav (24 kHz)"""
import sys, os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace('\\', '/'); sys.path.insert(0, R + '/src/lib')
import types, numpy as np, soundfile as sf
_s = types.ModuleType('segments'); _s.Tokenizer = _s.Profile = _s.Rules = object; sys.modules['segments'] = _s   # phonemizer's segments backend is not used
VOICE = 'af_heart'
# text, start s, end s (measured phrase positions), Kokoro speed
LINES = [("Light.", 1.96, 2.45, .80), ("is our hero.", 3.55, 4.80, .80), ("Once formed from xenon bulbs,", 6.32, 8.10, .85), ("it now dazzles this huge screen", 9.30, 11.60, .85), ("from laser light.", 11.75, 12.80, .85),
 ("It's how our favorite stories", 14.45, 16.35, .85), ("come to life.", 16.72, 17.85, .82), ("Creating worlds", 19.45, 20.35, .85), ("designed by brilliance,", 20.50, 21.95, .85), ("bursting with vibrance,", 22.52, 23.95, .85),
 ("full of details so flawless", 24.36, 26.40, .85), ("that the line between imagination", 26.88, 28.80, .88), ("and reality disappears.", 28.95, 30.70, .82), ("Where energy efficiency", 31.12, 32.55, .88), ("doesn't compromise performance,", 32.68, 34.35, .88),
 ("and a superior picture", 34.70, 36.12, .88), ("creates a more", 36.36, 37.30, .85), ("sustainable future.", 37.40, 39.05, .82), ("This is laser", 40.10, 41.85, .78), ("at A M C.", 42.00, 43.15, .90)]
SAY = {"at A M C.": "æt ˌeɪˌɛmsˈiː."}            # spelled out in phonemes: read as text, the A becomes "uh"
if __name__ == '__main__':
    from kokoro_onnx import Kokoro
    k = Kokoro(R + '/assets/dl/voice/kokoro.onnx', R + '/assets/dl/voice/voices.bin'); os.makedirs(R + '/work/au', exist_ok=True)
    for i, (t, a, b, sp) in enumerate(LINES):
        x, sr = k.create(SAY.get(t, t), voice=VOICE, speed=sp, lang='en-us', is_phonemes=t in SAY); e = np.abs(x) > .012 * np.abs(x).max(); j = np.where(e)[0]; x = x[max(0, j[0] - 200):j[-1] + 900]
        sf.write(f'{R}/work/au/vo_{i:02d}.wav', x, sr); print(i, t, f'{len(x)/sr:.2f}s  slot {b-a:.2f}s')
