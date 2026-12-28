import { AbsoluteFill, interpolate, random, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { FONT_CAPTION } from '../fonts';
import { CORAL, LogoMark, NAVY } from '../ad/Outro';

export { CORAL, LogoMark, NAVY };
export const GOLD = '#FFD36E';
export const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

// Story apps cover the top ~250px and bottom ~340px with their own UI, so content stays between.
export const SAFE_TOP = 260;
export const SAFE_BOTTOM = 360;

/** Spring that starts `delay` seconds into the current Sequence. */
export const usePop = (delay: number, damping = 12, stiffness = 160) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - delay * fps, fps, config: { damping, stiffness } });
};

/** 0..1 fade between two times (seconds) in the current Sequence. */
export const useFade = (from: number, to: number) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return interpolate(frame / fps, [from, to], [0, 1], clamp);
};

export const Backdrop: React.FC<{ top: string; bottom: string; glow?: string }> = ({ top, bottom, glow = CORAL }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  return (
    <AbsoluteFill style={{ background: `linear-gradient(180deg, ${top}, ${bottom})`, overflow: 'hidden' }}>
      <div
        style={{
          position: 'absolute',
          width: 1100,
          height: 1100,
          borderRadius: '50%',
          left: -200 + Math.sin(t * 0.8) * 90,
          top: 520 + Math.cos(t * 0.6) * 70,
          background: `radial-gradient(circle, ${glow}55, ${glow}00 65%)`,
        }}
      />
    </AbsoluteFill>
  );
};

export const Snow: React.FC<{ count?: number }> = ({ count = 70 }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {Array.from({ length: count }, (_, i) => {
        const size = 6 + random(`size${i}`) * 14;
        const speed = 60 + random(`speed${i}`) * 120;
        const y = (random(`y${i}`) * (height + 100) + t * speed) % (height + 100) - 50;
        const x = random(`x${i}`) * width + Math.sin(t * (0.6 + random(`sw${i}`)) + i) * 30;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: x,
              top: y,
              width: size,
              height: size,
              borderRadius: '50%',
              background: 'white',
              opacity: 0.35 + random(`o${i}`) * 0.5,
              filter: size > 14 ? 'blur(1.5px)' : undefined,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

const FIREWORK_COLORS = [CORAL, GOLD, '#8C9BFF', '#FFFFFF', '#7FE0C4'];

/** One firework burst; `at` is seconds into the current Sequence. */
export const Firework: React.FC<{ at: number; x: number; y: number; seed: string; size?: number }> = ({ at, x, y, seed, size = 1 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps - at;
  if (t < 0 || t > 1.8) return null;
  const sparks = 28;
  const color = FIREWORK_COLORS[Math.floor(random(seed) * FIREWORK_COLORS.length)];
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {Array.from({ length: sparks }, (_, i) => {
        const angle = (i / sparks) * Math.PI * 2 + random(`${seed}a${i}`) * 0.2;
        const dist = (260 + random(`${seed}d${i}`) * 120) * size * (1 - Math.exp(-4 * t));
        const fall = 120 * t * t;
        const opacity = interpolate(t, [0, 0.1, 1.2, 1.8], [0, 1, 0.8, 0], clamp);
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: x + Math.cos(angle) * dist,
              top: y + Math.sin(angle) * dist + fall,
              width: 12 * size,
              height: 12 * size,
              borderRadius: '50%',
              background: color,
              boxShadow: `0 0 18px ${color}`,
              opacity,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

/** Gift box drawn in SVG. `lidOpen` 0..1 lifts and tips the lid off. */
export const GiftBox: React.FC<{ size: number; lidOpen: number; wobble: number }> = ({ size, lidOpen, wobble }) => (
  <svg width={size} height={size} viewBox="0 0 200 200" style={{ overflow: 'visible', transform: `rotate(${wobble}deg)` }}>
    <rect x="30" y="88" width="140" height="102" rx="12" fill={CORAL} />
    <rect x="90" y="88" width="20" height="102" fill={GOLD} />
    <g transform={`translate(${lidOpen * 260}, ${-lidOpen * 620}) rotate(${lidOpen * 75}, 100, 75)`}>
      <rect x="20" y="62" width="160" height="34" rx="10" fill="#E0464B" />
      <rect x="90" y="62" width="20" height="34" fill={GOLD} />
      <path d="M100 62 C 70 20, 40 40, 70 60 Z" fill={GOLD} />
      <path d="M100 62 C 130 20, 160 40, 130 60 Z" fill={GOLD} />
    </g>
  </svg>
);

export const Headline: React.FC<{ children: React.ReactNode; size?: number; color?: string; style?: React.CSSProperties }> = ({
  children,
  size = 92,
  color = 'white',
  style,
}) => (
  <div
    style={{
      fontFamily: FONT_CAPTION,
      fontWeight: 900,
      fontSize: size,
      lineHeight: 1.05,
      letterSpacing: -2,
      color,
      textAlign: 'center',
      textShadow: '0 8px 30px rgba(0,0,0,0.35)',
      ...style,
    }}
  >
    {children}
  </div>
);

export const Wordmark: React.FC<{ size?: number }> = ({ size = 120 }) => (
  <div style={{ fontFamily: FONT_CAPTION, fontWeight: 900, fontSize: size, letterSpacing: -size / 32, color: 'white', lineHeight: 1 }}>
    Study<span style={{ color: CORAL }}>Plan</span>
  </div>
);

export const LinkInBio: React.FC<{ pop: number; label?: string }> = ({ pop, label = 'Link in bio' }) => {
  const frame = useCurrentFrame();
  return (
    <div
      style={{
        fontFamily: FONT_CAPTION,
        fontWeight: 900,
        fontSize: 62,
        letterSpacing: -1,
        color: NAVY,
        background: 'white',
        padding: '20px 54px',
        borderRadius: 999,
        textTransform: 'uppercase',
        transform: `scale(${pop * (1 + 0.035 * Math.sin(frame / 4))})`,
        boxShadow: '0 16px 40px rgba(0,0,0,0.35)',
      }}
    >
      {label}
    </div>
  );
};
