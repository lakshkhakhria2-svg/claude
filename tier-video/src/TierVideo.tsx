import { AbsoluteFill, Html5Audio, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import type { Caption } from '@remotion/captions';
import captionsJson from '../public/captions.json';
import { AdCaptions } from './ad/AdCaptions';
import { Confetti, usePunch } from './ad/parts';
import { CutVideo } from './CutVideo';
import { FONT_CAPTION } from './fonts';
import { CUT_FRAMES, cutCaptions } from './jumpcut';
import { BOARD_H, BOARD_Y, RANKED, TierBoard } from './TierBoard';
import type { TierId } from './tiers';

export const HOLD_FRAMES = 24;
export const TIER_VIDEO_FRAMES = CUT_FRAMES + HOLD_FRAMES;

const captions = cutCaptions(captionsJson as Caption[]);
const FOOTAGE_TOP = BOARD_Y + BOARD_H + 14;
const HOOK_END = Math.min(...RANKED.map((m) => m.announce)) - 0.1;

const VERDICT_SFX: Record<TierId, { src: string; volume: number }> = {
  S: { src: 'sfx/chime.wav', volume: 0.6 },
  A: { src: 'sfx/chime.wav', volume: 0.4 },
  B: { src: 'sfx/whoosh.wav', volume: 0.45 },
  C: { src: 'sfx/whoosh.wav', volume: 0.45 },
  D: { src: 'sfx/whoosh.wav', volume: 0.45 },
  F: { src: 'sfx/boom.wav', volume: 0.55 },
};

/** The footage in its own window under the board, with a small punch-in on every verdict. */
const Footage: React.FC = () => {
  const punches = RANKED.map((m) => usePunch(m.verdict));
  const punch = Math.max(...punches) * 0.06;
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top: FOOTAGE_TOP, bottom: 0, overflow: 'hidden' }}>
      <div style={{ position: 'absolute', inset: 0, transform: `scale(${1 + punch})` }}>
        <CutVideo src="video.mp4" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 40%' }} />
      </div>
      <div style={{ position: 'absolute', inset: 0, height: 60, background: 'linear-gradient(#0c0c12, rgba(12,12,18,0))' }} />
    </div>
  );
};

const Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (frame / fps > HOOK_END) return null;
  const a = spring({ frame, fps, config: { damping: 12, stiffness: 180 } });
  const b = spring({ frame: frame - 6, fps, config: { damping: 10, stiffness: 200 } });
  const out = interpolate(frame / fps, [HOOK_END - 0.2, HOOK_END], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ alignItems: 'center', paddingTop: FOOTAGE_TOP + 40, fontFamily: FONT_CAPTION, fontWeight: 900, opacity: out }}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
        <div
          style={{
            fontSize: 62,
            color: '#111',
            background: 'white',
            padding: '10px 30px 14px',
            borderRadius: 18,
            letterSpacing: -1,
            transform: `translateY(${interpolate(a, [0, 1], [-60, 0])}px) rotate(-2deg)`,
            opacity: a,
            boxShadow: '0 12px 30px rgba(0,0,0,0.45)',
          }}
        >
          Is YOUR revision method
        </div>
        <div
          style={{
            fontSize: 110,
            lineHeight: 1,
            color: 'white',
            background: '#FF5A5F',
            padding: '12px 40px 20px',
            borderRadius: 24,
            letterSpacing: -2,
            transform: `scale(${b}) rotate(2deg)`,
            boxShadow: '0 14px 34px rgba(255,90,95,0.5)',
          }}
        >
          F TIER?
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const TierVideo: React.FC = () => {
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill style={{ backgroundColor: '#0c0c12' }}>
      <Footage />
      <TierBoard />
      <Hook />
      <Sequence durationInFrames={CUT_FRAMES} layout="none">
        <AdCaptions captions={captions} bottom={380} />
      </Sequence>
      {RANKED.filter((m) => m.tier === 'S').map((m) => (
        <Confetti key={m.label} at={m.verdict} count={70} />
      ))}
      {RANKED.map((m) => (
        <Sequence key={m.label} from={Math.round(m.verdict * fps)} layout="none">
          <Html5Audio src={staticFile(VERDICT_SFX[m.tier].src)} volume={VERDICT_SFX[m.tier].volume} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
