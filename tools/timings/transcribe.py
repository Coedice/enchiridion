import sys, json, time, os, subprocess
import numpy as np
from faster_whisper import WhisperModel
model_name, audio_dir, out_dir = sys.argv[1], sys.argv[2], sys.argv[3]
only = sys.argv[4:]  # optional chapter numbers
m = WhisperModel(model_name, device="cpu", compute_type="int8", cpu_threads=1)
os.makedirs(out_dir, exist_ok=True)
files = sorted(f for f in os.listdir(audio_dir) if f.endswith(".mp3"))
for f in files:
    n = f[:-4]
    if only and n not in only: continue
    out = f"{out_dir}/{n}.json"
    if os.path.exists(out): continue
    t = time.time()
    pcm = subprocess.run(["ffmpeg","-v","error","-i",f"{audio_dir}/{f}","-f","f32le","-ac","1","-ar","16000","-"],capture_output=True,check=True).stdout
    segs, info = m.transcribe(np.frombuffer(pcm, np.float32), language="en", word_timestamps=True, beam_size=1)
    words = [[w.word, round(w.start, 2), round(w.end, 2)] for s in segs for w in s.words]
    json.dump(words, open(out, "w"))
    print(n, len(words), "words", round(info.duration), "s audio in", round(time.time() - t), "s", flush=True)
