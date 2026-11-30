// The simulation grid. Everything runs on a physical clock: step(dt) advances
// the world by dt seconds of simulated time, whatever the time rate.
//
// Scale: one cell is a 1 cm cube of material, in a slab 1 cm thick whose front
// and back faces lose heat to a 22 °C room by convection and radiation.
//
// Limits of a cellular grid, stated plainly:
//   - Particles move at most one cell per step, so motion is real-time only up
//     to that speed (at fast time rates motion cannot keep up with chemistry).
//   - Heat moves at most one cell per step between neighbours (the exchange is
//     exact for each pair, so it is stable at any time step).
//   - A particle always occupies one cell, so a gas made from a liquid cannot
//     expand to its real volume; extra gas that has no room is vented.

import {
  ELEMENTS as EL, E, ST, AMBIENT, AIR_DENSITY, STATE, DENSITY, KCOND, CAP, EPS, ISOTOPES,
} from './elements.js';
import { materialOf, phaseInfo, represent, gasDensityOf, oxideOf, subOf } from './chem.js';
import { reactionMethods } from './reactions.js';

const {
  ACID: E_ACID, BATTERY: E_BATTERY, CLONE: E_CLONE, CO2: E_CO2, EMPTY: E_EMPTY, FIRE: E_FIRE, HXGAS: E_HXGAS,
  HYDROGEN: E_HYDROGEN, LAVA: E_LAVA, LYE: E_LYE, OXYGEN: E_OXYGEN, SALT: E_SALT, SALTWATER: E_SALTWATER,
  SMOKE: E_SMOKE, STEAM: E_STEAM, STONE: E_STONE, VOID: E_VOID, WALL: E_WALL, WATER: E_WATER,
} = E;

const rnd = Math.random;
const randIn = (a, b) => a + rnd() * (b - a);
const chance = (rate, dt) => rnd() < -Math.expm1(-rate * dt); // event with given rate (1/s)

export const CELL = 0.01;         // m
const FACE_AREA = 2e-4;           // m² of slab face per cell (front + back)
const H_ROOM = 15;                // W/(m²·K), natural convection to the room
const G_ROOM = H_ROOM * FACE_AREA; // W/K per cell
const SIGMA = 5.670374e-8;
const K0 = 273.15;
const NA = 6.02214076e23;
const FLAME_FLUX = 3;             // W into a solid/liquid next to a flame (≈30 kW/m² over 1 cm²)
const V_FALL = 1.0, V_GAS = 0.3, V_FIRE = 1.0; // m/s
const ARMED = 1; // ctype flag on a shock-sensitive explosive that has been hit
const ACID_BOIL = { Cl: 110, F: 112, Br: 124, I: 127, S: 337, P: 158, N: 120, C: 100 };
const MIN_T = -273.15, MAX_T = 20000;

const N = EL.length;
const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
const N8X = [-1, 0, 1, -1, 1, -1, 0, 1], N8Y = [-1, -1, -1, 0, 0, 1, 1, 1];

const isWater = (t) => t === E_WATER || t === E_SALTWATER || t === E_LYE;
const isGas = (t) => STATE[t] === ST.GAS || STATE[t] === ST.ENERGY;
const isCondensed = (t) => t !== 0 && STATE[t] !== ST.GAS && STATE[t] !== ST.ENERGY;

// Species that start reactions (the reaction rules are written from their side).
const REACTIVE_KEYS = ['ACID', 'SALTWATER', 'SALT', 'BAKINGSODA', 'OXIDE', 'RUST', 'MGO', 'HYDROXIDE', 'HXGAS', 'SO2', 'NO2',
  'P4O10', 'C', 'HYDROGEN', 'PLANT'];
const REACTIVE = Uint8Array.from(EL, (d) => (d.metal || d.halogen !== undefined || d.generic || REACTIVE_KEYS.includes(d.key) ? 1 : 0));
for (const d of EL) {
  d.hasPhase = !!(d.generic || d.mat || d.mp !== undefined || d.bp !== undefined
    || ['SALT', 'OXIDE', 'SULFIDE', 'HX'].includes(d.compound));
  if (d.hasPhase && !d.generic && !d.compound && !d.mat) d.fixedPhase = phaseInfo(d.id, 0, 0);
}
// Species that can carry a radioactive isotope in `sub`.
const ISOTOPIC = Uint8Array.from(EL, (d) => (d.z || d.generic ? 1 : 0));

// Pair conductance between neighbouring cells (W/K): series combination of the
// two half-cells, 2·k1·k2/(k1+k2) · (1 cm² / 1 cm).
const GPAIR = new Float32Array(N * N);
for (let a = 0; a < N; a++) {
  for (let b = 0; b < N; b++) {
    const ka = KCOND[a], kb = KCOND[b];
    GPAIR[a * N + b] = ka > 0 && kb > 0 ? ((2 * ka * kb) / (ka + kb)) * CELL : 0;
  }
}

function pick(list) {
  let r = rnd();
  for (const entry of list) {
    if ((r -= entry[1]) <= 0) return entry;
  }
  return list[list.length - 1];
}

export class World {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    const n = w * h;
    this.type = new Uint8Array(n);
    this.temp = new Float32Array(n);
    this.life = new Float32Array(n);   // seconds left (flames, smoke, burning fuel)
    this.spark = new Uint8Array(n);    // 1 = carrying current this step
    this.ctype = new Uint8Array(n);
    this.sub = new Uint8Array(n);      // compound: main element; element: isotope
    this.sub2 = new Uint8Array(n);     // compound: second element (anion)
    this.latent = new Float32Array(n); // J absorbed towards a phase change (+ up, − down)
    this.prog = new Float32Array(n);   // fraction of this particle used up by reactions
    this.power = new Float32Array(n);  // W of heat generated in it this step
    this.shade = new Uint8Array(n);
    this.stamp = new Uint16Array(n);
    this.queue = new Int32Array(n);
    this.fa = new Float32Array(N * N); // per-step heat exchange fractions
    this.roomDecay = new Float32Array(N);
    this.cachedDt = -1;
    this.frame = 1;
    this.count = 0;
    this.time = 0;
    this.dt = 1 / 60;
    this.batteries = [];
    this.arcs = [];
    this.gasQueue = [];
    this.vented = 0; // cm³ of gas that had no room and escaped
    this.clear();
  }

  clear() {
    this.type.fill(0);
    this.temp.fill(AMBIENT);
    this.life.fill(0);
    this.spark.fill(0);
    this.ctype.fill(0);
    this.sub.fill(0);
    this.sub2.fill(0);
    this.latent.fill(0);
    this.prog.fill(0);
    this.power.fill(0);
    this.stamp.fill(0);
    this.count = 0;
    this.time = 0;
    this.vented = 0;
  }

  inb(x, y) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }

  randN4(x, y) {
    const k = (rnd() * 4) | 0;
    const nx = x + DX[k], ny = y + DY[k];
    return nx >= 0 && ny >= 0 && nx < this.w && ny < this.h ? ny * this.w + nx : -1;
  }

  // ---------- cell primitives ----------

  create(i, t, sub = 0, sub2 = 0) {
    const d = EL[t];
    this.type[i] = t;
    this.ctype[i] = 0;
    if (!sub && d.isotopes) sub = this.pickIsotope(d);
    this.sub[i] = sub;
    this.sub2[i] = sub2;
    this.shade[i] = (rnd() * 256) | 0;
    this.temp[i] = d.temp ?? AMBIENT;
    this.life[i] = d.life ? randIn(d.life[0], d.life[1]) : 0;
    this.spark[i] = 0;
    this.latent[i] = 0;
    this.prog[i] = 0;
    this.stamp[i] = this.frame;
  }

  // Natural isotopic mix: each new particle is one isotope, chosen by abundance.
  pickIsotope(d) {
    let r = rnd();
    for (const [idx, ab] of d.isotopes) {
      if ((r -= ab) <= 0) return idx;
    }
    return 0; // a stable isotope
  }

  // Change species in place, keeping temperature. keepSub keeps the
  // composition / isotope (used for melting and boiling).
  transform(i, t, keepSub = false) {
    const d = EL[t];
    this.type[i] = t;
    this.ctype[i] = 0;
    if (!keepSub) { this.sub[i] = 0; this.sub2[i] = 0; }
    this.life[i] = d.life ? randIn(d.life[0], d.life[1]) : 0;
    this.spark[i] = 0;
    this.latent[i] = 0;
    if (!keepSub) this.prog[i] = 0; // melting/boiling keeps how much has reacted
    if (t === E_FIRE && this.temp[i] < d.temp) this.temp[i] = d.temp;
    this.stamp[i] = this.frame;
  }

  remove(i) {
    this.type[i] = 0;
    this.life[i] = 0;
    this.spark[i] = 0;
    this.ctype[i] = 0;
    this.sub[i] = 0;
    this.sub2[i] = 0;
    this.latent[i] = 0;
    this.prog[i] = 0;
  }

  swap(i, j) {
    const { type, temp, life, spark, ctype, sub, sub2, latent, prog, shade, stamp } = this;
    let a = type[i]; type[i] = type[j]; type[j] = a;
    let f = temp[i]; temp[i] = temp[j]; temp[j] = f;
    f = life[i]; life[i] = life[j]; life[j] = f;
    f = latent[i]; latent[i] = latent[j]; latent[j] = f;
    f = prog[i]; prog[i] = prog[j]; prog[j] = f;
    a = spark[i]; spark[i] = spark[j]; spark[j] = a;
    a = ctype[i]; ctype[i] = ctype[j]; ctype[j] = a;
    a = sub[i]; sub[i] = sub[j]; sub[j] = a;
    a = sub2[i]; sub2[i] = sub2[j]; sub2[j] = a;
    a = shade[i]; shade[i] = shade[j]; shade[j] = a;
    stamp[i] = stamp[j] = this.frame;
  }

  // Grams of material in a particle.
  massOf(i) {
    const t = this.type[i];
    if (EL[t].generic) {
      const m = this.ctype[i];
      if (STATE[t] === ST.GAS) return gasDensityOf(t, m, this.sub[i], this.sub2[i]);
      return m && STATE[m] !== ST.GAS ? DENSITY[m] : 1;
    }
    return DENSITY[t];
  }

  // Deposit heat (J) into a cell and its neighbours in proportion to their heat capacity.
  releaseHeat(x, y, joules) {
    const { w, type, temp } = this;
    const i = y * w + x;
    let c = CAP[type[i]];
    for (let k = 0; k < 4; k++) {
      const nx = x + DX[k], ny = y + DY[k];
      if (this.inb(nx, ny)) c += CAP[type[ny * w + nx]];
    }
    const dT = joules / c;
    temp[i] += dT;
    for (let k = 0; k < 4; k++) {
      const nx = x + DX[k], ny = y + DY[k];
      if (this.inb(nx, ny)) temp[ny * w + nx] += dT;
    }
  }

  // Put gas (in moles) into empty cells around (x, y). 1 cell = 1 cm³ at 22 °C
  // = 1/24200 mol. Gas with nowhere to go is vented.
  // Under a liquid there is no empty cell, so the gas pushes the liquid column
  // above it up by one cell (displacement) and appears as a bubble that rises.
  // Gas is queued and placed after the particle that made it has finished its
  // update, because pushing a liquid column can move particles around.
  emitGas(x, y, t, moles, sub = 0, sub2 = 0, ctype = 0) {
    if (moles > 0) this.gasQueue.push(x, y, t, moles, sub, sub2, ctype);
  }

  flushGas() {
    const q = this.gasQueue;
    for (let k = 0; k < q.length; k += 7) this.placeGas(q[k], q[k + 1], q[k + 2], q[k + 3], q[k + 4], q[k + 5], q[k + 6]);
    q.length = 0;
  }

  placeGas(x, y, t, moles, sub, sub2, ctype) {
    const cells = moles * 24200;
    let n = Math.floor(cells) + (rnd() < cells % 1 ? 1 : 0);
    if (!n) return;
    const T = Math.max(this.temp[y * this.w + x], AMBIENT);
    const start = (rnd() * 8) | 0;
    for (let k = 0; k < 8 && n > 0; k++) {
      const q = (start + k) & 7;
      const nx = x + N8X[q], ny = y + N8Y[q];
      if (!this.inb(nx, ny)) continue;
      let j = ny * this.w + nx;
      if (this.type[j] !== 0) {
        if (STATE[this.type[j]] !== ST.LIQUID || !this.pushUp(nx, ny)) continue;
      }
      this.create(j, t, sub, sub2);
      this.ctype[j] = ctype;
      this.temp[j] = T;
      n--;
    }
    this.vented += n;
  }

  // Shift the fluid column above (x, y) up one cell into the first empty cell
  // (within 60 cells), leaving (x, y) empty. Returns false if blocked.
  pushUp(x, y) {
    const { w, type } = this;
    let top = y - 1;
    while (top >= 0 && y - top < 60) {
      const t = type[top * w + x];
      if (t === 0) break;
      const s = STATE[t];
      if (s !== ST.LIQUID && s !== ST.GAS && s !== ST.ENERGY) return false;
      top--;
    }
    if (top < 0 || type[top * w + x] !== 0) return false;
    for (let yy = top; yy < y; yy++) this.swap(yy * w + x, (yy + 1) * w + x);
    return true;
  }

  // ---------- main step ----------

  step(dt = 1 / 60) {
    this.dt = dt;
    this.time += dt;
    this.frame = this.frame >= 65535 ? 1 : this.frame + 1;
    // Chance of moving one cell this step, from real speeds (capped at one cell per step).
    this.pFall = Math.min(1, (V_FALL * dt) / CELL);
    this.pGas = Math.min(1, (V_GAS * dt) / CELL);
    this.pFire = Math.min(1, (V_FIRE * dt) / CELL);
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
        if (t === 0) continue;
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
    const d = EL[t];
    const dt = this.dt;
    let T = this.temp[i];

    // Radioactive decay (elements and their molten / vapour forms).
    if (ISOTOPIC[t] && this.sub[i] && this.decay(i, t)) return;

    // Combustion comes before melting: magnesium, for example, ignites before it melts.
    // Burning needs oxygen, from touching air (or an oxidiser built into the fuel).
    let burning = false;
    if (d.flammable) {
      if (this.life[i] > 0) {
        if (this.burn(x, y, i, d)) return;
        burning = this.life[i] > 0;
      } else if (T > d.ignite && (d.selfOxidizing || this.hasAir(x, y))) {
        this.life[i] = randIn(d.burn[0], d.burn[1]);
        burning = true;
      } else if (STATE[t] !== ST.GAS) {
        // Surface ignition: a 1 cm particle can catch fire before its average
        // temperature reaches the ignition point if the face touching something
        // hot does. Face temperature from the two conductivities.
        const j = this.randN4(x, y);
        if (j >= 0) {
          const ki = KCOND[t], kj = KCOND[this.type[j]];
          const tf = ki + kj > 0 ? (ki * T + kj * this.temp[j]) / (ki + kj) : T;
          if (tf > d.ignite && (d.selfOxidizing || this.hasAir(x, y)) && chance(4 / (d.igniteTau ?? 20), this.dt)) {
            this.life[i] = randIn(d.burn[0], d.burn[1]);
            burning = true;
          }
        }
      }
    }

    if (d.fixedTemp !== undefined) {
      this.temp[i] = d.fixedTemp;
    } else if (!burning) {
      if (d.hasPhase && this.genericPhase(i, t, T)) return;
      if ((d.high || d.low || t === E_ACID) && this.legacyPhase(i, t, d, this.temp[i])) return;
    }
    T = this.temp[i];

    if (d.explosive) {
      if ((d.detonateTemp && T > d.detonateTemp) || (d.shock && this.ctype[i] === ARMED)) {
        this.explode(x, y, d);
        return;
      }
    }

    // Slow oxidation in air (alkali metals tarnish; white phosphorus warms up).
    if (d.tarnishTau && this.hasAir(x, y)) {
      this.prog[i] += dt / d.tarnishTau;
      if (this.prog[i] >= 1) {
        const [ot, os] = oxideOf(t);
        this.setCompound(i, ot, os);
        return;
      }
    }
    if (d.airPower && this.hasAir(x, y)) this.power[i] += d.airPower;

    if (this.spark[i]) this.powered(x, y, i, t);
    if (REACTIVE[t] && this.react(x, y, i, t, d)) return;
    if (d.behave && d.behave.call(this, x, y, i)) return;

    switch (d.state) {
      case ST.POWDER:
        if (rnd() < this.pFall) this.movePowder(x, y, i, t);
        break;
      case ST.LIQUID:
        if (rnd() < (d.visc ? Math.min(1, (d.visc * dt) / CELL) : this.pFall)) this.moveLiquid(x, y, i, t, d);
        break;
      case ST.GAS:
        if (rnd() < this.pGas) this.moveGas(x, y, i, t);
        break;
      case ST.ENERGY:
        if (rnd() < this.pFire) this.moveGas(x, y, i, t);
        break;
    }
  }

  // ---------- radioactivity ----------
  // Each particle is one isotope. Over dt a fraction 1 − e^(−λ·dt) of its atoms
  // decay; that energy heats it (alpha/beta particles stop inside solids and
  // liquids; in a gas they reach the container walls instead). The particle as a
  // whole turns into the daughter with the same probability.
  decay(i, t) {
    const iso = ISOTOPES[this.sub[i]];
    if (!iso.lambda) return false;
    const frac = -Math.expm1(-iso.lambda * this.dt);
    if (STATE[t] !== ST.GAS) {
      const atoms = (this.massOf(i) / iso.A) * NA;
      this.power[i] += (atoms * frac * iso.Q) / this.dt;
    }
    if (rnd() >= frac) return false;
    const [di, ds] = pick(iso.daughters);
    this.transform(i, ds);
    this.sub[i] = di;
    return true;
  }

  // ---------- phase changes with latent heat ----------
  // Heat beyond a melting/boiling point goes into `latent` instead of raising the
  // temperature; once a particle has absorbed its latent heat it changes phase
  // (and the reverse when cooling). So boiling water stays at 100 °C.
  latentStep(i, t, T, upT, upL, downT, downL) {
    const C = CAP[t];
    let lat = this.latent[i];
    if (upT !== null && T > upT) { lat += (T - upT) * C; T = upT; }
    else if (upT !== null && lat > 0) { const give = Math.min(lat, (upT - T) * C); lat -= give; T += give / C; }
    if (downT !== null && T < downT) { lat -= (downT - T) * C; T = downT; }
    else if (downT !== null && lat < 0) { const give = Math.min(-lat, (T - downT) * C); lat += give; T -= give / C; }
    this.temp[i] = T;
    this.latent[i] = lat;
    if (upT !== null && lat >= upL) return 1;
    if (downT !== null && lat <= -downL) return -1;
    return 0;
  }

  // Finish a phase change: the leftover heat goes into the new phase. A gas
  // particle holds far less matter than the liquid it came from (it cannot
  // expand to its real volume), so the jump is capped rather than letting a
  // few joules make a tiny gas parcel thousands of degrees hotter.
  finishPhase(i, nt, threshold, leftover) {
    const dT = leftover / CAP[nt];
    this.temp[i] = threshold + Math.max(-50, Math.min(50, dT));
  }

  // Melting, freezing, boiling, condensing and sublimation for any material with
  // known melting/boiling points. Molten iron is LAVA with ctype = iron, iron
  // vapour is VAPOR with ctype = iron, solid nitrogen is FROZEN with ctype = N.
  genericPhase(i, t, T) {
    const d = EL[t];
    let m = t, info = d.fixedPhase;
    if (info === undefined) {
      m = materialOf(t, this.ctype[i]);
      if (!m) return false;
      info = phaseInfo(m, EL[m].z ? 0 : this.sub[i], this.sub2[i]);
    }
    if (!info) return false;
    const s = STATE[t];
    const cur = s === ST.GAS ? 2 : s === ST.LIQUID ? 1 : 0;
    const mass = this.massOf(i);
    const subl = info.mp === null;
    let upT = null, upL = 0, downT = null, downL = 0;
    if (cur === 0) {
      if (subl) { if (info.bp !== null) { upT = info.bp; upL = (info.Lf + info.Lv) * mass; } }
      else { upT = info.mp; upL = info.Lf * mass; }
    } else if (cur === 1) {
      if (info.bp !== null) { upT = info.bp; upL = info.Lv * mass; }
      if (info.mp !== null) { downT = info.mp; downL = info.Lf * mass; }
    } else if (info.bp !== null) {
      downT = info.bp;
      downL = (subl ? info.Lf + info.Lv : info.Lv) * mass;
    }
    if (upT === null && downT === null) return false;
    const r = this.latentStep(i, t, T, upT, upL, downT, downL);
    if (!r) return false;
    const target = subl ? (r > 0 ? 2 : 0) : cur + r;
    const leftover = r > 0 ? this.latent[i] - upL : this.latent[i] + downL;
    const [nt, nc] = represent(m, target);
    this.transform(i, nt, true);
    this.ctype[i] = nc;
    this.finishPhase(i, nt, r > 0 ? upT : downT, leftover);
    return true;
  }

  // One-way changes with their own targets (sand → glass, brine → steam + salt).
  legacyPhase(i, t, d, T) {
    let hi = d.high;
    if (t === E_ACID) {
      const an = EL[this.sub2[i] || d.defSub2].sym;
      hi = { t: ACID_BOIL[an] ?? 110, to: E_STEAM, L: 2000 };
    }
    const mass = DENSITY[t];
    const r = this.latentStep(i, t, T, hi ? hi.t : null, hi ? hi.L * mass : 0, d.low ? d.low.t : null, d.low ? d.low.L * mass : 0);
    if (!r) return false;
    const tr = r > 0 ? hi : d.low;
    const leftover = r > 0 ? this.latent[i] - tr.L * mass : this.latent[i] + tr.L * mass;
    this.phase(i, t, tr);
    this.finishPhase(i, this.type[i], tr.t, leftover);
    return true;
  }

  phase(i, from, tr) {
    let to = tr.to;
    // Brine here is salt and water in equal parts, so boiling or freezing it
    // gives back the salt half the time (conserving the salt that went in).
    if (from === E_SALTWATER && rnd() < 0.5) to = E_SALT;
    if (from === E_LYE && to === E_STEAM && rnd() < 0.5) {
      // Boiling lye dry leaves solid hydroxide (NaOH) behind.
      this.setCompound(i, E.HYDROXIDE, this.sub[i] || EL[E_LYE].defSub);
      return;
    }
    if (to === E_EMPTY) { this.remove(i); return; }
    this.transform(i, to, to === E_SALT);
    if (to === E_LAVA) this.ctype[i] = tr.ctype || from;
  }

  // ---------- combustion ----------

  // Does this cell touch a source of oxygen (open air, O₂, or flame)?
  hasAir(x, y) {
    const { w, h, type } = this;
    if (y > 0) { const t = type[(y - 1) * w + x]; if (t === 0 || t === E_OXYGEN || t === E_FIRE) return true; }
    if (y < h - 1) { const t = type[(y + 1) * w + x]; if (t === 0 || t === E_OXYGEN || t === E_FIRE) return true; }
    if (x > 0) { const t = type[y * w + x - 1]; if (t === 0 || t === E_OXYGEN || t === E_FIRE) return true; }
    if (x < w - 1) { const t = type[y * w + x + 1]; if (t === 0 || t === E_OXYGEN || t === E_FIRE) return true; }
    return false;
  }

  // A flame at temperature srcT touches cell j. Flammable gases catch at their
  // flame speed; easily lit fuels (gunpowder, oil, phosphorus) after `igniteTau`
  // seconds of contact. Everything else has to be heated to its ignition point.
  ignite(j, srcT) {
    const t = this.type[j];
    if (t === 0) return;
    const d = EL[t];
    if (d.explosive && d.detonateTemp && !d.flammable) {
      if (d.igniteTau && srcT > d.detonateTemp && chance(1 / d.igniteTau, this.dt)) this.temp[j] = d.detonateTemp + 1;
      return;
    }
    if (!d.flammable || this.life[j] > 0 || srcT < d.ignite) return;
    if (d.flameSpeed ? rnd() < Math.min(1, (d.flameSpeed * this.dt) / CELL) : chance(1 / (d.igniteTau ?? 20), this.dt)) {
      this.life[j] = randIn(d.burn[0], d.burn[1]);
    }
  }

  // Shock from a blast or an electric blasting cap.
  detonate(j) {
    const d = EL[this.type[j]];
    if (!d.explosive) return;
    if (d.shock) this.ctype[j] = ARMED;
    else if (d.detonateTemp && this.temp[j] <= d.detonateTemp) this.temp[j] = d.detonateTemp + 1;
  }

  // Turn a finished burning/reacting particle into one of its products.
  becomeProduct(i, list, fuel) {
    const [to, , ctype] = pick(list);
    if (to === -1) { // the burning element's own oxide
      const [ot, os] = oxideOf(fuel);
      this.setCompound(i, ot, os);
      return;
    }
    if (to === E_EMPTY) { this.remove(i); return; }
    this.transform(i, to);
    if (ctype) this.ctype[i] = ctype;
    else if (to === E_FIRE) this.ctype[i] = fuel;
  }

  // Flames remember their fuel (ctype), so only carbon fuels leave smoke and CO₂.
  spawnFire(j, fuel) {
    this.create(j, E_FIRE);
    this.ctype[j] = fuel;
  }

  // A burning particle. Returns true if it was consumed.
  burn(x, y, i, d) {
    const { w, type, temp, life, power } = this;
    const dt = this.dt;
    // Cut off from oxygen (buried, or under a CO₂ blanket): the fire goes out within ~1 s.
    if (!d.selfOxidizing && !this.hasAir(x, y) && chance(1, dt)) {
      life[i] = 0;
      return false;
    }
    if (temp[i] < d.burnTemp) temp[i] = d.burnTemp;

    for (let k = 0; k < 4; k++) {
      const nx = x + DX[k], ny = y + DY[k];
      if (!this.inb(nx, ny)) continue;
      const j = ny * w + nx;
      const t2 = type[j];
      if (isWater(t2)) {
        // Water does not put out burning metals (they react with it instead; see
        // reactions.js), self-oxidising fuels, or oil.
        if (!d.waterReactive && !d.selfOxidizing && !d.waterproofFire && chance(0.5, dt)) {
          life[i] = 0; // water cools and smothers the burning surface
          return false;
        }
      } else if (t2 === E_CO2) {
        if (!d.selfOxidizing && !d.waterReactive && chance(1, dt)) { life[i] = 0; return false; }
      } else if (type[i] === E_HYDROGEN && EL[t2].halogen >= 2) {
        // Hydrogen also burns in chlorine (and fluorine, bromine): H₂ + Cl₂ → 2HCl
        this.setCompound(i, E_HXGAS, 0, t2);
        this.setCompound(j, E_HXGAS, 0, t2);
        temp[i] = temp[j] = 2000;
        return true;
      } else if (t2 === E_OXYGEN) {
        // Pure oxygen is used up quickly and the fire burns hotter and faster.
        if (chance(10, dt)) { this.remove(j); temp[i] += 300; life[i] -= 2 * dt; }
      } else if (t2 === 0) {
        if (chance(k === 0 ? 20 : 3, dt)) this.spawnFire(j, type[i]);
      } else {
        if (isCondensed(t2) && !(EL[t2].flammable && life[j] > 0)) power[j] += FLAME_FLUX;
        this.ignite(j, temp[i]);
      }
    }

    life[i] -= dt;
    if (life[i] <= 0) {
      this.becomeProduct(i, d.burnsInto, type[i]);
      return true;
    }
    return false;
  }

  // Detonation. Shock-sensitive explosives caught in the blast go off in the
  // same instant (detonation fronts travel ~7 km/s, far faster than a step).
  explode(x0, y0, d0) {
    const { w, type, temp } = this;
    const q = [[x0, y0, d0]];
    while (q.length) {
      const [x, y, d] = q.pop();
      const power = d.explosive;
      const r = power;
      const r2 = r * r;
      const products = d.products;
      const i0 = y * w + x;
      this.create(i0, E_FIRE);
      temp[i0] = 2500;
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const dd = dx * dx + dy * dy;
          if (dd > r2) continue;
          const nx = x + dx, ny = y + dy;
          if (!this.inb(nx, ny)) continue;
          const j = ny * w + nx;
          const t2 = type[j];
          const d2 = EL[t2];
          if (d2.indestructible) continue;
          const fall = 1 - Math.sqrt(dd) / (r + 1);
          const heat = 300 + 2200 * fall;
          if (d2.explosive) {
            if (d2.shock) { q.push([nx, ny, d2]); this.create(j, E_FIRE); temp[j] = heat; continue; }
            this.detonate(j);
          } else if (t2 === 0 || (!d2.strong && rnd() < fall * 0.5)) {
            if (rnd() < fall) {
              this.create(j, products && rnd() < 0.3 ? products[(rnd() * products.length) | 0] : E_FIRE);
            } else if (t2 !== 0) {
              this.remove(j);
            }
          }
          if (temp[j] < heat) temp[j] = heat;
        }
      }
    }
  }

  // ---------- electricity ----------
  // Current flows instantly: every conductor connected to a battery (or touched
  // by the Spark tool this step) is powered.
  powerGrid() {
    const { w, h, type, spark, queue } = this;
    spark.fill(0);
    let head = 0, tail = 0;
    const seed = (j) => {
      if (!spark[j] && EL[type[j]].conductive) { spark[j] = 1; queue[tail++] = j; }
    };
    for (const b of this.batteries) {
      const x = b % w, y = (b / w) | 0;
      for (let k = 0; k < 4; k++) {
        const nx = x + DX[k], ny = y + DY[k];
        if (this.inb(nx, ny)) seed(ny * w + nx);
      }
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

  // Effects of current: blasting caps fire, brine electrolyses (lamps and
  // noble gases glow; see render.js).
  powered(x, y, i, t) {
    if (t === E_SALTWATER) this.electrolyze(x, y, i);
    for (let k = 0; k < 4; k++) {
      const nx = x + DX[k], ny = y + DY[k];
      if (!this.inb(nx, ny)) continue;
      const j = ny * this.w + nx;
      if (EL[this.type[j]].explosive) this.detonate(j);
    }
  }

  // ---------- movement ----------

  tryMove(i, j, t) {
    const t2 = this.type[j];
    if (t2 === 0) { this.swap(i, j); return true; }
    const s2 = STATE[t2];
    if ((s2 === ST.LIQUID || s2 === ST.GAS || s2 === ST.ENERGY) && DENSITY[t] > DENSITY[t2]) {
      if (s2 !== ST.LIQUID || rnd() < 0.4) { this.swap(i, j); return true; }
    }
    return false;
  }

  movePowder(x, y, i, t) {
    const { w, h } = this;
    if (y + 1 >= h) {
      if (DENSITY[t] < 1) this.floatUp(x, y, i, t);
      return;
    }
    const j = i + w;
    if (this.tryMove(i, j, t)) return;
    const dir = rnd() < 0.5 ? -1 : 1;
    if (x + dir >= 0 && x + dir < w && this.tryMove(i, j + dir, t)) return;
    if (x - dir >= 0 && x - dir < w && this.tryMove(i, j - dir, t)) return;
    this.floatUp(x, y, i, t);
  }

  // Anything lighter than the liquid above it bobs upward (snow, ash, oil, ...).
  floatUp(x, y, i, t) {
    if (y === 0) return;
    const j = i - this.w;
    const t2 = this.type[j];
    if (STATE[t2] === ST.LIQUID && DENSITY[t2] > DENSITY[t] && rnd() < 0.3) this.swap(i, j);
  }

  moveLiquid(x, y, i, t, d) {
    const { w, h, type } = this;
    if (y + 1 < h) {
      const j = i + w;
      if (this.tryMove(i, j, t)) return;
      const dir = rnd() < 0.5 ? -1 : 1;
      if (x + dir >= 0 && x + dir < w && this.tryMove(i, j + dir, t)) return;
      if (x - dir >= 0 && x - dir < w && this.tryMove(i, j - dir, t)) return;
    }
    const dir = rnd() < 0.5 ? -1 : 1;
    let target = -1;
    for (let k = 1; k <= d.spread; k++) {
      const xx = x + dir * k;
      if (xx < 0 || xx >= w) break;
      const j = y * w + xx;
      const t2 = type[j];
      if (t2 === 0 || isGas(t2)) {
        target = j;
        if (y + 1 < h && type[j + w] === 0) break;
      } else break;
    }
    if (target >= 0) this.swap(i, target);
  }

  // Ideal-gas density at the particle's temperature (reference values at 22 °C).
  gasDensity(i, t) {
    const T = this.temp[i];
    const d0 = EL[t].generic || t === E_HXGAS ? gasDensityOf(t, this.ctype[i], this.sub[i], this.sub2[i]) : DENSITY[t];
    return (d0 * 295) / (T + K0 > 20 ? T + K0 : 20);
  }

  // Gases drift randomly, biased up or down by buoyancy against room air.
  moveGas(x, y, i, t) {
    const rho = this.gasDensity(i, t);
    let rel = (AIR_DENSITY - rho) / AIR_DENSITY;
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
    if (t2 === 0) {
      this.swap(i, j);
    } else if (isGas(t2) && rnd() < 0.5) {
      const rho2 = this.gasDensity(j, t2);
      if ((dy < 0 && rho < rho2) || (dy > 0 && rho > rho2)) this.swap(i, j);
    }
  }

  // ---------- heat ----------
  // Conduction between neighbours with real conductivities and heat capacities.
  // Each pair relaxes exactly towards its common temperature over dt
  //   ΔT(t) = ΔT₀ · exp(−G·(1/C₁ + 1/C₂)·t)
  // so the scheme is stable for any time step. Then every cell exchanges heat
  // with the room through the slab faces (convection, solved exactly with any
  // internal heat source) and radiates if hot.
  prepareHeat(dt) {
    if (dt === this.cachedDt) return;
    this.cachedDt = dt;
    const fa = this.fa;
    for (let a = 0; a < N; a++) {
      const ia = 1 / CAP[a];
      for (let b = 0; b < N; b++) {
        const g = GPAIR[a * N + b];
        if (!g) { fa[a * N + b] = 0; continue; }
        const ib = 1 / CAP[b];
        const f = -Math.expm1(-g * (ia + ib) * dt);
        fa[a * N + b] = (f * ia) / (ia + ib);
      }
      this.roomDecay[a] = Math.exp((-G_ROOM / CAP[a]) * dt);
    }
  }

  diffuseHeat(dt) {
    this.prepareHeat(dt);
    const { w, h, type, temp, power, fa, roomDecay } = this;
    for (let y = 0; y < h; y++) {
      const row = y * w;
      for (let x = 0; x < w; x++) {
        const i = row + x;
        const ti = type[i];
        const base = ti * N;
        if (x < w - 1) {
          const j = i + 1, tj = type[j];
          const f = fa[base + tj];
          if (f) {
            const diff = temp[j] - temp[i];
            temp[i] += diff * f;
            temp[j] -= diff * fa[tj * N + ti];
          }
        }
        if (y < h - 1) {
          const j = i + w, tj = type[j];
          const f = fa[base + tj];
          if (f) {
            const diff = temp[j] - temp[i];
            temp[i] += diff * f;
            temp[j] -= diff * fa[tj * N + ti];
          }
        }
        // Room exchange with internal heat source P: relaxes to T_eq = T_room + P/G.
        const P = power[i];
        const teq = P ? AMBIENT + P / G_ROOM : AMBIENT;
        let T = teq + (temp[i] - teq) * roomDecay[ti];
        if (T > 300 && EPS[ti]) {
          const Tk = T + K0, Ta = AMBIENT + K0;
          const q = EPS[ti] * SIGMA * FACE_AREA * (Tk * Tk * Tk * Tk - Ta * Ta * Ta * Ta) * dt;
          T -= Math.min(q / CAP[ti], T - AMBIENT);
        }
        temp[i] = T < MIN_T ? MIN_T : T > MAX_T ? MAX_T : T;
        power[i] = 0;
      }
    }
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

  paint(cx, cy, r, t, replace, sub = 0, sub2 = 0) {
    const solid = STATE[t] === ST.SOLID;
    this.forBrush(cx, cy, r, (i) => {
      if (this.type[i] !== 0 && !replace) return;
      if (!solid && r > 0 && rnd() > 0.5) return;
      this.create(i, t, sub, sub2);
    });
  }

  erase(cx, cy, r) {
    this.forBrush(cx, cy, r, (i) => {
      this.remove(i);
      this.temp[i] = AMBIENT;
    });
  }

  heat(cx, cy, r, amount) {
    this.forBrush(cx, cy, r, (i) => {
      const v = this.temp[i] + amount;
      this.temp[i] = v < MIN_T ? MIN_T : v > MAX_T ? MAX_T : v;
    });
  }

  // An electric arc: lights flammable gases, fires blasting caps, and sends a
  // pulse through any conductor it touches.
  spark(cx, cy, r) {
    this.forBrush(cx, cy, r, (i) => {
      const t = this.type[i];
      const d = EL[t];
      if (d.conductive) this.arcs.push(i);
      else if (d.explosive) this.detonate(i);
      else if (d.flammable && STATE[t] === ST.GAS && this.life[i] <= 0) this.life[i] = randIn(d.burn[0], d.burn[1]);
    });
  }

  // ---------- save / load ----------
  // Format "GRN2": header, then per cell: type, ctype, temperature (int16), sub, sub2.
  // "GRN1" files (no sub/sub2) still load.

  serialize() {
    const n = this.w * this.h;
    const out = new Uint8Array(8 + n * 6);
    out.set([71, 82, 78, 50]); // "GRN2"
    const dv = new DataView(out.buffer);
    dv.setUint16(4, this.w, true);
    dv.setUint16(6, this.h, true);
    out.set(this.type, 8);
    out.set(this.ctype, 8 + n);
    const temps = new Int16Array(n);
    for (let i = 0; i < n; i++) temps[i] = Math.max(-32768, Math.min(32767, Math.round(this.temp[i])));
    out.set(new Uint8Array(temps.buffer), 8 + n * 2);
    out.set(this.sub, 8 + n * 4);
    out.set(this.sub2, 8 + n * 5);
    return out;
  }

  deserialize(buf) {
    if (buf.length < 8 || buf[0] !== 71 || buf[1] !== 82 || buf[2] !== 78 || (buf[3] !== 49 && buf[3] !== 50)) {
      throw new Error('Not a sandbox save file');
    }
    const v2 = buf[3] === 50;
    const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    const sw = dv.getUint16(4, true), sh = dv.getUint16(6, true);
    const sn = sw * sh;
    if (buf.length < 8 + sn * (v2 ? 6 : 4)) throw new Error('Save file is truncated');
    const temps = new Int16Array(buf.slice(8 + sn * 2, 8 + sn * 4).buffer);
    this.clear();
    const maxT = EL.length;
    const ok = (v) => (v < maxT ? v : 0);
    for (let y = 0; y < Math.min(sh, this.h); y++) {
      for (let x = 0; x < Math.min(sw, this.w); x++) {
        const s = y * sw + x, i = y * this.w + x;
        const t = buf[8 + s];
        if (t >= maxT) continue;
        if (t) this.create(i, t);
        this.ctype[i] = ok(buf[8 + sn + s]);
        this.temp[i] = temps[s];
        if (v2) {
          this.sub[i] = buf[8 + sn * 4 + s];
          this.sub2[i] = ok(buf[8 + sn * 5 + s]);
        }
      }
    }
  }
}

Object.assign(World.prototype, reactionMethods);

// ---------- per-element behaviours ----------
// Each runs after the generic rules and returns true when the particle should
// not move this step (because it was used up or changed).

const behaviours = {
  FIRE(x, y, i) {
    const { w, type, temp, life, power } = this;
    const dt = this.dt;
    life[i] -= dt;
    if (life[i] <= 0) {
      const fuel = this.ctype[i];
      const r = rnd();
      if (fuel && !EL[fuel].carbon) this.remove(i);
      else if (r < 0.12) this.transform(i, E_SMOKE);
      else if (r < 0.16) this.transform(i, E_CO2);
      else this.remove(i);
      return true;
    }
    if (temp[i] < 700) temp[i] = 700;
    for (let k = 0; k < 4; k++) {
      const nx = x + DX[k], ny = y + DY[k];
      if (!this.inb(nx, ny)) continue;
      const j = ny * w + nx;
      const t2 = type[j];
      if (!t2) continue;
      if (isWater(t2)) {
        this.remove(i); // a flame touching water is quenched
        return true;
      }
      if (t2 === E_CO2) {
        if (chance(20, dt)) { this.remove(i); return true; }
      } else if (t2 === E_OXYGEN) {
        if (chance(10, dt)) { this.remove(j); life[i] += 0.1; temp[i] += 300; }
      } else {
        // Flame test: metal salts colour the flame (Na yellow, Cu green, Sr red, ...).
        const m = t2 === E_SALT || t2 === E_SALTWATER ? subOf(t2, this.sub[j]) : t2;
        if (EL[m].burnColor && !this.ctype[i]) this.ctype[i] = m;
        if (isCondensed(t2)) power[j] += FLAME_FLUX * 0.7;
        this.ignite(j, temp[i]);
      }
    }
    return false;
  },

  SMOKE(x, y, i) {
    this.life[i] -= this.dt;
    if (this.life[i] <= 0) { this.remove(i); return true; }
    return false;
  },

  // Molten material without listed melting points (rock, glass, brick, rust)
  // solidifies at its freezing point, giving up its latent heat. Others are
  // handled by genericPhase.
  LAVA(x, y, i) {
    const c = this.ctype[i] || E_STONE;
    const cd = EL[c];
    if (cd.hasPhase && c !== E_STONE) return false;
    const freeze = cd.freeze ?? (cd.high ? cd.high.t - 20 : 1000);
    const L = (cd.high?.L ?? 400) * DENSITY[E_LAVA];
    const r = this.latentStep(i, E_LAVA, this.temp[i], null, 0, freeze, L);
    if (r < 0) {
      const leftover = this.latent[i] + L;
      this.transform(i, c, true);
      this.finishPhase(i, c, freeze, leftover);
      return true;
    }
    return false;
  },

  CLONE(x, y, i) {
    const { w, type, ctype } = this;
    if (!ctype[i]) {
      for (let k = 0; k < 8; k++) {
        const nx = x + N8X[k], ny = y + N8Y[k];
        if (!this.inb(nx, ny)) continue;
        const j = ny * w + nx;
        const t2 = type[j];
        if (t2 && t2 !== E_CLONE && t2 !== E_WALL && t2 !== E_VOID) {
          ctype[i] = t2;
          this.sub[i] = this.sub[j];
          this.sub2[i] = this.sub2[j];
          break;
        }
      }
    } else if (chance(10, this.dt)) {
      const k = (rnd() * 8) | 0;
      const nx = x + N8X[k], ny = y + N8Y[k];
      if (this.inb(nx, ny)) {
        const j = ny * w + nx;
        if (type[j] === 0) this.create(j, ctype[i], EL[ctype[i]].isotopes ? 0 : this.sub[i], this.sub2[i]);
      }
    }
    return true;
  },

  VOID(x, y, i) {
    const { w, type } = this;
    for (let k = 0; k < 4; k++) {
      const nx = x + DX[k], ny = y + DY[k];
      if (!this.inb(nx, ny)) continue;
      const j = ny * w + nx;
      const t2 = type[j];
      if (t2 && !EL[t2].indestructible) this.remove(j);
    }
    return true;
  },

  BATTERY(x, y, i) {
    this.batteries.push(i);
    return true;
  },
};

for (const [key, fn] of Object.entries(behaviours)) EL[E[key]].behave = fn;
