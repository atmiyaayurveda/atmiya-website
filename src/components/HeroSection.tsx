import React, { Component, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { ArrowRight } from 'lucide-react';
import * as THREE from 'three';
import { MagneticButton } from './LuxuryChrome.tsx';

/* -------------------------------------------------------------------------- */
/* Accessibility & Visibility Hooks                                           */
/* -------------------------------------------------------------------------- */

function useReducedMotionOrLowPower() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => {
      const lowMem = (navigator as unknown as { deviceMemory?: number }).deviceMemory;
      setReduced(mq.matches || Boolean(lowMem && lowMem <= 2));
    };
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return reduced;
}

function useInView(ref: React.RefObject<HTMLElement | null>) {
  const [inView, setInView] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]) setInView(entries[0].isIntersecting);
      },
      { rootMargin: '120px' },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [ref]);
  return inView;
}

class CanvasErrorBoundary extends Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: React.ReactNode; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

/* -------------------------------------------------------------------------- */
/* Normalized 3D GLB Mesh + Neutral Studio Lights + Cursor Scatter Rig        */
/* -------------------------------------------------------------------------- */

const MODEL_URLS = [
  '/models/ashwagandha.glb',
  '/models/brahmi.glb',
  '/models/guduchi.glb',
  '/models/jatamansi.glb',
  '/models/pudina.glb',
] as const;

MODEL_URLS.forEach((url) => useGLTF.preload(url));

function useNormalizedGltf(url: string, targetSize = 1.18) {
  const { scene } = useGLTF(url);
  return useMemo(() => {
    const cloned = scene.clone(true);
    cloned.updateMatrixWorld(true);
    cloned.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry && !mesh.geometry.attributes.normal) {
          mesh.geometry.computeVertexNormals();
        }
      }
    });
    const box = new THREE.Box3().setFromObject(cloned);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    const fitScale = targetSize / maxDim;

    const wrapper = new THREE.Group();
    cloned.position.sub(center);
    wrapper.add(cloned);
    wrapper.scale.setScalar(fitScale);
    return wrapper;
  }, [scene, targetSize]);
}

function FastStudioLights() {
  return (
    <>
      <ambientLight intensity={0.9} color="#ffffff" />
      <hemisphereLight args={['#fffaf2', '#4a2b46', 1.2]} />
      <directionalLight position={[4, 6, 5]} intensity={2.2} color="#ffffff" />
      <directionalLight position={[-4, 3, 2]} intensity={1.2} color="#fffaf0" />
      <directionalLight position={[0, -2, -4]} intensity={0.85} color="#e7d3a1" />
    </>
  );
}

interface HeroHerbSpec {
  url: string;
  mobileUrl?: string;
  nx: number; // normalized screen X (-0.5 left to +0.5 right)
  ny: number; // normalized screen Y (-0.5 bottom to +0.5 top)
  z: number;
  scale: number;
  baseRot: [number, number, number];
  phase: number;
  mobile?: boolean;
  mobileNx?: number;
  mobileNy?: number;
  mobileScale?: number;
}

const BACK_HERBS: HeroHerbSpec[] = [
  {
    url: '/models/ashwagandha.glb',
    nx: -0.4,
    ny: -0.04,
    z: -0.4,
    scale: 1.15,
    baseRot: [0.1, -Math.PI / 2, 0.05],
    phase: 0.2,
    mobile: true,
    mobileNx: -0.36,
    mobileNy: 0.29,
    mobileScale: 0.68,
  },
  {
    url: '/models/ashwagandha.glb',
    mobileUrl: '/models/brahmi.glb',
    nx: 0.4,
    ny: -0.02,
    z: -0.3,
    scale: 1.12,
    baseRot: [0.1, -Math.PI / 2, -0.05],
    phase: 1.4,
    mobile: true,
    mobileNx: 0.36,
    mobileNy: 0.29,
    mobileScale: 0.68,
  },
  {
    url: '/models/guduchi.glb',
    nx: -0.22,
    ny: -0.32,
    z: -0.2,
    scale: 1.0,
    baseRot: [0.1, -Math.PI / 2, 0.04],
    phase: 2.1,
    mobile: true,
    mobileNx: -0.32,
    mobileNy: -0.36,
    mobileScale: 0.72,
  },
  {
    url: '/models/pudina.glb',
    nx: 0.22,
    ny: -0.32,
    z: -0.2,
    scale: 1.0,
    baseRot: [0.1, -Math.PI / 2, -0.04],
    phase: 3.0,
    mobile: true,
    mobileNx: 0.32,
    mobileNy: -0.36,
    mobileScale: 0.72,
  },
  {
    url: '/models/jatamansi.glb',
    nx: -0.41,
    ny: 0.22,
    z: -0.6,
    scale: 0.94,
    baseRot: [0.12, -Math.PI / 2, 0.06],
    phase: 4.1,
  },
  {
    url: '/models/brahmi.glb',
    nx: 0.41,
    ny: 0.23,
    z: -0.6,
    scale: 0.92,
    baseRot: [0.12, -Math.PI / 2, -0.06],
    phase: 5.2,
  },
];

const FRONT_HERBS: HeroHerbSpec[] = [
  {
    url: '/models/pudina.glb',
    nx: -0.38,
    ny: -0.27,
    z: 0.45,
    scale: 1.02,
    baseRot: [0.08, -Math.PI / 2, 0.05],
    phase: 0.8,
  },
  {
    url: '/models/jatamansi.glb',
    nx: 0.38,
    ny: -0.26,
    z: 0.45,
    scale: 1.02,
    baseRot: [0.08, -Math.PI / 2, -0.05],
    phase: 2.4,
  },
];

function ScatterHerb({
  spec,
  pointerRef,
  isMobile,
}: {
  spec: HeroHerbSpec;
  pointerRef: React.MutableRefObject<{ x: number; y: number; active: boolean }>;
  isMobile: boolean;
}) {
  const targetUrl = isMobile && spec.mobileUrl ? spec.mobileUrl : spec.url;
  const normalized = useNormalizedGltf(targetUrl);
  const groupRef = useRef<THREE.Group>(null);
  const { viewport } = useThree();
  const offsetRef = useRef({ x: 0, y: 0, rotZ: 0, rotX: 0 });

  const targetNx = isMobile && spec.mobileNx !== undefined ? spec.mobileNx : spec.nx;
  const targetNy = isMobile && spec.mobileNy !== undefined ? spec.mobileNy : spec.ny;
  const targetScale = isMobile && spec.mobileScale !== undefined ? spec.mobileScale : spec.scale;

  useFrame((state, delta) => {
    const grp = groupRef.current;
    if (!grp) return;

    const w = viewport.width;
    const h = viewport.height;
    const baseX = targetNx * w;
    const baseY = targetNy * h;

    // Gentle organic breeze sway
    const t = state.clock.elapsedTime;
    const breezeZ = Math.sin(t * 0.85 + spec.phase) * 0.04;
    const breezeY = Math.cos(t * 0.65 + spec.phase) * 0.035;

    // Smooth cursor repulsion
    let targetOffX = 0;
    let targetOffY = 0;
    let targetTiltZ = 0;
    let targetTiltX = 0;

    if (pointerRef.current.active) {
      const cursorX = pointerRef.current.x * (w * 0.5);
      const cursorY = pointerRef.current.y * (h * 0.5);
      const dx = baseX - cursorX;
      const dy = baseY - cursorY;
      const dist = Math.hypot(dx, dy);
      const repelRadius = Math.max(2.1, w * 0.24);

      if (dist < repelRadius && dist > 0.001) {
        const force = Math.pow(1 - dist / repelRadius, 1.75);
        const nx = dx / dist;
        const ny = dy / dist;
        targetOffX = nx * force * 1.15;
        targetOffY = ny * force * 0.75;
        targetTiltZ = -nx * force * 0.36;
        targetTiltX = ny * force * 0.22;
      }
    }

    const damp = Math.min(1, delta * 6.5);
    const off = offsetRef.current;
    off.x = THREE.MathUtils.lerp(off.x, targetOffX, damp);
    off.y = THREE.MathUtils.lerp(off.y, targetOffY, damp);
    off.rotZ = THREE.MathUtils.lerp(off.rotZ, targetTiltZ, damp);
    off.rotX = THREE.MathUtils.lerp(off.rotX, targetTiltX, damp);

    grp.position.set(baseX + off.x, baseY + breezeY + off.y, spec.z);
    grp.rotation.set(
      spec.baseRot[0] + off.rotX,
      spec.baseRot[1] + Math.sin(t * 0.4 + spec.phase) * 0.08,
      spec.baseRot[2] + breezeZ + off.rotZ,
    );
  });

  return (
    <group ref={groupRef} scale={targetScale}>
      <primitive object={normalized} />
    </group>
  );
}

export function HeroBotanicalLayer({
  layer,
  pointerRef,
}: {
  layer: 'back' | 'front';
  pointerRef: React.MutableRefObject<{ x: number; y: number; active: boolean }>;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const inView = useInView(containerRef);
  const reduced = useReducedMotionOrLowPower();
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const specs = useMemo(() => {
    const list = layer === 'back' ? BACK_HERBS : FRONT_HERBS;
    return isMobile ? list.filter((s) => s.mobile) : list;
  }, [layer, isMobile]);

  if (reduced) return null;

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 ${layer === 'front' ? 'z-[12]' : 'z-[2]'}`}
    >
      <CanvasErrorBoundary fallback={null}>
        <Canvas
          dpr={isMobile ? [1, 1.15] : [1, 1.5]}
          frameloop={inView ? 'always' : 'never'}
          camera={{ position: [0, 0, 6.2], fov: 40 }}
          gl={{ antialias: !isMobile, alpha: true, powerPreference: 'high-performance' }}
        >
          <FastStudioLights />
          <Suspense fallback={null}>
            {specs.map((spec, idx) => {
              const activeUrl = isMobile && spec.mobileUrl ? spec.mobileUrl : spec.url;
              return (
                <ScatterHerb
                  key={`${layer}-${activeUrl}-${idx}`}
                  spec={spec}
                  pointerRef={pointerRef}
                  isMobile={isMobile}
                />
              );
            })}
          </Suspense>
        </Canvas>
      </CanvasErrorBoundary>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Complete Self-Contained Hero Section                                       */
/* -------------------------------------------------------------------------- */

export const HeroSection: React.FC = () => {
  const heroPointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  return (
    <section
      onPointerMove={(e) => {
        if (e.pointerType === 'touch') return;
        const rect = e.currentTarget.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        heroPointerRef.current = {
          x: ((e.clientX - rect.left) / rect.width) * 2 - 1,
          y: -(((e.clientY - rect.top) / rect.height) * 2 - 1),
          active: true,
        };
      }}
      onPointerLeave={() => {
        heroPointerRef.current.active = false;
      }}
      style={{
        background: 'linear-gradient(180deg, #090610 0%, #241332 50%, #08050E 100%)',
      }}
      className="relative min-h-[100svh] text-[#FFFFFF] pt-28 pb-24 px-4 sm:px-6 flex items-center justify-center overflow-hidden"
    >
      {/* Atmospheric Radial Sky & Botanical Horizon Glow */}
      <div
        aria-hidden="true"
        style={{
          background:
            'radial-gradient(ellipse at 50% 38%, rgba(212,175,55,0.16), transparent 58%), radial-gradient(ellipse at 50% 100%, rgba(67,104,72,0.42), transparent 55%), radial-gradient(circle at 15% 85%, rgba(185,165,202,0.14), transparent 48%)',
        }}
        className="pointer-events-none absolute inset-0"
      />

      {/* Back 3D Botanical Layer (behind headline) */}
      <HeroBotanicalLayer layer="back" pointerRef={heroPointerRef} />

      {/* Centered Editorial Headline & CTAs */}
      <div className="max-w-4xl mx-auto w-full text-center space-y-5 sm:space-y-6 relative z-[20] px-2">
        <p className="font-nav text-xs tracking-[0.08em] text-[#E7D3A1] font-medium">
          Rooted in Ayurveda · Refined for today
        </p>
        <h1 className="font-editorial text-4xl sm:text-6xl xl:text-[78px] leading-[1.04] font-medium text-[#FFFFFF] [text-shadow:0_10px_30px_rgba(15,7,22,0.55)]">
          Nature&apos;s <span className="text-[#D4AF37]">Wisdom.</span>
          <br />
          Modern Wellness.
        </h1>
        <p className="font-body text-sm sm:text-lg text-[#E2DFEB] max-w-2xl mx-auto leading-relaxed">
          Thoughtfully developed Ayurvedic herbal formulations, guided by knowledge, quality and
          personalised care.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 pt-2">
          <MagneticButton href="/shop" variant="gold-solid">
            <span>Explore Our Formulations</span>
            <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
          </MagneticButton>
          <MagneticButton href="/consultations" variant="secondary">
            <span>Book a Consultation</span>
          </MagneticButton>
        </div>
      </div>

      {/* Front 3D Botanical Layer (scatters away from cursor) */}
      <HeroBotanicalLayer layer="front" pointerRef={heroPointerRef} />

      {/* Soft Organic Ground Horizon Fade */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-28 sm:h-36 z-20 bg-gradient-to-t from-[#030305] via-[#0B0612]/75 to-transparent"
      />

      {/* Quiet Scroll Indicator (hidden on mobile where dock sits) */}
      <div className="hidden md:flex absolute bottom-6 left-1/2 -translate-x-1/2 z-30 flex-col items-center gap-2 text-[#E7D3A1]/85">
        <span className="text-xs tracking-[0.12em] font-medium">
          Scroll to explore
        </span>
        <div className="w-px h-5 bg-gradient-to-b from-[#D4AF37] to-transparent" />
      </div>
    </section>
  );
};

export default HeroSection;
