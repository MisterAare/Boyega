import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { VILLAGE_STOPS, VillageStop } from '../data/villageData';
import { buildVillageWorld, getTerrainHeight, STABLE_CAMP } from '../village/builders';
import { createVillageMaterials } from '../village/materials';

export interface SceneControlsHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  resetView: () => void;
  walkTo: (stopId: string) => void;
  returnToStable: () => void;
}

interface VillageSceneProps {
  activeStopId: string | null;
  walkingTargetId: string | null;
  onSelectStop: (stopId: string) => void;
  onArriveStop: (stopId: string) => void;
  onControlsReady: (handle: SceneControlsHandle) => void;
}

const DEFAULT_CAM_OFFSET = new THREE.Vector3(0, 21.8, 23.5);
const DEFAULT_TARGET = new THREE.Vector3(0, 0.4, -0.2);

function getResponsiveCamScale(w: number, h: number): number {
  const aspect = w / Math.max(1, h);
  if (w < 640) {
    return aspect < 0.65 ? 1.52 : 1.32;
  }
  if (w < 1024) {
    return aspect < 0.9 ? 1.24 : 1.12;
  }
  return 1.0;
}

function segmentNearPoint(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  px: number,
  pz: number,
): number {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq <= 0.0001) return Math.hypot(wx, wz);
  const t = THREE.MathUtils.clamp((wx * vx + wz * vz) / lenSq, 0, 1);
  return Math.hypot(px - (ax + t * vx), pz - (az + t * vz));
}

export function VillageScene({
  activeStopId,
  walkingTargetId,
  onSelectStop,
  onArriveStop,
  onControlsReady,
}: VillageSceneProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const labelElsRef = useRef<Record<string, HTMLButtonElement | null>>({});
  const [contextLost, setContextLost] = useState(false);

  const callbacksRef = useRef({ onSelectStop, onArriveStop, onControlsReady });
  callbacksRef.current = { onSelectStop, onArriveStop, onControlsReady };

  const activeIdRef = useRef<string | null>(activeStopId);
  activeIdRef.current = activeStopId;

  const walkingIdRef = useRef<string | null>(walkingTargetId);
  walkingIdRef.current = walkingTargetId;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let isSoftwareGl = false;
    try {
      const probeCanvas = document.createElement('canvas');
      const gl2 = probeCanvas.getContext('webgl2');
      if (gl2) {
        const dbg = gl2.getExtension('WEBGL_debug_renderer_info');
        if (dbg) {
          const r = String(gl2.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
          isSoftwareGl = /swiftshader|llvmpipe|software|mesa/i.test(r);
        }
      }
    } catch {
      isSoftwareGl = false;
    }

    const useShadows = !isSoftwareGl;
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setContextLost(true);
      return;
    }
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.shadowMap.enabled = useShadows;
    if (useShadows) {
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const skyColor = new THREE.Color(0x7ca936);
    scene.background = skyColor;
    scene.fog = new THREE.FogExp2(0x7ca936, 0.015);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.55;

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.5, 120);
    const initialScale = getResponsiveCamScale(width, height);
    camera.position.copy(DEFAULT_CAM_OFFSET).multiplyScalar(initialScale);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(DEFAULT_TARGET);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 10.5;
    controls.maxDistance = 42;
    controls.minPolarAngle = 0.45;
    controls.maxPolarAngle = 1.08;
    controls.panSpeed = 0.9;
    controls.rotateSpeed = 0.72;
    controls.mouseButtons = {
      LEFT: THREE.MOUSE.PAN,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.ROTATE,
    };
    controls.touches = {
      ONE: THREE.TOUCH.PAN,
      TWO: THREE.TOUCH.DOLLY_ROTATE,
    };
    controls.update();

    const hemiLight = new THREE.HemisphereLight(0xd9f2ff, 0x456b1d, 0.92);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff1d0, 2.25);
    sunLight.position.set(16, 24, 14);
    if (useShadows) {
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(2048, 2048);
      sunLight.shadow.camera.near = 2;
      sunLight.shadow.camera.far = 65;
      const d = 20;
      sunLight.shadow.camera.left = -d;
      sunLight.shadow.camera.right = d;
      sunLight.shadow.camera.top = d;
      sunLight.shadow.camera.bottom = -d;
      sunLight.shadow.bias = -0.0005;
      sunLight.shadow.normalBias = 0.025;
    }
    scene.add(sunLight);

    const mats = createVillageMaterials(renderer.capabilities.getMaxAnisotropy());
    const world = buildVillageWorld(scene, mats, useShadows);

    // Pre-allocated vectors for zero-GC updates
    const _proj = new THREE.Vector3();
    const _camDesiredTarget = new THREE.Vector3().copy(DEFAULT_TARGET);
    const _deltaTarget = new THREE.Vector3();
    const _raycaster = new THREE.Raycaster();
    const _pointer = new THREE.Vector2();
    const _fishPos = new THREE.Vector3();
    const _fishTan = new THREE.Vector3();

    const stopMap = new Map<string, VillageStop>(VILLAGE_STOPS.map((s) => [s.id, s]));
    const waypoints: THREE.Vector2[] = [];
    type ExplorerState =
      | 'camp_cooking'
      | 'walking_to_horse'
      | 'riding'
      | 'at_hut'
      | 'returning_to_stable'
      | 'walking_to_fire';
    let explorerState: ExplorerState = 'camp_cooking';
    let currentTargetId: string | null = null;
    let pendingStopId: string | null = null;
    let gallopPhase = 0;
    let walkPhase = 0;
    let cameraAutoGlide = false;
    let hoveredStopId: string | null = null;

    const fireYaw = Math.atan2(
      STABLE_CAMP.firePos[0] - STABLE_CAMP.seatPos[0],
      STABLE_CAMP.firePos[1] - STABLE_CAMP.seatPos[1],
    );

    const onControlStart = () => {
      cameraAutoGlide = false;
    };
    controls.addEventListener('start', onControlStart);

    const pushRideRoute = (
      fromX: number,
      fromZ: number,
      destX: number,
      destZ: number,
      avoidWell: boolean,
    ) => {
      if (avoidWell && segmentNearPoint(fromX, fromZ, destX, destZ, 0, 0) < 1.55) {
        const midX = (fromX + destX) * 0.5;
        const midZ = (fromZ + destZ) * 0.5;
        const dx = destX - fromX;
        const dz = destZ - fromZ;
        const len = Math.hypot(dx, dz) || 1;
        const sideSign = midX * dz - midZ * dx >= 0 ? 1 : -1;
        waypoints.push(
          new THREE.Vector2((-dz / len) * 2.25 * sideSign, (dx / len) * 2.25 * sideSign),
        );
      }
      waypoints.push(new THREE.Vector2(destX, destZ));
    };

    const frameStopCamera = (stop: VillageStop) => {
      const vw = container.clientWidth || window.innerWidth;
      if (vw < 640) {
        // Keep selected hut/castle clearly in upper half above mobile bottom sheet
        _camDesiredTarget.set(stop.position[0] * 0.58, 0.4, stop.position[1] * 0.58 + 3.1);
      } else if (vw < 1024) {
        // Tablet: clear horizontal shift away from side drawer
        _camDesiredTarget.set(stop.position[0] * 0.5 + 2.45, 0.4, stop.position[1] * 0.5);
      } else {
        // Desktop: generous clear framing left of drawer
        _camDesiredTarget.set(stop.position[0] * 0.48 + 3.2, 0.4, stop.position[1] * 0.48);
      }
      cameraAutoGlide = true;
    };

    const startRideTo = (stopId: string) => {
      const stop = stopMap.get(stopId);
      if (!stop) return;

      frameStopCamera(stop);

      if (explorerState === 'camp_cooking' || explorerState === 'walking_to_fire') {
        pendingStopId = stopId;
        currentTargetId = null;
        explorerState = 'walking_to_horse';
        world.manOnFoot.spoon.visible = false;
        world.manOnFoot.body.position.y = 0;
        return;
      }

      if (explorerState === 'walking_to_horse') {
        pendingStopId = stopId;
        return;
      }

      // Already mounted on horse ('riding' | 'at_hut' | 'returning_to_stable')
      pendingStopId = null;
      currentTargetId = stopId;
      world.rider.riderMounted.visible = true;
      world.manOnFoot.root.visible = false;

      waypoints.length = 0;
      pushRideRoute(
        world.rider.root.position.x,
        world.rider.root.position.z,
        stop.doorPosition[0],
        stop.doorPosition[1],
        !stop.isContactHub,
      );
      explorerState = 'riding';
    };

    const returnToStable = () => {
      currentTargetId = null;
      pendingStopId = null;

      if (explorerState === 'camp_cooking' || explorerState === 'walking_to_fire') {
        return;
      }

      if (explorerState === 'walking_to_horse') {
        explorerState = 'walking_to_fire';
        return;
      }

      // Currently mounted ('riding' | 'at_hut' | 'returning_to_stable')
      if (explorerState !== 'returning_to_stable') {
        waypoints.length = 0;
        pushRideRoute(
          world.rider.root.position.x,
          world.rider.root.position.z,
          STABLE_CAMP.mountPos[0],
          STABLE_CAMP.mountPos[1],
          true,
        );
        waypoints.push(new THREE.Vector2(STABLE_CAMP.stallPos[0], STABLE_CAMP.stallPos[1]));
        explorerState = 'returning_to_stable';
      }

      _camDesiredTarget.copy(DEFAULT_TARGET);
      cameraAutoGlide = true;
    };

    callbacksRef.current.onControlsReady({
      zoomIn: () => {
        cameraAutoGlide = false;
        const offset = camera.position.clone().sub(controls.target);
        offset.multiplyScalar(0.8);
        if (offset.length() >= controls.minDistance) {
          camera.position.copy(controls.target).add(offset);
          controls.update();
        }
      },
      zoomOut: () => {
        cameraAutoGlide = false;
        const offset = camera.position.clone().sub(controls.target);
        offset.multiplyScalar(1.24);
        if (offset.length() <= controls.maxDistance) {
          camera.position.copy(controls.target).add(offset);
          controls.update();
        }
      },
      resetView: () => {
        returnToStable();
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        const scale = getResponsiveCamScale(w, h);
        _camDesiredTarget.copy(DEFAULT_TARGET);
        controls.target.copy(DEFAULT_TARGET);
        camera.position.copy(DEFAULT_CAM_OFFSET).multiplyScalar(scale);
        cameraAutoGlide = false;
        controls.update();
      },
      walkTo: startRideTo,
      returnToStable,
    });

    let pointerDownPos = { x: 0, y: 0 };

    const getStopFromPointer = (clientX: number, clientY: number): string | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      _pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_pointer, camera);
      const hits = _raycaster.intersectObjects(world.interactiveMeshes, true);
      if (hits.length === 0) return null;
      return (hits[0].object.userData.stopId as string) || null;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const hitId = getStopFromPointer(e.clientX, e.clientY);
      if (hitId !== hoveredStopId) {
        hoveredStopId = hitId;
        renderer.domElement.style.cursor = hitId ? 'pointer' : 'grab';
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (moved > 8) return;
      const hitId = getStopFromPointer(e.clientX, e.clientY);
      if (hitId) {
        callbacksRef.current.onSelectStop(hitId);
      }
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(1, Math.floor(entry.contentRect.width));
      const h = Math.max(1, Math.floor(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    });
    ro.observe(container);

    let rafId = 0;
    let lastTime = performance.now();
    let disposed = false;

    const afterDraw = (fn: FrameRequestCallback) => {
      if (isSoftwareGl) {
        setTimeout(() => {
          if (!disposed) rafId = requestAnimationFrame(fn);
        }, 0);
      } else {
        rafId = requestAnimationFrame(fn);
      }
    };

    const isSafeAnimalSpot = (x: number, z: number) => {
      if (Math.hypot(x, z) < 2.2) return false;
      if (Math.hypot(x - -3.55, z - 0.15) < 2.65) return false;
      const streamZ = 11.1 - Math.max(0, x + 2) * 0.36;
      if (Math.abs(z - streamZ) < 1.8) return false;
      for (const s of VILLAGE_STOPS) {
        const minDist = s.architecture === 'castle' ? 3.45 : 2.25;
        if (Math.hypot(x - s.position[0], z - s.position[1]) < minDist) return false;
      }
      return true;
    };

    const tick = (now: number) => {
      if (disposed) return;
      const dt = Math.min((now - lastTime) / 1000, 0.08);
      lastTime = now;
      const elapsed = now * 0.001;

      // 1. Clamp pan bounds
      controls.target.x = THREE.MathUtils.clamp(controls.target.x, -11.5, 11.5);
      controls.target.z = THREE.MathUtils.clamp(controls.target.z, -10.5, 10.5);
      controls.target.y = THREE.MathUtils.clamp(controls.target.y, 0.2, 1.0);

      // 2. Gentle auto-camera glide when selecting a hut
      if (cameraAutoGlide) {
        const lerpAlpha = 1 - Math.exp(-3.6 * dt);
        _deltaTarget.copy(_camDesiredTarget).sub(controls.target).multiplyScalar(lerpAlpha);
        controls.target.add(_deltaTarget);
        camera.position.add(_deltaTarget);
        if (_camDesiredTarget.distanceTo(controls.target) < 0.03) {
          cameraAutoGlide = false;
        }
      }

      controls.update();

      // 3. Ambient village & nature animations
      const ambientRate = prefersReducedMotion ? 0.25 : 1.0;
      mats.windTime.value = elapsed * ambientRate;
      if (world.windmillBlades) {
        world.windmillBlades.rotation.z -= dt * 0.9 * ambientRate;
      }
      if (world.waterwheel) {
        world.waterwheel.rotation.x += dt * 1.15 * ambientRate;
      }
      if (mats.water.map) {
        mats.water.map.offset.x = (elapsed * 0.14 * ambientRate) % 1;
      }

      // Campfire & stew flicker
      world.campfire.flameOuter.scale.set(
        1 + Math.sin(elapsed * 11) * 0.08,
        0.92 + Math.sin(elapsed * 15) * 0.18,
        1 + Math.cos(elapsed * 12) * 0.08,
      );
      world.campfire.flameInner.scale.set(
        1 + Math.cos(elapsed * 14) * 0.09,
        0.9 + Math.cos(elapsed * 17) * 0.22,
        1 + Math.sin(elapsed * 13) * 0.09,
      );
      world.campfire.stewSurface.scale.setScalar(0.96 + Math.sin(elapsed * 5.2) * 0.04);
      if (world.campfire.fireLight) {
        world.campfire.fireLight.intensity =
          2.25 + Math.sin(elapsed * 13) * 0.35 + Math.cos(elapsed * 21) * 0.15;
      }

      // 4. Selection ring highlight
      const ringTargetId = walkingIdRef.current || activeIdRef.current || hoveredStopId;
      if (ringTargetId) {
        const st = stopMap.get(ringTargetId);
        if (st) {
          world.selectionRing.visible = true;
          world.selectionRing.position.set(st.position[0], 0.045, st.position[1]);
          const baseScale = st.architecture === 'castle' ? 1.48 : 1;
          const pulse = (1 + Math.sin(elapsed * 3.5) * 0.045) * baseScale;
          world.selectionRing.scale.set(pulse, pulse, 1);
        }
      } else {
        world.selectionRing.visible = false;
      }

      // 5. Explorer & Horse state machine (Camp cooking <-> Mount -> Ride <-> Return to stable -> Dismount & Cook)
      const rotateToward = (obj: THREE.Object3D, targetYaw: number, turnSpeed: number) => {
        let diff = targetYaw - obj.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        obj.rotation.y += diff * Math.min(1, dt * turnSpeed);
      };

      const animateHorseIdle = () => {
        const settle = Math.min(1, dt * 10);
        world.rider.frontLeftLeg.rotation.x *= 1 - settle;
        world.rider.frontRightLeg.rotation.x *= 1 - settle;
        world.rider.backLeftLeg.rotation.x *= 1 - settle;
        world.rider.backRightLeg.rotation.x *= 1 - settle;
        world.rider.horseBody.rotation.x *= 1 - settle;
        world.rider.horseBody.position.y = Math.sin(elapsed * 2.1) * 0.012;
        world.rider.neckPivot.rotation.x = Math.sin(elapsed * 1.4) * 0.06;
        world.rider.tailPivot.rotation.x = Math.sin(elapsed * 2.6) * 0.08;
        world.rider.riderMounted.rotation.x *= 1 - settle;
      };

      const stepManWalkToward = (tx: number, tz: number, speed: number): boolean => {
        const mx = world.manOnFoot.root.position.x;
        const mz = world.manOnFoot.root.position.z;
        const dx = tx - mx;
        const dz = tz - mz;
        const dist = Math.hypot(dx, dz);

        if (dist <= 0.14) {
          world.manOnFoot.root.position.x = tx;
          world.manOnFoot.root.position.z = tz;
          return true;
        }

        const step = Math.min(dist, speed * dt);
        world.manOnFoot.root.position.x += (dx / dist) * step;
        world.manOnFoot.root.position.z += (dz / dist) * step;
        rotateToward(world.manOnFoot.root, Math.atan2(dx, dz), 14);

        walkPhase += dt * 13.5;
        world.manOnFoot.body.position.y = Math.abs(Math.cos(walkPhase)) * 0.045;
        world.manOnFoot.leftLeg.rotation.x = Math.sin(walkPhase) * 0.56;
        world.manOnFoot.rightLeg.rotation.x = -Math.sin(walkPhase) * 0.56;
        world.manOnFoot.leftArm.rotation.x = -Math.sin(walkPhase) * 0.48;
        world.manOnFoot.rightArm.rotation.x = Math.sin(walkPhase) * 0.48;
        world.manOnFoot.rightArm.rotation.z = 0;
        world.manOnFoot.head.rotation.x *= 0.85;
        return false;
      };

      if (explorerState === 'camp_cooking') {
        world.manOnFoot.root.visible = true;
        world.manOnFoot.spoon.visible = true;
        world.rider.riderMounted.visible = false;
        rotateToward(world.manOnFoot.root, fireYaw, 10);
        rotateToward(world.rider.root, STABLE_CAMP.stallYaw, 8);
        animateHorseIdle();

        // Seated by campfire, stirring stew pot
        world.manOnFoot.body.position.y = -0.17;
        world.manOnFoot.leftLeg.rotation.x = -1.32;
        world.manOnFoot.rightLeg.rotation.x = -1.32;
        world.manOnFoot.leftArm.rotation.x = -0.32 + Math.sin(elapsed * 2.1) * 0.04;
        world.manOnFoot.rightArm.rotation.x = -1.12 + Math.sin(elapsed * 3.8) * 0.16;
        world.manOnFoot.rightArm.rotation.z = 0.14 + Math.cos(elapsed * 3.8) * 0.12;
        world.manOnFoot.head.rotation.x = 0.16 + Math.sin(elapsed * 1.9) * 0.05;
      } else if (explorerState === 'walking_to_horse') {
        animateHorseIdle();
        const arrivedHorse = stepManWalkToward(
          STABLE_CAMP.mountPos[0],
          STABLE_CAMP.mountPos[1],
          4.8,
        );
        if (arrivedHorse) {
          world.manOnFoot.root.visible = false;
          world.rider.riderMounted.visible = true;

          const destStop = pendingStopId ? stopMap.get(pendingStopId) : null;
          if (destStop) {
            currentTargetId = destStop.id;
            pendingStopId = null;
            waypoints.length = 0;
            // Step out of the open stable entrance first before galloping across clearing
            waypoints.push(new THREE.Vector2(STABLE_CAMP.mountPos[0], STABLE_CAMP.mountPos[1]));
            pushRideRoute(
              STABLE_CAMP.mountPos[0],
              STABLE_CAMP.mountPos[1],
              destStop.doorPosition[0],
              destStop.doorPosition[1],
              !destStop.isContactHub,
            );
            explorerState = 'riding';
          } else {
            world.manOnFoot.root.visible = true;
            world.rider.riderMounted.visible = false;
            explorerState = 'walking_to_fire';
          }
        }
      } else if (explorerState === 'walking_to_fire') {
        rotateToward(world.rider.root, STABLE_CAMP.stallYaw, 8);
        animateHorseIdle();
        const arrivedBench = stepManWalkToward(STABLE_CAMP.seatPos[0], STABLE_CAMP.seatPos[1], 4.4);
        if (arrivedBench) {
          explorerState = 'camp_cooking';
        }
      } else if (
        (explorerState === 'riding' || explorerState === 'returning_to_stable') &&
        waypoints.length > 0
      ) {
        const wp = waypoints[0];
        const rx = world.rider.root.position.x;
        const rz = world.rider.root.position.z;
        const dx = wp.x - rx;
        const dz = wp.y - rz;
        const dist = Math.hypot(dx, dz);

        const rideSpeed = 7.8; // Controlled fast gallop between huts
        if (dist <= 0.18) {
          world.rider.root.position.x = wp.x;
          world.rider.root.position.z = wp.y;
          waypoints.shift();

          if (waypoints.length === 0) {
            if (explorerState === 'riding') {
              explorerState = 'at_hut';
              const arrivedId = currentTargetId;
              if (arrivedId) {
                const st = stopMap.get(arrivedId);
                if (st) {
                  world.rider.root.rotation.y = Math.atan2(
                    st.position[0] - world.rider.root.position.x,
                    st.position[1] - world.rider.root.position.z,
                  );
                }
                callbacksRef.current.onArriveStop(arrivedId);
              }
            } else {
              // Arrived back inside stable -> dismount and walk to campfire log seat
              world.rider.root.rotation.y = STABLE_CAMP.stallYaw;
              world.rider.riderMounted.visible = false;
              world.manOnFoot.root.position.set(STABLE_CAMP.mountPos[0], 0, STABLE_CAMP.mountPos[1]);
              world.manOnFoot.spoon.visible = false;
              world.manOnFoot.body.position.y = 0;
              world.manOnFoot.root.visible = true;
              explorerState = 'walking_to_fire';
            }
          }
        } else {
          const step = Math.min(dist, rideSpeed * dt);
          world.rider.root.position.x += (dx / dist) * step;
          world.rider.root.position.z += (dz / dist) * step;

          rotateToward(world.rider.root, Math.atan2(dx, dz), 13);

          // Brisk canter / gallop
          gallopPhase += dt * 15.0;
          world.rider.frontLeftLeg.rotation.x = Math.sin(gallopPhase) * 0.72;
          world.rider.frontRightLeg.rotation.x = Math.sin(gallopPhase + 0.55) * 0.72;
          world.rider.backLeftLeg.rotation.x = Math.sin(gallopPhase + Math.PI) * 0.68;
          world.rider.backRightLeg.rotation.x = Math.sin(gallopPhase + Math.PI + 0.55) * 0.68;

          world.rider.horseBody.position.y = Math.abs(Math.sin(gallopPhase)) * 0.075;
          world.rider.horseBody.rotation.x = Math.cos(gallopPhase) * 0.055;
          world.rider.neckPivot.rotation.x = Math.sin(gallopPhase - 0.45) * 0.1;
          world.rider.tailPivot.rotation.x = 0.25 + Math.sin(gallopPhase * 1.1) * 0.2;
          world.rider.riderMounted.rotation.x = 0.12 + Math.cos(gallopPhase) * 0.045;
        }
      } else {
        animateHorseIdle();
      }

      // 6. Animate roaming animals (grazing sheep & woodland deer)
      for (let i = 0; i < world.animals.length; i++) {
        const a = world.animals[i];
        if (a.pauseTimer > 0) {
          a.pauseTimer -= dt;
          // Lower head gently to graze
          a.headPivot.rotation.x = 0.45 + Math.sin(elapsed * 3.4 + a.phase) * 0.12;
          for (const leg of a.legs) leg.rotation.x *= 0.85;
          if (a.pauseTimer <= 0) {
            for (let attempt = 0; attempt < 6; attempt++) {
              const ang = Math.random() * Math.PI * 2;
              const rad = 0.6 + Math.random() * a.roamRadius;
              const nx = a.homeX + Math.cos(ang) * rad;
              const nz = a.homeZ + Math.sin(ang) * rad;
              if (isSafeAnimalSpot(nx, nz)) {
                a.targetX = nx;
                a.targetZ = nz;
                break;
              }
            }
          }
        } else {
          const adx = a.targetX - a.root.position.x;
          const adz = a.targetZ - a.root.position.z;
          const adist = Math.hypot(adx, adz);
          if (adist < 0.12) {
            a.pauseTimer = 1.6 + Math.random() * 2.4;
          } else {
            const step = Math.min(adist, a.speed * dt);
            a.root.position.x += (adx / adist) * step;
            a.root.position.z += (adz / adist) * step;
            a.root.position.y = getTerrainHeight(a.root.position.x, a.root.position.z);

            const targetYaw = Math.atan2(adx, adz);
            let yDiff = targetYaw - a.root.rotation.y;
            while (yDiff > Math.PI) yDiff -= Math.PI * 2;
            while (yDiff < -Math.PI) yDiff += Math.PI * 2;
            a.root.rotation.y += yDiff * Math.min(1, dt * 6);

            a.headPivot.rotation.x *= 0.9;
            a.phase += dt * (a.speed * 10);
            const swing = Math.sin(a.phase) * 0.48;
            a.legs[0].rotation.x = swing;
            a.legs[3].rotation.x = swing;
            a.legs[1].rotation.x = -swing;
            a.legs[2].rotation.x = -swing;
          }
        }
      }

      // 7. Animate swimming fish along the turquoise stream
      for (let i = 0; i < world.fish.length; i++) {
        const f = world.fish[i];
        f.t += f.direction * f.speed * dt;
        if (f.t >= 0.94) {
          f.t = 0.94;
          f.direction = -1;
        } else if (f.t <= 0.06) {
          f.t = 0.06;
          f.direction = 1;
        }

        world.streamCurve.getPointAt(f.t, _fishPos);
        world.streamCurve.getTangentAt(f.t, _fishTan);

        const lat = f.lateralOffset + Math.sin(elapsed * 1.4 + f.phase) * 0.14;
        const nx = -_fishTan.z;
        const nz = _fishTan.x;
        const hop = Math.max(0, Math.sin(elapsed * 1.35 + f.phase * 2.1) - 0.9) * 1.1;

        f.root.position.set(_fishPos.x + nx * lat, 0.055 + hop, _fishPos.z + nz * lat);
        f.root.rotation.y = Math.atan2(_fishTan.x * f.direction, _fishTan.z * f.direction);
        f.tailPivot.rotation.y = Math.sin(elapsed * 13 + f.phase) * 0.46;
      }

      // 8. Render scene
      renderer.render(scene, camera);

      // 9. Project hut labels onto DOM buttons without React re-renders
      const viewW = renderer.domElement.clientWidth || width;
      const viewH = renderer.domElement.clientHeight || height;
      const topSafeY = viewW < 640 ? 64 : 72;
      for (const stop of VILLAGE_STOPS) {
        const el = labelElsRef.current[stop.id];
        if (!el) continue;

        _proj.set(stop.position[0], stop.labelHeight, stop.position[1]);
        _proj.project(camera);

        if (_proj.z > 1 || _proj.z < -1) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }

        const rawSx = (_proj.x * 0.5 + 0.5) * viewW;
        const rawSy = (-_proj.y * 0.5 + 0.5) * viewH;

        const outOfView =
          rawSx < 18 || rawSx > viewW - 18 || rawSy < 36 || rawSy > viewH - 12;

        if (outOfView) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }

        // Gently keep pins below top navbar edge if near header
        const sy = Math.max(topSafeY, rawSy);
        const sx = THREE.MathUtils.clamp(rawSx, 44, viewW - 44);

        el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
        el.style.opacity = '1';
        el.style.pointerEvents = 'auto';
      }

      afterDraw(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      for (const g of world.disposables) g.dispose();
      for (const t of mats.textures) t.dispose();
      for (const m of mats.materials) m.dispose();
      envRT.dispose();
      pmremGenerator.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="relative w-full h-full overflow-hidden select-none">
      {/* Isolated WebGL canvas container */}
      <div ref={mountRef} className="w-full h-full" />

      {contextLost && (
        <div className="absolute inset-0 z-10 flex items-center justify-center p-6 bg-[#6F9E2E]">
          <div className="max-w-sm rounded-2xl bg-[#FAFDF8] border border-[#D8E2D0] p-5 text-center shadow-lg">
            <p className="font-display text-base font-semibold text-[#172114]">
              3D Village Viewport Paused
            </p>
            <p className="mt-1.5 text-xs sm:text-sm text-[#354430]">
              Use the top Huts menu to explore every section of the portfolio.
            </p>
          </div>
        </div>
      )}

      {/* World-projected floating hut labels */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden z-10">
        {VILLAGE_STOPS.map((stop) => {
          const isActive = activeStopId === stop.id;
          const isRidingHere = walkingTargetId === stop.id;
          return (
            <button
              key={stop.id}
              ref={(el) => {
                labelElsRef.current[stop.id] = el;
              }}
              type="button"
              onClick={() => callbacksRef.current.onSelectStop(stop.id)}
              aria-label={`Ride to ${stop.title}`}
              style={{ opacity: 0, willChange: 'transform' }}
              className={`absolute top-0 left-0 inline-flex items-center gap-1 sm:gap-1.5 rounded-full pl-1 pr-2.5 py-1 sm:pl-1.5 sm:pr-2.5 sm:py-1 text-[11px] sm:text-xs font-medium shadow-md border transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6B2D] ${
                isActive || isRidingHere
                  ? 'bg-[#172114] text-white border-[#172114] shadow-lg'
                  : 'bg-white/95 text-[#172114] border-[#DCE5D5] hover:bg-[#FAFDF8] hover:border-[#3F7D34]'
              }`}
            >
              <span
                className={`w-4 h-4 sm:w-5 sm:h-5 rounded-full inline-flex items-center justify-center font-mono text-[9px] sm:text-[10px] font-semibold tabular-nums ${
                  isActive || isRidingHere
                    ? 'bg-[#63A346] text-white'
                    : stop.isContactHub
                      ? 'bg-[#C86D3B] text-white'
                      : 'bg-[#172114] text-white'
                }`}
              >
                {stop.code}
              </span>
              <span>{stop.shortLabel}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
