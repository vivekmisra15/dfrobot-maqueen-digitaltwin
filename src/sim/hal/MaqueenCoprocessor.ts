import type { HardwareEvent, MotorChannelSnapshot } from '../runtime/RuntimeProtocol';
import { MAQUEEN_LITE_V4_2_PINS, type HardwareConfig } from './BoardProfiles';
import type { I2CSlaveDevice } from './VirtualI2CBus';

export type CoprocessorEventLogger = (
  category: HardwareEvent['category'],
  severity: HardwareEvent['severity'],
  message: string
) => void;

/**
 * Virtual DFRobot Maqueen Lite 4.2 Onboard Motor & Servo Coprocessor (I2C 0x10).
 *
 * Verified register map (DFRobot/pxt-maqueen):
 *   0x00: [0x00, dir, speed]          -> Left Motor (dir: 0=FWD, 1=REV; speed: 0..255)
 *   0x02: [0x02, dir, speed]          -> Right Motor (dir: 0=FWD, 1=REV; speed: 0..255)
 *   0x00: [0x00, dL, sL, dR, sR]      -> Contiguous dual-motor write (0x00..0x03)
 *   0x14: [0x14, angle]               -> Servo S1 (0..180 deg)
 *   0x15: [0x15, angle]               -> Servo S2 (0..180 deg)
 *   0x32 / 0x33:                      -> Firmware version length / ASCII string ("V4.2")
 */
export class MaqueenCoprocessor implements I2CSlaveDevice {
  public readonly name = 'Maqueen Lite 4.2 Coprocessor';
  public readonly address = MAQUEEN_LITE_V4_2_PINS.COPROCESSOR_I2C_ADDR;

  private readonly versionBytes = new TextEncoder().encode('V4.2');
  private selectedReadReg = 0;

  private leftDir: 0 | 1 = 0;
  private leftPwm = 0;
  private rightDir: 0 | 1 = 0;
  private rightPwm = 0;
  private servo1Angle = 90;
  private servo2Angle = 90;

  private config: HardwareConfig;
  private readonly logEvent?: CoprocessorEventLogger;

  constructor(config: HardwareConfig, logEvent?: CoprocessorEventLogger) {
    this.config = config;
    this.logEvent = logEvent;
  }

  public setConfig(config: HardwareConfig): void {
    this.config = config;
  }

  public reset(): void {
    this.selectedReadReg = 0;
    this.leftDir = 0;
    this.leftPwm = 0;
    this.rightDir = 0;
    this.rightPwm = 0;
    this.servo1Angle = 90;
    this.servo2Angle = 90;
  }

  public emergencyStopMotors(): void {
    this.leftPwm = 0;
    this.rightPwm = 0;
  }

  public write(bytes: Uint8Array): { ok: boolean; note?: string } {
    if (bytes.length === 0) {
      return { ok: true, note: 'Empty write to 0x10' };
    }

    const reg = bytes[0];
    this.selectedReadReg = reg;

    // 1-byte register pointer select (precedes i2c.read for version info)
    if (bytes.length === 1) {
      return { ok: true, note: `Select reg 0x${reg.toString(16).padStart(2, '0')}` };
    }

    // Left Motor (0x00) — supports both 3-byte single and 5-byte contiguous dual-motor write
    if (reg === MAQUEEN_LITE_V4_2_PINS.REG_MOTOR_LEFT && bytes.length >= 3) {
      this.leftDir = bytes[1] ? 1 : 0;
      this.leftPwm = bytes[2] & 0xff;

      if (bytes.length >= 5) {
        this.rightDir = bytes[3] ? 1 : 0;
        this.rightPwm = bytes[4] & 0xff;
        return {
          ok: true,
          note: `Motors L:${this.formatMotor(this.leftDir, this.leftPwm)} R:${this.formatMotor(this.rightDir, this.rightPwm)}`,
        };
      }
      return {
        ok: true,
        note: `Left Motor -> ${this.formatMotor(this.leftDir, this.leftPwm)}`,
      };
    }

    // Right Motor (0x02)
    if (reg === MAQUEEN_LITE_V4_2_PINS.REG_MOTOR_RIGHT && bytes.length >= 3) {
      this.rightDir = bytes[1] ? 1 : 0;
      this.rightPwm = bytes[2] & 0xff;
      return {
        ok: true,
        note: `Right Motor -> ${this.formatMotor(this.rightDir, this.rightPwm)}`,
      };
    }

    // Servo S1 (0x14)
    if (reg === MAQUEEN_LITE_V4_2_PINS.REG_SERVO_S1 && bytes.length >= 2) {
      const clamped = Math.max(0, Math.min(180, bytes[1]));
      this.servo1Angle = clamped;
      if (!this.config.servo1Attached) {
        this.logEvent?.(
          'i2c',
          'warn',
          `Servo S1 commanded to ${clamped}°, but Servo S1 is detached in Hardware Config.`
        );
      }
      return { ok: true, note: `Servo S1 -> ${clamped}°` };
    }

    // Servo S2 (0x15)
    if (reg === MAQUEEN_LITE_V4_2_PINS.REG_SERVO_S2 && bytes.length >= 2) {
      const clamped = Math.max(0, Math.min(180, bytes[1]));
      this.servo2Angle = clamped;
      if (!this.config.servo2Attached) {
        this.logEvent?.(
          'i2c',
          'warn',
          `Servo S2 commanded to ${clamped}°, but Servo S2 is detached in Hardware Config.`
        );
      }
      return { ok: true, note: `Servo S2 -> ${clamped}°` };
    }

    this.logEvent?.(
      'i2c',
      'warn',
      `Unrecognized register 0x${reg.toString(16).padStart(2, '0')} written to Maqueen 0x10 (${bytes.length} bytes).`
    );
    return {
      ok: true,
      note: `Unknown reg 0x${reg.toString(16).padStart(2, '0')}`,
    };
  }

  public read(length: number): { ok: boolean; data: Uint8Array; note?: string } {
    const n = Math.max(0, Math.min(64, length));
    const data = new Uint8Array(n);

    if (this.selectedReadReg === MAQUEEN_LITE_V4_2_PINS.REG_VERSION_LEN) {
      if (n > 0) data[0] = this.versionBytes.length;
      return { ok: true, data, note: `Firmware version length (${this.versionBytes.length})` };
    }

    if (this.selectedReadReg === MAQUEEN_LITE_V4_2_PINS.REG_VERSION_DATA) {
      for (let i = 0; i < n && i < this.versionBytes.length; i++) {
        data[i] = this.versionBytes[i];
      }
      return { ok: true, data, note: 'Firmware version "V4.2"' };
    }

    // Default read-back of motor registers 0x00..0x03
    const regFile = [this.leftDir, this.leftPwm, this.rightDir, this.rightPwm];
    for (let i = 0; i < n; i++) {
      const idx = this.selectedReadReg + i;
      data[i] = idx < regFile.length ? regFile[idx] : 0;
    }
    return { ok: true, data, note: `Read reg 0x${this.selectedReadReg.toString(16).padStart(2, '0')}` };
  }

  public getLeftMotor(): MotorChannelSnapshot {
    if (this.leftPwm === 0) {
      return { direction: 'stopped', pwm: 0, signedSpeed: 0 };
    }
    return {
      direction: this.leftDir === 0 ? 'forward' : 'backward',
      pwm: this.leftPwm,
      signedSpeed: this.leftDir === 0 ? this.leftPwm : -this.leftPwm,
    };
  }

  public getRightMotor(): MotorChannelSnapshot {
    if (this.rightPwm === 0) {
      return { direction: 'stopped', pwm: 0, signedSpeed: 0 };
    }
    return {
      direction: this.rightDir === 0 ? 'forward' : 'backward',
      pwm: this.rightPwm,
      signedSpeed: this.rightDir === 0 ? this.rightPwm : -this.rightPwm,
    };
  }

  public getServo1Angle(): number {
    return this.servo1Angle;
  }

  public getServo2Angle(): number {
    return this.servo2Angle;
  }

  private formatMotor(dir: 0 | 1, pwm: number): string {
    if (pwm === 0) return 'STOP';
    return `${dir === 0 ? 'FWD' : 'REV'} PWM=${pwm}`;
  }
}

/**
 * Optional generic external I2C expansion device (0x48) simulating an attachable
 * 1-byte register sensor/actuator on the Maqueen 3.3V Gravity I2C expansion port.
 */
export class VirtualExternalI2CDevice implements I2CSlaveDevice {
  public readonly name = 'Gravity I2C Expansion Module';
  public readonly address = 0x48;
  private value = 42;

  public reset(): void {
    this.value = 42;
  }

  public getValue(): number {
    return this.value;
  }

  public write(bytes: Uint8Array): { ok: boolean; note?: string } {
    if (bytes.length > 0) {
      this.value = bytes[bytes.length - 1];
    }
    return { ok: true, note: `Gravity I2C set value=${this.value}` };
  }

  public read(length: number): { ok: boolean; data: Uint8Array; note?: string } {
    const data = new Uint8Array(Math.max(0, length));
    if (data.length > 0) data[0] = this.value;
    return { ok: true, data, note: `Gravity I2C read value=${this.value}` };
  }
}
