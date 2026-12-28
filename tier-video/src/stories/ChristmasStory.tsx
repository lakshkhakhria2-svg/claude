import { AbsoluteFill, Html5Audio, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { Backdrop, GOLD, GiftBox, Headline, LinkInBio, LogoMark, Snow, Wordmark, clamp, useFade, usePop, CORAL, SAFE_TOP } from './shared';

// Seconds. The gift shakes, bursts open on OPEN, and the CTA lands on CTA.
const OPEN = 3.4;
const CTA = 7.6;
export const CHRISTMAS_SECONDS = 12;

const Rays: React.FC<{ strength: number }> = ({ strength }) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', opacity: strength }}>
      <div
        style={{
          width: 1900,
          height: 1900,
          borderRadius: '50%',
          marginTop: 80,
          background: `repeating-conic-gradient(from ${frame * 0.6}deg, ${GOLD}55 0deg 9deg, transparent 9deg 24deg)`,
          maskImage: 'radial-gradient(circle, black 15%, transparent 62%)',
          WebkitMaskImage: 'radial-gradient(circle, black 15%, transparent 62%)',
        }}
      />
    </AbsoluteFill>
  );
};

const Gift: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const enter = usePop(0.2, 11, 140);
  const lid = usePop(OPEN, 10, 120);
  // Shakes harder and faster as it gets close to opening.
  const urgency = interpolate(t, [1.2, OPEN], [0, 1], clamp);
  const wobble = t < OPEN ? Math.sin(t * (10 + urgency * 22)) * (2 + urgency * 9) : 0;
  const sink = interpolate(lid, [0, 1], [0, 260]);
  const fadeOut = 1 - useFade(OPEN + 0.5, OPEN + 0.9);

  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', paddingTop: 300 }}>
      <div style={{ transform: `translateY(${sink}px) scale(${enter})`, opacity: fadeOut }}>
        <GiftBox size={520} lidOpen={lid} wobble={wobble} />
      </div>
    </AbsoluteFill>
  );
};

const Opening: React.FC = () => {
  const p1 = usePop(0.4);
  const p2 = usePop(1.6, 10, 180);
  const out = 1 - useFade(OPEN - 0.2, OPEN + 0.1);
  return (
    <AbsoluteFill style={{ alignItems: 'center', paddingTop: SAFE_TOP + 60, gap: 26, opacity: out }}>
      <Headline size={78} style={{ opacity: p1, transform: `translateY(${interpolate(p1, [0, 1], [40, 0])}px)` }}>
        Opened all your
        <br />
        presents?
      </Headline>
      <Headline size={110} color={GOLD} style={{ transform: `scale(${p2}) rotate(-3deg)` }}>
        One more.
      </Headline>
    </AbsoluteFill>
  );
};

const Reveal: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const rise = usePop(0.15, 13, 110);
  const flash = interpolate(frame, [0, 2, 10], [0, 0.85, 0], clamp);
  const title = usePop(0.7);
  const sub = usePop(1.1);
  const float = Math.sin((frame / fps) * 2.4) * 12;
  const out = 1 - useFade(CTA - OPEN - 0.25, CTA - OPEN + 0.05);

  return (
    <AbsoluteFill>
      <Rays strength={rise * out} />
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', gap: 40, opacity: out }}>
        <div style={{ transform: `translateY(${interpolate(rise, [0, 1], [420, 0]) + float}px) scale(${interpolate(rise, [0, 1], [0.3, 1])})` }}>
          <LogoMark size={300} />
        </div>
        <Headline size={70} style={{ opacity: title, transform: `translateY(${interpolate(title, [0, 1], [40, 0])}px)` }}>
          Your best Christmas gift?
        </Headline>
        <Headline
          size={96}
          color="white"
          style={{
            transform: `scale(${sub}) rotate(-2deg)`,
            background: CORAL,
            padding: '12px 36px 20px',
            borderRadius: 26,
          }}
        >
          The best
          <br />
          revision tool.
        </Headline>
      </AbsoluteFill>
      <AbsoluteFill style={{ background: 'white', opacity: flash }} />
    </AbsoluteFill>
  );
};

const CallToAction: React.FC = () => {
  const head = usePop(0.1);
  const mark = usePop(0.45);
  const button = usePop(0.9);
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', gap: 46 }}>
      <Headline size={84} style={{ opacity: head, transform: `translateY(${interpolate(head, [0, 1], [50, 0])}px)` }}>
        Unwrap a revision plan
        <br />
        <span style={{ color: GOLD }}>before term starts.</span>
      </Headline>
      <div style={{ display: 'flex', alignItems: 'center', gap: 26, transform: `scale(${mark})` }}>
        <LogoMark size={150} />
        <Wordmark size={118} />
      </div>
      <LinkInBio pop={button} />
    </AbsoluteFill>
  );
};

export const ChristmasStory: React.FC = () => {
  const { fps } = useVideoConfig();
  const s = (sec: number) => Math.round(sec * fps);
  return (
    <AbsoluteFill>
      <Backdrop top="#0B2A1F" bottom="#071510" glow={CORAL} />
      <Snow />
      <Sequence durationInFrames={s(OPEN + 2)} layout="none">
        <Gift />
        <Opening />
      </Sequence>
      <Sequence from={s(OPEN)} durationInFrames={s(CTA - OPEN)} layout="none">
        <Reveal />
      </Sequence>
      <Sequence from={s(CTA)} layout="none">
        <CallToAction />
      </Sequence>
      <Sequence from={s(0.2)} layout="none">
        <Html5Audio src={staticFile('sfx/whoosh.wav')} volume={0.4} />
      </Sequence>
      <Sequence from={s(OPEN)} layout="none">
        <Html5Audio src={staticFile('sfx/boom.wav')} volume={0.7} />
      </Sequence>
      <Sequence from={s(OPEN + 0.25)} layout="none">
        <Html5Audio src={staticFile('sfx/chime.wav')} volume={0.55} />
      </Sequence>
      <Sequence from={s(CTA)} layout="none">
        <Html5Audio src={staticFile('sfx/whoosh.wav')} volume={0.45} />
      </Sequence>
    </AbsoluteFill>
  );
};
