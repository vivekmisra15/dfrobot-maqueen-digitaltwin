import type { RobotGeometry } from './CalibrationProfiles';
import type { CircleObstacle, RectObstacle, WorldScene } from '../world/WorldScene';

export interface Pose2D {
  x: number;
  y: number;
  thetaRad: number;
}

export interface LineSensorSample {
  /** Digital value: 0 = black line, 1 = white floor (verified Maqueen Lite 4.2 polarity). */
  left: 0 | 1;
  right: 0 | 1;
  leftPos: { x: number; y: number };
  rightPos: { x: number; y: number };
  /** Average optical reflectance 0..255 (0 = matte black, 255 = pure white). */
  leftReflectance: number;
  rightReflectance: number;
}

export interface UltrasonicRayHit {
  endX: number;
  endY: number;
  distanceMm: number;
  hit: boolean;
}

export interface UltrasonicConeSample {
  origin: { x: number; y: number };
  /** Minimum measured distance in cm (2..400), or null if out of range / no echo. */
  distanceCm: number | null;
  hitPoint: { x: number; y: number } | null;
  rays: UltrasonicRayHit[];
}

const ULTRASONIC_MAX_RANGE_MM = 4000;
const ULTRASONIC_MIN_RANGE_CM = 2.0;

/**
 * Sample both Maqueen Lite 4.2 IR line-tracking sensors (P13 Left, P14 Right)
 * directly from WorldScene.floorGrid at their true world positions.
 */
export function sampleLineSensors(
  pose: Pose2D,
  geometry: RobotGeometry,
  scene: WorldScene
): LineSensorSample {
  const fx = Math.cos(pose.thetaRad);
  const fy = Math.sin(pose.thetaRad);
  // Right unit vector (90° CW in +x East / +y South screen coordinates)
  const rx = -fy;
  const ry = fx;

  const leftPos = {
    x: pose.x + fx * geometry.lineSensorForwardMm - rx * geometry.lineSensorHalfSpacingMm,
    y: pose.y + fy * geometry.lineSensorForwardMm - ry * geometry.lineSensorHalfSpacingMm,
  };
  const rightPos = {
    x: pose.x + fx * geometry.lineSensorForwardMm + rx * geometry.lineSensorHalfSpacingMm,
    y: pose.y + fy * geometry.lineSensorForwardMm + ry * geometry.lineSensorHalfSpacingMm,
  };

  const leftReflectance = sampleSpotReflectance(
    scene,
    leftPos.x,
    leftPos.y,
    geometry.lineSensorSpotRadiusMm
  );
  const rightReflectance = sampleSpotReflectance(
    scene,
    rightPos.x,
    rightPos.y,
    geometry.lineSensorSpotRadiusMm
  );

  return {
    left: leftReflectance < 128 ? 0 : 1,
    right: rightReflectance < 128 ? 0 : 1,
    leftPos,
    rightPos,
    leftReflectance: Math.round(leftReflectance),
    rightReflectance: Math.round(rightReflectance),
  };
}

function sampleSpotReflectance(
  scene: WorldScene,
  x: number,
  y: number,
  spotRadiusMm: number
): number {
  const r = spotRadiusMm;
  const samples = [
    scene.sampleReflectance(x, y),
    scene.sampleReflectance(x + r, y),
    scene.sampleReflectance(x - r, y),
    scene.sampleReflectance(x, y + r),
    scene.sampleReflectance(x, y - r),
  ];
  return (samples[0] + samples[1] + samples[2] + samples[3] + samples[4]) / 5;
}

/**
 * Deterministic signed pseudo-random noise in [-1, +1] derived solely from
 * the simulation tick counter so Realistic Mode remains 100% repeatable.
 */
function deterministicUnitNoise(seed: number): number {
  let x = (seed ^ 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  x = (x ^ (x >>> 16)) >>> 0;
  return (x / 0xffffffff) * 2 - 1;
}

/**
 * Cast a multi-ray ±15° HC-SR04 acoustic cone from the front transducer against
 * arena walls, rectangular obstacles, and circular pillars.
 * Returns the nearest acoustic echo across all rays (matching real ultrasonic physics).
 */
export function castUltrasonicCone(
  pose: Pose2D,
  geometry: RobotGeometry,
  scene: WorldScene,
  noiseCm = 0,
  seedTick = 0
): UltrasonicConeSample {
  const origin = {
    x: pose.x + Math.cos(pose.thetaRad) * geometry.ultrasonicForwardMm,
    y: pose.y + Math.sin(pose.thetaRad) * geometry.ultrasonicForwardMm,
  };

  const count = Math.max(1, geometry.ultrasonicRayCount);
  const halfAngleRad = (geometry.ultrasonicHalfAngleDeg * Math.PI) / 180;

  const rays: UltrasonicRayHit[] = [];
  let minHitDistMm = Infinity;
  let nearestHitPoint: { x: number; y: number } | null = null;

  for (let i = 0; i < count; i++) {
    const frac = count === 1 ? 0 : (i / (count - 1)) * 2 - 1; // -1..+1
    const rayAngle = pose.thetaRad + frac * halfAngleRad;
    const dx = Math.cos(rayAngle);
    const dy = Math.sin(rayAngle);

    let bestT = ULTRASONIC_MAX_RANGE_MM;
    let didHit = false;

    // 1. Arena boundary walls
    const wallT = intersectArenaBounds(origin.x, origin.y, dx, dy, scene.widthMm, scene.heightMm);
    if (wallT !== null && wallT < bestT) {
      bestT = wallT;
      didHit = true;
    }

    // 2. Obstacles
    for (const obs of scene.obstacles) {
      const t =
        obs.kind === 'rect'
          ? intersectRayRect(origin.x, origin.y, dx, dy, obs)
          : intersectRayCircle(origin.x, origin.y, dx, dy, obs);
      if (t !== null && t < bestT) {
        bestT = t;
        didHit = true;
      }
    }

    const endX = origin.x + dx * bestT;
    const endY = origin.y + dy * bestT;
    rays.push({
      endX,
      endY,
      distanceMm: bestT,
      hit: didHit,
    });

    if (didHit && bestT < minHitDistMm) {
      minHitDistMm = bestT;
      nearestHitPoint = { x: endX, y: endY };
    }
  }

  if (!nearestHitPoint || minHitDistMm > ULTRASONIC_MAX_RANGE_MM) {
    return { origin, distanceCm: null, hitPoint: null, rays };
  }

  let distCm = minHitDistMm / 10;
  if (noiseCm > 0) {
    distCm += deterministicUnitNoise(seedTick) * noiseCm;
  }
  distCm = Math.max(ULTRASONIC_MIN_RANGE_CM, Math.min(400, distCm));
  distCm = Math.round(distCm * 10) / 10;

  return {
    origin,
    distanceCm: distCm,
    hitPoint: nearestHitPoint,
    rays,
  };
}

function intersectArenaBounds(
  ox: number,
  oy: number,
  dx: number,
  dy: number,
  widthMm: number,
  heightMm: number
): number | null {
  let minT = Infinity;

  if (dx > 1e-9) {
    const t = (widthMm - ox) / dx;
    if (t >= 0 && t < minT) minT = t;
  } else if (dx < -1e-9) {
    const t = (0 - ox) / dx;
    if (t >= 0 && t < minT) minT = t;
  }

  if (dy > 1e-9) {
    const t = (heightMm - oy) / dy;
    if (t >= 0 && t < minT) minT = t;
  } else if (dy < -1e-9) {
    const t = (0 - oy) / dy;
    if (t >= 0 && t < minT) minT = t;
  }

  return Number.isFinite(minT) ? minT : null;
}

function intersectRayRect(
  ox: number,
  oy: number,
  dx: number,
  dy: number,
  rect: RectObstacle
): number | null {
  const minX = rect.x;
  const maxX = rect.x + rect.width;
  const minY = rect.y;
  const maxY = rect.y + rect.height;

  let tMin = 0;
  let tMax = Infinity;

  if (Math.abs(dx) < 1e-9) {
    if (ox < minX || ox > maxX) return null;
  } else {
    let tx1 = (minX - ox) / dx;
    let tx2 = (maxX - ox) / dx;
    if (tx1 > tx2) {
      const tmp = tx1;
      tx1 = tx2;
      tx2 = tmp;
    }
    tMin = Math.max(tMin, tx1);
    tMax = Math.min(tMax, tx2);
    if (tMin > tMax) return null;
  }

  if (Math.abs(dy) < 1e-9) {
    if (oy < minY || oy > maxY) return null;
  } else {
    let ty1 = (minY - oy) / dy;
    let ty2 = (maxY - oy) / dy;
    if (ty1 > ty2) {
      const tmp = ty1;
      ty1 = ty2;
      ty2 = tmp;
    }
    tMin = Math.max(tMin, ty1);
    tMax = Math.min(tMax, ty2);
    if (tMin > tMax) return null;
  }

  return tMin >= 0 ? tMin : null;
}

function intersectRayCircle(
  ox: number,
  oy: number,
  dx: number,
  dy: number,
  circle: CircleObstacle
): number | null {
  const fx = ox - circle.x;
  const fy = oy - circle.y;
  // Direction (dx, dy) is unit length so a = 1
  const b = 2 * (fx * dx + fy * dy);
  const c = fx * fx + fy * fy - circle.radius * circle.radius;
  // Origin touching or inside circle surface -> immediate zero-distance contact (clamps to 2.0 cm)
  if (c <= 0) return 0;
  const disc = b * b - 4 * c;
  if (disc < 0) return null;

  const sqrtDisc = Math.sqrt(disc);
  const t1 = (-b - sqrtDisc) / 2;
  if (t1 >= 0) return t1;
  return null;
}
