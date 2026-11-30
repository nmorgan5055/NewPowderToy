// Chemical reactions with real kinetics, stoichiometry and energy.
//
// A reaction happens across the face shared by two touching particles (1 cm²).
// Each rule has a surface rate in mol of charge ("equivalents") per cm² per
// second at 22 °C, scaled with temperature by the Arrhenius law. Every particle
// has a `prog` (fraction used up); a particle turns into its product only once
// all of it has reacted, so 1 cm³ of zinc really needs ~18 cm³ of concentrated
// hydrochloric acid, and a single 1 cm³ bubble of chlorine only converts a
// sliver of a sodium lump. Heat released is the real reaction enthalpy.
//
// Solid products that amount to less than a whole particle appear with a
// probability equal to their volume fraction, so mass is conserved on average.

import { ELEMENTS as EL, E, ST, STATE, DENSITY } from './elements.js';
import {
  subOf, sub2Of, oxFor, oxideMetal, soluble, chargeEq, molarMass, GAS_MOL, ACID_CONC, ACID_PROTONS,
  solutionConc, baseConc, elementMoles, elementVolume,
} from './chem.js';
import {
  OXIDE_DECOMPOSE, CARBONATE_DECOMPOSE, HYDROXIDE_DECOMPOSE, REDUCIBLE_BY_CARBON, REDUCIBLE_BY_HYDROGEN,
} from './periodic.js';

const {
  ACID: E_ACID, Al: E_Al, BAKINGSODA: E_BAKINGSODA, C: E_C, CO2: E_CO2, F: E_F, GLASS: E_GLASS, HXGAS: E_HXGAS,
  HYDROGEN: E_HYDROGEN, HYDROXIDE: E_HYDROXIDE, H2S: E_H2S, ICE: E_ICE, LYE: E_LYE, METAL: E_METAL, METHANE: E_METHANE,
  MGO: E_MGO, NO2: E_NO2, OIL: E_OIL, OXIDE: E_OXIDE, OXYGEN: E_OXYGEN, P: E_P, P4O10: E_P4O10, PLANT: E_PLANT,
  RUST: E_RUST, S: E_S, SALT: E_SALT, SALTWATER: E_SALTWATER, SAND: E_SAND, Si: E_Si, SNOW: E_SNOW, SO2: E_SO2,
  STEAM: E_STEAM, SULFIDE: E_SULFIDE, VAPOR: E_VAPOR, WATER: E_WATER, WOOD: E_WOOD, Xe: E_Xe, CO2: E_CO2b,
  B: E_B, Se: E_Se, Te: E_Te, As: E_As,
} = E;

const rnd = Math.random;
const FARADAY = 96485;
const R_GAS = 8.314;
const DONE = 0.9999;
const isWaterLike = (t) => t === E_WATER || t === E_SALTWATER || t === E_LYE;
const isOxide = (t) => t === E_OXIDE || t === E_RUST || t === E_MGO;
const ORGANIC = new Set([E_WOOD, E_PLANT, E_OIL, E_METHANE, E_C]);
const FLUORINATABLE = new Set([E_S, E_P, E_C, E_Si, E_B, E_Se, E_Te, E_As]);
const BASIC_OXIDE = new Set(['Li', 'Na', 'K', 'Rb', 'Cs', 'Fr', 'Ca', 'Sr', 'Ba', 'Ra']);
// Halogen standard potentials (V) and H–X formation enthalpies (J/mol HX), by `halogen` rank.
const HALOGEN_E0 = [0.3, 0.54, 1.07, 1.36, 2.87];
const HX_DH = [20e3, 26e3, 36e3, 92e3, 273e3];
// Acid strength factor on reaction rates (weak acids react slowly).
const ACID_STRENGTH = { C: 0.01, F: 0.3, P: 0.3 };
const WATER_MOL = 0.0555; // mol H₂O per cm³

// Arrhenius factor relative to a reference temperature (°C). Capped at 100×:
// beyond that, real reactions are limited by how fast reactants reach the
// surface (mass transport), not by the chemistry.
const arr = (T, Ea, Tref = 22) => Math.min(100, Math.exp((-Ea / R_GAS) * (1 / (T + 273.15) - 1 / (Tref + 273.15))));

// Charge equivalents of metal in one particle of an oxide-like species.
function oxideEq(t, sub, ox) {
  if (t === E_RUST) return (5.24 / 159.7) * 6;
  if (t === E_MGO) return (3.58 / 40.3) * 2;
  return chargeEq(t, sub, 0, ox);
}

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

  // Advance a reaction across the face between particles i and j.
  //   eqI, eqJ  equivalents contained in a whole particle of each
  //   flux      equivalents per cm² per second
  // Returns the equivalents that reacted this step.
  pairReact(i, j, eqI, eqJ, flux) {
    // ×4: a given face is examined on one step in four (one random neighbour per step).
    const amt = Math.min(flux * 4 * this.dt, eqI * (1 - this.prog[i]), eqJ * (1 - this.prog[j]));
    if (!(amt > 0)) return 0;
    this.prog[i] += amt / eqI;
    this.prog[j] += amt / eqJ;
    return amt;
  },

  // A reaction inside one particle (decomposition): rate k per second.
  selfReact(i, k) {
    const f = Math.min(k * this.dt, 1 - this.prog[i]);
    this.prog[i] += f;
    return f;
  },

  react(x, y, i, t, d) {
    if (d.generic) {
      // Molten or vaporised material reacts as what it is made of.
      const m = this.ctype[i];
      if (!m) return false;
      const md = EL[m];
      if (md.flammable && this.temp[i] > md.ignite && this.hasAir(x, y)) {
        this.life[i] = 0;
        if (t === E_VAPOR || rnd() < -Math.expm1(-this.dt / md.burn[0])) {
          this.becomeProduct(i, md.burnsInto, m); // metal vapour / molten sodium burns in air
          return true;
        }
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
      case E_C: return this.reactReducer(x, y, i, t);
      case E_HYDROGEN: return this.reactReducer(x, y, i, t);
      case E_PLANT: return this.reactPlant(x, y, i);
    }
    if (d.halogen !== undefined) return this.reactHalogen(x, y, i, t, d);
    if (d.metal) return this.reactMetal(x, y, i, t, d);
    return false;
  },

  // ---------- acids ----------
  reactAcid(x, y, i) {
    const X = sub2Of(E_ACID, this.sub2[i]);
    const xs = EL[X].sym;
    const eqA = ((ACID_CONC[xs] ?? 10) / 1000) * (ACID_PROTONS[xs] ?? 1); // mol H⁺ in 1 cm³
    const strength = ACID_STRENGTH[xs] ?? 1;
    const j = this.randN4(x, y);
    if (j < 0) return false;
    const u = this.material(j);
    if (!u) return false;
    const e = EL[u];
    const T = Math.max(this.temp[i], this.temp[j]);
    const jx = j % this.w, jy = (j / this.w) | 0;

    if (e.metal && e.e0 !== undefined) {
      const n = oxFor(u, 'salt');
      const eqM = elementMoles(u) * n;
      if (e.e0 < 0 && (!e.passive || xs === 'F')) {
        // M + n H⁺ → Mⁿ⁺ + n/2 H₂. Rate follows the activity series: Mg fizzes in
        // seconds, zinc takes tens of minutes, iron hours.
        let flux = e.waterFlux ? 0.01 : 1.3e-5 * 10 ** (-1.08 * (e.e0 + 0.76));
        if (e.acidSlow) flux *= 0.1;
        const amt = this.pairReact(i, j, eqA, eqM, flux * strength * arr(T, 40e3));
        if (!amt) return false;
        this.releaseHeat(jx, jy, amt * FARADAY * -e.e0);
        this.emitGas(jx, jy, E_HYDROGEN, amt / 2);
        return this.finishAcidMetal(i, j, u, X, n, E_HYDROGEN);
      }
      if (xs === 'N' && e.e0 > 0 && e.e0 < 1.0) {
        // Nitric acid oxidises copper, silver, mercury: Cu + 4HNO₃ → Cu(NO₃)₂ + 2NO₂ + 2H₂O
        const amt = this.pairReact(i, j, eqA / 2, eqM, 1e-4 * arr(T, 40e3));
        if (!amt) return false;
        this.releaseHeat(jx, jy, amt * FARADAY * (0.8 - e.e0));
        this.emitGas(jx, jy, E_NO2, amt);
        return this.finishAcidMetal(i, j, u, X, n, E_NO2);
      }
      if (xs === 'S' && T > 150 && e.e0 > 0 && e.e0 < 1.0) {
        // Hot concentrated sulfuric acid: Cu + 2H₂SO₄ → CuSO₄ + SO₂ + 2H₂O
        const amt = this.pairReact(i, j, eqA / 2, eqM, 1e-5 * arr(T, 60e3, 150));
        if (!amt) return false;
        this.emitGas(jx, jy, E_SO2, amt / 2);
        return this.finishAcidMetal(i, j, u, X, n, E_SO2);
      }
      return false;
    }

    switch (u) {
      case E_OXIDE: case E_RUST: case E_MGO: {
        // Basic oxide + acid → salt + water. Rust dissolves only slowly.
        const M = oxideMetal(u, this.sub[j]);
        if (!M || !EL[M].metal) return false;
        const ox = this.ctype[j] || oxFor(M, 'oxide');
        const base = u === E_RUST ? 1e-7 : u === E_MGO ? 1e-5 : BASIC_OXIDE.has(EL[M].sym) ? 1e-3 : 1e-5;
        const amt = this.pairReact(i, j, eqA, oxideEq(u, this.sub[j], ox), base * strength * arr(T, 50e3));
        if (!amt) return false;
        this.releaseHeat(x, y, amt * (u === E_RUST ? 20e3 : 40e3));
        let changed = false;
        if (this.prog[i] >= DONE) { this.saltOrSolution(i, M, X, ox); changed = true; }
        if (this.prog[j] >= DONE) { this.transform(j, E_WATER); changed = true; }
        return changed;
      }
      case E_HYDROXIDE: {
        const M = subOf(u, this.sub[j]);
        const ox = this.ctype[j] || oxFor(M, 'salt');
        const amt = this.pairReact(i, j, eqA, chargeEq(u, this.sub[j], 0, ox), 1e-2 * strength);
        if (!amt) return false;
        this.releaseHeat(x, y, amt * 57e3);
        let changed = false;
        if (this.prog[i] >= DONE) { this.saltOrSolution(i, M, X, ox); changed = true; }
        if (this.prog[j] >= DONE) { this.transform(j, E_WATER); changed = true; }
        return changed;
      }
      case E_LYE: {
        // Neutralisation, H⁺ + OH⁻ → H₂O, 57 kJ/mol: as fast as the liquids mix.
        const M = subOf(u, this.sub[j]);
        const n = oxFor(M, 'salt');
        const amt = this.pairReact(i, j, eqA, (baseConc(M) / 1000) * n, 1);
        if (!amt) return false;
        this.releaseHeat(x, y, amt * 57e3);
        let changed = false;
        if (this.prog[i] >= DONE) { this.saltOrSolution(i, M, X, n); changed = true; }
        if (this.prog[j] >= DONE) { this.saltOrSolution(j, M, X, n); changed = true; }
        return changed;
      }
      case E_SALT: {
        if (EL[sub2Of(u, this.sub2[j])].sym !== 'C') return false;
        // Carbonate + acid → salt + water + CO₂ (fizzing)
        const M = subOf(u, this.sub[j]);
        const amt = this.pairReact(i, j, eqA, chargeEq(u, this.sub[j], this.sub2[j]), 1e-3 * strength);
        if (!amt) return false;
        this.releaseHeat(x, y, amt * 7e3);
        this.emitGas(jx, jy, E_CO2, amt / 2);
        let changed = false;
        if (this.prog[i] >= DONE) { this.saltOrSolution(i, M, X, 0); changed = true; }
        if (this.prog[j] >= DONE) { this.transform(j, E_CO2); changed = true; }
        return changed;
      }
      case E_BAKINGSODA: {
        // NaHCO₃ + HCl → NaCl + H₂O + CO₂, slightly endothermic (it gets colder)
        const amt = this.pairReact(i, j, eqA, 2.2 / 84.0, 5e-3 * strength);
        if (!amt) return false;
        this.releaseHeat(x, y, -amt * 12e3);
        this.emitGas(jx, jy, E_CO2, amt);
        let changed = false;
        if (this.prog[i] >= DONE) { this.saltOrSolution(i, E.SODIUM, X, 1); changed = true; }
        if (this.prog[j] >= DONE) { this.transform(j, E_CO2); changed = true; }
        return changed;
      }
      case E_SULFIDE: {
        // FeS + 2HCl → FeCl₂ + H₂S
        const M = subOf(u, this.sub[j]);
        const amt = this.pairReact(i, j, eqA, chargeEq(u, this.sub[j], 0, this.ctype[j]), 1e-4 * strength);
        if (!amt) return false;
        this.emitGas(jx, jy, E_H2S, amt / 2);
        let changed = false;
        if (this.prog[i] >= DONE) { this.saltOrSolution(i, M, X, this.ctype[j]); changed = true; }
        if (this.prog[j] >= DONE) { this.transform(j, E_H2S); changed = true; }
        return changed;
      }
      case E_GLASS: case E_SAND: {
        // Only hydrofluoric acid attacks glass: SiO₂ + 4HF → SiF₄ + 2H₂O (about 1 µm/s)
        if (xs !== 'F') return false;
        const amt = this.pairReact(i, j, eqA, (2.2 / 60.1) * 4, 1.5e-5 * arr(T, 30e3));
        if (!amt) return false;
        this.emitGas(jx, jy, E_VAPOR, amt / 4, E_Si, E_F, E_SALT);
        let changed = false;
        if (this.prog[i] >= DONE) { this.transform(i, E_WATER); changed = true; }
        if (this.prog[j] >= DONE) { this.remove(j); changed = true; }
        return changed;
      }
      case E_WOOD: case E_PLANT: {
        // Concentrated sulfuric acid dehydrates carbohydrates, leaving carbon:
        // C₆H₁₀O₅ → 6C + 5H₂O
        if (xs !== 'S') return false;
        const amt = this.pairReact(i, j, 1e9, (0.6 / 162) * 5, 1e-4 * arr(T, 40e3));
        if (!amt) return false;
        this.releaseHeat(x, y, amt * 20e3);
        if (this.prog[j] >= DONE) { this.transform(j, E_C); return true; }
        return false;
      }
      case E_SALTWATER: {
        // Acid + salt solution can precipitate: BaCl₂ + H₂SO₄ → BaSO₄↓ + 2HCl
        const B = subOf(u, this.sub[j]), Y = sub2Of(u, this.sub2[j]);
        if (Y === X || soluble(B, X)) return false;
        const nB = this.sub[j] ? this.ctype[j] || oxFor(B, 'salt') : 1;
        const eqS = (solutionConc(B, Y) / 1000) * nB;
        const amt = this.pairReact(i, j, eqA, eqS, 1);
        if (!amt) return false;
        let changed = false;
        if (this.prog[j] >= DONE) {
          const vol = (eqS / nB) * molarMass(E_SALT, B, X) / DENSITY[E_SALT];
          if (rnd() < vol) this.setCompound(j, E_SALT, B, X, nB);
          else this.setCompound(j, E_ACID, 0, Y);
          changed = true;
        }
        if (this.prog[i] >= DONE) { this.setCompound(i, E_ACID, 0, Y); changed = true; }
        return changed;
      }
      case E_WATER:
        // Diluting concentrated sulfuric acid releases ~90 kJ/mol (once per particle).
        if (xs === 'S' && this.ctype[i] === 0) {
          this.ctype[i] = 1;
          this.releaseHeat(x, y, eqA / 2 * 90e3);
        }
        return false;
    }
    return false;
  },

  // Shared ending for acid + metal: used-up acid becomes the metal salt solution,
  // a fully dissolved metal particle becomes a gas bubble.
  finishAcidMetal(i, j, M, X, n, gas) {
    let changed = false;
    if (this.prog[i] >= DONE) { this.saltOrSolution(i, M, X, n); changed = true; }
    if (this.prog[j] >= DONE) { this.transform(j, gas); changed = true; }
    return changed;
  },

  // ---------- salt solutions: precipitation ----------
  reactSolution(x, y, i) {
    const j = this.randN4(x, y);
    if (j < 0) return false;
    const u = this.type[j];
    if (u !== E_SALTWATER && u !== E_LYE) return false;
    const A = subOf(E_SALTWATER, this.sub[i]), X = sub2Of(E_SALTWATER, this.sub2[i]);
    const nA = this.ctype[i] || oxFor(A, 'salt');
    const eqI = (solutionConc(A, X) / 1000) * nA;
    if (u === E_SALTWATER) {
      // Swap partners where that makes an insoluble salt: AgNO₃ + NaCl → AgCl↓ + NaNO₃
      const B = subOf(u, this.sub[j]), Y = sub2Of(u, this.sub2[j]);
      if (A === B || X === Y) return false;
      const nB = this.ctype[j] || oxFor(B, 'salt');
      let P, Pn, other, otherAn, otherN;
      if (!soluble(A, Y)) { P = A; Pn = nA; other = B; otherAn = X; otherN = nB; }
      else if (!soluble(B, X)) { P = B; Pn = nB; other = A; otherAn = Y; otherN = nA; }
      else return false;
      const eqJ = (solutionConc(B, Y) / 1000) * nB;
      const amt = this.pairReact(i, j, eqI, eqJ, 1);
      if (!amt) return false;
      const precipAn = P === A ? Y : X;
      let changed = false;
      for (const k of [i, j]) {
        if (this.prog[k] < DONE) continue;
        const vol = ((k === i ? eqI : eqJ) / Pn) * molarMass(E_SALT, P, precipAn) / DENSITY[E_SALT];
        if (rnd() < vol) this.setCompound(k, E_SALT, P, precipAn, Pn);
        else this.setCompound(k, E_SALTWATER, other, otherAn, otherN);
        changed = true;
      }
      return changed;
    }
    // Insoluble hydroxides precipitate: CuSO₄ + 2NaOH → Cu(OH)₂↓ + Na₂SO₄
    const B = subOf(u, this.sub[j]);
    if (B === A || soluble(A, 'OH')) return false;
    const eqJ = (baseConc(B) / 1000) * oxFor(B, 'salt');
    const amt = this.pairReact(i, j, eqI, eqJ, 1);
    if (!amt) return false;
    let changed = false;
    for (const k of [i, j]) {
      if (this.prog[k] < DONE) continue;
      const vol = ((k === i ? eqI : eqJ) / nA) * molarMass(E_HYDROXIDE, A, 0) / DENSITY[E_HYDROXIDE];
      if (rnd() < vol) this.setCompound(k, E_HYDROXIDE, A, 0, nA);
      else this.setCompound(k, E_SALTWATER, B, X, 0);
      changed = true;
    }
    return changed;
  },

  // ---------- solid salts: dissolving, melting ice, carbonate decomposition ----------
  reactSalt(x, y, i) {
    const A = subOf(E_SALT, this.sub[i]), X = sub2Of(E_SALT, this.sub2[i]);
    const T = this.temp[i];
    if (EL[X].sym === 'C') {
      // CaCO₃ → CaO + CO₂ above ~825 °C, faster the hotter it is (endothermic, 178 kJ/mol)
      const td = CARBONATE_DECOMPOSE[EL[A].sym];
      if (td !== undefined && T > td) {
        const mol = chargeEq(E_SALT, this.sub[i], this.sub2[i]) / 2;
        const f = this.selfReact(i, Math.min(10, Math.exp((T - td) / 100) / 1800));
        this.releaseHeat(x, y, -f * mol * 178e3);
        this.emitGas(x, y, E_CO2, f * mol);
        if (this.prog[i] >= DONE) { this.setCompound(i, E_OXIDE, A); return true; }
        return false;
      }
    }
    if (!soluble(A, X)) return false;
    const j = this.randN4(x, y);
    if (j < 0) return false;
    const u = this.type[j];
    const ox = this.ctype[i];
    const salt = chargeEq(E_SALT, this.sub[i], this.sub2[i], ox);
    if (u === E_WATER) {
      // Dissolving: 1 cm³ of salt saturates about 6 cm³ of water, over minutes.
      const amt = this.pairReact(i, j, salt, 6e-3, 1.5e-4);
      if (!amt) return false;
      this.releaseHeat(x, y, -amt * 4e3);
      let changed = false;
      if (this.prog[j] >= DONE) { this.setCompound(j, E_SALTWATER, A, X, ox); changed = true; }
      if (this.prog[i] >= DONE) { this.setCompound(i, E_SALTWATER, A, X, ox); changed = true; }
      return changed;
    }
    if ((u === E_ICE || u === E_SNOW) && this.temp[j] > -21) {
      // Freezing-point depression: salt melts ice, absorbing its latent heat (6 kJ/mol),
      // so the brine gets colder, down to the −21 °C eutectic.
      const amt = this.pairReact(i, j, salt * 9, DENSITY[u] / 18, 5e-5);
      if (!amt) return false;
      this.releaseHeat(x, y, -amt * 6.01e3);
      let changed = false;
      if (this.prog[j] >= DONE) { this.setCompound(j, E_SALTWATER, A, X, ox); changed = true; }
      if (this.prog[i] >= DONE) { this.setCompound(i, E_SALTWATER, A, X, ox); changed = true; }
      return changed;
    }
    return false;
  },

  // 2NaHCO₃ → Na₂CO₃ + H₂O + CO₂ from ~80 °C, quickly above 200 °C
  reactBakingSoda(x, y, i) {
    const T = this.temp[i];
    if (T < 80) return false;
    const mol = 2.2 / 84.0;
    const f = this.selfReact(i, Math.min(10, Math.exp((T - 80) / 40) / 600));
    this.releaseHeat(x, y, -f * mol * 42.5e3);
    this.emitGas(x, y, E_CO2, (f * mol) / 2);
    this.emitGas(x, y, E_STEAM, (f * mol) / 2);
    if (this.prog[i] >= DONE) { this.setCompound(i, E_SALT, E.SODIUM, E_C); return true; }
    return false;
  },

  // ---------- oxides ----------
  reactOxide(x, y, i, t) {
    const M = oxideMetal(t, this.sub[i]);
    if (!M) return false;
    const ms = EL[M].sym;
    const T = this.temp[i];
    const ox = this.ctype[i] || oxFor(M, 'oxide');
    // Noble-metal oxides fall apart when heated: 2HgO → 2Hg + O₂ (endothermic)
    const td = OXIDE_DECOMPOSE[ms];
    if (td !== undefined && T > td) {
      const eq = oxideEq(t, this.sub[i], ox);
      const f = this.selfReact(i, Math.min(10, Math.exp((T - td) / 50) / 60));
      this.releaseHeat(x, y, -f * (eq / 2) * 91e3);
      this.emitGas(x, y, E_OXYGEN, (f * eq) / 4);
      if (this.prog[i] >= DONE) { this.transform(i, M); return true; }
      return false;
    }
    if (!BASIC_OXIDE.has(ms)) return false;
    // Quicklime + water → slaked lime, very exothermic: CaO + H₂O → Ca(OH)₂ (65 kJ/mol)
    const j = this.randN4(x, y);
    if (j < 0 || this.type[j] !== E_WATER) return false;
    const eq = oxideEq(t, this.sub[i], ox) / 2; // mol of O²⁻
    const amt = this.pairReact(i, j, eq, WATER_MOL, 1e-3 * arr(T, 30e3));
    if (!amt) return false;
    this.releaseHeat(x, y, amt * 65e3);
    let changed = false;
    const prod = soluble(M, 'OH') ? E_LYE : E_HYDROXIDE;
    if (this.prog[i] >= DONE) { this.setCompound(i, prod, M); changed = true; }
    if (this.prog[j] >= DONE) { this.setCompound(j, prod, M); changed = true; }
    return changed;
  },

  // Cu(OH)₂ → CuO + H₂O when heated. Soluble hydroxides (NaOH, KOH) dissolve.
  reactHydroxide(x, y, i) {
    const M = subOf(E_HYDROXIDE, this.sub[i]);
    const T = this.temp[i];
    if (soluble(M, 'OH')) {
      const j = this.randN4(x, y);
      if (j < 0 || this.type[j] !== E_WATER) return false;
      // Dissolving NaOH is strongly exothermic (44 kJ/mol).
      const amt = this.pairReact(i, j, chargeEq(E_HYDROXIDE, this.sub[i], 0, this.ctype[i]), 0.01, 1e-3);
      if (!amt) return false;
      this.releaseHeat(x, y, amt * 44e3);
      let changed = false;
      if (this.prog[i] >= DONE) { this.setCompound(i, E_LYE, M); changed = true; }
      if (this.prog[j] >= DONE) { this.setCompound(j, E_LYE, M); changed = true; }
      return changed;
    }
    const td = HYDROXIDE_DECOMPOSE[EL[M].sym];
    if (td === undefined || T < td) return false;
    const eq = chargeEq(E_HYDROXIDE, this.sub[i], 0, this.ctype[i]);
    const f = this.selfReact(i, Math.min(10, Math.exp((T - td) / 50) / 60));
    this.emitGas(x, y, E_STEAM, (f * eq) / 2);
    if (this.prog[i] >= DONE) { this.setCompound(i, E_OXIDE, M, 0, this.ctype[i]); return true; }
    return false;
  },

  // Gases and oxides that make acids in water.
  reactAnhydride(x, y, i, t) {
    const j = this.randN4(x, y);
    if (j < 0 || this.type[j] !== E_WATER) return false;
    let acid, capacity, flux, heat;
    switch (t) {
      case E_HXGAS: acid = sub2Of(t, this.sub2[i]); capacity = 0.012; flux = 1e-3; heat = 75e3; break; // HCl dissolves avidly
      case E_SO2: acid = E_S; capacity = 0.018; flux = 1e-8; heat = 0; break; // slow oxidation to H₂SO₄ (acid rain)
      case E_NO2: acid = E.N; capacity = 0.016; flux = 1e-5; heat = 0; break; // 3NO₂ + H₂O → 2HNO₃ + NO
      case E_P4O10: { // P₄O₁₀ + 6H₂O → 4H₃PO₄, violently
        const amt = this.pairReact(i, j, (2.39 / 284) * 6, WATER_MOL, 1e-2);
        if (!amt) return false;
        this.releaseHeat(x, y, amt * 75e3);
        let changed = false;
        if (this.prog[i] >= DONE) { this.setCompound(i, E_ACID, 0, E_P); changed = true; }
        if (this.prog[j] >= DONE) { this.setCompound(j, E_ACID, 0, E_P); changed = true; }
        return changed;
      }
      default: return false;
    }
    const amt = this.pairReact(i, j, GAS_MOL, capacity, flux);
    if (!amt) return false;
    if (heat) this.releaseHeat(x, y, amt * heat);
    let changed = false;
    if (this.prog[j] >= DONE) { this.setCompound(j, E_ACID, 0, acid); changed = true; }
    if (this.prog[i] >= DONE) { this.remove(i); changed = true; }
    return changed;
  },

  // Smelting: hot carbon (or hydrogen) strips oxygen from metal ores.
  //   2Fe₂O₃ + 3C → 4Fe + 3CO₂ (needs ~1000 °C)    CuO + H₂ → Cu + H₂O (~300 °C)
  reactReducer(x, y, i, t) {
    const T0 = this.temp[i];
    const isC = t === E_C;
    if (T0 < (isC ? 600 : 200)) return false;
    const j = this.randN4(x, y);
    if (j < 0) return false;
    const u = this.type[j];
    if (!isOxide(u)) return false;
    const M = oxideMetal(u, this.sub[j]);
    if (!(isC ? REDUCIBLE_BY_CARBON : REDUCIBLE_BY_HYDROGEN).has(EL[M].sym)) return false;
    const T = Math.max(T0, this.temp[j]);
    const eqR = isC ? elementMoles(E_C) * 4 : GAS_MOL * 2;
    const flux = isC ? 1e-5 * arr(T, 150e3, 1000) : 1e-4 * arr(T, 80e3, 300);
    const amt = this.pairReact(i, j, eqR, oxideEq(u, this.sub[j], this.ctype[j] || oxFor(M, 'oxide')), flux);
    if (!amt) return false;
    if (isC) this.emitGas(x, y, E_CO2, amt / 4);
    let changed = false;
    if (this.prog[j] >= DONE) { this.transform(j, M); changed = true; }
    if (this.prog[i] >= DONE) { this.transform(i, isC ? E_CO2 : E_STEAM); changed = true; }
    return changed;
  },

  // Plants grow into water (~1 cm a day) and turn CO₂ into O₂ (photosynthesis).
  reactPlant(x, y, i) {
    const j = this.randN4(x, y);
    if (j < 0) return false;
    const u = this.type[j];
    if (u === E_WATER) {
      this.prog[j] += (4 * this.dt) / 86400;
      if (this.prog[j] >= 1) this.transform(j, E_PLANT);
    } else if (u === E_CO2b) {
      this.prog[j] += (4 * this.dt) / 4e4;
      if (this.prog[j] >= 1) this.transform(j, E_OXYGEN);
    }
    return false;
  },

  // ---------- halogens: F₂, Cl₂, Br₂, I₂ ----------
  reactHalogen(x, y, i, X, d) {
    const xr = d.halogen;
    const j = this.randN4(x, y);
    if (j < 0) return false;
    const u = this.material(j);
    if (!u) return false;
    const e = EL[u];
    const T = Math.max(this.temp[i], this.temp[j]);
    const eqX = (STATE[this.type[i]] === ST.GAS ? GAS_MOL : DENSITY[X] / EL[X].molMass) * 2; // electrons X₂ can take

    if (e.metal) {
      // Metal + halogen → metal halide (2Na + Cl₂ → 2NaCl). Fluorine attacks almost
      // every metal; chlorine attacks alkali metals readily and others when hot.
      if (e.e0 !== undefined && e.e0 > 1.0 && xr < 4) return false;
      let flux;
      if (xr === 4) flux = e.e0 > 1.0 ? 1e-7 * arr(T, 60e3) : 1e-3;
      else if (e.chem === 'alkali') flux = xr >= 2 ? 1e-4 : 1e-7;
      else if (e.chem === 'alkaline') flux = 1e-5 * (xr === 3 ? 1 : 0.01);
      else flux = 1e-7 * 10 ** (xr - 3) * arr(T, 60e3);
      const n = oxFor(u, 'halide');
      const amt = this.pairReact(i, j, eqX, elementMoles(u) * n, flux);
      if (!amt) return false;
      this.releaseHeat(j % this.w, (j / this.w) | 0, amt * FARADAY * (HALOGEN_E0[xr] - (e.e0 ?? 0)));
      let changed = false;
      if (this.prog[j] >= DONE) { this.setCompound(j, E_SALT, u, X, n); changed = true; }
      if (this.prog[i] >= DONE) { this.remove(i); changed = true; }
      return changed;
    }

    switch (u) {
      case E_HYDROGEN: {
        // H₂ + F₂ explodes even cold; H₂ + Cl₂ needs heat or a spark; H₂ + Br₂ more heat.
        if (!(xr >= 4 || (xr === 3 && (T > 250 || this.spark[j])) || (xr === 2 && T > 300))) return false;
        this.setCompound(i, E_HXGAS, 0, X);
        this.setCompound(j, E_HXGAS, 0, X);
        this.releaseHeat(x, y, 2 * GAS_MOL * HX_DH[xr]);
        return true;
      }
      case E_WATER: {
        // 2F₂ + 2H₂O → 4HF + O₂ (instant); Cl₂ + H₂O → HCl + HOCl (slow)
        if (xr < 3) return false;
        const amt = this.pairReact(i, j, eqX, xr === 4 ? 0.029 : 0.012, xr === 4 ? 1 : 1e-6);
        if (!amt) return false;
        if (xr === 4) this.releaseHeat(x, y, amt * 125e3);
        let changed = false;
        if (this.prog[j] >= DONE) { this.setCompound(j, E_ACID, 0, X); changed = true; }
        if (this.prog[i] >= DONE) {
          if (xr === 4 && rnd() < 0.5) this.transform(i, E_OXYGEN); else this.remove(i);
          changed = true;
        }
        return changed;
      }
      case E_SALTWATER: case E_SALT: {
        // A more reactive halogen displaces a less reactive one: Cl₂ + 2KI → 2KCl + I₂
        const B = subOf(u, this.sub[j]), Y = sub2Of(u, this.sub2[j]);
        const yr = EL[Y].halogen;
        if (yr === undefined || yr >= xr) return false;
        const eqS = u === E_SALT ? chargeEq(u, this.sub[j], this.sub2[j], this.ctype[j]) : solutionConc(B, Y) / 1000;
        const amt = this.pairReact(i, j, eqX, eqS, 1e-3);
        if (!amt) return false;
        if (STATE[Y] === ST.GAS) this.emitGas(x, y, Y, amt / 2);
        let changed = false;
        if (this.prog[j] >= DONE) {
          const vol = STATE[Y] === ST.GAS ? 0 : elementVolume(Y, eqS / 2);
          if (rnd() < vol) this.transform(j, Y);
          else this.setCompound(j, u, B, X, this.ctype[j]);
          changed = true;
        }
        if (this.prog[i] >= DONE) { this.remove(i); changed = true; }
        return changed;
      }
    }

    if (xr === 4) {
      // Fluorine attacks almost everything.
      if (u === E_GLASS || u === E_SAND) { // SiO₂ + 2F₂ → SiF₄ + O₂
        const amt = this.pairReact(i, j, eqX, (2.2 / 60.1) * 4, 1e-4);
        if (!amt) return false;
        this.emitGas(x, y, E_VAPOR, amt / 4, E_Si, E_F, E_SALT);
        let changed = false;
        if (this.prog[j] >= DONE) { this.remove(j); changed = true; }
        if (this.prog[i] >= DONE) { if (rnd() < 0.5) this.transform(i, E_OXYGEN); else this.remove(i); changed = true; }
        return changed;
      }
      if (ORGANIC.has(u)) { this.ignite(j, 3000); return false; }
      if (FLUORINATABLE.has(u)) { // S + 3F₂ → SF₆, C + 2F₂ → CF₄, ...
        const n = oxFor(u, 'halide');
        const amt = this.pairReact(i, j, eqX, elementMoles(u) * n, 1e-3);
        if (!amt) return false;
        this.releaseHeat(x, y, amt * 150e3);
        this.emitGas(x, y, E_VAPOR, amt / n, u, X, E_SALT);
        let changed = false;
        if (this.prog[j] >= DONE) { this.remove(j); changed = true; }
        if (this.prog[i] >= DONE) { this.remove(i); changed = true; }
        return changed;
      }
      if (u === E_Xe && T > 250) { // Xe + F₂ → XeF₂, over hours of heating: a noble-gas compound
        const amt = this.pairReact(i, j, eqX, GAS_MOL * 2, 1e-8);
        if (!amt) return false;
        let changed = false;
        if (this.prog[j] >= DONE) { this.setCompound(j, E_SALT, u, X, 2); changed = true; }
        if (this.prog[i] >= DONE) { this.remove(i); changed = true; }
        return changed;
      }
    } else if (xr === 3 && (u === E_P || (u === E_Si && T > 300))) {
      // 2P + 3Cl₂ → 2PCl₃ (white phosphorus ignites in chlorine); Si + 2Cl₂ → SiCl₄ when hot
      const n = oxFor(u, 'halide');
      const amt = this.pairReact(i, j, eqX, elementMoles(u) * n, u === E_P ? 1e-3 : 1e-5);
      if (!amt) return false;
      this.releaseHeat(x, y, amt * 107e3);
      let changed = false;
      if (this.prog[j] >= DONE) { this.setCompound(j, E_SALT, u, X, n); changed = true; }
      if (this.prog[i] >= DONE) { this.remove(i); changed = true; }
      return changed;
    }
    return false;
  },

  // ---------- metals ----------
  reactMetal(x, y, i, M, e) {
    const j = this.randN4(x, y);
    if (j < 0) return false;
    const u = this.type[j];
    if (!u) return false;
    const T = Math.max(this.temp[i], this.temp[j]);

    if (isWaterLike(u)) {
      // Reactive metals + water → hydroxide + H₂ (2Na + 2H₂O → 2NaOH + H₂).
      const flux = e.waterFlux || (e.hotWater && this.temp[j] > 70 ? e.hotWater : 0);
      if (flux) {
        const n = oxFor(M, 'salt');
        const amt = this.pairReact(i, j, elementMoles(M) * n, WATER_MOL, flux * n * arr(T, 30e3));
        if (amt) {
          // Most of the heat goes into the water at the interface.
          this.releaseHeat(j % this.w, (j / this.w) | 0, amt * FARADAY * (-e.e0 - 0.41));
          this.emitGas(x, y, E_HYDROGEN, amt / 2);
          let changed = false;
          if (this.prog[j] >= DONE) {
            if (soluble(M, 'OH')) this.setCompound(j, E_LYE, M);
            else this.setCompound(j, E_HYDROXIDE, M, 0, n);
            changed = true;
          }
          if (this.prog[i] >= DONE) {
            this.transform(i, E_HYDROGEN);
            if (e.waterFlux >= 0.05) this.explode(x, y, { explosive: 2, products: [E_HYDROGEN, E_STEAM] });
            changed = true;
          }
          return changed;
        }
      }
      // Iron rusts in water: ~0.1 mm a year in fresh water, ~0.5 mm a year in brine,
      // so a 1 cm³ piece takes about a century (or 20 years in salt water).
      if (M === E_METAL && (u === E_WATER || u === E_SALTWATER)) {
        this.prog[i] += (4 * this.dt * arr(T, 40e3)) / (u === E_WATER ? 3e9 : 6e8);
        if (this.prog[i] >= 1) { this.transform(i, E_RUST); return true; }
      }
      if (u !== E_SALTWATER) return false;
    }

    if (u === E_SALTWATER && e.e0 !== undefined && !e.waterFlux) {
      // A more reactive metal displaces a less reactive one from solution, which
      // plates out on it: Fe + CuSO₄ → FeSO₄ + Cu ; Cu + 2AgNO₃ → Cu(NO₃)₂ + 2Ag
      const Nm = subOf(u, this.sub[j]);
      const en = EL[Nm];
      if (Nm === M || en.e0 === undefined) return false;
      const dE = en.e0 - e.e0;
      if (dE < 0.1) return false;
      const X = sub2Of(u, this.sub2[j]);
      const nN = this.ctype[j] || oxFor(Nm, 'salt');
      const eqS = (solutionConc(Nm, X) / 1000) * nN;
      const nM = oxFor(M, 'salt');
      const amt = this.pairReact(i, j, elementMoles(M) * nM, eqS, 2e-7 * dE * arr(T, 30e3));
      if (!amt) return false;
      this.releaseHeat(x, y, amt * FARADAY * dE);
      let changed = false;
      if (this.prog[j] >= DONE) {
        if (rnd() < elementVolume(Nm, eqS / nN)) this.transform(j, Nm);
        else this.saltOrSolution(j, M, X, nM);
        changed = true;
      }
      if (this.prog[i] >= DONE) { this.saltOrSolution(i, M, X, nM); changed = true; }
      return changed;
    }

    // Fe + S → FeS once started by heat; strongly exothermic (~100 kJ/mol).
    if (u === E_S && T > 250) {
      const n = oxFor(M, 'salt');
      const amt = this.pairReact(i, j, (elementMoles(M) * n) / 2, elementMoles(E_S), 1e-2);
      if (!amt) return false;
      this.releaseHeat(x, y, amt * 100e3);
      let changed = false;
      if (this.prog[i] >= DONE) { this.setCompound(i, E_SULFIDE, M, 0, n); changed = true; }
      if (this.prog[j] >= DONE) { this.remove(j); changed = true; }
      return changed;
    }

    // Aluminothermy (the thermite reaction, generalised): 2Al + Fe₂O₃ → Al₂O₃ + 2Fe
    if (M === E_Al && isOxide(u) && T > 1500) {
      const Nm = oxideMetal(u, this.sub[j]);
      if (!Nm || EL[Nm].e0 === undefined || EL[Nm].e0 <= e.e0) return false;
      const amt = this.pairReact(i, j, elementMoles(E_Al) * 3, oxideEq(u, this.sub[j], this.ctype[j] || oxFor(Nm, 'oxide')), 0.1);
      if (!amt) return false;
      this.releaseHeat(x, y, amt * FARADAY * (EL[Nm].e0 - e.e0));
      let changed = false;
      if (this.prog[j] >= DONE) { this.transform(j, Nm); changed = true; }
      if (this.prog[i] >= DONE) { this.setCompound(i, E_OXIDE, E_Al); changed = true; }
      return changed;
    }
    return false;
  },

  // ---------- electrolysis (current through a salt solution) ----------
  // Assumes about 1 A flows through each electrode contact: 1.04 × 10⁻⁵ mol of
  // electrons per second, i.e. one 1 cm³ bubble of H₂ every ~8 s.
  //   2NaCl + 2H₂O → 2NaOH + H₂ + Cl₂     CuCl₂ → Cu + Cl₂     2H₂O → 2H₂ + O₂
  electrolyze(x, y, i) {
    // Only at an electrode: brine touching a metal (or graphite) conductor.
    let electrode = false;
    for (let k = 0; k < 4 && !electrode; k++) {
      const j = this.randN4(x, y);
      if (j >= 0 && this.spark[j] && (EL[this.type[j]].metal || this.type[j] === E_C)) electrode = true;
    }
    if (!electrode) return;
    const A = subOf(E_SALTWATER, this.sub[i]), X = sub2Of(E_SALTWATER, this.sub2[i]);
    const nA = this.ctype[i] || oxFor(A, 'salt');
    const eq = (solutionConc(A, X) / 1000) * nA;
    const q = this.dt / FARADAY; // mol of electrons this step
    const halide = EL[X].halogen !== undefined;
    if ((EL[A].e0 ?? 0) < -1.6) {
      // Active metal stays in solution; water gives up hydrogen at the cathode.
      this.emitGas(x, y, E_HYDROGEN, q / 2);
      if (halide) {
        if (STATE[X] === ST.GAS) this.emitGas(x, y, X, q / 2);
        this.prog[i] += q / eq;
        if (this.prog[i] >= 1) { this.setCompound(i, E_LYE, A); return; }
      } else {
        this.emitGas(x, y, E_OXYGEN, q / 4);
      }
      return;
    }
    // Less active metal plates out at the cathode.
    if (rnd() < elementVolume(A, q / nA)) { this.transform(i, A); return; }
    if (halide) { if (STATE[X] === ST.GAS) this.emitGas(x, y, X, q / 2); }
    else this.emitGas(x, y, E_OXYGEN, q / 4);
    this.prog[i] += q / eq;
    if (this.prog[i] >= 1) {
      if (halide) this.transform(i, E_WATER); else this.setCompound(i, E_ACID, 0, X);
    }
  },
};
