import { SPECIES, SUBSTANCES, NSPEC, ST, ION, WATER, AIR_ID, S_ } from './species.js';

const NSLOT = 4;
const BG = [12, 13, 18];
const pack = (r, g, b) => (0xff000000 | (b << 16) | (g << 8) | r) >>> 0;
const BG_PX = pack(...BG);
const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v | 0);

// ---------- per-species lookup tables ----------
const CR = new Float32Array(NSPEC), CG = new Float32Array(NSPEC), CB = new Float32Array(NSPEC);
const VARY = new Float32Array(NSPEC), ALPHA = new Float32Array(NSPEC), STATE_ = new Uint8Array(NSPEC);
const FLAME = new Uint8Array(NSPEC);   // 1 = sooty (carbon) flame, 2 = clear flame
const GLOW = new Array(NSPEC).fill(null);
const DISCHARGE = new Array(NSPEC).fill(null);
const CONDUCTIVE = new Uint8Array(NSPEC);
const LAMP = S_('LAMP'), CLONE = S_('CLONE');
for (const sp of SPECIES) {
  const c = sp.color;
  CR[sp.id] = c[0]; CG[sp.id] = c[1]; CB[sp.id] = c[2];
  VARY[sp.id] = sp.vary || 0;
  STATE_[sp.id] = sp.state;
  CONDUCTIVE[sp.id] = sp.conductive ? 1 : 0;
  if (sp.special) continue;
  const sub = SUBSTANCES[sp.sub];
  ALPHA[sp.id] = sp.state === ST.GAS ? sp.alpha || 0.3 : 1;
  if (sp.state === ST.GAS) FLAME[sp.id] = sub.counts.C ? 1 : 2;
  if (sp.glow) GLOW[sp.id] = sp.glow;
  if (sp.discharge) DISCHARGE[sp.id] = sp.discharge;
}
const ION_R = ION.map((io) => io?.color?.[0] ?? 0);
const ION_G = ION.map((io) => io?.color?.[1] ?? 0);
const ION_B = ION.map((io) => io?.color?.[2] ?? 0);
const ION_HAS = ION.map((io) => !!io?.color);
// How strongly 1 mol/L of each coloured ion tints water (absorbance-like).
const ION_K = ION.map((io) => (!io?.color ? 0 : io.key === 'I2' || io.key === 'Br2' ? 40 : io.key === 'Mn+2' ? 1 : 2.5));

// ---------- heat view ----------
const LUT_SIZE = 1024, LUT_MIN = -273, LUT_MAX = 3500;
const LUT_SCALE = (LUT_SIZE - 1) / (LUT_MAX - LUT_MIN);
const HEAT_STOPS = [
  [-273, [120, 0, 200]], [-100, [40, 70, 255]], [0, [0, 190, 235]], [22, [28, 34, 52]],
  [100, [150, 40, 40]], [400, [240, 90, 20]], [1000, [255, 210, 40]], [3500, [255, 255, 255]],
];
const HEAT_LUT = new Uint32Array(LUT_SIZE), HEAT_LUT_AIR = new Uint32Array(LUT_SIZE);
for (let k = 0; k < LUT_SIZE; k++) {
  const t = LUT_MIN + k / LUT_SCALE;
  let s = 0;
  while (s < HEAT_STOPS.length - 2 && t > HEAT_STOPS[s + 1][0]) s++;
  const [t0, c0] = HEAT_STOPS[s], [t1, c1] = HEAT_STOPS[s + 1];
  const f = Math.max(0, Math.min(1, (t - t0) / (t1 - t0)));
  const c = c0.map((v, j) => v + (c1[j] - v) * f);
  HEAT_LUT[k] = pack(clamp(c[0]), clamp(c[1]), clamp(c[2]));
  HEAT_LUT_AIR[k] = pack(clamp(c[0] * 0.4), clamp(c[1] * 0.4), clamp(c[2] * 0.4));
}

// Colour of a glowing body at T °C (Draper point ~525 °C: dull red → orange → yellow → white).
const GLOW_LUT = [];
for (let T = 0; T <= 3000; T += 10) {
  const f = Math.max(0, Math.min(1, (T - 500) / 1700));
  GLOW_LUT.push([255, 40 + 215 * Math.sqrt(f), 10 + 230 * f * f, Math.min(0.92, (T - 500) / 500)]);
}

export function render(world, buf, heatView) {
  const { type, temp, spark, ctype, shade, ionId, ionC, ppt, pptN } = world;
  const n = world.w * world.h;

  if (heatView) {
    for (let i = 0; i < n; i++) {
      let k = ((temp[i] - LUT_MIN) * LUT_SCALE) | 0;
      k = k < 0 ? 0 : k >= LUT_SIZE ? LUT_SIZE - 1 : k;
      buf[i] = type[i] === AIR_ID ? HEAT_LUT_AIR[k] : HEAT_LUT[k];
    }
    return;
  }

  for (let i = 0; i < n; i++) {
    const t = type[i];
    const T = temp[i];
    if (t === AIR_ID) {
      // Very hot air (around a flame or an explosion) glows faintly.
      if (T > 900) {
        const a = Math.min(0.5, (T - 900) / 2500);
        buf[i] = pack(clamp(BG[0] + (255 - BG[0]) * a), clamp(BG[1] + (150 - BG[1]) * a), clamp(BG[2] + (60 - BG[2]) * a));
      } else buf[i] = BG_PX;
      continue;
    }
    const v = VARY[t] ? ((shade[i] - 128) * VARY[t]) / 128 : 0;
    let r = CR[t] + v, g = CG[t] + v, b = CB[t] + v;
    const st = STATE_[t];

    if (t === WATER) {
      // Dissolved coloured ions tint the water; a suspended precipitate clouds it.
      const base = i * NSLOT;
      for (let k = 0; k < NSLOT; k++) {
        const id = ionId[base + k];
        if (!id || !ION_HAS[id]) continue;
        const a = 1 - Math.exp(-ION_K[id] * ionC[base + k]);
        const m = a > 0.85 ? 0.85 : a;
        r += (ION_R[id] - r) * m; g += (ION_G[id] - g) * m; b += (ION_B[id] - b) * m;
      }
      const p = ppt[i];
      if (p) {
        const sp = SPECIES[p];
        const vol = (pptN[i] * sp.M) / sp.density; // cm³ of solid in 1 cm³
        const m = Math.min(0.85, Math.sqrt(vol) * 8); // fine particles scatter strongly
        r += (CR[p] - r) * m; g += (CG[p] - g) * m; b += (CB[p] - b) * m;
      }
    } else if (spark[i]) {
      if (t === LAMP) { r = 255; g = 238; b = 160; }
      else if (DISCHARGE[t]) {
        const dc = DISCHARGE[t];
        buf[i] = pack(dc[0] * 0.85 + BG[0] * 0.15, dc[1] * 0.85 + BG[1] * 0.15, dc[2] * 0.85 + BG[2] * 0.15);
        continue;
      } else if (CONDUCTIVE[t]) { r += (255 - r) * 0.2; g += (250 - g) * 0.2; b += (170 - b) * 0.2; }
    } else if (t === CLONE && ctype[i]) {
      const c = ctype[i];
      r = (r * 2 + CR[c]) / 3; g = (g * 2 + CG[c]) / 3; b = (b * 2 + CB[c]) / 3;
    }

    const gl = GLOW[t];
    if (gl) {
      const f = 0.25 + Math.random() * 0.35;
      r += (gl[0] - r) * f; g += (gl[1] - g) * f; b += (gl[2] - b) * f;
    }

    if (st === ST.GAS) {
      let a = ALPHA[t];
      if (T > 800) {
        // Hot gas is flame: sooty yellow-orange where carbon burns, faint blue-violet otherwise.
        const f = Math.min(1, (T - 800) / 1200);
        if (FLAME[t] === 1) { r = 255; g = 120 + 110 * f * Math.random(); b = 30; a = Math.max(a, 0.35 + 0.5 * f); }
        else { r += (255 - r) * 0.5 * f; g += (160 - g) * 0.5 * f; b += (120 - b) * 0.5 * f; a = Math.max(a, 0.15 + 0.3 * f); }
      }
      r = BG[0] + (r - BG[0]) * a; g = BG[1] + (g - BG[1]) * a; b = BG[2] + (b - BG[2]) * a;
    } else if (T > 500) {
      // Incandescence of hot solids and liquids.
      const L = GLOW_LUT[T >= 3000 ? 300 : ((T / 10) | 0)];
      const m = L[3];
      r += (L[0] - r) * m; g += (L[1] - g) * m; b += (L[2] - b) * m;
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
      if (!inside(dx + 1, dy) || !inside(dx - 1, dy) || !inside(dx, dy + 1) || !inside(dx, dy - 1)) out.push(dx, dy);
    }
  }
  return out;
}
