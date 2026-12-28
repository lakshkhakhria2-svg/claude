import { AbsoluteFill, Html5Audio, OffthreadVideo, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import type { Caption } from '@remotion/captions';
import captionsJson from '../../public/captions-2665.json';
import { FONT_BODY, FONT_CAPTION, FONT_DISPLAY } from '../fonts';
import { AdCaptions } from './AdCaptions';
import { Outro } from './Outro';
import { AD, CAPTION_GAPS } from './timeline';
import { Confetti, Flash, RoundBanner, SlamText, useInOut, usePunch } from './parts';

const captions = (captionsJson as Caption[]).filter(
  (c) => !CAPTION_GAPS.some(([from, to]) => c.startMs >= from * 1000 && c.startMs < to * 1000),
);

const SFX = [
  { src: 'sfx/whoosh.wav', at: AD.hook.from + 0.05, volume: 0.45 },
  { src: 'sfx/boom.wav', at: AD.checkmate1, volume: 1 },
  { src: 'sfx/whoosh.wav', at: AD.rematch.from, volume: 0.5 },
  { src: 'sfx/boom.wav', at: AD.checkmate2, volume: 1 },
  { src: 'sfx/whoosh.wav', at: AD.outro, volume: 0.55 },
  { src: 'sfx/chime.wav', at: AD.outro + 0.4, volume: 0.5 },
];

const Footage: React.FC = () => {
  const frame = useCurrentFrame();
  const p1 = usePunch(AD.checkmate1);
  const p2 = usePunch(AD.checkmate2);
  const punch = p1 * 0.16 + p2 * 0.22;
  const shake = (p1 + p2) * 16;

  return (
    <AbsoluteFill
      style={{
        transform: `scale(${1 + punch}) translate(${Math.sin(frame * 2.1) * shake}px, ${Math.cos(frame * 1.7) * shake}px)`,
      }}
    >
      <OffthreadVideo src={staticFile('video-2665.mp4')} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
    </AbsoluteFill>
  );
};

const Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = useInOut(AD.hook.from, AD.hook.to);
  if (!p) return null;
  const line2 = spring({ frame: frame - 0.25 * fps, fps, config: { damping: 11, stiffness: 190 } });

  return (
    <AbsoluteFill style={{ alignItems: 'center', paddingTop: 150, fontFamily: FONT_CAPTION, fontWeight: 900 }}>
      <div style={{ opacity: p, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
        <div
          style={{
            fontSize: 64,
            color: '#111',
            background: 'white',
            padding: '10px 30px 14px',
            borderRadius: 18,
            letterSpacing: -1,
            transform: `translateY(${interpolate(p, [0, 1], [-80, 0])}px) rotate(-2deg)`,
            boxShadow: '0 12px 30px rgba(0,0,0,0.45)',
          }}
        >
          His study method
        </div>
        <div
          style={{
            fontSize: 76,
            lineHeight: 1,
            whiteSpace: 'nowrap',
            color: 'white',
            background: '#FF5A5F',
            padding: '14px 36px 20px',
            borderRadius: 22,
            letterSpacing: -2,
            textTransform: 'uppercase',
            transform: `scale(${line2}) rotate(2deg)`,
            boxShadow: '0 14px 34px rgba(255,90,95,0.5)',
          }}
        >
          lost him this game
        </div>
      </div>
    </AbsoluteFill>
  );
};

const FindsAppLabel: React.FC = () => {
  const p = useInOut(AD.findsApp.from, AD.findsApp.to);
  if (!p) return null;
  return (
    <AbsoluteFill style={{ alignItems: 'center', paddingTop: 150 }}>
      <div
        style={{
          opacity: p,
          transform: `translateY(${interpolate(p, [0, 1], [-40, 0])}px)`,
          fontFamily: FONT_BODY,
          fontWeight: 800,
          fontStyle: 'italic',
          fontSize: 54,
          color: 'white',
          background: 'rgba(0,0,0,0.65)',
          padding: '14px 34px',
          borderRadius: 18,
        }}
      >
        one scroll later...
      </div>
    </AbsoluteFill>
  );
};

const StudyPlanTitle: React.FC = () => {
  const p = useInOut(AD.studyPlanTitle.from, AD.studyPlanTitle.to);
  if (!p) return null;
  return (
    <AbsoluteFill style={{ alignItems: 'center', paddingTop: 150 }}>
      <div
        style={{
          fontFamily: FONT_DISPLAY,
          fontSize: 120,
          color: 'white',
          WebkitTextStroke: '12px #111',
          paintOrder: 'stroke fill',
          textTransform: 'uppercase',
          transform: `scale(${p}) rotate(-3deg)`,
          opacity: p,
        }}
      >
        Study <span style={{ color: '#FF5A5F' }}>Plan</span>
      </div>
    </AbsoluteFill>
  );
};

export const StudyPlanAd: React.FC = () => {
  const { fps } = useVideoConfig();
  const outroFrame = Math.round(AD.outro * fps);
  return (
    <AbsoluteFill style={{ backgroundColor: '#0c0c12', overflow: 'hidden' }}>
      <Footage />
      <Flash at={AD.checkmate1} color="#FF5A5F" />
      <Flash at={AD.checkmate2} />
      <Hook />
      <SlamText at={AD.checkmate1} text="Checkmate" color="#FF5A5F" />
      <FindsAppLabel />
      <StudyPlanTitle />
      <RoundBanner {...AD.rematch} title="Rematch" subtitle="now he uses Study Plan" accent="#FF5A5F" />
      <Confetti at={AD.checkmate2} />
      <SlamText at={AD.checkmate2} text="Checkmate" color="#FFDF7F" />
      <Sequence durationInFrames={outroFrame} layout="none">
        <AdCaptions captions={captions} />
      </Sequence>
      <Sequence from={outroFrame} layout="none">
        <Outro />
      </Sequence>
      {SFX.map(({ src, at, volume }, i) => (
        <Sequence key={i} from={Math.round(at * fps)} layout="none">
          <Html5Audio src={staticFile(src)} volume={volume} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
