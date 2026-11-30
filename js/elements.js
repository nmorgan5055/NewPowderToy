// Species definitions for the sandbox: hand-made materials, the 94 natural
// elements (generated from periodic.js) and generic compounds.
//
// Everything is in physical units. One particle (cell) is 1 cm³ of material.
//   density   g/cm³ at 22 °C (gases: their real density, air ≈ 0.0012)
//   k         thermal conductivity, W/(m·K)
//   cv        volumetric heat capacity, J/(cm³·K)  (= J/K per particle)
//   eps       thermal emissivity (radiative heat loss)
//   mp, bp    melting / boiling point °C, with latent heats Lf, Lv in J/g.
//             `forms` names the species used for other phases (water → ice / steam);
//             otherwise molten X is LAVA with ctype X, vapour is VAPOR, solid is FROZEN.
//   high/low  older one-way phase changes { t: °C, to, L: J/g } (sand → glass etc.)
//   temp      °C a freshly drawn particle starts at (default: room temperature)
//   ignite    autoignition temperature °C; burn: [min, max] seconds a 1 cm³ piece burns
//   burnTemp  temperature the burning material holds; flameSpeed (gases) m/s
//   detonateTemp / shock / explosive  explosives (blast radius in cm)
//   carbon    fuel contains carbon, so burning it makes CO₂ and soot

import { ELEMENT_DATA, MOLECULE_ATOMS, THERMAL_K, LATENT, KINETICS, ISOTOPE_LIST, NATURAL_ISOTOPES } from './periodic.js';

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
    density: 2.65, cond: 0.25, hc: 0.3, high: { t: 1713, to: 'LAVA', ctype: 'GLASS', L: 160 },
    desc: 'Quartz grains. Sinks in water. Melts at 1713°C and cools into glass.' },
  { key: 'SALT', name: 'Salt', formula: 'NaCl', state: ST.POWDER, color: [236, 236, 240], vary: 12,
    density: 2.16, cond: 0.5, hc: 0.45, compound: 'SALT', defSub: 'Na', defSub2: 'Cl',
    desc: 'Dissolves in water. Melts ice down to -21°C. Melts at 801°C.' },
  { key: 'SNOW', name: 'Snow', formula: 'H₂O', state: ST.POWDER, color: [228, 238, 252], vary: 10,
    density: 0.5, cond: 0.12, hc: 0.15, temp: -10, mat: 'WATER',
    desc: 'Ice crystals. Floats on water and melts above 0°C.' },
  { key: 'STONE', name: 'Stone', formula: 'basalt', state: ST.POWDER, color: [128, 124, 120], vary: 14,
    density: 3.0, cond: 0.5, hc: 0.55, high: { t: 1200, to: 'LAVA', L: 400 }, freeze: 1000,
    desc: 'Volcanic rock gravel. Melts at 1200°C; lava solidifies below 1000°C.' },
  { key: 'ASH', name: 'Ash', formula: 'mostly CaCO₃, K₂CO₃', state: ST.POWDER, color: [92, 90, 88], vary: 16,
    density: 0.6, cond: 0.1, hc: 0.2, desc: 'What is left after wood burns. Light enough to float for a while.' },

  { key: 'WATER', name: 'Water', formula: 'H₂O', state: ST.LIQUID, color: [40, 110, 230], vary: 8,
    density: 1.0, cond: 0.4, hc: 1.0, spread: 6, mp: 0, bp: 100, forms: { 0: 'ICE', 2: 'STEAM' },
    desc: 'Boils at 100°C, freezes at 0°C. Pure water barely conducts electricity.' },
  { key: 'SALTWATER', compound: 'SOLUTION', defSub: 'Na', defSub2: 'Cl', name: 'Brine', formula: 'NaCl(aq)', state: ST.LIQUID, color: [64, 134, 212], vary: 8,
    density: 1.2, cond: 0.4, hc: 0.9, spread: 6, conductive: true,
    high: { t: 108, to: 'STEAM', L: 2257 }, low: { t: -21, to: 'ICE', L: 334 },
    desc: 'Saturated salt water. Boils at 108°C, freezes at -21°C, conducts electricity, rusts iron fast.' },
  { key: 'OIL', carbon: true, name: 'Oil', formula: 'CₙH₂ₙ₊₂', state: ST.LIQUID, color: [74, 52, 26], vary: 6,
    density: 0.87, cond: 0.2, hc: 0.4, spread: 4, flammable: 0.2, igniteTau: 2, ignite: 260, burn: [60, 180], burnTemp: 1000,
    waterproofFire: true, burnsInto: [['FIRE', 0.5], ['SMOKE', 0.3], ['CO2', 0.2]],
    desc: 'Floats on water. Water will not put an oil fire out; CO₂ will.' },
  { key: 'ACID', name: 'Acid (HCl)', formula: 'HCl(aq)', state: ST.LIQUID, color: [150, 236, 80], vary: 10,
    density: 1.18, cond: 0.4, hc: 0.8, spread: 5, conductive: true, compound: 'ACID', defSub2: 'Cl',
    desc: 'Hydrochloric acid. Dissolves iron, magnesium and rust (releasing H₂), fizzes with baking soda, '
      + 'neutralises lye. Does not attack glass, copper, wood or stone.' },
  { key: 'LAVA', generic: true, name: 'Lava', formula: 'molten', state: ST.LIQUID, color: [255, 96, 20], vary: 20,
    density: 2.7, cond: 0.5, hc: 0.7, spread: 2, visc: 0.05, temp: 1200, render: R.MOLTEN,
    desc: 'Molten rock, or anything else melted. Cools back into what it was.' },
  { key: 'LN2', name: 'Liquid N₂', formula: 'N₂ (l)', state: ST.LIQUID, color: [196, 232, 255], vary: 6,
    density: 0.807, cond: 0.3, hc: 0.4, spread: 6, temp: -196, mat: 'N',
    desc: 'Boils at -196°C into nitrogen, which is just air. Freezes CO₂ into dry ice.' },

  { key: 'STEAM', name: 'Steam', formula: 'H₂O (g)', state: ST.GAS, color: [200, 210, 228], vary: 10,
    density: 0.00075, cond: 0.2, hc: 0.25, temp: 110, mat: 'WATER',
    desc: 'Lighter than air. Rises, cools and condenses back into water.' },
  { key: 'SMOKE', name: 'Smoke', formula: 'soot + air', state: ST.GAS, color: [78, 78, 84], vary: 8,
    density: 0.0013, cond: 0.1, hc: 0.25, life: [10, 30], render: R.FADE,
    desc: 'Soot in air. Hot smoke rises; cool smoke drifts and settles.' },
  { key: 'METHANE', carbon: true, name: 'Methane', formula: 'CH₄', state: ST.GAS, color: [150, 190, 120], vary: 8, alpha: 0.45,
    density: 0.00066, cond: 0.12, hc: 0.25, mp: -182.5, bp: -161.5, flammable: 0.9, ignite: 537, burn: [0.02, 0.05], flameSpeed: 0.4, burnTemp: 1950, burnColor: [110, 150, 255],
    burnsInto: [['FIRE', 0.5], ['CO2', 0.25], ['STEAM', 0.25]],
    desc: 'Natural gas. Lighter than air. Ignites at 537°C or from a spark; burns to CO₂ and water.' },
  { key: 'FIRE', name: 'Fire', formula: 'hot gas', state: ST.ENERGY, color: [255, 140, 30],
    density: AIR_DENSITY, cond: 0.3, hc: 0.25, temp: 900, life: [0.15, 0.4], render: R.FIRE,
    desc: 'Burning gas at about 900°C. Ignites anything whose ignition point is lower.' },

  { key: 'WALL', name: 'Wall', state: ST.SOLID, color: [110, 112, 124], vary: 6,
    cond: 0, hc: 1, indestructible: true, strong: true, desc: 'Indestructible. Blocks heat completely.' },
  { key: 'BRICK', name: 'Brick', formula: 'fired clay', state: ST.SOLID, color: [152, 76, 62], vary: 14,
    cond: 0.35, hc: 0.45, high: { t: 1400, to: 'LAVA', L: 400 }, desc: 'Sturdy building block. Melts around 1400°C.' },
  { key: 'WOOD', carbon: true, name: 'Wood', formula: 'cellulose', state: ST.SOLID, color: [130, 82, 40], vary: 14,
    cond: 0.12, hc: 0.3, flammable: 0.05, ignite: 300, burn: [120, 300], burnTemp: 600,
    burnsInto: [['FIRE', 0.5], ['ASH', 0.3], ['CO2', 0.1], ['SMOKE', 0.1]],
    desc: 'Ignites around 300°C, burns slowly and leaves ash.' },
  { key: 'PLANT', carbon: true, name: 'Plant', formula: 'cellulose + H₂O', state: ST.SOLID, color: [50, 170, 60], vary: 20,
    cond: 0.3, hc: 0.9, flammable: 0.08, ignite: 260, burn: [20, 60], burnTemp: 500,
    burnsInto: [['FIRE', 0.6], ['ASH', 0.2], ['STEAM', 0.2]],
    desc: 'Grows into water and turns CO₂ into oxygen (photosynthesis).' },
  { key: 'GLASS', name: 'Glass', formula: 'SiO₂ (amorphous)', state: ST.SOLID, color: [168, 212, 218], vary: 4,
    cond: 0.45, hc: 0.5, high: { t: 1400, to: 'LAVA', L: 160 }, freeze: 1000,
    desc: 'Unaffected by hydrochloric acid. Melts around 1400°C.' },
  { key: 'ICE', name: 'Ice', density: 0.917, formula: 'H₂O (s)', state: ST.SOLID, color: [172, 216, 250], vary: 6,
    cond: 0.55, hc: 0.45, temp: -20, mat: 'WATER',
    desc: 'Melts above 0°C. Salt melts it even below freezing.' },
  { key: 'METAL', name: 'Iron', formula: 'Fe', state: ST.SOLID, color: [150, 160, 176], vary: 6,
    cond: 0.9, hc: 0.84, conductive: true, strong: true, high: { t: 1538, to: 'LAVA' }, render: R.CONDUCTOR,
    desc: 'Conducts heat and electricity. Melts at 1538°C. Rusts in water, much faster in brine. Dissolves in acid.' },

  { key: 'GUNPOWDER', carbon: true, name: 'Gunpowder', formula: 'KNO₃ + C + S', state: ST.POWDER, color: [72, 72, 84], vary: 20,
    density: 1.7, explosive: 3, detonateTemp: 430, igniteTau: 0.05, products: ['SMOKE', 'CO2'],
    desc: 'Black powder. Carries its own oxidiser, so it burns even underwater. Ignites at ~430°C or a spark.' },
  { key: 'NITRO', carbon: true, name: 'Nitroglycerin', formula: 'C₃H₅N₃O₉', state: ST.LIQUID, color: [220, 230, 90], vary: 6,
    density: 1.6, cond: 0.3, hc: 0.5, spread: 4, explosive: 7, detonateTemp: 218, shock: true,
    products: ['CO2', 'STEAM'], desc: 'Extremely unstable. Detonates at 218°C, from a blast, or from a spark.' },
  { key: 'TNT', carbon: true, name: 'TNT', formula: 'C₇H₅N₃O₆', state: ST.SOLID, color: [190, 40, 52], vary: 8,
    cond: 0.25, hc: 0.4, explosive: 6, shock: true, products: ['SMOKE', 'CO2'],
    flammable: 0.03, igniteTau: 5, ignite: 300, burn: [20, 40], burnTemp: 700, burnsInto: [['SMOKE', 0.6], ['FIRE', 0.4]],
    desc: 'Very stable: fire only makes it burn. It needs a blast or a spark (blasting cap) to detonate.' },

  { key: 'BATTERY', name: 'Battery', state: ST.SOLID, color: [232, 190, 40], vary: 4,
    cond: 0.3, hc: 0.5, strong: true, desc: 'Powers every conductor connected to it (assume about 1 A through each path).' },
  { key: 'LAMP', name: 'Lamp', state: ST.SOLID, color: [72, 68, 52], vary: 4,
    cond: 0.5, hc: 0.5, conductive: true, render: R.LAMP, desc: 'Lights up while connected to a battery.' },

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
    density: 0.000083, cond: 0.25, hc: 0.25, flammable: 0.95, ignite: 500, burn: [0.005, 0.01], flameSpeed: 2.6, burnTemp: 2000, burnColor: [190, 205, 255],
    burnsInto: [['FIRE', 0.4], ['STEAM', 0.6]],
    desc: 'Lightest gas: shoots upward. Ignites at 500°C or from a spark and burns into water.' },
  { key: 'OXYGEN', name: 'Oxygen', formula: 'O₂', state: ST.GAS, color: [140, 190, 255], vary: 6, alpha: 0.3,
    density: 0.00132, cond: 0.08, hc: 0.25,
    desc: 'Slightly heavier than air. Does not burn itself, but makes fires burn hotter and faster.' },
  { key: 'CO2', name: 'CO₂', formula: 'CO₂', state: ST.GAS, color: [200, 200, 200], vary: 6, alpha: 0.25,
    density: 0.00182, cond: 0.06, hc: 0.25, mp: null, bp: -78.5, forms: { 0: 'DRYICE' },
    desc: 'Carbon dioxide. Heavier than air, so it sinks and pools. Smothers fires. Freezes at -78.5°C.' },
  { key: 'DRYICE', name: 'Dry Ice', formula: 'CO₂ (s)', state: ST.POWDER, color: [235, 240, 245], vary: 6,
    density: 1.56, cond: 0.15, hc: 0.3, temp: -80, mat: 'CO2',
    desc: 'Frozen CO₂ at -78.5°C. Turns straight into gas (sublimates) instead of melting.' },
  { key: 'RUST', name: 'Rust', formula: 'Fe₂O₃', state: ST.POWDER, color: [150, 70, 40], vary: 16,
    density: 5.2, cond: 0.2, hc: 0.5, high: { t: 1565, to: 'LAVA', L: 300 },
    desc: 'Iron oxide. Forms when iron sits in water. Dissolves in acid.' },
  { key: 'BAKINGSODA', name: 'Baking Soda', formula: 'NaHCO₃', state: ST.POWDER, color: [246, 246, 236], vary: 6,
    density: 2.2, cond: 0.3, hc: 0.3,
    desc: 'Sodium bicarbonate. Fizzes with acid: NaHCO₃ + HCl → NaCl + H₂O + CO₂.' },
  { key: 'LYE', compound: 'BASE', defSub: 'Na', name: 'Lye', formula: 'NaOH(aq)', state: ST.LIQUID, color: [196, 186, 236], vary: 6,
    density: 1.33, cond: 0.4, hc: 0.85, spread: 5, conductive: true, high: { t: 115, to: 'STEAM', L: 2257 },
    desc: 'Sodium hydroxide solution, a strong base. Neutralises acid into salt water, releasing heat.' },
  { key: 'COPPER', name: 'Copper', formula: 'Cu', state: ST.SOLID, color: [194, 112, 62], vary: 8,
    cond: 1.0, hc: 0.82, conductive: true, strong: true, high: { t: 1085, to: 'LAVA' }, render: R.CONDUCTOR,
    desc: 'Best conductor of heat here. Does not rust and does not react with hydrochloric acid. Melts at 1085°C.' },
  { key: 'SODIUM', name: 'Sodium', formula: 'Na', state: ST.POWDER, color: [204, 208, 214], vary: 6,
    density: 0.97, cond: 0.8, hc: 0.3, conductive: true, high: { t: 97.8, to: 'LAVA' }, render: R.CONDUCTOR,
    flammable: 0.3, ignite: 125, burn: [60, 120], burnTemp: 800, burnColor: [255, 196, 60], waterReactive: true,
    burnsInto: [['OXIDE_SELF', 0.75], ['FIRE', 0.25]],
    desc: 'Soft alkali metal lumps, light enough to float on water, where they react violently: '
      + '2Na + 2H₂O → 2NaOH + H₂, and the hydrogen ignites. Safe under oil.' },
  { key: 'MAGNESIUM', name: 'Magnesium', formula: 'Mg', state: ST.SOLID, color: [190, 194, 200], vary: 6,
    cond: 0.85, hc: 0.45, conductive: true, high: { t: 650, to: 'LAVA' }, render: R.CONDUCTOR,
    flammable: 0.4, ignite: 600, burn: [20, 40], burnTemp: 3100, burnColor: [255, 255, 255],
    selfOxidizing: true, waterReactive: true, burnsInto: [['MGO', 0.7], ['FIRE', 0.3]],
    desc: 'Burns blinding white at ~3100°C. Water and CO₂ make it worse, not better. Hot enough to light thermite.' },
  { key: 'MGO', name: 'Magnesia', formula: 'MgO', state: ST.POWDER, color: [245, 245, 245], vary: 4,
    density: 3.58, cond: 0.3, hc: 0.5, high: { t: 2852, to: 'LAVA', L: 1900 }, desc: 'White magnesium oxide ash.' },
  { key: 'THERMITE', name: 'Thermite', formula: 'Fe₂O₃ + 2Al', state: ST.POWDER, color: [128, 92, 84], vary: 18,
    density: 4.0, cond: 0.2, hc: 0.5, flammable: 0.9, ignite: 1500, burn: [0.5, 1], burnTemp: 2500,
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
// Thermal conductivity (W/m·K) for elements missing from THERMAL_K.
const CAT_K = { alkali: 50, alkaline: 50, transition: 30, post: 30, lanthanide: 13, actinide: 20, metalloid: 20, nonmetal: 0.2, halogen: 0.2, noble: 0.02 };
const AVOGADRO = 6.02214076e23;
const MEV = 1.602176634e-13; // J
const STATE_OF = { g: ST.GAS, l: ST.LIQUID, p: ST.POWDER, s: ST.SOLID };
const fmtT = (t) => `${Math.round(t * 10) / 10}°C`;
const MOLAR_VOLUME = 24.2; // litres per mole of gas at 22 °C, 1 atm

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

// Isotopes. Index 0 means "no particular isotope" (stable / not tracked).
export const ISOTOPES = [{ name: '', sym: '', half: null }];
export const ISO_INDEX = {};
for (const [name, half, to, Q, mode] of ISOTOPE_LIST) {
  ISO_INDEX[name] = ISOTOPES.length;
  ISOTOPES.push({ name, sym: name.split('-')[0], A: parseInt(name.split('-')[1], 10), half, to, Q: (Q ?? 0) * MEV, mode,
    lambda: half ? Math.LN2 / half : 0 });
}

function describeElement(d) {
  const parts = [`${CAT_NAMES[d.chem]}, element ${d.z}.`];
  if (d.sublimes) parts.push(`Turns straight to gas at ${fmtT(d.bp)}.`);
  else if (d.bp != null) parts.push(`Melts at ${fmtT(d.mp)}, boils at ${fmtT(d.bp)}.`);
  if (d.ignite !== undefined && d.ignite <= 25) parts.push('Catches fire on contact with air: store it under oil.');
  else if (d.ignite !== undefined && d.z !== 1) parts.push(`Burns in air above ${fmtT(d.ignite)}.`);
  if (d.waterFlux >= 0.05) parts.push('Reacts explosively with water.');
  else if (d.waterFlux >= 1e-4) parts.push('Reacts vigorously with water, giving hydrogen.');
  else if (d.waterFlux) parts.push('Reacts slowly with water.');
  else if (d.hotWater) parts.push('Reacts with hot water.');
  if (d.metal && d.e0 !== undefined) {
    if (d.passive) parts.push('An oxide film protects it from hydrochloric acid (not from HF).');
    else if (d.e0 < 0 && !d.waterFlux) parts.push('Dissolves in acids, releasing hydrogen.');
    else if (d.e0 >= 0.7) parts.push('Noble metal: resists acids and corrosion.');
  }
  if (d.halogen !== undefined) parts.push('Reacts with metals to form salts; displaces less reactive halogens.');
  if (d.discharge) parts.push('Inert. Glows when electricity passes through it.');
  if (d.halfLife) {
    const ab = d.isotopes[0][1];
    parts.push(ab < 0.99
      ? `${+(ab * 100).toPrecision(3)}% of natural ${d.name.toLowerCase()} is radioactive ${d.mainIsotope} (half-life ${formatDuration(d.halfLife)}).`
      : `Radioactive: ${d.mainIsotope} has a half-life of ${formatDuration(d.halfLife)}.`);
  }
  if (d.trace) parts.push('Found in nature only in trace amounts.');
  return parts.join(' ');
}

for (const [z, sym, name, mass, cat, phase, mp, bp, density, color, x] of ELEMENT_DATA) {
  const existing = EXISTING[sym];
  const d = existing ? defs.find((k) => k.key === existing) : { key: sym, name };
  const atoms = MOLECULE_ATOMS[sym] && phase === 'g' ? MOLECULE_ATOMS[sym] : 1;
  const kin = KINETICS[sym] || {};
  const [Lf, Lv] = LATENT[sym] ?? [9.6 * ((mp ?? bp) + 273.15) / mass, 95 * (bp + 273.15) / mass];
  Object.assign(d, x, {
    z, sym, mass, chem: cat, metal: METAL_CATS.has(cat),
    mp: x.sublimes ? null : mp, bp, molMass: mass * (MOLECULE_ATOMS[sym] || 1),
    k: THERMAL_K[sym] ?? CAT_K[cat], Lf, Lv,
    waterFlux: kin.waterFlux, hotWater: kin.hotWater, tarnishTau: kin.tarnishTau, airPower: kin.airPower, igniteTau: kin.igniteTau,
  });
  if (phase !== 'g') d.density = density;
  if (phase === 'g') d.cv = (cat === 'noble' ? 20.8 : 29.1) / MOLAR_VOLUME / 1000; // J/(cm³·K) of gas
  else d.cv = (25 * density) / mass; // Dulong–Petit: 25 J/(mol·K)
  d.eps = phase === 'g' ? 0 : METAL_CATS.has(cat) ? 0.25 : 0.9;
  const nat = NATURAL_ISOTOPES[sym];
  if (nat) {
    d.isotopes = nat.map(([n, a]) => [ISO_INDEX[n], a]);
    const main = ISOTOPES[d.isotopes[0][0]];
    d.mainIsotope = main.name;
    d.halfLife = main.half;
    d.radioactive = true;
  }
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
    if (phase === 'g') d.alpha = cat === 'noble' ? 0.18 : sym === 'N' ? 0.1 : sym === 'Cl' ? 0.6 : 0.4;
    if (phase === 'l') d.spread = sym === 'Hg' ? 3 : 5;
    if (d.metal || sym === 'C') d.conductive = true;
    if (d.metal && d.state === ST.SOLID) d.strong = true;
    if (d.metal) d.render = R.CONDUCTOR;
    if (cat === 'noble') { d.conductive = true; d.render = R.DISCHARGE; }
    if (x.ignite !== undefined) {
      d.flammable = 0.3;
      const bt = kin.burnTime ?? 60;
      d.burn = [bt * 0.7, bt * 1.3];
      d.burnTemp = x.burnTemp ?? 1500;
      // A burning alkali metal pool sits just below its boiling point.
      if (cat === 'alkali') d.burnTemp = Math.min(d.burnTemp, bp - 20);
      d.burnsInto = [['OXIDE_SELF', 0.75], ['FIRE', 0.25]];
    }
  }
  if (sym === 'Na') d.burnTemp = Math.min(d.burnTemp, bp - 20);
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
    flammable: 0.9, ignite: 232, burn: [0.02, 0.05], flameSpeed: 0.4, burnTemp: 1200, burnColor: [110, 130, 255], burnsInto: [['SO2', 0.5], ['STEAM', 0.5]],
    desc: 'Rotten-egg gas. Toxic and flammable; burns to SO₂ and water.' },
  { key: 'NO2', name: 'Nitrogen dioxide', formula: 'NO₂', state: ST.GAS, color: [160, 70, 30], vary: 6, alpha: 0.6,
    density: 46.01 / MOLAR_VOLUME / 1000, cond: 0.06, hc: 0.25, mp: -11.2, bp: 21.2,
    desc: 'Brown toxic gas given off when nitric acid attacks metals. Liquefies below 21°C.' },
  { key: 'VAPOR', name: 'Vapour', generic: true, state: ST.GAS, color: [220, 220, 220], vary: 6, alpha: 0.4,
    density: 0.003, cond: 0.08, hc: 0.25, desc: 'A substance boiled into gas.' },
  { key: 'FROZEN', name: 'Frozen', generic: true, state: ST.SOLID, color: [230, 230, 240], vary: 6,
    cond: 0.3, hc: 0.5, desc: 'A substance frozen solid.' },
);

// Thermal properties of the hand-made species: [k W/(m·K), cv J/(cm³·K), emissivity].
const THERMAL = {
  EMPTY: [0.026, 0.0012, 0], SAND: [0.3, 1.3, 0.9], SALT: [0.5, 1.2, 0.9], SNOW: [0.15, 0.6, 0.95], STONE: [0.8, 2.0, 0.9],
  ASH: [0.08, 0.5, 0.95], WATER: [0.6, 4.18, 0.95], SALTWATER: [0.58, 3.9, 0.95], OIL: [0.15, 1.7, 0.9], ACID: [0.5, 3.0, 0.95],
  LAVA: [1.5, 3.0, 0.9], LN2: [0.14, 1.65, 0.9], STEAM: [0.025, 0.0012, 0], SMOKE: [0.03, 0.0012, 0], METHANE: [0.034, 0.0015, 0],
  FIRE: [1.0, 0.0004, 0], WALL: [0, 2.0, 0], BRICK: [0.7, 1.4, 0.9], WOOD: [0.12, 1.0, 0.9], PLANT: [0.4, 3.5, 0.95],
  GLASS: [1.0, 2.0, 0.9], ICE: [2.2, 1.9, 0.95], GUNPOWDER: [0.2, 1.7, 0.9], NITRO: [0.2, 2.0, 0.9], TNT: [0.25, 2.3, 0.9],
  BATTERY: [1, 2, 0.9], LAMP: [1, 2, 0.9], CLONE: [0, 2, 0], VOID: [0, 2, 0], HEATER: [50, 3.5, 0.9], COOLER: [50, 3.5, 0.9],
  CO2: [0.016, 0.0016, 0], DRYICE: [0.2, 1.3, 0.9], RUST: [0.3, 2.5, 0.9], BAKINGSODA: [0.3, 1.9, 0.9], LYE: [0.6, 3.3, 0.95],
  MGO: [0.3, 2.0, 0.9], THERMITE: [0.3, 2.0, 0.9], OXIDE: [0.5, 2.5, 0.9], SULFIDE: [0.5, 2.5, 0.9], HYDROXIDE: [0.5, 2.5, 0.9],
  HXGAS: [0.015, 0.0012, 0], SO2: [0.009, 0.0015, 0], P4O10: [0.2, 2.0, 0.9], H2S: [0.015, 0.0014, 0], NO2: [0.015, 0.0015, 0],
  VAPOR: [0.02, 0.0012, 0], FROZEN: [0.5, 1.5, 0.9],
};
// Latent heats (J/g) [fusion, vaporisation] of hand-made materials and compound defaults.
const LATENT_SPECIES = {
  WATER: [334, 2257], CO2: [196, 375], METHANE: [58.7, 510], SO2: [115, 390], H2S: [70, 548], NO2: [160, 415],
  P4O10: [0, 300], SALT: [400, 2000], OXIDE: [500, 3000], SULFIDE: [300, 2000], HXGAS: [50, 450],
};

export const E = {};
defs.forEach((d, i) => {
  d.id = i;
  E[d.key] = i;
  d.vary ??= 0;
  d.density ??= 1;
  d.spread ??= 0;
  d.render ??= R.PLAIN;
  const th = THERMAL[d.key];
  if (th) [d.k, d.cv, d.eps] = th;
  d.k ??= 0.5;
  d.cv ??= 2;
  d.eps ??= d.state === ST.GAS || d.state === ST.ENERGY ? 0 : 0.9;
  const lat = LATENT_SPECIES[d.key];
  if (lat) [d.Lf, d.Lv] = lat;
  delete d.cond;
  delete d.hc;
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
  if (d.mat) d.mat = E[d.mat];
  if (d.forms) for (const k of Object.keys(d.forms)) d.forms[k] = E[d.forms[k]];
  if (d.defSub) d.defSub = E[d.defSub];
  if (d.defSub2) d.defSub2 = E[d.defSub2];
}
defs[E.N].forms = { 1: E.LN2 };
// Resolve isotope daughters to [isotope index, species id, branching] lists.
for (const iso of ISOTOPES) {
  if (!iso.to) { iso.daughters = null; continue; }
  const list = typeof iso.to === 'string' ? [[iso.to, 1]] : iso.to;
  iso.daughters = list.map(([n, b]) => [ISO_INDEX[n], E[n.split('-')[0]], b]);
  iso.species = E[iso.sym];
}
for (const iso of ISOTOPES) iso.species = E[iso.sym];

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
const ALL_KEYS = [...new Set(['id', 'hasPhase', 'fixedPhase', 'behave', 'isotopes', 'mainIsotope', 'halfLife', ...defs.flatMap((d) => Object.keys(d))])];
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
// Effective conductivity used for heat flow. Fluids also carry heat by natural
// convection; at the 1 cm scale that multiplies their transport roughly tenfold
// for liquids (Nusselt number ~10) and fivefold for gases.
const CONVECTION = { [ST.LIQUID]: 10, [ST.GAS]: 5, [ST.NONE]: 5 };
export const KCOND = Float32Array.from(defs, (d) => d.k * (CONVECTION[d.state] ?? 1)); // W/(m·K)
export const CAP = Float32Array.from(defs, (d) => d.cv);    // J/K per particle
export const EPS = Float32Array.from(defs, (d) => d.eps);

export const TOOLS = [
  { id: 'erase', name: 'Eraser', color: [40, 40, 48], desc: 'Remove particles. (Right-click erases with any tool.)' },
  { id: 'heat', name: 'Heat', color: [230, 90, 40], desc: 'Raise the temperature under the brush.' },
  { id: 'cool', name: 'Cool', color: [60, 150, 240], desc: 'Lower the temperature under the brush.' },
  { id: 'spark', name: 'Spark', color: [255, 240, 120], desc: 'An electric arc: ignites gases and fires blasting caps under the brush.' },
];
