// Element definitions for the sandbox.
//
// Numbers are based on real material data where the simulation can use them:
//   density   g/cm³ at ~22 °C. Gases use their real density too (air ≈ 0.0012),
//             so heavy gases like CO₂ sink and light ones like H₂ rise.
//   temp      °C a freshly drawn particle starts at (default: room temperature).
//   high/low  phase changes at the real melting / boiling / freezing point:
//             { t: °C, to: element key, p: chance per frame once past t }.
//             Molten anything becomes LAVA with ctype = the material, and
//             solidifies again at that material's `freeze` point (default: melt point).
//   ignite    real autoignition temperature (°C); a flame must be at least this hot.
//   detonateTemp  temperature at which an explosive goes off by heat alone.
//   shock     explosive that a blast or spark sets off (blasting-cap sensitive).
//
// Values that are game abstractions rather than measurements:
//   cond      heat conductivity on a 0–1 scale (log-ish: air 0.08, wood 0.12, water 0.4, iron 0.9, copper 1).
//   hc        heat capacity per particle relative to water (= 1). Gases are clamped to
//             0.25 because a real value (~0.0003) would make the heat solver unstable.
//   flammable chance per frame of catching when a hot enough flame touches it.
//   burn      [min, max] frames a burning particle lasts.
//   explosive blast radius in cells.
//   carbon    fuel contains carbon, so burning it makes CO₂ and soot.

import { ELEMENT_DATA, MOLECULE_ATOMS } from './periodic.js';

export const AMBIENT = 22;
export const AIR_DENSITY = 0.0012;
export const ST = { NONE: 0, SOLID: 1, POWDER: 2, LIQUID: 3, GAS: 4, ENERGY: 5 };

// Palette layout. An item is an element key, or { key, sub, sub2, name } for a
// preset compound (sub = cation/main element, sub2 = anion element, by symbol).
export const CATEGORIES = [
  { id: 'powders', name: 'Powders', items: ['SAND', 'SALT', 'SNOW', 'STONE', 'ASH', 'RUST', 'BAKINGSODA', 'DRYICE', 'MGO', 'C', 'S'] },
  { id: 'liquids', name: 'Liquids', items: ['WATER', 'SALTWATER', 'OIL', 'ACID', 'LYE', 'LAVA', 'LN2', 'Hg', 'Br'] },
  { id: 'gases', name: 'Gases', items: ['FIRE', 'STEAM', 'SMOKE', 'METHANE', 'HYDROGEN', 'OXYGEN', 'N', 'CO2', 'He', 'Cl'] },
  { id: 'solids', name: 'Solids', items: ['WALL', 'BRICK', 'WOOD', 'PLANT', 'GLASS', 'ICE'] },
  { id: 'elements', name: 'Elements', periodic: true,
    items: ['HYDROGEN', 'He', 'C', 'N', 'OXYGEN', 'SODIUM', 'MAGNESIUM', 'Al', 'Si', 'P', 'S', 'Cl', 'K', 'Ca', 'METAL',
      'COPPER', 'Zn', 'Ag', 'Sn', 'I', 'W', 'Pt', 'Au', 'Hg', 'Pb', 'U'] },
  { id: 'chem', name: 'Chemicals', items: [
    'ACID', { key: 'ACID', sub2: 'S', name: 'Sulfuric acid' }, { key: 'ACID', sub2: 'N', name: 'Nitric acid' },
    { key: 'ACID', sub2: 'F', name: 'Hydrofluoric acid' }, 'LYE', { key: 'LYE', sub: 'Ca', name: 'Limewater' },
    'BAKINGSODA', { key: 'SALT', sub: 'Ca', sub2: 'C', name: 'Limestone' }, { key: 'OXIDE', sub: 'Ca', name: 'Quicklime' },
    { key: 'OXIDE', sub: 'COPPER', name: 'Copper oxide' },
    { key: 'SALTWATER', sub: 'COPPER', sub2: 'S', name: 'Copper sulfate (aq)' },
    { key: 'SALTWATER', sub: 'Ag', sub2: 'N', name: 'Silver nitrate (aq)' },
    { key: 'SALTWATER', sub: 'Pb', sub2: 'N', name: 'Lead nitrate (aq)' },
    { key: 'SALTWATER', sub: 'K', sub2: 'I', name: 'Potassium iodide (aq)' },
    { key: 'SALTWATER', sub: 'Ba', sub2: 'Cl', name: 'Barium chloride (aq)' },
    'SO2', 'H2S'] },
  { id: 'explosive', name: 'Explosive', items: ['GUNPOWDER', 'NITRO', 'TNT', 'THERMITE'] },
  { id: 'electric', name: 'Electric', items: ['BATTERY', 'LAMP', 'METAL', 'COPPER', 'Ne', 'Ar'] },
  { id: 'special', name: 'Special', items: ['CLONE', 'VOID', 'HEATER', 'COOLER'] },
  { id: 'tools', name: 'Tools' },
];

// Render hints (used by render.js)
export const R = { PLAIN: 0, FIRE: 1, FADE: 2, CONDUCTOR: 3, LAMP: 4, CLONE: 5, MOLTEN: 6, DISCHARGE: 7 };

// NOTE: element ids are stored in save files, so new elements must be appended
// at the end of this list, never inserted in the middle.
const defs = [
  { key: 'EMPTY', name: 'Air', state: ST.NONE, color: [12, 13, 18], cond: 0.08, hc: 0.25, density: AIR_DENSITY,
    formula: 'N₂ + O₂' },

  { key: 'SAND', name: 'Sand', formula: 'SiO₂', state: ST.POWDER, color: [222, 196, 128], vary: 18,
    density: 2.65, cond: 0.25, hc: 0.3, high: { t: 1713, to: 'LAVA', ctype: 'GLASS' },
    desc: 'Quartz grains. Sinks in water. Melts at 1713°C and cools into glass.' },
  { key: 'SALT', name: 'Salt', formula: 'NaCl', state: ST.POWDER, color: [236, 236, 240], vary: 12,
    density: 2.16, cond: 0.5, hc: 0.45, compound: 'SALT', defSub: 'Na', defSub2: 'Cl',
    desc: 'Dissolves in water. Melts ice down to -21°C. Melts at 801°C.' },
  { key: 'SNOW', name: 'Snow', formula: 'H₂O', state: ST.POWDER, color: [228, 238, 252], vary: 10,
    density: 0.5, cond: 0.12, hc: 0.15, temp: -10, high: { t: 0, to: 'WATER', p: 0.02 },
    desc: 'Ice crystals. Floats on water and melts above 0°C.' },
  { key: 'STONE', name: 'Stone', formula: 'basalt', state: ST.POWDER, color: [128, 124, 120], vary: 14,
    density: 3.0, cond: 0.5, hc: 0.55, high: { t: 1200, to: 'LAVA' }, freeze: 1000,
    desc: 'Volcanic rock gravel. Melts at 1200°C; lava solidifies below 1000°C.' },
  { key: 'ASH', name: 'Ash', formula: 'mostly CaCO₃, K₂CO₃', state: ST.POWDER, color: [92, 90, 88], vary: 16,
    density: 0.6, cond: 0.1, hc: 0.2, desc: 'What is left after wood burns. Light enough to float for a while.' },

  { key: 'WATER', name: 'Water', formula: 'H₂O', state: ST.LIQUID, color: [40, 110, 230], vary: 8,
    density: 1.0, cond: 0.4, hc: 1.0, spread: 6,
    high: { t: 100, to: 'STEAM', p: 0.08 }, low: { t: 0, to: 'ICE', p: 0.02 },
    desc: 'Boils at 100°C, freezes at 0°C. Pure water barely conducts electricity.' },
  { key: 'SALTWATER', compound: 'SOLUTION', defSub: 'Na', defSub2: 'Cl', name: 'Brine', formula: 'NaCl(aq)', state: ST.LIQUID, color: [64, 134, 212], vary: 8,
    density: 1.2, cond: 0.4, hc: 0.9, spread: 6, conductive: true,
    high: { t: 108, to: 'STEAM', p: 0.08 }, low: { t: -21, to: 'ICE', p: 0.02 },
    desc: 'Saturated salt water. Boils at 108°C, freezes at -21°C, conducts electricity, rusts iron fast.' },
  { key: 'OIL', carbon: true, name: 'Oil', formula: 'CₙH₂ₙ₊₂', state: ST.LIQUID, color: [74, 52, 26], vary: 6,
    density: 0.87, cond: 0.2, hc: 0.4, spread: 4, flammable: 0.2, ignite: 260, burn: [40, 90], burnTemp: 1000,
    waterproofFire: true, burnsInto: [['FIRE', 0.5], ['SMOKE', 0.3], ['CO2', 0.2]],
    desc: 'Floats on water. Water will not put an oil fire out; CO₂ will.' },
  { key: 'ACID', name: 'Acid (HCl)', formula: 'HCl(aq)', state: ST.LIQUID, color: [150, 236, 80], vary: 10,
    density: 1.18, cond: 0.4, hc: 0.8, spread: 5, conductive: true, compound: 'ACID', defSub2: 'Cl',
    desc: 'Hydrochloric acid. Dissolves iron, magnesium and rust (releasing H₂), fizzes with baking soda, '
      + 'neutralises lye. Does not attack glass, copper, wood or stone.' },
  { key: 'LAVA', generic: true, name: 'Lava', formula: 'molten', state: ST.LIQUID, color: [255, 96, 20], vary: 20,
    density: 2.7, cond: 0.5, hc: 0.7, spread: 2, visc: 0.35, temp: 1200, render: R.MOLTEN,
    desc: 'Molten rock, or anything else melted. Cools back into what it was.' },
  { key: 'LN2', name: 'Liquid N₂', formula: 'N₂ (l)', state: ST.LIQUID, color: [196, 232, 255], vary: 6,
    density: 0.807, cond: 0.3, hc: 0.4, spread: 6, temp: -196, mat: 'N',
    desc: 'Boils at -196°C into nitrogen, which is just air. Freezes CO₂ into dry ice.' },

  { key: 'STEAM', name: 'Steam', formula: 'H₂O (g)', state: ST.GAS, color: [200, 210, 228], vary: 10,
    density: 0.00075, cond: 0.2, hc: 0.25, temp: 110, low: { t: 99, to: 'WATER', p: 0.01 },
    desc: 'Lighter than air. Rises, cools and condenses back into water.' },
  { key: 'SMOKE', name: 'Smoke', formula: 'soot + air', state: ST.GAS, color: [78, 78, 84], vary: 8,
    density: 0.0013, cond: 0.1, hc: 0.25, life: [80, 180], render: R.FADE,
    desc: 'Soot in air. Hot smoke rises; cool smoke drifts and settles.' },
  { key: 'METHANE', carbon: true, name: 'Methane', formula: 'CH₄', state: ST.GAS, color: [150, 190, 120], vary: 8, alpha: 0.45,
    density: 0.00066, cond: 0.12, hc: 0.25, mp: -182.5, bp: -161.5, flammable: 0.9, ignite: 537, burn: [1, 3], burnTemp: 1950, burnColor: [110, 150, 255],
    burnsInto: [['FIRE', 0.5], ['CO2', 0.25], ['STEAM', 0.25]],
    desc: 'Natural gas. Lighter than air. Ignites at 537°C or from a spark; burns to CO₂ and water.' },
  { key: 'FIRE', name: 'Fire', formula: 'hot gas', state: ST.ENERGY, color: [255, 140, 30],
    density: AIR_DENSITY, cond: 0.3, hc: 0.25, temp: 900, life: [18, 40], render: R.FIRE,
    desc: 'Burning gas at about 900°C. Ignites anything whose ignition point is lower.' },

  { key: 'WALL', name: 'Wall', state: ST.SOLID, color: [110, 112, 124], vary: 6,
    cond: 0, hc: 1, indestructible: true, strong: true, desc: 'Indestructible. Blocks heat completely.' },
  { key: 'BRICK', name: 'Brick', formula: 'fired clay', state: ST.SOLID, color: [152, 76, 62], vary: 14,
    cond: 0.35, hc: 0.45, high: { t: 1400, to: 'LAVA' }, desc: 'Sturdy building block. Melts around 1400°C.' },
  { key: 'WOOD', carbon: true, name: 'Wood', formula: 'cellulose', state: ST.SOLID, color: [130, 82, 40], vary: 14,
    cond: 0.12, hc: 0.3, flammable: 0.05, ignite: 300, burn: [150, 260], burnTemp: 600,
    burnsInto: [['FIRE', 0.5], ['ASH', 0.3], ['CO2', 0.1], ['SMOKE', 0.1]],
    desc: 'Ignites around 300°C, burns slowly and leaves ash.' },
  { key: 'PLANT', carbon: true, name: 'Plant', formula: 'cellulose + H₂O', state: ST.SOLID, color: [50, 170, 60], vary: 20,
    cond: 0.3, hc: 0.9, flammable: 0.08, ignite: 260, burn: [30, 60], burnTemp: 500,
    burnsInto: [['FIRE', 0.6], ['ASH', 0.2], ['STEAM', 0.2]],
    desc: 'Grows into water and turns CO₂ into oxygen (photosynthesis).' },
  { key: 'GLASS', name: 'Glass', formula: 'SiO₂ (amorphous)', state: ST.SOLID, color: [168, 212, 218], vary: 4,
    cond: 0.45, hc: 0.5, high: { t: 1400, to: 'LAVA' }, freeze: 1000,
    desc: 'Unaffected by hydrochloric acid. Melts around 1400°C.' },
  { key: 'ICE', name: 'Ice', formula: 'H₂O (s)', state: ST.SOLID, color: [172, 216, 250], vary: 6,
    cond: 0.55, hc: 0.45, temp: -20, high: { t: 0, to: 'WATER', p: 0.01 },
    desc: 'Melts above 0°C. Salt melts it even below freezing.' },
  { key: 'METAL', name: 'Iron', formula: 'Fe', state: ST.SOLID, color: [150, 160, 176], vary: 6,
    cond: 0.9, hc: 0.84, conductive: true, strong: true, high: { t: 1538, to: 'LAVA' }, render: R.CONDUCTOR,
    desc: 'Conducts heat and electricity. Melts at 1538°C. Rusts in water, much faster in brine. Dissolves in acid.' },

  { key: 'GUNPOWDER', carbon: true, name: 'Gunpowder', formula: 'KNO₃ + C + S', state: ST.POWDER, color: [72, 72, 84], vary: 20,
    density: 1.7, cond: 0.25, hc: 0.35, explosive: 3, detonateTemp: 430, products: ['SMOKE', 'CO2'],
    desc: 'Black powder. Carries its own oxidiser, so it burns even underwater. Ignites at ~430°C or a spark.' },
  { key: 'NITRO', carbon: true, name: 'Nitroglycerin', formula: 'C₃H₅N₃O₉', state: ST.LIQUID, color: [220, 230, 90], vary: 6,
    density: 1.6, cond: 0.3, hc: 0.5, spread: 4, explosive: 7, detonateTemp: 218, shock: true,
    products: ['CO2', 'STEAM'], desc: 'Extremely unstable. Detonates at 218°C, from a blast, or from a spark.' },
  { key: 'TNT', carbon: true, name: 'TNT', formula: 'C₇H₅N₃O₆', state: ST.SOLID, color: [190, 40, 52], vary: 8,
    cond: 0.25, hc: 0.4, explosive: 6, shock: true, products: ['SMOKE', 'CO2'],
    flammable: 0.03, ignite: 300, burn: [100, 200], burnTemp: 700, burnsInto: [['SMOKE', 0.6], ['FIRE', 0.4]],
    desc: 'Very stable: fire only makes it burn. It needs a blast or a spark (blasting cap) to detonate.' },

  { key: 'BATTERY', name: 'Battery', state: ST.SOLID, color: [232, 190, 40], vary: 4,
    cond: 0.3, hc: 0.5, strong: true, desc: 'Sends a steady stream of sparks into touching conductors.' },
  { key: 'LAMP', name: 'Lamp', state: ST.SOLID, color: [72, 68, 52], vary: 4,
    cond: 0.5, hc: 0.5, conductive: true, render: R.LAMP, desc: 'Conducts sparks and lights up when powered.' },

  { key: 'CLONE', name: 'Cloner', state: ST.SOLID, color: [176, 156, 44], vary: 6,
    cond: 0.3, hc: 1, indestructible: true, strong: true, render: R.CLONE,
    desc: 'Copies the first element that touches it, forever.' },
  { key: 'VOID', name: 'Void', state: ST.SOLID, color: [70, 24, 84], vary: 10,
    cond: 0, hc: 1, indestructible: true, strong: true, desc: 'Deletes anything that touches it.' },
  { key: 'HEATER', name: 'Heater', state: ST.SOLID, color: [200, 64, 40], vary: 4,
    cond: 0.6, hc: 1, fixedTemp: 600, strong: true, desc: 'Always 600°C.' },
  { key: 'COOLER', name: 'Cooler', state: ST.SOLID, color: [60, 112, 204], vary: 4,
    cond: 0.6, hc: 1, fixedTemp: -120, strong: true, desc: 'Always -120°C.' },

  // ---------- added in v2 (append only) ----------
  { key: 'HYDROGEN', name: 'Hydrogen', formula: 'H₂', state: ST.GAS, color: [220, 230, 255], vary: 6, alpha: 0.3,
    density: 0.000083, cond: 0.25, hc: 0.25, flammable: 0.95, ignite: 500, burn: [1, 2], burnTemp: 2000, burnColor: [190, 205, 255],
    burnsInto: [['FIRE', 0.4], ['STEAM', 0.6]],
    desc: 'Lightest gas: shoots upward. Ignites at 500°C or from a spark and burns into water.' },
  { key: 'OXYGEN', name: 'Oxygen', formula: 'O₂', state: ST.GAS, color: [140, 190, 255], vary: 6, alpha: 0.3,
    density: 0.00132, cond: 0.08, hc: 0.25,
    desc: 'Slightly heavier than air. Does not burn itself, but makes fires burn hotter and faster.' },
  { key: 'CO2', name: 'CO₂', formula: 'CO₂', state: ST.GAS, color: [200, 200, 200], vary: 6, alpha: 0.25,
    density: 0.00182, cond: 0.06, hc: 0.25, low: { t: -78.5, to: 'DRYICE', p: 0.05 },
    desc: 'Carbon dioxide. Heavier than air, so it sinks and pools. Smothers fires. Freezes at -78.5°C.' },
  { key: 'DRYICE', name: 'Dry Ice', formula: 'CO₂ (s)', state: ST.POWDER, color: [235, 240, 245], vary: 6,
    density: 1.56, cond: 0.15, hc: 0.3, temp: -80, high: { t: -78.5, to: 'CO2', p: 0.01 },
    desc: 'Frozen CO₂ at -78.5°C. Turns straight into gas (sublimates) instead of melting.' },
  { key: 'RUST', name: 'Rust', formula: 'Fe₂O₃', state: ST.POWDER, color: [150, 70, 40], vary: 16,
    density: 5.2, cond: 0.2, hc: 0.5, high: { t: 1565, to: 'LAVA' },
    desc: 'Iron oxide. Forms when iron sits in water. Dissolves in acid.' },
  { key: 'BAKINGSODA', name: 'Baking Soda', formula: 'NaHCO₃', state: ST.POWDER, color: [246, 246, 236], vary: 6,
    density: 2.2, cond: 0.3, hc: 0.3,
    desc: 'Sodium bicarbonate. Fizzes with acid: NaHCO₃ + HCl → NaCl + H₂O + CO₂.' },
  { key: 'LYE', compound: 'BASE', defSub: 'Na', name: 'Lye', formula: 'NaOH(aq)', state: ST.LIQUID, color: [196, 186, 236], vary: 6,
    density: 1.33, cond: 0.4, hc: 0.85, spread: 5, conductive: true, high: { t: 115, to: 'STEAM', p: 0.05 },
    desc: 'Sodium hydroxide solution, a strong base. Neutralises acid into salt water, releasing heat.' },
  { key: 'COPPER', name: 'Copper', formula: 'Cu', state: ST.SOLID, color: [194, 112, 62], vary: 8,
    cond: 1.0, hc: 0.82, conductive: true, strong: true, high: { t: 1085, to: 'LAVA' }, render: R.CONDUCTOR,
    desc: 'Best conductor of heat here. Does not rust and does not react with hydrochloric acid. Melts at 1085°C.' },
  { key: 'SODIUM', name: 'Sodium', formula: 'Na', state: ST.POWDER, color: [204, 208, 214], vary: 6,
    density: 0.97, cond: 0.8, hc: 0.3, conductive: true, high: { t: 97.8, to: 'LAVA' }, render: R.CONDUCTOR,
    flammable: 0.3, ignite: 125, burn: [40, 80], burnTemp: 800, burnColor: [255, 196, 60], waterReactive: true,
    burnsInto: [['OXIDE_SELF', 0.75], ['FIRE', 0.25]],
    desc: 'Soft alkali metal lumps, light enough to float on water, where they react violently: '
      + '2Na + 2H₂O → 2NaOH + H₂, and the hydrogen ignites. Safe under oil.' },
  { key: 'MAGNESIUM', name: 'Magnesium', formula: 'Mg', state: ST.SOLID, color: [190, 194, 200], vary: 6,
    cond: 0.85, hc: 0.45, conductive: true, high: { t: 650, to: 'LAVA' }, render: R.CONDUCTOR,
    flammable: 0.4, ignite: 600, burn: [50, 90], burnTemp: 3100, burnColor: [255, 255, 255],
    selfOxidizing: true, waterReactive: true, burnsInto: [['MGO', 0.7], ['FIRE', 0.3]],
    desc: 'Burns blinding white at ~3100°C. Water and CO₂ make it worse, not better. Hot enough to light thermite.' },
  { key: 'MGO', name: 'Magnesia', formula: 'MgO', state: ST.POWDER, color: [245, 245, 245], vary: 4,
    density: 3.58, cond: 0.3, hc: 0.5, high: { t: 2852, to: 'LAVA' }, desc: 'White magnesium oxide ash.' },
  { key: 'THERMITE', name: 'Thermite', formula: 'Fe₂O₃ + 2Al', state: ST.POWDER, color: [128, 92, 84], vary: 18,
    density: 4.0, cond: 0.2, hc: 0.5, flammable: 0.9, ignite: 1500, burn: [15, 30], burnTemp: 2500,
    selfOxidizing: true, burnsInto: [['LAVA', 0.6, 'METAL'], ['FIRE', 0.4]],
    desc: 'Needs ~1500°C to ignite (an ordinary flame is not enough), then burns at 2500°C into molten iron.' },
];

// ---------- generated: the rest of the periodic table ----------

const SUBSCRIPT = '₀₁₂₃₄₅₆₇₈₉';
export const subscript = (n) => String(n).replace(/\d/g, (c) => SUBSCRIPT[c]);

const EXISTING = { H: 'HYDROGEN', O: 'OXYGEN', Na: 'SODIUM', Mg: 'MAGNESIUM', Fe: 'METAL', Cu: 'COPPER' };
const METAL_CATS = new Set(['alkali', 'alkaline', 'transition', 'post', 'lanthanide', 'actinide']);
const CAT_NAMES = {
  alkali: 'Alkali metal', alkaline: 'Alkaline earth metal', transition: 'Transition metal', post: 'Post-transition metal',
  metalloid: 'Metalloid', nonmetal: 'Nonmetal', halogen: 'Halogen', noble: 'Noble gas', lanthanide: 'Lanthanide', actinide: 'Actinide',
};
const CAT_COND = { alkali: 0.7, alkaline: 0.7, transition: 0.8, post: 0.7, lanthanide: 0.4, actinide: 0.45, metalloid: 0.4, nonmetal: 0.15, halogen: 0.1, noble: 0.1 };
const STATE_OF = { g: ST.GAS, l: ST.LIQUID, p: ST.POWDER, s: ST.SOLID };
const fmtT = (t) => `${Math.round(t * 10) / 10}°C`;
const MOLAR_VOLUME = 24.2; // litres per mole of gas at 22 °C, 1 atm

function describeElement(d) {
  const parts = [`${CAT_NAMES[d.chem]}, element ${d.z}.`];
  if (d.sublimes) parts.push(`Turns straight to gas at ${fmtT(d.bp)}.`);
  else if (d.bp != null) parts.push(`Melts at ${fmtT(d.mp)}, boils at ${fmtT(d.bp)}.`);
  if (d.ignite !== undefined && d.ignite <= 25) parts.push('Catches fire on contact with air: store it under oil.');
  else if (d.ignite !== undefined && d.z !== 1) parts.push(`Burns in air above ${fmtT(d.ignite)}.`);
  if (d.water >= 0.3) parts.push('Reacts explosively with water.');
  else if (d.water >= 0.04) parts.push('Reacts vigorously with water, giving hydrogen.');
  else if (d.water) parts.push('Reacts slowly with water.');
  else if (d.hotWater) parts.push('Reacts with hot water.');
  if (d.metal && d.e0 !== undefined) {
    if (d.passive) parts.push('An oxide film protects it from hydrochloric acid (not from HF).');
    else if (d.e0 < 0 && !d.water) parts.push('Dissolves in acids, releasing hydrogen.');
    else if (d.e0 >= 0.7) parts.push('Noble metal: resists acids and corrosion.');
  }
  if (d.halogen !== undefined) parts.push('Reacts with metals to form salts; displaces less reactive halogens.');
  if (d.discharge) parts.push('Inert. Glows when electricity passes through it.');
  if (d.decay) parts.push('Radioactive: decays noticeably.');
  else if (d.radioactive) parts.push('Radioactive, but with a half-life far too long to see here.');
  if (d.trace) parts.push('Found in nature only in trace amounts.');
  return parts.join(' ');
}

for (const [z, sym, name, mass, cat, phase, mp, bp, density, color, x] of ELEMENT_DATA) {
  const existing = EXISTING[sym];
  const d = existing ? defs.find((k) => k.key === existing) : { key: sym, name };
  const atoms = MOLECULE_ATOMS[sym] && phase === 'g' ? MOLECULE_ATOMS[sym] : 1;
  Object.assign(d, x, {
    z, sym, mass, chem: cat, metal: METAL_CATS.has(cat),
    mp: x.sublimes ? null : mp, bp, molMass: mass * (MOLECULE_ATOMS[sym] || 1),
  });
  delete d.high;
  delete d.low;
  delete d.ignite;
  if (x.ignite !== undefined) d.ignite = x.ignite;
  if (x.flame) d.burnColor = x.flame;
  if (!existing) {
    d.state = STATE_OF[phase];
    d.formula = atoms > 1 ? sym + subscript(atoms) : sym;
    d.color = color;
    d.vary = phase === 'g' ? 6 : 8;
    d.density = phase === 'g' ? (mass * atoms) / MOLAR_VOLUME / 1000 : density;
    d.cond = x.cond ?? (phase === 'g' ? (sym === 'He' ? 0.25 : 0.08) : CAT_COND[cat]);
    d.hc = phase === 'g' ? 0.25 : Math.min(1.2, Math.max(0.15, (density * 25) / mass / 4.18)); // Dulong–Petit
    if (phase === 'g') d.alpha = cat === 'noble' ? 0.18 : sym === 'N' ? 0.1 : sym === 'Cl' ? 0.6 : 0.4;
    if (phase === 'l') d.spread = sym === 'Hg' ? 3 : 5;
    if (d.metal || sym === 'C') d.conductive = true;
    if (d.metal && d.state === ST.SOLID) d.strong = true;
    if (d.metal) d.render = R.CONDUCTOR;
    if (cat === 'noble') { d.conductive = true; d.render = R.DISCHARGE; }
    if (x.ignite !== undefined) {
      d.flammable = 0.3;
      d.burn = [40, 90];
      d.burnTemp = x.burnTemp ?? 1500;
      d.burnsInto = [['OXIDE_SELF', 0.75], ['FIRE', 0.25]];
    }
  }
  if (sym === 'C') { d.burnsInto = [['CO2', 0.6], ['FIRE', 0.4]]; d.carbon = true; }
  if (sym === 'S') d.burnsInto = [['SO2', 0.7], ['FIRE', 0.3]];
  if (sym === 'P') d.burnsInto = [['P4O10', 0.7], ['FIRE', 0.3]];
  d.desc = existing ? d.desc : describeElement(d);
  if (!existing) defs.push(d);
}

// ---------- generic compounds ----------
// These carry their elements in per-particle fields: sub (cation / main element)
// and sub2 (anion element). Names, formulas, colours and gas densities are
// worked out from that composition in chem.js.
defs.push(
  { key: 'OXIDE', name: 'Oxide', compound: 'OXIDE', defSub: 'Al', state: ST.POWDER, color: [236, 236, 236], vary: 10,
    density: 4, cond: 0.3, hc: 0.5, desc: 'An element combined with oxygen.' },
  { key: 'SULFIDE', name: 'Sulfide', compound: 'SULFIDE', defSub: 'METAL', state: ST.POWDER, color: [55, 55, 58], vary: 10,
    density: 5, cond: 0.3, hc: 0.5, desc: 'A metal combined with sulfur. Releases H₂S in acid.' },
  { key: 'HYDROXIDE', name: 'Hydroxide', compound: 'HYDROXIDE', defSub: 'COPPER', state: ST.POWDER, color: [236, 236, 236], vary: 8,
    density: 3, cond: 0.3, hc: 0.6, desc: 'An insoluble metal hydroxide precipitate.' },
  { key: 'HXGAS', name: 'Hydrogen halide', compound: 'HX', defSub2: 'Cl', state: ST.GAS, color: [200, 230, 200], vary: 6,
    alpha: 0.35, density: 0.0015, cond: 0.1, hc: 0.25, desc: 'Acidic gas. Dissolves in water to make an acid.' },
  { key: 'SO2', name: 'Sulfur dioxide', formula: 'SO₂', state: ST.GAS, color: [225, 225, 190], vary: 6, alpha: 0.3,
    density: 64.07 / MOLAR_VOLUME / 1000, cond: 0.06, hc: 0.25, mp: -72, bp: -10,
    desc: 'Choking gas from burning sulfur. Heavier than air. Forms sulfuric acid (acid rain) with water and air.' },
  { key: 'P4O10', name: 'Phosphorus pentoxide', formula: 'P₄O₁₀', state: ST.POWDER, color: [250, 250, 250], vary: 4,
    density: 2.39, cond: 0.2, hc: 0.4, mp: null, bp: 360,
    desc: 'White smoke from burning phosphorus. Reacts violently with water to make phosphoric acid.' },
  { key: 'H2S', name: 'Hydrogen sulfide', formula: 'H₂S', carbon: false, state: ST.GAS, color: [220, 220, 170], vary: 6, alpha: 0.3,
    density: 34.08 / MOLAR_VOLUME / 1000, cond: 0.08, hc: 0.25, mp: -82, bp: -60,
    flammable: 0.9, ignite: 232, burn: [1, 3], burnTemp: 1200, burnColor: [110, 130, 255], burnsInto: [['SO2', 0.5], ['STEAM', 0.5]],
    desc: 'Rotten-egg gas. Toxic and flammable; burns to SO₂ and water.' },
  { key: 'NO2', name: 'Nitrogen dioxide', formula: 'NO₂', state: ST.GAS, color: [160, 70, 30], vary: 6, alpha: 0.6,
    density: 46.01 / MOLAR_VOLUME / 1000, cond: 0.06, hc: 0.25, mp: -11.2, bp: 21.2,
    desc: 'Brown toxic gas given off when nitric acid attacks metals. Liquefies below 21°C.' },
  { key: 'VAPOR', name: 'Vapour', generic: true, state: ST.GAS, color: [220, 220, 220], vary: 6, alpha: 0.4,
    density: 0.003, cond: 0.08, hc: 0.25, desc: 'A substance boiled into gas.' },
  { key: 'FROZEN', name: 'Frozen', generic: true, state: ST.SOLID, color: [230, 230, 240], vary: 6,
    cond: 0.3, hc: 0.5, desc: 'A substance frozen solid.' },
);

export const E = {};
defs.forEach((d, i) => {
  d.id = i;
  E[d.key] = i;
  d.vary ??= 0;
  d.density ??= 1;
  d.cond ??= 0.3;
  d.hc ??= 0.5;
  d.spread ??= 0;
  d.render ??= R.PLAIN;
  // Keep the explicit heat solver stable: a particle's heat capacity must be
  // large enough relative to its conductivity.
  d.hc = Math.max(d.hc, d.cond * 0.6);
});
for (const [sym, key] of Object.entries(EXISTING)) E[sym] = E[key];
if (defs.length > 255) throw new Error('Too many species for the 8-bit save format');

// Resolve string references into ids now that every species has one.
const ref = (k) => (k === 'OXIDE_SELF' ? -1 : E[k]);
for (const d of defs) {
  for (const k of ['high', 'low']) {
    if (d[k]) {
      d[k].to = E[d[k].to];
      d[k].p ??= 1;
      if (d[k].ctype) d[k].ctype = E[d[k].ctype];
    }
  }
  if (d.burnsInto) d.burnsInto = d.burnsInto.map(([key, w, ctype]) => [ref(key), w, ctype ? E[ctype] : 0]);
  if (d.products) d.products = d.products.map((k) => E[k]);
  if (d.decay) d.decay = { ...d.decay, to: E[d.decay.to] };
  if (d.mat) d.mat = E[d.mat];
  if (d.defSub) d.defSub = E[d.defSub];
  if (d.defSub2) d.defSub2 = E[d.defSub2];
}
defs[E.N].forms = { 1: E.LN2 };
defs[E.N].pp = 0.01;

for (const c of CATEGORIES) {
  if (!c.items) continue;
  c.items = c.items.map((it) => {
    const o = typeof it === 'string' ? { key: it } : it;
    if (E[o.key] === undefined) throw new Error(`Unknown palette item ${o.key}`);
    return { id: E[o.key], sub: o.sub ? E[o.sub] : 0, sub2: o.sub2 ? E[o.sub2] : 0, name: o.name };
  });
}

// Give every species object the same set of keys in the same order, so the
// JavaScript engine can optimise property reads in the simulation loop.
const ALL_KEYS = [...new Set(['id', 'hasPhase', 'fixedPhase', 'behave', ...defs.flatMap((d) => Object.keys(d))])];
// Objects built with many computed keys end up as slow hash maps in V8; using one
// as a prototype makes the engine convert it back to a fast object.
function toFast(o) {
  function F() {}
  F.prototype = o;
  return new F() && o;
}
for (let k = 0; k < defs.length; k++) {
  const o = {};
  for (const key of ALL_KEYS) o[key] = defs[k][key];
  defs[k] = toFast(o);
}
toFast(E);

export const ELEMENTS = defs;
// Species id for each atomic number.
export const BY_Z = [];
for (const d of defs) if (d.z) BY_Z[d.z] = d.id;

// Flat lookup tables for the hot loops.
export const STATE = Uint8Array.from(defs, (d) => d.state);
export const DENSITY = Float32Array.from(defs, (d) => d.density);
export const COND = Float32Array.from(defs, (d) => d.cond);
export const INV_HC = Float32Array.from(defs, (d) => 1 / d.hc);

export const TOOLS = [
  { id: 'erase', name: 'Eraser', color: [40, 40, 48], desc: 'Remove particles. (Right-click erases with any tool.)' },
  { id: 'heat', name: 'Heat', color: [230, 90, 40], desc: 'Raise the temperature under the brush.' },
  { id: 'cool', name: 'Cool', color: [60, 150, 240], desc: 'Lower the temperature under the brush.' },
  { id: 'spark', name: 'Spark', color: [255, 240, 120], desc: 'Electrify conductors under the brush.' },
];
