import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RotateCcw } from 'lucide-react';
import type { MuscleId } from '../types';
import { MUSCLE_MAP } from '../data/muscles';
import {
  buildBodyModel,
  COLOR_HOVER,
  COLOR_PRIMARY,
  COLOR_STABILIZER,
  COLOR_SYNERGIST,
  type BodyModelHandle,
} from '../three/buildBodyModel';
import { BodyMap2D } from './BodyMap2D';

interface BodyMap3DProps {
  selectedMuscle?: MuscleId | null;
  primaryMuscles?: MuscleId[];
  synergistMuscles?: MuscleId[];
  stabilizerMuscles?: MuscleId[];
  onSelectMuscle?: (id: MuscleId | null) => void;
  exerciseCounts?: Record<string, number>;
  compact?: boolean;
  defaultView?: 'front' | 'back' | 'left' | 'right';
}

type CameraPreset = 'front' | 'back' | 'left' | 'right';

const CAMERA_PRESETS: Record<CameraPreset, THREE.Vector3> = {
  front: new THREE.Vector3(0, 1.02, 3.05),
  back: new THREE.Vector3(0, 1.02, -3.05),
  left: new THREE.Vector3(-3.05, 1.02, 0.01),
  right: new THREE.Vector3(3.05, 1.02, 0.01),
};

function hasWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return !!(
      window.WebGLRenderingContext &&
      (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    );
  } catch {
    return false;
  }
}

export function BodyMap3D({
  selectedMuscle = null,
  primaryMuscles = [],
  synergistMuscles = [],
  stabilizerMuscles = [],
  onSelectMuscle,
  exerciseCounts,
  compact = false,
  defaultView = 'front',
}: BodyMap3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const handleRef = useRef<BodyModelHandle | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const targetCamPosRef = useRef<THREE.Vector3 | null>(null);
  const onSelectRef = useRef(onSelectMuscle);
  onSelectRef.current = onSelectMuscle;

  const [hoveredMuscle, setHoveredMuscle] = useState<MuscleId | null>(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  const [activePreset, setActivePreset] = useState<CameraPreset>(defaultView);
  const [viewMode, setViewMode] = useState<'3d' | '2d'>(() => (hasWebGL() ? '3d' : '2d'));
  const hoveredRef = useRef<MuscleId | null>(null);

  // Sync muscle coloring whenever selection/highlights/hover change
  const applyColors = (hoverId: MuscleId | null) => {
    const handle = handleRef.current;
    if (!handle) return;
    const primarySet = new Set<MuscleId>(primaryMuscles);
    if (selectedMuscle) primarySet.add(selectedMuscle);
    const synSet = new Set<MuscleId>(synergistMuscles);
    const stabSet = new Set<MuscleId>(stabilizerMuscles);

    for (const id of Object.keys(handle.muscleMaterials) as MuscleId[]) {
      const mat = handle.muscleMaterials[id];
      if (id === hoverId && !primarySet.has(id)) {
        mat.color.setHex(COLOR_HOVER);
        mat.emissive.setHex(0x4a100a);
        mat.emissiveIntensity = 0.28;
        mat.roughness = 0.36;
      } else if (primarySet.has(id)) {
        mat.color.setHex(COLOR_PRIMARY);
        mat.emissive.setHex(0x52110b);
        mat.emissiveIntensity = id === hoverId ? 0.42 : 0.24;
        mat.roughness = 0.34;
      } else if (synSet.has(id)) {
        mat.color.setHex(COLOR_SYNERGIST);
        mat.emissive.setHex(0x0c2438);
        mat.emissiveIntensity = 0.16;
        mat.roughness = 0.4;
      } else if (stabSet.has(id)) {
        mat.color.setHex(COLOR_STABILIZER);
        mat.emissive.setHex(0x3a2006);
        mat.emissiveIntensity = 0.12;
        mat.roughness = 0.44;
      } else {
        mat.color.setHex(0xd2cdc3);
        mat.emissive.setHex(0x000000);
        mat.emissiveIntensity = 0;
        mat.roughness = 0.48;
      }
    }
  };

  useEffect(() => {
    applyColors(hoveredRef.current);
  }, [selectedMuscle, primaryMuscles, synergistMuscles, stabilizerMuscles, viewMode]);

  // Smoothly pan camera to preset
  const jumpToPreset = (preset: CameraPreset) => {
    setActivePreset(preset);
    if (viewMode === '3d') {
      const base = CAMERA_PRESETS[preset].clone();
      if (compact) base.multiplyScalar(1.06);
      targetCamPosRef.current = base;
    }
  };

  useEffect(() => {
    if (viewMode !== '3d') return;
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();

    const width = container.clientWidth || 400;
    const height = container.clientHeight || (compact ? 360 : 580);

    const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 25);
    const startPos = CAMERA_PRESETS[defaultView].clone();
    if (compact) startPos.multiplyScalar(1.06);
    camera.position.copy(startPos);
    cameraRef.current = camera;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      setViewMode('2d');
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.target.set(0, 0.90, 0);
    controls.minDistance = 1.6;
    controls.maxDistance = 4.6;
    controls.minPolarAngle = Math.PI * 0.14;
    controls.maxPolarAngle = Math.PI * 0.56;
    controls.addEventListener('start', () => {
      targetCamPosRef.current = null;
    });
    controls.update();
    controlsRef.current = controls;

    // 3-point Museum Studio Lighting
    const hemi = new THREE.HemisphereLight(0xfcfbf7, 0xd8d2c6, 1.05);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfffaf0, 1.45);
    keyLight.position.set(2.4, 3.6, 2.8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 10;
    keyLight.shadow.camera.left = -1.2;
    keyLight.shadow.camera.right = 1.2;
    keyLight.shadow.camera.top = 2.2;
    keyLight.shadow.camera.bottom = -0.4;
    keyLight.shadow.bias = -0.0006;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xd9e6f2, 0.95);
    rimLight.position.set(-2.5, 2.2, -2.4);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xfaf3eb, 0.5);
    fillLight.position.set(-2.2, 1.1, 1.6);
    scene.add(fillLight);

    // Sculpted Architectural Studio Plinth Disc + calibration degree ring
    const plinthGeom = new THREE.CylinderGeometry(0.68, 0.72, 0.04, 64);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0xe3dfd6,
      roughness: 0.78,
      metalness: 0.02,
    });
    const plinth = new THREE.Mesh(plinthGeom, plinthMat);
    plinth.position.y = -0.021;
    plinth.receiveShadow = true;
    scene.add(plinth);

    const ringGeom = new THREE.RingGeometry(0.61, 0.625, 64);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xc5bfb3, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(ringGeom, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.001;
    scene.add(ring);

    const innerRingGeom = new THREE.RingGeometry(0.36, 0.368, 48);
    const innerRing = new THREE.Mesh(innerRingGeom, ringMat);
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = 0.001;
    scene.add(innerRing);

    // Build Sculpted Anatomical Figure
    const bodyHandle = buildBodyModel();
    handleRef.current = bodyHandle;
    scene.add(bodyHandle.group);
    applyColors(null);

    // Pointer Raycasting (distinguish clean click from orbit drag)
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const getHitMuscle = (e: PointerEvent): MuscleId | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(bodyHandle.muscleMeshes, false);
      if (hits.length > 0) {
        return (hits[0].object.userData.muscleId as MuscleId) ?? null;
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      const id = getHitMuscle(e);
      if (id !== hoveredRef.current) {
        hoveredRef.current = id;
        setHoveredMuscle(id);
        applyColors(id);
        renderer.domElement.style.cursor = id ? 'pointer' : 'grab';
      }
      if (id) {
        setTooltipPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
      }
    };

    const onPointerLeave = () => {
      hoveredRef.current = null;
      setHoveredMuscle(null);
      applyColors(null);
    };

    const onPointerUp = (e: PointerEvent) => {
      const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (moved > 6) return; // Was an orbit drag
      const id = getHitMuscle(e);
      if (id && onSelectRef.current) {
        onSelectRef.current(id);
      }
    };

    const dom = renderer.domElement;
    dom.style.cursor = 'grab';
    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerleave', onPointerLeave);
    dom.addEventListener('pointerup', onPointerUp);

    // Resize observer
    const ro = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth || 360;
      const h = container.clientHeight || (compact ? 360 : 580);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    // Render loop
    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      if (targetCamPosRef.current) {
        camera.position.lerp(targetCamPosRef.current, 0.14);
        if (camera.position.distanceTo(targetCamPosRef.current) < 0.015) {
          camera.position.copy(targetCamPosRef.current);
          targetCamPosRef.current = null;
        }
      }
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerleave', onPointerLeave);
      dom.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      bodyHandle.dispose();
      plinthGeom.dispose();
      plinthMat.dispose();
      ringGeom.dispose();
      innerRingGeom.dispose();
      ringMat.dispose();
      renderer.dispose();
      handleRef.current = null;
    };
  }, [viewMode, compact, defaultView]);

  const hoveredInfo = hoveredMuscle ? MUSCLE_MAP[hoveredMuscle] : null;
  const heightClass = compact ? 'h-[360px]' : 'h-[520px] lg:h-[600px]';

  return (
    <div className="relative flex flex-col overflow-hidden rounded-2xl border border-[#E4E1DA] bg-[radial-gradient(circle_at_50%_38%,#F4F2ED_0%,#E7E4DC_100%)]">
      {/* Top toolbar inside viewport */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between p-3.5">
        <div className="pointer-events-auto inline-flex items-center gap-1 rounded-full border border-[#D8D4CB] bg-white/85 p-1 backdrop-blur-sm">
          {(['front', 'back', 'left', 'right'] as CameraPreset[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => jumpToPreset(p)}
              className={`rounded-full px-2.5 py-1 text-[11px] font-medium capitalize tracking-wide transition ${
                activePreset === p
                  ? 'bg-[#141413] text-white'
                  : 'text-[#5B5852] hover:text-[#141413]'
              }`}
            >
              {p}
            </button>
          ))}
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setViewMode(viewMode === '3d' ? '2d' : '3d')}
            className="rounded-full border border-[#D8D4CB] bg-white/85 px-3 py-1.5 text-[11px] font-semibold tracking-wide text-[#141413] backdrop-blur-sm transition hover:bg-white"
            title="Switch between interactive 3D atlas and 2D flat map"
          >
            {viewMode === '3d' ? '2D Map' : '3D Atlas'}
          </button>
          {viewMode === '3d' && (
            <button
              type="button"
              onClick={() => jumpToPreset('front')}
              className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#D8D4CB] bg-white/85 text-[#5B5852] backdrop-blur-sm transition hover:bg-white hover:text-[#141413]"
              title="Reset camera angle"
              aria-label="Reset camera angle"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Viewport */}
      {viewMode === '3d' ? (
        <div ref={containerRef} className={`relative w-full ${heightClass} touch-none select-none`} />
      ) : (
        <div className={`relative flex w-full items-center justify-center p-6 pt-14 ${heightClass}`}>
          <BodyMap2D
            selectedMuscle={selectedMuscle}
            primaryMuscles={primaryMuscles}
            synergistMuscles={synergistMuscles}
            stabilizerMuscles={stabilizerMuscles}
            onSelectMuscle={onSelectMuscle}
            side={activePreset === 'back' ? 'back' : 'front'}
          />
        </div>
      )}

      {/* Hover Tooltip */}
      {viewMode === '3d' && hoveredInfo && (
        <div
          className="pointer-events-none absolute z-20 rounded-xl border border-[#141413]/15 bg-[#141413]/92 px-3 py-2 text-white shadow-lg backdrop-blur-sm"
          style={{
            left: Math.min(tooltipPos.x + 16, 220),
            top: Math.max(52, tooltipPos.y - 12),
          }}
        >
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[#E04D3E]" />
            <span className="font-display text-xs font-semibold tracking-tight">
              {hoveredInfo.name}
            </span>
          </div>
          <div className="mt-0.5 text-[10px] text-[#CFCBC1]">{hoveredInfo.scientificName}</div>
          {exerciseCounts && (
            <div className="mt-1 font-mono-num text-[10px] font-medium text-[#FCECE9]">
              {exerciseCounts[hoveredInfo.id] ?? 0} demos · Click to filter
            </div>
          )}
        </div>
      )}

      {/* Bottom Legend + Drag hint */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-wrap items-center justify-between gap-2 px-4 py-3">
        <div className="flex items-center gap-3 rounded-full border border-[#D8D4CB]/80 bg-white/80 px-3 py-1 text-[11px] font-medium text-[#5B5852] backdrop-blur-sm">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#C83223]" />
            Primary
          </span>
          {(synergistMuscles.length > 0 || !compact) && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#2C5F8A]" />
              Synergist
            </span>
          )}
          {stabilizerMuscles.length > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#B56A15]" />
              Stabilizer
            </span>
          )}
        </div>

        {!compact && viewMode === '3d' && (
          <span className="rounded-full bg-white/70 px-2.5 py-1 text-[11px] text-[#6B6760] backdrop-blur-sm">
            Drag to rotate · Scroll to zoom · Click muscle
          </span>
        )}
      </div>
    </div>
  );
}
