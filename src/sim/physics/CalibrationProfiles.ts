/**
 * Physical dimensions and electromechanical calibration profiles for
 * DFRobot Maqueen Lite V4.2 (ROB0148).
 *
 * Baseline constants come from verified DFRobot documentation (43 mm wheels,
 * 133 RPM 1:150 N20 motors, ~85x85 mm shell) with bench-tunable parameters
 * isolated here so physical calibration never requires code changes (ADR-007).
 */

export type PhysicsMode = 'ideal' | 'realistic';

export interface RobotGeometry {
  chassisLengthMm: number;
  chassisWidthMm: number;
  collisionRadiusMm: number;
  wheelDiameterMm: number;
  trackWidthMm: number;            // Center-to-center distance between left & right tires
  lineSensorForwardMm: number;     // Forward offset from drive axle midpoint
  lineSensorHalfSpacingMm: number; // Half lateral spacing between P13 (L) and P14 (R)
  lineSensorSpotRadiusMm: number;  // Optical spot radius sampled on floor
  ultrasonicForwardMm: number;     // HC-SR04 emitter offset forward from drive axle
  ultrasonicHalfAngleDeg: number;  // ±15° half-angle cone
  ultrasonicRayCount: number;      // Number of rays across cone
}

export interface CalibrationProfile {
  mode: PhysicsMode;
  label: string;
  geometry: RobotGeometry;
  /** Maximum no-load wheel speed in RPM at nominalVoltage (verified 133 RPM for N20 1:150). */
  maxWheelRpm: number;
  nominalVoltage: number;
  batteryVoltage: number;
  /** Breakaway PWM threshold (0..255) below which gear stiction holds the wheel stopped. */
  deadzonePwm: number;
  /** First-order motor/chassis velocity lag time constant in milliseconds (0 = instant). */
  motorTimeConstantMs: number;
  /** Independent motor gain multipliers (realistic mode models slight L/R N20 mismatch). */
  leftMotorGain: number;
  rightMotorGain: number;
  /** Optional deterministic HC-SR04 measurement jitter amplitude in cm (0 = exact). */
  ultrasonicNoiseCm: number;
}

export const MAQUEEN_LITE_V4_2_GEOMETRY: RobotGeometry = {
  chassisLengthMm: 85,
  chassisWidthMm: 85,
  collisionRadiusMm: 43,
  wheelDiameterMm: 43,
  trackWidthMm: 74,
  lineSensorForwardMm: 30,
  lineSensorHalfSpacingMm: 8,
  lineSensorSpotRadiusMm: 2.5,
  ultrasonicForwardMm: 42,
  ultrasonicHalfAngleDeg: 15,
  ultrasonicRayCount: 9,
};

export const IDEAL_CALIBRATION_PROFILE: CalibrationProfile = {
  mode: 'ideal',
  label: 'Ideal Mode (Zero Drift)',
  geometry: { ...MAQUEEN_LITE_V4_2_GEOMETRY },
  maxWheelRpm: 133,
  nominalVoltage: 4.5,
  batteryVoltage: 4.5,
  deadzonePwm: 0,
  motorTimeConstantMs: 0,
  leftMotorGain: 1.0,
  rightMotorGain: 1.0,
  ultrasonicNoiseCm: 0,
};

export const REALISTIC_CALIBRATION_PROFILE: CalibrationProfile = {
  mode: 'realistic',
  label: 'Realistic Maqueen Mode',
  geometry: { ...MAQUEEN_LITE_V4_2_GEOMETRY },
  maxWheelRpm: 133,
  nominalVoltage: 4.5,
  batteryVoltage: 4.2,
  deadzonePwm: 32,
  motorTimeConstantMs: 65,
  leftMotorGain: 1.0,
  rightMotorGain: 0.965,
  ultrasonicNoiseCm: 0.3,
};

export function getCalibrationProfile(mode: PhysicsMode): CalibrationProfile {
  return mode === 'realistic'
    ? {
        ...REALISTIC_CALIBRATION_PROFILE,
        geometry: { ...REALISTIC_CALIBRATION_PROFILE.geometry },
      }
    : {
        ...IDEAL_CALIBRATION_PROFILE,
        geometry: { ...IDEAL_CALIBRATION_PROFILE.geometry },
      };
}

/**
 * Theoretical maximum linear wheel speed in mm/s at current battery voltage.
 */
export function computeMaxLinearSpeedMmPerSec(profile: CalibrationProfile): number {
  const circumferenceMm = Math.PI * profile.geometry.wheelDiameterMm;
  const voltageFactor = Math.max(0.5, Math.min(1.25, profile.batteryVoltage / profile.nominalVoltage));
  return (profile.maxWheelRpm / 60) * circumferenceMm * voltageFactor;
}
