import * as THREE from 'three';

/**
 * Single source of truth for real-world spatial clearance, collision standoff margins,
 * mast-top altitude envelopes, and flight-deck boundaries across the entire Strike Group.
 */

export interface VesselCollider {
  id: string;
  halfWidth: number;
  halfLength: number;
  /** Additional open-water standoff margin around the hull (keeps wakes & bows cleanly separated) */
  standoff: number;
  /** Highest rigid point above sea level (mast / radar / beacon / sail) */
  mastHeight: number;
  /** Current world position (updated every frame before clearance & altitude checks) */
  x: number;
  z: number;
  yaw: number;
}

export interface AirborneCraft {
  id: string;
  radius: number;
  /** Distance from craft origin down to lowest point (landing gear or slung cargo crate) */
  bottomOffset: number;
}

/** Authoritative physical envelopes for every surface vessel & submarine in the scene */
export function createFleetColliders(): Record<
  'carrier' | 'destroyer' | 'supply' | 'cruiser' | 'submarine' | 'frigate1' | 'frigate2' | 'cutter' | 'pb1' | 'pb2',
  VesselCollider
> {
  return {
    carrier:   { id: 'carrier',   halfWidth: 11.4, halfLength: 31.4, standoff: 4.5, mastHeight: 17.9, x: 0,   z: 0,   yaw: 0 },
    destroyer: { id: 'destroyer', halfWidth: 2.9,  halfLength: 13.4, standoff: 4.0, mastHeight: 9.0,  x: 36,  z: -14, yaw: 0 },
    supply:    { id: 'supply',    halfWidth: 3.9,  halfLength: 14.4, standoff: 4.0, mastHeight: 10.1, x: -33, z: 6,   yaw: 0 },
    cruiser:   { id: 'cruiser',   halfWidth: 2.9,  halfLength: 14.8, standoff: 4.0, mastHeight: 10.1, x: -50, z: -26, yaw: 0 },
    submarine: { id: 'submarine', halfWidth: 2.1,  halfLength: 9.2,  standoff: 3.8, mastHeight: 4.6,  x: 22,  z: 18,  yaw: 0 },
    frigate1:  { id: 'frigate1',  halfWidth: 2.3,  halfLength: 11.4, standoff: 3.8, mastHeight: 7.4,  x: -66, z: 28,  yaw: 0 },
    frigate2:  { id: 'frigate2',  halfWidth: 2.5,  halfLength: 12.1, standoff: 3.8, mastHeight: 7.8,  x: 58,  z: -34, yaw: 0 },
    cutter:    { id: 'cutter',    halfWidth: 1.9,  halfLength: 5.5,  standoff: 3.2, mastHeight: 11.2, x: -68, z: 66,  yaw: 0 },
    pb1:       { id: 'pb1',       halfWidth: 0.9,  halfLength: 2.8,  standoff: 3.0, mastHeight: 1.8,  x: 52,  z: 2,   yaw: 0 },
    pb2:       { id: 'pb2',       halfWidth: 0.9,  halfLength: 2.8,  standoff: 3.0, mastHeight: 1.8,  x: 18,  z: -10, yaw: 0 },
  };
}

/** Sync collider XZ + yaw from a Three.js vessel root */
export function syncVesselCollider(c: VesselCollider, obj: THREE.Object3D): void {
  c.x = obj.position.x;
  c.z = obj.position.z;
  c.yaw = obj.rotation.y;
}

/**
 * Push a dynamic surface vessel (patrol boat, cutter, or surging escort) smoothly outside
 * every stationary/heavier vessel's expanded OBB standoff footprint so hulls never clip.
 */
export function enforceHullStandoff(
  mover: VesselCollider,
  obstacles: readonly VesselCollider[],
  extraMargin = 0.0,
): { x: number; z: number } {
  let mx = mover.x;
  let mz = mover.z;

  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    if (obs.id === mover.id) continue;

    // Transform mover into obstacle local frame for accurate elongated-hull OBB clearance
    const dx = mx - obs.x;
    const dz = mz - obs.z;
    const cosY = Math.cos(-obs.yaw);
    const sinY = Math.sin(-obs.yaw);
    const lx = dx * cosY - dz * sinY;
    const lz = dx * sinY + dz * cosY;

    const reqX = obs.halfWidth + obs.standoff + mover.halfWidth + extraMargin;
    const reqZ = obs.halfLength + obs.standoff + mover.halfLength + extraMargin;

    const penX = reqX - Math.abs(lx);
    const penZ = reqZ - Math.abs(lz);

    if (penX > 0 && penZ > 0) {
      let nLx = lx;
      let nLz = lz;
      // Push outward along minimum penetration axis
      if (penX < penZ) {
        nLx = lx >= 0 ? reqX : -reqX;
      } else {
        nLz = lz >= 0 ? reqZ : -reqZ;
      }
      const wCos = Math.cos(obs.yaw);
      const wSin = Math.sin(obs.yaw);
      mx = obs.x + (nLx * wCos - nLz * wSin);
      mz = obs.z + (nLx * wSin + nLz * wCos);
    }
  }

  mover.x = mx;
  mover.z = mz;
  return { x: mx, z: mz };
}

/**
 * Guarantee an airborne aircraft or helicopter (plus any slung cargo beneath it)
 * remains safely above every vessel's mast, antenna, and superstructure bounding box.
 */
export function enforceAirborneMastClearance(
  x: number,
  y: number,
  z: number,
  craftRadius: number,
  bottomOffset: number,
  vessels: readonly VesselCollider[],
  verticalBuffer = 2.6,
): number {
  let safeY = y;
  for (let i = 0; i < vessels.length; i++) {
    const v = vessels[i];
    const dx = Math.abs(x - v.x);
    const dz = Math.abs(z - v.z);
    if (dx < v.halfWidth + craftRadius + 1.8 && dz < v.halfLength + craftRadius + 1.8) {
      const minCenterY = v.mastHeight + bottomOffset + verticalBuffer;
      if (safeY < minCenterY) {
        safeY = minCenterY;
      }
    }
  }
  return safeY;
}

/**
 * Separate overlapping airborne craft vertically in rare path crossings so rotors/wings never clip.
 */
export function enforceAirToAirSeparation(
  pos: THREE.Vector3,
  otherPos: THREE.Vector3,
  minHoriz: number,
  minVert: number,
): void {
  const dx = pos.x - otherPos.x;
  const dz = pos.z - otherPos.z;
  const hDist = Math.hypot(dx, dz);
  if (hDist < minHoriz && Math.abs(pos.y - otherPos.y) < minVert) {
    pos.y = Math.max(pos.y, otherPos.y + minVert);
  }
}

/**
 * Check/clamp a deck vehicle point inside the carrier's safe open flight-deck polygon envelope
 * (away from outer deck edges & starboard island superstructure).
 */
export function clampToCarrierDeckLane(
  x: number,
  z: number,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
): [number, number] {
  return [
    THREE.MathUtils.clamp(x, minX, maxX),
    THREE.MathUtils.clamp(z, minZ, maxZ),
  ];
}
