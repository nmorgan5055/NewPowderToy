// The species registry. A *substance* is a chemical (an element or a compound
// defined by its formula); a *species* is a substance in one phase (ice, water,
// steam). Each particle on the grid is one species — 1 cm³ of it — except:
//   Air (id 0): room air, 78% N₂ / 21% O₂, the background of the world.
//   Wall and the lab equipment (battery, heater, ...): idealised apparatus.
// Water particles additionally carry dissolved ions (see sim.js).

import { parseFormula, displayFormula } from './formula.js';
import { COMPOUNDS, IONS, AIR } from './data/compounds.js';
import {
  ELEMENT_DATA, ELEMENT_S0, THERMAL_K, LATENT, KINETICS, ISOTOPE_LIST, NATURAL_ISOTOPES,
} from './periodic.js';

export const AMBIENT = 22;
export const ST = { NONE: 0, SOLID: 1, POWDER: 2, LIQUID: 3, GAS: 4 };
export const GAS_MOL = 1 / 24200; // mol of ideal gas in 1 cm³ at 22 °C, 1 atm
export const R = 8.314;
const K0 = 273.15;
const DIATOMIC = new Set(['H', 'N', 'O', 'F', 'Cl', 'Br', 'I']);
const METAL_CATS = new Set(['alkali', 'alkaline', 'transition', 'post', 'lanthanide', 'actinide']);
const CAT_K = { alkali: 50, alkaline: 50, transition: 30, post: 30, lanthanide: 13, actinide: 20, metalloid: 20, nonmetal: 0.3, halogen: 0.3, noble: 0.02 };
const CAT_NAMES = {
  alkali: 'Alkali metal', alkaline: 'Alkaline earth metal', transition: 'Transition metal', post: 'Post-transition metal',
  metalloid: 'Metalloid', nonmetal: 'Nonmetal', halogen: 'Halogen', noble: 'Noble gas', lanthanide: 'Lanthanide', actinide: 'Actinide',
};

// ---------- atomic masses ----------
export const ATOMIC_MASS = {};
for (const row of ELEMENT_DATA) ATOMIC_MASS[row[1]] = row[3];
export const molarMass = (counts) => Object.entries(counts).reduce((m, [el, n]) => m + ATOMIC_MASS[el] * n, 0);
const atomCount = (counts) => Object.values(counts).reduce((a, b) => a + b, 0);

// ---------- formatting ----------
const YEAR = 3.15576e7;
export function formatDuration(s) {
  if (s < 1e-3) return `${+(s * 1e6).toPrecision(3)} µs`;
  if (s < 1) return `${+(s * 1e3).toPrecision(3)} ms`;
  if (s < 120) return `${+s.toPrecision(3)} s`;
  if (s < 7200) return `${+(s / 60).toPrecision(3)} min`;
  if (s < 172800) return `${+(s / 3600).toPrecision(3)} h`;
  if (s < YEAR) return `${+(s / 86400).toPrecision(3)} days`;
  const y = s / YEAR;
  if (y < 1e6) return `${+y.toPrecision(3)} years`;
  if (y < 1e9) return `${+(y / 1e6).toPrecision(3)} million years`;
  return `${+(y / 1e9).toPrecision(3)} billion years`;
}

// ---------- isotopes ----------
const MEV = 1.602176634e-13;
export const ISOTOPES = [{ name: '', sym: '', half: null, lambda: 0 }];
export const ISO_INDEX = {};
for (const [name, half, to, Q] of ISOTOPE_LIST) {
  ISO_INDEX[name] = ISOTOPES.length;
  ISOTOPES.push({ name, sym: name.split('-')[0], A: parseInt(name.split('-')[1], 10), half, to, Q: (Q ?? 0) * MEV,
    lambda: half ? Math.LN2 / half : 0 });
}

// ---------- substances ----------
// Each substance: key, name, formula, counts, M, std phase, per-phase thermo
// { s/l/g: { H (J/mol), S (J/mol·K) } }, mp, bp, Lf, Lv (J/mol), densities.
export const SUBSTANCES = [];
export const SUB_BY_KEY = {};

function addSubstance(sub) {
  sub.index = SUBSTANCES.length;
  SUBSTANCES.push(sub);
  SUB_BY_KEY[sub.key] = sub;
  return sub;
}

// Derive H and S of each phase from the standard state and the latent heats.
function phaseThermo(sub, std, H0, S0, over) {
  const Tm = sub.mp !== null ? sub.mp + K0 : null;
  const Tb = sub.bp !== null ? sub.bp + K0 : null;
  const th = { [std]: { H: H0, S: S0 } };
  const subl = sub.mp === null && sub.bp !== null;
  if (std === 's') {
    if (Tm) th.l = { H: H0 + sub.Lf, S: S0 + sub.Lf / Tm };
    if (Tb) th.g = subl ? { H: H0 + sub.Lf + sub.Lv, S: S0 + (sub.Lf + sub.Lv) / Tb }
      : th.l ? { H: th.l.H + sub.Lv, S: th.l.S + sub.Lv / Tb } : null;
  } else if (std === 'l') {
    if (Tm) th.s = { H: H0 - sub.Lf, S: S0 - sub.Lf / Tm };
    if (Tb) th.g = { H: H0 + sub.Lv, S: S0 + sub.Lv / Tb };
  } else {
    if (subl) th.s = { H: H0 - sub.Lf - sub.Lv, S: S0 - (sub.Lf + sub.Lv) / Tb };
    else {
      if (Tb) th.l = { H: H0 - sub.Lv, S: S0 - sub.Lv / Tb };
      if (Tm && th.l) th.s = { H: th.l.H - sub.Lf, S: th.l.S - sub.Lf / Tm };
    }
  }
  for (const p of ['s', 'l', 'g']) if (over?.[p]) th[p] = { H: over[p][0] * 1000, S: over[p][1] };
  for (const p of Object.keys(th)) if (!th[p]) delete th[p];
  return th;
}

// Elements
for (const [z, sym, name, mass, cat, phase, mp, bp, density, color, x] of ELEMENT_DATA) {
  const n = DIATOMIC.has(sym) ? 2 : 1;
  const formula = n > 1 ? sym + n : sym;
  const M = mass * n;
  const std = phase === 'g' ? 'g' : phase === 'l' ? 'l' : 's';
  const lat = LATENT[sym]; // J/g
  const realMp = x.sublimes ? null : mp;
  const sub = {
    key: formula, name, formula, counts: { [sym]: n }, M, std, z, sym, cat, color, elem: true,
    mp: realMp, bp, metal: METAL_CATS.has(cat), powder: phase === 'p', ...x,
    Lf: lat ? lat[0] * M : 9.6 * ((realMp ?? bp) + K0) * n,
    Lv: lat ? lat[1] * M : 95 * (bp + K0),
    density: { s: phase === 'g' ? null : density, l: phase === 'g' ? null : density * (phase === 'l' ? 1 : 0.93) },
    kSolid: THERMAL_K[sym] ?? CAT_K[cat], kin: KINETICS[sym] || {},
  };
  if (std === 'g') { sub.density.l = sym === 'N' ? 0.807 : sym === 'O' ? 1.141 : sym === 'H' ? 0.071 : M / 30; sub.density.s = sub.density.l * 1.1; }
  if (std === 'l') sub.density.s = density * 1.07;
  sub.thermo = phaseThermo(sub, std, 0, (ELEMENT_S0[sym] ?? (std === 'g' ? 170 : 45)) * n / (DIATOMIC.has(sym) ? n : 1));
  const nat = NATURAL_ISOTOPES[sym];
  if (nat) {
    sub.isotopes = nat.map(([nm, a]) => [ISO_INDEX[nm], a]);
    sub.mainIsotope = nat[0][0];
    sub.halfLife = ISOTOPES[ISO_INDEX[nat[0][0]]].half;
  }
  addSubstance(sub);
}

// Compounds
for (const c of COMPOUNDS) {
  const { counts } = parseFormula(c.formula ?? c.f);
  const M = molarMass(counts);
  if (c.mix) {
    // Ideal mixture: ΔHf° and S° are the sums of the components' (standard state).
    c.H = 0; c.S = 0;
    for (const [k, n] of c.mix) {
      const comp = SUB_BY_KEY[k];
      const th = comp.thermo[comp.std];
      c.H += (n * th.H) / 1000;
      c.S += n * th.S;
    }
  }
  const Tm = c.mp, Tb = c.bp;
  const sub = {
    key: c.f, name: c.name, formula: c.formula ?? c.f, counts, M, std: c.p, color: c.color, elem: false,
    mp: Tm ?? null, bp: Tb ?? null, ions: c.ions || null, block: !!c.block, shock: !!c.shock, est: !!c.est,
    flameSpeed: c.flameSpeed, porous: !!c.mix, burnRate: c.burnRate, names: c.names || {}, freezeTo: c.freezeTo, liquidAs: c.liquidAs, cp: c.cp || {}, k: c.k || {},
    Lf: (c.fus ?? (Tm !== null && Tm !== undefined ? 0.025 * (Tm + K0) : 0)) * 1000,
    Lv: (c.vap ?? (Tb !== null && Tb !== undefined ? 0.088 * (Tb + K0) : 0)) * 1000,
    density: {
      s: c.p === 's' ? c.d : c.dS ?? (c.d ?? c.dL ?? 1) * 1.08,
      l: c.p === 'l' ? c.d : c.dL ?? (c.d ? c.d * 0.92 : 1),
    },
  };
  sub.thermo = phaseThermo(sub, c.p, c.H * 1000, c.S, { g: c.gas, l: c.liq, s: c.sol });
  addSubstance(sub);
}

// ---------- species (substance × phase) ----------
export const SPECIES = [];
export const SPECIES_BY_KEY = {};
const PHASE_WORD = { s: 'Solid', l: 'Liquid', g: 'Gaseous' };

function newSpecies(o) {
  o.id = SPECIES.length;
  SPECIES.push(o);
  SPECIES_BY_KEY[o.key] = o.id;
  return o;
}

// Special, non-chemical cells.
const special = (key, name, color, props = {}) => newSpecies({
  key, name, color, special: key, state: ST.SOLID, density: 3, n: 0, cap: 2, k: 0, eps: 0, vary: 6, ...props,
});
special('AIR', 'Air', [12, 13, 18], { state: ST.NONE, density: 0.0012, cap: 29.1 * GAS_MOL, k: 0.026, formula: '78% N₂, 21% O₂' });
special('WALL', 'Wall', [110, 112, 124], { desc: 'Indestructible. Blocks heat completely.' });
special('BATTERY', 'Battery', [232, 190, 40], { k: 1, desc: 'Idealised power supply: powers every conductor connected to it.' });
special('HEATER', 'Hot plate', [200, 64, 40], { k: 50, cap: 3.5, fixedTemp: 600, eps: 0.9, desc: 'Idealised hot plate, always 600 °C.' });
special('COOLER', 'Cold plate', [60, 112, 204], { k: 50, cap: 3.5, fixedTemp: -120, desc: 'Idealised cold plate, always −120 °C.' });
special('LAMP', 'Lamp', [72, 68, 52], { k: 1, conductive: true, desc: 'Idealised lamp: lights up while connected to a battery.' });
special('CLONE', 'Source', [176, 156, 44], { desc: 'Copies the first substance that touches it, endlessly.' });
special('VOID', 'Drain', [70, 24, 84], { desc: 'Deletes anything that touches it.' });
export const AIR_ID = 0;

function cpFor(sub, p) {
  if (sub.cp?.[p]) return sub.cp[p];
  const atoms = atomCount(sub.counts);
  if (p === 'g') return atoms === 1 ? 20.8 : Math.min(29.1 + 8.3 * (atoms - 2), 25 * atoms);
  if (p === 'l') return 28 * atoms;
  return 25 * atoms; // Kopp's law / Dulong–Petit
}

function kFor(sub, p) {
  if (sub.k?.[p] !== undefined) return sub.k[p];
  if (p === 'g') return sub.sym === 'H' ? 0.18 : sub.sym === 'He' ? 0.15 : 0.025;
  if (sub.elem) return p === 'l' && sub.std !== 'l' ? (sub.metal ? sub.kSolid * 0.5 : 0.15) : sub.kSolid;
  if (p === 'l') return 0.5;
  return sub.block ? 1.0 : 0.3;
}

function phaseName(sub, p) {
  if (sub.names?.[p]) return sub.names[p];
  if (p === sub.std) return sub.name;
  const base = sub.name.toLowerCase();
  if (p === 'l') return sub.std === 'g' ? `Liquid ${base}` : `Molten ${base}`;
  if (p === 'g') return sub.std === 'l' ? `${sub.name} vapour` : `${sub.name} vapour`;
  return `${PHASE_WORD.s} ${base}`;
}

for (const sub of SUBSTANCES) {
  sub.species = {};
  for (const p of ['s', 'l', 'g']) {
    const th = sub.thermo[p];
    if (!th) continue;
    if (p === 'l' && sub.liquidAs) continue; // glass melts into molten silica
    const gas = p === 'g';
    const density = gas ? sub.M / 24200 : sub.density[p];
    const n = gas ? GAS_MOL : density / sub.M;
    const cp = cpFor(sub, p);
    let state;
    if (gas) state = ST.GAS;
    else if (p === 'l') state = ST.LIQUID;
    else if (sub.elem) state = sub.powder || sub.std !== 's' ? ST.POWDER : ST.SOLID;
    else state = sub.block ? ST.SOLID : ST.POWDER;
    const sp = newSpecies({
      key: `${sub.key}(${p})`, sub: sub.index, phase: p, name: phaseName(sub, p), formula: displayFormula(sub.formula),
      state, color: sub.color, vary: gas ? 6 : 10, density, n, cp, cap: n * cp, k: kFor(sub, p),
      eps: gas ? 0 : sub.metal ? 0.25 : 0.9, H: th.H, S: th.S, M: sub.M,
      alpha: gas ? (sub.key === 'N2' ? 0.08 : sub.key === 'NO2' || sub.key === 'Cl2' ? 0.6 : 0.3) : 0,
      conductive: !!(sub.metal || sub.key === 'C' || sub.cat === 'noble') && (!gas || sub.cat === 'noble'),
      metal: !!sub.metal && !gas, noble: sub.cat === 'noble', isotopes: sub.isotopes, shock: sub.shock && !gas,
      discharge: sub.discharge, glow: sub.glow, flame: sub.flame, spread: p === 'l' ? (sub.key === 'Hg' ? 3 : 5) : 0,
      visc: sub.key === 'SiO2' || sub.key === 'B2O3' ? 0.01 : 0, flameSpeed: gas ? sub.flameSpeed : undefined,
      porous: !!sub.porous && !gas, burnRate: gas ? undefined : sub.burnRate,
    });
    sub.species[p] = sp.id;
  }
}
// Phase links: what each species becomes on heating (up) or cooling (down).
for (const sub of SUBSTANCES) {
  const s = sub.species;
  const liquidOf = sub.liquidAs ? SUB_BY_KEY[sub.liquidAs].species.l : s.l;
  const freezeTarget = sub.freezeTo ? SUB_BY_KEY[sub.freezeTo].species.s : s.s;
  for (const p of ['s', 'l', 'g']) {
    const id = s[p];
    if (id === undefined) continue;
    const sp = SPECIES[id];
    if (p === 's') sp.up = liquidOf ?? s.g;
    if (p === 'l') { sp.up = s.g; sp.down = freezeTarget; }
    if (p === 'g') sp.down = s.l ?? s.s;
    sp.mp = sub.mp; sp.bp = sub.bp;
    sp.Lup = p === 's' ? (liquidOf !== undefined ? sub.Lf : sub.Lf + sub.Lv) : p === 'l' ? sub.Lv : 0; // J/mol
    sp.Ldown = p === 'l' ? sub.Lf : p === 'g' ? (s.l !== undefined ? sub.Lv : sub.Lf + sub.Lv) : 0;
  }
}

export const speciesOf = (subKey, p) => SUB_BY_KEY[subKey]?.species[p];
export const S_ = (key) => SPECIES_BY_KEY[key]; // e.g. S_('H2O(l)')

// ---------- ions ----------
export const ION_LIST = [];
export const ION_BY_KEY = {};
for (const ion of IONS) {
  const { counts, charge } = parseFormula(ion.f);
  const o = { key: ion.f, idx: ION_LIST.length + 1, counts, charge, H: ion.H * 1000, S: ion.S, M: molarMass(counts),
    disp: displayFormula(ion.f), color: ion.color };
  ION_LIST.push(o);
  ION_BY_KEY[ion.f] = o;
}
export const ION = [null, ...ION_LIST]; // index 0 = empty slot

// ---------- descriptions ----------
const fmtT = (t) => `${Math.round(t * 10) / 10} °C`;
for (const sp of SPECIES) {
  if (sp.special) continue;
  const sub = SUBSTANCES[sp.sub];
  const parts = [];
  if (sub.elem) parts.push(`${CAT_NAMES[sub.cat]}, element ${sub.z}.`);
  parts.push(`${sp.formula}, ${sub.M.toFixed(2)} g/mol.`);
  if (sub.mp === null && sub.bp !== null) parts.push(`Sublimes at ${fmtT(sub.bp)}.`);
  else if (sub.mp !== null && sub.bp !== null) parts.push(`Melts at ${fmtT(sub.mp)}, boils at ${fmtT(sub.bp)}.`);
  else if (sub.mp !== null) parts.push(`Melts at ${fmtT(sub.mp)}; decomposes before boiling.`);
  else parts.push('Decomposes when heated rather than melting.');
  parts.push(`ΔHf° ${(sp.H / 1000).toFixed(1)} kJ/mol, S° ${sp.S.toFixed(1)} J/(mol·K)${sub.est ? ' (estimated)' : ''}.`);
  if (sub.halfLife) {
    const ab = sub.isotopes[0][1];
    parts.push(ab < 0.99 ? `${+(ab * 100).toPrecision(3)}% is radioactive ${sub.mainIsotope} (t½ ${formatDuration(sub.halfLife)}).`
      : `Radioactive: ${sub.mainIsotope}, t½ ${formatDuration(sub.halfLife)}.`);
  }
  if (sub.trace) parts.push('Occurs in nature only in traces.');
  sp.desc = parts.join(' ');
}

// ---------- flat tables for the hot loops ----------
export const NSPEC = SPECIES.length;
export const STATE = Uint8Array.from(SPECIES, (s) => s.state);
export const DENSITY = Float32Array.from(SPECIES, (s) => s.density);
export const CAP = Float32Array.from(SPECIES, (s) => s.cap);
export const EPS = Float32Array.from(SPECIES, (s) => s.eps);
// Effective conductivity: fluids also carry heat by natural convection, which at
// the 1 cm scale multiplies transport about tenfold in liquids and fivefold in gases.
export const KCOND = Float32Array.from(SPECIES, (s) => s.k * (s.state === ST.LIQUID ? 10 : s.state === ST.GAS || s.state === ST.NONE ? 5 : 1));
export const WATER = S_('H2O(l)');
export const BY_Z = [];
for (const sub of SUBSTANCES) if (sub.elem) BY_Z[sub.z] = sub.species[sub.std];
export { AIR };

// Give every species object the same keys in the same order (fast property access).
const ALL_KEYS = [...new Set(['up', 'down', 'Lup', 'Ldown', 'mp', 'bp', 'fixedTemp', 'special', 'sub', 'phase', 'desc',
  ...SPECIES.flatMap((s) => Object.keys(s))])];
function toFast(o) { function F() {} F.prototype = o; return new F() && o; }
for (let k = 0; k < SPECIES.length; k++) {
  const o = {};
  for (const key of ALL_KEYS) o[key] = SPECIES[k][key];
  SPECIES[k] = toFast(o);
}
