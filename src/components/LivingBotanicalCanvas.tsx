import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

/**
 * Interactive 3D Botanical Canvas powered by Three.js.
 * Renders subtle warm rose-gold and deep plum botanical leaves that drift gently
 * with scroll progress and pointer parallax in warm ivory lighting.
 */
export const LivingBotanicalCanvas: React.FC<{
  mode?: 'hero' | 'ambient';
  className?: string;
}> = ({ mode = 'hero', className = '' }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || reducedMotion) return;

    const isLowPower =
      window.innerWidth < 768 ||
      (typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 4);

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: !isLowPower, powerPreference: 'low-power' });
    } catch {
      return;
    }

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isLowPower ? 1.25 : 1.75));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.z = 11;

    const ambientLight = new THREE.AmbientLight(0xfdeeda, 1.35);
    scene.add(ambientLight);

    const warmKeyLight = new THREE.DirectionalLight(0xe4aa91, 1.45);
    warmKeyLight.position.set(6, 8, 7);
    scene.add(warmKeyLight);

    const plumRimLight = new THREE.DirectionalLight(0xc82b52, 1.15);
    plumRimLight.position.set(-6, -4, 4);
    scene.add(plumRimLight);

    const leafShape = new THREE.Shape();
    leafShape.moveTo(0, -1.3);
    leafShape.bezierCurveTo(0.75, -0.7, 0.85, 0.45, 0, 1.35);
    leafShape.bezierCurveTo(-0.85, 0.45, -0.75, -0.7, 0, -1.3);

    const leafGeom = new THREE.ShapeGeometry(leafShape, isLowPower ? 10 : 18);
    const pos = leafGeom.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      pos.setZ(i, Math.sin(y * 1.4) * 0.18 - Math.abs(x) * 0.12);
    }
    leafGeom.computeVertexNormals();

    const materials = [
      new THREE.MeshStandardMaterial({
        color: 0xc82b52,
        roughness: 0.25,
        metalness: 0.22,
        transparent: true,
        opacity: mode === 'hero' ? 0.28 : 0.2,
        side: THREE.DoubleSide,
      }),
      new THREE.MeshStandardMaterial({
        color: 0xe4aa91,
        roughness: 0.2,
        metalness: 0.3,
        transparent: true,
        opacity: mode === 'hero' ? 0.28 : 0.2,
        side: THREE.DoubleSide,
      }),
      new THREE.MeshStandardMaterial({
        color: 0x9e4764,
        roughness: 0.32,
        metalness: 0.18,
        transparent: true,
        opacity: mode === 'hero' ? 0.24 : 0.18,
        side: THREE.DoubleSide,
      }),
    ];

    interface LeafNode {
      mesh: THREE.Mesh;
      baseY: number;
      baseX: number;
      speed: number;
      phase: number;
      rotSpeed: number;
    }

    const leaves: LeafNode[] = [];
    const leafCount = isLowPower ? 5 : mode === 'hero' ? 9 : 6;

    for (let i = 0; i < leafCount; i++) {
      const mesh = new THREE.Mesh(leafGeom, materials[i % materials.length]);
      const side = i % 2 === 0 ? -1 : 1;
      const baseX = side * (2.6 + (i % 4) * 1.35);
      const baseY = ((i / leafCount) - 0.5) * 7.5;
      const z = -1.5 - (i % 3) * 1.4;
      const scale = 0.55 + (i % 4) * 0.22;

      mesh.position.set(baseX, baseY, z);
      mesh.scale.setScalar(scale);
      mesh.rotation.set(i * 0.5, i * 0.8, i * 0.4);
      scene.add(mesh);

      leaves.push({
        mesh,
        baseX,
        baseY,
        speed: 0.24 + (i % 3) * 0.1,
        phase: i * 1.3,
        rotSpeed: (i % 2 === 0 ? 1 : -1) * (0.002 + (i % 3) * 0.0007),
      });
    }

    // Fine rose-gold mist particles
    const particleCount = isLowPower ? 24 : 56;
    const pGeom = new THREE.BufferGeometry();
    const pPositions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      pPositions[i * 3] = (Math.random() - 0.5) * 16;
      pPositions[i * 3 + 1] = (Math.random() - 0.5) * 10;
      pPositions[i * 3 + 2] = (Math.random() - 0.5) * 5;
    }
    pGeom.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0xe4aa91,
      size: 0.055,
      transparent: true,
      opacity: 0.36,
    });
    const particles = new THREE.Points(pGeom, pMat);
    scene.add(particles);

    let pointerX = 0;
    let pointerY = 0;
    let scrollRatio = 0;

    const onPointerMove = (e: PointerEvent) => {
      pointerX = (e.clientX / window.innerWidth - 0.5) * 0.5;
      pointerY = (e.clientY / window.innerHeight - 0.5) * 0.5;
    };
    const onScroll = () => {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      scrollRatio = Math.min(1, window.scrollY / maxScroll);
    };
    const onResize = () => {
      if (!container || !renderer) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);

    let rafId = 0;
    let clock = 0;
    const renderLoop = () => {
      clock += 0.014;
      leaves.forEach((node) => {
        node.mesh.rotation.y += node.rotSpeed;
        node.mesh.rotation.x = Math.sin(clock * node.speed + node.phase) * 0.24 + scrollRatio * 1.3;
        node.mesh.position.y =
          node.baseY + Math.sin(clock * node.speed + node.phase) * 0.35 + scrollRatio * 1.5;
        node.mesh.position.x = node.baseX + pointerX * 0.5;
      });
      particles.rotation.y = clock * 0.025 + pointerX * 0.18;
      particles.rotation.x = -pointerY * 0.14 + scrollRatio * 0.3;

      renderer?.render(scene, camera);
      rafId = requestAnimationFrame(renderLoop);
    };
    renderLoop();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      leafGeom.dispose();
      materials.forEach((m) => m.dispose());
      pGeom.dispose();
      pMat.dispose();
      renderer?.dispose();
      if (renderer?.domElement && renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [mode, reducedMotion]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    />
  );
};
