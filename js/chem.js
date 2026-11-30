// Composition-based chemistry helpers: every compound particle is a species plus
// the elements it is made of (sub = cation / main element, sub2 = anion element,
// ctype = oxidation state for salts). From that we derive formula, name, colour,
// melting/boiling points and gas density.

import { ELEMENTS as EL, E, ST, subscript } from './elements.js';
import {
  ANIONS, isSoluble, COMPOUND_PHASE, COMPOUND_DEFAULT_PHASE, COMPOUND_COLOR, ION_COLOR, MOLECULE_ATOMS,
} from './periodic.js';

const MOLAR_VOLUME = 24.2;
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];

export const subOf = (t, sub) => sub || EL[t].defSub || 0;
export const sub2Of = (t, sub2) => sub2 || EL[t].defSub2 || 0;

// The substance a particle is made of (molten iron's material is iron).
export function materialOf(t, ctype) {
  const d = EL[t];
  if (d.generic) return ctype || (t === E.LAVA ? E.STONE : 0);
  return d.mat ?? t;
}

// Oxidation state an element takes in a given kind of compound.
export function oxFor(el, kind) {
  const d = EL[el];
  if (kind === 'oxide') return d.oxOxide ?? d.ox ?? 2;
  if (kind === 'halide') return d.oxHal ?? d.ox ?? 1;
  if (kind === 'salt') return d.oxSalt ?? d.ox ?? 1;
  return d.ox ?? 1;
}

function multiOx(el) {
  const d = EL[el];
  return d.metal && d.chem !== 'alkali' && d.chem !== 'alkaline' && new Set([d.ox, d.oxOxide, d.oxHal, d.oxSalt].filter((v) => v)).size > 1;
}

function anionOf(compound, an) {
  if (compound === 'OXIDE') return ANIONS.O;
  if (compound === 'SULFIDE') return ANIONS.S2;
  if (compound === 'HYDROXIDE' || compound === 'BASE') return ANIONS.OH;
  return ANIONS[EL[an]?.sym] || ANIONS.Cl;
}

function ionicFormula(cat, ox, anion) {
  const g = gcd(ox, anion.charge);
  const a = anion.charge / g, b = ox / g;
  const c = EL[cat].sym + (a > 1 ? subscript(a) : '');
  const x = b > 1 ? (anion.poly ? `(${anion.formula})${subscript(b)}` : anion.formula + subscript(b)) : anion.formula;
  return c + x;
}

const ATOM_MASS = (sym) => EL[E[sym]].mass;
function anionMass(anion) {
  if (anion.atoms) return Object.entries(anion.atoms).reduce((m, [s, n]) => m + ATOM_MASS(s) * n, 0);
  return ATOM_MASS(anion.formula);
}
function ionicMass(cat, ox, anion) {
  const g = gcd(ox, anion.charge);
  return EL[cat].mass * (anion.charge / g) + anionMass(anion) * (ox / g);
}

// Chemical formula of a particle.
export function formulaOf(t, ctype, sub, sub2) {
  const d = EL[t];
  if (d.generic) {
    const m = materialOf(t, ctype);
    return m ? formulaOf(m, 0, sub, sub2) : '';
  }
  switch (d.compound) {
    case 'OXIDE': case 'SULFIDE': case 'HYDROXIDE': case 'SALT': {
      const cat = subOf(t, sub);
      const anion = anionOf(d.compound, sub2Of(t, sub2));
      const kind = d.compound === 'OXIDE' ? 'oxide' : d.compound === 'SALT' && anion.charge === 1 && !anion.poly ? 'halide' : 'salt';
      return ionicFormula(cat, ctype || oxFor(cat, kind), anion);
    }
    case 'SOLUTION': {
      const cat = subOf(t, sub);
      return `${ionicFormula(cat, ctype || oxFor(cat, 'salt'), anionOf('SALT', sub2Of(t, sub2)))}(aq)`;
    }
    case 'BASE': {
      const cat = subOf(t, sub);
      return `${ionicFormula(cat, oxFor(cat, 'salt'), ANIONS.OH)}(aq)`;
    }
    case 'ACID': return `${ANIONS[EL[sub2Of(t, sub2)].sym]?.acidFormula ?? 'HX'}(aq)`;
    case 'HX': return `H${EL[sub2Of(t, sub2)].sym}`;
  }
  return d.formula || '';
}

// Human-readable name.
export function nameOf(t, ctype, sub, sub2) {
  const d = EL[t];
  if (d.generic) {
    const m = materialOf(t, ctype);
    if (!m) return d.name;
    if (t === E.LAVA && m === E.STONE) return 'Lava';
    const base = nameOf(m, 0, sub, sub2);
    const md = EL[m];
    if (t === E.LAVA) return (md.mp ?? md.high?.t ?? 1000) > 150 ? `Molten ${base.toLowerCase()}` : `Liquid ${base.toLowerCase()}`;
    if (t === E.VAPOR) return md.state === ST.LIQUID || md.state === ST.SOLID || md.state === ST.POWDER ? `${base} vapour` : base;
    return `Solid ${base.toLowerCase()}`;
  }
  const catName = (cat, kind) => {
    const n = EL[cat].name;
    return multiOx(cat) ? `${n}(${ROMAN[kind] || kind})` : n;
  };
  switch (d.compound) {
    case 'OXIDE': { const c = subOf(t, sub); return `${catName(c, ctype || oxFor(c, 'oxide'))} oxide`; }
    case 'SULFIDE': { const c = subOf(t, sub); return `${catName(c, ctype || oxFor(c, 'salt'))} sulfide`; }
    case 'HYDROXIDE': { const c = subOf(t, sub); return `${catName(c, ctype || oxFor(c, 'salt'))} hydroxide`; }
    case 'SALT': case 'SOLUTION': {
      const c = subOf(t, sub), a = sub2Of(t, sub2);
      if (t === E.SALT && c === E.SODIUM && a === E.Cl) return 'Salt';
      if (t === E.SALTWATER && c === E.SODIUM && a === E.Cl) return 'Brine';
      const an = ANIONS[EL[a].sym];
      const kind = an.charge === 1 && !an.poly ? 'halide' : 'salt';
      const nm = `${catName(c, ctype || oxFor(c, kind))} ${an.name}`;
      return d.compound === 'SOLUTION' ? `${nm} solution` : nm;
    }
    case 'BASE': { const c = subOf(t, sub); return c === E.SODIUM ? 'Lye' : `${EL[c].name} hydroxide solution`; }
    case 'ACID': return ANIONS[EL[sub2Of(t, sub2)].sym]?.acid ?? 'Acid';
    case 'HX': return `Hydrogen ${ANIONS[EL[sub2Of(t, sub2)].sym].name}`;
  }
  return d.name;
}

// Molar mass of the molecule / formula unit (for gas density).
export function molarMass(m, sub, sub2) {
  const d = EL[m];
  if (d.z) return d.molMass;
  switch (d.compound) {
    case 'SALT': case 'OXIDE': case 'SULFIDE': case 'HYDROXIDE': {
      const cat = subOf(m, sub);
      const anion = anionOf(d.compound, sub2Of(m, sub2));
      const kind = d.compound === 'OXIDE' ? 'oxide' : anion.charge === 1 && !anion.poly ? 'halide' : 'salt';
      return ionicMass(cat, oxFor(cat, kind), anion);
    }
    case 'HX': return 1.008 + EL[sub2Of(m, sub2)].mass;
  }
  return d.density * MOLAR_VOLUME * 1000;
}

// Density (g/cm³ at 22 °C) of a gas particle, from its molar mass.
const gasCache = new Map();
export function gasDensityOf(t, ctype, sub, sub2) {
  const d = EL[t];
  if (!d.generic && d.compound !== 'HX') return d.density;
  const key = (t << 24) | (ctype << 16) | (sub << 8) | sub2;
  let v = gasCache.get(key);
  if (v === undefined) {
    const m = d.generic ? materialOf(t, ctype) : t;
    v = m ? molarMass(m, sub, sub2) / MOLAR_VOLUME / 1000 : 0.003;
    gasCache.set(key, v);
  }
  return v;
}

// Melting / boiling point of a material. Returns null if it has no simple
// phase behaviour (it decomposes, or a legacy rule handles it).
const HX_PHASE = { F: [-83.6, 19.5], Cl: [-114.2, -85.1], Br: [-86.9, -66.8], I: [-50.8, -35.4], At: [-50, -30] };
// Salts of oxyanions mostly decompose rather than melt or boil.
const ALKALI_SYM = new Set(['Li', 'Na', 'K', 'Rb', 'Cs', 'Fr']);
function saltPhaseDefault(cat, an) {
  switch (an) {
    case 'C': return ALKALI_SYM.has(cat) ? [851, null] : [null, null]; // carbonates: CO₂ is lost first
    case 'N': return [300, null]; // nitrates melt, then decompose
    case 'S': return [1000, null]; // sulfates
    case 'P': return [1500, null]; // phosphates
  }
  return COMPOUND_DEFAULT_PHASE.SALT;
}
const phaseCache = new Map();
export function phaseInfo(m, sub, sub2) {
  const key = (m << 16) | (sub << 8) | sub2;
  let v = phaseCache.get(key);
  if (v === undefined) {
    v = computePhaseInfo(m, sub, sub2);
    phaseCache.set(key, v);
  }
  return v;
}
function computePhaseInfo(m, sub, sub2) {
  const d = EL[m];
  if (!d) return null;
  let mp, bp;
  if (d.compound === 'SALT' || d.compound === 'OXIDE' || d.compound === 'SULFIDE') {
    const cat = EL[subOf(m, sub)].sym;
    const an = EL[sub2Of(m, sub2)]?.sym;
    const key = d.compound === 'SALT' ? `${cat}-${an}` : `${d.compound === 'OXIDE' ? 'O' : 'S2'}:${cat}`;
    [mp, bp] = COMPOUND_PHASE[key] ?? (d.compound === 'SALT' ? saltPhaseDefault(cat, an) : COMPOUND_DEFAULT_PHASE[d.compound]);
  } else if (d.compound === 'HX') {
    [mp, bp] = HX_PHASE[EL[sub2Of(m, sub2)].sym] ?? [-100, -50];
  } else if (d.mp !== undefined || d.bp !== undefined) {
    mp = d.mp; bp = d.bp;
  } else {
    return null;
  }
  return { mp: mp ?? null, bp: bp ?? null, Lf: d.Lf ?? 300, Lv: d.Lv ?? 1500 };
}

// ---------- amounts of substance ----------
// One particle is 1 cm³. These give the moles it contains.
export const GAS_MOL = 1 / 24200; // mol of gas in 1 cm³ at 22 °C, 1 atm
// Concentrations (mol/L) of the stock solutions in the palette.
export const ACID_CONC = { Cl: 12, S: 18, N: 16, F: 29, P: 14.7, Br: 8.9, I: 7.6, C: 0.03 };
export const ACID_PROTONS = { Cl: 1, F: 1, Br: 1, I: 1, N: 1, S: 2, P: 3, C: 2 };
const BASE_CONC = { Na: 10, K: 10, Li: 5, Rb: 10, Cs: 10, Ca: 0.02, Sr: 0.1, Ba: 0.2, Ra: 0.2 };
export const solutionConc = (cat, an) => (EL[cat].sym === 'Na' && EL[an].sym === 'Cl' ? 6.1 : 1.0);
export const baseConc = (cat) => BASE_CONC[EL[cat].sym] ?? 1.0;

// Charge equivalents (mol of + charge) of the cation in one particle of an
// ionic solid: oxide, sulfide, hydroxide or salt.
export function chargeEq(t, sub, sub2, ox) {
  const d = EL[t];
  const cat = subOf(t, sub);
  const anion = anionOf(d.compound, sub2Of(t, sub2));
  const kind = d.compound === 'OXIDE' ? 'oxide' : d.compound === 'SALT' && anion.charge === 1 && !anion.poly ? 'halide' : 'salt';
  const o = ox || oxFor(cat, kind);
  const g = gcd(o, anion.charge);
  const formulaMass = ionicMass(cat, o, anion);
  return (d.density / formulaMass) * (anion.charge / g) * o;
}

// Moles of the given element's atoms in one particle of the pure element.
export const elementMoles = (el) => (EL[el].state === ST.GAS ? GAS_MOL : EL[el].density / EL[el].mass);
// Volume (cm³) that `mol` of an element occupies as a solid/liquid.
export const elementVolume = (el, mol) => (mol * EL[el].mass) / EL[el].density;

// Which species represents material m in a given phase (0 solid, 1 liquid, 2 gas),
// and what goes in its ctype.
export function represent(m, phase) {
  const d = EL[m];
  if (d.forms && d.forms[phase] !== undefined) return [d.forms[phase], 0];
  const nat = d.state === ST.GAS ? 2 : d.state === ST.LIQUID ? 1 : 0;
  if (nat === phase) return [m, 0];
  return [[E.FROZEN, E.LAVA, E.VAPOR][phase], m];
}

// The oxide an element turns into when it burns or tarnishes: [species, sub].
export function oxideOf(el) {
  switch (el) {
    case E.METAL: return [E.RUST, 0];
    case E.MAGNESIUM: return [E.MGO, 0];
    case E.Si: return [E.SAND, 0];
    case E.C: return [E.CO2, 0];
    case E.S: return [E.SO2, 0];
    case E.P: return [E.P4O10, 0];
    case E.HYDROGEN: return [E.STEAM, 0];
  }
  return [E.OXIDE, el];
}

// Which metal an oxide-like particle contains (RUST is iron oxide, etc.).
export function oxideMetal(t, sub) {
  if (t === E.RUST) return E.METAL;
  if (t === E.MGO) return E.MAGNESIUM;
  if (t === E.OXIDE) return subOf(t, sub);
  return 0;
}

export function soluble(cat, anionEl) {
  return isSoluble(EL[cat].sym, typeof anionEl === 'string' ? anionEl : EL[anionEl].sym);
}

// ---------- colours ----------

const WATER = [40, 110, 230];
const ACID_COLOR = { Cl: [150, 236, 80], S: [228, 220, 160], N: [240, 232, 176], F: [200, 240, 220], P: [220, 232, 200],
  Br: [210, 130, 70], I: [170, 100, 70], C: [180, 205, 240] };
const mix = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f].map(Math.round);

const colorCache = new Map();
export function colorOf(t, ctype, sub, sub2) {
  const key = (t << 24) | (ctype << 16) | (sub << 8) | sub2;
  let c = colorCache.get(key);
  if (c) return c;
  c = computeColor(t, ctype, sub, sub2);
  colorCache.set(key, c);
  return c;
}

function computeColor(t, ctype, sub, sub2) {
  const d = EL[t];
  if (d.generic) {
    const m = materialOf(t, ctype);
    if (!m) return d.color;
    if (t === E.LAVA && m === E.STONE) return d.color;
    const base = colorOf(m, 0, sub, sub2);
    if (t === E.VAPOR) return EL[m].vaporColor ?? mix(base, [235, 235, 235], 0.3);
    if (t === E.FROZEN) return mix(base, [240, 245, 255], 0.35);
    return base;
  }
  const cat = EL[subOf(t, sub)]?.sym;
  const an = EL[sub2Of(t, sub2)]?.sym;
  switch (d.compound) {
    case 'OXIDE': return COMPOUND_COLOR[`O:${cat}`] ?? [236, 236, 236];
    case 'SULFIDE': return COMPOUND_COLOR[`S2:${cat}`] ?? [55, 55, 58];
    case 'HYDROXIDE': return COMPOUND_COLOR[`OH:${cat}`] ?? [236, 236, 236];
    case 'SALT': return COMPOUND_COLOR[`${cat}-${an}`] ?? (ION_COLOR[cat] ? mix(ION_COLOR[cat], [255, 255, 255], 0.2) : d.color);
    case 'SOLUTION': return ION_COLOR[cat] ? mix(WATER, ION_COLOR[cat], 0.7) : d.color;
    case 'BASE': return cat === 'Na' ? d.color : mix(d.color, [236, 236, 236], 0.4);
    case 'ACID': return ACID_COLOR[an] ?? d.color;
  }
  return d.color;
}
