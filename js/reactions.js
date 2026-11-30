// Chemical reactions, written as general rules over element properties
// (activity series, halogen reactivity, solubility rules, ...) rather than as a
// list of specific substance pairs. Each rule looks at one random neighbour per
// frame; the rates are per contact.

import { ELEMENTS as EL, E } from './elements.js';
import { subOf, sub2Of, oxFor, oxideOf, oxideMetal, soluble } from './chem.js';
import {
  OXIDE_DECOMPOSE, CARBONATE_DECOMPOSE, HYDROXIDE_DECOMPOSE, REDUCIBLE_BY_CARBON, REDUCIBLE_BY_HYDROGEN,
} from './periodic.js';
// Species ids as module constants (fast to compare in the hot loops).
const { ACID: E_ACID, Al: E_Al, As: E_As, B: E_B, BAKINGSODA: E_BAKINGSODA, C: E_C, CO2: E_CO2, F: E_F, GLASS: E_GLASS, H2S: E_H2S, HXGAS: E_HXGAS, HYDROGEN: E_HYDROGEN, HYDROXIDE: E_HYDROXIDE, ICE: E_ICE, LYE: E_LYE, METAL: E_METAL, METHANE: E_METHANE, MGO: E_MGO, N: E_N, NO2: E_NO2, OIL: E_OIL, OXIDE: E_OXIDE, OXYGEN: E_OXYGEN, P: E_P, P4O10: E_P4O10, PLANT: E_PLANT, RUST: E_RUST, S: E_S, SALT: E_SALT, SALTWATER: E_SALTWATER, SAND: E_SAND, SNOW: E_SNOW, SO2: E_SO2, SODIUM: E_SODIUM, STEAM: E_STEAM, SULFIDE: E_SULFIDE, Se: E_Se, Si: E_Si, Te: E_Te, VAPOR: E_VAPOR, WATER: E_WATER, WOOD: E_WOOD, Xe: E_Xe } = E;


const rnd = Math.random;
const isWaterLike = (t) => t === E_WATER || t === E_SALTWATER || t === E_LYE;
const isOxide = (t) => t === E_OXIDE || t === E_RUST || t === E_MGO;
// Halogen reactivity: index is the element's `halogen` rank (At 0, I 1, Br 2, Cl 3, F 4).
const HALOGEN_RATE = [0.002, 0.01, 0.03, 0.1, 0.5];
// Boiling points of the acid solutions (°C).
const ACID_BOIL = { Cl: 110, F: 112, Br: 124, I: 127, S: 337, P: 158, N: 120, C: 100 };
const ORGANIC = new Set([E_WOOD, E_PLANT, E_OIL, E_METHANE, E_C]);
const FLUORINATABLE = new Set([E_S, E_P, E_C, E_Si, E_B, E_Se, E_Te, E_As]);
const BASIC_OXIDE = new Set(['Li', 'Na', 'K', 'Rb', 'Cs', 'Fr', 'Ca', 'Sr', 'Ba', 'Ra']);

export const reactionMethods = {
  // What a neighbouring particle is made of (molten iron counts as iron).
  material(j) {
    const u = this.type[j];
    return EL[u].generic && this.ctype[j] ? this.ctype[j] : u;
  },

  // Turn particle i into a compound made of the given elements.
  setCompound(i, t, sub = 0, sub2 = 0, ctype = 0) {
    this.transform(i, t);
    this.sub[i] = sub;
    this.sub2[i] = sub2;
    this.ctype[i] = ctype;
  },

  // A salt that forms in water stays dissolved if soluble, otherwise it precipitates.
  saltOrSolution(i, cat, an, ox) {
    this.setCompound(i, soluble(cat, an) ? E_SALTWATER : E_SALT, cat, an, ox);
  },

  // Release a gas particle into an empty neighbouring cell, if there is one.
  emit(x, y, t, sub = 0, sub2 = 0, ctype = 0) {
    for (let k = 0; k < 4; k++) {
      const j = this.randN4(x, y);
      if (j >= 0 && this.type[j] === 0) {
        const T = this.temp[y * this.w + x];
        this.create(j, t, sub, sub2);
        this.ctype[j] = ctype;
        this.temp[j] = T;
        return true;
      }
    }
    return false;
  },

  react(x, y, i, t, d) {
    if (d.generic) {
      // Molten or vaporised material reacts as what it is made of.
      const m = this.ctype[i];
      if (!m) return false;
      const md = EL[m];
      if (md.flammable && this.temp[i] > md.ignite && rnd() < (t === E_VAPOR ? 0.3 : 0.05) && this.hasAir(x, y)) {
        this.becomeProduct(i, md.burnsInto, m); // hot metal vapour / molten sodium burns in air
        return true;
      }
      if (md.metal) return this.reactMetal(x, y, i, m, md);
      if (md.halogen !== undefined) return this.reactHalogen(x, y, i, m, md);
      return false;
    }
    switch (t) {
      case E_ACID: return this.reactAcid(x, y, i);
      case E_SALTWATER: return this.reactSolution(x, y, i);
      case E_SALT: return this.reactSalt(x, y, i);
      case E_BAKINGSODA: return this.reactBakingSoda(x, y, i);
      case E_OXIDE: case E_RUST: case E_MGO: return this.reactOxide(x, y, i, t);
      case E_HYDROXIDE: return this.reactHydroxide(x, y, i);
      case E_HXGAS: case E_SO2: case E_NO2: case E_P4O10: return this.reactAnhydride(x, y, i, t);
      case E_C: return this.reactReducer(x, y, i, REDUCIBLE_BY_CARBON, 900, E_CO2);
      case E_HYDROGEN: return this.reactReducer(x, y, i, REDUCIBLE_BY_HYDROGEN, 300, E_STEAM);
    }
    if (d.halogen !== undefined) return this.reactHalogen(x, y, i, t, d);
    if (d.metal) return this.reactMetal(x, y, i, t, d);
    return false;
  },

  // ---------- acids (HCl, H₂SO₄, HNO₃, HF, ...) ----------
  reactAcid(x, y, i) {
    const X = sub2Of(E_ACID, this.sub2[i]);
    const xs = EL[X].sym;
    const T = this.temp[i];
    if (T > (ACID_BOIL[xs] ?? 110) && rnd() < 0.05) { this.transform(i, E_STEAM); return true; }
    const j = this.randN4(x, y);
    if (j < 0) return false;
    const u = this.material(j);
    if (!u) return false;
    const e = EL[u];

    if (e.metal && e.e0 !== undefined) {
      // Metals above hydrogen in the activity series: M + acid → salt + H₂
      if (e.e0 < 0 && (!e.passive || xs === 'F')) {
        const rate = e.water ? 0.3 : e.acidSlow ? 0.004 : Math.min(0.08, 0.004 - e.e0 * 0.025);
        if (rnd() < rate) {
          this.saltOrSolution(i, u, X, oxFor(u, 'salt'));
          this.transform(j, E_HYDROGEN);
          const violent = e.water >= 0.1;
          this.temp[j] = violent ? 650 : this.temp[j] + 5;
          this.temp[i] += violent ? 100 : 10;
          return true;
        }
      } else if (xs === 'N' && e.e0 > 0 && e.e0 < 1.0) {
        // Nitric acid is an oxidising acid: Cu + 4HNO₃ → Cu(NO₃)₂ + 2NO₂ + 2H₂O
        if (rnd() < 0.02) {
          this.saltOrSolution(i, u, X, oxFor(u, 'salt'));
          this.transform(j, E_NO2);
          return true;
        }
      } else if (xs === 'S' && T > 150 && e.e0 > 0 && e.e0 < 1.0) {
        // Hot concentrated sulfuric acid: Cu + 2H₂SO₄ → CuSO₄ + SO₂ + 2H₂O
        if (rnd() < 0.02) {
          this.saltOrSolution(i, u, X, oxFor(u, 'salt'));
          this.transform(j, E_SO2);
          return true;
        }
      }
      return false;
    }

    switch (u) {
      case E_OXIDE: case E_RUST: case E_MGO: {
        // Basic oxide + acid → salt + water
        const M = oxideMetal(u, this.sub[j]);
        if (M && EL[M].metal && rnd() < 0.03) {
          this.saltOrSolution(i, M, X, this.ctype[j] || oxFor(M, 'oxide'));
          this.transform(j, E_WATER);
          return true;
        }
        break;
      }
      case E_HYDROXIDE:
        if (rnd() < 0.1) {
          const M = subOf(u, this.sub[j]);
          this.saltOrSolution(i, M, X, this.ctype[j] || oxFor(M, 'salt'));
          this.transform(j, E_WATER);
          this.temp[i] += 15;
          return true;
        }
        break;
      case E_LYE:
        // Neutralisation: NaOH + HCl → NaCl + H₂O, releasing heat
        if (rnd() < 0.2) {
          const M = subOf(u, this.sub[j]);
          this.saltOrSolution(i, M, X, oxFor(M, 'salt'));
          this.saltOrSolution(j, M, X, oxFor(M, 'salt'));
          this.temp[i] += 25;
          this.temp[j] += 25;
          return true;
        }
        break;
      case E_SALT:
        // Carbonate + acid → salt + water + CO₂
        if (EL[sub2Of(u, this.sub2[j])].sym === 'C' && rnd() < 0.2) {
          const M = subOf(u, this.sub[j]);
          this.transform(j, E_CO2);
          this.saltOrSolution(i, M, X, oxFor(M, 'salt'));
          return true;
        }
        break;
      case E_BAKINGSODA:
        if (rnd() < 0.2) {
          this.transform(j, E_CO2);
          this.saltOrSolution(i, E_SODIUM, X, 1);
          return true;
        }
        break;
      case E_SULFIDE:
        // FeS + 2HCl → FeCl₂ + H₂S
        if (rnd() < 0.05) {
          const M = subOf(u, this.sub[j]);
          this.transform(j, E_H2S);
          this.saltOrSolution(i, M, X, this.ctype[j] || oxFor(M, 'salt'));
          return true;
        }
        break;
      case E_GLASS: case E_SAND:
        // Only hydrofluoric acid attacks glass: SiO₂ + 4HF → SiF₄ + 2H₂O
        if (xs === 'F' && rnd() < 0.02) {
          this.setCompound(j, E_VAPOR, E_Si, E_F, E_SALT);
          this.transform(i, E_WATER);
          return true;
        }
        break;
      case E_WOOD: case E_PLANT:
        // Concentrated sulfuric acid dehydrates carbohydrates to carbon
        if (xs === 'S' && rnd() < 0.01) {
          this.transform(j, E_C);
          this.temp[i] += 60;
          return true;
        }
        break;
      case E_SALTWATER: {
        // Acid + salt solution can precipitate: BaCl₂ + H₂SO₄ → BaSO₄↓ + 2HCl
        const B = subOf(u, this.sub[j]), Y = sub2Of(u, this.sub2[j]);
        if (Y !== X && !soluble(B, X) && rnd() < 0.2) {
          this.setCompound(j, E_SALT, B, X, this.ctype[j]);
          this.setCompound(i, E_ACID, 0, Y);
          return true;
        }
        break;
      }
      case E_WATER:
        // Diluting concentrated sulfuric acid releases a lot of heat (once per particle)
        if (xs === 'S' && this.ctype[i] === 0) {
          this.ctype[i] = 1;
          this.temp[i] += 40;
          this.temp[j] += 40;
        }
        break;
    }
    return false;
  },

  // ---------- salt solutions: precipitation ----------
  reactSolution(x, y, i) {
    const j = this.randN4(x, y);
    if (j < 0) return false;
    const u = this.type[j];
    const A = subOf(E_SALTWATER, this.sub[i]), X = sub2Of(E_SALTWATER, this.sub2[i]);
    if (u === E_SALTWATER) {
      // Swap partners if that makes an insoluble salt: AgNO₃ + NaCl → AgCl↓ + NaNO₃
      const B = subOf(u, this.sub[j]), Y = sub2Of(u, this.sub2[j]);
      if (A === B || X === Y || rnd() > 0.2) return false;
      const oxA = this.ctype[i], oxB = this.ctype[j];
      if (!soluble(A, Y)) {
        this.setCompound(i, E_SALT, A, Y, oxA);
        this.setCompound(j, E_SALTWATER, B, X, oxB);
        return true;
      }
      if (!soluble(B, X)) {
        this.setCompound(j, E_SALT, B, X, oxB);
        this.setCompound(i, E_SALTWATER, A, Y, oxA);
        return true;
      }
    } else if (u === E_LYE) {
      // Insoluble hydroxides precipitate: CuSO₄ + 2NaOH → Cu(OH)₂↓ + Na₂SO₄
      const B = subOf(u, this.sub[j]);
      if (B !== A && !soluble(A, 'OH') && rnd() < 0.2) {
        this.setCompound(i, E_HYDROXIDE, A, 0, this.ctype[i]);
        this.setCompound(j, E_SALTWATER, B, X, 0);
        return true;
      }
    }
    return false;
  },

  // ---------- solid salts: dissolving, melting ice, carbonate decomposition ----------
  reactSalt(x, y, i) {
    const A = subOf(E_SALT, this.sub[i]), X = sub2Of(E_SALT, this.sub2[i]);
    if (EL[X].sym === 'C') {
      // CaCO₃ → CaO + CO₂ when heated
      const dt = CARBONATE_DECOMPOSE[EL[A].sym];
      if (dt !== undefined && this.temp[i] > dt && rnd() < 0.02) {
        this.setCompound(i, E_OXIDE, A);
        this.emit(x, y, E_CO2);
        return true;
      }
    }
    const j = this.randN4(x, y);
    if (j < 0) return false;
    const u = this.type[j];
    if (!soluble(A, X)) return false;
    const ox = this.ctype[i];
    if (u === E_WATER && rnd() < 0.03) {
      // Salt and water in equal parts make a saturated solution.
      this.setCompound(j, E_SALTWATER, A, X, ox);
      this.setCompound(i, E_SALTWATER, A, X, ox);
      return true;
    }
    if ((u === E_ICE || u === E_SNOW) && this.temp[j] > -21 && rnd() < 0.01) {
      // Freezing-point depression: salt melts ice, and the brine gets colder.
      this.setCompound(j, E_SALTWATER, A, X, ox);
      this.setCompound(i, E_SALTWATER, A, X, ox);
      this.temp[i] -= 8;
      this.temp[j] -= 8;
      return true;
    }
    return false;
  },

  // 2NaHCO₃ → Na₂CO₃ + H₂O + CO₂ above ~200 °C (baking powder rising)
  reactBakingSoda(x, y, i) {
    if (this.temp[i] > 200 && rnd() < 0.02) {
      this.setCompound(i, E_SALT, E_SODIUM, E_C);
      this.emit(x, y, rnd() < 0.5 ? E_CO2 : E_STEAM);
      return true;
    }
    return false;
  },

  // ---------- oxides ----------
  reactOxide(x, y, i, t) {
    const M = oxideMetal(t, this.sub[i]);
    if (!M) return false;
    const ms = EL[M].sym;
    // Noble-metal oxides fall apart when heated: 2HgO → 2Hg + O₂
    const dt = OXIDE_DECOMPOSE[ms];
    if (dt !== undefined && this.temp[i] > dt && rnd() < 0.02) {
      this.transform(i, M);
      this.emit(x, y, E_OXYGEN);
      return true;
    }
    if (!BASIC_OXIDE.has(ms)) return false;
    // Quicklime + water → slaked lime, very exothermic: CaO + H₂O → Ca(OH)₂
    const j = this.randN4(x, y);
    if (j >= 0 && this.type[j] === E_WATER && rnd() < 0.05) {
      this.setCompound(i, E_LYE, M);
      this.setCompound(j, E_LYE, M);
      const heat = ms === 'Ca' ? 100 : 60;
      this.temp[i] += heat;
      this.temp[j] += heat;
      return true;
    }
    return false;
  },

  // Cu(OH)₂ → CuO + H₂O when heated
  reactHydroxide(x, y, i) {
    const M = subOf(E_HYDROXIDE, this.sub[i]);
    const dt = HYDROXIDE_DECOMPOSE[EL[M].sym];
    if (dt !== undefined && this.temp[i] > dt && rnd() < 0.02) {
      this.setCompound(i, E_OXIDE, M);
      this.emit(x, y, E_STEAM);
      return true;
    }
    return false;
  },

  // Gases and oxides that make acids in water.
  reactAnhydride(x, y, i, t) {
    const j = this.randN4(x, y);
    if (j < 0 || this.type[j] !== E_WATER) return false;
    switch (t) {
      case E_HXGAS: // HCl(g) dissolves very readily
        if (rnd() < 0.3) { this.setCompound(j, E_ACID, 0, sub2Of(t, this.sub2[i])); this.remove(i); return true; }
        break;
      case E_SO2: // SO₂ + H₂O (+ O₂ from air) → H₂SO₄: acid rain
        if (rnd() < 0.002) { this.setCompound(j, E_ACID, 0, E_S); this.remove(i); return true; }
        break;
      case E_NO2: // 3NO₂ + H₂O → 2HNO₃ + NO
        if (rnd() < 0.02) { this.setCompound(j, E_ACID, 0, E_N); this.remove(i); return true; }
        break;
      case E_P4O10: // P₄O₁₀ + 6H₂O → 4H₃PO₄, violently
        if (rnd() < 0.2) {
          this.setCompound(i, E_ACID, 0, E_P);
          this.setCompound(j, E_ACID, 0, E_P);
          this.temp[i] += 150;
          this.temp[j] += 150;
          return true;
        }
        break;
    }
    return false;
  },

  // Smelting: hot carbon (or hydrogen) strips oxygen from metal ores.
  //   2Fe₂O₃ + 3C → 4Fe + 3CO₂      CuO + H₂ → Cu + H₂O
  reactReducer(x, y, i, reducible, minT, product) {
    const j = this.randN4(x, y);
    if (j < 0) return false;
    const u = this.type[j];
    if (!isOxide(u)) return false;
    const M = oxideMetal(u, this.sub[j]);
    if (!reducible.has(EL[M].sym)) return false;
    if (Math.max(this.temp[i], this.temp[j]) < minT || rnd() > 0.05) return false;
    this.transform(j, M);
    this.transform(i, product);
    return true;
  },

  // ---------- halogens: F₂, Cl₂, Br₂, I₂ ----------
  reactHalogen(x, y, i, X, d) {
    const xr = d.halogen;
    const j = this.randN4(x, y);
    if (j < 0) return false;
    const u = this.material(j);
    if (!u) return false;
    const e = EL[u];
    const hot = Math.max(this.temp[i], this.temp[j]);

    if (e.metal) {
      // Metal + halogen → metal halide (2Na + Cl₂ → 2NaCl). Noble metals only react with fluorine.
      if (e.e0 !== undefined && e.e0 > 1.0 && xr < 4) return false;
      if (rnd() < HALOGEN_RATE[xr] * (e.e0 < -1.5 ? 2 : 1)) {
        this.setCompound(j, E_SALT, u, X, oxFor(u, 'halide'));
        this.remove(i);
        this.temp[j] += 30 * xr + (e.chem === 'alkali' ? 300 : 0);
        return true;
      }
      return false;
    }

    switch (u) {
      case E_HYDROGEN:
        // H₂ + F₂ explodes even when cold; H₂ + Cl₂ needs heat or a spark; Br₂ needs more heat.
        if (xr >= 4 || (xr === 3 && (hot > 250 || this.spark[j])) || (xr === 2 && hot > 300)) {
          this.setCompound(i, E_HXGAS, 0, X);
          this.setCompound(j, E_HXGAS, 0, X);
          this.temp[i] = this.temp[j] = 300 + 250 * xr;
          return true;
        }
        break;
      case E_WATER:
        if (xr === 4 && rnd() < 0.3) { // 2F₂ + 2H₂O → 4HF + O₂
          this.setCompound(j, E_ACID, 0, X);
          this.transform(i, E_OXYGEN);
          this.temp[j] += 100;
          return true;
        }
        if (xr === 3 && rnd() < 0.003) { // Cl₂ + H₂O → HCl + HOCl (slowly)
          this.setCompound(j, E_ACID, 0, X);
          this.remove(i);
          return true;
        }
        break;
      case E_SALTWATER: case E_SALT: {
        // A more reactive halogen displaces a less reactive one: Cl₂ + 2KI → 2KCl + I₂
        const Y = sub2Of(u, this.sub2[j]);
        const yr = EL[Y].halogen;
        if (yr !== undefined && yr < xr && rnd() < 0.05) {
          this.sub2[j] = X;
          this.transform(i, Y);
          return true;
        }
        break;
      }
    }

    if (xr === 4) {
      // Fluorine attacks almost everything.
      if ((u === E_GLASS || u === E_SAND) && rnd() < 0.05) { // SiO₂ + 2F₂ → SiF₄ + O₂
        this.setCompound(j, E_VAPOR, E_Si, X, E_SALT);
        this.transform(i, E_OXYGEN);
        return true;
      }
      if (ORGANIC.has(u)) { this.ignite(j, 3000); return false; }
      if (FLUORINATABLE.has(u) && rnd() < 0.2) { // S + 3F₂ → SF₆, C + 2F₂ → CF₄, ...
        this.setCompound(j, E_SALT, u, X, oxFor(u, 'halide'));
        this.remove(i);
        this.temp[j] += 300;
        return true;
      }
      if (u === E_Xe && hot > 250 && rnd() < 0.05) { // Xe + F₂ → XeF₂ (a noble-gas compound!)
        this.setCompound(j, E_SALT, u, X, 2);
        this.remove(i);
        return true;
      }
    } else if (xr === 3 && (u === E_P || (u === E_Si && hot > 300)) && rnd() < 0.05) {
      // 2P + 3Cl₂ → 2PCl₃ ; Si + 2Cl₂ → SiCl₄
      this.setCompound(j, E_SALT, u, X, oxFor(u, 'halide'));
      this.remove(i);
      this.temp[j] += 150;
      return true;
    }
    return false;
  },

  // ---------- metals ----------
  reactMetal(x, y, i, M, e) {
    const j = this.randN4(x, y);
    if (j < 0) return false;
    const u = this.type[j];
    if (!u) return false;

    if (isWaterLike(u)) {
      // Reactive metals + water → hydroxide + H₂ (2Na + 2H₂O → 2NaOH + H₂)
      const r = e.water || (e.hotWater && this.temp[j] > 70 ? e.hotWater : 0);
      if (r && rnd() < r) {
        if (soluble(M, 'OH')) this.setCompound(j, E_LYE, M);
        else this.setCompound(j, E_HYDROXIDE, M, 0, oxFor(M, 'salt'));
        const heat = e.waterHeat ?? 60;
        this.transform(i, E_HYDROGEN);
        this.temp[i] = Math.max(this.temp[i], heat);
        this.temp[j] += heat * 0.2;
        if (e.explodesInWater) this.explode(x, y, { explosive: e.explodesInWater, products: [E_HYDROGEN, E_STEAM] });
        return true;
      }
      // Iron rusts in water, about five times faster in brine.
      if (M === E_METAL && ((u === E_WATER && rnd() < 0.0003) || (u === E_SALTWATER && rnd() < 0.0015))) {
        this.transform(i, E_RUST);
        return true;
      }
    }

    if (u === E_SALTWATER && e.e0 !== undefined && !e.water) {
      // A more reactive metal displaces a less reactive one from solution, which
      // plates out in its place: Fe + CuSO₄ → FeSO₄ + Cu ; Cu + 2AgNO₃ → Cu(NO₃)₂ + 2Ag
      const N = subOf(u, this.sub[j]);
      const en = EL[N];
      if (N !== M && en.e0 !== undefined && e.e0 < en.e0 - 0.1 && rnd() < 0.01) {
        const X = sub2Of(u, this.sub2[j]);
        this.transform(i, N);
        this.saltOrSolution(j, M, X, oxFor(M, 'salt'));
        return true;
      }
      return false;
    }

    // Fe + S → FeS once started by heat; strongly exothermic.
    if (u === E_S && Math.max(this.temp[i], this.temp[j]) > 250 && rnd() < 0.1) {
      this.setCompound(i, E_SULFIDE, M, 0, oxFor(M, 'salt'));
      this.remove(j);
      this.temp[i] += 400;
      return true;
    }

    // Aluminothermy (the thermite reaction, generalised): 2Al + Fe₂O₃ → Al₂O₃ + 2Fe
    if (M === E_Al && isOxide(u) && Math.max(this.temp[i], this.temp[j]) > 1500 && rnd() < 0.2) {
      const N = oxideMetal(u, this.sub[j]);
      if (N && EL[N].e0 !== undefined && EL[N].e0 > e.e0) {
        this.transform(j, N);
        this.setCompound(i, E_OXIDE, E_Al);
        this.temp[i] = this.temp[j] = 2500;
        return true;
      }
    }
    return false;
  },

  // ---------- electrolysis (a spark through a salt solution) ----------
  //   2NaCl + 2H₂O → 2NaOH + H₂ + Cl₂     CuCl₂ → Cu + Cl₂     2H₂O → 2H₂ + O₂
  electrolyze(x, y, i) {
    if (rnd() > 0.05) return;
    const A = subOf(E_SALTWATER, this.sub[i]), X = sub2Of(E_SALTWATER, this.sub2[i]);
    const halide = EL[X].halogen !== undefined;
    if ((EL[A].e0 ?? 0) < -1.6) {
      // Active metal stays in solution; water gives up hydrogen.
      if (halide) {
        this.transform(i, rnd() < 0.5 ? E_HYDROGEN : X);
        const j = this.randN4(x, y);
        if (j >= 0 && this.type[j] === E_SALTWATER && rnd() < 0.5) this.setCompound(j, E_LYE, A);
      } else {
        this.transform(i, rnd() < 2 / 3 ? E_HYDROGEN : E_OXYGEN);
      }
    } else if (halide) {
      this.transform(i, rnd() < 0.5 ? A : X); // metal plates out, halogen bubbles off
    } else if (rnd() < 0.5) {
      this.transform(i, A);
    } else {
      this.setCompound(i, E_ACID, 0, X);
      this.emit(x, y, E_OXYGEN);
    }
  },
};
