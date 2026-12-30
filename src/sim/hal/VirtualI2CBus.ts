import type { I2CTransaction } from '../runtime/RuntimeProtocol';

export interface I2CSlaveDevice {
  readonly name: string;
  readonly address: number;
  write(bytes: Uint8Array, simTimeUs: number): { ok: boolean; note?: string };
  read(length: number, simTimeUs: number): { ok: boolean; data: Uint8Array; note?: string };
  reset(): void;
}

export interface SourceLocation {
  file?: string;
  line?: number;
}

/**
 * Virtual 7-bit I2C Master Bus (micro:bit V2 external I2C on P19=SCL, P20=SDA).
 * Never silently ignores missing devices: unmapped addresses return -19 (ENODEV)
 * so MicroPython raises authentic `OSError(19)`.
 */
export class VirtualI2CBus {
  private readonly devices = new Map<number, I2CSlaveDevice>();
  private readonly log: I2CTransaction[] = [];
  private readonly maxLogSize = 200;
  private nextTxId = 1;
  private freqHz = 100_000;
  private sdaPin = 20;
  private sclPin = 19;

  public registerDevice(device: I2CSlaveDevice): void {
    this.devices.set(device.address & 0x7f, device);
  }

  public unregisterDevice(address: number): void {
    this.devices.delete(address & 0x7f);
  }

  public getRegisteredAddresses(): number[] {
    return Array.from(this.devices.keys()).sort((a, b) => a - b);
  }

  public reset(): void {
    this.log.length = 0;
    this.nextTxId = 1;
    this.freqHz = 100_000;
    this.sdaPin = 20;
    this.sclPin = 19;
    for (const dev of this.devices.values()) {
      dev.reset();
    }
  }

  public init(
    freq: number,
    sda: number,
    scl: number,
    simTimeUs: number,
    loc?: SourceLocation
  ): number {
    this.freqHz = freq;
    this.sdaPin = sda;
    this.sclPin = scl;
    this.pushLog({
      simTimeMs: Math.floor(simTimeUs / 1000),
      op: 'init',
      addr: 0,
      bytes: [],
      ok: true,
      note: `freq=${this.freqHz}Hz, sda=P${this.sdaPin}, scl=P${this.sclPin}`,
      sourceFile: loc?.file,
      sourceLine: loc?.line,
    });
    return 0;
  }

  public scan(simTimeUs: number, loc?: SourceLocation): number[] {
    const found = this.getRegisteredAddresses();
    this.pushLog({
      simTimeMs: Math.floor(simTimeUs / 1000),
      op: 'scan',
      addr: 0,
      bytes: found,
      ok: true,
      note: found.length ? `Found: ${found.map((a) => `0x${a.toString(16).padStart(2, '0')}`).join(', ')}` : 'No I2C devices found',
      sourceFile: loc?.file,
      sourceLine: loc?.line,
    });
    return found;
  }

  /**
   * Returns 0 on success, or -19 (ENODEV) if no slave exists at `addr`.
   */
  public write(
    addr: number,
    bytes: Uint8Array,
    simTimeUs: number,
    loc?: SourceLocation
  ): number {
    const cleanAddr = addr & 0x7f;
    const device = this.devices.get(cleanAddr);
    if (!device) {
      this.pushLog({
        simTimeMs: Math.floor(simTimeUs / 1000),
        op: 'write',
        addr: cleanAddr,
        bytes: Array.from(bytes),
        ok: false,
        errorCode: 19,
        note: `No I2C device at 0x${cleanAddr.toString(16).padStart(2, '0')} (ENODEV)`,
        sourceFile: loc?.file,
        sourceLine: loc?.line,
      });
      return -19;
    }

    const res = device.write(bytes, simTimeUs);
    this.pushLog({
      simTimeMs: Math.floor(simTimeUs / 1000),
      op: 'write',
      addr: cleanAddr,
      bytes: Array.from(bytes),
      ok: res.ok,
      errorCode: res.ok ? undefined : 5,
      note: res.note ?? device.name,
      sourceFile: loc?.file,
      sourceLine: loc?.line,
    });
    return res.ok ? 0 : -5;
  }

  public read(
    addr: number,
    length: number,
    simTimeUs: number,
    loc?: SourceLocation
  ): { ok: boolean; errorCode?: number; data: Uint8Array } {
    const cleanAddr = addr & 0x7f;
    const device = this.devices.get(cleanAddr);
    if (!device) {
      this.pushLog({
        simTimeMs: Math.floor(simTimeUs / 1000),
        op: 'read',
        addr: cleanAddr,
        bytes: [],
        ok: false,
        errorCode: 19,
        note: `No I2C device at 0x${cleanAddr.toString(16).padStart(2, '0')} (ENODEV)`,
        sourceFile: loc?.file,
        sourceLine: loc?.line,
      });
      return { ok: false, errorCode: 19, data: new Uint8Array(0) };
    }

    const res = device.read(length, simTimeUs);
    this.pushLog({
      simTimeMs: Math.floor(simTimeUs / 1000),
      op: 'read',
      addr: cleanAddr,
      bytes: Array.from(res.data),
      ok: res.ok,
      errorCode: res.ok ? undefined : 5,
      note: res.note ?? device.name,
      sourceFile: loc?.file,
      sourceLine: loc?.line,
    });
    return { ok: res.ok, errorCode: res.ok ? undefined : 5, data: res.data };
  }

  public getRecentTransactions(limit = 40): I2CTransaction[] {
    return this.log.slice(-limit);
  }

  private pushLog(entry: Omit<I2CTransaction, 'id'>): void {
    this.log.push({ id: this.nextTxId++, ...entry });
    if (this.log.length > this.maxLogSize) {
      this.log.splice(0, this.log.length - this.maxLogSize);
    }
  }
}
