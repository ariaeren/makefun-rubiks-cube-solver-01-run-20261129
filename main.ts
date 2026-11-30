import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const gf = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const fb = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const by = Number(process.env.RUBIK_BUDGET ?? 12000000);
const ae = Number(process.env.RUBIK_LOCAL_NODES ?? 0);
const bs = 6;
const cn = [
[3, 0, 1, 2, 4, 5, 6, 7], [4, 1, 2, 0, 7, 5, 6, 3], [1, 5, 2, 3, 0, 4, 6, 7],
[0, 1, 2, 3, 5, 6, 7, 4], [0, 2, 6, 3, 4, 1, 5, 7], [0, 1, 3, 7, 4, 5, 2, 6],
];
const dp = [
[0, 0, 0, 0, 0, 0, 0, 0], [2, 0, 0, 1, 1, 0, 0, 2], [1, 2, 0, 0, 2, 1, 0, 0],
[0, 0, 0, 0, 0, 0, 0, 0], [0, 1, 2, 0, 0, 2, 1, 0], [0, 0, 1, 2, 0, 0, 2, 1],
];
const cq = [
[3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11], [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0],
[0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11], [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11],
[0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11], [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7],
];
const dq = [
[0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
[0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
[0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1],
];
const x = [
[8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11], [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51],
];
const Z = [
[5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25], [30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14],
];
const bt = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
const az = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];
const bf = 'URFDLB';
const eg = [1, 1, 2, 6, 24, 120, 720, 5040, 40320];
interface l {
cp: Int8Array; co: Int8Array; ep: Int8Array; eo: Int8Array;
}
const J = (): l => ({
cp: new Int8Array(8), co: new Int8Array(8), ep: new Int8Array(12), eo: new Int8Array(12),
});
const bz = (): l => {
const s = J();
for (let i = 0; i < 8; i += 1) s.cp[i] = i;
for (let i = 0; i < 12; i += 1) s.ep[i] = i;
return s;
};
const G = (s: l): l => ({
cp: s.cp.slice(), co: s.co.slice(), ep: s.ep.slice(), eo: s.eo.slice(),
});
function bg(s: string): l | null {
if (typeof s !== 'string' || !/^[URFDLB]{54}$/.test(s)) return null;
const c = J();
for (let i = 0; i < 8; i += 1) {
let cr = 0;
while (cr < 3) {
const gg = s[x[i][cr]];
if (gg === 'U' || gg === 'D') break;
cr += 1;
}
if (cr === 3) return null;
const a = s[x[i][(cr + 1) % 3]];
const b = s[x[i][(cr + 2) % 3]];
const en = s[x[i][cr]];
const j = bt.findIndex((gd) => gd[0] === en && gd[1] === a && gd[2] === b);
if (j < 0) return null;
c.cp[i] = j;
c.co[i] = cr;
}
for (let i = 0; i < 12; i += 1) {
const a = s[Z[i][0]];
const b = s[Z[i][1]];
let j = az.findIndex((fs) => fs[0] === a && fs[1] === b);
let o = 0;
if (j < 0) {
j = az.findIndex((fs) => fs[0] === b && fs[1] === a);
o = 1;
}
if (j < 0) return null;
c.ep[i] = j;
c.eo[i] = o;
}
return c;
}
const ap = new Int8Array(18 * 8);
const bh = new Int8Array(18 * 8);
const O = new Int8Array(18 * 12);
const bi = new Int8Array(18 * 12);
const fc = new Int8Array(18 * 12);
const bj = new Int8Array(18 * 12);
function bu(): void {
for (let face = 0; face < 6; face += 1) {
for (let ca = 0; ca < 3; ca += 1) {
const m = face * 3 + ca;
let cp = [0, 1, 2, 3, 4, 5, 6, 7];
let co = [0, 0, 0, 0, 0, 0, 0, 0];
let ep = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
let eo = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
for (let t = 0; t <= ca; t += 1) {
const dr = new Array<number>(8);
const fd = new Array<number>(8);
for (let h = 0; h < 8; h += 1) {
dr[h] = cp[cn[face][h]];
fd[h] = (co[cn[face][h]] + dp[face][h]) % 3;
}
const nep = new Array<number>(12);
const fe = new Array<number>(12);
for (let h = 0; h < 12; h += 1) {
nep[h] = ep[cq[face][h]];
fe[h] = (eo[cq[face][h]] + dq[face][h]) % 2;
}
cp = dr; co = fd; ep = nep; eo = fe;
}
for (let t = 0; t < 8; t += 1) { ap[m * 8 + t] = cp[t]; bh[m * 8 + t] = co[t]; }
for (let t = 0; t < 12; t += 1) { O[m * 12 + t] = ep[t]; bi[m * 12 + t] = eo[t]; }
for (let t = 0; t < 12; t += 1) { fc[m * 12 + ep[t]] = t; bj[m * 12 + ep[t]] = t; }
for (let h = 0; h < 12; h += 1) bj[m * 12 + O[m * 12 + h]] = h;
}
}
}
function cs(s: l, m: number): void {
const cp = s.cp.slice();
const co = s.co.slice();
const ep = s.ep.slice();
const eo = s.eo.slice();
for (let h = 0; h < 8; h += 1) {
const from = ap[m * 8 + h];
s.cp[h] = cp[from];
s.co[h] = (co[from] + bh[m * 8 + h]) % 3;
}
for (let h = 0; h < 12; h += 1) {
const from = O[m * 12 + h];
s.ep[h] = ep[from];
s.eo[h] = (eo[from] + bi[m * 12 + h]) % 2;
}
}
function aq(s: l): boolean {
for (let i = 0; i < 8; i += 1) if (s.cp[i] !== i || s.co[i] !== 0) return false;
for (let i = 0; i < 12; i += 1) if (s.ep[i] !== i || s.eo[i] !== 0) return false;
return true;
}
const bk = 2187;
const cb = 2048;
const g = 495;
const ff = 40320;
const D = 24;
const ar = [0, 1, 2, 9, 10, 11, 4, 7, 13, 16]; // U U2 U' D D2 D' R2 F2 L2 B2
function bx(co: Int8Array): number {
let v = 0;
for (let i = 0; i < 7; i += 1) v = v * 3 + co[i];
return v;
}
function dl(v: number, co: Int8Array): void {
let ds = 0;
for (let i = 6; i >= 0; i -= 1) { co[i] = v % 3; ds += co[i]; v = (v / 3) | 0; }
co[7] = (3 - (ds % 3)) % 3;
}
function ct(eo: Int8Array): number {
let v = 0;
for (let i = 0; i < 11; i += 1) v = v * 2 + eo[i];
return v;
}
function dt(v: number, eo: Int8Array): void {
let ds = 0;
for (let i = 10; i >= 0; i -= 1) { eo[i] = v & 1; ds += eo[i]; v >>= 1; }
eo[11] = ds & 1;
}
const gl = [0, 0, 1, 3, 6, 10, 15, 21, 28, 36, 45, 55];
const gm = [0, 0, 0, 1, 4, 10, 20, 35, 56, 84, 120, 165];
const gn = [0, 0, 0, 0, 1, 5, 15, 35, 70, 126, 210, 330];
const ba: number[][] = [];
const H = new Int16Array(4096).fill(-1);
for (let a = 0; a < 12; a += 1) for (let b = a + 1; b < 12; b += 1) for (let c = b + 1; c < 12; c += 1) for (let d = c + 1; d < 12; d += 1) {
const db = a + gl[b] + gm[c] + gn[d];
ba[db] = [a, b, c, d];
H[(1 << a) | (1 << b) | (1 << c) | (1 << d)] = db;
}
function dm(ep: Int8Array): number {
let cu = 0;
for (let p = 0; p < 12; p += 1) if (ep[p] >= 8) cu |= 1 << p;
return H[cu];
}
function L(arr: Int8Array, n: number): number {
let db = 0;
for (let i = 0; i < n - 1; i += 1) {
let cv = 0;
for (let j = i + 1; j < n; j += 1) if (arr[j] < arr[i]) cv += 1;
db += cv * eg[n - 1 - i];
}
return db;
}
function cw(db: number, n: number, B: Int8Array): void {
const eh: number[] = [];
for (let i = 0; i < n; i += 1) eh.push(i);
let ei = db;
for (let i = 0; i < n; i += 1) {
const f = eg[n - 1 - i];
const k = (ei / f) | 0;
ei -= k * f;
B[i] = eh.splice(k, 1)[0];
}
}
const bl = new Int16Array(bk * 18);
const bm = new Int16Array(cb * 18);
const af = new Int16Array(g * 18);
const au = new Uint16Array(ff * 10);
const av = new Uint16Array(ff * 10);
const ag = new Uint8Array(D * 10);
function aw(): void {
const s = bz();
const co = new Int8Array(8);
const eo = new Int8Array(12);
const perm = new Int8Array(12);
for (let v = 0; v < bk; v += 1) {
dl(v, co);
for (let m = 0; m < 18; m += 1) {
const B = new Int8Array(8);
for (let h = 0; h < 8; h += 1) B[h] = (co[ap[m * 8 + h]] + bh[m * 8 + h]) % 3;
bl[v * 18 + m] = bx(B);
}
}
for (let v = 0; v < cb; v += 1) {
dt(v, eo);
for (let m = 0; m < 18; m += 1) {
const B = new Int8Array(12);
for (let h = 0; h < 12; h += 1) B[h] = (eo[O[m * 12 + h]] + bi[m * 12 + h]) % 2;
bm[v * 18 + m] = ct(B);
}
}
for (let v = 0; v < g; v += 1) {
const set = ba[v];
for (let m = 0; m < 18; m += 1) {
let cu = 0;
for (let k = 0; k < 4; k += 1) cu |= 1 << bj[m * 12 + set[k]];
af[v * 18 + m] = H[cu];
}
}
for (let v = 0; v < ff; v += 1) {
cw(v, 8, perm);
for (let S = 0; S < 10; S += 1) {
const m = ar[S];
const B = new Int8Array(8);
for (let h = 0; h < 8; h += 1) B[h] = perm[ap[m * 8 + h]];
au[v * 10 + S] = L(B, 8);
const ej = new Int8Array(8);
for (let h = 0; h < 8; h += 1) ej[h] = perm[O[m * 12 + h]];
av[v * 10 + S] = L(ej, 8);
}
}
for (let v = 0; v < D; v += 1) {
const eq = new Int8Array(4);
cw(v, 4, eq);
for (let S = 0; S < 10; S += 1) {
const m = ar[S];
const B = new Int8Array(4);
for (let h = 0; h < 4; h += 1) B[h] = eq[O[m * 12 + 8 + h] - 8];
ag[v * 10 + S] = L(B, 4);
}
}
void s;
}
const T = new Uint8Array(bk * g);
const V = new Uint8Array(cb * g);
const cd = new Uint8Array(ff * D);
const ce = new Uint8Array(ff * D);
function ed(dist: Uint8Array, goal: number, step: (C: number, S: number) => number, cf: number): void {
dist.fill(255);
const dc = new Int32Array(dist.length);
let cx = 0;
let ah = 0;
dist[goal] = 0;
dc[ah] = goal;
ah += 1;
while (cx < ah) {
const C = dc[cx];
cx += 1;
const go = dist[C] + 1;
for (let S = 0; S < cf; S += 1) {
const er = step(C, S);
if (dist[er] === 255) { dist[er] = go; dc[ah] = er; ah += 1; }
}
}
}
function bv(): void {
ed(T, 494, (C, S) => {
const t = (C / g) | 0;
const s = C % g;
return bl[t * 18 + S] * g + af[s * 18 + S];
}, 18);
ed(V, 494, (C, S) => {
const f = (C / g) | 0;
const s = C % g;
return bm[f * 18 + S] * g + af[s * 18 + S];
}, 18);
ed(cd, 0, (C, S) => {
const p = (C / D) | 0;
const s = C % D;
return au[p * 10 + S] * D + ag[s * 10 + S];
}, 10);
ed(ce, 0, (C, S) => {
const p = (C / D) | 0;
const s = C % D;
return av[p * 10 + S] * D + ag[s * 10 + S];
}, 10);
}
const es = [3, 4, 5, 0, 1, 2];
const W = new Array<number>(18);
for (let m = 0; m < 18; m += 1) W[m] = m % 3 === 0 ? m + 2 : m % 3 === 2 ? m - 2 : m;
const dd = new Uint8Array(14);
const du = new Uint8Array(14);
let P: number[] = [];
let z = 255;
let nodes = 0;
let w = 0;
let fg = 0;
function dv(cp: number, ep: number, eq: number, d1: number, q: number, togo: number, lastFace: number): boolean {
nodes += 1;
if (nodes > w) return false;
if (togo === 0) {
if (cp === 0 && ep === 0 && eq === 0) {
if (d1 + q < z) {
z = d1 + q;
P = [];
for (let i = 0; i < d1; i += 1) P.push(dd[i]);
for (let i = 0; i < q; i += 1) P.push(du[i]);
}
return true;
}
return false;
}
const fh = Math.max(cd[cp * D + eq], ce[ep * D + eq]);
if (fh > togo) return false;
if (d1 + q + fh >= z) return false;
for (let S = 0; S < 10; S += 1) {
const m = ar[S];
const face = (m / 3) | 0;
if (face === lastFace) continue;
if (face === es[lastFace] && face < lastFace) continue;
const dr = au[cp * 10 + S];
const nep = av[ep * 10 + S];
const et = ag[eq * 10 + S];
if (Math.max(cd[dr * D + et], ce[nep * D + et]) > togo - 1) continue;
du[q] = m;
if (dv(dr, nep, et, d1, q + 1, togo - 1, face)) return true;
if (nodes > w) return false;
}
return false;
}
const ee = new Int8Array(8);
const eu = new Int8Array(8);
const dw = new Int8Array(12);
const ev = new Int8Array(12);
const fi = new Int8Array(8);
const fj = new Int8Array(8);
const fk = new Int8Array(12);
const fm = new Int8Array(12);
let dg = 0;
function cy(start: l, count: number): void {
ee.set(start.cp); eu.set(start.co); dw.set(start.ep); ev.set(start.eo);
for (let i = 0; i < count; i += 1) {
const m = dd[i];
for (let h = 0; h < 8; h += 1) {
const from = ap[m * 8 + h];
fi[h] = ee[from];
fj[h] = (eu[from] + bh[m * 8 + h]) % 3;
}
for (let h = 0; h < 12; h += 1) {
const from = O[m * 12 + h];
fk[h] = dw[from];
fm[h] = (ev[from] + bi[m * 12 + h]) % 2;
}
ee.set(fi); eu.set(fj); dw.set(fk); ev.set(fm);
}
}
function dx(start: l, tw: number, fl: number, sl: number, d1: number, togo: number, lastFace: number): void {
nodes += 1;
if (nodes > w) return;
if (togo === 0) {
if (tw !== 0 || fl !== 0 || sl !== 494) return;
dg += 1;
cy(start, d1);
const gh = L(ee, 8);
const pe = L(dw.subarray(0, 8), 8);
const ew = L(dw.subarray(8, 12), 4);
const fh = Math.max(cd[gh * D + ew], ce[pe * D + ew]);
const fu = z < 255 ? Math.min(14, z - 1 - d1) : Math.min(12, fh + 2);
for (let d2 = fh; d2 <= fu; d2 += 1) {
if (dv(gh, pe, ew, d1, 0, d2, -1)) break;
if (nodes > w) return;
}
return;
}
const gi = Math.max(T[tw * g + sl], V[fl * g + sl]);
if (gi > togo) return;
if (d1 + gi >= z) return;
for (let m = 0; m < 18; m += 1) {
const face = (m / 3) | 0;
if (face === lastFace) continue;
if (face === es[lastFace] && face < lastFace) continue;
const nt = bl[tw * 18 + m];
const cm = bm[fl * 18 + m];
const ns = af[sl * 18 + m];
if (Math.max(T[nt * g + ns], V[cm * g + ns]) > togo - 1) continue;
dd[d1] = m;
dx(start, nt, cm, ns, d1 + 1, togo - 1, face);
if (nodes > w) return;
}
}
function dn(start: l, limit: number, incumbent = 255): number[] {
w = limit;
nodes = 0;
dg = 0;
z = incumbent;
P = [];
const t0 = bx(start.co);
const gj = ct(start.eo);
const s0 = dm(start.ep);
const gk = Math.max(T[t0 * g + s0], V[gj * g + s0]);
for (let dy = 0; dy < 3 && nodes < w; dy += 1) {
const ex = dy === 0 ? 12 : 14;
for (let d1 = gk; d1 <= ex; d1 += 1) {
if (d1 >= z) break;
dx(start, t0, gj, s0, 0, d1, -1);
if (nodes > w) break;
}
if (z <= gk + 1) break;
}
return P;
}
const E = [[0, 1, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0], [-1, 0, 0], [0, 0, -1]];
const dh = [[1, 0, 0], [0, 0, -1], [1, 0, 0], [1, 0, 0], [0, 0, 1], [-1, 0, 0]];
const di = [[0, 0, -1], [0, 1, 0], [0, 1, 0], [0, 0, 1], [0, 1, 0], [0, 1, 0]];
const fo = (a: number[], b: number[]): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const X = (m: number[][], v: number[]): number[] => [
m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2],
];
const aj: number[][] = [];
const N: number[][] = [];
for (let face = 0; face < 6; face += 1) {
const n = E[face];
const u = dh[face];
const v = di[face];
for (let r = 0; r < 3; r += 1) for (let c = 0; c < 3; c += 1) {
aj.push([
n[0] + u[0] * (c - 1) + v[0] * (1 - r),
n[1] + u[1] * (c - 1) + v[1] * (1 - r),
n[2] + u[2] * (c - 1) + v[2] * (1 - r),
]);
N.push(n);
}
}
function bw(p: number[], n: number[]): number {
for (let face = 0; face < 6; face += 1) {
const fa = E[face];
if (fa[0] !== n[0] || fa[1] !== n[1] || fa[2] !== n[2]) continue;
const fp = [p[0] - fa[0], p[1] - fa[1], p[2] - fa[2]];
const fv = fo(fp, dh[face]) + 1;
const de = 1 - fo(fp, di[face]);
return 9 * face + de * 3 + fv;
}
return -1;
}
interface dj { perm: Int16Array; back: number[]; invBack: number[]; }
const K: dj[] = [];
function ac(): void {
const ek: number[][][] = [];
const ey = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
for (const p of ey) for (let fw = -1; fw <= 1; fw += 2) for (let sy = -1; sy <= 1; sy += 2) for (let fx = -1; fx <= 1; fx += 2) {
const m = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
const fy = [fw, sy, fx];
for (let de = 0; de < 3; de += 1) m[de][p[de]] = fy[de];
const f = m.flat();
const fz = f[0] * (f[4] * f[8] - f[5] * f[7]) - f[1] * (f[3] * f[8] - f[5] * f[6]) + f[2] * (f[3] * f[7] - f[4] * f[6]);
if (fz === 1) ek.push(m);
}
const el = new Set<string>();
for (let Y = 0; Y < 6; Y += 1) {
const n = E[Y];
let ak: number[][] | null = null;
for (const m of ek) {
const ga = X(m, n);
if (ga[0] !== 0 || ga[1] !== 1 || ga[2] !== 0) continue;
if (!ak) { ak = m; continue; }
if (X(m, [0, 0, 1])[2] > X(ak, [0, 0, 1])[2]) ak = m;
}
if (!ak) continue;
const key = ak.flat().join(',');
if (el.has(key)) continue;
el.add(key);
const perm = new Int16Array(54);
const back: number[] = [];
for (let face = 0; face < 6; face += 1) {
const cm = X(ak, E[face]);
back[face] = cm[0] === 0 && cm[1] === 1 && cm[2] === 0 ? 0
: cm[0] === 1 && cm[1] === 0 && cm[2] === 0 ? 1
: cm[0] === 0 && cm[1] === 0 && cm[2] === 1 ? 2
: cm[0] === 0 && cm[1] === -1 && cm[2] === 0 ? 3
: cm[0] === -1 && cm[1] === 0 && cm[2] === 0 ? 4 : 5;
}
for (let dz = 0; dz < 54; dz += 1) {
const p = X(ak, aj[dz]);
const gp = X(ak, N[dz]);
const bn = bw(p, gp);
if (bn < 0) continue;
perm[bn] = dz;
}
const invBack: number[] = [0, 0, 0, 0, 0, 0];
for (let f = 0; f < 6; f += 1) invBack[back[f]] = f;
K.push({ perm, back, invBack });
}
}
function bc(s: string, o: dj): string {
const B: string[] = new Array(54);
for (let bn = 0; bn < 54; bn += 1) {
const ef = bf.indexOf(s[o.perm[bn]]);
B[bn] = bf[o.back[ef]];
}
return B.join('');
}
const t0 = Date.now();
bu();
aw();
bv();
ac();
const fq = readdirSync(gf).sort();
const ea = Math.max(200000, Math.floor(by / Math.max(1, fq.length)));
function aa(c: l): l {
const B = J();
for (let i = 0; i < 8; i += 1) {
const j = c.cp[i];
B.cp[j] = i;
B.co[j] = (3 - c.co[i]) % 3;
}
for (let i = 0; i < 12; i += 1) {
const j = c.ep[i];
B.ep[j] = i;
B.eo[j] = c.eo[i];
}
return B;
}
interface A { state: l; parent: string; move: number; q: number; }
function Q(s: l, m: number): l {
const B = J();
for (let h = 0; h < 8; h += 1) {
const from = ap[m * 8 + h];
B.cp[h] = s.cp[from];
B.co[h] = (s.co[from] + bh[m * 8 + h]) % 3;
}
for (let h = 0; h < 12; h += 1) {
const from = O[m * 12 + h];
B.ep[h] = s.ep[from];
B.eo[h] = (s.eo[from] + bi[m * 12 + h]) % 2;
}
return B;
}
function F(s: l): string {
let key = '';
for (let i = 0; i < 8; i += 1) key += String.fromCharCode(s.cp[i] * 3 + s.co[i]);
for (let i = 0; i < 12; i += 1) key += String.fromCharCode(32 + s.ep[i] * 2 + s.eo[i]);
return key;
}
function al(bb: number): number[] {
const cf: number[] = [];
for (let m = 0; m < 18; m += 1) {
const face = (m / 3) | 0;
if (face === bb) continue;
if (bb >= 0 && face === es[bb] && face < bb) continue;
cf.push(m);
}
return cf;
}
function cg(dk: string, em: string, map: Map<string, A>): number[] {
const path: number[] = [];
let key = em;
while (key !== dk) {
const am = map.get(key);
if (!am) return [];
path.push(am.move);
key = am.parent;
}
return path.reverse();
}
function bd(start: l, Y: l, maxLen: number, budget: number): { path: number[]; nodes: number } {
const bo = Math.floor(maxLen / 2);
const cz = maxLen - bo;
const startKey = F(start);
const ad = F(Y);
const back = new Map<string, A>();
const dk: A = { state: G(Y), parent: '', move: -1, q: 0 };
back.set(ad, dk);
let M = [dk];
let nodes = 1;
for (let q = 0; q < bo; q += 1) {
const da: A[] = [];
for (const C of M) {
const ci = F(C.state);
const bb = C.move < 0 ? -1 : (C.move / 3) | 0;
for (const m of al(bb)) {
if (nodes >= budget) return { path: [], nodes };
const state = Q(C.state, m);
const key = F(state);
nodes += 1;
if (back.has(key)) continue;
const am: A = { state, parent: ci, move: m, q: q + 1 };
back.set(key, am);
da.push(am);
}
}
M = da;
}
if (back.has(startKey)) {
const ah = cg(ad, startKey, back).reverse().map((m) => W[m]);
return { path: ah, nodes };
}
const cj = new Map<string, A>();
const bp: A = { state: G(start), parent: '', move: -1, q: 0 };
cj.set(startKey, bp);
M = [bp];
for (let q = 0; q < cz; q += 1) {
const da: A[] = [];
for (const C of M) {
const ci = F(C.state);
const bb = C.move < 0 ? -1 : (C.move / 3) | 0;
for (const m of al(bb)) {
if (nodes >= budget) return { path: [], nodes };
const state = Q(C.state, m);
const key = F(state);
nodes += 1;
if (cj.has(key)) continue;
const am: A = { state, parent: ci, move: m, q: q + 1 };
cj.set(key, am);
da.push(am);
if (back.has(key)) {
const cx = cg(startKey, key, cj);
const ah = cg(ad, key, back).reverse().map((ge) => W[ge]);
return { path: cx.concat(ah), nodes };
}
}
}
M = da;
}
return { path: [], nodes };
}
function ax(start: l, solution: number[], budget: number): number[] {
let ab = solution.slice();
let I = budget;
let ck = true;
while (ck && I > 1000) {
ck = false;
for (let df = Math.min(7, ab.length - 1); df >= 4 && I > 1000; df -= 1) {
const an = [G(start)];
for (const m of ab) an.push(Q(an[an.length - 1], m));
for (let em = 0; em + df <= ab.length && I > 1000; em += 1) {
const cl = bd(an[em], an[em + df], df - 1, I);
I -= cl.nodes;
if (cl.path.length > 0 && cl.path.length < df) {
ab = ab.slice(0, em).concat(cl.path, ab.slice(em + df));
ck = true;
break;
}
}
if (ck) break;
}
}
return ab;
}
for (const id of fq) {
mkdirSync(join(fb, id), { recursive: true });
let be = '';
try {
const s = readFileSync(join(gf, id, 'cube.txt'), 'utf8').trim();
const bq = bg(s);
if (bq && !aq(bq)) {
let ab = 255;
let choice: number[] = [];
const fr = !process.env.RUBIK_NARROW;
const y: { state: l; invert: boolean; face: (f: number) => number }[] = [];
for (let ft = 0; ft < Math.min(bs, K.length); ft += 1) {
const o = K[ft];
const gb = bg(bc(s, o));
if (!gb) continue;
y.push({ state: gb, invert: false, face: (f) => o.invBack[f] });
if (fr && ft > 1) y.push({ state: aa(gb), invert: true, face: (f) => o.invBack[f] });
}
if (y.length === 0) y.push({ state: bq, invert: false, face: (f) => f });
y.push({ state: aa(bq), invert: true, face: (f) => f });
const perAttempt = Math.max(80000, Math.floor(ea / y.length));
let R = 255;
for (let gc = 0; gc < y.length; gc += 1) {
const { state, invert, face } = y[gc];
const ez = dn(state, perAttempt, R);
if (ez.length === 0) continue;
const eb = invert ? ez.slice().reverse().map((m) => W[m]) : ez;
const ao = eb.map((m) => face((m / 3) | 0) * 3 + (m % 3));
if (ao.length >= ab) continue;
const br = G(bq);
for (const m of ao) cs(br, m);
if (!aq(br)) continue;
ab = ao.length;
R = Math.min(R, ao.length);
choice = ao;
}
if (choice.length >= 5 && ae > 1000) {
const ay = ax(bq, choice, ae);
const br = G(bq);
for (const m of ay) cs(br, m);
if (ay.length < choice.length && aq(br)) choice = ay;
}
be = choice.map((m) => bf[(m / 3) | 0] + ['', '2', "'"][m % 3]).join(' ');
}
} catch (e) {
be = '';
}
writeFileSync(join(fb, id, 'solution.txt'), be === '' ? '\n' : `${be}\n`);
}
