import {BPM, CUTS, FPS, Ferry} from './Ferry';
import {FerryLens, LENS_FRAMES} from './FerryLens';

export const film = {
  id: 'Ferry',
  component: Ferry,
  fps: FPS,
  width: 1920,
  height: 1080,
  durationInFrames: CUTS.out,
  defaultProps: {bpm: BPM},
};

// Ferry's first proof filmed the cinematic way: the camera, lens and shutter parts of kit/lens.tsx in use.
export const lensFilm = {
  id: 'FerryLens',
  component: FerryLens,
  fps: FPS,
  width: 1920,
  height: 1080,
  durationInFrames: LENS_FRAMES,
  defaultProps: {bpm: BPM},
};
