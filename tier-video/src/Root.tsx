import { Composition } from 'remotion';
import { TierVideo } from './TierVideo';

export const FPS = 30;
export const DURATION_IN_FRAMES = Math.floor(51.73 * FPS);

export const RemotionRoot = () => (
  <Composition id="TierVideo" component={TierVideo} durationInFrames={DURATION_IN_FRAMES} fps={FPS} width={1080} height={1920} />
);
