"""One clip per sentence, so the picture knows when each sentence starts. British voice, on this computer, free."""
import json, os, sys, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
home = os.path.expanduser('~/.cache/hyperframes/tts'); k = Kokoro(f'{home}/models/kokoro-v1.0.onnx', f'{home}/voices/voices-v1.0.bin')
lines, out = json.load(open('lines.json', encoding='utf8')), {}
for s, parts in lines.items():
    for i, t in enumerate(parts):
        f = f'voice/{s}-{i}.wav'
        if os.path.exists(f): out[f'{s}-{i}'] = round(sf.info(f).duration, 3); continue
        x, rate = k.create(t.replace('tao', 'taow').replace("Bittensor", "Bit-tensor"), voice='bf_emma', speed=1.0, lang='en-gb')
        on = np.flatnonzero(np.abs(x) > 0.01); x = x[max(0, on[0] - 480): on[-1] + 1200]
        sf.write(f, x, rate); out[f'{s}-{i}'] = round(len(x) / rate, 3)
json.dump(out, open('voice/lengths.json', 'w'), indent=1); print(sum(out.values()), 'seconds spoken'); print(out)
