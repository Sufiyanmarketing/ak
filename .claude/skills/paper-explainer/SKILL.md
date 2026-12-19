---
name: paper-explainer
description: Make a faceless 9:16 paper collage explainer, a narrated film where every piece is a paper cut-out. AI pictures keyed off their screens and cut out as stickers with white torn edges, paper textures and torn-paper sheets for scene changes, stop-motion sway on 3-frame holds, a clock tower, an old TV that plays the film back, a typewriter, birds and clouds, with typewriter-style titles, a script accent word and clean captions timed to the voice. Built in code (HyperFrames, HTML + GSAP), rendered at 240 fps and blended down for real motion blur. Use for the paper explainer, the paper collage explainer, the cut-out paper sticker look, torn paper scene changes, or a narrated faceless explainer in the paper style. Not for talking-head edits.
---

# Paper collage explainer

**You supply:** the script and its narration (a voice take plus word timings), your own music and sound effects, and the pictures for each scene (generated images on a flat green or magenta screen work best). No music, sound effects or voice are bundled: put them in `assets/audio/` (`voice.wav`, `bed.wav`, and the effects `whoosh_soft`, `whoosh1`, `pop1`, `pop2`, `tick1`, `tick2`, `ding2`, `riser1`, `swish1`, `swish2`, `shutter`). Any sound file that is missing is skipped, so the film still renders silent.

A faceless 9:16 explainer in code (HyperFrames: HTML + GSAP, rendered frame by frame).
The worked example is the film itself: `index.html` (23.6 s, built from `film.css` + `film.js` by `tools/build.py`).
Read it for a full film's worth of real timings: how each cut-out lands, the torn-paper scene changes, the caption blocks and the sound cue list.

Also load the `hyperframes` skill (if you have it) for the render contract.

## The look

- Everything on screen is paper: cut-out stickers with a white torn edge, paper sheets, torn black paper borders, watercolour and sky plates.
- Pieces are thrown onto the page from below with a small turn and settle with a little overshoot, then sway and breathe on 3-frame holds (hand-made stop-motion feel).
- The camera moves smoothly on every sub-frame, so the 240 fps master blended down has real motion blur.
- Scene changes are torn paper sheets wiping across, or a paper tear opening, on the music's half-beats. Everything inside a scene is timed to the narration.
- Type: a typewriter-style mono for titles and big caption words, a script for the small accent word above them, Inter Tight for the line under them. Bodoni (a macOS system font) for a few serif accents.
- A prompt bar types the request to Claude at the open, and the finale TV plays moments of the film back.

## Steps

1. **Script and voice.** Write the narration, record or generate the voice take, and transcribe it with word timings (`vo/tr/transcript.json` in the example).
2. **Pictures.** Generate each subject on a flat green or magenta screen (clouds on black). `tools/cut.py` keys the screen out, removes the spill, splits sheets into single objects and writes the cut-outs to `assets/img/`. `tools/torn.py` makes the torn paper sheets (seeded, so a re-run is identical). `tools/raw.py` lines the un-cut picture up behind a sticker for the reveal.
3. **Scenes.** Edit `film.js` (motion) and `tools/build.py` (markup, captions, sound cues) for the new script, then `python3 tools/build.py` writes `index.html`.
4. **Sound.** `tools/mix.py` places the voice and builds the ducked music bed. Use music and effects you have the rights to.
5. **Check.** `$S/tools/snap.sh <project> a t1,t2,...` for stills, `tools/strips.sh` for strips across cuts.
6. **Finish.** Render at 240 fps with `npx hyperframes render`, then `tools/blend.sh` blends to 29.97 fps with motion blur. `tools/tvclip.sh` builds the TV clip for the finale.

## Files

```
film.css, film.js, index.html   the look, the motion, and the built film
tools/build.py    writes index.html from film.css + film.js, the image manifest and the sound cues
tools/cut.py      keyed cut-outs from generated pictures      tools/torn.py   torn paper sheets
tools/raw.py      the un-cut picture behind a sticker         tools/mix.py    voice placement + ducked music bed
tools/tvclip.sh   the finale TV clip                          tools/blend.sh  240 to 29.97 fps motion-blur blend
tools/snap.sh     sheets of stills                            tools/strips.sh frame strips across cuts
assets/img/       the example's paper cut-outs, plates and textures
assets/fonts/     Inter Tight (SIL OFL). The mono and script fonts are not bundled: drop Moki Mono and Adventures Script
                  into assets/fonts/ if you have them, otherwise Courier New and a script fallback are used
assets/audio/     empty: add your own voice, music and effects
vo/tr/            the example's word timings
```

Needs ffmpeg, Python with numpy and OpenCV, and `npx hyperframes` (0.10.41 was used).
