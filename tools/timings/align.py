r"""Match whisper's timed words to the book's text, word for word.
Book words are the text's /\S+/ runs, the same split app.js makes. Each gets
the start time (centiseconds) of the spoken word it matches; words whisper
missed or heard differently are interpolated between their neighbours."""
import json, re, sys, os, difflib
translations, raw_dir, out = sys.argv[1:4]
book = [t for t in json.load(open(translations)) if t["title"] == "William Abbott Oldfather"][0]["chapters"]
norm = lambda w: re.sub(r"[^a-z0-9]", "", w.lower())
chapters, stats = [], []
for i, text in enumerate(book):
    toks = [m.group() for m in re.finditer(r"\S+", text)]
    path = f"{raw_dir}/{i+1:02d}.json"
    if not os.path.exists(path):
        chapters.append([]); print("missing", i + 1); continue
    raw = json.load(open(path))
    a = [norm(t) for t in toks]
    b = [norm(w[0]) for w in raw]
    times = [None] * len(toks)
    sm = difflib.SequenceMatcher(None, a, b, autojunk=False)
    for blk in sm.get_matching_blocks():
        for k in range(blk.size):
            times[blk.a + k] = raw[blk.b + k][1]
    matched = sum(t is not None for t in times)
    # interpolate the gaps
    known = [k for k, t in enumerate(times) if t is not None]
    end = raw[-1][2] if raw else 0
    for k in range(len(times)):
        if times[k] is not None: continue
        prev = max((j for j in known if j < k), default=None)
        nxt = min((j for j in known if j > k), default=None)
        t0 = times[prev] if prev is not None else 0.0
        t1 = times[nxt] if nxt is not None else end
        p0 = prev if prev is not None else -1
        p1 = nxt if nxt is not None else len(times)
        times[k] = t0 + (t1 - t0) * (k - p0) / (p1 - p0)
    cs = []
    for t in times:
        c = int(round(t * 100))
        cs.append(max(c, cs[-1]) if cs else c)
    chapters.append(cs)
    stats.append((i + 1, len(toks), matched))
json.dump({"words": [len(c) for c in chapters], "starts": chapters}, open(out, "w"), separators=(",", ":"))
low = [s for s in stats if s[2] / s[1] < 0.9]
print("chapters", len(stats), "words", sum(s[1] for s in stats), "matched", sum(s[2] for s in stats))
print("below 90% matched:", low)
