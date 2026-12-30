import {
  computeMaxLinearSpeedMmPerSec,
  type CalibrationProfile,
} from './CalibrationProfiles';
import type { RobotStartPose } from '../world/WorldScene';

export interface TrailPoint {
  x: number;
  y: number;
}

export interface RobotPhysicsState {
  x: number;
  y: number;
  thetaRad: number;
  vLeftMmPerSec: number;
  vRightMmPerSec: number;
  linearSpeedMmPerSec: number;
  angularSpeedRadPerSec: number;
  wheelLeftRad: number;
  wheelRightRad: number;
  /** Body-frame forward acceleration in milli-g (for V2 accelerometer coupling). */
  accelFwdMilliG: number;
  /** Body-frame lateral acceleration in milli-g. */
  accelLatMilliG: number;
  /** Peak collision shock impulse in milli-g on the current tick. */
  collisionShockMilliG: number;
  collided: boolean;
  hitObstacleId: string | null;
  collisionCount: number;
  distanceTraveledMm: number;
  trail: TrailPoint[];
}

export interface DriveStepProposal {
  nextX: number;
  nextY: number;
  nextThetaRad: number;
  vxMmPerSec: number;
  vyMmPerSec: number;
  vLeftMmPerSec: number;
  vRightMmPerSec: number;
  linearSpeedMmPerSec: number;
  angularSpeedRadPerSec: number;
  wheelLeftDeltaRad: number;
  wheelRightDeltaRad: number;
  accelFwdMilliG: number;
  accelLatMilliG: number;
}

const GRAVITY_MM_PER_SEC2 = 9806.65;
const MAX_TRAIL_POINTS = 800;
const MIN_TRAIL_STEP_MM = 6;

export function normalizeAngleRad(rad: number): number {
  let a = rad % (Math.PI * 2);
  if (a > Math.PI) a -= Math.PI * 2;
  if (a <= -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Convert arena heading thetaRad (0 = East, +pi/2 = South, -pi/2 = North)
 * to compass degrees (0 = North, 90 = East, 180 = South, 270 = West).
 */
export function thetaRadToCompassDegrees(thetaRad: number): number {
  const deg = (thetaRad * 180) / Math.PI + 90;
  return ((Math.round(deg) % 360) + 360) % 360;
}

/**
 * Deterministic fixed-timestep 2D differential-drive kinematics model for Maqueen Lite 4.2.
 * Supports both Ideal Mode (zero deadzone, instant response, matched motors) and
 * Realistic Maqueen Mode (N20 PWM deadzone, 65 ms inertia lag, voltage & L/R motor asymmetry).
 */
export class DifferentialDrive {
  private state: RobotPhysicsState;
  private profile: CalibrationProfile;
  private prevCollided = false;

  constructor(startPose: RobotStartPose, profile: CalibrationProfile) {
    this.profile = profile;
    this.state = this.createInitialState(startPose);
  }

  private createInitialState(startPose: RobotStartPose): RobotPhysicsState {
    return {
      x: startPose.x,
      y: startPose.y,
      thetaRad: normalizeAngleRad(startPose.thetaRad),
      vLeftMmPerSec: 0,
      vRightMmPerSec: 0,
      linearSpeedMmPerSec: 0,
      angularSpeedRadPerSec: 0,
      wheelLeftRad: 0,
      wheelRightRad: 0,
      accelFwdMilliG: 0,
      accelLatMilliG: 0,
      collisionShockMilliG: 0,
      collided: false,
      hitObstacleId: null,
      collisionCount: 0,
      distanceTraveledMm: 0,
      trail: [{ x: startPose.x, y: startPose.y }],
    };
  }

  public reset(startPose: RobotStartPose): void {
    this.state = this.createInitialState(startPose);
    this.prevCollided = false;
  }

  public setProfile(profile: CalibrationProfile): void {
    this.profile = profile;
  }

  public getProfile(): CalibrationProfile {
    return this.profile;
  }

  public getState(): RobotPhysicsState {
    return this.state;
  }

  /**
   * Compute wheel velocities and unconstrained RK2 midpoint step proposal
   * from left/right signed PWM commands (-255..255).
   */
  public proposeStep(
    leftSignedPwm: number,
    rightSignedPwm: number,
    dtSec: number
  ): DriveStepProposal {
    const maxSpeed = computeMaxLinearSpeedMmPerSec(this.profile);

    const targetVLeft = this.pwmToTargetSpeed(
      leftSignedPwm,
      maxSpeed,
      this.profile.leftMotorGain
    );
    const targetVRight = this.pwmToTargetSpeed(
      rightSignedPwm,
      maxSpeed,
      this.profile.rightMotorGain
    );

    let vLeft: number;
    let vRight: number;
    if (this.profile.motorTimeConstantMs <= 0) {
      vLeft = targetVLeft;
      vRight = targetVRight;
    } else {
      const tauSec = this.profile.motorTimeConstantMs / 1000;
      const alpha = 1 - Math.exp(-dtSec / tauSec);
      vLeft = this.state.vLeftMmPerSec + (targetVLeft - this.state.vLeftMmPerSec) * alpha;
      vRight = this.state.vRightMmPerSec + (targetVRight - this.state.vRightMmPerSec) * alpha;
      // Snap tiny residual velocity to 0 when commanded stopped
      if (targetVLeft === 0 && Math.abs(vLeft) < 0.05) vLeft = 0;
      if (targetVRight === 0 && Math.abs(vRight) < 0.05) vRight = 0;
    }

    const linearSpeed = 0.5 * (vLeft + vRight);
    // In screen coords (+x East, +y South), clockwise rotation increases thetaRad:
    // vLeft > vRight turns right (clockwise -> omega > 0).
    const angularSpeed = (vLeft - vRight) / this.profile.geometry.trackWidthMm;

    const thetaMid = this.state.thetaRad + 0.5 * angularSpeed * dtSec;
    const vx = linearSpeed * Math.cos(thetaMid);
    const vy = linearSpeed * Math.sin(thetaMid);

    const nextX = this.state.x + vx * dtSec;
    const nextY = this.state.y + vy * dtSec;
    const nextThetaRad = normalizeAngleRad(this.state.thetaRad + angularSpeed * dtSec);

    const wheelRadiusMm = this.profile.geometry.wheelDiameterMm / 2;
    const wheelLeftDeltaRad = (vLeft * dtSec) / wheelRadiusMm;
    const wheelRightDeltaRad = (vRight * dtSec) / wheelRadiusMm;

    const prevLinear = this.state.linearSpeedMmPerSec;
    const accelFwdMmS2 = dtSec > 0 ? (linearSpeed - prevLinear) / dtSec : 0;
    const accelLatMmS2 = linearSpeed * angularSpeed;

    return {
      nextX,
      nextY,
      nextThetaRad,
      vxMmPerSec: vx,
      vyMmPerSec: vy,
      vLeftMmPerSec: vLeft,
      vRightMmPerSec: vRight,
      linearSpeedMmPerSec: linearSpeed,
      angularSpeedRadPerSec: angularSpeed,
      wheelLeftDeltaRad,
      wheelRightDeltaRad,
      accelFwdMilliG: Math.round((accelFwdMmS2 / GRAVITY_MM_PER_SEC2) * 1000),
      accelLatMilliG: Math.round((accelLatMmS2 / GRAVITY_MM_PER_SEC2) * 1000),
    };
  }

  /**
   * Commit post-collision resolved pose and update odometer, true ground speed, trail, and impact metrics.
   */
  public commitStep(
    proposal: DriveStepProposal,
    resolvedX: number,
    resolvedY: number,
    collided: boolean,
    hitObstacleId: string | null,
    impactSpeedMmPerSec: number,
    dtSec = 0.002
  ): void {
    const dx = resolvedX - this.state.x;
    const dy = resolvedY - this.state.y;
    const movedDist = Math.hypot(dx, dy);

    // True ground speed along body heading (drops to 0 when blocked nose-first against a wall!)
    const signedGroundStep =
      dx * Math.cos(proposal.nextThetaRad) + dy * Math.sin(proposal.nextThetaRad);
    const groundSpeedMmPerSec = dtSec > 0 ? signedGroundStep / dtSec : proposal.linearSpeedMmPerSec;

    this.state.x = resolvedX;
    this.state.y = resolvedY;
    this.state.thetaRad = proposal.nextThetaRad;
    this.state.vLeftMmPerSec = proposal.vLeftMmPerSec;
    this.state.vRightMmPerSec = proposal.vRightMmPerSec;
    this.state.linearSpeedMmPerSec = collided ? groundSpeedMmPerSec : proposal.linearSpeedMmPerSec;
    this.state.angularSpeedRadPerSec = proposal.angularSpeedRadPerSec;
    this.state.wheelLeftRad += proposal.wheelLeftDeltaRad;
    this.state.wheelRightRad += proposal.wheelRightDeltaRad;
    this.state.accelFwdMilliG = proposal.accelFwdMilliG;
    this.state.accelLatMilliG = proposal.accelLatMilliG;
    this.state.collided = collided;
    this.state.hitObstacleId = hitObstacleId;
    this.state.distanceTraveledMm += movedDist;

    // Count distinct collision onset events and compute accelerometer shock pulse
    if (collided && !this.prevCollided) {
      this.state.collisionCount += 1;
      // Scale impact speed (typical 50..300 mm/s) into a noticeable 600..2000 mg bumper impulse
      this.state.collisionShockMilliG = Math.min(2000, Math.round(impactSpeedMmPerSec * 8));
    } else if (collided) {
      // Sustained wall push damps residual shock
      this.state.collisionShockMilliG = Math.round(this.state.collisionShockMilliG * 0.7);
    } else {
      this.state.collisionShockMilliG = 0;
    }
    this.prevCollided = collided;

    // Append to trail when moved >= MIN_TRAIL_STEP_MM
    const last = this.state.trail[this.state.trail.length - 1];
    if (!last || Math.hypot(resolvedX - last.x, resolvedY - last.y) >= MIN_TRAIL_STEP_MM) {
      this.state.trail.push({
        x: Math.round(resolvedX * 10) / 10,
        y: Math.round(resolvedY * 10) / 10,
      });
      if (this.state.trail.length > MAX_TRAIL_POINTS) {
        this.state.trail.shift();
      }
    }
  }

  private pwmToTargetSpeed(signedPwm: number, maxSpeedMmPerSec: number, gain: number): number {
    const clamped = Math.max(-255, Math.min(255, signedPwm));
    const mag = Math.abs(clamped);
    if (mag === 0 || mag < this.profile.deadzonePwm) {
      return 0;
    }
    return (clamped / 255) * maxSpeedMmPerSec * gain;
  }
}
