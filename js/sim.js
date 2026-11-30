import { ELEMENTS as EL, E, ST, AMBIENT, AIR_DENSITY, STATE, DENSITY, COND, INV_HC } from './elements.js';

const rnd = Math.random;
const randInt = (a, b) => a + ((rnd() * (b - a + 1)) | 0);
const N4 = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const N8 = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
const MIN_T = -273;
const MAX_T = 9999;
const SPARK = 4; // life value of a fresh spark on a conductor
const ARMED = 1; // ctype flag on a shock-sensitive explosive that has been hit

const isWater = (t) => t === E.WATER || t === E.SALTWATER || t === E.LYE;
const isGas = (t) => STATE[t] === ST.GAS || STATE[t] === ST.ENERGY;

// Ideal-gas density at a given temperature (reference densities are at ~22 °C).
const gasDensity = (t, T) => DENSITY[t] * 295 / (T + 273 > 20 ? T + 273 : 20);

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
    this.life = new Int16Array(n);
    this.spark = new Uint8Array(n); // electric charge, separate from life (burn timer)
    this.ctype = new Uint8Array(n);
    this.shade = new Uint8Array(n);
    this.stamp = new Uint16Array(n);
    this.frame = 1;
    this.count = 0;
    this.clear();
  }

  clear() {
    this.type.fill(0);
    this.temp.fill(AMBIENT);
    this.life.fill(0);
    this.spark.fill(0);
    this.ctype.fill(0);
    this.stamp.fill(0);
    this.count = 0;
  }

  inb(x, y) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }

  // Index of a random 4-neighbour, or -1 off the edge.
  randN4(x, y) {
    const [dx, dy] = N4[(rnd() * 4) | 0];
    const nx = x + dx, ny = y + dy;
    return this.inb(nx, ny) ? ny * this.w + nx : -1;
  }

  // ---------- cell primitives ----------

  create(i, t) {
    const d = EL[t];
    this.type[i] = t;
    this.ctype[i] = 0;
    this.shade[i] = (rnd() * 256) | 0;
    this.temp[i] = d.temp ?? AMBIENT;
    this.life[i] = d.life ? randInt(d.life[0], d.life[1]) : 0;
    this.spark[i] = 0;
    this.stamp[i] = this.frame;
  }

  // Change element in place, keeping temperature.
  transform(i, t) {
    const d = EL[t];
    this.type[i] = t;
    this.ctype[i] = 0;
    this.life[i] = d.life ? randInt(d.life[0], d.life[1]) : 0;
    this.spark[i] = 0;
    if (t === E.FIRE && this.temp[i] < d.temp) this.temp[i] = d.temp;
    this.stamp[i] = this.frame;
  }

  remove(i) {
    this.type[i] = 0;
    this.life[i] = 0;
    this.spark[i] = 0;
    this.ctype[i] = 0;
  }

  swap(i, j) {
    const { type, temp, life, spark, ctype, shade, stamp } = this;
    let a = type[i]; type[i] = type[j]; type[j] = a;
    const f = temp[i]; temp[i] = temp[j]; temp[j] = f;
    a = life[i]; life[i] = life[j]; life[j] = a;
    a = spark[i]; spark[i] = spark[j]; spark[j] = a;
    a = ctype[i]; ctype[i] = ctype[j]; ctype[j] = a;
    a = shade[i]; shade[i] = shade[j]; shade[j] = a;
    stamp[i] = stamp[j] = this.frame;
  }

  // ---------- main step ----------

  step() {
    this.frame = this.frame >= 65535 ? 1 : this.frame + 1;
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
      }
    }
    this.count = count;
    this.diffuseHeat();
  }

  update(x, y, i, t) {
    const d = EL[t];
    const T = this.temp[i];

    // Combustion comes before melting: magnesium, for example, ignites before it melts.
    // Burning needs oxygen, from touching air (or an oxidiser built into the fuel).
    let burning = false;
    if (d.flammable) {
      if (this.life[i] > 0) {
        if (this.burn(x, y, i, d)) return;
        burning = this.life[i] > 0;
      } else if (T > d.ignite && (d.selfOxidizing || this.hasAir(x, y))) {
        this.life[i] = randInt(d.burn[0], d.burn[1]);
        burning = true;
      }
    }

    if (d.fixedTemp !== undefined) {
      this.temp[i] = d.fixedTemp;
    } else if (!burning) {
      if (d.high && T > d.high.t && rnd() < d.high.p) { this.phase(i, t, d.high); return; }
      if (d.low && T < d.low.t && rnd() < d.low.p) { this.phase(i, t, d.low); return; }
    }

    if (d.explosive) {
      if ((d.detonateTemp && T > d.detonateTemp) || (d.shock && this.ctype[i] === ARMED)) {
        this.explode(x, y, d);
        return;
      }
    }

    if (d.conductive) this.conduct(x, y, i);
    if (d.behave && d.behave.call(this, x, y, i)) return;

    switch (d.state) {
      case ST.POWDER: this.movePowder(x, y, i, t); break;
      case ST.LIQUID: this.moveLiquid(x, y, i, t, d); break;
      case ST.GAS:
      case ST.ENERGY: this.moveGas(x, y, i, t); break;
    }
  }

  phase(i, from, tr) {
    let to = tr.to;
    // Brine here is salt and water in equal parts, so boiling or freezing it
    // gives back the salt half the time (conserving the salt that went in).
    if (from === E.SALTWATER && rnd() < 0.5) to = E.SALT;
    if (to === E.EMPTY) { this.remove(i); return; }
    this.transform(i, to);
    if (to === E.LAVA) this.ctype[i] = tr.ctype || from;
  }

  // ---------- combustion ----------

  // Does this cell touch a source of oxygen (open air, O₂, or flame)?
  hasAir(x, y) {
    const { w, h, type } = this;
    if (y > 0) { const t = type[(y - 1) * w + x]; if (t === 0 || t === E.OXYGEN || t === E.FIRE) return true; }
    if (y < h - 1) { const t = type[(y + 1) * w + x]; if (t === 0 || t === E.OXYGEN || t === E.FIRE) return true; }
    if (x > 0) { const t = type[y * w + x - 1]; if (t === 0 || t === E.OXYGEN || t === E.FIRE) return true; }
    if (x < w - 1) { const t = type[y * w + x + 1]; if (t === 0 || t === E.OXYGEN || t === E.FIRE) return true; }
    return false;
  }

  // A flame (or other heat source) at temperature srcT touches cell j.
  ignite(j, srcT) {
    const t = this.type[j];
    if (t === 0) return;
    const d = EL[t];
    if (d.explosive && d.detonateTemp && !d.flammable) {
      if (srcT > d.detonateTemp && rnd() < 0.5 && this.temp[j] <= d.detonateTemp) this.temp[j] = d.detonateTemp + 1;
    } else if (d.flammable && this.life[j] === 0 && srcT >= d.ignite && rnd() < d.flammable) {
      this.life[j] = randInt(d.burn[0], d.burn[1]);
    }
  }

  // Shock from a blast or an electric spark.
  detonate(j) {
    const d = EL[this.type[j]];
    if (!d.explosive) return;
    if (d.shock) this.ctype[j] = ARMED;
    else if (d.detonateTemp && this.temp[j] <= d.detonateTemp) this.temp[j] = d.detonateTemp + 1;
  }

  // Turn a finished burning/reacting particle into one of its products.
  becomeProduct(i, list, fuel) {
    const [to, , ctype] = pick(list);
    if (to === E.EMPTY) { this.remove(i); return; }
    this.transform(i, to);
    if (ctype) this.ctype[i] = ctype;
    else if (to === E.FIRE) this.ctype[i] = fuel;
  }

  // Flames remember their fuel (ctype), so only carbon fuels leave smoke and CO₂.
  spawnFire(j, fuel) {
    this.create(j, E.FIRE);
    this.ctype[j] = fuel;
  }

  // A burning flammable particle. Returns true if it was consumed.
  burn(x, y, i, d) {
    const { w, type, temp, life } = this;
    // Cut off from oxygen (buried, or under a CO₂ blanket): the fire goes out.
    if (!d.selfOxidizing && !this.hasAir(x, y) && rnd() < 0.15) {
      life[i] = 0;
      return false;
    }
    if (temp[i] < d.burnTemp) temp[i] = d.burnTemp;

    for (let k = 0; k < 4; k++) {
      const nx = x + N4[k][0], ny = y + N4[k][1];
      if (!this.inb(nx, ny)) continue;
      const j = ny * w + nx;
      const t2 = type[j];
      if (isWater(t2)) {
        if (d.waterReactive) {
          // Burning Mg/Na strips oxygen from water: M + H₂O → MO + H₂
          if (rnd() < 0.2) { this.transform(j, E.HYDROGEN); temp[j] = 700; }
        } else if (!d.selfOxidizing && !d.waterproofFire && rnd() < 0.3) {
          life[i] = 0;
          temp[i] = Math.min(temp[i], d.ignite - 80);
          if (rnd() < 0.3) this.transform(j, E.STEAM);
          return false;
        }
      } else if (t2 === E.CO2) {
        if (!d.selfOxidizing && !d.waterReactive && rnd() < 0.3) {
          life[i] = 0;
          temp[i] = Math.min(temp[i], d.ignite - 80);
          return false;
        }
      } else if (t2 === E.OXYGEN) {
        // Pure oxygen: consumed, and the fire burns hotter and faster.
        if (rnd() < 0.3) {
          this.remove(j);
          temp[i] += 200;
          life[i] -= 2;
        }
      } else if (t2 === 0) {
        if (rnd() < (k === 0 ? 0.35 : 0.06)) this.spawnFire(j, type[i]);
      } else {
        this.ignite(j, temp[i]);
      }
    }

    if (--life[i] <= 0) {
      this.becomeProduct(i, d.burnsInto, type[i]);
      return true;
    }
    return false;
  }

  explode(x, y, d) {
    const { w, type, temp } = this;
    const power = d.explosive;
    const r = power;
    const r2 = r * r;
    const products = d.products;
    const i0 = y * w + x;
    this.create(i0, E.FIRE);
    temp[i0] = 400 + power * 180;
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
        const heat = 300 + power * 180 * fall;
        if (d2.explosive) {
          this.detonate(j);
        } else if (t2 === 0 || (!d2.strong && rnd() < fall * 0.5)) {
          if (rnd() < fall) {
            // Mostly fireball, plus some of the real reaction products.
            this.create(j, products && rnd() < 0.3 ? products[(rnd() * products.length) | 0] : E.FIRE);
          } else if (t2 !== 0) {
            this.remove(j);
          }
        }
        if (temp[j] < heat) temp[j] = heat;
      }
    }
  }

  // ---------- electricity ----------
  // A spark is life=4 counting down to 0. Only a fresh spark spreads, and only
  // into conductors at rest, so pulses travel one way down a wire.
  conduct(x, y, i) {
    const { w, type, spark, ctype, stamp } = this;
    const L = spark[i];
    if (L > 0) {
      if (L === SPARK) {
        if (type[i] === E.LAMP) ctype[i] = 16;
        for (let k = 0; k < 4; k++) {
          const nx = x + N4[k][0], ny = y + N4[k][1];
          if (!this.inb(nx, ny)) continue;
          const j = ny * w + nx;
          const t2 = type[j];
          if (!t2) continue;
          const d2 = EL[t2];
          if (d2.conductive) {
            if (spark[j] === 0) { spark[j] = SPARK; stamp[j] = this.frame; }
          } else if (d2.explosive) {
            this.detonate(j);
          } else if (d2.flammable && STATE[t2] === ST.GAS) {
            // Sparks ignite flammable gases, but not solid fuel like wood.
            this.ignite(j, 3000);
          }
        }
      }
      spark[i] = L - 1;
    }
    if (ctype[i] > 0 && type[i] === E.LAMP) ctype[i]--;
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
    if (d.visc && rnd() > d.visc) return;
    if (y + 1 < h) {
      const j = i + w;
      if (this.tryMove(i, j, t)) return;
      const dir = rnd() < 0.5 ? -1 : 1;
      if (x + dir >= 0 && x + dir < w && this.tryMove(i, j + dir, t)) return;
      if (x - dir >= 0 && x - dir < w && this.tryMove(i, j - dir, t)) return;
    }
    // Spread sideways, stopping early over a drop.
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

  // Gases drift randomly, biased up or down by buoyancy: their density at
  // their current temperature compared with room-temperature air.
  moveGas(x, y, i, t) {
    const rho = gasDensity(t, this.temp[i]);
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
      const rho2 = gasDensity(t2, this.temp[j]);
      if ((dy < 0 && rho < rho2) || (dy > 0 && rho > rho2)) this.swap(i, j);
    }
  }

  // ---------- heat ----------
  // Heat flows between neighbours in proportion to the lower conductivity of
  // the pair; each side's temperature changes by that heat / its heat capacity.
  diffuseHeat() {
    const { w, h, type, temp } = this;
    for (let y = 0; y < h; y++) {
      const row = y * w;
      for (let x = 0; x < w; x++) {
        const i = row + x;
        const ti = type[i];
        const ci = COND[ti];
        if (ci > 0) {
          if (x < w - 1) {
            const tj = type[i + 1];
            const cj = COND[tj];
            const k = (ci < cj ? ci : cj) * 0.12;
            if (k > 0) {
              const q = (temp[i + 1] - temp[i]) * k;
              temp[i] += q * INV_HC[ti];
              temp[i + 1] -= q * INV_HC[tj];
            }
          }
          if (y < h - 1) {
            const j = i + w;
            const tj = type[j];
            const cj = COND[tj];
            const k = (ci < cj ? ci : cj) * 0.12;
            if (k > 0) {
              const q = (temp[j] - temp[i]) * k;
              temp[i] += q * INV_HC[ti];
              temp[j] -= q * INV_HC[tj];
            }
          }
        }
        // Open air and gases slowly return to room temperature.
        if (ti === 0) temp[i] += (AMBIENT - temp[i]) * 0.004;
        else if (STATE[ti] === ST.GAS) temp[i] += (AMBIENT - temp[i]) * 0.006;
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

  paint(cx, cy, r, t, replace) {
    const solid = STATE[t] === ST.SOLID;
    this.forBrush(cx, cy, r, (i) => {
      if (this.type[i] !== 0 && !replace) return;
      if (!solid && r > 0 && rnd() > 0.5) return;
      this.create(i, t);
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

  spark(cx, cy, r) {
    this.forBrush(cx, cy, r, (i) => {
      if (EL[this.type[i]].conductive && this.spark[i] === 0) this.spark[i] = SPARK;
    });
  }

  // ---------- save / load ----------

  serialize() {
    const n = this.w * this.h;
    const out = new Uint8Array(8 + n * 4);
    out.set([71, 82, 78, 49]); // "GRN1"
    const dv = new DataView(out.buffer);
    dv.setUint16(4, this.w, true);
    dv.setUint16(6, this.h, true);
    out.set(this.type, 8);
    out.set(this.ctype, 8 + n);
    const temps = new Int16Array(n);
    for (let i = 0; i < n; i++) temps[i] = Math.round(this.temp[i]);
    out.set(new Uint8Array(temps.buffer), 8 + n * 2);
    return out;
  }

  deserialize(buf) {
    if (buf.length < 8 || buf[0] !== 71 || buf[1] !== 82 || buf[2] !== 78 || buf[3] !== 49) {
      throw new Error('Not a sandbox save file');
    }
    const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    const sw = dv.getUint16(4, true), sh = dv.getUint16(6, true);
    const sn = sw * sh;
    if (buf.length < 8 + sn * 4) throw new Error('Save file is truncated');
    const temps = new Int16Array(buf.slice(8 + sn * 2, 8 + sn * 4).buffer);
    this.clear();
    const maxT = EL.length;
    for (let y = 0; y < Math.min(sh, this.h); y++) {
      for (let x = 0; x < Math.min(sw, this.w); x++) {
        const s = y * sw + x, i = y * this.w + x;
        const t = buf[8 + s];
        if (t >= maxT) continue;
        if (t) this.create(i, t);
        const c = buf[8 + sn + s];
        this.ctype[i] = c < maxT ? c : 0;
        this.temp[i] = temps[s];
      }
    }
  }
}

// ---------- per-element behaviours ----------
// Each runs after the generic rules and returns true when the particle should
// not move this frame (because it was used up or changed).

const behaviours = {
  FIRE(x, y, i) {
    const { w, type, temp, life } = this;
    if (--life[i] <= 0) {
      const fuel = this.ctype[i];
      const r = rnd();
      if (fuel && !EL[fuel].carbon) this.remove(i);
      else if (r < 0.12) this.transform(i, E.SMOKE);
      else if (r < 0.16) this.transform(i, E.CO2);
      else this.remove(i);
      return true;
    }
    if (temp[i] < 700) temp[i] = 700;
    for (let k = 0; k < 4; k++) {
      const nx = x + N4[k][0], ny = y + N4[k][1];
      if (!this.inb(nx, ny)) continue;
      const j = ny * w + nx;
      const t2 = type[j];
      if (!t2) continue;
      if (isWater(t2)) {
        this.remove(i);
        if (rnd() < 0.2) this.transform(j, E.STEAM);
        return true;
      }
      if (t2 === E.CO2) {
        if (rnd() < 0.4) { this.remove(i); return true; }
      } else if (t2 === E.OXYGEN) {
        if (rnd() < 0.5) { this.remove(j); life[i] += 8; temp[i] += 200; }
      } else {
        this.ignite(j, temp[i]);
      }
    }
    return false;
  },

  SMOKE(x, y, i) {
    if (--this.life[i] <= 0) { this.remove(i); return true; }
    return false;
  },

  // Molten material: solidifies at its own freezing point, and molten sodium
  // still reacts with water.
  LAVA(x, y, i) {
    const c = this.ctype[i] || E.STONE;
    const cd = EL[c];
    const freeze = cd.freeze ?? (cd.high ? cd.high.t - 20 : 1000);
    if (this.temp[i] < freeze && rnd() < 0.05) {
      this.transform(i, c);
      return true;
    }
    if (c === E.SODIUM) return behaviours.SODIUM.call(this, x, y, i);
    return false;
  },

  // Hydrochloric acid (HCl). Real reactions only:
  //   Fe + 2HCl → FeCl₂ + H₂         Mg + 2HCl → MgCl₂ + H₂ (faster)
  //   2Na + 2HCl → 2NaCl + H₂        Fe₂O₃ + 6HCl → 2FeCl₃ + 3H₂O
  //   NaHCO₃ + HCl → NaCl + H₂O + CO₂   NaOH + HCl → NaCl + H₂O (+ heat)
  ACID(x, y, i) {
    const j = this.randN4(x, y);
    if (j < 0) return false;
    const { type, temp } = this;
    switch (type[j]) {
      case E.METAL:
        if (rnd() < 0.01) {
          this.transform(j, E.HYDROGEN);
          this.transform(i, E.WATER); // spent acid: iron chloride solution
          temp[i] += 5;
          return true;
        }
        break;
      case E.MAGNESIUM:
        if (rnd() < 0.06) {
          this.transform(j, E.HYDROGEN);
          this.transform(i, E.WATER);
          temp[i] += 30;
          return true;
        }
        break;
      case E.SODIUM:
        if (rnd() < 0.3) {
          this.transform(j, E.HYDROGEN);
          temp[j] = 650;
          this.transform(i, E.SALTWATER);
          temp[i] += 100;
          return true;
        }
        break;
      case E.RUST:
        if (rnd() < 0.03) {
          this.remove(j);
          this.transform(i, E.WATER);
          return true;
        }
        break;
      case E.BAKINGSODA:
        if (rnd() < 0.2) {
          this.transform(j, E.CO2);
          this.transform(i, E.SALTWATER);
          return true;
        }
        break;
      case E.LYE:
        if (rnd() < 0.2) {
          this.transform(i, E.SALTWATER);
          this.transform(j, E.SALTWATER);
          temp[i] += 25;
          temp[j] += 25;
          return true;
        }
        break;
    }
    return false;
  },

  // 2Na + 2H₂O → 2NaOH + H₂, strongly exothermic: the hydrogen usually ignites.
  SODIUM(x, y, i) {
    const j = this.randN4(x, y);
    if (j < 0) return false;
    const t2 = this.type[j];
    if (isWater(t2) && rnd() < 0.15) {
      this.transform(j, E.LYE);
      this.temp[j] += 120;
      this.transform(i, E.HYDROGEN);
      this.temp[i] = 650;
      return true;
    }
    return false;
  },

  // Iron rusts slowly in water and about five times faster in brine.
  METAL(x, y, i) {
    const j = this.randN4(x, y);
    if (j < 0) return false;
    const t2 = this.type[j];
    if ((t2 === E.WATER && rnd() < 0.0003) || (t2 === E.SALTWATER && rnd() < 0.0015)) {
      this.transform(i, E.RUST);
      return true;
    }
    return false;
  },

  // Grows into water; photosynthesis turns CO₂ into O₂.
  PLANT(x, y, i) {
    const j = this.randN4(x, y);
    if (j < 0) return false;
    const t2 = this.type[j];
    if (t2 === E.WATER && rnd() < 0.02) this.transform(j, E.PLANT);
    else if (t2 === E.CO2 && rnd() < 0.05) this.transform(j, E.OXYGEN);
    return false;
  },

  // Salt dissolves in water (making brine), and melts ice down to the
  // brine's -21 °C eutectic point. Melting ice this way absorbs heat.
  SALT(x, y, i) {
    const j = this.randN4(x, y);
    if (j < 0) return false;
    const t2 = this.type[j];
    if (t2 === E.WATER && rnd() < 0.03) {
      this.transform(j, E.SALTWATER);
      this.transform(i, E.SALTWATER);
      return true;
    }
    if ((t2 === E.ICE || t2 === E.SNOW) && this.temp[j] > -21 && rnd() < 0.01) {
      this.transform(j, E.SALTWATER);
      this.transform(i, E.SALTWATER);
      this.temp[i] -= 8;
      this.temp[j] -= 8;
      return true;
    }
    return false;
  },

  CLONE(x, y, i) {
    const { w, type, ctype } = this;
    if (!ctype[i]) {
      for (let k = 0; k < 8; k++) {
        const nx = x + N8[k][0], ny = y + N8[k][1];
        if (!this.inb(nx, ny)) continue;
        const t2 = type[ny * w + nx];
        if (t2 && t2 !== E.CLONE && t2 !== E.WALL && t2 !== E.VOID) { ctype[i] = t2; break; }
      }
    } else if (rnd() < 0.5) {
      const [dx, dy] = N8[(rnd() * 8) | 0];
      const nx = x + dx, ny = y + dy;
      if (this.inb(nx, ny)) {
        const j = ny * w + nx;
        if (type[j] === 0) this.create(j, ctype[i]);
      }
    }
    return true;
  },

  VOID(x, y, i) {
    const { w, type } = this;
    for (let k = 0; k < 4; k++) {
      const nx = x + N4[k][0], ny = y + N4[k][1];
      if (!this.inb(nx, ny)) continue;
      const j = ny * w + nx;
      const t2 = type[j];
      if (t2 && !EL[t2].indestructible) this.remove(j);
    }
    return true;
  },

  BATTERY(x, y, i) {
    const { w, type, spark, stamp } = this;
    for (let k = 0; k < 4; k++) {
      const nx = x + N4[k][0], ny = y + N4[k][1];
      if (!this.inb(nx, ny)) continue;
      const j = ny * w + nx;
      if (EL[type[j]].conductive && spark[j] === 0) { spark[j] = SPARK; stamp[j] = this.frame; }
    }
    return true;
  },
};

for (const [key, fn] of Object.entries(behaviours)) EL[E[key]].behave = fn;
