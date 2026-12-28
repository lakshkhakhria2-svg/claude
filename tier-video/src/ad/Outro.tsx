import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { FONT_CAPTION } from '../fonts';

export const CORAL = '#FF5A5F';
export const NAVY = '#0E1024';
const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

export const LogoMark: React.FC<{ size: number }> = ({ size }) => (
  <svg width={size} height={size} viewBox="0 0 100 100">
    <rect x="4" y="10" width="92" height="86" rx="22" fill={CORAL} />
    <rect x="4" y="10" width="92" height="26" rx="22" fill="#E0464B" />
    <rect x="4" y="26" width="92" height="10" fill="#E0464B" />
    <rect x="24" y="2" width="10" height="22" rx="5" fill="white" />
    <rect x="66" y="2" width="10" height="22" rx="5" fill="white" />
    <path d="M30 64 L45 78 L72 50" stroke="white" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" fill="none" />
  </svg>
);

/** Full-screen outro, revealed with a circle wipe. Mount it in a Sequence that starts at the outro. */
export const Outro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const wipe = interpolate(frame, [0, 14], [0, 1], { ...clamp, easing: (x) => 1 - Math.pow(1 - x, 3) });
  const radius = wipe * Math.hypot(width, height);
  const pop = (delaySec: number) => spring({ frame: frame - delaySec * fps, fps, config: { damping: 12, stiffness: 150 } });
  const t = frame / fps;

  return (
    <AbsoluteFill style={{ clipPath: `circle(${radius}px at 50% 55%)`, background: NAVY, overflow: 'hidden' }}>
      {/* Slow-moving colour blobs so the outro isn't a flat card. */}
      <div
        style={{
          position: 'absolute',
          width: 900,
          height: 900,
          borderRadius: '50%',
          left: -260 + Math.sin(t * 0.9) * 80,
          top: 180 + Math.cos(t * 0.7) * 60,
          background: 'radial-gradient(circle, rgba(255,90,95,0.55), rgba(255,90,95,0) 65%)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          width: 1000,
          height: 1000,
          borderRadius: '50%',
          right: -340 + Math.cos(t * 0.8) * 90,
          bottom: 60 + Math.sin(t * 0.6) * 70,
          background: 'radial-gradient(circle, rgba(127,140,255,0.45), rgba(127,140,255,0) 65%)',
        }}
      />

      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', gap: 44, fontFamily: FONT_CAPTION }}>
        <div style={{ transform: `scale(${pop(0.25)}) rotate(${interpolate(pop(0.25), [0, 1], [-20, 0])}deg)` }}>
          <LogoMark size={230} />
        </div>

        <div
          style={{
            fontWeight: 900,
            fontSize: 138,
            letterSpacing: -4,
            color: 'white',
            lineHeight: 1,
            transform: `translateY(${interpolate(pop(0.4), [0, 1], [60, 0])}px)`,
            opacity: pop(0.4),
          }}
        >
          Study<span style={{ color: CORAL }}>Plan</span>
        </div>

        <div
          style={{
            fontWeight: 700,
            fontSize: 46,
            color: 'rgba(255,255,255,0.82)',
            transform: `translateY(${interpolate(pop(0.55), [0, 1], [40, 0])}px)`,
            opacity: pop(0.55),
          }}
        >
          Your revision, planned.
        </div>

        <div style={{ display: 'flex', gap: 14, marginTop: 10 }}>
          {DAYS.map((day, i) => {
            const tick = pop(0.75 + i * 0.09);
            return (
              <div
                key={i}
                style={{
                  width: 104,
                  height: 128,
                  borderRadius: 24,
                  background: interpolate(tick, [0, 1], [0, 1]) > 0.5 ? CORAL : 'rgba(255,255,255,0.1)',
                  border: '3px solid rgba(255,255,255,0.18)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  color: 'white',
                  transform: `scale(${interpolate(tick, [0, 1], [0.85, 1])})`,
                }}
              >
                <div style={{ fontWeight: 900, fontSize: 38 }}>{day}</div>
                <svg width="40" height="34" viewBox="0 0 40 34" style={{ opacity: tick }}>
                  <path d="M5 18 L15 28 L35 6" stroke="white" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                </svg>
              </div>
            );
          })}
        </div>

        <div
          style={{
            marginTop: 40,
            fontWeight: 900,
            fontSize: 64,
            letterSpacing: -1,
            color: NAVY,
            background: 'white',
            padding: '20px 56px',
            borderRadius: 999,
            textTransform: 'uppercase',
            transform: `scale(${pop(1.5) * (1 + 0.035 * Math.sin(frame / 4))})`,
            boxShadow: '0 16px 40px rgba(0,0,0,0.4)',
          }}
        >
          Link in bio ↓
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
