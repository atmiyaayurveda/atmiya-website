import React, { Component, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import type { HerbSpecimen } from '../types.ts';
import { BotanicalSpecimenPlate } from './BotanicalArt.tsx';

class StageErrorBoundary extends Component<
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

function NormalizedShowcaseMesh({ url }: { url: string }) {
  const { scene } = useGLTF(url);
  const groupRef = useRef<THREE.Group>(null);

  const normalized = useMemo(() => {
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
    const fitScale = 2.05 / maxDim;

    const wrapper = new THREE.Group();
    cloned.position.sub(center);
    wrapper.add(cloned);
    wrapper.scale.setScalar(fitScale);
    return wrapper;
  }, [scene]);

  useFrame((state, delta) => {
    const grp = groupRef.current;
    if (!grp) return;
    const t = state.clock.elapsedTime;
    grp.rotation.x = 0.22; // ~12% forward tilt toward viewer
    grp.rotation.y += delta * 0.35;
    grp.position.y = Math.sin(t * 1.1) * 0.06;
  });

  return (
    <group ref={groupRef} rotation={[0.22, Math.PI, 0]}>
      <primitive object={normalized} />
    </group>
  );
}

export const HerbShowcase3D: React.FC<{
  modelUrl: string;
  fallbackVariant: HerbSpecimen['visualVariant'];
  className?: string;
}> = ({ modelUrl, fallbackVariant, className = '' }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(true);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]) setInView(entries[0].isIntersecting);
      },
      { rootMargin: '120px' },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const fallback = (
    <BotanicalSpecimenPlate variant={fallbackVariant} className="w-full h-full min-h-[340px]" />
  );

  if (reduced) {
    return <div className={`w-full h-full ${className}`}>{fallback}</div>;
  }

  return (
    <div ref={containerRef} className={`relative w-full h-full ${className}`}>
      <StageErrorBoundary fallback={fallback}>
        <Canvas
          dpr={[1, 1.25]}
          frameloop={inView ? 'always' : 'never'}
          camera={{ position: [0, 0.08, 3.6], fov: 38 }}
          gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        >
          <ambientLight intensity={0.95} color="#ffffff" />
          <hemisphereLight args={['#fffaf2', '#4a2b46', 1.25]} />
          <directionalLight position={[4, 6, 5]} intensity={2.2} color="#ffffff" />
          <directionalLight position={[-4, 3, 2]} intensity={1.2} color="#fffaf0" />
          <directionalLight position={[0, -2, -4]} intensity={0.9} color="#e7d3a1" />
          <Suspense fallback={null}>
            <NormalizedShowcaseMesh key={modelUrl} url={modelUrl} />
          </Suspense>
          <OrbitControls
            key={modelUrl}
            enableZoom={false}
            enablePan={false}
            enableDamping={true}
            dampingFactor={0.08}
          />
        </Canvas>
      </StageErrorBoundary>
    </div>
  );
};
