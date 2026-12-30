import { describe, expect, it } from 'vitest';
import {
  DEFAULT_HARDWARE_CONFIG,
  detectHardwareConfigConflicts,
} from '../../src/sim/hal/BoardProfiles';
import {
  packHardwareConfigFlags,
  SAB_SLOTS,
  type AudioCommand,
} from '../../src/sim/runtime/RuntimeProtocol';
import { SimulationEngine } from '../../src/sim/SimulationEngine';

describe('DFRobot Maqueen Lite 4.2 Hardware Integration (Phase 2)', () => {
  it('drives motors identically via raw I2C 0x10 and pure-MicroPython maqueen.py', async () => {
    const engine = new SimulationEngine({ headless: true });

    const res = await engine.run([
      {
        name: 'main.py',
        content: `
from microbit import *
import maqueen

print("scan:", i2c.scan())
print("ver:", maqueen.read_version())

# Raw I2C direct write (no maqueen helper)
i2c.write(0x10, bytearray([0x00, 0, 120]))
i2c.write(0x10, bytearray([0x02, 1, 90]))
sleep(20)
`,
      },
    ]);

    expect(res.completedNormally).toBe(true);
    expect(engine.consoleHistory.map((e) => e.text)).toContain('scan: [16]');
    expect(engine.consoleHistory.map((e) => e.text)).toContain('ver: V4.2');

    const snap1 = engine.getSnapshot().maqueen;
    expect(snap1.leftMotor).toEqual({ direction: 'forward', pwm: 120, signedSpeed: 120 });
    expect(snap1.rightMotor).toEqual({ direction: 'backward', pwm: 90, signedSpeed: -90 });

    // Now drive via maqueen.py helper and verify identical underlying hardware state
    const res2 = await engine.run([
      {
        name: 'main.py',
        content: `
import maqueen
maqueen.set_motor_speed(120, -90)
`,
      },
    ]);

    expect(res2.completedNormally).toBe(true);
    const snap2 = engine.getSnapshot().maqueen;
    expect(snap2.leftMotor).toEqual(snap1.leftMotor);
    expect(snap2.rightMotor).toEqual(snap1.rightMotor);
  });

  it('controls headlights (P8/P12), 4x RGB underglow (P15), and servos (0x14/0x15)', async () => {
    const engine = new SimulationEngine({
      headless: true,
      hardwareConfig: {
        ...DEFAULT_HARDWARE_CONFIG,
        servo1Attached: true,
        servo2Attached: true,
        expansion: { ...DEFAULT_HARDWARE_CONFIG.expansion },
      },
    });

    const res = await engine.run([
      {
        name: 'main.py',
        content: `
import maqueen
maqueen.set_headlights(maqueen.LEFT, 1)
maqueen.set_headlights(maqueen.RIGHT, 0)
maqueen.set_rgb_lights(0, 255, 10, 20)
maqueen.set_rgb_lights(2, 0, 128, 255)
maqueen.set_servo_angle(maqueen.S1, 45)
maqueen.set_servo_angle(maqueen.S2, 135)
`,
      },
    ]);

    expect(res.completedNormally).toBe(true);
    const mq = engine.getSnapshot().maqueen;
    expect(mq.headlightLeft).toBe(1);
    expect(mq.headlightRight).toBe(0);
    expect(mq.rgbLeds).toEqual([
      [255, 10, 20],
      [0, 0, 0],
      [0, 128, 255],
      [0, 0, 0],
    ]);
    expect(mq.servo1Angle).toBe(45);
    expect(mq.servo2Angle).toBe(135);
  });

  it('enforces P0 Buzzer physical slide switch and micro:bit V2 dual audio routing', async () => {
    const audio1: AudioCommand[] = [];
    const engineOn = new SimulationEngine({
      headless: true,
      hardwareConfig: {
        ...DEFAULT_HARDWARE_CONFIG,
        buzzerSwitchOn: true,
        expansion: { ...DEFAULT_HARDWARE_CONFIG.expansion },
      },
      onAudio: (cmd) => audio1.push(cmd),
    });

    await engineOn.run([
      {
        name: 'main.py',
        content: `
from microbit import speaker
import music, maqueen
music.pitch(440, 60)
speaker.off()
maqueen.play_buzzer(880, 60)
`,
      },
    ]);

    // music.pitch drove BOTH micro:bit V2 speaker and Maqueen P0 buzzer
    expect(audio1.some((a) => a.source === 'microbit_speaker' && a.frequencyHz === 440)).toBe(true);
    expect(audio1.some((a) => a.source === 'maqueen_buzzer' && a.action === 'tone')).toBe(true);

    // With physical P0 buzzer switch OFF, P0 writes must NOT activate maqueen_buzzer
    const audioOff: AudioCommand[] = [];
    const engineOff = new SimulationEngine({
      headless: true,
      hardwareConfig: {
        ...DEFAULT_HARDWARE_CONFIG,
        buzzerSwitchOn: false,
        expansion: { ...DEFAULT_HARDWARE_CONFIG.expansion },
      },
      onAudio: (cmd) => audioOff.push(cmd),
    });

    await engineOff.run([
      {
        name: 'main.py',
        content: `
import maqueen
maqueen.play_buzzer(880, 60)
`,
      },
    ]);

    expect(audioOff.some((a) => a.source === 'maqueen_buzzer' && a.action === 'tone')).toBe(false);
  });

  it('reads P13/P14 line sensors (0=black, 1=white) and HC-SR04 ultrasonic (P1/P2)', async () => {
    const engine = new SimulationEngine({ headless: true });
    engine.maqueen.setLocalLineSensors(0, 1);
    engine.maqueen.setLocalUltrasonicCm(42.5);

    const res = await engine.run([
      {
        name: 'main.py',
        content: `
import maqueen
print("lines:", maqueen.read_line_sensors())
print("dist:", maqueen.read_ultrasonic_distance())
`,
      },
    ]);

    expect(res.completedNormally).toBe(true);
    const out = engine.consoleHistory.map((e) => e.text);
    expect(out).toContain('lines: (0, 1)');
    expect(out).toContain('dist: 42.5');

    // Detached ultrasonic returns -1 timeout
    engine.setHardwareConfig({
      ...DEFAULT_HARDWARE_CONFIG,
      ultrasonicAttached: false,
      expansion: { ...DEFAULT_HARDWARE_CONFIG.expansion },
    });
    const resDetached = await engine.run([
      {
        name: 'main.py',
        content: `
import maqueen
print("detached:", maqueen.read_ultrasonic_distance())
`,
      },
    ]);
    expect(resDetached.completedNormally).toBe(true);
    expect(engine.consoleHistory.map((e) => e.text)).toContain('detached: -1');
  });

  it('decodes genuine 32-bit NEC IR pulse trains on P16 in pure MicroPython', async () => {
    const engine = new SimulationEngine({ headless: true });

    // Schedule NEC IR button press (0x0A = Up Arrow) when P8 pulses high
    engine.gpio.onPinWrite((pin, state, tUs) => {
      if (pin === 8 && state.digitalValue === 1) {
        engine.maqueen.triggerNECIrCode(0x0a, tUs);
      }
    });

    const res = await engine.run([
      {
        name: 'main.py',
        content: `
from microbit import pin8
import maqueen

pin8.write_digital(1)
code = maqueen.read_ir(timeout_ms=100)
print("ir_decoded:", code, code == maqueen.IR_UP)
`,
      },
    ]);

    expect(res.completedNormally).toBe(true);
    expect(engine.consoleHistory.map((e) => e.text)).toContain('ir_decoded: 10 True');
  });

  it('decodes a live NEC IR signal arriving MID-WAIT inside maqueen.read_ir()', async () => {
    const sab = new SharedArrayBuffer(36 * 4);
    const view = new Int32Array(sab);
    const engine = new SimulationEngine({ headless: true, controlView: view });

    // Intercept VirtualClock via SAB: fire IR command 0x0A once simTime reaches 40ms
    let fired = false;
    const origTick = engine.maqueen.tick.bind(engine.maqueen);
    engine.maqueen.tick = (simTimeUs: number) => {
      if (!fired && simTimeUs >= 40_000) {
        fired = true;
        Atomics.store(view, 27, 0x0a); // MAQUEEN_IR_CODE
        Atomics.add(view, 26, 1);      // MAQUEEN_IR_SEQ
      }
      origTick(simTimeUs);
    };

    const res = await engine.run([
      {
        name: 'main.py',
        content: `
import maqueen
code = maqueen.read_ir(timeout_ms=250)
print("mid_wait_ir:", code)
`,
      },
    ]);

    expect(res.completedNormally).toBe(true);
    expect(engine.consoleHistory.map((e) => e.text)).toContain('mid_wait_ir: 10');
  });

  it('detects physical pin-sharing conflicts and supports Gravity expansion & external I2C 0x48', async () => {
    const conflictingConfig = {
      ...DEFAULT_HARDWARE_CONFIG,
      buzzerSwitchOn: true,
      ultrasonicAttached: true,
      expansion: {
        p0: 'analog_in' as const,
        p1: 'digital_in' as const,
        p2: 'digital_out' as const,
        externalI2CDevice: true,
      },
    };
    const conflicts = detectHardwareConfigConflicts(conflictingConfig);
    expect(conflicts.map((c) => c.pin)).toEqual([0, 1, 2]);

    // Clean non-conflicting expansion config (buzzer switch OFF, ultrasonic detached)
    const cleanConfig = {
      ...DEFAULT_HARDWARE_CONFIG,
      buzzerSwitchOn: false,
      ultrasonicAttached: false,
      expansion: {
        p0: 'analog_in' as const,
        p1: 'digital_in' as const,
        p2: 'digital_out' as const,
        externalI2CDevice: true,
      },
    };
    expect(detectHardwareConfigConflicts(cleanConfig)).toEqual([]);

    const engine = new SimulationEngine({ headless: true, hardwareConfig: cleanConfig });
    engine.maqueen.setLocalExpansionInput(0, 777);
    engine.maqueen.setLocalExpansionInput(1, 1);

    const res = await engine.run([
      {
        name: 'main.py',
        content: `
from microbit import *
print("p0_analog:", pin0.read_analog())
print("p1_dig:", pin1.read_digital())
pin2.write_digital(1)
print("i2c_scan:", i2c.scan())
i2c.write(0x48, bytearray([99]))
print("ext_i2c:", i2c.read(0x48, 1)[0])
`,
      },
    ]);

    expect(res.completedNormally).toBe(true);
    const out = engine.consoleHistory.map((e) => e.text);
    expect(out).toContain('p0_analog: 777');
    expect(out).toContain('p1_dig: 1');
    expect(out).toContain('i2c_scan: [16, 72]');
    expect(out).toContain('ext_i2c: 99');
    expect(engine.getSnapshot().maqueen.expansionStates.p2.value).toBe(1);
    expect(engine.getSnapshot().maqueen.expansionStates.externalI2CValue).toBe(99);
  });

  it('allows custom student maqueen.py file to override built-in maqueen.py', async () => {
    const engine = new SimulationEngine({ headless: true });

    const res = await engine.run([
      {
        name: 'main.py',
        content: `
import maqueen
print("custom:", maqueen.custom_fn())
`,
      },
      {
        name: 'maqueen.py',
        content: `
def custom_fn():
    return "student-override-ok"
`,
      },
    ]);

    expect(res.completedNormally).toBe(true);
    expect(engine.consoleHistory.map((e) => e.text)).toContain('custom: student-override-ok');
  });

  it('applies SAB hardware config toggles (Buzzer P0 switch & External I2C) live mid-run', async () => {
    const sab = new SharedArrayBuffer(SAB_SLOTS.TOTAL_SLOTS * 4);
    const view = new Int32Array(sab);
    const audio: AudioCommand[] = [];
    const engine = new SimulationEngine({
      headless: true,
      controlView: view,
      onAudio: (cmd) => audio.push(cmd),
    });

    // At t >= 30ms mid-run, flip buzzerSwitchOn OFF and enable externalI2CDevice ON via SAB!
    let flipped = false;
    const origTick = engine.maqueen.tick.bind(engine.maqueen);
    engine.maqueen.tick = (simTimeUs: number) => {
      if (!flipped && simTimeUs >= 30_000) {
        flipped = true;
        const nextCfg = {
          ...DEFAULT_HARDWARE_CONFIG,
          buzzerSwitchOn: false,
          expansion: { ...DEFAULT_HARDWARE_CONFIG.expansion, externalI2CDevice: true },
        };
        Atomics.store(view, SAB_SLOTS.MAQUEEN_HW_FLAGS, packHardwareConfigFlags(nextCfg));
      }
      origTick(simTimeUs);
    };

    const res = await engine.run([
      {
        name: 'main.py',
        content: `
from microbit import i2c, sleep
import maqueen
maqueen.play_buzzer(500, 0)
print("scan_before:", i2c.scan())
sleep(50)
print("scan_after:", i2c.scan())
`,
      },
    ]);

    expect(res.completedNormally).toBe(true);
    const out = engine.consoleHistory.map((e) => e.text);
    expect(out).toContain('scan_before: [16]');
    expect(out).toContain('scan_after: [16, 72]');
    expect(engine.getSnapshot().maqueen.buzzerActive).toBe(false);
    expect(audio.some((a) => a.source === 'maqueen_buzzer' && a.action === 'stop')).toBe(true);
  });

  it('updates P0 buzzer frequency live when set_analog_period_microseconds changes mid-tone', async () => {
    const audio: AudioCommand[] = [];
    const engine = new SimulationEngine({
      headless: true,
      onAudio: (cmd) => audio.push(cmd),
    });

    const res = await engine.run([
      {
        name: 'main.py',
        content: `
from microbit import pin0, sleep
pin0.set_analog_period_microseconds(2500) # 400 Hz
pin0.write_analog(512)
sleep(20)
pin0.set_analog_period_microseconds(1000) # 1000 Hz live sweep without re-writing analog
sleep(20)
pin0.write_analog(0)
`,
      },
    ]);

    expect(res.completedNormally).toBe(true);
    const freqs = audio
      .filter((a) => a.source === 'maqueen_buzzer' && a.action === 'tone')
      .map((a) => a.frequencyHz);
    expect(freqs).toContain(400);
    expect(freqs).toContain(1000);
  });

  it('preserves normal digital read-back on P0/P1/P2 when no Gravity expansion is attached and restores P16 idle HIGH', async () => {
    const engine = new SimulationEngine({ headless: true });
    engine.gpio.onPinWrite((pin, state, tUs) => {
      if (pin === 8 && state.digitalValue === 1) {
        engine.maqueen.triggerNECIrCode(0x05, tUs);
      }
    });

    const res = await engine.run([
      {
        name: 'main.py',
        content: `
from microbit import pin0, pin8, pin16, sleep
import maqueen
print("p16_before:", pin16.read_digital())
pin0.write_digital(1)
print("p0_readback:", pin0.read_digital())
pin8.write_digital(1)
code = maqueen.read_ir(timeout_ms=100)
sleep(2) # let trailing 562 us NEC stop bit complete
print("ir_code:", code, "p16_after:", pin16.read_digital())
`,
      },
    ]);

    expect(res.completedNormally).toBe(true);
    const out = engine.consoleHistory.map((e) => e.text);
    expect(out).toContain('p16_before: 1');
    expect(out).toContain('p0_readback: 1');
    expect(out).toContain('ir_code: 5 p16_after: 1');
  });
});
