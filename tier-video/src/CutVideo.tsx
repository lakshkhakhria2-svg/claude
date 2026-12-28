import { AbsoluteFill, Freeze, OffthreadVideo, Sequence, interpolate, staticFile } from 'remotion';
import { CUT_FRAMES, SEGMENTS } from './jumpcut';

const AUDIO_FADE_FRAMES = 1;

/** Plays only the kept segments of the clip back to back, then holds the last frame. */
export const CutVideo: React.FC<{ src: string; style: React.CSSProperties }> = ({ src, style }) => {
  const last = SEGMENTS[SEGMENTS.length - 1];
  return (
    <AbsoluteFill>
      {SEGMENTS.map((seg) => (
        <Sequence key={seg.outStart} from={seg.outStart} durationInFrames={seg.length} layout="none">
          <OffthreadVideo
            src={staticFile(src)}
            trimBefore={seg.srcStart}
            style={style}
            // A one-frame fade at each cut stops the audio clicking.
            volume={(f) =>
              interpolate(f, [0, AUDIO_FADE_FRAMES, seg.length - AUDIO_FADE_FRAMES - 1, seg.length - 1], [0, 1, 1, 0], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
              })
            }
          />
        </Sequence>
      ))}
      <Sequence from={CUT_FRAMES} layout="none">
        <Freeze frame={last.srcStart + last.length - 1}>
          <OffthreadVideo src={staticFile(src)} muted style={style} />
        </Freeze>
      </Sequence>
    </AbsoluteFill>
  );
};
