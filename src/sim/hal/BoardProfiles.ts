/**
 * Versioned Hardware Profile and Configurable Attachment Schema.
 * Strictly isolates Maqueen Lite V4.2 (ROB0148) from V5 / Plus revisions (ADR-001).
 */

export type BoardProfileId = 'maqueen-lite-v4.2';

export type GravityDeviceType =
  | 'none'
  | 'digital_in'
  | 'digital_out'
  | 'analog_in'
  | 'pwm_out';

export interface GravityExpansionConfig {
  p0: GravityDeviceType;
  p1: GravityDeviceType;
  p2: GravityDeviceType;
  /** Optional generic external I2C sensor attached to the 3.3V Gravity I2C header (addr 0x48). */
  externalI2CDevice: boolean;
}

export interface HardwareConfig {
  profileId: BoardProfileId;
  /** Physical PCB slide switch connecting P0 to the Maqueen onboard passive buzzer. */
  buzzerSwitchOn: boolean;
  /** Optional plug-in HC-SR04 / SR04P ultrasonic module on the 4-pin header (occupies P1 & P2). */
  ultrasonicAttached: boolean;
  /** Optional micro-servo attached to S1 (I2C 0x10 reg 0x14). */
  servo1Attached: boolean;
  /** Optional micro-servo attached to S2 (I2C 0x10 reg 0x15). */
  servo2Attached: boolean;
  /** Configurable Gravity expansion devices on P0, P1, P2, and external I2C. */
  expansion: GravityExpansionConfig;
}

export interface PinConflict {
  pin: number;
  severity: 'error' | 'warn';
  devices: [string, string];
  message: string;
}

export const DEFAULT_HARDWARE_CONFIG: HardwareConfig = {
  profileId: 'maqueen-lite-v4.2',
  buzzerSwitchOn: true,
  ultrasonicAttached: true,
  servo1Attached: true,
  servo2Attached: false,
  expansion: {
    p0: 'none',
    p1: 'none',
    p2: 'none',
    externalI2CDevice: false,
  },
};

/**
 * Verified Maqueen Lite V4.2 (ROB0148) pin and I2C hardware map.
 */
export const MAQUEEN_LITE_V4_2_PINS = {
  BUZZER: 0,
  ULTRASONIC_TRIG: 1,
  ULTRASONIC_ECHO: 2,
  LED_LEFT: 8,
  LED_RIGHT: 12,
  LINE_LEFT: 13,
  LINE_RIGHT: 14,
  RGB_NEOPIXEL: 15,
  IR_RECEIVER: 16,
  I2C_SCL: 19,
  I2C_SDA: 20,
  COPROCESSOR_I2C_ADDR: 0x10,
  REG_MOTOR_LEFT: 0x00,
  REG_MOTOR_RIGHT: 0x02,
  REG_SERVO_S1: 0x14,
  REG_SERVO_S2: 0x15,
  REG_VERSION_LEN: 0x32,
  REG_VERSION_DATA: 0x33,
} as const;

/**
 * Standard DFRobot Mini NEC IR Remote key map (command byte -> label).
 */
export interface IRRemoteKey {
  code: number;
  label: string;
  shortLabel: string;
  row: number;
  col: number;
}

export const DFROBOT_IR_REMOTE_KEYS: IRRemoteKey[] = [
  { code: 0x00, label: 'Power', shortLabel: 'PWR', row: 0, col: 0 },
  { code: 0x01, label: 'VOL+', shortLabel: 'VOL+', row: 0, col: 1 },
  { code: 0x02, label: 'FUNC/STOP', shortLabel: 'FUNC', row: 0, col: 2 },
  { code: 0x04, label: 'Previous', shortLabel: '|<', row: 1, col: 0 },
  { code: 0x05, label: 'Play/Pause', shortLabel: '>||', row: 1, col: 1 },
  { code: 0x06, label: 'Next', shortLabel: '>|', row: 1, col: 2 },
  { code: 0x08, label: 'Down', shortLabel: '▼', row: 2, col: 0 },
  { code: 0x09, label: 'VOL-', shortLabel: 'VOL-', row: 2, col: 1 },
  { code: 0x0a, label: 'Up', shortLabel: '▲', row: 2, col: 2 },
  { code: 0x0c, label: '0', shortLabel: '0', row: 3, col: 0 },
  { code: 0x0d, label: 'EQ', shortLabel: 'EQ', row: 3, col: 1 },
  { code: 0x0e, label: 'ST/REPT', shortLabel: 'RPT', row: 3, col: 2 },
  { code: 0x10, label: '1', shortLabel: '1', row: 4, col: 0 },
  { code: 0x11, label: '2', shortLabel: '2', row: 4, col: 1 },
  { code: 0x12, label: '3', shortLabel: '3', row: 4, col: 2 },
  { code: 0x14, label: '4', shortLabel: '4', row: 5, col: 0 },
  { code: 0x15, label: '5', shortLabel: '5', row: 5, col: 1 },
  { code: 0x16, label: '6', shortLabel: '6', row: 5, col: 2 },
  { code: 0x18, label: '7', shortLabel: '7', row: 6, col: 0 },
  { code: 0x19, label: '8', shortLabel: '8', row: 6, col: 1 },
  { code: 0x1a, label: '9', shortLabel: '9', row: 6, col: 2 },
];

/**
 * Evaluate active physical pin-sharing conflicts for the current HardwareConfig (ADR-005).
 */
export function detectHardwareConfigConflicts(config: HardwareConfig): PinConflict[] {
  const conflicts: PinConflict[] = [];

  if (config.buzzerSwitchOn && config.expansion.p0 !== 'none') {
    conflicts.push({
      pin: 0,
      severity: 'error',
      devices: ['Onboard Buzzer (P0 Switch ON)', `Gravity P0 (${config.expansion.p0})`],
      message:
        'Pin P0 conflict: Maqueen onboard buzzer switch is ON while a Gravity expansion device is attached to P0. Turn the P0 Buzzer Switch OFF to use Gravity P0 cleanly.',
    });
  }

  if (config.ultrasonicAttached && config.expansion.p1 !== 'none') {
    conflicts.push({
      pin: 1,
      severity: 'error',
      devices: ['HC-SR04 Ultrasonic TRIG (P1)', `Gravity P1 (${config.expansion.p1})`],
      message:
        'Pin P1 conflict: HC-SR04 Ultrasonic sensor occupies P1 (TRIG). Detach HC-SR04 to use Gravity P1.',
    });
  }

  if (config.ultrasonicAttached && config.expansion.p2 !== 'none') {
    conflicts.push({
      pin: 2,
      severity: 'error',
      devices: ['HC-SR04 Ultrasonic ECHO (P2)', `Gravity P2 (${config.expansion.p2})`],
      message:
        'Pin P2 conflict: HC-SR04 Ultrasonic sensor occupies P2 (ECHO). Detach HC-SR04 to use Gravity P2.',
    });
  }

  return conflicts;
}
