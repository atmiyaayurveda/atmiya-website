import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {
  Camera,
  Card,
  Draw,
  E,
  EndCard,
  FONT,
  GROUND,
  Keys,
  MacWindow,
  Music,
  Phone,
  Push,
  SIZE,
  Shot,
  Stage,
  Statement,
  Tap,
  fitSize,
  makeGrid,
  ramp,
  usePop,
} from '../../kit';

// An example film for a made-up app, Ferry (copy on the phone, paste on the Mac). Eight bars at 120 BPM over a
// click track, plus a ring-out. It shows the grammar: the name and what it does on the drop, proof, claim,
// mechanism, a captioned range, the tagline on the film's one full-bleed accent frame, the end card, every cut on a
// beat.

export const BPM = 120;
export const FPS = 60;
const G = makeGrid(BPM, FPS);
const T = GROUND.graphite;
export const ACCENT = '#FFB224';

// What the interface shows that a brief wouldn't give is a stand-in: kept here, listed in STORYBOARD.md, swapped in
// one place. Ferry is made up, so even its address is one; a real film's comes from the brief, or the end card
// leaves it off.
const STAND_IN = {
  clock: '9:41',
  contact: 'Sam',
  message: 'Dinner Friday?',
  copied: '41 Elm Street, buzz 3B',
  note: 'Friday',
  noteStart: 'Dinner at',
  url: 'ferry.example',
};

// The cut list, in bars and beats (storyboard.json says the same).
export const CUTS = {
  claim1: G.bar(1), // 1.1
  proof1: G.bar(2, 3), // 2.3
  claim2: G.bar(4), // 4.1
  how: G.bar(5, 3), // 5.3
  kinds: G.bar(6, 3), // 6.3
  tagline: G.bar(7), // 7.1
  end: G.bar(8), // 8.1
  out: G.bar(9) + Math.round(1 * FPS), // the downbeat after the last bar rings 1 s under the end card
};

// One claim size for the film: the largest that fits its longest claim line.
const CLAIM = fitSize(['Phone to Mac, directly.', 'Your clipboard,', 'on every device.']);

// On the drop: the name, huge and cut in on the beat, then what it does at the claim size, one line a beat apart, in
// ink: the promise is the headline, never a small line under a logo (that is the end card's layout). Its accent word
// lights on the beat after the last line lands, so the screen keeps arriving until the cut.
const Claim1: React.FC = () => (
  <Push>
    <Statement
      lines={['Ferry.', 'Copy on your iPhone.', 'Paste on your _Mac._']}
      at={CUTS.claim1}
      linesAt={[CUTS.claim1, G.bar(1, 3), G.bar(2, 1)]}
      size={SIZE.hero}
      secondScale={0.66}
      reveal="cut"
      color={T.ink}
      accent={ACCENT}
      accentAt={G.bar(2, 2)}
    />
  </Push>
);

// ---- Proof: the copy on the phone, the camera travels to the Mac, ⌘V lands on the beat ----

export const PASTE = G.b(9);
export const PHONE = {x: 330, y: 95, w: 430};
export const MAC = {x: 860, y: 190, w: 930, h: 540};

const Bubble: React.FC<{y: number; children: React.ReactNode}> = ({y, children}) => (
  <div
    style={{
      position: 'absolute',
      left: 18,
      top: y,
      padding: '12px 18px',
      borderRadius: 24,
      background: '#E9E9EB',
      color: '#111',
      fontFamily: FONT.sans,
      fontSize: 21,
      letterSpacing: '-0.01em',
      whiteSpace: 'nowrap',
    }}
  >
    {children}
  </div>
);

export const PhoneScreen: React.FC = () => {
  const frame = useCurrentFrame();
  const sel = ramp(frame, G.b(6.25), 8, E.out);
  const menu = usePop(G.b(6.5), 0.4);
  const copied = frame >= G.b(7); // the interface answers on the tap's frame
  return (
    <>
      <div style={{position: 'absolute', top: 18, left: 34, fontFamily: FONT.sans, fontWeight: 600, fontSize: 19, color: '#111'}}>{STAND_IN.clock}</div>
      <div style={{position: 'absolute', top: 70, left: 0, right: 0, textAlign: 'center'}}>
        <div style={{width: 58, height: 58, borderRadius: 99, background: '#C7C7CC', margin: '0 auto'}} />
        <div style={{fontFamily: FONT.sans, fontSize: 15, color: '#333', marginTop: 8}}>{STAND_IN.contact}</div>
      </div>
      <div style={{position: 'absolute', top: 168, left: 0, right: 0, height: 1, background: 'rgba(0,0,0,0.08)'}} />
      <Bubble y={200}>{STAND_IN.message}</Bubble>
      <Bubble y={262}>
        <span style={{position: 'relative'}}>
          <span style={{position: 'absolute', inset: '-3px -4px', borderRadius: 4, background: 'rgba(0,122,255,0.26)', opacity: sel}} />
          <span style={{position: 'relative'}}>{STAND_IN.copied}</span>
        </span>
      </Bubble>
      <div
        style={{
          position: 'absolute',
          left: 18,
          top: 196,
          display: 'flex',
          borderRadius: 14,
          overflow: 'hidden',
          background: '#1C1C1E',
          color: '#fff',
          fontFamily: FONT.sans,
          fontSize: 17,
          transform: `scale(${menu.scale})`,
          transformOrigin: '50% 100%',
          opacity: menu.opacity,
          boxShadow: '0 8px 24px rgba(0,0,0,0.25)',
        }}
      >
        {['Copy', 'Look Up', 'Share'].map((t, i) => (
          <div
            key={t}
            style={{
              padding: '11px 16px',
              borderLeft: i ? '1px solid rgba(255,255,255,0.18)' : undefined,
              background: t === 'Copy' && copied ? 'rgba(255,255,255,0.16)' : undefined,
            }}
          >
            {t}
          </div>
        ))}
      </div>
      <Tap x={56} y={218} at={G.b(7)} size={54} />
    </>
  );
};

export const MacScreen: React.FC = () => {
  const frame = useCurrentFrame();
  const pasted = frame >= PASTE;
  const glow = 1 - ramp(frame, PASTE + 6, 40, E.inOut);
  const blink = pasted ? Math.floor((frame - PASTE) / 30) % 2 === 0 : Math.floor(frame / 30) % 2 === 0;
  return (
    <div style={{padding: '44px 56px', fontFamily: FONT.sans, color: '#1C1C1E'}}>
      <div style={{fontSize: 36, fontWeight: 700, letterSpacing: '-0.02em'}}>{STAND_IN.note}</div>
      <div style={{fontSize: 25, marginTop: 22, color: '#3A3A3C', whiteSpace: 'nowrap'}}>
        {STAND_IN.noteStart}{' '}
        {pasted ? (
          <span style={{borderRadius: 5, padding: '0 3px', margin: '0 -3px', background: `rgba(255,178,36,${0.38 * glow})`}}>
            {STAND_IN.copied}
          </span>
        ) : null}
        <span style={{display: 'inline-block', width: 2.5, height: 30, marginLeft: 2, verticalAlign: -6, background: '#1C1C1E', opacity: blink ? 1 : 0}} />
      </div>
      <div style={{marginTop: 26, height: 14, width: 420, borderRadius: 7, background: '#EFEFF1'}} />
      <div style={{marginTop: 16, height: 14, width: 300, borderRadius: 7, background: '#EFEFF1'}} />
    </div>
  );
};

const Proof1: React.FC = () => (
  <>
    <Camera
      keys={[
        {f: CUTS.proof1, x: 545, y: 395, s: 2.3},
        {f: G.b(7.5), x: 555, y: 392, s: 2.4},
        {f: PASTE, x: 1120, y: 318, s: 2.0},
        {f: CUTS.claim2, x: 1125, y: 322, s: 2.1},
      ]}
    >
      <Phone x={PHONE.x} y={PHONE.y} w={PHONE.w}>
        <PhoneScreen />
      </Phone>
      <MacWindow x={MAC.x} y={MAC.y} w={MAC.w} h={MAC.h} title="Notes">
        <MacScreen />
      </MacWindow>
    </Camera>
    <Keys keys={['⌘', 'V']} at={PASTE} x={960} y={920} size={84} />
  </>
);

// A feature card: the eyebrow and the headline on the cut, the fact and then the reason on the next beats, and the
// emphasis drawn under the reason on the phrase downbeat, so something lands on every beat until the hold is read.
const Claim2: React.FC = () => (
  <Push>
    <Statement
      align="left"
      eyebrow="Privacy"
      lines={['Phone to Mac, directly.']}
      sub={['Nothing in between.', 'Only =your= =devices= see it.']}
      at={CUTS.claim2}
      subAt={[G.bar(4, 3), G.bar(4, 4)]}
      underAt={G.bar(5, 1)}
      size={CLAIM}
      color={T.ink}
      subColor={T.ink}
      fresh={T.dim}
      accent={ACCENT}
    />
  </Push>
);

// ---- How it works, in the product's own type: a mono diagram ----

const Lock: React.FC<{color: string}> = ({color}) => (
  <svg width={40} height={40} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round">
    <rect x="5" y="11" width="14" height="10" rx="2.5" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </svg>
);

const How: React.FC = () => {
  const frame = useCurrentFrame();
  const a = 660;
  const b = 1260;
  const y = 500;
  const lock = usePop(G.b(19), 0.45);
  // already arriving on the cut frame, so the phrase downbeat never lands on an empty frame
  const label = ramp(frame, CUTS.how - 8, 14, E.out);
  const note = ramp(frame, G.b(20), 16, E.out);
  const packet = (start: number) => {
    const t = ramp(frame, start, G.len(1), E.inOut);
    return t > 0 && t < 1 ? <div style={{position: 'absolute', left: a + (b - a) * t - 11, top: y - 11, width: 22, height: 22, borderRadius: 99, background: ACCENT}} /> : null;
  };
  const mono = {position: 'absolute' as const, top: y - 38, fontFamily: FONT.mono, fontSize: 60, color: T.ink, opacity: label};
  return (
    <AbsoluteFill>
      <div style={{...mono, right: 1920 - a + 34, textAlign: 'right'}}>iPhone</div>
      <div style={{...mono, left: b + 34}}>Mac</div>
      <svg width={1920} height={1080} style={{position: 'absolute', inset: 0}}>
        <Draw d={`M${a} ${y}H${b}`} at={CUTS.how - 4} dur={G.len(1)} stroke={T.dim} width={3} />
      </svg>
      {packet(G.b(19.5))}
      {packet(G.b(20.5))}
      <div
        style={{
          position: 'absolute',
          left: 960 - 52,
          top: y - 52,
          width: 104,
          height: 104,
          borderRadius: 99,
          background: T.bg,
          border: `2px solid ${T.dim}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transform: `scale(${lock.scale})`,
          opacity: lock.opacity,
        }}
      >
        <Lock color={T.ink} />
      </div>
      <div style={{position: 'absolute', top: y + 120, left: 0, right: 0, textAlign: 'center', fontFamily: FONT.mono, fontSize: 40, color: T.dim, opacity: note}}>
        end-to-end encrypted · stays on your Wi-Fi
      </div>
    </AbsoluteFill>
  );
};

// ---- What it carries: four tiles landing on eighth notes ----

const glyph = {width: 96, height: 96, viewBox: '0 0 48 48', fill: 'none', stroke: T.ink, strokeWidth: 2.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const};
const KINDS: {label: string; icon: React.ReactNode}[] = [
  {label: 'Text', icon: <div style={{fontFamily: FONT.sans, fontWeight: 600, fontSize: 78, letterSpacing: '-0.03em', color: T.ink}}>Aa</div>},
  {
    label: 'Photos',
    icon: (
      <svg {...glyph}>
        <rect x="6" y="10" width="36" height="28" rx="6" />
        <circle cx="17" cy="20" r="3.5" />
        <path d="M8 35l11-11 8 8 5-5 9 9" />
      </svg>
    ),
  },
  {
    label: 'Links',
    icon: (
      <svg {...glyph}>
        <g transform="rotate(-45 24 24)">
          <rect x="6" y="18" width="20" height="12" rx="6" />
          <rect x="22" y="18" width="20" height="12" rx="6" />
        </g>
      </svg>
    ),
  },
  {
    label: 'Files',
    icon: (
      <svg {...glyph}>
        <path d="M14 6h14l10 10v24a2 2 0 0 1-2 2H14a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z" />
        <path d="M28 6v10h10" />
      </svg>
    ),
  },
];

const Tile: React.FC<{i: number; at: number; label: string; children: React.ReactNode}> = ({i, at, label, children}) => {
  const frame = useCurrentFrame();
  const pop = usePop(at, 0.5);
  const lab = ramp(frame, at + 4, 14, E.out);
  const w = 230;
  const x = (1920 - (4 * w + 3 * 44)) / 2 + i * (w + 44);
  return (
    <>
      <Card x={x} y={470} w={w} h={w} radius={54} style={{transform: `scale(${pop.scale})`, opacity: pop.opacity, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
        {children}
      </Card>
      <div style={{position: 'absolute', left: x, width: w, top: 470 + w + 30, textAlign: 'center', fontFamily: FONT.sans, fontSize: 38, fontWeight: 500, color: T.dim, opacity: lab}}>
        {label}
      </div>
    </>
  );
};

const Kinds: React.FC = () => (
  <>
    <Statement lines={['Anything you _copy._']} at={CUTS.kinds} size={SIZE.claimLong} y={0.29} color={T.ink} fresh={T.dim} accent={ACCENT} />
    {KINDS.map((k, i) => (
      <Tile key={k.label} i={i} at={G.b(22 + i * 0.5)} label={k.label}>
        {k.icon}
      </Tile>
    ))}
  </>
);

// The film's one full-bleed moment: the accent becomes the ground (the Shot's `bg`), ink on it. Its words land one per
// eighth, so the line carries the beat until a beat before the end card.
const Tagline: React.FC = () => (
  <Push>
    <Statement lines={['Your clipboard,', 'on every device.']} at={CUTS.tagline} secondAt={G.bar(7, 2)} stagger={G.len(0.5)} size={CLAIM} color={T.bg} />
  </Push>
);

const Mark: React.FC = () => (
  <div style={{width: 132, height: 132, borderRadius: 34, background: ACCENT, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
    <svg width={80} height={80} viewBox="0 0 48 48" fill="none" stroke={T.bg} strokeWidth={3.4} strokeLinejoin="round">
      <rect x="8" y="15" width="21" height="25" rx="5" />
      <rect x="19" y="8" width="21" height="25" rx="5" fill={ACCENT} />
    </svg>
  </div>
);

export const Ferry: React.FC<{bpm: number}> = () => (
  <Stage ground="graphite">
    <Shot from={CUTS.claim1} to={CUTS.proof1}>
      <Claim1 />
    </Shot>
    <Shot from={CUTS.proof1} to={CUTS.claim2}>
      <Proof1 />
    </Shot>
    <Shot from={CUTS.claim2} to={CUTS.how}>
      <Claim2 />
    </Shot>
    <Shot from={CUTS.how} to={CUTS.kinds}>
      <Push>
        <How />
      </Push>
    </Shot>
    <Shot from={CUTS.kinds} to={CUTS.tagline}>
      <Push>
        <Kinds />
      </Push>
    </Shot>
    <Shot from={CUTS.tagline} to={CUTS.end} bg={ACCENT}>
      <Tagline />
    </Shot>
    <Shot from={CUTS.end} to={CUTS.out}>
      <Push amount={0.03}>
        <EndCard at={CUTS.end} mark={<Mark />} name="Ferry" line="Free for iPhone and Mac" lineAt={G.bar(8, 3)} url={STAND_IN.url} urlAt={G.bar(9)} ink={T.ink} dim={T.dim} accent={ACCENT} />
      </Push>
    </Shot>
    <Music src="click-120.wav" fadeOut={Math.round(1 * FPS)} />
  </Stage>
);
