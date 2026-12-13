// The Cat Is Innocent — a single-frame picture drawn entirely in code.
// One clue carries the joke: a trail of wet pawprints leads from the
// overturned fishbowl straight to the very composed cat.
// No assets, no fonts, no dependencies: a tiny supersampled rasterizer
// plus a hand-rolled PNG encoder (node:zlib only for DEFLATE).

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { deflateSync } from "node:zlib";

const W = 1024;
const SS = 2; // supersampling factor, downsampled for anti-aliasing
const SW = W * SS;
const buf = new Uint8Array(SW * SW * 3);

type RGB = [number, number, number];
const hex = (h: string): RGB => [
  parseInt(h.slice(1, 3), 16),
  parseInt(h.slice(3, 5), 16),
  parseInt(h.slice(5, 7), 16),
];

const WALL = hex("#f6e7ce");
const ARCH = hex("#9dbb96");
const FLOOR = hex("#c96f4a");
const FLOOR_D = hex("#b25a38");
const RUG = hex("#f3d9a4");
const RUG_RING = hex("#e0b978");
const INK = hex("#4a2c1a");
const CAT = hex("#f49f45");
const CAT_D = hex("#d96c27");
const CREAM = hex("#fff3d6");
const PINK = hex("#f28ba8");
const GOLD = hex("#f2c14e");
const GLASS = hex("#cdeef7");
const GLASS_D = hex("#2b6cb0");
const WATER = hex("#35a3d8");
const WATER_L = hex("#8fd4ef");
const FISH = hex("#ff6b4a");
const PAW = hex("#175e63");
const WHITE = hex("#ffffff");

function px(x: number, y: number, c: RGB, a = 1): void {
  if (x < 0 || y < 0 || x >= SW || y >= SW) return;
  const i = (y * SW + x) * 3;
  if (a >= 1) {
    buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2];
  } else {
    buf[i] = Math.round(buf[i] * (1 - a) + c[0] * a);
    buf[i + 1] = Math.round(buf[i + 1] * (1 - a) + c[1] * a);
    buf[i + 2] = Math.round(buf[i + 2] * (1 - a) + c[2] * a);
  }
}

function rect(x: number, y: number, w: number, h: number, c: RGB, a = 1): void {
  const x0 = Math.round(x * SS), y0 = Math.round(y * SS);
  const x1 = Math.round((x + w) * SS), y1 = Math.round((y + h) * SS);
  for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) px(xx, yy, c, a);
}

function ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB, rot = 0, a = 1): void {
  const R = Math.max(rx, ry) + 2;
  const cos = Math.cos(rot), sin = Math.sin(rot);
  for (let y = Math.floor((cy - R) * SS); y <= (cy + R) * SS; y++) {
    for (let x = Math.floor((cx - R) * SS); x <= (cx + R) * SS; x++) {
      const dx = x / SS - cx, dy = y / SS - cy;
      const u = (dx * cos + dy * sin) / rx;
      const v = (-dx * sin + dy * cos) / ry;
      if (u * u + v * v <= 1) px(x, y, c, a);
    }
  }
}

// Elliptical ring (halo, bowl rim, rug border). t = thickness in px.
function ring(cx: number, cy: number, rx: number, ry: number, t: number, c: RGB, rot = 0, a = 1): void {
  const R = Math.max(rx, ry) + t + 2;
  const cos = Math.cos(rot), sin = Math.sin(rot);
  for (let y = Math.floor((cy - R) * SS); y <= (cy + R) * SS; y++) {
    for (let x = Math.floor((cx - R) * SS); x <= (cx + R) * SS; x++) {
      const dx = x / SS - cx, dy = y / SS - cy;
      const u = (dx * cos + dy * sin) / rx;
      const v = (-dx * sin + dy * cos) / ry;
      const d = Math.sqrt(u * u + v * v);
      if (Math.abs(d - 1) * Math.min(rx, ry) <= t / 2) px(x, y, c, a);
    }
  }
}

function polygon(pts: [number, number][], c: RGB, a = 1): void {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x0 = Math.floor(Math.min(...xs) * SS), x1 = Math.ceil(Math.max(...xs) * SS);
  const y0 = Math.floor(Math.min(...ys) * SS), y1 = Math.ceil(Math.max(...ys) * SS);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const X = x / SS, Y = y / SS;
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if (yi > Y !== yj > Y && X < ((xj - xi) * (Y - yi)) / (yj - yi) + xi) inside = !inside;
      }
      if (inside) px(x, y, c, a);
    }
  }
}

// Thick round-capped line; also used for stripes, whiskers, arcs.
function line(x1: number, y1: number, x2: number, y2: number, t: number, c: RGB, a = 1): void {
  const steps = Math.max(2, Math.ceil(Math.hypot(x2 - x1, y2 - y1) * SS));
  for (let i = 0; i <= steps; i++) {
    const x = x1 + ((x2 - x1) * i) / steps;
    const y = y1 + ((y2 - y1) * i) / steps;
    ellipse(x, y, t / 2, t / 2, c, 0, a);
  }
}

// Arc of an ellipse between two angles (radians), thick stroked.
function arc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, t: number, c: RGB, alpha = 1): void {
  const steps = 90;
  let prev: [number, number] | null = null;
  for (let i = 0; i <= steps; i++) {
    const th = a0 + ((a1 - a0) * i) / steps;
    const p: [number, number] = [cx + rx * Math.cos(th), cy + ry * Math.sin(th)];
    if (prev) line(prev[0], prev[1], p[0], p[1], t, c, alpha);
    prev = p;
  }
}

// One wet pawprint: a main pad plus three toes, rotated to walking direction.
function pawprint(cx: number, cy: number, s: number, rot: number): void {
  const cos = Math.cos(rot), sin = Math.sin(rot);
  const at = (lx: number, ly: number): [number, number] => [
    cx + (lx * cos - ly * sin) * s,
    cy + (lx * sin + ly * cos) * s,
  ];
  const [mx, my] = at(0, 8);
  ellipse(mx, my, 17 * s, 13 * s, PAW, rot);
  for (const [lx, ly, r] of [[-19, -8, 7.5], [0, -15, 8], [19, -8, 7.5]] as const) {
    const [tx, ty] = at(lx, ly);
    ellipse(tx, ty, r * s, r * 1.25 * s, PAW, rot);
  }
}

// ---------------------------------------------------------------- scene

// Room: cream wall, sage arch backdrop, terracotta floor, cream rug.
rect(0, 0, W, 700, WALL);
for (let gy = 46; gy < 660; gy += 92)
  for (let gx = 46 + ((gy / 92) % 2) * 46; gx < W; gx += 92)
    ellipse(gx, gy, 5, 5, RUG_RING, 0, 0.45);
ellipse(372, 430, 300, 360, ARCH);          // arch top
rect(72, 430, 600, 272, ARCH);              // arch body
rect(0, 688, W, 16, hex("#e8d3ae"));        // baseboard
rect(0, 704, W, W - 704, FLOOR);
for (let i = 0; i < 6; i++) rect(0, 736 + i * 52, W, 5, FLOOR_D, 0.55);
ellipse(512, 872, 478, 132, RUG);
ring(512, 872, 442, 112, 7, RUG_RING);

// Soft shadows.
ellipse(382, 902, 215, 40, INK, 0, 0.16);
ellipse(796, 792, 175, 34, INK, 0, 0.16);

// ---- The evidence (right): fishbowl knocked on its side, water spilling.
ellipse(728, 852, 238, 58, WATER);                       // puddle
ellipse(728, 844, 205, 44, WATER_L, 0, 0.65);
ellipse(560, 872, 66, 20, WATER, 0, 0.9);                // puddle reaching left
polygon([[668, 648], [716, 700], [700, 812], [612, 826], [636, 706]], WATER, 0.92); // spill stream
ellipse(796, 612, 158, 158, GLASS, 0, 0.92);             // bowl body
ellipse(796, 612, 158, 158, WHITE, 0, 0.18);
arc(796, 612, 158, 158, -2.55, 2.55, 13, GLASS_D);       // bowl outline (open side left)
ellipse(652, 612, 40, 104, WATER_L);                     // mouth of the bowl
ring(652, 612, 40, 104, 13, GLASS_D);                    // rim
ellipse(840, 690, 96, 62, WATER, 0.25, 0.85);            // water left inside
for (const [bx, by, br] of [[880, 560, 15], [905, 610, 10], [852, 516, 9], [700, 790, 8], [640, 830, 6]] as const)
  ring(bx, by, br, br, 4, WHITE, 0, 0.85);               // bubbles
arc(768, 548, 58, 58, 3.6, 4.7, 10, WHITE, 0.75);        // glass highlight
ellipse(622, 758, 7, 11, WATER);                         // splashes by the spill
ellipse(596, 792, 6, 9, WATER);

// The goldfish, marooned in the puddle, deeply unimpressed.
polygon([[806, 828], [862, 796], [856, 848], [862, 884]], FISH); // tail
ellipse(766, 840, 62, 36, FISH, -0.08);                  // body
ellipse(742, 852, 34, 20, hex("#ffb59d"), -0.08, 0.9);   // belly
ellipse(726, 828, 9, 9, INK);                            // eye
arc(716, 856, 14, 10, 3.4, 5.9, 5, INK);                 // frown
arc(772, 818, 26, 30, -1.1, 1.1, 6, hex("#d94f30"));     // gill

// ---- The suspect (left): sitting up straight, halo only slightly crooked.
ring(372, 164, 94, 27, 12, GOLD, -0.18);                 // halo, slightly crooked

// Body: haunches, torso, cream chest.
ellipse(238, 790, 104, 118, CAT_D);
ellipse(238, 790, 94, 108, CAT);
ellipse(526, 790, 104, 118, CAT_D);
ellipse(526, 790, 94, 108, CAT);
ellipse(382, 668, 196, 238, CAT_D);
ellipse(382, 668, 186, 228, CAT);
ellipse(382, 706, 104, 168, CREAM);
for (const s of [-1, 1])                                  // flank stripes
  for (let i = 0; i < 3; i++)
    line(382 + s * 148, 596 + i * 64, 382 + s * 104, 612 + i * 64, 13, CAT_D);

// Tail curled neatly around the front, striped, tip by the wet paw.
arc(382, 786, 258, 128, 0.35, 2.8, 54, CAT_D);
arc(382, 786, 258, 128, 0.35, 2.8, 42, CAT);
for (const th of [0.75, 1.2, 1.65, 2.1, 2.5]) {
  const x = 382 + 258 * Math.cos(th), y = 786 + 128 * Math.sin(th);
  line(x, y - 19, x, y + 19, 13, CAT_D);
}

// Front legs pressed together, paws side by side — the picture of innocence.
for (const lx of [322, 442]) {
  rect(lx - 34, 648, 68, 218, CAT_D);
  ellipse(lx, 648, 34, 30, CAT_D);
  rect(lx - 27, 648, 54, 218, CAT);
  ellipse(lx, 648, 27, 24, CAT);
  ellipse(lx, 876, 46, 28, CAT_D);
  ellipse(lx, 874, 40, 23, CREAM);
  line(lx - 13, 858, lx - 13, 884, 5, CAT_D, 0.7);       // toe lines
  line(lx + 13, 858, lx + 13, 884, 5, CAT_D, 0.7);
}
// …except the right paw is still wet, dripping into the trail.
ellipse(442, 884, 42, 20, WATER, 0, 0.55);
ellipse(486, 918, 8, 12, WATER);
ellipse(414, 930, 6, 9, WATER);

// Ears, then the great round head.
polygon([[252, 330], [238, 168], [382, 252]], CAT_D);
polygon([[262, 312], [254, 196], [356, 258]], PINK);
polygon([[512, 330], [526, 168], [382, 252]], CAT_D);
polygon([[502, 312], [510, 196], [408, 258]], PINK);
ellipse(382, 392, 178, 164, CAT_D);
ellipse(382, 392, 168, 154, CAT);
ellipse(382, 470, 96, 74, CREAM);                        // muzzle
for (let i = -1; i <= 1; i++)                            // forehead stripes
  line(382 + i * 44, 252, 382 + i * 50, 300, 14, CAT_D);
for (const sx of [232, 532])                              // cheek stripes
  for (let i = 0; i < 2; i++)
    line(sx, 420 + i * 40, sx + (sx < 382 ? 44 : -44), 432 + i * 40, 11, CAT_D);
ellipse(268, 466, 30, 17, PINK, 0, 0.55);                // blush
ellipse(496, 466, 30, 17, PINK, 0, 0.55);

// Face: wide eyes glancing firmly away from the bowl, brows up, tiny mouth.
for (const ex of [312, 452]) {
  ellipse(ex, 392, 40, 46, WHITE);
  ellipse(ex - 17, 380, 17, 23, INK);                    // pupils look left/up
  ellipse(ex - 22, 370, 6, 8, WHITE);
  arc(ex, 336, 42, 24, 3.6, 5.8, 9, CAT_D);              // raised brow
}
polygon([[366, 452], [398, 452], [382, 472]], PINK);     // nose
arc(366, 478, 17, 13, 0.15, 2.7, 6, INK);                // mouth, left half
arc(398, 478, 17, 13, 0.45, 3.0, 6, INK);                // mouth, right half
for (const s of [-1, 1])                                  // whiskers
  for (let i = 0; i < 3; i++)
    line(382 + s * 62, 452 + i * 18, 382 + s * 196, 432 + i * 30, 5, INK, 0.55);

// ---- The clue: wet pawprints across the rug, puddle to the cat's wet paw.
pawprint(648, 902, 1.15, -1.45);
pawprint(592, 950, 1.15, -1.65);
pawprint(532, 908, 1.1, -1.5);
pawprint(492, 952, 1.05, -1.6);

// ---------------------------------------------------------------- output

// Downsample SS×SS blocks into the final 1024×1024 RGB image.
const img = new Uint8Array(W * W * 3);
for (let y = 0; y < W; y++) {
  for (let x = 0; x < W; x++) {
    for (let ch = 0; ch < 3; ch++) {
      let sum = 0;
      for (let dy = 0; dy < SS; dy++)
        for (let dx = 0; dx < SS; dx++)
          sum += buf[((y * SS + dy) * SW + x * SS + dx) * 3 + ch];
      img[(y * W + x) * 3 + ch] = Math.round(sum / (SS * SS));
    }
  }
}

// Minimal PNG encoder: signature, IHDR, one IDAT (filter 0 rows), IEND.
const CRC_TABLE = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of data) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  out.set(new TextEncoder().encode(type), 4);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}
const ihdr = new Uint8Array(13);
{
  const v = new DataView(ihdr.buffer);
  v.setUint32(0, W); v.setUint32(4, W);
  ihdr[8] = 8; ihdr[9] = 2; // 8-bit truecolour RGB
}
const raw = new Uint8Array(W * (1 + W * 3));
for (let y = 0; y < W; y++) raw.set(img.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", new Uint8Array(0)),
]);

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
mkdirSync(outDir, { recursive: true });
const outPath = join(outDir, "entry.png");
writeFileSync(outPath, png);
console.log(`wrote ${outPath} (${png.length} bytes, ${W}x${W})`);
