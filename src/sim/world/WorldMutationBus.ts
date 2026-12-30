/**
 * Lock-free Single-Producer / Single-Consumer SharedArrayBuffer ring buffer
 * for live mid-run 2D Arena edits (dragging/adding/resizing/deleting obstacles,
 * painting matte-black or white floor strokes, moving start pose, clearing floor).
 *
 * Because MicroPython executes synchronously inside the Simulation Web Worker,
 * postMessage() commands queue until the script exits. Writing mutations into
 * this 4 KB SAB ring lets SimulationEngine apply edits within <= 2 ms even
 * while an infinite while True: loop is running!
 */

export const WORLD_MUTATION_OP = {
  DRAW_CAPSULE: 1,    // [x1, y1, x2, y2, radiusMm, color(0|255)]
  UPDATE_OBSTACLE: 2, // [obsIndex, x, y, widthOrRadius, height]
  ADD_OBSTACLE: 3,    // [kind(0=rect,1=circle), x, y, widthOrRadius, height, idNum]
  DELETE_OBSTACLE: 4, // [obsIndex]
  SET_START_POSE: 5,  // [x, y, thetaRad]
  CLEAR_FLOOR: 6,     // []
} as const;

export type WorldMutationOp = (typeof WORLD_MUTATION_OP)[keyof typeof WORLD_MUTATION_OP];

export interface WorldMutationRecord {
  op: WorldMutationOp;
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
}

const RING_CAPACITY = 128;
const FLOATS_PER_SLOT = 8; // [op, a, b, c, d, e, f, reserved]
const HEADER_BYTES = 2 * Int32Array.BYTES_PER_ELEMENT; // [writeSeq, readSeq]
const TOTAL_BYTES = HEADER_BYTES + RING_CAPACITY * FLOATS_PER_SLOT * Float32Array.BYTES_PER_ELEMENT;

export function createWorldMutationBuffer(): SharedArrayBuffer | null {
  if (typeof SharedArrayBuffer === 'undefined') {
    return null;
  }
  return new SharedArrayBuffer(TOTAL_BYTES);
}

export class WorldMutationBus {
  private readonly header: Int32Array;
  private readonly payload: Float32Array;

  constructor(sab: SharedArrayBuffer) {
    this.header = new Int32Array(sab, 0, 2);
    this.payload = new Float32Array(sab, HEADER_BYTES, RING_CAPACITY * FLOATS_PER_SLOT);
  }

  public clear(): void {
    const w = Atomics.load(this.header, 0);
    Atomics.store(this.header, 1, w);
  }

  /**
   * Main thread (producer): enqueue one world mutation atomically.
   * Returns false only if the ring buffer is momentarily full (>128 unread ops in 2 ms).
   */
  public push(
    op: WorldMutationOp,
    a = 0,
    b = 0,
    c = 0,
    d = 0,
    e = 0,
    f = 0
  ): boolean {
    const writeSeq = Atomics.load(this.header, 0);
    const readSeq = Atomics.load(this.header, 1);
    if (writeSeq - readSeq >= RING_CAPACITY) {
      return false;
    }

    const base = (writeSeq % RING_CAPACITY) * FLOATS_PER_SLOT;
    this.payload[base] = op;
    this.payload[base + 1] = a;
    this.payload[base + 2] = b;
    this.payload[base + 3] = c;
    this.payload[base + 4] = d;
    this.payload[base + 5] = e;
    this.payload[base + 6] = f;
    this.payload[base + 7] = 0;

    // Release fence via atomic store of writeSeq
    Atomics.store(this.header, 0, writeSeq + 1);
    return true;
  }

  /**
   * Simulation Worker (consumer): drain all pending mutations into callback.
   * Returns count of drained mutations.
   */
  public drain(handler: (rec: WorldMutationRecord) => void): number {
    let readSeq = Atomics.load(this.header, 1);
    const writeSeq = Atomics.load(this.header, 0);
    let count = 0;

    while (readSeq < writeSeq) {
      const base = (readSeq % RING_CAPACITY) * FLOATS_PER_SLOT;
      const op = Math.round(this.payload[base]) as WorldMutationOp;
      handler({
        op,
        a: this.payload[base + 1],
        b: this.payload[base + 2],
        c: this.payload[base + 3],
        d: this.payload[base + 4],
        e: this.payload[base + 5],
        f: this.payload[base + 6],
      });
      readSeq++;
      count++;
    }

    if (count > 0) {
      Atomics.store(this.header, 1, readSeq);
    }
    return count;
  }
}
