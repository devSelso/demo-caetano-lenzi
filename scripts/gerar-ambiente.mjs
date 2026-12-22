// Gera public/ambiente.hdr (equirretangular, RGBE): a mesma sala de estúdio que antes era montada no cliente
// (cúpula com degradê + painéis marfim e um painel terracota fixo). Roda uma vez: node scripts/gerar-ambiente.mjs
import fs from 'node:fs';

const W = 256, H = 128, SS = 2;
const lin = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
const baixo = lin('#15171b'), alto = lin('#80868e');
const paineis = [
  ['#EFEBE4', 4, 22, 9, [-12, 14, 10]],
  ['#EFEBE4', 3.5, 2.6, 26, [18, 4, -4]],
  ['#EFEBE4', 1.4, 2.2, 26, [-18, 0, -8]],
  ['#C2563A', 7, 10, 16, [16, -6, 8]],
  ['#8A8F96', 0.9, 40, 8, [0, -16, 0]],
].map(([cor, k, w, h, c]) => {
  const col = lin(cor).map((v) => v * k);
  const len = Math.hypot(...c);
  let z = c.map((v) => -v / len);
  let up = [0, 1, 0];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
  let x = cross(up, z);
  if (Math.hypot(...x) < 1e-9) { z = norm([z[0], z[1], z[2] + 1e-4]); x = cross(up, z); }
  x = norm(x);
  const y = cross(z, x);
  return { col, w, h, c, z, x, y };
});
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function amostra(d) {
  let melhor = Infinity, cor = null;
  for (const p of paineis) {
    const dn = dot(d, p.z);
    if (Math.abs(dn) < 1e-6) continue;
    const t = dot(p.c, p.z) / dn;
    if (t <= 0 || t >= melhor) continue;
    const q = [d[0] * t - p.c[0], d[1] * t - p.c[1], d[2] * t - p.c[2]];
    if (Math.abs(dot(q, p.x)) <= p.w / 2 && Math.abs(dot(q, p.y)) <= p.h / 2) { melhor = t; cor = p.col; }
  }
  if (cor) return cor;
  const t = Math.pow(Math.max(0, (d[1] + 0.25) / 1.25), 1.1);
  return baixo.map((v, i) => v + (alto[i] - v) * t);
}

let img = new Float32Array(W * H * 3);
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  const acc = [0, 0, 0];
  for (let sj = 0; sj < SS; sj++) for (let si = 0; si < SS; si++) {
    const u = (i + (si + 0.5) / SS) / W, v = 1 - (j + (sj + 0.5) / SS) / H; // linha 0 = topo (+y)
    const phi = (u - 0.5) * 2 * Math.PI, th = (v - 0.5) * Math.PI;
    const d = [Math.cos(th) * Math.cos(phi), Math.sin(th), Math.cos(th) * Math.sin(phi)];
    const c = amostra(d);
    acc[0] += c[0]; acc[1] += c[1]; acc[2] += c[2];
  }
  img.set(acc.map((v) => v / (SS * SS)), (j * W + i) * 3);
}
// leve desfoque (equivale ao sigma 0,035 do PMREM de antes)
for (let n = 0; n < 2; n++) {
  const o = new Float32Array(img.length);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) for (let c = 0; c < 3; c++) {
    let s = 0, m = 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const jj = j + dj; if (jj < 0 || jj >= H) continue;
      const ii = (i + di + W) % W;
      s += img[(jj * W + ii) * 3 + c]; m++;
    }
    o[(j * W + i) * 3 + c] = s / m;
  }
  img = o;
}
function rgbe(r, g, b) {
  const v = Math.max(r, g, b);
  if (v < 1e-32) return [0, 0, 0, 0];
  const e = Math.ceil(Math.log2(v) + 1e-9);
  const s = 256 / 2 ** e;
  return [Math.min(255, Math.floor(r * s)), Math.min(255, Math.floor(g * s)), Math.min(255, Math.floor(b * s)), e + 128];
}
const head = Buffer.from(`#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ${H} +X ${W}\n`, 'latin1');
const partes = [head];
for (let j = 0; j < H; j++) {
  const row = [];
  for (let i = 0; i < W; i++) row.push(rgbe(...img.slice((j * W + i) * 3, (j * W + i) * 3 + 3)));
  partes.push(Buffer.from([2, 2, W >> 8, W & 255]));
  for (let c = 0; c < 4; c++) {
    for (let i = 0; i < W; i += 128) {
      const n = Math.min(128, W - i);
      partes.push(Buffer.from([n]), Buffer.from(row.slice(i, i + n).map((p) => p[c])));
    }
  }
}
fs.writeFileSync('public/ambiente.hdr', Buffer.concat(partes));
console.log('ok', Buffer.concat(partes).length, 'bytes');
