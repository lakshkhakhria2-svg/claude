# Study Plan shorts (Remotion)

Four 1080×1920 compositions:

- `TierVideo`: revision methods tier list (IMG_2623), jump-cut, with the S–F board in the safe zone above the footage, a hook, a 1/9 counter and verdict sounds
- `StudyPlanAd`: the chess skit (IMG_2665) with a hook opener, checkmate slams with a boom, a rematch banner, confetti and a Study Plan outro. Timings live in `src/ad/timeline.ts`, graphics in `src/ad/`
- `ChristmasStory`, `NewYearStory`: motion-graphics stories (no footage) in `src/stories/`. Content stays between the story app's top and bottom UI

- `public/video.mp4`, `public/video-2665.mp4`: the clips, made upright at 30fps (not committed; copy your clips here)
- `public/captions-2665.json`: the skit's subtitles, retimed by hand to the real word onsets
- `public/sfx/`: whoosh, impact, boom and chime, synthesised with ffmpeg
- `public/captions.json`: Whisper word timings on the uncut clip, with "Cramming", "Summarising" and the Study Plan line fixed by hand
- `public/cut.json`: the stretches of IMG_2623 that are kept. `node scripts/jumpcut.mjs public/video.mp4 public/cut.json` rebuilds it; `src/jumpcut.ts` moves captions and tier timings onto the cut
- `src/tiers.ts`: each method, its tier and when it's named and ranked (edit this to re-rank or retime)
- `src/TierBoard.tsx`: board, flying chips, verdict stamps, outro glow, "link in bio" card
- `src/Captions.tsx`: TikTok-style subtitles

```bash
npm install
npm run transcribe   # optional: rebuilds captions.json, undoing the hand fixes (needs huggingface.co)
npm run studio       # preview and tweak
npm run render       # writes out/tier-video.mp4
npx remotion render StudyPlanAd out/study-plan-ad.mp4
npx remotion render ChristmasStory out/christmas-story.mp4
npx remotion render NewYearStory out/new-year-story.mp4
```
