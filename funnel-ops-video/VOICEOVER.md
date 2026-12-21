# Video 1 — voiceover, timed to the animation

Use with `out/video1-clean-for-voiceover-9x16.mp4` (no burned-in captions, music already low).
Each line starts at the time shown. Record or generate each line on its own clip, drop it at that time in CapCut, then turn on Auto-captions.

| Start | Line |
|---|---|
| 0.2s | Coaches — your funnel isn't selling, and it's not your coaching. |
| 3.1s | It's one broken step. Your page, your ads, or your follow-up. |
| 8.1s | I'm Sufiyan from Funnel Ops. I've generated over 800 thousand dollars for coaches, and helped one health coach do 1 million NOK in 30 days. |
| 15.1s | This Christmas, I'm giving 5 coaches a free 45-minute funnel audit. We go through your funnel, your ads and your tech — in plain language. |
| 24.1s | You leave with the 3 fixes that matter most for January. Yours to keep, whether we work together or not. |
| 32.1s | Only 5 spots, and I review every funnel personally. Tap below and book your free audit now. |

**ElevenLabs voice prompt:** Confident male voice, friendly expert tone, medium pace, clear English, slight smile in the voice, emphasis on "free", "5 coaches" and "3 fixes".

**On-screen moments the voice should hit**
- 4.5s / 5.2s / 6.0s: page, ads, follow-up light up one by one; 6.8s: "ADS & TRACKING" turns red
- 9.6–11.4s: $800K+ counts up
- 19.9s / 20.7s / 21.4s: FUNNEL, ADS, TECH chips pop in
- 25.6s / 26.4s / 27.2s: the three checkmarks tick
- 34.6s: BOOK FREE button appears

If a voice line runs long, set that clip's speed to 1.05–1.1× in CapCut. Don't move the animation.

## Files
- `out/video1-captioned-9x16.mp4`: ready to run as is (works muted: captions + music). Reels/Stories.
- `out/video1-captioned-4x5.mp4`: the same, cropped for Feed.
- `out/video1-clean-for-voiceover-9x16.mp4`: for adding your voice.

## Rebuild after edits
Edit text or timing in `scene.html` (the `CAPS` list and the `render()` timings), then:
```bash
python3 music.py /tmp && node render.cjs /tmp/v.mp4 1
```
Then mix as in the commit notes (ffmpeg: video + music.wav at 0.55 + sfx.wav at 0.6, loudnorm -14 LUFS).
