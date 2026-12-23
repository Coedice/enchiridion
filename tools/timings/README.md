# Word timings for follow-along

`assets/data/timings/<slug>.json` gives the start time (centiseconds) of every
word of each chapter, so the player can underline the word being read.

Regenerate after changing the audio or the text:

```sh
uv venv /tmp/fw && VIRTUAL_ENV=/tmp/fw uv pip install faster-whisper
/tmp/fw/bin/python -I tools/timings/transcribe.py small.en assets/audio/william-abbott-oldfather /tmp/raw
python3 tools/timings/align.py assets/data/translations.json /tmp/raw assets/data/timings/william-abbott-oldfather.json
```

`transcribe.py` runs Whisper (small.en, CPU) with word timestamps, about 0.7x
real time on one ARM core. `align.py` matches the recognised words to the
book's text (98.5% matched for Oldfather) and interpolates the rest. Words are
the text's `/\S+/` runs, the same split `app.js` makes; if a chapter's count
ever disagrees, the app turns follow-along off for that chapter.
