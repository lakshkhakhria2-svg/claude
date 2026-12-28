import { Composition } from 'remotion';
import { TIER_VIDEO_FRAMES, TierVideo } from './TierVideo';
import { StudyPlanAd } from './ad/StudyPlanAd';
import { AD } from './ad/timeline';
import { CHRISTMAS_SECONDS, ChristmasStory } from './stories/ChristmasStory';
import { NEW_YEAR_SECONDS, NewYearStory } from './stories/NewYearStory';

export const FPS = 30;

export const RemotionRoot = () => (
  <>
    <Composition id="TierVideo" component={TierVideo} durationInFrames={TIER_VIDEO_FRAMES} fps={FPS} width={1080} height={1920} />
    <Composition id="StudyPlanAd" component={StudyPlanAd} durationInFrames={Math.round(AD.total * FPS)} fps={FPS} width={1080} height={1920} />
    <Composition id="ChristmasStory" component={ChristmasStory} durationInFrames={CHRISTMAS_SECONDS * FPS} fps={FPS} width={1080} height={1920} />
    <Composition id="NewYearStory" component={NewYearStory} durationInFrames={NEW_YEAR_SECONDS * FPS} fps={FPS} width={1080} height={1920} />
  </>
);
