import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Eye, Layers, Grid3X3, Volume2, VolumeX, MousePointerClick, RotateCcw } from 'lucide-react';
import { FidgetConfig, KeySlotPosition, ValidationReport, ViewMode } from '../types/fidget';
import { BuiltKeycap } from '../geometry/keycapBuilder';
import { buildSwitchPreviewGroup } from '../geometry/switchPreviewBuilder';
import { playSwitchClickSound } from '../utils/clickSound';

interface Viewport3DProps {
  config: FidgetConfig;
  slots: KeySlotPosition[];
  baseGeometry: THREE.BufferGeometry | null;
  keycaps: BuiltKeycap[];
  selectedKeyIndex: number;
  onSelectKey: (index: number) => void;
  viewMode: ViewMode;
  onChangeViewMode: (mode: ViewMode) => void;
  showSwitches: boolean;
  onToggleSwitches: () => void;
  validation: ValidationReport | null;
  isBuilding: boolean;
}

export const Viewport3D: React.FC<Viewport3DProps> = ({
  config,
  slots,
  baseGeometry,
  keycaps,
  selectedKeyIndex,
  onSelectKey,
  viewMode,
  onChangeViewMode,
  showSwitches,
  onToggleSwitches,
  validation,
  isBuilding,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [testPressMode, setTestPressMode] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  // Refs for mutable animation & interaction state without re-initializing WebGL
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const modelGroupRef = useRef<THREE.Group | null>(null);
  const keycapMeshesRef = useRef<THREE.Mesh[]>([]);
  const switchStemsRef = useRef<THREE.Group[]>([]);
  const pressOffsetsRef = useRef<number[]>([]);
  const pressTargetRef = useRef<number[]>([]);
  const selectionRingRef = useRef<THREE.Mesh | null>(null);

  const selectedRef = useRef(selectedKeyIndex);
  selectedRef.current = selectedKeyIndex;
  const testPressRef = useRef(testPressMode);
  testPressRef.current = testPressMode;
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;
  const acousticRef = useRef(config.acousticProfile);
  acousticRef.current = config.acousticProfile;
  const onSelectRef = useRef(onSelectKey);
  onSelectRef.current = onSelectKey;

  const setCameraPreset = (preset: 'iso' | 'top' | 'underside') => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    ctrl.target.set(0, 8, 0);
    if (preset === 'iso') {
      cam.position.set(58, 62, 74);
    } else if (preset === 'top') {
      cam.position.set(0, 105, 8);
    } else {
      ctrl.target.set(0, viewMode === 'exploded' ? 28 : 4, 0);
      cam.position.set(35, -45, 55);
    }
    ctrl.update();
  };

  // Initialize Three.js WebGLRenderer, Scene, Camera, Lighting, Controls
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(
      38,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.5,
      1000
    );
    camera.position.set(58, 62, 74);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(0, 8, 0);
    controls.minDistance = 25;
    controls.maxDistance = 280;
    controls.update();
    controlsRef.current = controls;

    // Studio Lighting
    const hemi = new THREE.HemisphereLight('#e2e8f0', '#1e293b', 0.95);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#fff8ed', 2.0);
    keyLight.position.set(55, 95, 65);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 10;
    keyLight.shadow.camera.far = 260;
    const d = 110;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#93c5fd', 0.7);
    fillLight.position.set(-70, 45, -50);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight('#c4b5fd', 0.55);
    rimLight.position.set(0, -35, -80);
    scene.add(rimLight);

    // Subtle studio floor + grid
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(400, 400),
      new THREE.ShadowMaterial({ opacity: 0.35 })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -0.05;
    shadowPlane.receiveShadow = true;
    scene.add(shadowPlane);

    const grid = new THREE.GridHelper(220, 22, '#334155', '#1e293b');
    grid.position.y = -0.04;
    scene.add(grid);

    const modelGroup = new THREE.Group();
    scene.add(modelGroup);
    modelGroupRef.current = modelGroup;

    // Selection indicator ring
    const ringGeo = new THREE.RingGeometry(10.0, 11.1, 32);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#6366f1',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.visible = false;
    scene.add(ring);
    selectionRingRef.current = ring;

    // Raycaster for direct WYSIWYG keycap click & hover
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const getHitKeyIndex = (clientX: number, clientY: number): number | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(keycapMeshesRef.current, false);
      if (hits.length > 0) {
        const idx = hits[0].object.userData.keyIndex;
        if (typeof idx === 'number') return idx;
      }
      return null;
    };

    const handlePointerMove = (e: PointerEvent) => {
      const idx = getHitKeyIndex(e.clientX, e.clientY);
      setHoveredIndex(idx);
      renderer.domElement.style.cursor = idx !== null ? 'pointer' : 'grab';
    };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = (e: PointerEvent) => {
      const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (moved > 5) return; // user was orbiting camera
      const idx = getHitKeyIndex(e.clientX, e.clientY);
      if (idx !== null) {
        onSelectRef.current(idx);
        if (testPressRef.current || e.shiftKey) {
          pressTargetRef.current[idx] = 4.0;
          if (soundRef.current) playSwitchClickSound(true, acousticRef.current);
          setTimeout(() => {
            pressTargetRef.current[idx] = 0;
            if (soundRef.current) playSwitchClickSound(false, acousticRef.current);
          }, 130);
        }
      }
    };

    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    // Spacebar triggers test press on selected key
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.code === 'Space' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        const idx = selectedRef.current;
        if (idx >= 0 && idx < pressTargetRef.current.length) {
          pressTargetRef.current[idx] = 4.0;
          if (soundRef.current) playSwitchClickSound(true, acousticRef.current);
        }
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        const idx = selectedRef.current;
        if (idx >= 0 && idx < pressTargetRef.current.length) {
          pressTargetRef.current[idx] = 0;
          if (soundRef.current) playSwitchClickSound(false, acousticRef.current);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      controls.update();

      // Animate keycap & switch stem travel smoothly
      for (let i = 0; i < keycapMeshesRef.current.length; i++) {
        const target = pressTargetRef.current[i] ?? 0;
        const curr = pressOffsetsRef.current[i] ?? 0;
        const next = curr + (target - curr) * 0.35;
        pressOffsetsRef.current[i] = next;

        const mesh = keycapMeshesRef.current[i];
        if (mesh && typeof mesh.userData.restY === 'number') {
          mesh.position.y = mesh.userData.restY - next;
        }
        const stem = switchStemsRef.current[i];
        if (stem) {
          stem.position.y = -next;
        }
      }

      // Position selection ring around selected keycap at top of bezel/skirt
      const selMesh = keycapMeshesRef.current[selectedRef.current];
      if (selMesh && selectionRingRef.current) {
        selectionRingRef.current.visible = true;
        selectionRingRef.current.position.set(
          selMesh.position.x,
          Math.max(0.15, selMesh.position.y + 1.2),
          selMesh.position.z
        );
      } else if (selectionRingRef.current) {
        selectionRingRef.current.visible = false;
      }

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      controls.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Update 3D scene meshes whenever geometry, colors, or viewMode changes
  useEffect(() => {
    const group = modelGroupRef.current;
    if (!group || !baseGeometry) return;

    // Clear previous meshes (note: baseGeometry and keycap geometries are owned by parent useMemo)
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
    }
    keycapMeshesRef.current = [];
    switchStemsRef.current = [];
    pressOffsetsRef.current = new Array(slots.length).fill(0);
    pressTargetRef.current = new Array(slots.length).fill(0);

    const baseMat = new THREE.MeshStandardMaterial({
      color: config.baseColor,
      roughness: 0.5,
      metalness: 0.08,
    });
    const baseMesh = new THREE.Mesh(baseGeometry, baseMat);
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;

    if (viewMode === 'print-bed') {
      // Base prints cleanly right-side up (Y=0 flat on build plate via 45-deg internal chamfers)
      baseMesh.updateMatrixWorld();
      const box = new THREE.Box3().setFromObject(baseMesh);
      const size = new THREE.Vector3();
      box.getSize(size);
      baseMesh.position.y = -box.min.y;
      baseMesh.position.z = -size.z / 2 - 8;
      group.add(baseMesh);

      // Arrange all keycaps upright in a clean print-bed row in front of the base
      const cols = Math.min(slots.length, 5);
      const spacing = 22;
      keycaps.forEach((cap, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const rowCount = i >= cols ? slots.length - cols : cols;
        const x = (col - (rowCount - 1) / 2) * spacing;
        const z = 14 + row * spacing;

        const capMesh = new THREE.Mesh(cap.geometry, cap.materials);
        capMesh.position.set(x, 0, z);
        capMesh.userData = { keyIndex: i, restY: 0 };
        capMesh.castShadow = true;
        capMesh.receiveShadow = true;
        group.add(capMesh);
        keycapMeshesRef.current.push(capMesh);
      });
    } else {
      group.add(baseMesh);

      const plateTopY = config.baseHeight;
      const switchLift = viewMode === 'exploded' ? 22 : 0;
      const keycapRestY =
        viewMode === 'exploded' ? plateTopY + 46 : plateTopY + 7.6;

      slots.forEach((slot, i) => {
        if (showSwitches) {
          const sw = buildSwitchPreviewGroup(config.keys[i]?.color ?? '#e05a47');
          sw.root.position.set(slot.x, plateTopY + switchLift, slot.y);
          group.add(sw.root);
          switchStemsRef.current.push(sw.stemGroup);
        }

        const cap = keycaps[i];
        if (cap) {
          const capMesh = new THREE.Mesh(cap.geometry, cap.materials);
          capMesh.position.set(slot.x, keycapRestY, slot.y);
          capMesh.userData = { keyIndex: i, restY: keycapRestY };
          capMesh.castShadow = true;
          capMesh.receiveShadow = true;
          group.add(capMesh);
          keycapMeshesRef.current.push(capMesh);
        }
      });
    }

    return () => {
      baseMat.dispose();
    };
  }, [baseGeometry, keycaps, slots, config.baseColor, config.baseHeight, config.keys, viewMode, showSwitches]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[radial-gradient(ellipse_at_top,_#171e2e_0%,_#0b0e14_70%)]">
      {/* WebGL Mount */}
      <div ref={containerRef} className="h-full w-full" />

      {/* Top Floating WYSIWYG View Mode Bar */}
      <div className="pointer-events-none absolute top-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto flex items-center gap-1 rounded-xl border border-slate-800/80 bg-slate-900/85 p-1 backdrop-blur-md shadow-xl">
          <button
            type="button"
            onClick={() => onChangeViewMode('assembled')}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              viewMode === 'assembled'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            Assembled
          </button>
          <button
            type="button"
            onClick={() => onChangeViewMode('exploded')}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              viewMode === 'exploded'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            Exploded Stem
          </button>
          <button
            type="button"
            onClick={() => onChangeViewMode('print-bed')}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              viewMode === 'print-bed'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <Grid3X3 className="h-3.5 w-3.5" />
            Print Bed
          </button>
        </div>

        {/* Right Interactive Controls */}
        <div className="pointer-events-auto flex items-center gap-1.5 rounded-xl border border-slate-800/80 bg-slate-900/85 p-1 backdrop-blur-md shadow-xl">
          <button
            type="button"
            onClick={() => setTestPressMode((v) => !v)}
            title="Click keys in 3D or press Spacebar to test switch travel"
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
              testPressMode
                ? 'bg-emerald-600/90 text-white'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <MousePointerClick className="h-3.5 w-3.5" />
            {testPressMode ? 'Click-Test On' : 'Click-Test'}
          </button>

          <button
            type="button"
            onClick={onToggleSwitches}
            disabled={viewMode === 'print-bed'}
            className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
              showSwitches && viewMode !== 'print-bed'
                ? 'bg-slate-700 text-slate-100'
                : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200 disabled:opacity-40'
            }`}
          >
            MX Switches
          </button>

          <button
            type="button"
            onClick={() => setSoundEnabled((s) => !s)}
            title={soundEnabled ? 'Mute click sound' : 'Enable click sound'}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
          </button>

          <div className="h-4 w-px bg-slate-800" />

          <button
            type="button"
            onClick={() => setCameraPreset('iso')}
            className="rounded-lg px-2 py-1 text-[11px] font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            Iso
          </button>
          <button
            type="button"
            onClick={() => setCameraPreset('top')}
            className="rounded-lg px-2 py-1 text-[11px] font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            Top
          </button>
          <button
            type="button"
            onClick={() => setCameraPreset('underside')}
            title="Inspect Cherry MX + cross stem & switch pocket"
            className="rounded-lg px-2 py-1 text-[11px] font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            Underside
          </button>
          <button
            type="button"
            onClick={() => setCameraPreset('iso')}
            title="Reset camera"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Bottom-Left Live Engineering Spec & Manifold Status */}
      <div className="pointer-events-none absolute bottom-4 left-4 flex flex-col gap-1.5">
        <div className="flex items-center gap-2 rounded-xl border border-slate-800/80 bg-slate-900/85 px-3 py-2 text-xs backdrop-blur-md">
          {isBuilding ? (
            <span className="flex items-center gap-1.5 text-amber-400 font-medium">
              <span className="h-2 w-2 animate-pulse rounded-full bg-amber-400" />
              Rebuilding 3D CAD...
            </span>
          ) : validation?.isManifold ? (
            <span className="flex items-center gap-1.5 text-emerald-400 font-medium">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              Watertight Manifold STL
            </span>
          ) : (
            <span className="text-slate-400">Ready</span>
          )}

          {validation && (
            <>
              <span className="text-slate-700">•</span>
              <span className="font-mono-tech text-slate-300">
                {validation.boundingBoxMm.x} × {validation.boundingBoxMm.z} × {validation.boundingBoxMm.y} mm
              </span>
              <span className="text-slate-700">•</span>
              <span className="font-mono-tech text-slate-400">
                MX {(14.0 + config.switchTolerance).toFixed(2)}mm cutout
              </span>
            </>
          )}
        </div>
        <div className="px-1 text-[11px] text-slate-400">
          {hoveredIndex !== null
            ? `Click to select Key #${hoveredIndex + 1} • Shift+Click or Spacebar to press`
            : 'Drag to orbit • Scroll to zoom • Click any keycap to edit directly'}
        </div>
      </div>
    </div>
  );
};
