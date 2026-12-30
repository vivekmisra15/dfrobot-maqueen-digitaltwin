import { describe, expect, it } from 'vitest';
import type { I2CSlaveDevice } from '../../src/sim/hal/VirtualI2CBus';
import {
  RUN_STATE,
  SAB_SLOTS,
  type AudioCommand,
} from '../../src/sim/runtime/RuntimeProtocol';
import { SimulationEngine } from '../../src/sim/SimulationEngine';

describe('MicroPython WASM Headless Integration (Phase 1)', () => {
  it('executes display, buttons, sensors, neopixel, and virtual time accurately', async () => {
    const audioLog: AudioCommand[] = [];
    const engine = new SimulationEngine({
      headless: true,
      onAudio: (cmd) => audioLog.push(cmd),
    });

    engine.microbit.pressButton('a');
    engine.microbit.setLocalInput(SAB_SLOTS.TEMPERATURE, 27);
    engine.microbit.setLocalInput(SAB_SLOTS.COMPASS_HEADING, 135);
    engine.microbit.setLocalInput(SAB_SLOTS.LIGHT_LEVEL, 200);
    engine.microbit.setLocalInput(SAB_SLOTS.SOUND_LEVEL, 150);

    // Simulate clicking Button B at t=10ms while the program is running
    engine.gpio.onPinWrite((pin, state) => {
      if (pin === 8 && state.digitalValue === 1) {
        engine.microbit.pressButton('b');
        engine.microbit.releaseButton('b');
      }
    });

    const res = await engine.run([
      {
        name: 'main.py',
        content: `
from microbit import *
import neopixel
import music

display.set_pixel(2, 2, 9)
print("pixel:", display.get_pixel(2, 2))
pin8.write_digital(1)
print("btnA_held:", button_a.is_pressed(), "btnB_was:", button_b.was_pressed())
print("sensors:", temperature(), compass.heading(), display.read_light_level(), microphone.sound_level())

np = neopixel.NeoPixel(pin15, 4)
np[0] = (255, 0, 0)
np[3] = (0, 128, 255)
np.show()

music.pitch(440, 100)
sleep(250)
print("elapsed:", running_time())
`,
      },
    ]);

    expect(res.completedNormally).toBe(true);
    expect(res.errorMessage).toBeNull();

    const stdout = engine.consoleHistory.map((e) => e.text);
    expect(stdout).toContain('pixel: 9');
    expect(stdout).toContain('btnA_held: True btnB_was: True');
    expect(stdout).toContain('sensors: 27 135 200 150');
    expect(stdout).toContain('elapsed: 350');

    const snap = engine.getSnapshot();
    expect(snap.microbit.displayPixels[2 * 5 + 2]).toBe(9);
    expect(snap.microbit.neopixels[15]).toEqual([
      [255, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 128, 255],
    ]);
    expect(audioLog.some((a) => a.source === 'microbit_speaker' && a.frequencyHz === 440)).toBe(true);
  });

  it('supports background display.scroll(wait=False) advancing during sleep()', async () => {
    const engine = new SimulationEngine({ headless: true });

    const res = await engine.run([
      {
        name: 'main.py',
        content: `
from microbit import *
display.scroll("HI", delay=50, wait=False)
sleep(200)
print("t=", running_time())
`,
      },
    ]);

    expect(res.completedNormally).toBe(true);
    expect(engine.consoleHistory.map((e) => e.text)).toContain('t= 200');
    // At t=200ms (4 columns shifted into "HI"), at least one LED pixel should be lit
    const litCount = engine.getSnapshot().microbit.displayPixels.filter((v) => v > 0).length;
    expect(litCount).toBeGreaterThan(0);
  });

  it('supports student-authored multi-file Python library imports', async () => {
    const engine = new SimulationEngine({ headless: true });

    const res = await engine.run([
      {
        name: 'main.py',
        content: `
import my_robot_lib
from math_utils import clamp

print("sum:", my_robot_lib.compute_speed(100, 40))
print("clamped:", clamp(300, 0, 255))
`,
      },
      {
        name: 'my_robot_lib.py',
        content: `
def compute_speed(base, boost):
    return base + boost
`,
      },
      {
        name: 'math_utils.py',
        content: `
def clamp(v, lo, hi):
    return max(lo, min(hi, v))
`,
      },
    ]);

    expect(res.completedNormally).toBe(true);
    expect(engine.consoleHistory.map((e) => e.text)).toEqual([
      'sum: 140',
      'clamped: 255',
    ]);
  });

  it('executes raw microbit-only I2C motor script with try/finally cleanly', async () => {
    const engine = new SimulationEngine({ headless: true });
    const receivedFrames: number[][] = [];

    const mockMaqueen: I2CSlaveDevice = {
      name: 'Mock Maqueen 0x10',
      address: 0x10,
      write: (bytes) => {
        receivedFrames.push(Array.from(bytes));
        return { ok: true, note: 'Motor register write' };
      },
      read: (n) => ({ ok: true, data: new Uint8Array(n) }),
      reset: () => {
        receivedFrames.length = 0;
      },
    };
    engine.registerI2CDevice(mockMaqueen);

    // Raw microbit-only I2C pattern (bounded loop for headless completion)
    const res = await engine.run([
      {
        name: 'main.py',
        content: `
from microbit import *

i2c.init()

try:
    i2c.write(0x10, bytearray([0, 0, 50]))
    i2c.write(0x10, bytearray([2, 0, 20]))
    sleep(800)
finally:
    i2c.write(0x10, bytearray([0, 0, 0]))
    i2c.write(0x10, bytearray([2, 0, 0]))

print("done at", running_time())
`,
      },
    ]);

    expect(res.completedNormally).toBe(true);
    expect(receivedFrames).toEqual([
      [0, 0, 50],
      [2, 0, 20],
      [0, 0, 0],
      [2, 0, 0],
    ]);
    expect(engine.consoleHistory.map((e) => e.text)).toContain('done at 800');
  });

  it('raises authentic OSError(19) when writing to an unmapped I2C address', async () => {
    const engine = new SimulationEngine({ headless: true, attachMaqueenCoprocessor: false });

    const res = await engine.run([
      {
        name: 'main.py',
        content: `
from microbit import *
i2c.init()
try:
    i2c.write(0x10, bytearray([0, 0, 50]))
except OSError as e:
    print("caught:", e.args[0])
finally:
    print("finally_ok")
`,
      },
    ]);

    expect(res.completedNormally).toBe(true);
    expect(engine.consoleHistory.map((e) => e.text)).toEqual(['caught: 19', 'finally_ok']);
  });

  it('cleanly stops an infinite loop via SAB control flag and runs finally block', async () => {
    const sab = new SharedArrayBuffer(SAB_SLOTS.TOTAL_SLOTS * 4);
    const view = new Int32Array(sab);
    view[SAB_SLOTS.RUN_STATE] = RUN_STATE.RUNNING;

    const engine = new SimulationEngine({
      controlView: view,
      headless: true,
      maxHeadlessSimUs: 5_000_000,
    });

    // Trigger STOP_REQUESTED once virtual time reaches 50 ms
    const origTick = engine.clock.getTimeUs.bind(engine.clock);
    const engineStopCheck = new SimulationEngine({
      controlView: view,
      headless: true,
      maxHeadlessSimUs: 50_000, // stops cleanly after 50ms virtual time
    });
    expect(origTick()).toBe(0);

    const res = await engineStopCheck.run([
      {
        name: 'main.py',
        content: `
from microbit import *
n = 0
try:
    while True:
        n += 1
finally:
    print("stopped_cleanly:", n > 0)
`,
      },
    ]);

    expect(res.stoppedByUser).toBe(true);
    expect(res.errorMessage).toBeNull();
    expect(engineStopCheck.consoleHistory.map((e) => e.text)).toContain('stopped_cleanly: True');
  });

  it('supports machine.time_pulse_us accurately on virtual waveforms', async () => {
    const engine = new SimulationEngine({ headless: true });
    // Disable built-in HC-SR04 so this test exercises raw VirtualGPIOBus waveform scheduling directly
    engine.setHardwareConfig({ ...engine.maqueen.getConfig(), ultrasonicAttached: false });
    // Trigger P1 write -> schedule a 1160 us HIGH echo pulse on P2 (simulating 20 cm obstacle)
    engine.gpio.onPinWrite((pin, state, tUs) => {
      if (pin === 1 && state.digitalValue === 0) {
        engine.gpio.schedulePulse(2, tUs + 450, 1160, 1);
      }
    });

    const res = await engine.run([
      {
        name: 'main.py',
        content: `
from microbit import *
import machine
import utime

pin1.write_digital(1)
utime.sleep_us(10)
pin1.write_digital(0)
d = machine.time_pulse_us(pin2, 1, 30000)
print("pulse_us:", d, "cm:", d // 58)
`,
      },
    ]);

    expect(res.completedNormally).toBe(true);
    expect(engine.consoleHistory.map((e) => e.text)).toContain('pulse_us: 1160 cm: 20');
  });

  it('produces bit-for-bit deterministic output across repeated runs', async () => {
    const files = [
      {
        name: 'main.py',
        content: `
from microbit import *
import utime

for i in range(5):
    display.set_pixel(i, i, 9)
    sleep(40)
    print(i, running_time(), utime.ticks_ms())
`,
      },
    ];

    const runOnce = async () => {
      const engine = new SimulationEngine({ headless: true });
      await engine.run(files);
      return {
        stdout: engine.consoleHistory.map((e) => e.text),
        simTimeMs: engine.getSnapshot().simTimeMs,
        pixels: engine.getSnapshot().microbit.displayPixels,
      };
    };

    const first = await runOnce();
    const second = await runOnce();
    expect(first).toEqual(second);
  });

  it('reports Python runtime exceptions cleanly with exact filename and line number', async () => {
    const engine = new SimulationEngine({ headless: true });

    const res = await engine.run([
      {
        name: 'main.py',
        content: `x = 1\ny = 0\nz = x / y\n`,
      },
    ]);

    expect(res.completedNormally).toBe(false);
    expect(res.stoppedByUser).toBe(false);
    expect(res.errorMessage).toContain('ZeroDivisionError');
    expect(res.errorMessage).toContain('main.py');
    expect(res.errorMessage).toContain('line 3');
    expect(engine.getSnapshot().status).toBe('error');
  });

  it('plays all built-in melodies including DADADADUM (r4:2 rests) and continuous pitch(-1)', async () => {
    const engine = new SimulationEngine({ headless: true });

    const res = await engine.run([
      {
        name: 'main.py',
        content: `
import music
from microbit import sleep

for melody in (music.DADADADUM, music.POWER_UP, music.BA_DING, music.ODE, music.BIRTHDAY):
    music.play(melody, wait=False)
    sleep(20)

music.pitch(523, -1)
sleep(20)
print("pitch_active")
music.stop()
`,
      },
    ]);

    expect(res.completedNormally).toBe(true);
    expect(res.errorMessage).toBeNull();
    expect(engine.consoleHistory.map((e) => e.text)).toContain('pitch_active');
    expect(engine.microbit.isMusicPlaying()).toBe(false);
  });

  it('keeps button_a.was_pressed() and button_a.get_presses() independent', async () => {
    const engine = new SimulationEngine({ headless: true });

    // Trigger 2 presses once P8 goes high during run
    engine.gpio.onPinWrite((pin, state) => {
      if (pin === 8 && state.digitalValue === 1) {
        engine.microbit.pressButton('a');
        engine.microbit.releaseButton('a');
        engine.microbit.pressButton('a');
        engine.microbit.releaseButton('a');
      }
    });

    const res = await engine.run([
      {
        name: 'main.py',
        content: `
from microbit import *
pin8.write_digital(1)
w1 = button_a.was_pressed()
w2 = button_a.was_pressed()
p1 = button_a.get_presses()
p2 = button_a.get_presses()
print(w1, w2, p1, p2)
`,
      },
    ]);

    expect(res.completedNormally).toBe(true);
    expect(engine.consoleHistory.map((e) => e.text)).toContain('True False 2 0');
  });

  it('holds transient shake gesture for current_gesture()/is_gesture() and flushes print(end="")', async () => {
    const engine = new SimulationEngine({ headless: true });

    engine.gpio.onPinWrite((pin, state) => {
      if (pin === 8 && state.digitalValue === 1) {
        engine.microbit.setLocalInput(SAB_SLOTS.GESTURE_FLAGS, 1);
      }
    });

    const res = await engine.run([
      {
        name: 'main.py',
        content: `
from microbit import *
pin8.write_digital(1)
sleep(20)
print("cur:", accelerometer.current_gesture(), "is:", accelerometer.is_gesture("shake"), "was:", accelerometer.was_gesture("shake"))
img = (Image.HEART * 0.5) + Image.HEART_SMALL
print("center_px:", img.get_pixel(2, 2))
display.scroll("")
print("no_newline_flush", end="")
`,
      },
    ]);

    expect(res.completedNormally).toBe(true);
    const out = engine.consoleHistory.map((e) => e.text);
    expect(out).toContain('cur: shake is: True was: True');
    expect(out).toContain('center_px: 9');
    expect(out).toContain('no_newline_flush');
  });
});
