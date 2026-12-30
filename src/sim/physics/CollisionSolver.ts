import type { WorldScene } from '../world/WorldScene';

export interface CollisionResult {
  x: number;
  y: number;
  collided: boolean;
  hitObstacleId: string | null;
  normalX: number;
  normalY: number;
  impactSpeedMmPerSec: number;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * Resolve circular robot chassis collisions against arena boundary walls,
 * axis-aligned rectangular obstacles, and circular obstacles using iterative
 * minimum-translation-vector (MTV) push-out for smooth wall sliding.
 */
export function resolveRobotCollisions(
  proposedX: number,
  proposedY: number,
  radiusMm: number,
  vxMmPerSec: number,
  vyMmPerSec: number,
  scene: WorldScene
): CollisionResult {
  let rx = proposedX;
  let ry = proposedY;
  let collided = false;
  let hitObstacleId: string | null = null;
  let sumNx = 0;
  let sumNy = 0;

  const iterations = 2;
  for (let iter = 0; iter < iterations; iter++) {
    // 1. Arena boundary walls
    if (rx < radiusMm) {
      rx = radiusMm;
      collided = true;
      hitObstacleId ??= 'wall-west';
      sumNx += 1;
    } else if (rx > scene.widthMm - radiusMm) {
      rx = scene.widthMm - radiusMm;
      collided = true;
      hitObstacleId ??= 'wall-east';
      sumNx -= 1;
    }

    if (ry < radiusMm) {
      ry = radiusMm;
      collided = true;
      hitObstacleId ??= 'wall-north';
      sumNy += 1;
    } else if (ry > scene.heightMm - radiusMm) {
      ry = scene.heightMm - radiusMm;
      collided = true;
      hitObstacleId ??= 'wall-south';
      sumNy -= 1;
    }

    // 2. Obstacles
    for (const obs of scene.obstacles) {
      if (obs.kind === 'rect') {
        const cx = clamp(rx, obs.x, obs.x + obs.width);
        const cy = clamp(ry, obs.y, obs.y + obs.height);
        const dx = rx - cx;
        const dy = ry - cy;
        const distSq = dx * dx + dy * dy;

        if (distSq < radiusMm * radiusMm) {
          collided = true;
          hitObstacleId = obs.id;
          if (distSq > 1e-9) {
            const dist = Math.sqrt(distSq);
            const nx = dx / dist;
            const ny = dy / dist;
            const pen = radiusMm - dist;
            rx += nx * pen;
            ry += ny * pen;
            sumNx += nx;
            sumNy += ny;
          } else {
            // Center penetrated inside rect: push out through nearest face
            const leftPen = rx - obs.x;
            const rightPen = obs.x + obs.width - rx;
            const topPen = ry - obs.y;
            const bottomPen = obs.y + obs.height - ry;
            const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
            if (minPen === leftPen) {
              rx = obs.x - radiusMm;
              sumNx -= 1;
            } else if (minPen === rightPen) {
              rx = obs.x + obs.width + radiusMm;
              sumNx += 1;
            } else if (minPen === topPen) {
              ry = obs.y - radiusMm;
              sumNy -= 1;
            } else {
              ry = obs.y + obs.height + radiusMm;
              sumNy += 1;
            }
          }
        }
      } else {
        const dx = rx - obs.x;
        const dy = ry - obs.y;
        const minDist = radiusMm + obs.radius;
        const distSq = dx * dx + dy * dy;

        if (distSq < minDist * minDist) {
          collided = true;
          hitObstacleId = obs.id;
          const dist = Math.sqrt(distSq);
          const nx = dist > 1e-6 ? dx / dist : 1;
          const ny = dist > 1e-6 ? dy / dist : 0;
          const pen = minDist - dist;
          rx += nx * pen;
          ry += ny * pen;
          sumNx += nx;
          sumNy += ny;
        }
      }
    }
  }

  let normalX = 0;
  let normalY = 0;
  let impactSpeedMmPerSec = 0;

  if (collided) {
    const nLen = Math.hypot(sumNx, sumNy);
    if (nLen > 1e-6) {
      normalX = sumNx / nLen;
      normalY = sumNy / nLen;
    }
    // Impact speed = component of velocity pushing into the surface (-normal)
    impactSpeedMmPerSec = Math.max(0, -(vxMmPerSec * normalX + vyMmPerSec * normalY));
  }

  return {
    x: rx,
    y: ry,
    collided,
    hitObstacleId,
    normalX,
    normalY,
    impactSpeedMmPerSec,
  };
}
