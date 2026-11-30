import { ELEMENTS as EL, E, ST, R } from './elements.js';
import { colorOf } from './chem.js';

// Species whose colour depends on what they are made of.
const DYN = Uint8Array.from(EL, (d) => (d.compound || d.generic ? 1 : 0));

const BG = [12, 13, 18];
const pack = (r, g, b) => (0xff000000 | (b << 16) | (g << 8) | r) >>> 0;
const BG_PX = pack(...BG);
const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v | 0);

// Temperature → colour lookup for the heat view.
const LUT_SIZE = 1024;
const LUT_MIN = -273;
const LUT_MAX = 3500;
const LUT_SCALE = (LUT_SIZE - 1) / (LUT_MAX - LUT_MIN);
const HEAT_STOPS = [
  [-273, [120, 0, 200]],
  [-100, [40, 70, 255]],
  [0, [0, 190, 235]],
  [22, [28, 34, 52]],
  [100, [150, 40, 40]],
  [400, [240, 90, 20]],
  [1000, [255, 210, 40]],
  [3500, [255, 255, 255]],
];
const HEAT_LUT = new Uint32Array(LUT_SIZE);
const HEAT_LUT_AIR = new Uint32Array(LUT_SIZE);
for (let k = 0; k < LUT_SIZE; k++) {
  const t = LUT_MIN + k / LUT_SCALE;
  let s = 0;
  while (s < HEAT_STOPS.length - 2 && t > HEAT_STOPS[s + 1][0]) s++;
  const [t0, c0] = HEAT_STOPS[s];
  const [t1, c1] = HEAT_STOPS[s + 1];
  const f = Math.max(0, Math.min(1, (t - t0) / (t1 - t0)));
  const c = c0.map((v, j) => v + (c1[j] - v) * f);
  HEAT_LUT[k] = pack(clamp(c[0]), clamp(c[1]), clamp(c[2]));
  HEAT_LUT_AIR[k] = pack(clamp(c[0] * 0.4), clamp(c[1] * 0.4), clamp(c[2] * 0.4));
}

export function render(world, buf, heatView) {
  const { type, temp, life, spark, ctype, sub, sub2, shade } = world;
  const n = world.w * world.h;

  if (heatView) {
    for (let i = 0; i < n; i++) {
      let k = ((temp[i] - LUT_MIN) * LUT_SCALE) | 0;
      k = k < 0 ? 0 : k >= LUT_SIZE ? LUT_SIZE - 1 : k;
      buf[i] = type[i] === 0 ? HEAT_LUT_AIR[k] : HEAT_LUT[k];
    }
    return;
  }

  for (let i = 0; i < n; i++) {
    const t = type[i];
    if (t === 0) { buf[i] = BG_PX; continue; }
    const d = EL[t];
    const c = DYN[t] ? colorOf(t, ctype[i], sub[i], sub2[i]) : d.color;
    const v = d.vary ? ((shade[i] - 128) * d.vary) >> 7 : 0;
    let r = c[0] + v, g = c[1] + v, b = c[2] + v;

    switch (d.render) {
      case R.FIRE: {
        const f = Math.min(1, life[i] / 0.3); // flame parcels live ~0.15–0.4 s
        const bc = ctype[i] ? EL[ctype[i]].burnColor : null;
        if (bc) {
          // Flame coloured by its fuel: blue methane/hydrogen, white magnesium, yellow sodium.
          const a = 0.35 + 0.65 * f;
          r = BG[0] + (bc[0] - BG[0]) * a;
          g = BG[1] + (bc[1] - BG[1]) * a + v;
          b = BG[2] + (bc[2] - BG[2]) * a;
        } else {
          r = 255;
          g = 50 + f * 175 + v;
          b = 15 + f * f * 70;
        }
        break;
      }
      case R.FADE: {
        const a = Math.min(1, life[i] / 12); // smoke thins out over its last ~12 s
        r = BG[0] + (r - BG[0]) * a;
        g = BG[1] + (g - BG[1]) * a;
        b = BG[2] + (b - BG[2]) * a;
        break;
      }
      case R.CONDUCTOR:
        if (spark[i] > 0) {
          const f = 0.2; // a faint tint so you can see which wires carry current
          r += (255 - r) * f; g += (250 - g) * f; b += (170 - b) * f;
        }
        break;
      case R.LAMP:
        if (spark[i] > 0) {
          const f = 1;
          r += (255 - r) * f; g += (238 - g) * f; b += (160 - b) * f;
        }
        break;
      case R.DISCHARGE:
        // Noble gas lit up by an electric current.
        if (spark[i] > 0) {
          const dc = d.discharge, f = 0.75;
          r = BG[0] + (dc[0] - BG[0]) * f; g = BG[1] + (dc[1] - BG[1]) * f; b = BG[2] + (dc[2] - BG[2]) * f;
          buf[i] = pack(clamp(r), clamp(g), clamp(b));
          continue;
        }
        break;
      case R.CLONE:
        if (ctype[i]) {
          const cc = EL[ctype[i]].color;
          r = (r * 2 + cc[0]) / 3; g = (g * 2 + cc[1]) / 3; b = (b * 2 + cc[2]) / 3;
        }
        break;
    }

    // Radioactive glow (radium, actinium...) and phosphorus's green chemiluminescence.
    const gl = d.glow || d.chemGlow;
    if (gl) {
      const f = 0.25 + Math.random() * 0.35;
      r += (gl[0] - r) * f; g += (gl[1] - g) * f; b += (gl[2] - b) * f;
    }

    // Real gases are mostly invisible; draw them faintly.
    if (d.alpha) {
      r = BG[0] + (r - BG[0]) * d.alpha;
      g = BG[1] + (g - BG[1]) * d.alpha;
      b = BG[2] + (b - BG[2]) * d.alpha;
    }

    // Burning particles flicker (orange, or their own flame colour: white for Mg, yellow for Na).
    if (d.flammable && life[i] > 0) {
      const fl = Math.random();
      if (d.burnColor) {
        const bc = d.burnColor;
        r += (bc[0] - r) * 0.85; g += (bc[1] * (0.85 + fl * 0.15) - g) * 0.85; b += (bc[2] - b) * 0.85;
      } else {
        r += (255 - r) * 0.7;
        g += (90 + fl * 110 - g) * 0.7;
        b += (20 - b) * 0.7;
      }
    }

    // Anything solid or liquid glows when very hot.
    const T = temp[i];
    if (T > 480 && d.state !== ST.GAS && d.state !== ST.ENERGY) {
      const f = Math.min(1, (T - 480) / 1200);
      const m = Math.min(0.9, f * 1.6);
      r += (255 - r) * m;
      g += (70 + 185 * f - g) * m;
      b += (20 + 200 * f * f - b) * m;
    }

    buf[i] = pack(clamp(r), clamp(g), clamp(b));
  }
}

// Lighten the cells on the brush outline so the cursor is visible on the grid.
export function drawBrush(buf, w, h, cx, cy, offsets) {
  for (let k = 0; k < offsets.length; k += 2) {
    const x = cx + offsets[k], y = cy + offsets[k + 1];
    if (x < 0 || y < 0 || x >= w || y >= h) continue;
    const i = y * w + x;
    buf[i] = ((((buf[i] >>> 1) & 0x7f7f7f7f) + 0x60606060) | 0xff000000) >>> 0;
  }
}

export function brushOutline(r) {
  const r2 = r * r + r * 0.8;
  const inside = (dx, dy) => dx * dx + dy * dy <= r2;
  const out = [];
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      if (!inside(dx, dy)) continue;
      if (!inside(dx + 1, dy) || !inside(dx - 1, dy) || !inside(dx, dy + 1) || !inside(dx, dy - 1)) {
        out.push(dx, dy);
      }
    }
  }
  return out;
}
