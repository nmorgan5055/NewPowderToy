// The simulation. One particle = 1 cm³ of one species (a substance in one
// phase). The 2D world is read as a cross-section of a deep 3D one: solids and
// liquids lose heat to the 22 °C room only through faces exposed to air, while
// air and gases mix with the room. Empty cells are room air. Water particles also carry dissolved ions (up to four
// kinds, with concentrations in mol/L) and any precipitate suspended in them.
// step(dt) advances dt seconds of simulated time.
//
// Limits of a particle grid, stated plainly:
//   - Particles move at most one cell per step, so motion is only real-time at
//     moderate time rates.
//   - A particle fills one cell, so gas cannot expand to its real volume; gas
//     with no room around it escapes (is vented).
//   - Air is an unlimited reservoir of O₂ (it does not get used up locally).

import {
  SPECIES, NSPEC, STATE, DENSITY, CAP, EPS, KCOND, ST, AMBIENT, GAS_MOL, R, ION, ION_BY_KEY, ISOTOPES, SUBSTANCES,
  SUB_BY_KEY, WATER, AIR_ID, S_,
} from './species.js';
import { PAIR_IDX, PAIR_LIST, UNI, HOMO, PRECIP, DISSOLVE_BY_SUB, AIR_ACTIVITY, FARADAY } from './chemistry.js';

const rnd = Math.random;
const K0 = 273.15;
export const CELL = 0.01;          // m
const FACE = 1e-4;                 // m²: one face of a cell
const H_CONV = 15;                 // W/(m²·K): natural convection at an exposed surface
const G_AIR_ROOM = H_CONV * 2 * FACE; // air / gas cells mixing with the room
const SIGMA = 5.670374e-8;
const NA = 6.02214076e23;
const V_FALL = 1.0, V_GAS = 0.3;   // m/s
const NSLOT = 4;                   // dissolved species per water particle
const MIX_D = 1e-5;                // m²/s: effective mixing of solutions (convection at the cm scale)
const MIN_T = -273.15, MAX_T = 20000;
const DONE = 0.9999;
const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
const N8X = [-1, 0, 1, -1, 1, -1, 0, 1], N8Y = [-1, -1, -1, 0, 0, 1, 1, 1];
const LN_AIR = {};
for (const [k, v] of Object.entries(AIR_ACTIVITY)) LN_AIR[k] = Math.log(v);
const ICE = S_('H2O(s)'), STEAM = S_('H2O(g)');
const BATTERY = S_('BATTERY'), HEATER = S_('HEATER'), COOLER = S_('COOLER'), LAMP = S_('LAMP'), CLONE = S_('CLONE'),
  VOID = S_('VOID'), WALL = S_('WALL');
const O2_GAS = S_('O2(g)');
const ION_H = ION_BY_KEY['H+'].idx, ION_OH = ION_BY_KEY['OH-'].idx, ION_CL = ION_BY_KEY['Cl-'].idx;

// Initial temperature for a freshly drawn particle: room temperature, unless that
// species would not exist at room temperature (liquid nitrogen, dry ice, steam).
for (const sp of SPECIES) {
  if (sp.special) continue;
  let T = AMBIENT;
  if (sp.phase === 's' && sp.mp !== null && sp.mp < AMBIENT) T = sp.mp - 5;
  if (sp.phase === 's' && sp.mp === null && sp.bp !== null && sp.bp < AMBIENT) T = sp.bp - 2;
  if (sp.phase === 'l' && sp.bp !== null && sp.bp < AMBIENT) T = sp.bp - 1;
  if (sp.phase === 'l' && sp.mp !== null && sp.mp > AMBIENT) T = sp.mp + 10;
  if (sp.phase === 'g' && sp.bp !== null && sp.bp > AMBIENT) T = sp.bp + 10;
  sp.T0 = T;
}
// Daughter species of each isotope (a radium particle decays into radon gas).
for (const iso of ISOTOPES) {
  if (!iso.to) { iso.daughters = null; continue; }
  const list = typeof iso.to === 'string' ? [[iso.to, 1]] : iso.to;
  iso.daughters = list.map(([name, b]) => {
    const sym = name.split('-')[0];
    const sub = SUBSTANCES.find((s) => s.elem && s.sym === sym);
    return [ISOTOPES.findIndex((x) => x.name === name), sub.species[sub.std], b];
  });
}
const MIX_IDS = new Uint8Array(8);
const HEAT_CELLS = new Int32Array(5);
const EXPLOSIVE_UNI = Array.from({ length: NSPEC }, (_, t) => UNI[t].find((r) => r.explosive) || null);
const ION_COLOR_EXISTS = ION.map((io) => !!io?.color);

// Activity coefficient of an ion of charge z at ionic strength I (mol/L):
// extended Debye–Hückel, plus a salting-out term for singly charged ions
// (Truesdell–Jones form). Gives γ ≈ 0.04 for 1 M CuSO₄ and ≈ 1 for 6 M NaCl,
// close to measured values. Returned as ln γ.
const LN10 = Math.log(10);
function lnGamma(z, I) {
  if (!z) return 0;
  const s = Math.sqrt(Math.min(I, 10));
  return LN10 * (-0.51 * z * z * (s / (1 + s)) + (z === 1 || z === -1 ? 0.06 * Math.min(I, 10) : 0));
}

function pickWeighted(list) {
  let r = rnd();
  for (const e of list) if ((r -= e[e.length - 1]) <= 0) return e;
  return list[list.length - 1];
}

export class World {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    const n = w * h;
    this.type = new Uint16Array(n);
    this.temp = new Float32Array(n);
    this.latent = new Float32Array(n); // J absorbed towards a phase change (+ up, − down)
    this.prog = new Float32Array(n);   // fraction of this particle used up by reactions
    this.power = new Float32Array(n);  // W generated in it this step (radioactivity)
    this.spark = new Uint8Array(n);    // carrying current this step
    this.sub = new Uint8Array(n);      // isotope index (elements)
    this.ctype = new Uint16Array(n);   // what a Source copies
    this.ionId = new Uint8Array(n * NSLOT);
    this.ionC = new Float32Array(n * NSLOT); // mol/L
    this.ppt = new Uint16Array(n);     // species of precipitate suspended in a water particle
    this.pptN = new Float32Array(n);   // mol of it
    this.shade = new Uint8Array(n);
    this.stamp = new Uint16Array(n);
    this.queue = new Int32Array(n);
    this.gasQueue = [];
    this.batteries = [];
    this.arcs = [];
    this.roomDecay = new Float32Array(NSPEC);
    this.cachedDt = -1;
    this.frame = 1;
    this.count = 0;
    this.time = 0;
    this.dt = 1 / 60;
    this.vented = 0;
    this.clear();
  }

  clear() {
    this.type.fill(0); this.temp.fill(AMBIENT); this.latent.fill(0); this.prog.fill(0); this.power.fill(0);
    this.spark.fill(0); this.sub.fill(0); this.ctype.fill(0); this.ionId.fill(0); this.ionC.fill(0);
    this.ppt.fill(0); this.pptN.fill(0); this.stamp.fill(0);
    this.count = 0; this.time = 0; this.vented = 0;
  }

  inb(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }

  randN4(x, y) {
    const k = (rnd() * 4) | 0;
    const nx = x + DX[k], ny = y + DY[k];
    return nx >= 0 && ny >= 0 && nx < this.w && ny < this.h ? ny * this.w + nx : -1;
  }

  // ---------- cell primitives ----------

  create(i, t, iso = 0) {
    const sp = SPECIES[t];
    this.type[i] = t;
    this.temp[i] = sp.T0 ?? AMBIENT;
    this.latent[i] = 0; this.prog[i] = 0; this.spark[i] = 0; this.ctype[i] = 0;
    this.sub[i] = iso || (sp.isotopes ? this.pickIsotope(sp.isotopes) : 0);
    this.clearIons(i);
    this.shade[i] = (rnd() * 256) | 0;
    this.stamp[i] = this.frame;
  }

  pickIsotope(list) {
    let r = rnd();
    for (const [idx, ab] of list) if ((r -= ab) <= 0) return idx;
    return 0;
  }

  // Change species in place, keeping temperature. keep = same material changing
  // phase (keeps isotope, reaction progress and, for water, dissolved ions).
  transform(i, t, keep = false) {
    this.type[i] = t;
    this.latent[i] = 0;
    this.spark[i] = 0;
    if (!keep) { this.prog[i] = 0; this.sub[i] = SPECIES[t].isotopes ? this.pickIsotope(SPECIES[t].isotopes) : 0; }
    if (t !== WATER) this.clearIons(i);
    this.stamp[i] = this.frame;
  }

  remove(i) {
    this.type[i] = AIR_ID;
    this.latent[i] = 0; this.prog[i] = 0; this.spark[i] = 0; this.sub[i] = 0; this.ctype[i] = 0;
    this.clearIons(i);
  }

  clearIons(i) {
    const b = i * NSLOT;
    for (let k = 0; k < NSLOT; k++) { this.ionId[b + k] = 0; this.ionC[b + k] = 0; }
    this.ppt[i] = 0; this.pptN[i] = 0;
  }

  swap(i, j) {
    const { type, temp, latent, prog, spark, sub, ctype, ppt, pptN, shade, stamp, ionId, ionC } = this;
    let a = type[i]; type[i] = type[j]; type[j] = a;
    let f = temp[i]; temp[i] = temp[j]; temp[j] = f;
    f = latent[i]; latent[i] = latent[j]; latent[j] = f;
    f = prog[i]; prog[i] = prog[j]; prog[j] = f;
    a = spark[i]; spark[i] = spark[j]; spark[j] = a;
    a = sub[i]; sub[i] = sub[j]; sub[j] = a;
    a = ctype[i]; ctype[i] = ctype[j]; ctype[j] = a;
    a = ppt[i]; ppt[i] = ppt[j]; ppt[j] = a;
    f = pptN[i]; pptN[i] = pptN[j]; pptN[j] = f;
    a = shade[i]; shade[i] = shade[j]; shade[j] = a;
    const bi = i * NSLOT, bj = j * NSLOT;
    for (let k = 0; k < NSLOT; k++) {
      a = ionId[bi + k]; ionId[bi + k] = ionId[bj + k]; ionId[bj + k] = a;
      f = ionC[bi + k]; ionC[bi + k] = ionC[bj + k]; ionC[bj + k] = f;
    }
    stamp[i] = stamp[j] = this.frame;
  }

  // ---------- dissolved ions ----------

  ionConc(i, idx) {
    const b = i * NSLOT;
    for (let k = 0; k < NSLOT; k++) if (this.ionId[b + k] === idx) return this.ionC[b + k];
    return 0;
  }

  // Add dc mol/L of ion idx (negative to remove). If all slots are taken, the
  // weakest one is dropped (a trace below anything that matters).
  ionAdd(i, idx, dc) {
    const b = i * NSLOT;
    let free = -1, weakest = -1;
    for (let k = 0; k < NSLOT; k++) {
      const id = this.ionId[b + k];
      if (id === idx) {
        const c = this.ionC[b + k] + dc;
        if (c <= 1e-12) { this.ionId[b + k] = 0; this.ionC[b + k] = 0; } else this.ionC[b + k] = c;
        return;
      }
      if (id === 0 && free < 0) free = k;
      if (id !== 0 && (weakest < 0 || this.ionC[b + k] < this.ionC[b + weakest])) weakest = k;
    }
    if (dc <= 0) return;
    const k = free >= 0 ? free : weakest;
    this.ionId[b + k] = idx;
    this.ionC[b + k] = dc;
  }

  hasIons(i) {
    const b = i * NSLOT;
    return this.ionId[b] !== 0 || this.ionId[b + 1] !== 0 || this.ionId[b + 2] !== 0 || this.ionId[b + 3] !== 0;
  }

  ionTotal(i) {
    const b = i * NSLOT;
    let s = 0;
    for (let k = 0; k < NSLOT; k++) s += this.ionC[b + k];
    return s;
  }

  // Density of a particle; solutions get denser with dissolved mass.
  density(i) {
    const t = this.type[i];
    if (t !== WATER) return DENSITY[t];
    const b = i * NSLOT;
    if (!this.ionId[b] && !this.ionId[b + 1] && !this.ionId[b + 2] && !this.ionId[b + 3]) return 1;
    let g = 0;
    for (let k = 0; k < NSLOT; k++) if (this.ionId[b + k]) g += this.ionC[b + k] * ION[this.ionId[b + k]].M;
    return 1 + g * 0.0006;
  }

  ionicStrength(i) {
    const b = i * NSLOT;
    let s = 0;
    for (let k = 0; k < NSLOT; k++) {
      const id = this.ionId[b + k];
      if (id) s += this.ionC[b + k] * ION[id].charge * ION[id].charge;
    }
    return 0.5 * s;
  }

  // ln of the activity of ion idx in water particle i (concentration × γ).
  lnAct(i, idx, I, floor = 1e-12) {
    return Math.log(Math.max(this.ionConc(i, idx), floor)) + lnGamma(ION[idx].charge, I);
  }

  pH(i) {
    const h = this.ionConc(i, ION_H), oh = this.ionConc(i, ION_OH);
    if (h > 1e-7) return -Math.log10(h);
    if (oh > 1e-7) return 14 + Math.log10(oh);
    return 7;
  }

  // ---------- heat and gas helpers ----------

  // Deposit heat (J) into a cell and its solid/liquid neighbours, raising them
  // all by the same amount (gas and air nearby get the heat only if there is
  // nothing else: their heat capacity is ~1000× smaller).
  releaseHeat(x, y, joules) {
    const { w, type, temp } = this;
    const i = y * w + x;
    const cells = HEAT_CELLS;
    let n = 0, c = 0;
    for (let k = -1; k < 4; k++) {
      const nx = k < 0 ? x : x + DX[k], ny = k < 0 ? y : y + DY[k];
      if (!this.inb(nx, ny)) continue;
      const j = ny * w + nx;
      const s = STATE[type[j]];
      if (s === ST.GAS || s === ST.NONE) continue;
      cells[n++] = j;
      c += CAP[type[j]];
    }
    if (!n) { cells[n++] = i; c = CAP[type[i]]; }
    const dT = joules / c;
    for (let k = 0; k < n; k++) temp[cells[k]] += dT;
  }

  // Gas is queued and placed after the current particle's update, because
  // pushing a liquid column can move particles around.
  emitGas(x, y, t, moles, T) {
    if (moles > 0) this.gasQueue.push(x, y, t, moles, T);
  }

  flushGas() {
    const q = this.gasQueue;
    for (let k = 0; k < q.length; k += 5) this.placeGas(q[k], q[k + 1], q[k + 2], q[k + 3], q[k + 4]);
    q.length = 0;
  }

  // 1 cell = 1 cm³ of gas at room conditions = 1/24 200 mol. Under a liquid, the
  // gas pushes the liquid column up by one cell and appears as a rising bubble.
  placeGas(x, y, t, moles, T) {
    const cells = moles / GAS_MOL;
    let n = Math.floor(cells) + (rnd() < cells % 1 ? 1 : 0);
    if (!n) return;
    const start = (rnd() * 8) | 0;
    for (let k = 0; k < 8 && n > 0; k++) {
      const q = (start + k) & 7;
      const nx = x + N8X[q], ny = y + N8Y[q];
      if (!this.inb(nx, ny)) continue;
      const j = ny * this.w + nx;
      if (this.type[j] !== AIR_ID) {
        if (STATE[this.type[j]] !== ST.LIQUID || !this.pushUp(nx, ny)) continue;
      }
      this.create(j, t);
      this.temp[j] = T;
      n--;
    }
    this.vented += n;
  }

  pushUp(x, y) {
    const { w, type } = this;
    let top = y - 1;
    while (top >= 0 && y - top < 60) {
      const t = type[top * w + x];
      if (t === AIR_ID) break;
      const s = STATE[t];
      if (s !== ST.LIQUID && s !== ST.GAS) return false;
      top--;
    }
    if (top < 0 || type[top * w + x] !== AIR_ID) return false;
    for (let yy = top; yy < y; yy++) this.swap(yy * w + x, (yy + 1) * w + x);
    return true;
  }

  // ---------- main step ----------

  step(dt = 1 / 60) {
    this.dt = dt;
    this.time += dt;
    this.frame = this.frame >= 65535 ? 1 : this.frame + 1;
    this.pFall = Math.min(1, (V_FALL * dt) / CELL);
    this.pGas = Math.min(1, (V_GAS * dt) / CELL);
    this.mixF = Math.min(0.25, (MIX_D * dt * 4) / (CELL * CELL));
    this.batteries.length = 0;
    const { w, h, type, stamp } = this;
    const f = this.frame;
    let count = 0;
    for (let y = h - 1; y >= 0; y--) {
      const ltr = rnd() < 0.5;
      const row = y * w;
      for (let k = 0; k < w; k++) {
        const x = ltr ? k : w - 1 - k;
        const i = row + x;
        const t = type[i];
        if (t === AIR_ID) continue;
        count++;
        if (stamp[i] === f) continue;
        this.update(x, y, i, t);
        if (this.gasQueue.length) this.flushGas();
      }
    }
    this.count = count;
    this.powerGrid();
    this.diffuseHeat(dt);
  }

  update(x, y, i, t) {
    const sp = SPECIES[t];
    if (sp.special) { this.device(x, y, i, t); return; }

    if (this.sub[i] && this.decay(i, t)) return;
    if (this.phaseChange(x, y, i, t, sp)) return;

    // Reactions: a particle decomposing on its own, then one with a random neighbour.
    const uni = UNI[t];
    for (let k = 0; k < uni.length; k++) if (this.runUni(x, y, i, uni[k])) return;
    const j = this.randN4(x, y);
    if (j >= 0) {
      const li = PAIR_IDX[t * NSPEC + this.type[j]];
      if (li >= 0) {
        const list = PAIR_LIST[li];
        for (let k = 0; k < list.length; k++) {
          if (this.runPair(x, y, i, j, list[k].r, list[k].swap)) return;
          if (this.type[i] !== t) return;
        }
      }
      if (t === ICE) this.iceMelt(i, j);
    }
    if (t === WATER) {
      if (this.solution(x, y, i)) return;
    }
    if (this.spark[i]) this.powered(x, y, i, t);

    switch (sp.state) {
      case ST.POWDER: if (rnd() < this.pFall) this.movePowder(x, y, i, t); break;
      case ST.LIQUID: if (rnd() < (sp.visc ? Math.min(1, (sp.visc * this.dt) / CELL) : this.pFall)) this.moveLiquid(x, y, i, t, sp); break;
      case ST.GAS: if (rnd() < this.pGas) this.moveGas(x, y, i, t); break;
    }
  }

  // ---------- lab equipment ----------
  device(x, y, i, t) {
    const sp = SPECIES[t];
    if (sp.fixedTemp !== undefined) this.temp[i] = sp.fixedTemp;
    if (t === BATTERY) this.batteries.push(i);
    else if (t === VOID) {
      for (let k = 0; k < 4; k++) {
        const nx = x + DX[k], ny = y + DY[k];
        if (!this.inb(nx, ny)) continue;
        const j = ny * this.w + nx;
        if (!SPECIES[this.type[j]].special) this.remove(j);
      }
    } else if (t === CLONE) {
      if (!this.ctype[i]) {
        for (let k = 0; k < 8; k++) {
          const nx = x + N8X[k], ny = y + N8Y[k];
          if (!this.inb(nx, ny)) continue;
          const j = ny * this.w + nx;
          if (!SPECIES[this.type[j]].special) {
            this.ctype[i] = this.type[j];
            // remember dissolved ions in this particle's own slots
            const bi = i * NSLOT, bj = j * NSLOT;
            for (let s = 0; s < NSLOT; s++) { this.ionId[bi + s] = this.ionId[bj + s]; this.ionC[bi + s] = this.ionC[bj + s]; }
            break;
          }
        }
      } else if (rnd() < -Math.expm1(-10 * this.dt)) {
        const k = (rnd() * 8) | 0;
        const nx = x + N8X[k], ny = y + N8Y[k];
        if (this.inb(nx, ny)) {
          const j = ny * this.w + nx;
          if (this.type[j] === AIR_ID) {
            this.create(j, this.ctype[i]);
            const bi = i * NSLOT, bj = j * NSLOT;
            for (let s = 0; s < NSLOT; s++) { this.ionId[bj + s] = this.ionId[bi + s]; this.ionC[bj + s] = this.ionC[bi + s]; }
          }
        }
      }
    }
  }

  // ---------- radioactivity ----------
  // Each element particle is one isotope. Over dt a fraction 1 − e^(−λ·dt) of its
  // atoms decay, heating it (alpha/beta particles stop inside solids and liquids;
  // from a gas they reach the container walls instead). The whole particle turns
  // into the daughter with that same probability.
  decay(i, t) {
    const iso = ISOTOPES[this.sub[i]];
    if (!iso || !iso.lambda) return false;
    const frac = -Math.expm1(-iso.lambda * this.dt);
    if (STATE[t] !== ST.GAS) {
      const atoms = (DENSITY[t] / iso.A) * NA;
      this.power[i] += (atoms * frac * iso.Q) / this.dt;
    }
    if (rnd() >= frac) return false;
    const [di, ds] = pickWeighted(iso.daughters);
    const T = this.temp[i];
    this.transform(i, ds);
    this.sub[i] = di;
    this.temp[i] = T;
    return true;
  }

  // ---------- phase changes with latent heat ----------
  // Heat beyond a melting/boiling point goes into `latent` instead of raising the
  // temperature; once a particle has absorbed its latent heat it changes phase.
  // Dissolved ions lower water's freezing point and raise its boiling point.
  phaseChange(x, y, i, t, sp) {
    if (sp.up === undefined && sp.down === undefined) return false;
    // Fast path: comfortably inside this phase's range and not part-way through a change.
    const T0 = this.temp[i];
    if (this.latent[i] === 0 && (t !== WATER || !this.hasIons(i))
      && (sp.up === undefined || T0 < (sp.phase === 's' ? sp.mp ?? sp.bp : sp.bp))
      && (sp.down === undefined || T0 > (sp.phase === 'l' ? sp.mp : sp.bp))) return false;
    let upT = null, downT = null;
    const n = sp.n;
    if (sp.phase === 's') upT = sp.mp ?? sp.bp;
    else if (sp.phase === 'l') { upT = sp.bp; downT = sp.mp; }
    else downT = sp.bp;
    if (t === WATER) {
      const m = this.ionTotal(i);
      if (m > 0) { upT += 0.512 * m; downT -= 1.86 * m; }
    }
    if (sp.up === undefined) upT = null;
    if (sp.down === undefined) downT = null;
    const upL = (sp.Lup ?? 0) * n, downL = (sp.Ldown ?? 0) * n;
    const C = CAP[t];
    let T = this.temp[i], lat = this.latent[i];
    if (upT !== null && T > upT) { lat += (T - upT) * C; T = upT; }
    else if (upT !== null && lat > 0) { const give = Math.min(lat, (upT - T) * C); lat -= give; T += give / C; }
    if (downT !== null && T < downT) { lat -= (downT - T) * C; T = downT; }
    else if (downT !== null && lat < 0) { const give = Math.min(-lat, (T - downT) * C); lat += give; T -= give / C; }
    this.temp[i] = T;
    this.latent[i] = lat;
    let to = -1, thr = 0, left = 0;
    if (upT !== null && lat >= upL) { to = sp.up; thr = upT; left = lat - upL; }
    else if (downT !== null && lat <= -downL) { to = sp.down; thr = downT; left = lat + downL; }
    if (to < 0) return false;
    if (t === WATER && (this.ionTotal(i) > 0 || this.pptN[i] > 0)) {
      const crystal = this.expelSolutes(x, y, i);
      if (crystal) { this.transform(i, crystal); return true; }
    }
    this.transform(i, to, true);
    let dT = left / CAP[to];
    if (STATE[to] === ST.GAS && Math.abs(dT) > 50) {
      // A gas particle holds far less matter than the liquid it came from (it
      // cannot expand to its real volume), so it cannot take all the leftover
      // heat; the rest goes to the surroundings rather than vanishing.
      const keep = Math.sign(dT) * 50;
      this.releaseHeat(x, y, (dT - keep) * CAP[to]);
      dT = keep;
    }
    this.temp[i] = thr + dT;
    return true;
  }

  // Water boiling or freezing leaves its solutes behind: they move into a
  // neighbouring water particle (concentrating it), or crystallise out. Returns
  // the species of the crystal this particle becomes, or 0.
  expelSolutes(x, y, i) {
    const b = i * NSLOT;
    for (let k = 0; k < 4; k++) {
      const j = this.randN4(x, y);
      if (j >= 0 && this.type[j] === WATER) {
        for (let s = 0; s < NSLOT; s++) if (this.ionId[b + s]) this.ionAdd(j, this.ionId[b + s], this.ionC[b + s]);
        if (this.pptN[i] > 0 && (!this.ppt[j] || this.ppt[j] === this.ppt[i])) { this.ppt[j] = this.ppt[i]; this.pptN[j] += this.pptN[i]; }
        this.clearIons(i);
        return 0;
      }
    }
    // Nowhere to go: crystallise the salt with the most of its ions present.
    let best = null, bestMol = 0;
    for (const r of PRECIP) {
      let mol = Infinity;
      for (const term of r.products) {
        if (term.kind !== 'aq') continue;
        mol = Math.min(mol, (this.ionConc(i, term.ion) * 0.001) / term.coef);
      }
      if (mol > bestMol && mol < Infinity) { bestMol = mol; best = r; }
    }
    const solid = best ? best.cells[0] : null;
    let vol = solid ? (bestMol * solid.M) / SPECIES[solid.sp].density : 0;
    if (this.pptN[i] > 0) vol += (this.pptN[i] * SPECIES[this.ppt[i]].M) / SPECIES[this.ppt[i]].density;
    const keep = solid && rnd() < Math.min(1, vol) ? solid.sp : this.pptN[i] > 0 && rnd() < vol ? this.ppt[i] : 0;
    this.clearIons(i);
    return keep;
  }

  // Ice touching a salt solution whose freezing point is below the ice's
  // temperature melts into it, taking its latent heat from both (salt on roads).
  iceMelt(i, j) {
    if (this.type[j] !== WATER) return;
    const fp = -1.86 * this.ionTotal(j);
    const Ti = this.temp[i];
    if (Ti <= fp) return;
    const mol = Math.min(1e-5 * 4 * this.dt * (Ti - fp), SPECIES[ICE].n * (1 - this.prog[i])); // melting rate ∝ how far above its freezing point
    const q = mol * 6010; // latent heat taken from the ice and the brine
    this.temp[j] -= (q * 0.5) / CAP[WATER];
    this.temp[i] -= (q * 0.5) / CAP[ICE];
    this.prog[i] += mol / SPECIES[ICE].n;
    if (this.prog[i] >= DONE) this.transform(i, WATER);
  }

  // ---------- reactions ----------

  // Thermodynamic driving force 1 − exp(ΔG/RT) and the rate law for one
  // reaction between particle i (holding the first reactant) and neighbour j.
  runPair(x, y, i, j, r, swap) {
    const a = swap ? j : i, b = swap ? i : j;
    if (r.firstAq && !this.ionConc(b, r.firstAq)) return false; // needs a dissolved ion that is not there
    const ta = this.type[a], tb = this.type[b];
    // Burning happens at the fuel's own surface. Two touching solids (a powder
    // mixture like thermite) react at their mean temperature; a solid in a
    // liquid at the temperature of the shared face.
    const T = r.o2 && (tb === AIR_ID || tb === O2_GAS) ? this.surfaceTemp(a)
      : r.cells[1] && !r.cat && STATE[ta] !== ST.GAS && STATE[tb] !== ST.GAS ? 0.5 * (this.temp[a] + this.temp[b])
        : this.faceTemp(a, b);
    const Tk = T + K0;
    const RT = R * Tk;
    // Too slow to matter at this temperature? (cheap check before the thermodynamics)
    if (r.type !== 'dissolve' && r.k.A * Math.exp(-r.k.Ea / RT) * 4 * this.dt < 1e-13) return false;
    const water = r.hasWater || r.wet ? b : -1;
    const airPartner = r.o2 && tb === AIR_ID;
    const o2Cell = r.o2 && tb === O2_GAS;
    const cat = r.cat !== null;

    // ln Q from activities
    let lnQ = 0;
    const I = water >= 0 ? this.ionicStrength(water) : 0;
    for (const t of r.reactants) {
      if (t.kind === 'aq') {
        const c = this.ionConc(water, t.ion);
        if (c <= 1e-9) return false; // nothing there to react
        lnQ -= t.coef * (Math.log(c) + lnGamma(t.charge, I));
      } else if (t.subKey === 'O2' && t.phase === 'g' && r.o2 && !o2Cell) {
        lnQ -= t.coef * LN_AIR.O2;
      }
    }
    for (const t of r.products) {
      if (t.kind === 'aq') lnQ += t.coef * this.lnAct(water >= 0 ? water : i, t.ion, I, 1e-9);
      else if (t.phase === 'g' && LN_AIR[t.subKey] !== undefined && !r.hasWater) lnQ += t.coef * LN_AIR[t.subKey];
    }
    // Actual phase of the particle reactants (molten vs solid) for ΔH/ΔS.
    let dH = r.dH, dS = r.dS;
    const A = r.cells[0];
    if (ta !== A.sp) { dH += A.coef * (SPECIES[ta].H - A.H); dS += A.coef * (SPECIES[ta].S - A.S); }
    const B = r.cells[1];
    if (B && tb !== B.sp) { dH += B.coef * (SPECIES[tb].H - B.H); dS += B.coef * (SPECIES[tb].S - B.S); }
    const dG = dH - Tk * dS + RT * lnQ;
    if (dG >= 0) return false;
    const drive = -Math.expm1(dG / RT);

    // rate (mol of reaction per cm² per s)
    const k = r.k;
    let rate;
    if (r.type === 'dissolve') rate = k.rmax * drive;
    else {
      rate = k.A * Math.exp(-k.Ea / RT);
      for (const t of r.reactants) if (t.kind === 'aq') rate *= Math.min(this.ionConc(water, t.ion), 30);
      if (o2Cell) rate /= AIR_ACTIVITY.O2;
      if (k.chloride) rate *= 1 + k.chloride * this.ionConc(water, ION_CL); // chloride speeds corrosion
      rate = Math.min(rate, k.rmax) * drive;
    }
    let ext = rate * 4 * this.dt;
    if (!(ext > 0)) return false;

    // limit by what is there
    const nA = SPECIES[ta].n;
    ext = Math.min(ext, (nA * (1 - this.prog[a])) / A.coef);
    if (B && !cat) ext = Math.min(ext, (SPECIES[tb].n * (1 - this.prog[b])) / B.coef);
    if (o2Cell) ext = Math.min(ext, (GAS_MOL * (1 - this.prog[b])) / r.o2coef);
    for (const t of r.reactants) {
      if (t.kind === 'aq') ext = Math.min(ext, (this.ionConc(water, t.ion) * 0.001) / t.coef);
      else if (t.subKey === 'H2O' && t.phase === 'l' && r.hasWater) ext = Math.min(ext, (0.0555 * (1 - this.prog[water])) / t.coef);
    }
    if (!(ext > 1e-15)) return false;
    return this.applyReaction(r, ext, a, b, water, airPartner, o2Cell, cat, dH, T, x, y);
  }

  runUni(x, y, i, r) {
    const t = this.type[i];
    // Porous powder mixtures ignite where hot gas reaches their grains.
    const T = SPECIES[t].porous ? this.gasFaceTemp(x, y, i) : this.temp[i];
    const Tk = T + K0;
    const RT = R * Tk;
    let lnQ = 0;
    for (const p of r.products) if (p.phase === 'g' && LN_AIR[p.subKey] !== undefined) lnQ += p.coef * LN_AIR[p.subKey];
    const A = r.cells[0];
    const dH = r.dH + (t !== A.sp ? A.coef * (SPECIES[t].H - A.H) : 0);
    const dS = r.dS + (t !== A.sp ? A.coef * (SPECIES[t].S - A.S) : 0);
    const dG = dH - Tk * dS + RT * lnQ;
    if (dG >= 0) return false;
    const k = r.k;
    const kk = k.k0 * Math.exp((-k.Ea / R) * (1 / Tk - 1 / k.Ton)) * -Math.expm1(dG / RT);
    const nA = SPECIES[t].n;
    let f = kk * this.dt;
    // A self-propagating mixture burns as a front: once a neighbouring face is above
    // its ignition point, the front crosses the cell at the measured burn rate.
    const br = SPECIES[t].burnRate;
    if (br && f < 1 && this.hotFace(x, y, i, k.Ton - K0)) f = Math.max(f, (br * this.dt) / CELL);
    let ext = (nA / A.coef) * Math.min(1, f);
    ext = Math.min(ext, (nA * (1 - this.prog[i])) / A.coef);
    if (!(ext > 1e-15)) return false;
    return this.applyReaction(r, ext, i, -1, -1, false, false, false, dH, T, x, y);
  }

  // A 1 cm particle heated from one side is hotter at that face than on average;
  // burning starts at the hottest face it shares with a neighbour.
  // Hottest face shared with a gas (or air) that was already there at the start
  // of this step, so a burning front advances at most one cell per step.
  gasFaceTemp(x, y, a) {
    let T = this.temp[a];
    const f = this.frame;
    for (let k = 0; k < 4; k++) {
      const nx = x + DX[k], ny = y + DY[k];
      if (!this.inb(nx, ny)) continue;
      const j = ny * this.w + nx;
      const tj = this.type[j];
      if (this.temp[j] > T && (tj === AIR_ID || STATE[tj] === ST.GAS) && this.stamp[j] !== f) T = Math.max(T, this.faceTemp(a, j));
    }
    return T;
  }

  hotFace(x, y, a, Tign) {
    const f = this.frame;
    for (let k = 0; k < 4; k++) {
      const nx = x + DX[k], ny = y + DY[k];
      if (!this.inb(nx, ny)) continue;
      const j = ny * this.w + nx;
      if (this.temp[j] > Tign && this.stamp[j] !== f && this.faceTemp(a, j) > Tign) return true;
    }
    return false;
  }

  surfaceTemp(a) {
    const w = this.w, x = a % w, y = (a / w) | 0;
    let T = this.temp[a];
    for (let k = 0; k < 4; k++) {
      const nx = x + DX[k], ny = y + DY[k];
      if (!this.inb(nx, ny)) continue;
      const j = ny * w + nx;
      if (this.temp[j] > T && this.type[j] !== AIR_ID) T = Math.max(T, this.faceTemp(a, j));
    }
    return T;
  }

  faceTemp(a, b) {
    const ka = KCOND[this.type[a]], kb = KCOND[this.type[b]];
    return ka + kb > 0 ? (ka * this.temp[a] + kb * this.temp[b]) / (ka + kb) : this.temp[a];
  }

  // Apply `ext` mol of reaction r. a = first particle reactant, b = partner
  // (second reactant, water, air, O₂ particle or catalyst).
  applyReaction(r, ext, a, b, water, airPartner, o2Cell, cat, dH, T, x, y) {
    const w = this.w;
    const bx = b >= 0 ? b % w : x, by = b >= 0 ? (b / w) | 0 : y;
    // consume
    const A = r.cells[0], B = r.cells[1];
    this.prog[a] += (ext * A.coef) / SPECIES[this.type[a]].n;
    if (B && !cat) this.prog[b] += (ext * B.coef) / SPECIES[this.type[b]].n;
    if (o2Cell) this.prog[b] += (ext * r.o2coef) / GAS_MOL;
    for (const t of r.reactants) {
      if (t.kind === 'aq') this.ionAdd(water, t.ion, (-ext * t.coef) / 0.001);
      else if (t.subKey === 'H2O' && t.phase === 'l' && r.hasWater) this.prog[water] += (ext * t.coef) / 0.0555;
    }
    // aqueous products and water made in solution
    for (const t of r.aqProducts) this.ionAdd(water >= 0 ? water : a, t.ion, (ext * t.coef) / 0.001);
    if (r.waterOut && water >= 0) this.prog[water] = Math.max(0, this.prog[water] - (ext * r.waterOut) / 0.0555);

    // heat and gases
    const Q = -dH * ext; // J released
    if (r.gases.length) {
      let Tg = T;
      if (r.k.combust && airPartner) {
        // Combustion in air: most of the heat goes into the flame gases, diluted
        // by the nitrogen that came with the oxygen (3.76 N₂ per O₂).
        let capMol = 3.76 * r.o2coef * 29.1;
        for (const g of r.gases) capMol += g.coef * SPECIES[g.sp].cp;
        Tg = Math.min(3200, T + (0.75 * -dH) / capMol);
        this.releaseHeat(x, y, Q * 0.25);
      } else {
        // The products carry the heat away at their adiabatic temperature; the
        // solid/liquid products' share stays here.
        let capG = 0, capS = 0;
        for (const g of r.gases) capG += g.coef * SPECIES[g.sp].cp;
        for (const s of r.solids) capS += s.coef * SPECIES[s.sp].cp;
        const tot = capG + capS || 1;
        // ~30% of the heat feeds back into the unburnt material next to it (hot gas
        // flowing through the pores, radiation), as in combustion models.
        const back = Math.max(0.3, capS / tot);
        Tg = Math.min(4000, Math.max(T, T + (-dH * (1 - back)) / Math.max(capG, 1e-9)));
        if (b < 0) this.temp[a] += (Q * back) / CAP[this.type[a]]; // reaction inside one particle heats it
        else this.releaseHeat(x, y, Q * back);
      }
      const gx = airPartner ? bx : x, gy = airPartner ? by : y;
      for (const g of r.gases) this.emitGas(gx, gy, g.sp, ext * g.coef, Tg);
      // A flame front in a flammable gas moves at its laminar flame speed.
      const fs = SPECIES[this.type[a]].flameSpeed;
      if (fs && r.k.combust) {
        const p = Math.min(1, (fs * this.dt) / CELL);
        for (let k = 0; k < 4; k++) {
          const nx = x + DX[k], ny = y + DY[k];
          if (!this.inb(nx, ny)) continue;
          const n2 = ny * w + nx;
          if (this.type[n2] === this.type[a] && rnd() < p) this.temp[n2] = Math.max(this.temp[n2], Tg);
        }
      }
      if (r.explosive && ext * r.gasMol > 0.004) {
        this.explode(x, y, Q);
        return true;
      }
    } else if (Q) {
      if (b < 0) this.temp[a] += Q / CAP[this.type[a]];
      else this.releaseHeat(x, y, Q);
    }

    // Solids made from dissolved ions (displaced copper, precipitates) appear in
    // the water particle next to the reaction as a deposit.
    if (r.firstAq && water >= 0 && this.type[water] === WATER && r.solids.length) {
      const s0 = r.solids[0];
      if (!this.ppt[water] || this.ppt[water] === s0.sp) { this.ppt[water] = s0.sp; this.pptN[water] += ext * s0.coef; }
    }
    // particles used up turn into the solid/liquid products, by volume share
    let changed = false;
    const deposited = r.firstAq && water >= 0;
    const finish = (cell) => {
      if (cell < 0 || this.prog[cell] < DONE) return;
      changed = true;
      if (!(deposited && cell !== water)) {
        // Becomes one of the solid/liquid products, chosen by volume share (if
        // the products fill most of the space it always does).
        const share = r.solidVol.reduce((s, v) => s + v, 0) / r.cellVol;
        let u = rnd() * (share >= 0.3 ? share : 1);
        for (let k = 0; k < r.solids.length; k++) {
          u -= r.solidVol[k] / r.cellVol;
          if (u <= 0) { this.transform(cell, r.solids[k].sp); return; }
        }
      }
      if (cell === water && this.type[cell] === WATER) this.expelSolutesAt(cell);
      // Nothing solid is left here: hand the heat it held to the neighbours.
      const cx = cell % w, cy = (cell / w) | 0;
      const heat = CAP[this.type[cell]] * (this.temp[cell] - AMBIENT);
      this.remove(cell);
      if (heat > 0) this.releaseHeat(cx, cy, heat);
    };
    finish(a);
    if (B && !cat) finish(b);
    if (o2Cell) finish(b);
    if (water >= 0 && this.type[water] === WATER) finish(water);
    return changed;
  }

  expelSolutesAt(i) {
    const x = i % this.w, y = (i / this.w) | 0;
    this.expelSolutes(x, y, i);
  }

  // Inside a water particle: acid–base and other ionic reactions, precipitation
  // and redissolving (Ksp from the thermodynamic data), settling of precipitate,
  // and mixing with the neighbouring water.
  solution(x, y, i) {
    const b = i * NSLOT;
    if (!this.hasIons(i) && this.pptN[i] === 0) {
      // pure water: only needs mixing if the neighbour has something dissolved
      const j = this.randN4(x, y);
      if (j >= 0 && this.type[j] === WATER && this.hasIons(j)) this.mixIons(i, j, this.mixF);
      return false;
    }
    let nIons = 0;
    for (let k = 0; k < NSLOT; k++) if (this.ionId[b + k]) nIons++;
    const T = this.temp[i], Tk = T + K0, RT = R * Tk;
    const I = nIons ? this.ionicStrength(i) : 0;
    if (nIons >= 2) {
      for (const r of HOMO) {
        let ok = true, lnQ = 0, avail = Infinity;
        for (const t of r.reactants) {
          if (t.kind !== 'aq') continue;
          const c = this.ionConc(i, t.ion);
          if (c <= 1e-9) { ok = false; break; }
          lnQ -= t.coef * (Math.log(c) + lnGamma(t.charge, I));
          avail = Math.min(avail, (c * 0.001) / t.coef);
        }
        if (!ok) continue;
        for (const t of r.products) if (t.kind === 'aq') lnQ += t.coef * this.lnAct(i, t.ion, I, 1e-9);
        const dG = r.dH - Tk * r.dS + RT * lnQ;
        if (dG >= 0) continue;
        const ext = avail * (r.k.fast ? 0.5 : Math.min(1, r.k.k * this.dt));
        for (const t of r.reactants) if (t.kind === 'aq') this.ionAdd(i, t.ion, (-ext * t.coef) / 0.001);
        for (const t of r.products) if (t.kind === 'aq') this.ionAdd(i, t.ion, (ext * t.coef) / 0.001);
        for (const g of r.gases) this.emitGas(x, y, g.sp, ext * g.coef, T);
        this.releaseHeat(x, y, -r.dH * ext);
      }
      // precipitation: an ionic solid forms once its ion product exceeds Ksp
      for (const r of PRECIP) {
        const solid = r.cells[0];
        if (this.ppt[i] && this.ppt[i] !== solid.sp) continue;
        let lnQ = 0, avail = Infinity, ok = true, nu = 0;
        for (const t of r.products) {
          if (t.kind !== 'aq') continue;
          const c = this.ionConc(i, t.ion);
          if (c <= 1e-12) { ok = false; break; }
          lnQ += t.coef * (Math.log(c) + lnGamma(t.charge, I));
          avail = Math.min(avail, (c * 0.001) / t.coef);
          nu += t.coef;
        }
        if (!ok) continue;
        const lnK = -(r.dH - Tk * r.dS) / RT;
        if (lnQ <= lnK + 1e-3) continue;
        const ext = avail * (1 - Math.exp((lnK - lnQ) / nu)) * 0.5;
        for (const t of r.products) if (t.kind === 'aq') this.ionAdd(i, t.ion, (-ext * t.coef) / 0.001);
        this.ppt[i] = solid.sp;
        this.pptN[i] += ext;
        this.releaseHeat(x, y, r.dH * ext);
      }
    }
    // precipitate redissolves if the solution is undersaturated
    if (this.pptN[i] > 0) {
      const r = DISSOLVE_BY_SUB.get(SPECIES[this.ppt[i]].sub);
      if (r && r.type === 'dissolve') {
        let lnQ = 0;
        const I2 = this.ionicStrength(i);
        for (const t of r.products) if (t.kind === 'aq') lnQ += t.coef * this.lnAct(i, t.ion, I2);
        const lnK = -(r.dH - Tk * r.dS) / RT;
        if (lnQ < lnK - 1e-3) {
          const ext = Math.min(this.pptN[i], 1e-4 * this.dt);
          this.pptN[i] -= ext;
          for (const t of r.products) if (t.kind === 'aq') this.ionAdd(i, t.ion, (ext * t.coef) / 0.001);
          if (this.pptN[i] <= 1e-12) { this.ppt[i] = 0; this.pptN[i] = 0; }
        }
      }
      // settling (~0.5 cm/s for a coarse precipitate)
      if (this.pptN[i] > 0 && y + 1 < this.h && rnd() < Math.min(1, 0.5 * this.dt)) {
        const j = i + this.w;
        if (this.type[j] === WATER && (!this.ppt[j] || this.ppt[j] === this.ppt[i])) {
          this.ppt[j] = this.ppt[i];
          this.pptN[j] += this.pptN[i];
          this.ppt[i] = 0;
          this.pptN[i] = 0;
        } else if (this.type[j] !== WATER) {
          // on the bottom: once there is enough, it becomes a solid particle
          const s = SPECIES[this.ppt[i]];
          if ((this.pptN[i] * s.M) / s.density >= 0.5) {
            const pt = this.ppt[i];
            this.expelSolutes(x, y, i);
            this.transform(i, pt);
            return true;
          }
        }
      }
    }
    // mixing with a neighbouring water particle
    const j = this.randN4(x, y);
    if (j >= 0 && this.type[j] === WATER) this.mixIons(i, j, this.mixF);
    return false;
  }

  mixIons(i, j, f) {
    const bi = i * NSLOT, bj = j * NSLOT;
    const ids = MIX_IDS;
    let n = 0;
    for (let k = 0; k < NSLOT; k++) {
      const a = this.ionId[bi + k], c = this.ionId[bj + k];
      if (a && ids.indexOf(a) < 0) ids[n++] = a;
      if (c && ids.indexOf(c) < 0) ids[n++] = c;
    }
    for (let m = 0; m < n; m++) {
      const id = ids[m];
      const ci = this.ionConc(i, id), cj = this.ionConc(j, id);
      const d = (cj - ci) * f;
      if (Math.abs(d) < 1e-12) continue;
      this.ionAdd(i, id, d);
      this.ionAdd(j, id, -d);
    }
    ids.fill(0);
  }

  // ---------- explosions ----------
  // Energy E (J) released in an instant. Hot gas and heat fill a radius that
  // grows with the cube root of E; loose particles are thrown outward; other
  // shock-sensitive explosives in range detonate in the same instant.
  explode(x0, y0, E0) {
    const { w } = this;
    const q = [[x0, y0, E0]];
    let guard = 0;
    while (q.length && guard++ < 4000) {
      const [x, y, E] = q.pop();
      const r = Math.max(1, Math.min(14, Math.round(Math.cbrt(E / 60))));
      const i0 = y * w + x;
      if (!SPECIES[this.type[i0]].special) this.remove(i0);
      this.temp[i0] = 2500;
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const dd = dx * dx + dy * dy;
          if (dd > r * r || (!dx && !dy)) continue;
          const nx = x + dx, ny = y + dy;
          if (!this.inb(nx, ny)) continue;
          const j = ny * w + nx;
          const t = this.type[j];
          const sp = SPECIES[t];
          if (sp.special && t !== AIR_ID) continue;
          const fall = 1 - Math.sqrt(dd) / (r + 1);
          if (sp.shock) {
            const rx = EXPLOSIVE_UNI[t];
            if (rx) {
              const e2 = -rx.dH * (SPECIES[t].n / rx.cells[0].coef);
              this.remove(j);
              q.push([nx, ny, e2]);
              continue;
            }
          }
          this.temp[j] = Math.max(this.temp[j], 300 + 2200 * fall);
          // throw loose material outward
          if (t !== AIR_ID && sp.state !== ST.SOLID && rnd() < fall) {
            const push = 1 + ((rnd() * r) | 0);
            const tx = nx + Math.sign(dx) * push, ty = ny + Math.sign(dy) * push;
            if (this.inb(tx, ty) && this.type[ty * w + tx] === AIR_ID) this.swap(j, ty * w + tx);
          }
        }
      }
    }
  }

  // ---------- electricity ----------
  conducts(j) {
    const t = this.type[j];
    if (SPECIES[t].conductive) return true;
    return t === WATER && this.ionTotal(j) > 0.01; // pure water barely conducts
  }

  powerGrid() {
    const { w, h, spark, queue } = this;
    spark.fill(0);
    let head = 0, tail = 0;
    const seed = (j) => { if (!spark[j] && this.conducts(j)) { spark[j] = 1; queue[tail++] = j; } };
    for (const b of this.batteries) {
      const x = b % w, y = (b / w) | 0;
      for (let k = 0; k < 4; k++) { const nx = x + DX[k], ny = y + DY[k]; if (this.inb(nx, ny)) seed(ny * w + nx); }
    }
    for (const a of this.arcs) seed(a);
    this.arcs.length = 0;
    while (head < tail) {
      const i = queue[head++];
      const x = i % w, y = (i / w) | 0;
      for (let k = 0; k < 4; k++) {
        const nx = x + DX[k], ny = y + DY[k];
        if (nx >= 0 && ny >= 0 && nx < w && ny < h) seed(ny * w + nx);
      }
    }
  }

  // Effects of current: electric blasting caps, and electrolysis where a metal
  // (or graphite) electrode touches a solution.
  powered(x, y, i, t) {
    for (let k = 0; k < 4; k++) {
      const nx = x + DX[k], ny = y + DY[k];
      if (!this.inb(nx, ny)) continue;
      const j = ny * this.w + nx;
      const tj = this.type[j];
      if (SPECIES[tj].shock && EXPLOSIVE_UNI[tj]) {
        const rx = EXPLOSIVE_UNI[tj];
        const e = -rx.dH * (SPECIES[tj].n / rx.cells[0].coef);
        this.remove(j);
        this.explode(nx, ny, e);
      }
      if (t === WATER && SPECIES[tj].conductive && (SPECIES[tj].metal || SPECIES[tj].sub === SUB_BY_KEY.C.index)) this.electrolyze(x, y, i);
    }
  }

  // About 1 A at each electrode contact: 1.04 × 10⁻⁵ mol of electrons per second.
  //   cathode: a reducible metal ion plates out, otherwise 2H₂O + 2e⁻ → H₂ + 2OH⁻
  //   anode:   a halide is oxidised (2Cl⁻ → Cl₂ + 2e⁻), otherwise 2H₂O → O₂ + 4H⁺ + 4e⁻
  electrolyze(x, y, i) {
    const q = this.dt / FARADAY;
    const b = i * NSLOT;
    let metal = 0, halide = 0;
    for (let k = 0; k < NSLOT; k++) {
      const id = this.ionId[b + k];
      if (!id || this.ionC[b + k] < 1e-4) continue;
      const io = ION[id];
      const el = Object.keys(io.counts)[0];
      if (io.charge > 0 && REDUCIBLE.has(io.key)) metal = id;
      if (io.charge === -1 && ['Cl', 'Br', 'I'].includes(el) && Object.keys(io.counts).length === 1) halide = id;
    }
    if (metal) {
      const io = ION[metal];
      const el = Object.keys(io.counts)[0];
      const mol = Math.min(q / io.charge, this.ionConc(i, metal) * 0.001);
      this.ionAdd(i, metal, -mol / 0.001);
      const m = SUBSTANCES.find((s) => s.elem && s.sym === el);
      const sp = m.species[m.std];
      if (!this.ppt[i] || this.ppt[i] === sp) { this.ppt[i] = sp; this.pptN[i] += mol; }
    } else {
      this.emitGas(x, y, S_('H2(g)'), q / 2, this.temp[i]);
      this.ionAdd(i, ION_OH, q / 0.001);
    }
    if (halide) {
      const el = Object.keys(ION[halide].counts)[0];
      const mol = Math.min(q, this.ionConc(i, halide) * 0.001);
      this.ionAdd(i, halide, -mol / 0.001);
      const X2 = SUB_BY_KEY[`${el}2`];
      if (X2.std === 'g') this.emitGas(x, y, X2.species.g, mol / 2, this.temp[i]);
      else this.ionAdd(i, ION.findIndex((io) => io?.key === `${el}2`), mol / 2 / 0.001);
    } else {
      this.emitGas(x, y, O2_GAS, q / 4, this.temp[i]);
      this.ionAdd(i, ION_H, q / 0.001);
    }
  }

  // ---------- movement ----------

  tryMove(i, j, t) {
    const t2 = this.type[j];
    if (t2 === AIR_ID) { this.swap(i, j); return true; }
    const s2 = STATE[t2];
    if ((s2 === ST.LIQUID || s2 === ST.GAS) && this.density(i) > this.density(j)) {
      if (s2 !== ST.LIQUID || rnd() < 0.4) { this.swap(i, j); return true; }
    }
    return false;
  }

  movePowder(x, y, i, t) {
    const { w, h } = this;
    if (y + 1 < h) {
      const j = i + w;
      if (this.tryMove(i, j, t)) return;
      const dir = rnd() < 0.5 ? -1 : 1;
      if (x + dir >= 0 && x + dir < w && this.tryMove(i, j + dir, t)) return;
      if (x - dir >= 0 && x - dir < w && this.tryMove(i, j - dir, t)) return;
    }
    this.floatUp(x, y, i);
  }

  // Anything lighter than the liquid above it rises (ice, wood, sodium, oil, ...).
  floatUp(x, y, i) {
    if (y === 0) return;
    const j = i - this.w;
    if (STATE[this.type[j]] === ST.LIQUID && this.density(j) > this.density(i) && rnd() < 0.3) this.swap(i, j);
  }

  moveLiquid(x, y, i, t, sp) {
    const { w, h, type } = this;
    if (y + 1 < h) {
      const j = i + w;
      if (this.tryMove(i, j, t)) return;
      const dir = rnd() < 0.5 ? -1 : 1;
      if (x + dir >= 0 && x + dir < w && this.tryMove(i, j + dir, t)) return;
      if (x - dir >= 0 && x - dir < w && this.tryMove(i, j - dir, t)) return;
    }
    this.floatUp(x, y, i);
    const dir = rnd() < 0.5 ? -1 : 1;
    let target = -1;
    for (let k = 1; k <= sp.spread; k++) {
      const xx = x + dir * k;
      if (xx < 0 || xx >= w) break;
      const j = y * w + xx;
      const t2 = type[j];
      if (t2 === AIR_ID || STATE[t2] === ST.GAS) {
        target = j;
        if (y + 1 < h && type[j + w] === AIR_ID) break;
      } else break;
    }
    if (target >= 0) this.swap(i, target);
  }

  // Ideal-gas density at the particle's temperature, against room air.
  moveGas(x, y, i, t) {
    const rho = (DENSITY[t] * 295) / Math.max(20, this.temp[i] + K0);
    let rel = (0.0012 - rho) / 0.0012;
    if (rel < -1) rel = -1; else if (rel > 1) rel = 1;
    const up = Math.min(0.9, Math.max(0.03, 0.33 + 0.5 * rel));
    const down = Math.min(0.9, Math.max(0.03, 0.33 - 0.5 * rel));
    const r = rnd();
    const dy = r < up ? -1 : r < up + down ? 1 : 0;
    let dx = ((rnd() * 3) | 0) - 1;
    if (dy === 0 && dx === 0) dx = rnd() < 0.5 ? -1 : 1;
    const nx = x + dx, ny = y + dy;
    if (!this.inb(nx, ny)) return;
    const j = ny * this.w + nx;
    const t2 = this.type[j];
    if (t2 === AIR_ID) this.swap(i, j);
    else if (STATE[t2] === ST.GAS && rnd() < 0.5) {
      const rho2 = (DENSITY[t2] * 295) / Math.max(20, this.temp[j] + K0);
      if ((dy < 0 && rho < rho2) || (dy > 0 && rho > rho2)) this.swap(i, j);
    }
  }

  // ---------- heat ----------
  // Conduction between neighbours with real conductivities and heat capacities,
  // each pair relaxing towards its common temperature (stable at any time step);
  // then exchange with the room through the slab faces (convection, solved with
  // any internal heat source) and radiation when hot.
  diffuseHeat(dt) {
    const { w, h, type, temp, power, roomDecay } = this;
    if (dt !== this.cachedDt) {
      this.cachedDt = dt;
      // per species: decay factor for ONE exposed face (solids/liquids) or for mixing (gases)
      for (let t = 0; t < NSPEC; t++) {
        const g = STATE[t] === ST.GAS || STATE[t] === ST.NONE ? G_AIR_ROOM : H_CONV * FACE;
        roomDecay[t] = g / CAP[t];
      }
    }
    for (let y = 0; y < h; y++) {
      const row = y * w;
      for (let x = 0; x < w; x++) {
        const i = row + x;
        const ti = type[i];
        const ki = KCOND[ti], ci = CAP[ti];
        if (x < w - 1) this.pair(i, i + 1, ti, ki, ci, dt);
        if (y < h - 1) this.pair(i, i + w, ti, ki, ci, dt);
        // exposure to the room
        const st = STATE[ti];
        let faces;
        if (st === ST.GAS || st === ST.NONE) faces = 1;
        else {
          faces = 0;
          if (y > 0 && type[i - w] === AIR_ID) faces++;
          if (y < h - 1 && type[i + w] === AIR_ID) faces++;
          if (x > 0 && type[i - 1] === AIR_ID) faces++;
          if (x < w - 1 && type[i + 1] === AIR_ID) faces++;
        }
        const P = power[i];
        let T = temp[i];
        if (faces || P) {
          const rate = roomDecay[ti] * faces; // 1/s
          if (rate > 0) {
            const teq = AMBIENT + P / (rate * ci);
            T = teq + (T - teq) * Math.exp(-rate * dt);
          } else {
            T += (P * dt) / ci; // fully enclosed: internal heat has nowhere to go but the neighbours
          }
          if (faces && T > 300 && EPS[ti]) {
            const Tk = T + K0, Ta = AMBIENT + K0;
            const qr = EPS[ti] * SIGMA * FACE * faces * (Tk * Tk * Tk * Tk - Ta * Ta * Ta * Ta) * dt;
            T -= Math.min(qr / ci, T - AMBIENT);
          }
        }
        temp[i] = T < MIN_T ? MIN_T : T > MAX_T ? MAX_T : T;
        power[i] = 0;
      }
    }
  }

  pair(i, j, ti, ki, ci, dt) {
    const tj = this.type[j];
    const kj = KCOND[tj];
    if (!(ki > 0 && kj > 0)) return;
    const Ti = this.temp[i], Tj = this.temp[j];
    const diff = Tj - Ti;
    if (diff > -1e-4 && diff < 1e-4) return;
    let g = ((2 * ki * kj) / (ki + kj)) * CELL;
    if ((Ti > 400 || Tj > 400) && EPS[ti] && EPS[tj]) {
      // Hot neighbours also exchange heat by radiation across their shared
      // 1 cm² face: G = 4·ε·σ·T³·A (dominant above ~1000 °C).
      const Tm = 0.5 * (Ti + Tj) + K0;
      g += 4 * Math.min(EPS[ti], EPS[tj]) * SIGMA * Tm * Tm * Tm * 1e-4;
    }
    const ii = 1 / ci, ij = 1 / CAP[tj];
    const x = g * (ii + ij) * dt;
    const f = x / (1 + x); // ≈ 1 − e^(−x), always stable
    const q = (diff * f) / (ii + ij);
    this.temp[i] += q * ii;
    this.temp[j] -= q * ij;
  }

  // ---------- brush operations ----------

  forBrush(cx, cy, r, fn) {
    const r2 = r * r + r * 0.8;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy > r2) continue;
        const x = cx + dx, y = cy + dy;
        if (this.inb(x, y)) fn(y * this.w + x);
      }
    }
  }

  // Paint species t; for water, `ions` is a list of [ion index, mol/L].
  paint(cx, cy, r, t, replace, ions = null, mix = null) {
    const solid = STATE[t] === ST.SOLID;
    this.forBrush(cx, cy, r, (i) => {
      if (this.type[i] !== AIR_ID && !replace) return;
      if (!solid && r > 0 && rnd() > 0.5) return;
      const tt = mix ? pickWeighted(mix)[0] : t;
      this.create(i, tt);
      if (ions && tt === WATER) for (const [id, c] of ions) this.ionAdd(i, id, c);
    });
  }

  erase(cx, cy, r) {
    this.forBrush(cx, cy, r, (i) => { this.remove(i); this.temp[i] = AMBIENT; });
  }

  heat(cx, cy, r, amount) {
    this.forBrush(cx, cy, r, (i) => {
      const v = this.temp[i] + amount;
      this.temp[i] = v < MIN_T ? MIN_T : v > MAX_T ? MAX_T : v;
    });
  }

  // Torch: a propane flame (~1900 °C gas) that delivers ~50 W onto each cm² of
  // solid or liquid it plays on.
  torch(cx, cy, r) {
    this.forBrush(cx, cy, r, (i) => {
      const t = this.type[i];
      if (t === AIR_ID || STATE[t] === ST.GAS) this.temp[i] = Math.max(this.temp[i], 1900);
      else if (!SPECIES[t].special) this.power[i] += 50;
    });
  }

  // An electric spark: heats a pinpoint of gas to thousands of degrees (enough to
  // light flammable gas), fires blasting caps, and pulses through conductors.
  arc(cx, cy, r) {
    this.forBrush(cx, cy, r, (i) => {
      const t = this.type[i];
      if (this.conducts(i)) this.arcs.push(i);
      if (t === AIR_ID || STATE[t] === ST.GAS) this.temp[i] = Math.max(this.temp[i], 3000);
      if (SPECIES[t].shock && EXPLOSIVE_UNI[t]) {
        const rx = EXPLOSIVE_UNI[t];
        const e = -rx.dH * (SPECIES[t].n / rx.cells[0].coef);
        this.remove(i);
        this.explode(i % this.w, (i / this.w) | 0, e);
      }
    });
  }

  // ---------- save / load ----------
  // "GRN3": header, then per cell: type (u16), temp (i16), isotope (u8),
  // 4 ion ids (u8), 4 ion concentrations (f32).
  serialize() {
    const n = this.w * this.h;
    const per = 2 + 2 + 1 + 4 + 16;
    const out = new Uint8Array(8 + n * per);
    out.set([71, 82, 78, 51]);
    const dv = new DataView(out.buffer);
    dv.setUint16(4, this.w, true);
    dv.setUint16(6, this.h, true);
    let o = 8;
    for (let i = 0; i < n; i++) {
      dv.setUint16(o, this.type[i], true); o += 2;
      dv.setInt16(o, Math.max(-32768, Math.min(32767, Math.round(this.temp[i]))), true); o += 2;
      out[o++] = this.sub[i];
      for (let k = 0; k < NSLOT; k++) out[o++] = this.ionId[i * NSLOT + k];
      for (let k = 0; k < NSLOT; k++) { dv.setFloat32(o, this.ionC[i * NSLOT + k], true); o += 4; }
    }
    return out;
  }

  deserialize(buf) {
    if (buf.length < 8 || buf[0] !== 71 || buf[1] !== 82 || buf[2] !== 78) throw new Error('Not a sandbox save file');
    if (buf[3] !== 51) throw new Error('This save is from an older version of the game and cannot be loaded');
    const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    const sw = dv.getUint16(4, true), sh = dv.getUint16(6, true);
    const per = 25;
    if (buf.length < 8 + sw * sh * per) throw new Error('Save file is truncated');
    this.clear();
    for (let y = 0; y < sh; y++) {
      for (let x = 0; x < sw; x++) {
        let o = 8 + (y * sw + x) * per;
        if (x >= this.w || y >= this.h) continue;
        const i = y * this.w + x;
        const t = dv.getUint16(o, true); o += 2;
        if (t >= NSPEC) continue;
        if (t) this.create(i, t);
        this.temp[i] = dv.getInt16(o, true); o += 2;
        this.sub[i] = buf[o++];
        for (let k = 0; k < NSLOT; k++) this.ionId[i * NSLOT + k] = buf[o++] < ION.length ? buf[o - 1] : 0;
        for (let k = 0; k < NSLOT; k++) { this.ionC[i * NSLOT + k] = dv.getFloat32(o, true); o += 4; }
      }
    }
  }
}

// Metal ions that plate out at a cathode in preference to hydrogen.
const REDUCIBLE = new Set(['Cu+2', 'Ag+', 'Pb+2', 'Ni+2', 'Sn+2', 'Zn+2', 'Fe+2', 'Hg+2', 'Cd+2', 'Co+2']);
