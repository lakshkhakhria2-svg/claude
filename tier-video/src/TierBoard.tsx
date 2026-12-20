import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig, Easing } from 'remotion';
import { FONT_BODY, FONT_DISPLAY } from './fonts';
import { CTA_START, METHODS, OUTRO_START, TIERS, tierColor } from './tiers';
import type { RankedMethod } from './tiers';

const BOARD_X = 36;
const BOARD_Y = 60;
const BOARD_W = 1080 - BOARD_X * 2;
const HEADER_H = 76;
const ROW_H = 80;
const ROW_GAP = 6;
const LABEL_W = 108;
const CHIP_W = 272;
const CHIP_H = 64;
const CHIP_GAP = 10;
const BOARD_H = HEADER_H + TIERS.length * (ROW_H + ROW_GAP) + 8;

// Where a newly named method is shown before it flies into its row.
const SPOTLIGHT_X = 540 - CHIP_W / 2;
const SPOTLIGHT_Y = BOARD_Y + BOARD_H + 70;

const rowTop = (tierIndex: number) => BOARD_Y + HEADER_H + tierIndex * (ROW_H + ROW_GAP);

const slotFor = (method: RankedMethod) => {
  const tierIndex = TIERS.findIndex((t) => t.id === method.tier);
  const sameTier = METHODS.filter((m) => m.tier === method.tier);
  const slot = sameTier.indexOf(method);
  return {
    x: BOARD_X + LABEL_W + 14 + slot * (CHIP_W + CHIP_GAP),
    y: rowTop(tierIndex) + (ROW_H - CHIP_H) / 2,
  };
};

const useSeconds = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return { frame, fps, t: frame / fps };
};

const Chip: React.FC<{ method: RankedMethod }> = ({ method }) => {
  const { frame, fps, t } = useSeconds();
  if (t < method.announce) return null;

  const appear = spring({ frame: frame - method.announce * fps, fps, config: { damping: 12, stiffness: 180 } });
  const fly = spring({ frame: frame - method.verdict * fps, fps, config: { damping: 16, stiffness: 120 } });
  const slot = slotFor(method);
  const x = interpolate(fly, [0, 1], [SPOTLIGHT_X, slot.x]);
  const y = interpolate(fly, [0, 1], [SPOTLIGHT_Y, slot.y]);
  const scale = interpolate(fly, [0, 1], [1.55, 1]) * interpolate(appear, [0, 1], [0.3, 1]);
  // A small hop while the method waits for its verdict.
  const bob = fly < 0.01 ? Math.sin((t - method.announce) * 5) * 6 : 0;

  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y + bob,
        width: CHIP_W,
        height: CHIP_H,
        transform: `scale(${scale})`,
        opacity: appear,
        borderRadius: 14,
        background: 'white',
        color: '#111',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: FONT_BODY,
        fontWeight: 800,
        fontSize: 30,
        letterSpacing: -0.3,
        boxShadow: `0 8px 22px rgba(0,0,0,0.45), inset 0 -5px 0 ${tierColor(method.tier)}`,
        border: fly > 0.5 ? `3px solid ${tierColor(method.tier)}` : '3px solid white',
      }}
    >
      {method.label}
    </div>
  );
};

// Big tier letter stamped on screen as the verdict lands.
const VerdictStamp: React.FC<{ method: RankedMethod }> = ({ method }) => {
  const { frame, fps } = useSeconds();
  const local = frame - method.verdict * fps;
  if (local < 0 || local > fps * 0.9) return null;
  const stamp = spring({ frame: local, fps, config: { damping: 10, stiffness: 260 } });
  const fade = interpolate(local, [fps * 0.55, fps * 0.9], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        top: SPOTLIGHT_Y - 40,
        textAlign: 'center',
        fontFamily: FONT_DISPLAY,
        fontSize: 190,
        color: tierColor(method.tier),
        WebkitTextStroke: '12px #111',
        paintOrder: 'stroke fill',
        transform: `scale(${interpolate(stamp, [0, 1], [2.4, 1])}) rotate(-8deg)`,
        opacity: fade,
        textShadow: '0 10px 30px rgba(0,0,0,0.5)',
      }}
    >
      {method.tier}
    </div>
  );
};

const TierRow: React.FC<{ index: number }> = ({ index }) => {
  const { frame, fps, t } = useSeconds();
  const tier = TIERS[index];

  // Flash the row label each time a method lands in it.
  const landing = METHODS.filter((m) => m.tier === tier.id)
    .map((m) => frame - (m.verdict + 0.35) * fps)
    .filter((d) => d >= 0 && d < fps * 0.5);
  const pulse = landing.length ? interpolate(landing[0], [0, fps * 0.5], [1, 0]) : 0;

  // Outro: Study Plan covers the S and A tiers, so those rows stay lit and the rest dim.
  const outro = interpolate(t, [OUTRO_START, OUTRO_START + 0.6], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const featured = tier.id === 'S' || tier.id === 'A';
  const dim = featured ? 0 : outro * 0.6;
  const glow = featured ? outro * (0.6 + 0.4 * Math.sin(t * 6)) : 0;

  return (
    <div
      style={{
        position: 'absolute',
        left: BOARD_X + 8,
        top: rowTop(index),
        width: BOARD_W - 16,
        height: ROW_H,
        display: 'flex',
        borderRadius: 10,
        overflow: 'hidden',
        background: 'rgba(255,255,255,0.07)',
        boxShadow: glow ? `0 0 ${24 * glow}px ${tier.color}, inset 0 0 0 ${3 * glow}px ${tier.color}` : undefined,
      }}
    >
      <div
        style={{
          width: LABEL_W,
          background: tier.color,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: FONT_DISPLAY,
          fontSize: 54,
          color: '#111',
          transform: `scale(${1 + pulse * 0.18})`,
          filter: `brightness(${1 + pulse * 0.35})`,
        }}
      >
        {tier.id}
      </div>
      <div style={{ flex: 1, background: `rgba(0,0,0,${dim})` }} />
    </div>
  );
};

const CallToAction: React.FC = () => {
  const { frame, fps, t } = useSeconds();
  if (t < CTA_START) return null;
  const pop = spring({ frame: frame - CTA_START * fps, fps, config: { damping: 11, stiffness: 160 } });
  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        top: SPOTLIGHT_Y,
        display: 'flex',
        justifyContent: 'center',
        transform: `scale(${pop})`,
      }}
    >
      <div
        style={{
          padding: '18px 38px',
          borderRadius: 20,
          background: '#111',
          border: '4px solid #FF7F7F',
          fontFamily: FONT_DISPLAY,
          fontSize: 64,
          color: 'white',
          textTransform: 'uppercase',
          boxShadow: '0 12px 30px rgba(0,0,0,0.5)',
        }}
      >
        Study Plan <span style={{ color: '#FFBF7F' }}>· link in bio</span>
      </div>
    </div>
  );
};

export const TierBoard: React.FC = () => {
  const { frame, fps } = useSeconds();
  const enter = spring({ frame, fps, config: { damping: 18, stiffness: 90 } });
  const titleIn = interpolate(frame, [6, 22], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic) });

  return (
    <AbsoluteFill style={{ transform: `translateY(${interpolate(enter, [0, 1], [-BOARD_H - 80, 0])}px)` }}>
      <div
        style={{
          position: 'absolute',
          left: BOARD_X,
          top: BOARD_Y,
          width: BOARD_W,
          height: BOARD_H,
          borderRadius: 20,
          background: 'rgba(12,12,18,0.86)',
          boxShadow: '0 18px 40px rgba(0,0,0,0.45)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: BOARD_X,
          top: BOARD_Y + 8,
          width: BOARD_W,
          height: HEADER_H - 8,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: FONT_DISPLAY,
          fontSize: 46,
          color: 'white',
          letterSpacing: 1,
          textTransform: 'uppercase',
          opacity: titleIn,
        }}
      >
        Revision methods <span style={{ color: '#FF7F7F', marginLeft: 14 }}>tier list</span>
      </div>
      {TIERS.map((tier, i) => (
        <TierRow key={tier.id} index={i} />
      ))}
      {METHODS.map((m) => (
        <VerdictStamp key={`stamp-${m.label}`} method={m} />
      ))}
      {METHODS.map((m) => (
        <Chip key={m.label} method={m} />
      ))}
      <CallToAction />
    </AbsoluteFill>
  );
};
