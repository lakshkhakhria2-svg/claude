import { useMemo } from 'react';
import { AbsoluteFill, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { createTikTokStyleCaptions } from '@remotion/captions';
import type { Caption, TikTokPage } from '@remotion/captions';
import { FONT_CAPTION } from '../fonts';
import { mergeWordPieces } from '../jumpcut';

const COMBINE_WITHIN_MS = 1100;
const LINGER_MS = 350;
const ACCENT = '#FF5A5F';

const Word: React.FC<{ text: string; fromMs: number; toMs: number; pageStartMs: number }> = ({ text, fromMs, toMs, pageStartMs }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const nowMs = pageStartMs + (frame / fps) * 1000;
  const startFrame = ((fromMs - pageStartMs) / 1000) * fps;
  const popIn = spring({ frame: frame - startFrame, fps, config: { damping: 12, stiffness: 260 } });
  const active = nowMs >= fromMs && nowMs < toMs;
  const spoken = nowMs >= fromMs;

  return (
    <span
      style={{
        display: 'inline-block',
        margin: '0 6px',
        padding: '2px 14px 6px',
        borderRadius: 16,
        background: active ? ACCENT : 'transparent',
        color: spoken ? 'white' : 'rgba(255,255,255,0.45)',
        transform: `translateY(${interpolate(popIn, [0, 1], [18, 0])}px) scale(${active ? 1.08 : 1}) rotate(${active ? -2 : 0}deg)`,
        boxShadow: active ? '0 8px 22px rgba(255,90,95,0.45)' : 'none',
      }}
    >
      {text.trim()}
    </span>
  );
};

const Page: React.FC<{ page: TikTokPage; bottom: number }> = ({ page, bottom }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame, fps, config: { damping: 16, stiffness: 200 } });

  return (
    <AbsoluteFill style={{ justifyContent: 'flex-end', alignItems: 'center', paddingBottom: bottom }}>
      <div
        style={{
          maxWidth: 940,
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          rowGap: 8,
          fontFamily: FONT_CAPTION,
          fontWeight: 900,
          fontSize: 70,
          lineHeight: 1.15,
          letterSpacing: -1,
          textTransform: 'uppercase',
          textShadow: '0 4px 0 rgba(0,0,0,0.55), 0 10px 28px rgba(0,0,0,0.6)',
          opacity: enter,
          transform: `scale(${interpolate(enter, [0, 1], [0.92, 1])})`,
        }}
      >
        {page.tokens.map((token, i) => (
          <Word key={`${token.fromMs}-${i}`} text={token.text} fromMs={token.fromMs} toMs={token.toMs} pageStartMs={page.startMs} />
        ))}
      </div>
    </AbsoluteFill>
  );
};

export const AdCaptions: React.FC<{ captions: Caption[]; bottom?: number }> = ({ captions, bottom = 360 }) => {
  const { fps } = useVideoConfig();
  const { pages } = useMemo(
    () => createTikTokStyleCaptions({ captions: mergeWordPieces(captions), combineTokensWithinMilliseconds: COMBINE_WITHIN_MS }),
    [captions],
  );

  return (
    <AbsoluteFill>
      {pages.map((page, index) => {
        const next = pages[index + 1] ?? null;
        const lastWordEnd = Math.max(...page.tokens.map((t) => t.toMs));
        const startFrame = Math.round((page.startMs / 1000) * fps);
        const endFrame = Math.round(Math.min(next ? next.startMs : Infinity, lastWordEnd + LINGER_MS) / 1000 * fps);
        if (endFrame <= startFrame) return null;
        return (
          <Sequence key={index} from={startFrame} durationInFrames={endFrame - startFrame} layout="none">
            <Page page={page} bottom={bottom} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
