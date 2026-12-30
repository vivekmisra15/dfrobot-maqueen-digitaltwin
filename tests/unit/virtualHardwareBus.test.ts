import { describe, expect, it } from 'vitest';
import { VirtualClock } from '../../src/sim/clock/VirtualClock';
import { VirtualGPIOBus } from '../../src/sim/hal/VirtualGPIOBus';
import { VirtualI2CBus, type I2CSlaveDevice } from '../../src/sim/hal/VirtualI2CBus';
import type { HardwareEvent } from '../../src/sim/runtime/RuntimeProtocol';

describe('VirtualGPIOBus', () => {
  it('tracks digital, analog, PWM, and NeoPixel state', () => {
    const gpio = new VirtualGPIOBus();
    gpio.writeDigital(8, 1, 1000);
    expect(gpio.readDigital(8, 1000)).toBe(1);

    gpio.setAnalogPeriodUs(0, 2272);
    gpio.writeAnalog(0, 512, 2000);
    const snap = gpio.getPinsSnapshot();
    expect(snap[0].mode).toBe('pwm_out');
    expect(snap[0].analogValue).toBe(512);
    expect(snap[0].pwmPeriodUs).toBe(2272);

    gpio.writeNeoPixel(15, [[255, 0, 128], [0, 255, 0]], 3000);
    expect(gpio.getNeoPixelsSnapshot()[15]).toEqual([[255, 0, 128], [0, 255, 0]]);
  });

  it('logs a conflict warning when LED-matrix shared pins are used while display is ON', () => {
    const events: Array<{ cat: HardwareEvent['category']; sev: HardwareEvent['severity']; msg: string }> = [];
    const gpio = new VirtualGPIOBus((cat, sev, msg) => events.push({ cat, sev, msg }));
    gpio.setDisplayActiveCheck(() => true);

    gpio.writeDigital(3, 1, 0);
    expect(events.some((e) => e.cat === 'conflict' && e.sev === 'warn' && e.msg.includes('P3'))).toBe(true);
  });

  it('measures scheduled microsecond pulses accurately and returns -2 on timeout', () => {
    const gpio = new VirtualGPIOBus();
    const clock = new VirtualClock({ headless: true });

    // Schedule a 1160 us HIGH echo pulse starting at t=450 us on P2
    gpio.schedulePulse(2, 450, 1160, 1);
    const measured = gpio.measurePulseUs(2, 1, 30_000, clock);
    expect(measured).toBe(1160);
    expect(clock.getTimeUs()).toBe(1610);

    // No further pulse -> timeout returns -2
    const timeoutRes = gpio.measurePulseUs(2, 1, 5_000, clock);
    expect(timeoutRes).toBe(-2);
  });
});

describe('VirtualI2CBus', () => {
  it('returns ENODEV (-19) for unmapped addresses and routes cleanly to registered slaves', () => {
    const bus = new VirtualI2CBus();
    expect(bus.scan(0)).toEqual([]);
    expect(bus.write(0x10, new Uint8Array([0, 0, 50]), 1000)).toBe(-19);

    const written: number[][] = [];
    const mockSlave: I2CSlaveDevice = {
      name: 'Mock Maqueen 0x10',
      address: 0x10,
      write: (bytes) => {
        written.push(Array.from(bytes));
        return { ok: true, note: 'Motor cmd' };
      },
      read: (len) => ({ ok: true, data: new Uint8Array(len).fill(0x42) }),
      reset: () => {
        written.length = 0;
      },
    };

    bus.registerDevice(mockSlave);
    expect(bus.scan(2000)).toEqual([0x10]);
    expect(bus.write(0x10, new Uint8Array([0, 0, 50]), 3000)).toBe(0);
    expect(written).toEqual([[0, 0, 50]]);

    const rd = bus.read(0x10, 2, 4000);
    expect(rd.ok).toBe(true);
    expect(Array.from(rd.data)).toEqual([0x42, 0x42]);
  });
});
