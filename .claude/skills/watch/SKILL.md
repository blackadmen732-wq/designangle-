---
name: watch
description: Watch a video for real (every second, every cut, every word) instead of judging from a few stills. Use for EVERY video: any reel/TikTok/YouTube link or screen recording the owner sends ("look at this", "make it like this"), every reference, and every render of ours before the owner sees it. Also compares ours with a reference side by side.
---
# Watch (the owner's rule: no exceptions)

Never describe, copy or judge a video from 3–4 stills. Watch it:

```bash
python3 tools/watch-video.py <file.mp4|.webm | reel/TikTok/YouTube link> [out_dir]          # one video
python3 tools/watch-video.py compare <ours.mp4> <reference file|link> [out_dir]               # ours vs the reference
```
- Output: `WATCH.md` (shot list, pace numbers, words with times), `sheet-NN.png` (3 s per sheet, a frame every
  0.25 s, the words said under it), `motion.png`; compare adds `COMPARE.md` + `compare-NN.png` (ours on top).
- **Read every sheet in order.** That is the watching. Then write down what the video does second by second
  (hook, camera, how big the hero object is, text style, when things change) before building anything.
- Screen recordings are cropped to the video automatically (black bars, or the moving part of a desktop screen).
- Links download with yt-dlp. A login-only Instagram reel: the owner exports `cookies.txt` from their browser and you set
  `MK_COOKIES=/path/cookies.txt`. Never ask for a password. Downloaded reels are reference only, never reposted.
- Second judge that sees real motion and hears the sound: add `--gemini` (Gemini watches the whole
  file; writes `GEMINI.md` with a shot list, problems and a score). The key is saved in the environment's network
  secrets (secure form, Bearer, host `generativelanguage.googleapis.com`); retired model → set `MK_GEMINI_MODEL`.
- Our own page or video: compare it with the reference the same way before showing it.

`tools/watch.py` is a different tool: it studies the narrated redesign videos (`redesign-eye`).
