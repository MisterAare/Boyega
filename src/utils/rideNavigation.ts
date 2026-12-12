import { TownEra, VillageStop } from '../data/villageData';

export type CameraPerspective = 'overview' | 'pov';

export type RidePace = 'slow' | 'normal' | 'fast';

export function getRidePaceConfig(pace: RidePace): { worldSpeed: number; speedKmh: number; label: string } {
  if (pace === 'slow') return { worldSpeed: 1.9, speedKmh: 7, label: 'Slow' };
  if (pace === 'fast') return { worldSpeed: 4.8, speedKmh: 17, label: 'Fast' };
  return { worldSpeed: 2.9, speedKmh: 11, label: 'Normal' };
}

export type TurnDirection = 'straight' | 'left' | 'right' | 'landmark' | 'arrive';

export interface RideNavBanner {
  direction: TurnDirection;
  distanceLabel: string;
  instruction: string;
  sublabel?: string;
}

export interface RideTelemetrySnapshot {
  isRiding: boolean;
  isPaused: boolean;
  stopId: string | null;
  stopTitle: string;
  elapsedSec: number;
  distanceCoveredM: number;
  distanceRemainingM: number;
  totalDistanceM: number;
  progressPct: number;
  speedKmh: number;
  energyPct: number;
  etaLabel: string;
  vehicleX: number;
  vehicleZ: number;
  vehicleYaw: number;
  routePoints: { x: number; z: number }[];
  banner: RideNavBanner;
}

export interface RideSummaryRecord {
  stopId: string;
  stopTitle: string;
  era: TownEra;
  distanceM: number;
  durationSec: number;
  rating: 'Smooth' | 'Okay' | 'Bumpy' | null;
}

const WORLD_TO_METERS = 14;

export interface RoutePlan {
  points: { x: number; z: number }[];
  cumulativeDist: number[];
  totalWorldDist: number;
  streetNames: string[];
  turnDirections: TurnDirection[];
}

function resolveStreetName(_era: TownEra, x: number, z: number): string {
  if (z > 10.2 && x > -5 && x < 2) return 'Timber River Bridge';
  if (Math.hypot(x, z) < 3.2) return 'Central Wishing Plaza';
  if (x > 9 && z > 2) return 'Timber Wharf Lane';
  if (z < -7.5) return 'North Town Lane';
  if (z > 6.5) return 'South Riverside Lane';
  if (x < -7.5) return 'West Commons Street';
  if (x > 6.5) return 'Mill & Market Road';
  return 'High Street';
}

function detectNearbyLandmark(
  _era: TownEra,
  x: number,
  z: number,
  yaw: number,
): string | null {
  const landmarks: { x: number; z: number; label: string; radius: number }[] = [
    { x: 0, z: 0, label: 'Wishing Well Plaza', radius: 4.0 },
    { x: 11.5, z: 10.8, label: 'Canoe Wharf & Fishermen', radius: 5.8 },
    { x: -2.5, z: 12.2, label: 'Timber River Bridge', radius: 4.5 },
  ];

  const rightX = -Math.cos(yaw);
  const rightZ = Math.sin(yaw);

  for (const lm of landmarks) {
    const dx = lm.x - x;
    const dz = lm.z - z;
    const dist = Math.hypot(dx, dz);
    if (dist > 1.2 && dist < lm.radius) {
      const side = dx * rightX + dz * rightZ;
      if (Math.abs(side) > 0.7) {
        return `${lm.label} on your ${side > 0 ? 'right' : 'left'}`;
      }
      return `Passing ${lm.label}`;
    }
  }
  return null;
}

export function buildRoutePlan(
  era: TownEra,
  startX: number,
  startZ: number,
  waypoints: { x: number; z: number }[],
): RoutePlan {
  const raw: { x: number; z: number }[] = [{ x: startX, z: startZ }];
  for (const wp of waypoints) {
    const prev = raw[raw.length - 1];
    if (Math.hypot(wp.x - prev.x, wp.z - prev.z) > 0.12) {
      raw.push({ x: wp.x, z: wp.z });
    }
  }

  const cumulativeDist: number[] = [0];
  const streetNames: string[] = [];
  for (let i = 0; i < raw.length - 1; i++) {
    const a = raw[i];
    const b = raw[i + 1];
    const segLen = Math.hypot(b.x - a.x, b.z - a.z);
    cumulativeDist.push(cumulativeDist[i] + segLen);
    streetNames.push(resolveStreetName(era, (a.x + b.x) * 0.5, (a.z + b.z) * 0.5));
  }

  const turnDirections: TurnDirection[] = [];
  for (let i = 0; i < raw.length - 1; i++) {
    if (i === raw.length - 2) {
      turnDirections.push('arrive');
      continue;
    }
    const a = raw[i];
    const b = raw[i + 1];
    const c = raw[i + 2];
    const v1x = b.x - a.x;
    const v1z = b.z - a.z;
    const v2x = c.x - b.x;
    const v2z = c.z - b.z;
    const l1 = Math.hypot(v1x, v1z) || 1;
    const l2 = Math.hypot(v2x, v2z) || 1;
    const cross = (v1x / l1) * (v2z / l2) - (v1z / l1) * (v2x / l2);
    if (cross < -0.28) turnDirections.push('left');
    else if (cross > 0.28) turnDirections.push('right');
    else turnDirections.push('straight');
  }

  return {
    points: raw,
    cumulativeDist,
    totalWorldDist: cumulativeDist[cumulativeDist.length - 1] || 0,
    streetNames,
    turnDirections,
  };
}

export function formatRideClock(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function computeRideTelemetry(
  plan: RoutePlan | null,
  era: TownEra,
  stop: VillageStop | null,
  vehicleX: number,
  vehicleZ: number,
  vehicleYaw: number,
  remainingWaypointsCount: number,
  elapsedSec: number,
  isPaused: boolean,
  rideWorldSpeed = 2.9,
  displaySpeedKmh = 11,
): RideTelemetrySnapshot {
  const stopTitle = stop?.title ?? 'Destination';
  const baseSpeed = displaySpeedKmh;

  if (!plan || plan.points.length < 2 || plan.totalWorldDist < 0.05) {
    return {
      isRiding: false,
      isPaused,
      stopId: stop?.id ?? null,
      stopTitle,
      elapsedSec,
      distanceCoveredM: 0,
      distanceRemainingM: 0,
      totalDistanceM: 0,
      progressPct: 100,
      speedKmh: 0,
      energyPct: 92,
      etaLabel: 'Arrived',
      vehicleX,
      vehicleZ,
      vehicleYaw,
      routePoints: [],
      banner: {
        direction: 'arrive',
        distanceLabel: '0 m',
        instruction: `You've arrived at ${stopTitle}`,
      },
    };
  }

  const segTotal = plan.points.length - 1;
  const activeSegIdx = Math.max(
    0,
    Math.min(segTotal - 1, segTotal - Math.max(1, remainingWaypointsCount)),
  );
  const nextPoint = plan.points[activeSegIdx + 1];
  const distToSegEndWorld = Math.hypot(nextPoint.x - vehicleX, nextPoint.z - vehicleZ);
  const segLenWorld = Math.max(
    0.05,
    plan.cumulativeDist[activeSegIdx + 1] - plan.cumulativeDist[activeSegIdx],
  );
  const coveredInSeg = Math.max(0, Math.min(segLenWorld, segLenWorld - distToSegEndWorld));
  const coveredWorld = plan.cumulativeDist[activeSegIdx] + coveredInSeg;
  const remainingWorld = Math.max(0, plan.totalWorldDist - coveredWorld);

  const totalDistanceM = Math.max(15, Math.round(plan.totalWorldDist * WORLD_TO_METERS));
  const distanceRemainingM = Math.max(0, Math.round(remainingWorld * WORLD_TO_METERS));
  const distanceCoveredM = Math.max(0, totalDistanceM - distanceRemainingM);
  const progressPct = Math.max(
    0,
    Math.min(100, Math.round((coveredWorld / plan.totalWorldDist) * 100)),
  );

  const safeWorldSpeed = Math.max(0.5, rideWorldSpeed);
  const etaSec = Math.max(1, Math.ceil(remainingWorld / safeWorldSpeed));
  const etaLabel = distanceRemainingM <= 4 ? 'Arriving' : `~${etaSec}s`;

  const distToNextTurnM = Math.max(5, Math.round(distToSegEndWorld * WORLD_TO_METERS));
  const turnDir = plan.turnDirections[activeSegIdx] ?? 'straight';
  const nextStreet =
    plan.streetNames[Math.min(activeSegIdx + 1, plan.streetNames.length - 1)] ??
    plan.streetNames[activeSegIdx] ??
    'Main Road';
  const currStreet = plan.streetNames[activeSegIdx] ?? 'Main Road';
  const nearbyLandmark = detectNearbyLandmark(era, vehicleX, vehicleZ, vehicleYaw);

  let banner: RideNavBanner;
  if (distanceRemainingM <= 22) {
    banner = {
      direction: 'arrive',
      distanceLabel: `${distanceRemainingM} m`,
      instruction: `Arriving at ${stopTitle}`,
      sublabel: stop?.shortLabel ? `Destination ahead · ${stop.shortLabel}` : 'Destination ahead',
    };
  } else if (progressPct >= 46 && progressPct <= 56 && segTotal >= 2) {
    banner = {
      direction: 'landmark',
      distanceLabel: `${distanceRemainingM} m`,
      instruction: 'Halfway there!',
      sublabel: `${distanceCoveredM} m traveled · ${currStreet}`,
    };
  } else if (nearbyLandmark && distToNextTurnM > 32) {
    banner = {
      direction: 'landmark',
      distanceLabel: `${distToNextTurnM} m`,
      instruction: nearbyLandmark,
      sublabel: `Continuing along ${currStreet}`,
    };
  } else if (turnDir === 'left') {
    banner = {
      direction: 'left',
      distanceLabel: `${distToNextTurnM} m`,
      instruction: `Turn left onto ${nextStreet}`,
      sublabel: `Heading toward ${stopTitle}`,
    };
  } else if (turnDir === 'right') {
    banner = {
      direction: 'right',
      distanceLabel: `${distToNextTurnM} m`,
      instruction: `Turn right onto ${nextStreet}`,
      sublabel: `Heading toward ${stopTitle}`,
    };
  } else if (turnDir === 'arrive') {
    banner = {
      direction: 'straight',
      distanceLabel: `${distanceRemainingM} m`,
      instruction: `Continue straight to ${stopTitle}`,
      sublabel: currStreet,
    };
  } else {
    banner = {
      direction: 'straight',
      distanceLabel: `${distToNextTurnM} m`,
      instruction: `Continue onto ${nextStreet}`,
      sublabel: `On ${currStreet}`,
    };
  }

  const speedKmh = isPaused ? 0 : baseSpeed;
  const energyPct = Math.max(72, Math.round(94 - (distanceCoveredM / 180) * 4));

  return {
    isRiding: true,
    isPaused,
    stopId: stop?.id ?? null,
    stopTitle,
    elapsedSec,
    distanceCoveredM,
    distanceRemainingM,
    totalDistanceM,
    progressPct,
    speedKmh,
    energyPct,
    etaLabel,
    vehicleX,
    vehicleZ,
    vehicleYaw,
    routePoints: plan.points,
    banner,
  };
}
