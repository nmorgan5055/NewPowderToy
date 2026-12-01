// Compiles the reaction list: parses each equation, checks it balances (elements
// and charge), computes ΔH° and ΔS° from the species data (Hess's law), works
// out where each reactant comes from on the grid, calibrates the kinetics, and
// indexes everything for fast lookup during the simulation.

import { parseFormula } from './formula.js';
import {
  SUBSTANCES, SUB_BY_KEY, SPECIES, NSPEC, ION_BY_KEY, ION_LIST, GAS_MOL, R, AIR, WATER, molarMass,
} from './species.js';
import { COMBUSTION, METAL_OXIDES, REACTIONS } from './data/reactions.js';

const K0 = 273.15;
const FARADAY = 96485;
export const errors = [];

// ---------- parsing ----------
function parseTerm(str) {
  const m = /^\s*(\d+)?\s*(.+?)\((s|l|g|aq)\)\s*$/.exec(str);
  if (!m) throw new Error(`Cannot read term "${str}"`);
  const coef = m[1] ? parseInt(m[1], 10) : 1;
  const name = m[2], phase = m[3];
  if (phase === 'aq') {
    const ion = ION_BY_KEY[name];
    if (!ion) throw new Error(`Unknown aqueous species ${name}`);
    return { kind: 'aq', ion: ion.idx, coef, counts: ion.counts, charge: ion.charge, H: ion.H, S: ion.S, name };
  }
  const sub = SUB_BY_KEY[name];
  if (!sub) throw new Error(`Unknown substance ${name}`);
  const sp = sub.species[phase] ?? (phase === 'l' && sub.liquidAs ? SUB_BY_KEY[sub.liquidAs].species.l : undefined);
  if (sp === undefined) throw new Error(`${name} has no ${phase} phase`);
  return { kind: 'sp', sub: sub.index, subKey: sub.key, phase, sp, coef, counts: sub.counts, charge: 0,
    H: SPECIES[sp].H, S: SPECIES[sp].S, name, M: sub.M };
}

function balance(terms, sign, acc) {
  for (const t of terms) {
    for (const [el, n] of Object.entries(t.counts)) acc.el[el] = (acc.el[el] || 0) + sign * n * t.coef;
    acc.q += sign * t.charge * t.coef;
  }
}

// ---------- kinetics helpers ----------
const arrA = (rate, Ea, onsetC) => rate * Math.exp((Ea * 1000) / (R * (onsetC + K0)));

export const RXNS = [];

function compile(eq, kin, origin) {
  const [lhs, rhs] = eq.split('->');
  const reactants = lhs.split(' + ').map(parseTerm);
  const products = rhs.split(' + ').map(parseTerm);
  const acc = { el: {}, q: 0 };
  balance(reactants, 1, acc);
  balance(products, -1, acc);
  const bad = Object.entries(acc.el).filter(([, v]) => Math.abs(v) > 1e-9);
  if (bad.length || Math.abs(acc.q) > 1e-9) {
    throw new Error(`Unbalanced reaction: ${eq} (${bad.map(([e, v]) => `${e} ${v > 0 ? '+' : ''}${v}`).join(', ')}${acc.q ? ` charge ${acc.q}` : ''})`);
  }
  const dH = products.reduce((s, t) => s + t.coef * t.H, 0) - reactants.reduce((s, t) => s + t.coef * t.H, 0);
  const dS = products.reduce((s, t) => s + t.coef * t.S, 0) - reactants.reduce((s, t) => s + t.coef * t.S, 0);

  // Where each reactant comes from.
  const hasWater = reactants.some((t) => t.kind === 'aq' || (t.kind === 'sp' && t.subKey === 'H2O' && t.phase === 'l'))
    || products.some((t) => t.kind === 'aq');
  const o2 = reactants.find((t) => t.kind === 'sp' && t.subKey === 'O2' && t.phase === 'g');
  let cells = reactants.filter((t) => t.kind === 'sp' && !(t.subKey === 'H2O' && t.phase === 'l' && hasWater) && t !== o2);
  if (o2 && cells.length === 0) cells = [o2]; // never happens for our list, but keeps O2-only reactions sane
  const r = {
    id: RXNS.length, eq, origin, reactants, products, dH, dS, kin, hasWater, o2: !!o2 && !cells.includes(o2),
    o2coef: o2 ? o2.coef : 0, cells, explosive: !!kin.explosive, cat: kin.cat ? SUB_BY_KEY[kin.cat] : null,
  };
  if (cells.length > 2) throw new Error(`More than two particle reactants: ${eq}`);
  if (r.cat && cells.length !== 1) throw new Error(`Catalysed reaction needs one reactant particle: ${eq}`);

  // Products.
  r.gases = products.filter((t) => t.kind === 'sp' && t.phase === 'g');
  r.aqProducts = products.filter((t) => t.kind === 'aq');
  r.waterOut = products.filter((t) => t.kind === 'sp' && t.subKey === 'H2O' && t.phase === 'l' && hasWater)
    .reduce((s, t) => s + t.coef, 0);
  r.solids = products.filter((t) => t.kind === 'sp' && t.phase !== 'g' && !(t.subKey === 'H2O' && t.phase === 'l' && hasWater));
  // Volume (cm³) per unit extent of condensed products and of particle reactants.
  const vol = (t) => (t.coef * t.M) / SPECIES[t.sp].density;
  r.solidVol = r.solids.map(vol);
  r.cellVol = cells.filter((t) => t.phase !== 'g').reduce((s, t) => s + vol(t), 0) || 1;
  r.gasMol = r.gases.reduce((s, t) => s + t.coef, 0);

  // Kinetics.
  const k = {};
  if (kin.homo) { r.type = 'homo'; k.fast = !!kin.homo.fast; k.k = kin.homo.k ?? 1; }
  else if (kin.uni) {
    r.type = 'uni';
    k.Ea = kin.uni.Ea * 1000; k.Ton = kin.uni.onset + K0; k.k0 = 1 / (kin.uni.tau ?? 60);
  } else if (kin.combust) {
    r.type = 'flux';
    const c = kin.combust, fuel = cells[0];
    const rIgn = 1.5 / Math.max(1, -dH); // extent/s per cm² that releases 1.5 W at the ignition point
    k.Ea = c.Ea * 1000; k.A = arrA(rIgn, c.Ea, c.ignite);
    k.rmax = SPECIES[fuel.sp].n / (fuel.coef * c.burn);
    k.combust = true;
  } else if (kin.wet) {
    r.type = 'flux'; r.wet = true;
    k.Ea = kin.wet.Ea * 1000; k.A = arrA(kin.wet.rate, kin.wet.Ea, 22); k.rmax = 1; k.chloride = kin.wet.chloride ?? 0;
  } else if (kin.flux) {
    r.type = 'flux';
    const f = kin.flux;
    k.Ea = (f.Ea ?? 60) * 1000; k.A = arrA(f.rate ?? 1e-6, f.Ea ?? 60, f.onset ?? 22); k.rmax = f.rmax ?? 1e-3;
  } else if (kin.dissolve) {
    r.type = 'dissolve'; k.rmax = kin.dissolve.rate;
  } else if (kin.acidMetal || kin.displace) {
    r.type = 'flux';
    const ne = kin.electrons;
    // Rate grows with the driving force per electron (a Butler–Volmer-like
    // dependence), calibrated so zinc in 12 M HCl dissolves at ~1.3e-5 mol/(cm²·s).
    const dGe = (dH - 298.15 * dS) / ne;
    k.Ea = 40e3;
    k.A = (kin.acidMetal ? 1.25e-8 : 2e-9) * Math.exp(Math.min(30, (-0.15 * dGe) / (R * 298.15))) * (kin.factor ?? 1);
    k.A *= Math.exp(k.Ea / (R * 295.15));
    k.rmax = 1e-3;
  } else {
    throw new Error(`No kinetics for ${eq}`);
  }
  r.k = k;
  RXNS.push(r);
  return r;
}

function tryCompile(eq, kin, origin) {
  try { return compile(eq, kin, origin); } catch (e) { errors.push(e.message); return null; }
}

// ---------- generated families ----------
const ION_OF = (sym) => ION_LIST.filter((i) => i.charge > 0 && Object.keys(i.counts).length === 1 && i.counts[sym] === 1)
  .sort((a, b) => a.charge - b.charge)[0];
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const fmt = (n, s) => (n === 1 ? s : `${n} ${s}`);
const elementSub = (sym) => SUBSTANCES.find((s) => s.elem && s.sym === sym);
const mph = (sub) => (sub.std === 'l' ? 'l' : 's'); // a metal product in its normal state (Hg is liquid)
const condensedPhases = (sub) => ['s', 'l'].filter((p) => sub.species[p] !== undefined);

// Dissolving (and, run backwards, precipitating): salt(s) ⇌ ions(aq).
for (const sub of SUBSTANCES) {
  if (!sub.ions) continue;
  const parts = Object.entries(sub.ions).map(([ion, n]) => (ion === 'H2O' ? fmt(n, 'H2O(l)') : fmt(n, `${ion}(aq)`)));
  const rate = sub.std === 'g' ? 1e-4 : 1.5e-4;
  tryCompile(`${sub.key}(${sub.std}) -> ${parts.join(' + ')}`, { dissolve: { rate } }, 'dissolve');
}

// Metals in acid: M + z H⁺ → Mᶻ⁺ + z/2 H₂ (only where ΔG < 0 — the activity series).
// Metals and water: M + z H₂O → Mᶻ⁺ + z OH⁻ + z/2 H₂ (only fast for the reactive ones).
// Displacement: M + Nʸ⁺ → Mˣ⁺ + N.
const metals = SUBSTANCES.filter((s) => s.elem && s.metal && ION_OF(s.sym));
for (const m of metals) {
  const ion = ION_OF(m.sym), z = ion.charge;
  const a = z % 2 ? 2 : 1;
  const factor = m.passive ? 0 : m.acidSlow ? 0.1 : 1;
  if (factor) {
    for (const p of condensedPhases(m)) {
      tryCompile(`${fmt(a, `${m.key}(${p})`)} + ${a * z} H+(aq) -> ${fmt(a, `${ion.key}(aq)`)} + ${fmt((a * z) / 2, 'H2(g)')}`,
        { acidMetal: true, electrons: a * z, factor }, 'acid-metal');
    }
  }
  const wf = m.kin.waterFlux, hw = m.kin.hotWater;
  if (wf || hw) {
    for (const p of condensedPhases(m)) {
      tryCompile(`${fmt(a, `${m.key}(${p})`)} + ${a * z} H2O(l) -> ${fmt(a, `${ion.key}(aq)`)} + ${a * z} OH-(aq) + ${fmt((a * z) / 2, 'H2(g)')}`,
        // capped at 10× the room-temperature rate: beyond that, transport of water to the surface limits it
        wf ? { flux: { onset: 22, rate: wf / a, Ea: 30, rmax: (10 * wf) / a } } : { flux: { onset: 70, rate: hw / a, Ea: 60, rmax: (10 * hw) / a } }, 'water-metal');
    }
  }
  for (const n of metals) {
    if (n === m) continue;
    const ni = ION_OF(n.sym), y = ni.charge;
    const g = gcd(z, y);
    const am = y / g, an = z / g;
    tryCompile(`${fmt(am, `${m.key}(${mph(m)})`)} + ${fmt(an, `${ni.key}(aq)`)} -> ${fmt(am, `${ion.key}(aq)`)} + ${fmt(an, `${n.key}(${mph(n)})`)}`,
      { displace: true, electrons: am * z }, 'displace');
  }
}

// Binary compounds by composition, for the oxide / halide / sulfide families.
const binaries = (other) => SUBSTANCES.filter((s) => !s.elem && Object.keys(s.counts).length === 2 && s.counts[other]);

// Burning / oxidation in air.
for (const [eq, c] of COMBUSTION) tryCompile(eq, { combust: c }, 'combustion');
for (const [sym, [oxKey, c]] of Object.entries(METAL_OXIDES)) {
  const m = elementSub(sym), ox = SUB_BY_KEY[oxKey];
  const a = ox.counts[sym], b = ox.counts.O;
  // 2a M + b O₂ → 2 MaOb, reduced to lowest terms
  let cm = 2 * a, co = b, cx = 2;
  const g = gcd(gcd(cm, co), cx);
  cm /= g; co /= g; cx /= g;
  for (const p of condensedPhases(m)) {
    tryCompile(`${fmt(cm, `${m.key}(${p})`)} + ${fmt(co, 'O2(g)')} -> ${fmt(cx, `${oxKey}(s)`)}`, { combust: c }, 'combustion');
  }
}

// Halogens + elements → halides (2a M + b X₂ → 2 MaXb), choosing the highest
// halide where there are two (FeCl₃ rather than FeCl₂, as dry chlorine gives).
const HALOGENS = { F: 'F2', Cl: 'Cl2', Br: 'Br2', I: 'I2' };
for (const [X, X2] of Object.entries(HALOGENS)) {
  const xs = SUB_BY_KEY[X2];
  const best = {};
  for (const c of binaries(X)) {
    const M = Object.keys(c.counts).find((e) => e !== X);
    if (M === 'H') continue;
    const ratio = c.counts[X] / c.counts[M];
    if (!best[M] || ratio > best[M].ratio) best[M] = { c, ratio };
  }
  for (const [M, { c }] of Object.entries(best)) {
    const m = elementSub(M);
    if (!m) continue;
    const a = c.counts[M], b = c.counts[X];
    let cm = 2 * a, cx2 = b, cp = 2;
    const g = gcd(gcd(cm, cx2), cp);
    cm /= g; cx2 /= g; cp /= g;
    const alkali = m.cat === 'alkali', alkaline = m.cat === 'alkaline';
    const kin = X === 'F' ? { onset: -50, rate: 1e-3, Ea: 20 }
      : !m.metal && (M === 'P' || M === 'S' || M === 'C') ? { onset: 22, rate: 1e-3, Ea: 30 }
        : X === 'Cl' && alkali ? { onset: 22, rate: 1e-4, Ea: 40 }
          : X === 'Br' && alkali ? { onset: 22, rate: 1e-4, Ea: 40 }
            : X === 'Cl' && alkaline ? { onset: 22, rate: 1e-5, Ea: 50 }
              : X === 'I' ? { onset: 200, rate: 1e-6, Ea: 80 }
                : { onset: 250, rate: 1e-5, Ea: 100 };
    kin.rmax = 1e-3;
    for (const xp of ['g', 'l', 's'].filter((p) => xs.species[p] !== undefined && (p === xs.std || p === 'g'))) {
      for (const p of condensedPhases(m)) {
        tryCompile(`${fmt(cm, `${m.key}(${p})`)} + ${fmt(cx2, `${X2}(${xp})`)} -> ${fmt(cp, `${c.key}(${c.std === 'g' ? 'g' : c.std})`)}`,
          { flux: kin }, 'halogen');
      }
    }
  }
}
// Halogen displacement in solution: X₂ + 2Y⁻ → 2X⁻ + Y₂ (only where ΔG < 0).
for (const [X, X2] of Object.entries(HALOGENS)) {
  for (const [Y, Y2] of Object.entries(HALOGENS)) {
    if (X === Y || !ION_BY_KEY[`${Y}-`] || !ION_BY_KEY[`${X}-`]) continue;
    const xs = SUB_BY_KEY[X2], ys = SUB_BY_KEY[Y2];
    tryCompile(`${X2}(${xs.std}) + 2 ${Y}-(aq) -> 2 ${X}-(aq) + ${Y2}(${ys.std})`, { flux: { onset: 22, rate: 1e-4, Ea: 30 } }, 'halogen');
  }
}

// Oxides: dissolving in acid, reacting with water, being reduced by C, H₂ or Al.
for (const ox of binaries('O')) {
  const M = Object.keys(ox.counts).find((e) => e !== 'O');
  const m = elementSub(M);
  if (!m || !m.metal) continue;
  const a = ox.counts[M], b = ox.counts.O;
  const ion = ION_OF(M);
  const basic = ['alkali', 'alkaline'].includes(m.cat);
  if (ion && (2 * b) % (ion.charge * a) === 0 && ion.charge * a === 2 * b) {
    const rate = basic ? 1e-3 : M === 'Fe' ? 1e-7 : M === 'Al' ? 1e-8 : 1e-5;
    tryCompile(`${ox.key}(s) + ${2 * b} H+(aq) -> ${fmt(a, `${ion.key}(aq)`)} + ${fmt(b, 'H2O(l)')}`,
      { flux: { onset: 22, rate, Ea: 50 } }, 'acid-oxide');
    if (basic && M !== 'Be') {
      tryCompile(`${ox.key}(s) + ${fmt(b, 'H2O(l)')} -> ${fmt(a, `${ion.key}(aq)`)} + ${2 * b} OH-(aq)`,
        { flux: { onset: 22, rate: M === 'Mg' ? 1e-8 : 1e-3, Ea: 30, rmax: 1e-2 } }, 'oxide-water');
    }
  }
  // 2 MaOb + b C → 2a M + b CO₂ (smelting; the Ellingham diagram falls out of ΔG)
  tryCompile(`2 ${ox.key}(s) + ${fmt(b, 'C(s)')} -> ${2 * a} ${m.key}(${mph(m)}) + ${fmt(b, 'CO2(g)')}`,
    { flux: { onset: 800, rate: 1e-6, Ea: 180 } }, 'smelting');
  tryCompile(`${ox.key}(s) + ${fmt(b, 'H2(g)')} -> ${fmt(a, `${m.key}(${mph(m)})`)} + ${fmt(b, 'H2O(g)')}`,
    { flux: { onset: M === 'Cu' ? 250 : 450, rate: 1e-6, Ea: 80 } }, 'smelting');
  if (M !== 'Al') {
    // 3 MaOb + 2b Al → b Al₂O₃ + 3a M (thermite)
    tryCompile(`3 ${ox.key}(s) + ${2 * b} Al(s) -> ${fmt(b, 'Al2O3(s)')} + ${3 * a} ${m.key}(${mph(m)})`,
      { flux: { onset: 1300, rate: 2e-3, Ea: 200, rmax: 0.05 } }, 'thermite');
  }
}

// Explicit reactions.
for (const [eq, kin] of REACTIONS) tryCompile(eq, kin, 'explicit');

if (errors.length) {
  // A reaction that does not balance (or names something unknown) is a bug in
  // the data; refuse to run with it.
  throw new Error(`Reaction data errors:\n${errors.join('\n')}`);
}

// ---------- indexing ----------
// PAIR[a * NSPEC + b]: reactions between a particle of species a and a neighbour b
// (b = 0 means room air, b = WATER means a water particle with its solutes).
export const PAIR = new Map();
export const UNI = Array.from({ length: NSPEC }, () => []);
export const HOMO = [];
export const DISSOLVE_BY_SUB = new Map(); // solid substance index → dissolve reaction (for crystallising)
export const PRECIP = []; // dissolve reactions whose solid can precipitate inside a water particle

const speciesFor = (t) => {
  // A reactant written as (s) also matches the molten substance, and vice versa;
  // the actual phase's ΔH/ΔS are used at run time.
  const sub = SUBSTANCES[t.sub];
  if (t.phase === 'g') return [t.sp];
  return ['s', 'l'].map((p) => sub.species[p]).filter((x) => x !== undefined);
};
const addPair = (a, b, r, swap) => {
  const key = a * NSPEC + b;
  if (!PAIR.has(key)) PAIR.set(key, []);
  PAIR.get(key).push({ r, swap });
};

for (const r of RXNS) {
  if (r.type === 'homo') { HOMO.push(r); continue; }
  if (r.type === 'dissolve') {
    const t = r.cells[0];
    DISSOLVE_BY_SUB.set(t.sub, r);
    if (t.phase !== 'g') PRECIP.push(r);
    for (const a of speciesFor(t)) addPair(a, WATER, r, false);
    continue;
  }
  const [A, B] = r.cells;
  if (r.type === 'uni') {
    if (r.cat) for (const a of speciesFor(A)) for (const c of ['s', 'l'].map((p) => r.cat.species[p]).filter((x) => x !== undefined)) addPair(a, c, r, false);
    else for (const a of speciesFor(A)) UNI[a].push(r);
    continue;
  }
  if (r.cat) {
    for (const a of speciesFor(A)) for (const c of ['s', 'l'].map((p) => r.cat.species[p]).filter((x) => x !== undefined)) addPair(a, c, r, false);
    continue;
  }
  if (B) {
    for (const a of speciesFor(A)) for (const b of speciesFor(B)) { addPair(a, b, r, false); addPair(b, a, r, true); }
  } else if (r.hasWater || r.wet) {
    for (const a of speciesFor(A)) addPair(a, WATER, r, false);
  } else if (r.o2) {
    const o2 = SUB_BY_KEY.O2.species.g;
    for (const a of speciesFor(A)) { addPair(a, 0, r, false); addPair(a, o2, r, false); }
  } else {
    for (const a of speciesFor(A)) UNI[a].push(r);
  }
}

// ---------- thermodynamics at run time ----------
// ΔG = ΔH° − TΔS° + RT ln Q, with constant ΔH° and ΔS° (a standard approximation).
export const dG0 = (r, Tk) => r.dH - Tk * r.dS;

export const AIR_ACTIVITY = { O2: AIR.O2, N2: AIR.N2, CO2: AIR.CO2, H2O: AIR.H2O };
export { GAS_MOL, FARADAY, molarMass };

export function reactionCount() { return RXNS.length; }

// Flat index for the hot loop: PAIR_IDX[a * NSPEC + b] → slot in PAIR_LIST (or -1).
export const PAIR_IDX = new Int32Array(NSPEC * NSPEC).fill(-1);
export const PAIR_LIST = [];
for (const [key, list] of PAIR) {
  PAIR_IDX[key] = PAIR_LIST.length;
  PAIR_LIST.push(list);
}
for (const r of RXNS) {
  r.firstAq = r.reactants.find((t) => t.kind === 'aq')?.ion ?? 0; // quick "is it even there" check
}
