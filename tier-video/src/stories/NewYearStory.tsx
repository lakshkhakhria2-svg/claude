import { AbsoluteFill, Html5Audio, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { FONT_CAPTION } from '../fonts';
import { Backdrop, CORAL, Firework, GOLD, Headline, LinkInBio, LogoMark, Wordmark, clamp, useFade, usePop, SAFE_TOP } from './shared';

const OLD_YEAR = 2026;
const NEW_YEAR = 2027;

// Seconds.
const COUNTDOWN = 4.3;
const MIDNIGHT = COUNTDOWN + 1.2;
const CTA = MIDNIGHT + 3.4;
export const NEW_YEAR_SECONDS = 13;

const OLD_HABITS = ['Highlighting everything', 'Cramming the night before', 'Re-reading the same page'];

const OldYou: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const head = usePop(0.1);
  const out = 1 - useFade(COUNTDOWN - 0.25, COUNTDOWN);

  return (
    <AbsoluteFill style={{ alignItems: 'center', paddingTop: SAFE_TOP + 80, gap: 60, opacity: out }}>
      <Headline size={96} style={{ transform: `scale(${head})` }}>
        {OLD_YEAR} you:
      </Headline>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 34, alignItems: 'center' }}>
        {OLD_HABITS.map((habit, i) => {
          const appear = 0.6 + i * 0.75;
          const strike = interpolate(frame / fps, [appear + 0.4, appear + 0.7], [0, 1], clamp);
          const p = usePop(appear);
          return (
            <div
              key={habit}
              style={{
                position: 'relative',
                fontFamily: FONT_CAPTION,
                fontWeight: 800,
                fontSize: 58,
                color: strike > 0.99 ? 'rgba(255,255,255,0.5)' : 'white',
                background: 'rgba(255,255,255,0.08)',
                border: '3px solid rgba(255,255,255,0.15)',
                padding: '18px 40px',
                borderRadius: 22,
                transform: `translateX(${interpolate(p, [0, 1], [i % 2 ? 700 : -700, 0])}px)`,
              }}
            >
              {habit}
              <div
                style={{
                  position: 'absolute',
                  left: 24,
                  top: '50%',
                  height: 10,
                  width: `calc(${strike * 100}% - 48px)`,
                  background: CORAL,
                  borderRadius: 6,
                  transform: 'rotate(-3deg)',
                }}
              />
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

const Countdown: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const step = 0.4;
  const index = Math.min(2, Math.floor(t / step));
  const local = t - index * step;
  const scale = interpolate(local, [0, 0.12, step], [2.2, 1, 0.85], clamp);
  const opacity = interpolate(local, [0, 0.06, step - 0.05, step], [0, 1, 1, 0], clamp);
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
      <Headline size={420} color={GOLD} style={{ transform: `scale(${scale})`, opacity }}>
        {3 - index}
      </Headline>
    </AbsoluteFill>
  );
};

const Midnight: React.FC = () => {
  const year = usePop(0, 9, 220);
  const line1 = usePop(0.6);
  const line2 = usePop(1.0, 10, 180);
  const out = 1 - useFade(CTA - MIDNIGHT - 0.25, CTA - MIDNIGHT);
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', gap: 20, opacity: out }}>
      <Headline size={300} color={GOLD} style={{ transform: `scale(${year})`, letterSpacing: -10, textShadow: `0 0 60px ${GOLD}88` }}>
        {NEW_YEAR}
      </Headline>
      <Headline size={100} style={{ opacity: line1, transform: `translateY(${interpolate(line1, [0, 1], [40, 0])}px)` }}>
        New year.
      </Headline>
      <Headline
        size={118}
        style={{ transform: `scale(${line2}) rotate(-3deg)`, background: CORAL, padding: '8px 40px 20px', borderRadius: 28 }}
      >
        New you.
      </Headline>
    </AbsoluteFill>
  );
};

const CallToAction: React.FC = () => {
  const head = usePop(0.1);
  const mark = usePop(0.45);
  const button = usePop(0.9);
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', gap: 46 }}>
      <Headline size={86} style={{ opacity: head, transform: `translateY(${interpolate(head, [0, 1], [50, 0])}px)` }}>
        Start {NEW_YEAR}
        <br />
        <span style={{ color: GOLD }}>with a plan.</span>
      </Headline>
      <div style={{ display: 'flex', alignItems: 'center', gap: 26, transform: `scale(${mark})` }}>
        <LogoMark size={150} />
        <Wordmark size={118} />
      </div>
      <LinkInBio pop={button} />
    </AbsoluteFill>
  );
};

const BURSTS = [
  { at: 0.0, x: 540, y: 700, size: 1.3 },
  { at: 0.25, x: 230, y: 520 },
  { at: 0.45, x: 850, y: 560 },
  { at: 0.9, x: 300, y: 1300 },
  { at: 1.2, x: 800, y: 1250 },
  { at: 1.9, x: 540, y: 450 },
  { at: 2.6, x: 200, y: 900 },
  { at: 3.0, x: 880, y: 950 },
  { at: 3.8, x: 540, y: 420, size: 0.8 },
  { at: 4.6, x: 260, y: 1450, size: 0.8 },
  { at: 5.4, x: 820, y: 1450, size: 0.8 },
  { at: 6.2, x: 540, y: 380, size: 0.7 },
];

export const NewYearStory: React.FC = () => {
  const { fps } = useVideoConfig();
  const s = (sec: number) => Math.round(sec * fps);
  return (
    <AbsoluteFill>
      <Backdrop top="#0E1024" bottom="#05060F" glow="#8C9BFF" />
      <Sequence durationInFrames={s(COUNTDOWN)} layout="none">
        <OldYou />
      </Sequence>
      <Sequence from={s(COUNTDOWN)} durationInFrames={s(MIDNIGHT - COUNTDOWN)} layout="none">
        <Countdown />
      </Sequence>
      <Sequence from={s(MIDNIGHT)} layout="none">
        {BURSTS.map((b, i) => (
          <Firework key={i} seed={`fw${i}`} {...b} />
        ))}
      </Sequence>
      <Sequence from={s(MIDNIGHT)} durationInFrames={s(CTA - MIDNIGHT)} layout="none">
        <Midnight />
      </Sequence>
      <Sequence from={s(CTA)} layout="none">
        <CallToAction />
      </Sequence>
      {OLD_HABITS.map((_, i) => (
        <Sequence key={i} from={s(0.6 + i * 0.75)} layout="none">
          <Html5Audio src={staticFile('sfx/whoosh.wav')} volume={0.35} />
        </Sequence>
      ))}
      <Sequence from={s(MIDNIGHT)} layout="none">
        <Html5Audio src={staticFile('sfx/boom.wav')} volume={0.85} />
      </Sequence>
      <Sequence from={s(MIDNIGHT + 0.2)} layout="none">
        <Html5Audio src={staticFile('sfx/chime.wav')} volume={0.5} />
      </Sequence>
      <Sequence from={s(CTA)} layout="none">
        <Html5Audio src={staticFile('sfx/whoosh.wav')} volume={0.45} />
      </Sequence>
    </AbsoluteFill>
  );
};
