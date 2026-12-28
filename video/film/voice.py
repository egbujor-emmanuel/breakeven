"""Records every line of script.txt with George, on this computer, free. One breath per sentence.
Each word's moment is worked out from how many sounds it has inside its sentence. Lines already recorded are kept."""
import json, os, re, subprocess, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
VOICE, SPEED, PAUSE = 'bm_george', 1.1, {'.': 0.36, ':': 0.24, '?': 0.4}
home = os.path.expanduser('~/.cache/hyperframes/tts'); k = Kokoro(f'{home}/models/kokoro-v1.0.onnx', f'{home}/voices/voices-v1.0.bin')
say = lambda t: re.sub(r'\bTAO\b', 'taow', t.replace('Bittensor', 'Bit-tensor').replace('keyholder', 'key-holder'))
sounds = lambda w: max(1, len(re.sub(r'[\sˈˌ.,:?!]', '', k.tokenizer.phonemize(say(w), 'en-gb'))))
for line in open('script.txt', encoding='utf8'):
    if not re.match(r'^\w+: ', line): continue
    name, text = line.strip().split(': ', 1); text = re.sub(r'\{[^=}]+=([^}]+)\}', r'\1', text).replace('|', ' '); f = f'voice/{name}'
    if os.path.exists(f + '.json') and json.load(open(f + '.json', encoding='utf8'))['text'] == text: continue
    parts, words, at = [], [], 0.0
    for s in re.findall(r'[^.:?]+[.:?]', text):
        s = s.strip(); x, rate = k.create(say(s), voice=VOICE, speed=SPEED, lang='en-gb')
        on = np.flatnonzero(np.abs(x) > 0.01); x = x[max(0, on[0] - 240): on[-1] + 900]; long = len(x) / rate
        # A comma is a short breath, so it counts as a few sounds of its own.
        ws = s.split(); n = [sounds(w) for w in ws]; pause = [4 if w.endswith(',') else 0 for w in ws]; one, t = long / (sum(n) + sum(pause)), at
        for w, c, p in zip(ws, n, pause): words.append({'w': w, 's': round(t, 3), 'e': round(t + c * one, 3)}); t += (c + p) * one
        gap = PAUSE[s[-1]]; parts += [x, np.zeros(int(gap * rate), x.dtype)]; at += long + int(gap * rate) / rate
    sf.write(f + '.wav', np.concatenate(parts[:-1]), rate); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f + '.wav', '-b:a', '192k', f + '.mp3'], check=True); os.remove(f + '.wav')
    json.dump({'text': text, 'words': words}, open(f + '.json', 'w', encoding='utf8'), indent=1); print(name, len(words), 'words, ends', words[-1]['e'])
