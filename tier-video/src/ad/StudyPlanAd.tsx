import { AbsoluteFill, Freeze, Html5Audio, OffthreadVideo, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import type { Caption } from '@remotion/captions';
import captionsJson from '../../public/captions-2665.json';
import { Captions } from '../Captions';
import { FONT_BODY, FONT_DISPLAY } from '../fonts';
import { AD, CAPTION_GAPS } from './timeline';
import { Confetti, Flash, RoundBanner, SlamText, TierTag, useInOut, usePunch } from './parts';

const captions = (captionsJson as Caption[]).filter(
  (c) => !CAPTION_GAPS.some(([from, to]) => c.startMs >= from * 1000 && c.startMs < to * 1000),
);

const SFX = [
  { src: 'sfx/whoosh.wav', at: AD.round1.from, volume: 0.5 },
  { src: 'sfx/whoosh.wav', at: AD.highlightingTag.from, volume: 0.4 },
  { src: 'sfx/impact.wav', at: AD.checkmate1, volume: 0.9 },
  { src: 'sfx/whoosh.wav', at: AD.studyPlanCard.from, volume: 0.45 },
  { src: 'sfx/whoosh.wav', at: AD.round2.from, volume: 0.5 },
  { src: 'sfx/impact.wav', at: AD.checkmate2, volume: 1 },
  { src: 'sfx/whoosh.wav', at: AD.endCard, volume: 0.5 },
];

const Footage: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p1 = usePunch(AD.checkmate1);
  const p2 = usePunch(AD.checkmate2);
  const punch = p1 * 0.16 + p2 * 0.22;
  const shake = (p1 + p2) * 16;
  const endFrame = Math.round(AD.endCard * fps);

  return (
    <AbsoluteFill
      style={{
        transform: `scale(${1 + punch}) translate(${Math.sin(frame * 2.1) * shake}px, ${Math.cos(frame * 1.7) * shake}px)`,
      }}
    >
      <Sequence durationInFrames={endFrame} layout="none">
        <OffthreadVideo src={staticFile('video-2665.mp4')} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      </Sequence>
      <Sequence from={endFrame} layout="none">
        <Freeze frame={endFrame - 1}>
          <OffthreadVideo muted src={staticFile('video-2665.mp4')} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        </Freeze>
      </Sequence>
    </AbsoluteFill>
  );
};

const HighlightingTag: React.FC = () => {
  const p = useInOut(AD.highlightingTag.from, AD.highlightingTag.to);
  if (!p) return null;
  return (
    <AbsoluteFill style={{ alignItems: 'center', paddingTop: 400 }}>
      <div style={{ transform: `scale(${p}) rotate(3deg)`, opacity: p }}>
        <TierTag label="Highlighting" tier="F" />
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

const StudyPlanCard: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { from, to } = AD.studyPlanCard;
  const p = useInOut(from, to);
  if (!p) return null;
  const tagIn = (delay: number) =>
    spring({ frame: frame - (from + delay) * fps, fps, config: { damping: 14, stiffness: 160 } });

  return (
    <AbsoluteFill style={{ alignItems: 'center', paddingTop: 120 }}>
      <div style={{ opacity: p, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22 }}>
        <div
          style={{
            fontFamily: FONT_DISPLAY,
            fontSize: 110,
            color: 'white',
            WebkitTextStroke: '12px #111',
            paintOrder: 'stroke fill',
            textTransform: 'uppercase',
            transform: `scale(${p})`,
          }}
        >
          Study <span style={{ color: '#FF7F7F' }}>Plan</span>
        </div>
        {[
          { label: 'Testing yourself', delay: 0.5 },
          { label: 'Spacing it out', delay: 0.8 },
        ].map(({ label, delay }) => {
          const s = tagIn(delay);
          return (
            <div key={label} style={{ transform: `translateX(${interpolate(s, [0, 1], [-900, 0])}px)` }}>
              <TierTag label={label} tier="S" scale={0.9} />
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

const EndCard: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const local = frame - AD.endCard * fps;
  if (local < 0) return null;
  const dim = interpolate(local, [0, 10], [0, 0.72], { extrapolateRight: 'clamp' });
  const pop = (d: number) => spring({ frame: local - d * fps, fps, config: { damping: 12, stiffness: 150 } });

  return (
    <AbsoluteFill style={{ background: `rgba(10,10,16,${dim})`, alignItems: 'center', justifyContent: 'center', gap: 36 }}>
      <div
        style={{
          fontFamily: FONT_DISPLAY,
          fontSize: 170,
          lineHeight: 1,
          color: 'white',
          textTransform: 'uppercase',
          transform: `scale(${pop(0)})`,
        }}
      >
        Study <span style={{ color: '#FF7F7F' }}>Plan</span>
      </div>
      <div
        style={{
          fontFamily: FONT_BODY,
          fontWeight: 800,
          fontSize: 50,
          color: '#FFDF7F',
          transform: `translateY(${interpolate(pop(0.2), [0, 1], [40, 0])}px)`,
          opacity: pop(0.2),
        }}
      >
        Test yourself. Space it out.
      </div>
      <div
        style={{
          fontFamily: FONT_DISPLAY,
          fontSize: 76,
          color: '#111',
          background: '#FF7F7F',
          padding: '12px 46px 18px',
          borderRadius: 999,
          textTransform: 'uppercase',
          transform: `scale(${pop(0.45) * (1 + 0.04 * Math.sin(local / 4))})`,
        }}
      >
        Link in bio
      </div>
    </AbsoluteFill>
  );
};

export const StudyPlanAd: React.FC = () => {
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill style={{ backgroundColor: '#0c0c12', overflow: 'hidden' }}>
      <Footage />
      <Flash at={AD.checkmate1} color="#FF7F7F" />
      <Flash at={AD.checkmate2} />
      <RoundBanner {...AD.round1} title="Round 1" subtitle="studying with highlighting" accent="#7FBFFF" />
      <HighlightingTag />
      <SlamText at={AD.checkmate1} text="Checkmate" color="#FF7F7F" />
      <FindsAppLabel />
      <StudyPlanCard />
      <RoundBanner {...AD.round2} title="Round 2" subtitle="now with Study Plan" accent="#FF7F7F" />
      <Confetti at={AD.checkmate2} />
      <SlamText at={AD.checkmate2} text="Checkmate" color="#FFDF7F" />
      <Sequence durationInFrames={Math.round(AD.endCard * fps)} layout="none">
        <Captions captions={captions} />
      </Sequence>
      <EndCard />
      {SFX.map(({ src, at, volume }, i) => (
        <Sequence key={i} from={Math.round(at * fps)} layout="none">
          <Html5Audio src={staticFile(src)} volume={volume} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
