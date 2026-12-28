import { Composition } from 'remotion';
import { TierVideo } from './TierVideo';
import { StudyPlanAd } from './ad/StudyPlanAd';
import { AD } from './ad/timeline';

export const FPS = 30;

export const RemotionRoot = () => (
  <>
    <Composition id="TierVideo" component={TierVideo} durationInFrames={Math.floor(51.73 * FPS)} fps={FPS} width={1080} height={1920} />
    <Composition id="StudyPlanAd" component={StudyPlanAd} durationInFrames={Math.round(AD.total * FPS)} fps={FPS} width={1080} height={1920} />
  </>
);
