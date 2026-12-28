import { AbsoluteFill, interpolate, random, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { FONT_BODY, FONT_DISPLAY } from '../fonts';
import { tierColor } from '../tiers';
import type { TierId } from '../tiers';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/** Spring in at `from`, ease out before `to`. Returns 0..1. */
export const useInOut = (from: number, to: number) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  if (t < from || t > to) return 0;
  const enter = spring({ frame: frame - from * fps, fps, config: { damping: 13, stiffness: 170 } });
  const exit = interpolate(t, [to - 0.25, to], [1, 0], clamp);
  return Math.min(enter, exit);
};

/** Size of a punch-in at `at`: jumps to 1 and settles back to 0. */
export const usePunch = (at: number) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const local = frame - at * fps;
  if (local < 0) return 0;
  return interpolate(local, [0, 3, fps * 0.9], [0, 1, 0], { ...clamp, easing: (x) => 1 - Math.pow(1 - x, 3) });
};

export const RoundBanner: React.FC<{ from: number; to: number; title: string; subtitle: string; accent: string }> = ({
  from,
  to,
  title,
  subtitle,
  accent,
}) => {
  const p = useInOut(from, to);
  if (!p) return null;
  return (
    <AbsoluteFill style={{ alignItems: 'center', paddingTop: 110 }}>
      <div
        style={{
          transform: `translateY(${interpolate(p, [0, 1], [-260, 0])}px) rotate(-2deg)`,
          opacity: p,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 10,
        }}
      >
        <div
          style={{
            fontFamily: FONT_DISPLAY,
            fontSize: 120,
            lineHeight: 1,
            color: 'white',
            background: '#111',
            padding: '10px 40px 16px',
            borderRadius: 22,
            border: `6px solid ${accent}`,
            boxShadow: '0 14px 34px rgba(0,0,0,0.5)',
            textTransform: 'uppercase',
          }}
        >
          {title}
        </div>
        <div
          style={{
            fontFamily: FONT_BODY,
            fontWeight: 800,
            fontSize: 40,
            color: '#111',
            background: accent,
            padding: '8px 24px',
            borderRadius: 14,
          }}
        >
          {subtitle}
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const TierTag: React.FC<{ label: string; tier: TierId; scale?: number }> = ({ label, tier, scale = 1 }) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'stretch',
      borderRadius: 16 * scale,
      overflow: 'hidden',
      boxShadow: '0 10px 26px rgba(0,0,0,0.5)',
      border: `${4 * scale}px solid ${tierColor(tier)}`,
    }}
  >
    <div
      style={{
        width: 92 * scale,
        background: tierColor(tier),
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: FONT_DISPLAY,
        fontSize: 64 * scale,
        color: '#111',
      }}
    >
      {tier}
    </div>
    <div
      style={{
        background: 'white',
        color: '#111',
        fontFamily: FONT_BODY,
        fontWeight: 800,
        fontSize: 44 * scale,
        padding: `${14 * scale}px ${30 * scale}px`,
      }}
    >
      {label}
    </div>
  </div>
);

export const SlamText: React.FC<{ at: number; text: string; color: string }> = ({ at, text, color }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const local = frame - at * fps;
  if (local < 0 || local > fps * 1.4) return null;
  const s = spring({ frame: local, fps, config: { damping: 15, stiffness: 320 } });
  const fade = interpolate(local, [fps * 1.1, fps * 1.4], [1, 0], clamp);
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
      <div
        style={{
          fontFamily: FONT_DISPLAY,
          fontSize: 190,
          color,
          WebkitTextStroke: '16px #111',
          paintOrder: 'stroke fill',
          textTransform: 'uppercase',
          transform: `scale(${Math.max(0.92, interpolate(s, [0, 1], [3, 1]))}) rotate(-6deg)`,
          opacity: fade,
          textShadow: '0 16px 40px rgba(0,0,0,0.6)',
        }}
      >
        {text}
      </div>
    </AbsoluteFill>
  );
};

export const Flash: React.FC<{ at: number; color?: string }> = ({ at, color = 'white' }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const o = interpolate(frame - at * fps, [0, 1, 7], [0, 0.75, 0], clamp);
  return o ? <AbsoluteFill style={{ background: color, opacity: o }} /> : null;
};

const CONFETTI_COLORS = ['#FF7F7F', '#FFBF7F', '#FFDF7F', '#BFFF7F', '#7FBFFF', '#FFFFFF'];

export const Confetti: React.FC<{ at: number; count?: number }> = ({ at, count = 90 }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = (frame - at * fps) / fps;
  if (t < 0 || t > 2.6) return null;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {Array.from({ length: count }, (_, i) => {
        const angle = -Math.PI / 2 + (random(`a${i}`) - 0.5) * 2.2;
        const speed = 1400 + random(`s${i}`) * 1300;
        const x = width / 2 + Math.cos(angle) * speed * t;
        const y = height * 0.55 + Math.sin(angle) * speed * t + 1700 * t * t;
        const spin = (random(`r${i}`) - 0.5) * 1400 * t;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: x,
              top: y,
              width: 18 + random(`w${i}`) * 14,
              height: 10 + random(`h${i}`) * 8,
              background: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
              borderRadius: 3,
              transform: `rotate(${spin}deg)`,
              opacity: interpolate(t, [2.0, 2.6], [1, 0], clamp),
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};
