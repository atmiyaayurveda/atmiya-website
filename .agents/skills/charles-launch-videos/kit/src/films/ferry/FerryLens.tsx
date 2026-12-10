import React from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {Cam, Exposed, Lens, MacWindow, Music, Phone, ScreenFocus, Shot, Space, Stage, Streak, camAt, focusBand, impulse, makeGrid, project} from '../../kit';
import {ACCENT, BPM, CUTS, FPS, MAC, MacScreen, PASTE, PHONE, PhoneScreen} from './Ferry';

// Ferry's first proof (copy on the phone, paste on the Mac) shot the cinematic way. The layout and the interface are
// Proof1's, unchanged; what changes is how they're filmed: a camera that moves in three dimensions around them, a lens
// with a shallow depth of field, a shutter that smears only what moves fast, colour fringes and an exposure push on
// the hits, and one flare on the moment that matters. Compare it with Proof1 in Ferry.tsx, which frames the same
// layout with the flat Camera. Composition FerryLens holds just this shot, at its place in Ferry (2.3 to 4.1).

const G = makeGrid(BPM, FPS);
const P = 1500; // the lens: about 1100 is a wide lens that exaggerates depth, 2400 a long one that flattens it
const COPY = G.b(7); // 2.4: the tap on Copy
const SUBJECT = {w: 1920, h: 1080}; // Proof1's layout, in its own pixels
const TAP = {x: 400, y: 327}; // the Copy button, in the layout's pixels: the phone's screen sits 13.8 px inside its bezel

// Every key lands at rest on its beat (camAt eases into each key and out of it), so each hit's frame is sharp. The
// whip from the phone to the Mac is the one fast move, and the shutter smears only that.
const cam = (f: number): Cam =>
  camAt(f, [
    [CUTS.proof1, {ax: 480, ay: 392, s: 3.3, rx: 24, ry: -30, rz: -5, cx: 880, cy: 600}], // 2.3: a raked macro on the message
    [COPY, {ax: 420, ay: 345, s: 3.6, rx: 22, ry: -26, rz: -4, cx: 880, cy: 600}], // 2.4: pushes in, at rest on the tap
    [G.b(7.75), {ax: 432, ay: 350, s: 3.45, rx: 21, ry: -24, rz: -4, cx: 880, cy: 600}], // drifts back, winding up
    [PASTE, {ax: 1160, ay: 352, s: 2.9, rx: -14, ry: 24, rz: 3, cx: 1000, cy: 560}], // 3.2: whips to the Mac, lands on the paste
    [CUTS.claim2, {ax: 1178, ay: 356, s: 3.15, rx: -12, ry: 19, rz: 2, cx: 1000, cy: 560}], // a slow push to the cut
  ]);

// The subject through the camera, with focus on the aim point and the rest falling off with depth. It reads the frame
// itself, so each of the shutter's samples sees its own moment.
const Scene: React.FC = () => {
  const frame = useCurrentFrame();
  const {width: W, height: H} = useVideoConfig();
  const c = cam(frame);
  return (
    <ScreenFocus
      band={focusBand(c, c.ax, c.ay, W, H, P, 140)}
      blur={10}
      render={() => (
        <Space cam={c} w={SUBJECT.w} h={SUBJECT.h} perspective={P}>
          <Phone x={PHONE.x} y={PHONE.y} w={PHONE.w}>
            <PhoneScreen />
          </Phone>
          <MacWindow x={MAC.x} y={MAC.y} w={MAC.w} h={MAC.h} title="Notes">
            <MacScreen />
          </MacWindow>
        </Space>
      )}
    />
  );
};

const Filmed: React.FC = () => {
  const frame = useCurrentFrame();
  const {width: W, height: H} = useVideoConfig();
  // the flare rides on the tapped button, found in the frame's own pixels
  const tap = project(TAP.x, TAP.y, cam(frame), W, H, P);
  return (
    <Lens ca={0.5} caHits={[COPY, PASTE]} flashes={[[PASTE, 0.45]]} vignette={0.5} grain={0.05}>
      <Exposed cam={cam} cut={CUTS.proof1} perspective={P}>
        <Scene />
      </Exposed>
      <Streak x={tap.x} y={tap.y} intensity={impulse(frame, [COPY], 7)} length={1400} thickness={3} core={10} color={ACCENT} />
    </Lens>
  );
};

// The shot keeps Ferry's own frames (COPY and PASTE are beats of its grid), so the composition runs from Ferry's 0 and
// the shot starts at 2.3: render it with --frames=180-359. Never start it at 0 with a <Sequence from={-CUTS.proof1}> or
// a TimeWarp: the shutter's samples are Freezes, and Remotion clamps every clock to the composition's length and hands
// a Freeze's children the composition's own frame, so the samples would land at the wrong moment.
export const FerryLens: React.FC<{bpm: number}> = () => (
  <Stage ground="graphite" grain={0}>
    <Shot from={CUTS.proof1} to={CUTS.claim2}>
      <Filmed />
    </Shot>
    <Music src="click-120.wav" fadeOut={Math.round(0.25 * FPS)} />
  </Stage>
);

export const LENS_FRAMES = CUTS.claim2;
