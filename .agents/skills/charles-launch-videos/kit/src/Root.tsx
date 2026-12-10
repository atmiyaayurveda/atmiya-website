import React from 'react';
import {Composition} from 'remotion';
import {film as ferry, lensFilm as ferryLens} from './films/ferry';

// Every film registers here. A film folder exports `film` (see films/ferry/index.ts): its id, size, length and
// default props. Keep `bpm` in the props: tools/stills.mjs reads it to label frames in bars and beats. The song needs
// no prop: the cut from beats.py --cut starts on the film's first downbeat, so it plays from 0.
const films = [ferry, ferryLens];

export const Root: React.FC = () => (
  <>
    {films.map((f) => (
      <Composition
        key={f.id}
        id={f.id}
        component={f.component}
        fps={f.fps}
        width={f.width}
        height={f.height}
        durationInFrames={f.durationInFrames}
        defaultProps={f.defaultProps}
      />
    ))}
  </>
);
