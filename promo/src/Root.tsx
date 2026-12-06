import { Composition } from "remotion";
import { Promo, DURATION, FPS } from "./Promo";

// One video, two shapes: 16:9 for the website, 1:1 for the LinkedIn feed.
export function Root() {
  return (
    <>
      <Composition id="Promo16x9" component={Promo} durationInFrames={DURATION} fps={FPS} width={1920} height={1080} />
      <Composition id="Promo1x1" component={Promo} durationInFrames={DURATION} fps={FPS} width={1080} height={1080} />
    </>
  );
}
