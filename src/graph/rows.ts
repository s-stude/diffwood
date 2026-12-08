// Compact, append-only graph rows (docs/plans/completed/m3-graph.md, Design → Compact rows).
// Lane numbers are Uint32: Uint16 would wrap lane 65 536 to 0.

export const MERGE = 1;
export const BOUNDARY = 2;
export const TIP = 4;

export type Row = {
  col: number;
  flags: number;
  through: number[];
  ins: number[];
  outs: number[];
};

class U32 {
  a = new Uint32Array(16);
  n = 0;
  push(v: number) {
    if (this.n === this.a.length) {
      const b = new Uint32Array(this.a.length * 2);
      b.set(this.a);
      this.a = b;
    }
    this.a[this.n++] = v;
  }
}

class U8 {
  a = new Uint8Array(16);
  n = 0;
  push(v: number) {
    if (this.n === this.a.length) {
      const b = new Uint8Array(this.a.length * 2);
      b.set(this.a);
      this.a = b;
    }
    this.a[this.n++] = v;
  }
}

export class GraphRows {
  private col = new U32();
  private flags = new U8();
  private throughStart = new U32();
  private edgeStart = new U32();
  private outStart = new U32();
  private throughPool = new U32();
  private edgePool = new U32();

  constructor() {
    this.throughStart.push(0);
    this.edgeStart.push(0);
  }

  get length(): number {
    return this.col.n;
  }

  append(rows: readonly Row[]) {
    for (const r of rows) this.push(r);
  }

  push(r: Row) {
    this.col.push(r.col);
    this.flags.push(r.flags);
    let words = 0;
    for (const lane of r.through) words = Math.max(words, (lane >>> 5) + 1);
    const base = this.throughPool.n;
    for (let w = 0; w < words; w++) this.throughPool.push(0);
    const bits = this.throughPool.a;
    for (const lane of r.through) bits[base + (lane >>> 5)] |= 1 << (lane & 31);
    this.throughStart.push(this.throughPool.n);
    for (const lane of r.ins) this.edgePool.push(lane);
    this.outStart.push(this.edgePool.n);
    for (const lane of r.outs) this.edgePool.push(lane);
    this.edgeStart.push(this.edgePool.n);
  }

  rowAt(i: number): Row {
    if (!(i >= 0 && i < this.length)) throw new RangeError(`row ${i} of ${this.length}`);
    const through: number[] = [];
    const bits = this.throughPool.a;
    const from = this.throughStart.a[i];
    const to = this.throughStart.a[i + 1];
    for (let w = from; w < to; w++) {
      let word = bits[w];
      while (word !== 0) {
        const low = word & -word;
        through.push((w - from) * 32 + 31 - Math.clz32(low));
        word = (word ^ low) >>> 0;
      }
    }
    const edges = this.edgePool.a;
    const e0 = this.edgeStart.a[i];
    const mid = this.outStart.a[i];
    const e1 = this.edgeStart.a[i + 1];
    return {
      col: this.col.a[i],
      flags: this.flags.a[i],
      through,
      ins: Array.from(edges.subarray(e0, mid)),
      outs: Array.from(edges.subarray(mid, e1)),
    };
  }

  bytes(): number {
    return [
      this.col,
      this.flags,
      this.throughStart,
      this.edgeStart,
      this.outStart,
      this.throughPool,
      this.edgePool,
    ].reduce((sum, v) => sum + v.a.byteLength, 0);
  }
}
