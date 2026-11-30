import { ELEMENTS as EL, E, ST, AMBIENT, STATE, DENSITY, COND } from './elements.js';

const rnd = Math.random;
const randInt = (a, b) => a + ((rnd() * (b - a + 1)) | 0);
const N4 = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const N8 = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
const MIN_T = -273;
const MAX_T = 9999;
const SPARK = 4; // life value of a fresh spark on a conductor

const isWater = (t) => t === E.WATER || t === E.SALTWATER;

export class World {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    const n = w * h;
    this.type = new Uint8Array(n);
    this.temp = new Float32Array(n);
    this.life = new Int16Array(n);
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
    this.ctype.fill(0);
    this.stamp.fill(0);
    this.count = 0;
  }

  inb(x, y) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }

  // ---------- cell primitives ----------

  create(i, t) {
    const d = EL[t];
    this.type[i] = t;
    this.ctype[i] = 0;
    this.shade[i] = (rnd() * 256) | 0;
    this.temp[i] = d.temp ?? AMBIENT;
    this.life[i] = d.life ? randInt(d.life[0], d.life[1]) : 0;
    this.stamp[i] = this.frame;
  }

  // Change element in place, keeping temperature.
  transform(i, t) {
    const d = EL[t];
    this.type[i] = t;
    this.ctype[i] = 0;
    this.life[i] = d.life ? randInt(d.life[0], d.life[1]) : 0;
    if (d.temp !== undefined && t === E.FIRE) this.temp[i] = Math.max(this.temp[i], d.temp);
    this.stamp[i] = this.frame;
  }

  remove(i) {
    this.type[i] = 0;
    this.life[i] = 0;
    this.ctype[i] = 0;
  }

  swap(i, j) {
    const { type, temp, life, ctype, shade, stamp } = this;
    let a = type[i]; type[i] = type[j]; type[j] = a;
    let f = temp[i]; temp[i] = temp[j]; temp[j] = f;
    a = life[i]; life[i] = life[j]; life[j] = a;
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

    if (d.fixedTemp !== undefined) {
      this.temp[i] = d.fixedTemp;
    } else {
      if (d.high && T > d.high.t && rnd() < d.high.p) { this.phase(i, t, d.high); return; }
      if (d.low && T < d.low.t && rnd() < d.low.p) { this.phase(i, t, d.low); return; }
    }

    if (d.explosive && T > d.ignite) { this.explode(x, y, d.explosive); return; }

    if (d.flammable) {
      if (this.life[i] > 0) {
        if (this.burn(x, y, i, d)) return;
      } else if (T > d.ignite) {
        this.life[i] = randInt(d.burn[0], d.burn[1]);
      }
    }

    if (d.behave && d.behave.call(this, x, y, i)) return;

    switch (d.state) {
      case ST.POWDER: this.movePowder(x, y, i, t); break;
      case ST.LIQUID: this.moveLiquid(x, y, i, t, d); break;
      case ST.GAS:
      case ST.ENERGY: this.moveGas(x, y, i, t, d.rise); break;
    }
  }

  phase(i, from, tr) {
    let to = tr.to;
    if (from === E.LAVA) to = this.ctype[i] || E.STONE;
    if (from === E.SALTWATER && to === E.STEAM && rnd() < 0.3) to = E.SALT;
    if (to === E.EMPTY) { this.remove(i); return; }
    this.transform(i, to);
    if (to === E.LAVA) this.ctype[i] = tr.ctype || from;
  }

  // ---------- fire ----------

  // Try to set a neighbouring cell alight (or arm an explosive).
  ignite(j) {
    const t = this.type[j];
    if (t === 0) return;
    const d = EL[t];
    if (d.explosive) {
      if (rnd() < 0.5 && this.temp[j] <= d.ignite) this.temp[j] = d.ignite + 1;
    } else if (d.flammable && this.life[j] === 0 && rnd() < d.flammable) {
      this.life[j] = randInt(d.burn[0], d.burn[1]);
    }
  }

  // A burning flammable particle. Returns true if it was consumed.
  burn(x, y, i, d) {
    const { w, type, temp, life } = this;
    const L = --life[i];
    if (temp[i] < d.burnTemp) temp[i] = d.burnTemp;

    for (let k = 0; k < 4; k++) {
      const nx = x + N4[k][0], ny = y + N4[k][1];
      if (!this.inb(nx, ny)) continue;
      const j = ny * w + nx;
      const t2 = type[j];
      if (isWater(t2)) {
        if (rnd() < 0.3) {
          life[i] = 0;
          temp[i] = Math.min(temp[i], d.ignite - 80);
          if (rnd() < 0.3) this.transform(j, E.STEAM);
          return false;
        }
      } else if (t2 === 0) {
        if (rnd() < (k === 0 ? 0.35 : 0.06)) {
          this.create(j, E.FIRE);
        }
      } else {
        this.ignite(j);
      }
    }

    if (L <= 0) {
      if (d.ash && rnd() < d.ash) this.transform(i, E.ASH);
      else if (!d.burnsInto) this.remove(i);
      else this.transform(i, d.burnsInto);
      return true;
    }
    return false;
  }

  explode(x, y, power) {
    const { w, type, temp } = this;
    const r = power;
    const r2 = r * r;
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
        if (t2 === 0) {
          if (rnd() < fall) this.create(j, E.FIRE);
        } else if (!d2.explosive && !d2.strong && rnd() < fall * 0.5) {
          this.create(j, E.FIRE);
        }
        if (temp[j] < heat) temp[j] = heat;
      }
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
    if (y + 1 >= h) return;
    const j = i + w;
    if (this.tryMove(i, j, t)) return;
    const dir = rnd() < 0.5 ? -1 : 1;
    if (x + dir >= 0 && x + dir < w && this.tryMove(i, j + dir, t)) return;
    if (x - dir >= 0 && x - dir < w) this.tryMove(i, j - dir, t);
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
      if (t2 === 0 || STATE[t2] === ST.GAS || STATE[t2] === ST.ENERGY) {
        target = j;
        if (y + 1 < h && type[j + w] === 0) break;
      } else break;
    }
    if (target >= 0) this.swap(i, target);
  }

  moveGas(x, y, i, t, rise) {
    const r = rnd();
    const dy = r < rise ? -1 : r < rise + (1 - rise) * 0.6 ? 0 : 1;
    const dx = ((rnd() * 3) | 0) - 1;
    const nx = x + dx, ny = y + dy;
    if (!this.inb(nx, ny)) return;
    const j = ny * this.w + nx;
    const t2 = this.type[j];
    if (t2 === 0) this.swap(i, j);
    else if (dy < 0 && STATE[t2] === ST.GAS && DENSITY[t2] > DENSITY[t] && rnd() < 0.3) this.swap(i, j);
  }

  // ---------- heat ----------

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
            const cj = COND[type[i + 1]];
            const k = (ci < cj ? ci : cj) * 0.12;
            if (k > 0) {
              const dT = (temp[i + 1] - temp[i]) * k;
              temp[i] += dT;
              temp[i + 1] -= dT;
            }
          }
          if (y < h - 1) {
            const j = i + w;
            const cj = COND[type[j]];
            const k = (ci < cj ? ci : cj) * 0.12;
            if (k > 0) {
              const dT = (temp[j] - temp[i]) * k;
              temp[i] += dT;
              temp[j] -= dT;
            }
          }
        }
        // Air and gases slowly return to room temperature.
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
      if (EL[this.type[i]].conductive && this.life[i] === 0) this.life[i] = SPARK;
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
// Each returns true when the particle should not move this frame.

const behaviours = {
  FIRE(x, y, i) {
    const { w, type, temp, life } = this;
    if (--life[i] <= 0) {
      if (rnd() < 0.2) this.transform(i, E.SMOKE);
      else this.remove(i);
      return true;
    }
    if (temp[i] < 500) temp[i] = 500;
    for (let k = 0; k < 4; k++) {
      const nx = x + N4[k][0], ny = y + N4[k][1];
      if (!this.inb(nx, ny)) continue;
      const j = ny * w + nx;
      const t2 = type[j];
      if (isWater(t2)) {
        this.remove(i);
        if (rnd() < 0.2) this.transform(j, E.STEAM);
        return true;
      }
      if (t2) this.ignite(j);
    }
    return false;
  },

  SMOKE(x, y, i) {
    if (--this.life[i] <= 0) { this.remove(i); return true; }
    return false;
  },

  ACID(x, y, i) {
    const [dx, dy] = N4[(rnd() * 4) | 0];
    const nx = x + dx, ny = y + dy;
    if (!this.inb(nx, ny)) return false;
    const j = ny * this.w + nx;
    const t2 = this.type[j];
    if (t2 && !EL[t2].acidproof && rnd() < 0.08) {
      this.remove(j);
      if (rnd() < 0.35) { this.remove(i); return true; }
    }
    return false;
  },

  PLANT(x, y, i) {
    if (rnd() < 0.02) {
      const [dx, dy] = N4[(rnd() * 4) | 0];
      const nx = x + dx, ny = y + dy;
      if (this.inb(nx, ny)) {
        const j = ny * this.w + nx;
        if (this.type[j] === E.WATER) this.transform(j, E.PLANT);
      }
    }
    return false;
  },

  SALT(x, y, i) {
    if (rnd() < 0.03) {
      const [dx, dy] = N4[(rnd() * 4) | 0];
      const nx = x + dx, ny = y + dy;
      if (this.inb(nx, ny)) {
        const j = ny * this.w + nx;
        if (this.type[j] === E.WATER) {
          this.transform(j, E.SALTWATER);
          this.remove(i);
          return true;
        }
      }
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
    const { w, type, life, stamp } = this;
    for (let k = 0; k < 4; k++) {
      const nx = x + N4[k][0], ny = y + N4[k][1];
      if (!this.inb(nx, ny)) continue;
      const j = ny * w + nx;
      if (EL[type[j]].conductive && life[j] === 0) { life[j] = SPARK; stamp[j] = this.frame; }
    }
    return true;
  },

  // Metal and lamps: a spark is life=4 counting down to 0. Only a fresh
  // spark spreads, and only into conductors at rest, so pulses travel one way.
  CONDUCTOR(x, y, i) {
    const { w, type, life, ctype, stamp } = this;
    const L = life[i];
    if (L > 0) {
      if (L === SPARK) {
        if (type[i] === E.LAMP) ctype[i] = 16;
        for (let k = 0; k < 4; k++) {
          const nx = x + N4[k][0], ny = y + N4[k][1];
          if (!this.inb(nx, ny)) continue;
          const j = ny * w + nx;
          const t2 = type[j];
          if (!t2) continue;
          if (EL[t2].conductive) {
            if (life[j] === 0) { life[j] = SPARK; stamp[j] = this.frame; }
          } else {
            this.ignite(j);
          }
        }
      }
      life[i] = L - 1;
    }
    if (ctype[i] > 0 && type[i] === E.LAMP) ctype[i]--;
    return true;
  },
};

for (const [key, fn] of Object.entries(behaviours)) {
  if (key !== 'CONDUCTOR') EL[E[key]].behave = fn;
}
for (const d of EL) if (d.conductive) d.behave = behaviours.CONDUCTOR;
