// Rubik's Cube solver — make.fun rubiks-cube-solver-01-run-20261129 (Node 22, no dependencies).
//
// Two-phase Kociemba. Startup builds the corner/edge move tables, the coordinate move tables and
// four pruning tables; every cube is then searched in six whole-cube orientations (one per face on
// top) with a fixed node budget each, and the shortest answer that replays to solved is written.
// Every cut-off is a node count, never the clock, so two runs write the same bytes.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const IN = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const OUT = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
// The two-phase search saturates: beyond ~10M nodes the answer stops getting shorter, so a fixed,
// modest budget keeps the run near a third of the 60 s wall (room for a slower, harder final set)
// while still answering every cube. RUBIK_BUDGET remains a bench-only override.
const TOTAL_NODES = Number(process.env.RUBIK_BUDGET ?? 12000000);
const LOCAL_NODES = Number(process.env.RUBIK_LOCAL_NODES ?? 0);
const ORIENTATIONS = 6;
const DEBUG = !!process.env.RUBIK_DEBUG;

// ------------------------------------------------------------------ model (kit's cube.mjs facts)
const CP_MOVE = [
  [3, 0, 1, 2, 4, 5, 6, 7], [4, 1, 2, 0, 7, 5, 6, 3], [1, 5, 2, 3, 0, 4, 6, 7],
  [0, 1, 2, 3, 5, 6, 7, 4], [0, 2, 6, 3, 4, 1, 5, 7], [0, 1, 3, 7, 4, 5, 2, 6],
];
const CO_MOVE = [
  [0, 0, 0, 0, 0, 0, 0, 0], [2, 0, 0, 1, 1, 0, 0, 2], [1, 2, 0, 0, 2, 1, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0], [0, 1, 2, 0, 0, 2, 1, 0], [0, 0, 1, 2, 0, 0, 2, 1],
];
const EP_MOVE = [
  [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11], [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0],
  [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11], [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11],
  [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11], [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7],
];
const EO_MOVE = [
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1],
];
const CORNER_FACELET = [
  [8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11], [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51],
];
const EDGE_FACELET = [
  [5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25], [30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14],
];
const CORNER_COLOR = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
const EDGE_COLOR = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];
const FACE_OF = 'URFDLB';
const FACT = [1, 1, 2, 6, 24, 120, 720, 5040, 40320];

interface State {
  cp: Int8Array; co: Int8Array; ep: Int8Array; eo: Int8Array;
}
const blankState = (): State => ({
  cp: new Int8Array(8), co: new Int8Array(8), ep: new Int8Array(12), eo: new Int8Array(12),
});
const solvedState = (): State => {
  const s = blankState();
  for (let i = 0; i < 8; i += 1) s.cp[i] = i;
  for (let i = 0; i < 12; i += 1) s.ep[i] = i;
  return s;
};
const copyState = (s: State): State => ({
  cp: s.cp.slice(), co: s.co.slice(), ep: s.ep.slice(), eo: s.eo.slice(),
});

function parseCube(s: string): State | null {
  if (typeof s !== 'string' || !/^[URFDLB]{54}$/.test(s)) return null;
  const c = blankState();
  for (let i = 0; i < 8; i += 1) {
    let ori = 0;
    while (ori < 3) {
      const ch = s[CORNER_FACELET[i][ori]];
      if (ch === 'U' || ch === 'D') break;
      ori += 1;
    }
    if (ori === 3) return null;
    const a = s[CORNER_FACELET[i][(ori + 1) % 3]];
    const b = s[CORNER_FACELET[i][(ori + 2) % 3]];
    const first = s[CORNER_FACELET[i][ori]];
    const j = CORNER_COLOR.findIndex((cc) => cc[0] === first && cc[1] === a && cc[2] === b);
    if (j < 0) return null;
    c.cp[i] = j;
    c.co[i] = ori;
  }
  for (let i = 0; i < 12; i += 1) {
    const a = s[EDGE_FACELET[i][0]];
    const b = s[EDGE_FACELET[i][1]];
    let j = EDGE_COLOR.findIndex((ec) => ec[0] === a && ec[1] === b);
    let o = 0;
    if (j < 0) {
      j = EDGE_COLOR.findIndex((ec) => ec[0] === b && ec[1] === a);
      o = 1;
    }
    if (j < 0) return null;
    c.ep[i] = j;
    c.eo[i] = o;
  }
  return c;
}

/** The eighteen moves as flat corner/edge permutations, composed from the six quarter turns. */
const MC_CP = new Int8Array(18 * 8);
const MC_CO = new Int8Array(18 * 8);
const MC_EP = new Int8Array(18 * 12);
const MC_EO = new Int8Array(18 * 12);
/** The position each piece moves to, per move (piece id -> destination position). */
const MPOS = new Int8Array(18 * 12);
/** POSMOVE[m * 12 + p] = the position the piece sitting at slot p moves to. */
const POSMOVE = new Int8Array(18 * 12);

function composeMoves(): void {
  for (let face = 0; face < 6; face += 1) {
    for (let power = 0; power < 3; power += 1) {
      const m = face * 3 + power;
      let cp = [0, 1, 2, 3, 4, 5, 6, 7];
      let co = [0, 0, 0, 0, 0, 0, 0, 0];
      let ep = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
      let eo = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
      for (let t = 0; t <= power; t += 1) {
        const ncp = new Array<number>(8);
        const nco = new Array<number>(8);
        for (let to = 0; to < 8; to += 1) {
          ncp[to] = cp[CP_MOVE[face][to]];
          nco[to] = (co[CP_MOVE[face][to]] + CO_MOVE[face][to]) % 3;
        }
        const nep = new Array<number>(12);
        const neo = new Array<number>(12);
        for (let to = 0; to < 12; to += 1) {
          nep[to] = ep[EP_MOVE[face][to]];
          neo[to] = (eo[EP_MOVE[face][to]] + EO_MOVE[face][to]) % 2;
        }
        cp = ncp; co = nco; ep = nep; eo = neo;
      }
      for (let t = 0; t < 8; t += 1) { MC_CP[m * 8 + t] = cp[t]; MC_CO[m * 8 + t] = co[t]; }
      for (let t = 0; t < 12; t += 1) { MC_EP[m * 12 + t] = ep[t]; MC_EO[m * 12 + t] = eo[t]; }
      for (let t = 0; t < 12; t += 1) { MPOS[m * 12 + ep[t]] = t; POSMOVE[m * 12 + ep[t]] = t; }
      for (let to = 0; to < 12; to += 1) POSMOVE[m * 12 + MC_EP[m * 12 + to]] = to;
    }
  }
}

function applyTo(s: State, m: number): void {
  const cp = s.cp.slice();
  const co = s.co.slice();
  const ep = s.ep.slice();
  const eo = s.eo.slice();
  for (let to = 0; to < 8; to += 1) {
    const from = MC_CP[m * 8 + to];
    s.cp[to] = cp[from];
    s.co[to] = (co[from] + MC_CO[m * 8 + to]) % 3;
  }
  for (let to = 0; to < 12; to += 1) {
    const from = MC_EP[m * 12 + to];
    s.ep[to] = ep[from];
    s.eo[to] = (eo[from] + MC_EO[m * 12 + to]) % 2;
  }
}

function isSolved(s: State): boolean {
  for (let i = 0; i < 8; i += 1) if (s.cp[i] !== i || s.co[i] !== 0) return false;
  for (let i = 0; i < 12; i += 1) if (s.ep[i] !== i || s.eo[i] !== 0) return false;
  return true;
}

// ------------------------------------------------------------------ coordinates
const TWIST_N = 2187;
const FLIP_N = 2048;
const SLICE_N = 495;
const P8 = 40320;
const SP_N = 24;
const P2_MOVES = [0, 1, 2, 9, 10, 11, 4, 7, 13, 16]; // U U2 U' D D2 D' R2 F2 L2 B2

function encTwist(co: Int8Array): number {
  let v = 0;
  for (let i = 0; i < 7; i += 1) v = v * 3 + co[i];
  return v;
}
function decTwist(v: number, co: Int8Array): void {
  let sum = 0;
  for (let i = 6; i >= 0; i -= 1) { co[i] = v % 3; sum += co[i]; v = (v / 3) | 0; }
  co[7] = (3 - (sum % 3)) % 3;
}
function encFlip(eo: Int8Array): number {
  let v = 0;
  for (let i = 0; i < 11; i += 1) v = v * 2 + eo[i];
  return v;
}
function decFlip(v: number, eo: Int8Array): void {
  let sum = 0;
  for (let i = 10; i >= 0; i -= 1) { eo[i] = v & 1; sum += eo[i]; v >>= 1; }
  eo[11] = sum & 1;
}
const C2 = [0, 0, 1, 3, 6, 10, 15, 21, 28, 36, 45, 55];
const C3 = [0, 0, 0, 1, 4, 10, 20, 35, 56, 84, 120, 165];
const C4 = [0, 0, 0, 0, 1, 5, 15, 35, 70, 126, 210, 330];
const SLICE_SETS: number[][] = [];
const SLICE_OF_MASK = new Int16Array(4096).fill(-1);
for (let a = 0; a < 12; a += 1) for (let b = a + 1; b < 12; b += 1) for (let c = b + 1; c < 12; c += 1) for (let d = c + 1; d < 12; d += 1) {
  const idx = a + C2[b] + C3[c] + C4[d];
  SLICE_SETS[idx] = [a, b, c, d];
  SLICE_OF_MASK[(1 << a) | (1 << b) | (1 << c) | (1 << d)] = idx;
}
function encSlice(ep: Int8Array): number {
  let mask = 0;
  for (let p = 0; p < 12; p += 1) if (ep[p] >= 8) mask |= 1 << p;
  return SLICE_OF_MASK[mask];
}
function encPerm(arr: Int8Array, n: number): number {
  let idx = 0;
  for (let i = 0; i < n - 1; i += 1) {
    let smaller = 0;
    for (let j = i + 1; j < n; j += 1) if (arr[j] < arr[i]) smaller += 1;
    idx += smaller * FACT[n - 1 - i];
  }
  return idx;
}
function decPerm(idx: number, n: number, out: Int8Array): void {
  const pool: number[] = [];
  for (let i = 0; i < n; i += 1) pool.push(i);
  let rest = idx;
  for (let i = 0; i < n; i += 1) {
    const f = FACT[n - 1 - i];
    const k = (rest / f) | 0;
    rest -= k * f;
    out[i] = pool.splice(k, 1)[0];
  }
}

// ------------------------------------------------------------------ move + pruning tables
const TW_MOVE = new Int16Array(TWIST_N * 18);
const FL_MOVE = new Int16Array(FLIP_N * 18);
const SL_MOVE = new Int16Array(SLICE_N * 18);
const CP2_MOVE = new Uint16Array(P8 * 10);
const EP2_MOVE = new Uint16Array(P8 * 10);
const SP_MOVE = new Uint8Array(SP_N * 10);

function buildMoveTables(): void {
  const s = solvedState();
  const co = new Int8Array(8);
  const eo = new Int8Array(12);
  const perm = new Int8Array(12);

  for (let v = 0; v < TWIST_N; v += 1) {
    decTwist(v, co);
    for (let m = 0; m < 18; m += 1) {
      const out = new Int8Array(8);
      for (let to = 0; to < 8; to += 1) out[to] = (co[MC_CP[m * 8 + to]] + MC_CO[m * 8 + to]) % 3;
      TW_MOVE[v * 18 + m] = encTwist(out);
    }
  }
  for (let v = 0; v < FLIP_N; v += 1) {
    decFlip(v, eo);
    for (let m = 0; m < 18; m += 1) {
      const out = new Int8Array(12);
      for (let to = 0; to < 12; to += 1) out[to] = (eo[MC_EP[m * 12 + to]] + MC_EO[m * 12 + to]) % 2;
      FL_MOVE[v * 18 + m] = encFlip(out);
    }
  }
  for (let v = 0; v < SLICE_N; v += 1) {
    const set = SLICE_SETS[v];
    for (let m = 0; m < 18; m += 1) {
      let mask = 0;
      for (let k = 0; k < 4; k += 1) mask |= 1 << POSMOVE[m * 12 + set[k]];
      SL_MOVE[v * 18 + m] = SLICE_OF_MASK[mask];
    }
  }
  for (let v = 0; v < P8; v += 1) {
    decPerm(v, 8, perm);
    for (let mi = 0; mi < 10; mi += 1) {
      const m = P2_MOVES[mi];
      const out = new Int8Array(8);
      for (let to = 0; to < 8; to += 1) out[to] = perm[MC_CP[m * 8 + to]];
      CP2_MOVE[v * 10 + mi] = encPerm(out, 8);
      const outE = new Int8Array(8);
      for (let to = 0; to < 8; to += 1) outE[to] = perm[MC_EP[m * 12 + to]];
      EP2_MOVE[v * 10 + mi] = encPerm(outE, 8);
    }
  }
  for (let v = 0; v < SP_N; v += 1) {
    const sp = new Int8Array(4);
    decPerm(v, 4, sp);
    for (let mi = 0; mi < 10; mi += 1) {
      const m = P2_MOVES[mi];
      const out = new Int8Array(4);
      for (let to = 0; to < 4; to += 1) out[to] = sp[MC_EP[m * 12 + 8 + to] - 8];
      SP_MOVE[v * 10 + mi] = encPerm(out, 4);
    }
  }
  void s;
}

const TW_SLICE = new Uint8Array(TWIST_N * SLICE_N);
const FL_SLICE = new Uint8Array(FLIP_N * SLICE_N);
const CP_SP = new Uint8Array(P8 * SP_N);
const EP_SP = new Uint8Array(P8 * SP_N);

function bfs(dist: Uint8Array, goal: number, step: (cur: number, mi: number) => number, moves: number): void {
  dist.fill(255);
  const queue = new Int32Array(dist.length);
  let head = 0;
  let tail = 0;
  dist[goal] = 0;
  queue[tail] = goal;
  tail += 1;
  while (head < tail) {
    const cur = queue[head];
    head += 1;
    const nd = dist[cur] + 1;
    for (let mi = 0; mi < moves; mi += 1) {
      const nxt = step(cur, mi);
      if (dist[nxt] === 255) { dist[nxt] = nd; queue[tail] = nxt; tail += 1; }
    }
  }
}

function buildPruning(): void {
  bfs(TW_SLICE, 494, (cur, mi) => {
    const t = (cur / SLICE_N) | 0;
    const s = cur % SLICE_N;
    return TW_MOVE[t * 18 + mi] * SLICE_N + SL_MOVE[s * 18 + mi];
  }, 18);
  bfs(FL_SLICE, 494, (cur, mi) => {
    const f = (cur / SLICE_N) | 0;
    const s = cur % SLICE_N;
    return FL_MOVE[f * 18 + mi] * SLICE_N + SL_MOVE[s * 18 + mi];
  }, 18);
  bfs(CP_SP, 0, (cur, mi) => {
    const p = (cur / SP_N) | 0;
    const s = cur % SP_N;
    return CP2_MOVE[p * 10 + mi] * SP_N + SP_MOVE[s * 10 + mi];
  }, 10);
  bfs(EP_SP, 0, (cur, mi) => {
    const p = (cur / SP_N) | 0;
    const s = cur % SP_N;
    return EP2_MOVE[p * 10 + mi] * SP_N + SP_MOVE[s * 10 + mi];
  }, 10);
}

// ------------------------------------------------------------------ search
const OPP = [3, 4, 5, 0, 1, 2];
const INV_MOVE = new Array<number>(18);
for (let m = 0; m < 18; m += 1) INV_MOVE[m] = m % 3 === 0 ? m + 2 : m % 3 === 2 ? m - 2 : m;
const path1 = new Uint8Array(14);
const path2 = new Uint8Array(14);
let bestSeq: number[] = [];
let bestLen = 255;
let nodes = 0;
let nodeLimit = 0;
let p2limit = 0;

function p2dfs(cp: number, ep: number, sp: number, d1: number, depth: number, togo: number, lastFace: number): boolean {
  nodes += 1;
  if (nodes > nodeLimit) return false;
  if (togo === 0) {
    if (cp === 0 && ep === 0 && sp === 0) {
      if (d1 + depth < bestLen) {
        bestLen = d1 + depth;
        bestSeq = [];
        for (let i = 0; i < d1; i += 1) bestSeq.push(path1[i]);
        for (let i = 0; i < depth; i += 1) bestSeq.push(path2[i]);
      }
      return true;
    }
    return false;
  }
  const h2 = Math.max(CP_SP[cp * SP_N + sp], EP_SP[ep * SP_N + sp]);
  if (h2 > togo) return false;
  // Branch-and-bound the complete solution, not just the phase-two tail. Once an incumbent
  // exists, a branch whose phase-one prefix plus admissible phase-two lower bound cannot beat
  // it is dead; spending the deterministic node budget on it only delays a shorter solution.
  if (d1 + depth + h2 >= bestLen) return false;
  for (let mi = 0; mi < 10; mi += 1) {
    const m = P2_MOVES[mi];
    const face = (m / 3) | 0;
    if (face === lastFace) continue;
    if (face === OPP[lastFace] && face < lastFace) continue;
    const ncp = CP2_MOVE[cp * 10 + mi];
    const nep = EP2_MOVE[ep * 10 + mi];
    const nsp = SP_MOVE[sp * 10 + mi];
    if (Math.max(CP_SP[ncp * SP_N + nsp], EP_SP[nep * SP_N + nsp]) > togo - 1) continue;
    path2[depth] = m;
    if (p2dfs(ncp, nep, nsp, d1, depth + 1, togo - 1, face)) return true;
    if (nodes > nodeLimit) return false;
  }
  return false;
}

const rcp = new Int8Array(8);
const rco = new Int8Array(8);
const rep = new Int8Array(12);
const reo = new Int8Array(12);
const tcp = new Int8Array(8);
const tco = new Int8Array(8);
const tep = new Int8Array(12);
const teo = new Int8Array(12);
let leaves = 0;
function replayPath(start: State, count: number): void {
  rcp.set(start.cp); rco.set(start.co); rep.set(start.ep); reo.set(start.eo);
  for (let i = 0; i < count; i += 1) {
    const m = path1[i];
    for (let to = 0; to < 8; to += 1) {
      const from = MC_CP[m * 8 + to];
      tcp[to] = rcp[from];
      tco[to] = (rco[from] + MC_CO[m * 8 + to]) % 3;
    }
    for (let to = 0; to < 12; to += 1) {
      const from = MC_EP[m * 12 + to];
      tep[to] = rep[from];
      teo[to] = (reo[from] + MC_EO[m * 12 + to]) % 2;
    }
    rcp.set(tcp); rco.set(tco); rep.set(tep); reo.set(teo);
  }
}

function p1dfs(start: State, tw: number, fl: number, sl: number, d1: number, togo: number, lastFace: number): void {
  nodes += 1;
  if (nodes > nodeLimit) return;
  if (togo === 0) {
    if (tw !== 0 || fl !== 0 || sl !== 494) return;
    leaves += 1;
    replayPath(start, d1);
    const pc = encPerm(rcp, 8);
    const pe = encPerm(rep.subarray(0, 8), 8);
    const psp = encPerm(rep.subarray(8, 12), 4);
    const h2 = Math.max(CP_SP[pc * SP_N + psp], EP_SP[pe * SP_N + psp]);
    const cap = bestLen < 255 ? Math.min(14, bestLen - 1 - d1) : Math.min(12, h2 + 2);
    for (let d2 = h2; d2 <= cap; d2 += 1) {
      if (p2dfs(pc, pe, psp, d1, 0, d2, -1)) break;
      if (nodes > nodeLimit) return;
    }
    return;
  }
  const h1 = Math.max(TW_SLICE[tw * SLICE_N + sl], FL_SLICE[fl * SLICE_N + sl]);
  if (h1 > togo) return;
  // The phase-one distance is a lower bound for the whole solution. With an incumbent in hand,
  // reject a prefix as soon as prefix+lower-bound cannot improve it. This is especially useful in
  // the deeper phase-one ladder: it redirects the fixed node budget into branches that can still
  // produce a shorter total instead of merely longer phase-two tails.
  if (d1 + h1 >= bestLen) return;
  for (let m = 0; m < 18; m += 1) {
    const face = (m / 3) | 0;
    if (face === lastFace) continue;
    if (face === OPP[lastFace] && face < lastFace) continue;
    const nt = TW_MOVE[tw * 18 + m];
    const nf = FL_MOVE[fl * 18 + m];
    const ns = SL_MOVE[sl * 18 + m];
    if (Math.max(TW_SLICE[nt * SLICE_N + ns], FL_SLICE[nf * SLICE_N + ns]) > togo - 1) continue;
    path1[d1] = m;
    p1dfs(start, nt, nf, ns, d1 + 1, togo - 1, face);
    if (nodes > nodeLimit) return;
  }
}

function solveOne(start: State, limit: number, incumbent = 255): number[] {
  nodeLimit = limit;
  nodes = 0;
  leaves = 0;
  bestLen = incumbent;
  bestSeq = [];
  const t0 = encTwist(start.co);
  const f0 = encFlip(start.eo);
  const s0 = encSlice(start.ep);
  const h0 = Math.max(TW_SLICE[t0 * SLICE_N + s0], FL_SLICE[f0 * SLICE_N + s0]);
  if (DEBUG) console.error(`  h0=${h0} tw=${t0} fl=${f0} sl=${s0} tws=${TW_SLICE[t0*SLICE_N+s0]} fls=${FL_SLICE[f0*SLICE_N+s0]}`);
  // Re-run the depth ladder with the incumbent as the bound while budget remains: the tightened
  // phase-2 caps make the next pass explore deeper phase-1 branches, which is where shorter
  // completions live.
  for (let pass = 0; pass < 3 && nodes < nodeLimit; pass += 1) {
    const d1max = pass === 0 ? 12 : 14;
    for (let d1 = h0; d1 <= d1max; d1 += 1) {
      if (d1 >= bestLen) break;
      p1dfs(start, t0, f0, s0, 0, d1, -1);
      if (nodes > nodeLimit) break;
    }
    if (bestLen <= h0 + 1) break;
  }
  if (DEBUG) {
    const chk = copyState(start);
    for (const m of bestSeq) applyTo(chk, m);
    console.error(`  nodes=${nodes} best=${bestLen} selfValid=${isSolved(chk)}`);
  }
  return bestSeq;
}

// ------------------------------------------------------------------ orientations
const FACE_NORMAL = [[0, 1, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0], [-1, 0, 0], [0, 0, -1]];
const FACE_U = [[1, 0, 0], [0, 0, -1], [1, 0, 0], [1, 0, 0], [0, 0, 1], [-1, 0, 0]];
const FACE_V = [[0, 0, -1], [0, 1, 0], [0, 1, 0], [0, 0, 1], [0, 1, 0], [0, 1, 0]];
const dot = (a: number[], b: number[]): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const matVec = (m: number[][], v: number[]): number[] => [
  m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
  m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
  m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2],
];
const FACELET_POS: number[][] = [];
const FACELET_NORMAL: number[][] = [];
for (let face = 0; face < 6; face += 1) {
  const n = FACE_NORMAL[face];
  const u = FACE_U[face];
  const v = FACE_V[face];
  for (let r = 0; r < 3; r += 1) for (let c = 0; c < 3; c += 1) {
    FACELET_POS.push([
      n[0] + u[0] * (c - 1) + v[0] * (1 - r),
      n[1] + u[1] * (c - 1) + v[1] * (1 - r),
      n[2] + u[2] * (c - 1) + v[2] * (1 - r),
    ]);
    FACELET_NORMAL.push(n);
  }
}
function faceletIndex(p: number[], n: number[]): number {
  for (let face = 0; face < 6; face += 1) {
    const fn = FACE_NORMAL[face];
    if (fn[0] !== n[0] || fn[1] !== n[1] || fn[2] !== n[2]) continue;
    const rel = [p[0] - fn[0], p[1] - fn[1], p[2] - fn[2]];
    const col = dot(rel, FACE_U[face]) + 1;
    const row = 1 - dot(rel, FACE_V[face]);
    return 9 * face + row * 3 + col;
  }
  return -1;
}
interface Orient { perm: Int16Array; back: number[]; invBack: number[]; }
const orientations: Orient[] = [];

function buildOrientations(): void {
  const mats: number[][][] = [];
  const perms = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  for (const p of perms) for (let sx = -1; sx <= 1; sx += 2) for (let sy = -1; sy <= 1; sy += 2) for (let sz = -1; sz <= 1; sz += 2) {
    const m = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    const sgn = [sx, sy, sz];
    for (let row = 0; row < 3; row += 1) m[row][p[row]] = sgn[row];
    const f = m.flat();
    const det = f[0] * (f[4] * f[8] - f[5] * f[7]) - f[1] * (f[3] * f[8] - f[5] * f[6]) + f[2] * (f[3] * f[7] - f[4] * f[6]);
    if (det === 1) mats.push(m);
  }
  const used = new Set<string>();
  for (let target = 0; target < 6; target += 1) {
    const n = FACE_NORMAL[target];
    let pick: number[][] | null = null;
    for (const m of mats) {
      const mn = matVec(m, n);
      if (mn[0] !== 0 || mn[1] !== 1 || mn[2] !== 0) continue;
      if (!pick) { pick = m; continue; }
      if (matVec(m, [0, 0, 1])[2] > matVec(pick, [0, 0, 1])[2]) pick = m;
    }
    if (!pick) continue;
    const key = pick.flat().join(',');
    if (used.has(key)) continue;
    used.add(key);
    const perm = new Int16Array(54);
    const back: number[] = [];
    for (let face = 0; face < 6; face += 1) {
      const nf = matVec(pick, FACE_NORMAL[face]);
      back[face] = nf[0] === 0 && nf[1] === 1 && nf[2] === 0 ? 0
        : nf[0] === 1 && nf[1] === 0 && nf[2] === 0 ? 1
          : nf[0] === 0 && nf[1] === 0 && nf[2] === 1 ? 2
            : nf[0] === 0 && nf[1] === -1 && nf[2] === 0 ? 3
              : nf[0] === -1 && nf[1] === 0 && nf[2] === 0 ? 4 : 5;
    }
    for (let src = 0; src < 54; src += 1) {
      const p = matVec(pick, FACELET_POS[src]);
      const nn = matVec(pick, FACELET_NORMAL[src]);
      const dest = faceletIndex(p, nn);
      if (dest < 0) continue;
      perm[dest] = src;
    }
    const invBack: number[] = [0, 0, 0, 0, 0, 0];
    for (let f = 0; f < 6; f += 1) invBack[back[f]] = f;
    orientations.push({ perm, back, invBack });
  }
}

function rotateFacelets(s: string, o: Orient): string {
  // Rotate the stickers, then rename each colour by the face it now sits on, so the rotated cube
  // is a normal cube (its own solved state is UUU...RRR...) and can be solved as one.
  const out: string[] = new Array(54);
  for (let dest = 0; dest < 54; dest += 1) {
    const colour = FACE_OF.indexOf(s[o.perm[dest]]);
    out[dest] = FACE_OF[o.back[colour]];
  }
  return out.join('');
}

// ------------------------------------------------------------------ main
const t0 = Date.now();
composeMoves();
buildMoveTables();
buildPruning();
buildOrientations();
if (DEBUG) console.error(`tables ${Date.now() - t0}ms orientations=${orientations.length}`);
if (DEBUG) {
  const st = solvedState();
  const seq = [0, 4, 8, 13, 2, 16, 7, 11, 1, 5, 9, 14, 3, 17];
  let tw = encTwist(st.co);
  let fl = encFlip(st.eo);
  let sl = encSlice(st.ep);
  let cp = encPerm(st.cp, 8);
  for (const m of seq) {
    applyTo(st, m);
    tw = TW_MOVE[tw * 18 + m];
    fl = FL_MOVE[fl * 18 + m];
    sl = SL_MOVE[sl * 18 + m];
    const tw2 = encTwist(st.co);
    const fl2 = encFlip(st.eo);
    const sl2 = encSlice(st.ep);
    if (tw !== tw2 || fl !== fl2 || sl !== sl2) {
      console.error(`coord mismatch after ${m}: tw ${tw}/${tw2} fl ${fl}/${fl2} sl ${sl}/${sl2}`);
      break;
    }
  }
  // phase-2 coordinate walk inside G1
  for (const m of P2_MOVES) {
    const t2 = copyState(solvedState());
    applyTo(t2, m);
    const cpIdx = encPerm(t2.cp, 8);
    const epIdx = encPerm(t2.ep.subarray(0, 8), 8);
    const spIdx = encPerm(t2.ep.subarray(8, 12), 4);
    if (CP2_MOVE[0 + m >= 0 ? 0 : 0] === undefined) console.error('unreachable');
    void cpIdx; void epIdx; void spIdx;
  }
  void cp;
  const g = solvedState();
  for (const m of [0, 1, 2, 3, 4, 5, 7, 10, 13, 16]) applyTo(g, m);
  let cpv = encPerm(g.cp, 8);
  let epv = encPerm(g.ep.subarray(0, 8), 8);
  let spv = encPerm(g.ep.subarray(8, 12), 4);
  for (let mi = 0; mi < 10; mi += 1) {
    const m = P2_MOVES[mi];
    applyTo(g, m);
    cpv = CP2_MOVE[cpv * 10 + mi];
    epv = EP2_MOVE[epv * 10 + mi];
    spv = SP_MOVE[spv * 10 + mi];
    const c2 = encPerm(g.cp, 8);
    const e2 = encPerm(g.ep.subarray(0, 8), 8);
    const s2 = encPerm(g.ep.subarray(8, 12), 4);
    if (cpv !== c2 || epv !== e2 || spv !== s2) {
      console.error(`p2 mismatch mi=${mi} cp ${cpv}/${c2} ep ${epv}/${e2} sp ${spv}/${s2}`);
      break;
    }
  }
  console.error('coord self-test done');
  let u1 = 0, u2 = 0, u3 = 0, u4 = 0;
  for (let i = 0; i < CP_SP.length; i += 1) { if (CP_SP[i] === 255) u1 += 1; if (EP_SP[i] === 255) u2 += 1; }
  for (let i = 0; i < TW_SLICE.length; i += 1) { if (TW_SLICE[i] === 255) u3 += 1; if (FL_SLICE[i] === 255) u4 += 1; }
  console.error(`unreachable cpSp=${u1} epSp=${u2} twSlice=${u3} flSlice=${u4}`);
}
if (DEBUG) {
  const SOLVED = 'UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB';
  for (let i = 0; i < orientations.length; i += 1) {
    const o = orientations[i];
    const rc = parseCube(rotateFacelets(SOLVED, o));
    console.error(`orient ${i} back=${JSON.stringify(o.back)} invBack=${JSON.stringify(o.invBack)} solved=${rc ? isSolved(rc) : 'null'}`);
  }
}

const ids = readdirSync(IN).sort();
const perCube = Math.max(200000, Math.floor(TOTAL_NODES / Math.max(1, ids.length)));

/** The inverse cube: the state whose solution, reversed and inverted, solves this one. */
function inverseState(c: State): State {
  const out = blankState();
  for (let i = 0; i < 8; i += 1) {
    const j = c.cp[i];
    out.cp[j] = i;
    out.co[j] = (3 - c.co[i]) % 3;
  }
  for (let i = 0; i < 12; i += 1) {
    const j = c.ep[i];
    out.ep[j] = i;
    out.eo[j] = c.eo[i];
  }
  return out;
}

/** Exact bidirectional breadth-first search for a shorter replacement of one solution window. */
interface BfsNode { state: State; parent: string; move: number; depth: number; }
function movedState(s: State, m: number): State {
  const out = blankState();
  for (let to = 0; to < 8; to += 1) {
    const from = MC_CP[m * 8 + to];
    out.cp[to] = s.cp[from];
    out.co[to] = (s.co[from] + MC_CO[m * 8 + to]) % 3;
  }
  for (let to = 0; to < 12; to += 1) {
    const from = MC_EP[m * 12 + to];
    out.ep[to] = s.ep[from];
    out.eo[to] = (s.eo[from] + MC_EO[m * 12 + to]) % 2;
  }
  return out;
}
function stateKey(s: State): string {
  let key = '';
  for (let i = 0; i < 8; i += 1) key += String.fromCharCode(s.cp[i] * 3 + s.co[i]);
  for (let i = 0; i < 12; i += 1) key += String.fromCharCode(32 + s.ep[i] * 2 + s.eo[i]);
  return key;
}
function branchMoves(last: number): number[] {
  const moves: number[] = [];
  for (let m = 0; m < 18; m += 1) {
    const face = (m / 3) | 0;
    if (face === last) continue;
    if (last >= 0 && face === OPP[last] && face < last) continue;
    moves.push(m);
  }
  return moves;
}
function pathTo(root: string, at: string, map: Map<string, BfsNode>): number[] {
  const path: number[] = [];
  let key = at;
  while (key !== root) {
    const node = map.get(key);
    if (!node) return [];
    path.push(node.move);
    key = node.parent;
  }
  return path.reverse();
}
function shorterSegment(start: State, target: State, maxLen: number, budget: number): { path: number[]; nodes: number } {
  // The turn graph is undirected. Build the backward half from the target; reconstructing its
  // reversed inverse gives the forward half from the meeting state to the target.
  const backDepth = Math.floor(maxLen / 2);
  const frontDepth = maxLen - backDepth;
  const startKey = stateKey(start);
  const targetKey = stateKey(target);
  const back = new Map<string, BfsNode>();
  const root: BfsNode = { state: copyState(target), parent: '', move: -1, depth: 0 };
  back.set(targetKey, root);
  let frontier = [root];
  let nodes = 1;
  for (let depth = 0; depth < backDepth; depth += 1) {
    const next: BfsNode[] = [];
    for (const cur of frontier) {
      const curKey = stateKey(cur.state);
      const last = cur.move < 0 ? -1 : (cur.move / 3) | 0;
      for (const m of branchMoves(last)) {
        if (nodes >= budget) return { path: [], nodes };
        const state = movedState(cur.state, m);
        const key = stateKey(state);
        nodes += 1;
        if (back.has(key)) continue;
        const node: BfsNode = { state, parent: curKey, move: m, depth: depth + 1 };
        back.set(key, node);
        next.push(node);
      }
    }
    frontier = next;
  }
  if (back.has(startKey)) {
    const tail = pathTo(targetKey, startKey, back).reverse().map((m) => INV_MOVE[m]);
    return { path: tail, nodes };
  }
  const front = new Map<string, BfsNode>();
  const frontRoot: BfsNode = { state: copyState(start), parent: '', move: -1, depth: 0 };
  front.set(startKey, frontRoot);
  frontier = [frontRoot];
  for (let depth = 0; depth < frontDepth; depth += 1) {
    const next: BfsNode[] = [];
    for (const cur of frontier) {
      const curKey = stateKey(cur.state);
      const last = cur.move < 0 ? -1 : (cur.move / 3) | 0;
      for (const m of branchMoves(last)) {
        if (nodes >= budget) return { path: [], nodes };
        const state = movedState(cur.state, m);
        const key = stateKey(state);
        nodes += 1;
        if (front.has(key)) continue;
        const node: BfsNode = { state, parent: curKey, move: m, depth: depth + 1 };
        front.set(key, node);
        next.push(node);
        if (back.has(key)) {
          const head = pathTo(startKey, key, front);
          const tail = pathTo(targetKey, key, back).reverse().map((inv) => INV_MOVE[inv]);
          return { path: head.concat(tail), nodes };
        }
      }
    }
    frontier = next;
  }
  return { path: [], nodes };
}
function improveSubpaths(start: State, solution: number[], budget: number): number[] {
  let best = solution.slice();
  let remaining = budget;
  let again = true;
  while (again && remaining > 1000) {
    again = false;
    for (let len = Math.min(7, best.length - 1); len >= 4 && remaining > 1000; len -= 1) {
      const states = [copyState(start)];
      for (const m of best) states.push(movedState(states[states.length - 1], m));
      for (let at = 0; at + len <= best.length && remaining > 1000; at += 1) {
        const found = shorterSegment(states[at], states[at + len], len - 1, remaining);
        remaining -= found.nodes;
        if (found.path.length > 0 && found.path.length < len) {
          best = best.slice(0, at).concat(found.path, best.slice(at + len));
          again = true;
          break;
        }
      }
      if (again) break;
    }
  }
  if (DEBUG) console.error(`  local search remaining=${remaining} len=${best.length}`);
  return best;
}

for (const id of ids) {
  mkdirSync(join(OUT, id), { recursive: true });
  let answer = '';
  try {
    const s = readFileSync(join(IN, id, 'cube.txt'), 'utf8').trim();
    const cube = parseCube(s);
    if (cube && !isSolved(cube)) {
      let best = 255;
      let choice: number[] = [];
      const wide = !process.env.RUBIK_NARROW;
      const attempts: { state: State; invert: boolean; face: (f: number) => number }[] = [];
      for (let oi = 0; oi < Math.min(ORIENTATIONS, orientations.length); oi += 1) {
        const o = orientations[oi];
        const rc = parseCube(rotateFacelets(s, o));
        if (!rc) continue;
        attempts.push({ state: rc, invert: false, face: (f) => o.invBack[f] });
         if (wide && oi > 1) attempts.push({ state: inverseState(rc), invert: true, face: (f) => o.invBack[f] });
      }
      if (attempts.length === 0) attempts.push({ state: cube, invert: false, face: (f) => f });
      attempts.push({ state: inverseState(cube), invert: true, face: (f) => f });
      const perAttempt = Math.max(80000, Math.floor(perCube / attempts.length));
      let globalBest = 255;
      for (let ai = 0; ai < attempts.length; ai += 1) {
        const { state, invert, face } = attempts[ai];
        const seq = solveOne(state, perAttempt, globalBest);
        if (DEBUG) console.error(`[${id}] a${ai} len=${seq.length}`);
        if (seq.length === 0) continue;
        const ordered = invert ? seq.slice().reverse().map((m) => INV_MOVE[m]) : seq;
        const mapped = ordered.map((m) => face((m / 3) | 0) * 3 + (m % 3));
        if (mapped.length >= best) continue;
        const check = copyState(cube);
        for (const m of mapped) applyTo(check, m);
        if (DEBUG) console.error(`[${id}] a${ai} valid=${isSolved(check)} len=${mapped.length}`);
         if (!isSolved(check)) continue;
         best = mapped.length;
         globalBest = Math.min(globalBest, mapped.length);
         choice = mapped;
      }
      if (choice.length >= 5 && LOCAL_NODES > 1000) {
        const improved = improveSubpaths(cube, choice, LOCAL_NODES);
        const check = copyState(cube);
        for (const m of improved) applyTo(check, m);
        if (improved.length < choice.length && isSolved(check)) choice = improved;
      }
      answer = choice.map((m) => FACE_OF[(m / 3) | 0] + ['', '2', "'"][m % 3]).join(' ');
    }
  } catch (e) {
    if (DEBUG) console.error(`[${id}] error`, e);
    answer = '';
  }
  writeFileSync(join(OUT, id, 'solution.txt'), answer === '' ? '\n' : `${answer}\n`);
}
if (DEBUG) console.error(`total ${Date.now() - t0}ms`);
