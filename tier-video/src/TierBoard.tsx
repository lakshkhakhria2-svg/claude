import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig, Easing } from 'remotion';
import { FONT_CAPTION, FONT_DISPLAY } from './fonts';
import { toCut } from './jumpcut';
import { CTA_START, METHODS, OUTRO_START, TIERS, tierColor } from './tiers';
import type { RankedMethod } from './tiers';

// Layout. The board sits below the ~250px that TikTok and Instagram cover at the top.
export const BOARD_X = 28;
export const BOARD_Y = 250;
const BOARD_W = 1080 - BOARD_X * 2;
const HEADER_H = 74;
const ROW_H = 70;
const ROW_GAP = 6;
const LABEL_W = 100;
const CHIP_W = 284;
const CHIP_H = 58;
const CHIP_GAP = 10;
export const BOARD_H = HEADER_H + TIERS.length * (ROW_H + ROW_GAP) + 8;

// Where a newly named method waits for its verdict, over the top of the footage.
const SPOTLIGHT_X = 540 - CHIP_W / 2;
const SPOTLIGHT_Y = BOARD_Y + BOARD_H + 70;

// Every time here is on the jump-cut timeline.
const ranked = METHODS.map((m) => ({ ...m, announce: toCut(m.announce), verdict: toCut(m.verdict) }));
const OUTRO = toCut(OUTRO_START);
const CTA = toCut(CTA_START);
const FIRST_S = Math.min(...ranked.filter((m) => m.tier === 'S').map((m) => m.verdict));

const rowTop = (tierIndex: number) => BOARD_Y + HEADER_H + tierIndex * (ROW_H + ROW_GAP);

const slotFor = (method: RankedMethod) => {
  const tierIndex = TIERS.findIndex((t) => t.id === method.tier);
  const slot = ranked.filter((m) => m.tier === method.tier).findIndex((m) => m.label === method.label);
  return { x: BOARD_X + LABEL_W + 14 + slot * (CHIP_W + CHIP_GAP), y: rowTop(tierIndex) + (ROW_H - CHIP_H) / 2 };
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
  const fly = spring({ frame: frame - method.verdict * fps, fps, config: { damping: 16, stiffness: 130 } });
  const slot = slotFor(method);
  const x = interpolate(fly, [0, 1], [SPOTLIGHT_X, slot.x]);
  const y = interpolate(fly, [0, 1], [SPOTLIGHT_Y, slot.y]);
  const scale = interpolate(fly, [0, 1], [1.6, 1]) * interpolate(appear, [0, 1], [0.3, 1]);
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
        fontFamily: FONT_CAPTION,
        fontWeight: 800,
        fontSize: 28,
        letterSpacing: -0.5,
        boxShadow: `0 8px 22px rgba(0,0,0,0.45), inset 0 -5px 0 ${tierColor(method.tier)}`,
        border: `3px solid ${fly > 0.5 ? tierColor(method.tier) : 'white'}`,
      }}
    >
      {method.label}
    </div>
  );
};

const VerdictStamp: React.FC<{ method: RankedMethod }> = ({ method }) => {
  const { frame, fps } = useSeconds();
  const local = frame - method.verdict * fps;
  if (local < 0 || local > fps * 0.9) return null;
  const stamp = spring({ frame: local, fps, config: { damping: 12, stiffness: 280 } });
  const fade = interpolate(local, [fps * 0.55, fps * 0.9], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        top: SPOTLIGHT_Y - 50,
        textAlign: 'center',
        fontFamily: FONT_DISPLAY,
        fontSize: 200,
        color: tierColor(method.tier),
        WebkitTextStroke: '12px #111',
        paintOrder: 'stroke fill',
        transform: `scale(${Math.max(0.9, interpolate(stamp, [0, 1], [2.4, 1]))}) rotate(-8deg)`,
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
  const landing = ranked
    .filter((m) => m.tier === tier.id)
    .map((m) => frame - (m.verdict + 0.35) * fps)
    .filter((d) => d >= 0 && d < fps * 0.5);
  const pulse = landing.length ? interpolate(landing[0], [0, fps * 0.5], [1, 0]) : 0;

  const outro = interpolate(t, [OUTRO, OUTRO + 0.6], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const featured = tier.id === 'S' || tier.id === 'A';
  const dim = featured ? 0 : outro * 0.6;
  const glow = featured ? outro * (0.6 + 0.4 * Math.sin(t * 6)) : 0;
  // Until something lands in S, tease it so people stay to the end.
  const teaser = tier.id === 'S' && t < FIRST_S ? 0.55 + 0.25 * Math.sin(t * 4) : 0;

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
          fontSize: 50,
          color: '#111',
          transform: `scale(${1 + pulse * 0.18})`,
          filter: `brightness(${1 + pulse * 0.35})`,
        }}
      >
        {tier.id}
      </div>
      <div
        style={{
          flex: 1,
          background: `rgba(0,0,0,${dim})`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: FONT_CAPTION,
          fontWeight: 800,
          fontSize: 30,
          color: `rgba(255,255,255,${teaser})`,
          letterSpacing: 1,
        }}
      >
        {teaser ? 'only 2 make it here...' : null}
      </div>
    </div>
  );
};

const Counter: React.FC = () => {
  const { t } = useSeconds();
  const done = ranked.filter((m) => t >= m.verdict).length;
  return (
    <div
      style={{
        fontFamily: FONT_CAPTION,
        fontWeight: 900,
        fontSize: 30,
        color: '#111',
        background: '#FFDF7F',
        padding: '4px 16px',
        borderRadius: 999,
        marginLeft: 18,
      }}
    >
      {done}/{ranked.length}
    </div>
  );
};

const CallToAction: React.FC = () => {
  const { frame, fps, t } = useSeconds();
  if (t < CTA) return null;
  const pop = spring({ frame: frame - CTA * fps, fps, config: { damping: 11, stiffness: 160 } });
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top: SPOTLIGHT_Y, display: 'flex', justifyContent: 'center', transform: `scale(${pop})` }}>
      <div
        style={{
          padding: '18px 40px',
          borderRadius: 999,
          background: '#FF5A5F',
          fontFamily: FONT_CAPTION,
          fontWeight: 900,
          fontSize: 58,
          letterSpacing: -1,
          color: 'white',
          textTransform: 'uppercase',
          boxShadow: '0 12px 30px rgba(0,0,0,0.5)',
        }}
      >
        StudyPlan · link in bio
      </div>
    </div>
  );
};

export const TierBoard: React.FC = () => {
  const { frame, fps } = useSeconds();
  const enter = spring({ frame, fps, config: { damping: 18, stiffness: 120 } });
  const titleIn = interpolate(frame, [4, 16], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic) });

  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', inset: 0, transform: `translateY(${interpolate(enter, [0, 1], [-BOARD_H - 300, 0])}px)` }}>
        <div
          style={{
            position: 'absolute',
            left: BOARD_X,
            top: BOARD_Y,
            width: BOARD_W,
            height: BOARD_H,
            borderRadius: 22,
            background: '#12131c',
            border: '2px solid rgba(255,255,255,0.08)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            left: BOARD_X,
            top: BOARD_Y + 6,
            width: BOARD_W,
            height: HEADER_H - 6,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily: FONT_DISPLAY,
            fontSize: 44,
            color: 'white',
            letterSpacing: 1,
            textTransform: 'uppercase',
            opacity: titleIn,
          }}
        >
          Revision methods <span style={{ color: '#FF7F7F', marginLeft: 12 }}>tier list</span>
          <Counter />
        </div>
        {TIERS.map((tier, i) => (
          <TierRow key={tier.id} index={i} />
        ))}
      </div>
      {ranked.map((m) => (
        <VerdictStamp key={`stamp-${m.label}`} method={m} />
      ))}
      {ranked.map((m) => (
        <Chip key={m.label} method={m} />
      ))}
      <CallToAction />
    </AbsoluteFill>
  );
};

export const RANKED = ranked;
