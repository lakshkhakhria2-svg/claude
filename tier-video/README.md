# Study Plan: revision methods tier list (Remotion)

A 1080×1920 short: the original phone clip with word-by-word subtitles and an animated S–F tier board.

- `public/video.mp4`: the clip, made upright at 30fps (not committed; copy your clip here)
- `public/captions.json`: Whisper word timings, with "Cramming" and "Summarising" corrected by hand
- `src/tiers.ts`: each method, its tier and when it's named and ranked (edit this to re-rank or retime)
- `src/TierBoard.tsx`: board, flying chips, verdict stamps, outro glow, "link in bio" card
- `src/Captions.tsx`: TikTok-style subtitles

```bash
npm install
npm run transcribe   # optional: rebuilds captions.json, undoing the hand fixes (needs huggingface.co)
npm run studio       # preview and tweak
npm run render       # writes out/tier-video.mp4
```
