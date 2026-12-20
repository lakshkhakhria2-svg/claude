import { AbsoluteFill, OffthreadVideo, staticFile } from 'remotion';
import type { Caption } from '@remotion/captions';
import captionsJson from '../public/captions.json';
import { Captions } from './Captions';
import { TierBoard } from './TierBoard';

const captions = captionsJson as Caption[];
// Push the footage down so the tier board sits over the ceiling, not your face.
const VIDEO_OFFSET_Y = 220;

export const TierVideo: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: '#0c0c12' }}>
    <AbsoluteFill style={{ transform: `translateY(${VIDEO_OFFSET_Y}px)` }}>
      <OffthreadVideo src={staticFile('video.mp4')} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
    </AbsoluteFill>
    <TierBoard />
    <Captions captions={captions} />
  </AbsoluteFill>
);
