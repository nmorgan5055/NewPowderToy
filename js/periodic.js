// Periodic table data for the 94 naturally occurring elements (H to Pu).
// Tc, Pm, Np and Pu occur in nature only in trace amounts; they are included.
//
// Fields: Z, symbol, name, atomic mass (g/mol), category, state at 22 °C
// ('g' gas, 'l' liquid, 'p' powder/lumps, 's' solid block), melting point °C,
// boiling point °C (null = unknown/irrelevant), density g/cm³ (gases are
// computed from molar mass instead), colour, extras.
//
// Extras:
//   e0       standard reduction potential (V) of the common metal ion. Sets the
//            activity series: more negative = more reactive.
//   ox       usual positive oxidation state in compounds. oxHal: with halogens.
//   sublimes element goes straight from solid to gas at 1 atm (C, As).
//   passive  protected by an oxide film: does not dissolve in hydrochloric acid
//            (hydrofluoric acid still attacks it).
//   ignite   temperature at which a bulk piece catches fire in air;
//            burnTemp flame temperature; flame = flame-test colour.
//   glow     radioluminescence colour.
//   radioactive  shown in the info line even when too slow to see.

export const ELEMENT_DATA = [
  [1, 'H', 'Hydrogen', 1.008, 'nonmetal', 'g', -259.16, -252.87, null, [220, 230, 255],
    { ox: 1, ignite: 500, burnTemp: 2000, flame: [190, 205, 255] }],
  [2, 'He', 'Helium', 4.0026, 'noble', 'g', -272.2, -268.93, null, [255, 220, 210], { discharge: [255, 190, 160] }],
  [3, 'Li', 'Lithium', 6.94, 'alkali', 'p', 180.5, 1342, 0.534, [196, 198, 204],
    { e0: -3.04, ox: 1, ignite: 180, burnTemp: 1400, flame: [255, 40, 70] }],
  [4, 'Be', 'Beryllium', 9.0122, 'alkaline', 's', 1287, 2469, 1.85, [170, 176, 180], { e0: -1.85, ox: 2 }],
  [5, 'B', 'Boron', 10.81, 'metalloid', 'p', 2076, 3927, 2.34, [82, 70, 60],
    { ox: 3, ignite: 700, burnTemp: 1500, flame: [100, 255, 120] }],
  [6, 'C', 'Carbon', 12.011, 'nonmetal', 'p', null, 3642, 2.267, [40, 40, 44],
    { ox: 4, sublimes: true, ignite: 350, burnTemp: 1000 }],
  [7, 'N', 'Nitrogen', 14.007, 'nonmetal', 'g', -210, -195.8, null, [190, 200, 220], { ox: 5 }],
  [8, 'O', 'Oxygen', 15.999, 'nonmetal', 'g', -218.8, -183, null, [140, 190, 255], {}],
  [9, 'F', 'Fluorine', 18.998, 'halogen', 'g', -219.6, -188.1, null, [230, 230, 140], { halogen: 4 }],
  [10, 'Ne', 'Neon', 20.180, 'noble', 'g', -248.6, -246.0, null, [255, 200, 180], { discharge: [255, 80, 30] }],
  [11, 'Na', 'Sodium', 22.990, 'alkali', 'p', 97.8, 883, 0.968, [204, 208, 214],
    { e0: -2.71, ox: 1, ignite: 125, burnTemp: 900, flame: [255, 196, 60] }],
  [12, 'Mg', 'Magnesium', 24.305, 'alkaline', 's', 650, 1090, 1.738, [190, 194, 200],
    { e0: -2.37, ox: 2, ignite: 600, burnTemp: 3100, flame: [255, 255, 255] }],
  [13, 'Al', 'Aluminium', 26.982, 'post', 's', 660.3, 2519, 2.70, [200, 204, 210], { e0: -1.66, ox: 3, acidSlow: true }],
  [14, 'Si', 'Silicon', 28.085, 'metalloid', 'p', 1414, 3265, 2.329, [104, 112, 132], { ox: 4 }],
  [15, 'P', 'Phosphorus', 30.974, 'nonmetal', 'p', 44.1, 280.5, 1.823, [242, 236, 200],
    { ox: 5, oxHal: 3, ignite: 30, burnTemp: 800, flame: [255, 255, 215], chemGlow: [120, 255, 140] }],
  [16, 'S', 'Sulfur', 32.06, 'nonmetal', 'p', 115.2, 444.6, 2.07, [232, 212, 52],
    { ox: 4, oxHal: 6, ignite: 232, burnTemp: 800, flame: [90, 110, 255] }],
  [17, 'Cl', 'Chlorine', 35.45, 'halogen', 'g', -101.5, -34.0, null, [190, 230, 90], { halogen: 3 }],
  [18, 'Ar', 'Argon', 39.948, 'noble', 'g', -189.3, -185.8, null, [210, 200, 235], { discharge: [190, 110, 255] }],
  [19, 'K', 'Potassium', 39.098, 'alkali', 'p', 63.5, 759, 0.862, [200, 200, 210],
    { e0: -2.93, ox: 1, ignite: 60, burnTemp: 900, flame: [200, 140, 255] }],
  [20, 'Ca', 'Calcium', 40.078, 'alkaline', 'p', 842, 1484, 1.55, [214, 214, 208],
    { e0: -2.87, ox: 2, ignite: 790, burnTemp: 2000, flame: [255, 110, 40] }],
  [21, 'Sc', 'Scandium', 44.956, 'transition', 's', 1541, 2836, 2.985, [200, 200, 196], { e0: -2.08, ox: 3 }],
  [22, 'Ti', 'Titanium', 47.867, 'transition', 's', 1668, 3287, 4.506, [160, 162, 168],
    { e0: -1.63, ox: 4, passive: true, ignite: 1200, burnTemp: 2500, flame: [255, 255, 240] }],
  [23, 'V', 'Vanadium', 50.942, 'transition', 's', 1910, 3407, 6.0, [170, 174, 184], { e0: -1.18, ox: 5, oxSalt: 3 }],
  [24, 'Cr', 'Chromium', 51.996, 'transition', 's', 1907, 2671, 7.19, [204, 208, 218], { e0: -0.74, ox: 3 }],
  [25, 'Mn', 'Manganese', 54.938, 'transition', 's', 1246, 2061, 7.21, [168, 158, 158], { e0: -1.18, ox: 2, oxOxide: 4 }],
  [26, 'Fe', 'Iron', 55.845, 'transition', 's', 1538, 2862, 7.874, [150, 160, 176], { e0: -0.44, ox: 2, oxOxide: 3, oxHal: 3 }],
  [27, 'Co', 'Cobalt', 58.933, 'transition', 's', 1495, 2927, 8.90, [156, 158, 178], { e0: -0.28, ox: 2 }],
  [28, 'Ni', 'Nickel', 58.693, 'transition', 's', 1455, 2913, 8.908, [186, 180, 164], { e0: -0.26, ox: 2 }],
  [29, 'Cu', 'Copper', 63.546, 'transition', 's', 1084.6, 2562, 8.96, [194, 112, 62], { e0: 0.34, ox: 2, flame: [80, 230, 170] }],
  [30, 'Zn', 'Zinc', 65.38, 'transition', 's', 419.5, 907, 7.14, [176, 186, 196],
    { e0: -0.76, ox: 2, ignite: 900, burnTemp: 1500, flame: [170, 255, 210] }],
  [31, 'Ga', 'Gallium', 69.723, 'post', 's', 29.76, 2400, 5.91, [190, 196, 206], { e0: -0.53, ox: 3, acidSlow: true }],
  [32, 'Ge', 'Germanium', 72.630, 'metalloid', 's', 938.3, 2833, 5.323, [150, 154, 158], { e0: 0.12, ox: 4 }],
  [33, 'As', 'Arsenic', 74.922, 'metalloid', 'p', null, 615, 5.727, [112, 116, 122], { e0: 0.3, ox: 3, sublimes: true }],
  [34, 'Se', 'Selenium', 78.971, 'nonmetal', 'p', 221, 685, 4.81, [110, 46, 44], { ox: 4, flame: [100, 120, 255] }],
  [35, 'Br', 'Bromine', 79.904, 'halogen', 'l', -7.2, 58.8, 3.1028, [140, 36, 16], { halogen: 2 }],
  [36, 'Kr', 'Krypton', 83.798, 'noble', 'g', -157.4, -153.4, null, [220, 220, 235], { discharge: [235, 235, 255] }],
  [37, 'Rb', 'Rubidium', 85.468, 'alkali', 'p', 39.3, 688, 1.532, [196, 194, 200],
    { e0: -2.98, ox: 1, ignite: 20, burnTemp: 900, flame: [210, 60, 140] }],
  [38, 'Sr', 'Strontium', 87.62, 'alkaline', 'p', 777, 1377, 2.64, [214, 208, 190],
    { e0: -2.89, ox: 2, ignite: 700, burnTemp: 2000, flame: [255, 30, 40] }],
  [39, 'Y', 'Yttrium', 88.906, 'transition', 's', 1526, 2930, 4.472, [196, 196, 192], { e0: -2.37, ox: 3 }],
  [40, 'Zr', 'Zirconium', 91.224, 'transition', 's', 1855, 4409, 6.52, [184, 184, 178],
    { e0: -1.45, ox: 4, passive: true, ignite: 1000, burnTemp: 2500, flame: [255, 255, 240] }],
  [41, 'Nb', 'Niobium', 92.906, 'transition', 's', 2477, 4744, 8.57, [176, 178, 190], { e0: -1.1, ox: 5, passive: true }],
  [42, 'Mo', 'Molybdenum', 95.95, 'transition', 's', 2623, 4639, 10.28, [170, 172, 180], { e0: -0.2, ox: 6, passive: true }],
  [43, 'Tc', 'Technetium', 98, 'transition', 's', 2157, 4265, 11, [176, 178, 186], { e0: 0.4, ox: 7, radioactive: true, trace: true }],
  [44, 'Ru', 'Ruthenium', 101.07, 'transition', 's', 2334, 4150, 12.45, [184, 186, 192], { e0: 0.46, ox: 4 }],
  [45, 'Rh', 'Rhodium', 102.91, 'transition', 's', 1964, 3695, 12.41, [206, 208, 212], { e0: 0.76, ox: 3 }],
  [46, 'Pd', 'Palladium', 106.42, 'transition', 's', 1554.9, 2963, 12.023, [196, 194, 188], { e0: 0.95, ox: 2 }],
  [47, 'Ag', 'Silver', 107.87, 'transition', 's', 961.8, 2162, 10.49, [218, 220, 226], { e0: 0.80, ox: 1 }],
  [48, 'Cd', 'Cadmium', 112.41, 'transition', 's', 321.1, 767, 8.65, [178, 184, 196], { e0: -0.40, ox: 2 }],
  [49, 'In', 'Indium', 114.82, 'post', 's', 156.6, 2072, 7.31, [190, 192, 204], { e0: -0.34, ox: 3, flame: [90, 80, 255] }],
  [50, 'Sn', 'Tin', 118.71, 'post', 's', 231.9, 2602, 7.287, [196, 198, 204], { e0: -0.14, ox: 2, oxOxide: 4, oxHal: 4 }],
  [51, 'Sb', 'Antimony', 121.76, 'metalloid', 's', 630.6, 1587, 6.697, [176, 178, 186], { e0: 0.15, ox: 3 }],
  [52, 'Te', 'Tellurium', 127.60, 'metalloid', 'p', 449.5, 988, 6.24, [160, 162, 168], { e0: 0.53, ox: 4, oxHal: 6 }],
  [53, 'I', 'Iodine', 126.90, 'halogen', 'p', 113.7, 184.3, 4.933, [62, 40, 92], { halogen: 1, vaporColor: [170, 60, 220] }],
  [54, 'Xe', 'Xenon', 131.29, 'noble', 'g', -111.8, -108.1, null, [200, 210, 240], { discharge: [120, 150, 255], oxHal: 2 }],
  [55, 'Cs', 'Caesium', 132.91, 'alkali', 'p', 28.5, 671, 1.93, [222, 204, 130],
    { e0: -3.03, ox: 1, ignite: 20, burnTemp: 900, flame: [140, 120, 255] }],
  [56, 'Ba', 'Barium', 137.33, 'alkaline', 'p', 727, 1845, 3.51, [188, 190, 196],
    { e0: -2.91, ox: 2, ignite: 550, burnTemp: 2000, flame: [180, 255, 120] }],
  [57, 'La', 'Lanthanum', 138.91, 'lanthanide', 's', 920, 3464, 6.162, [196, 196, 190], { e0: -2.38, ox: 3, ignite: 440 }],
  [58, 'Ce', 'Cerium', 140.12, 'lanthanide', 's', 795, 3443, 6.77, [200, 198, 186], { e0: -2.34, ox: 3, oxOxide: 4, ignite: 160, flame: [255, 255, 220] }],
  [59, 'Pr', 'Praseodymium', 140.91, 'lanthanide', 's', 931, 3520, 6.77, [196, 198, 186], { e0: -2.35, ox: 3, ignite: 290 }],
  [60, 'Nd', 'Neodymium', 144.24, 'lanthanide', 's', 1021, 3074, 7.01, [192, 192, 190], { e0: -2.32, ox: 3, ignite: 270 }],
  [61, 'Pm', 'Promethium', 145, 'lanthanide', 's', 1042, 3000, 7.26, [190, 196, 190],
    { e0: -2.30, ox: 3, glow: [140, 255, 200], radioactive: true, trace: true }],
  [62, 'Sm', 'Samarium', 150.36, 'lanthanide', 's', 1072, 1794, 7.52, [200, 198, 190], { e0: -2.30, ox: 3, ignite: 150 }],
  [63, 'Eu', 'Europium', 151.96, 'lanthanide', 's', 822, 1529, 5.264, [204, 200, 180], { e0: -2.81, ox: 2, ignite: 180 }],
  [64, 'Gd', 'Gadolinium', 157.25, 'lanthanide', 's', 1312, 3273, 7.90, [196, 196, 192], { e0: -2.28, ox: 3 }],
  [65, 'Tb', 'Terbium', 158.93, 'lanthanide', 's', 1356, 3230, 8.23, [194, 194, 192], { e0: -2.31, ox: 3 }],
  [66, 'Dy', 'Dysprosium', 162.50, 'lanthanide', 's', 1407, 2567, 8.54, [194, 196, 196], { e0: -2.29, ox: 3 }],
  [67, 'Ho', 'Holmium', 164.93, 'lanthanide', 's', 1461, 2720, 8.79, [196, 196, 192], { e0: -2.33, ox: 3 }],
  [68, 'Er', 'Erbium', 167.26, 'lanthanide', 's', 1529, 2868, 9.066, [198, 196, 196], { e0: -2.31, ox: 3 }],
  [69, 'Tm', 'Thulium', 168.93, 'lanthanide', 's', 1545, 1950, 9.32, [194, 196, 198], { e0: -2.31, ox: 3 }],
  [70, 'Yb', 'Ytterbium', 173.05, 'lanthanide', 's', 824, 1196, 6.90, [200, 200, 192], { e0: -2.76, ox: 3 }],
  [71, 'Lu', 'Lutetium', 174.97, 'lanthanide', 's', 1652, 3402, 9.841, [196, 196, 196], { e0: -2.28, ox: 3 }],
  [72, 'Hf', 'Hafnium', 178.49, 'transition', 's', 2233, 4603, 13.31, [180, 182, 186], { e0: -1.55, ox: 4, passive: true }],
  [73, 'Ta', 'Tantalum', 180.95, 'transition', 's', 3017, 5458, 16.69, [160, 160, 176], { e0: -0.6, ox: 5, passive: true }],
  [74, 'W', 'Tungsten', 183.84, 'transition', 's', 3422, 5555, 19.25, [140, 142, 150], { e0: -0.12, ox: 6, passive: true }],
  [75, 'Re', 'Rhenium', 186.21, 'transition', 's', 3186, 5596, 21.02, [170, 172, 180], { e0: 0.3, ox: 7 }],
  [76, 'Os', 'Osmium', 190.23, 'transition', 's', 3033, 5012, 22.59, [150, 166, 192], { e0: 0.65, ox: 8 }],
  [77, 'Ir', 'Iridium', 192.22, 'transition', 's', 2446, 4428, 22.56, [206, 206, 210], { e0: 1.16, ox: 4 }],
  [78, 'Pt', 'Platinum', 195.08, 'transition', 's', 1768.3, 3825, 21.45, [214, 214, 216], { e0: 1.18, ox: 4, oxSalt: 2 }],
  [79, 'Au', 'Gold', 196.97, 'transition', 's', 1064.2, 2856, 19.3, [232, 190, 64], { e0: 1.50, ox: 3 }],
  [80, 'Hg', 'Mercury', 200.59, 'transition', 'l', -38.83, 356.7, 13.534, [196, 200, 208], { e0: 0.85, ox: 2 }],
  [81, 'Tl', 'Thallium', 204.38, 'post', 's', 304, 1473, 11.85, [170, 172, 178], { e0: -0.34, ox: 1, flame: [100, 255, 100] }],
  [82, 'Pb', 'Lead', 207.2, 'post', 's', 327.5, 1749, 11.34, [112, 116, 128], { e0: -0.13, ox: 2, acidSlow: true }],
  [83, 'Bi', 'Bismuth', 208.98, 'post', 's', 271.4, 1564, 9.78, [204, 176, 196], { e0: 0.31, ox: 3 }],
  [84, 'Po', 'Polonium', 209, 'post', 's', 254, 962, 9.196, [176, 180, 190],
    { e0: 0.37, ox: 4, glow: [120, 160, 255], radioactive: true }],
  [85, 'At', 'Astatine', 210, 'halogen', 'p', 302, 337, 6.4, [60, 50, 60],
    { halogen: 0, radioactive: true, trace: true }],
  [86, 'Rn', 'Radon', 222, 'noble', 'g', -71, -61.7, null, [230, 210, 210],
    { discharge: [255, 80, 80], radioactive: true }],
  [87, 'Fr', 'Francium', 223, 'alkali', 'p', 27, 677, 1.87, [210, 200, 180],
    { e0: -2.9, ox: 1, radioactive: true, trace: true }],
  [88, 'Ra', 'Radium', 226, 'alkaline', 'p', 700, 1737, 5.5, [214, 216, 206],
    { e0: -2.8, ox: 2, glow: [140, 255, 200], radioactive: true, flame: [255, 60, 80] }],
  [89, 'Ac', 'Actinium', 227, 'actinide', 's', 1050, 3200, 10.07, [204, 206, 210],
    { e0: -2.2, ox: 3, glow: [110, 160, 255], radioactive: true }],
  [90, 'Th', 'Thorium', 232.04, 'actinide', 's', 1750, 4788, 11.7, [170, 172, 172], { e0: -1.90, ox: 4, ignite: 800, radioactive: true }],
  [91, 'Pa', 'Protactinium', 231.04, 'actinide', 's', 1568, 4000, 15.37, [176, 178, 176], { e0: -1.4, ox: 5, radioactive: true, trace: true }],
  [92, 'U', 'Uranium', 238.03, 'actinide', 's', 1132.2, 4131, 19.1, [132, 138, 130], { e0: -1.80, ox: 6, oxSalt: 4, ignite: 600, radioactive: true }],
  [93, 'Np', 'Neptunium', 237, 'actinide', 's', 639, 4174, 20.45, [160, 164, 168], { e0: -1.79, ox: 4, ignite: 600, radioactive: true, trace: true }],
  [94, 'Pu', 'Plutonium', 244, 'actinide', 's', 639.4, 3228, 19.82, [150, 150, 150], { e0: -2.0, ox: 4, ignite: 500, radioactive: true, trace: true }],
];

// Elements that exist as molecules of more than one atom (as gas or vapour).
export const MOLECULE_ATOMS = { H: 2, N: 2, O: 2, F: 2, Cl: 2, Br: 2, I: 2, P: 4, S: 2, As: 4, Se: 2 };

// Halogen reactivity order (F > Cl > Br > I > At) is the `halogen` extra above.

// Anions that salts are built from, keyed by the element that names them.
// `poly` anions are written in brackets when more than one is needed.
export const ANIONS = {
  F: { charge: 1, formula: 'F', name: 'fluoride', acid: 'Hydrofluoric acid', acidFormula: 'HF' },
  Cl: { charge: 1, formula: 'Cl', name: 'chloride', acid: 'Hydrochloric acid', acidFormula: 'HCl' },
  Br: { charge: 1, formula: 'Br', name: 'bromide', acid: 'Hydrobromic acid', acidFormula: 'HBr' },
  I: { charge: 1, formula: 'I', name: 'iodide', acid: 'Hydroiodic acid', acidFormula: 'HI' },
  S: { charge: 2, formula: 'SO₄', poly: true, name: 'sulfate', acid: 'Sulfuric acid', acidFormula: 'H₂SO₄', atoms: { S: 1, O: 4 } },
  P: { charge: 3, formula: 'PO₄', poly: true, name: 'phosphate', acid: 'Phosphoric acid', acidFormula: 'H₃PO₄', atoms: { P: 1, O: 4 } },
  N: { charge: 1, formula: 'NO₃', poly: true, name: 'nitrate', acid: 'Nitric acid', acidFormula: 'HNO₃', atoms: { N: 1, O: 3 } },
  C: { charge: 2, formula: 'CO₃', poly: true, name: 'carbonate', acid: 'Carbonic acid', acidFormula: 'H₂CO₃', atoms: { C: 1, O: 3 } },
  O: { charge: 2, formula: 'O', name: 'oxide' },
  OH: { charge: 1, formula: 'OH', poly: true, name: 'hydroxide', atoms: { O: 1, H: 1 } },
  S2: { charge: 2, formula: 'S', name: 'sulfide', atoms: { S: 1 } },
};

// Solubility rules for ionic compounds in water (cation symbol, anion key).
const ALKALI = new Set(['Li', 'Na', 'K', 'Rb', 'Cs', 'Fr']);
export function isSoluble(cat, an) {
  if (ALKALI.has(cat) || an === 'N') return true; // alkali salts and nitrates
  switch (an) {
    case 'Cl': case 'Br': case 'I': return !['Ag', 'Pb', 'Tl'].includes(cat);
    case 'F': return !['Ca', 'Sr', 'Ba', 'Mg', 'Pb', 'La', 'Ce'].includes(cat);
    case 'S': return !['Ba', 'Sr', 'Pb', 'Ca', 'Ra'].includes(cat);
    case 'OH': return ['Ba', 'Sr', 'Ca', 'Ra'].includes(cat);
    case 'C': case 'P': case 'S2': case 'O': return false;
  }
  return true;
}

// Melting / boiling points (°C) of specific compounds. Anything not listed
// uses its compound type's default. `subl` = sublimes at that temperature.
export const COMPOUND_PHASE = {
  // halides
  'Na-Cl': [801, 1465], 'K-Cl': [770, 1420], 'Li-Cl': [605, 1382], 'Ca-Cl': [772, 1935], 'Mg-Cl': [714, 1412],
  'Ba-Cl': [962, 1560], 'Cu-Cl': [498, 993], 'Fe-Cl': [306, 315], 'Zn-Cl': [290, 732], 'Ag-Cl': [455, 1547],
  'Pb-Cl': [501, 950], 'Hg-Cl': [276, 304], 'Al-Cl': [null, 180], 'Sn-Cl': [-33, 114], 'Ti-Cl': [-24, 136.4],
  'Si-Cl': [-68.7, 57.6], 'P-Cl': [-93.6, 76.1], 'Na-F': [993, 1704], 'Ca-F': [1418, 2533], 'Na-Br': [747, 1390],
  'K-Br': [734, 1435], 'Na-I': [661, 1304], 'K-I': [681, 1330], 'Ag-Br': [432, 1502], 'Ag-I': [558, 1506],
  'Si-F': [null, -86], 'S-F': [null, -64], 'C-F': [-183.6, -127.8], 'U-F': [null, 56.5], 'W-F': [2.3, 17.1],
  'Mo-F': [17.5, 34], 'Xe-F': [null, 114], 'B-F': [-126.8, -100.3], 'Se-F': [null, -46.6], 'Te-F': [null, -38.9],
  'Cs-Cl': [646, 1297], 'Rb-Cl': [718, 1390], 'Sr-Cl': [874, 1250], 'Ni-Cl': [1001, null], 'Co-Cl': [735, 1049],
  'Cr-Cl': [1152, 1300], 'Mn-Cl': [654, 1225], 'Cd-Cl': [568, 964], 'Bi-Cl': [227, 447], 'Sb-Cl': [73, 223],
  'As-Cl': [-16, 130], 'Ge-Cl': [-49.5, 86.5], 'Au-Cl': [254, null], 'Pt-Cl': [581, null],
  // oxides
  'O:Ca': [2613, 2850], 'O:Al': [2072, 2977], 'O:Zn': [1975, 2360], 'O:Cu': [1326, null], 'O:Pb': [888, 1477],
  'O:Ti': [1843, 2972], 'O:Na': [1132, 1950], 'O:Li': [1438, 2600], 'O:K': [740, null], 'O:Ba': [1923, 2000],
  'O:Sr': [2531, 3200], 'O:Cr': [2435, 4000], 'O:Ni': [1955, null], 'O:Mn': [535, null], 'O:Sn': [1630, 1900],
  'O:B': [450, 1860], 'O:Mo': [795, 1155], 'O:W': [1473, 1700], 'O:V': [690, 1750], 'O:Zr': [2715, 4300],
  'O:Ce': [2400, 3500], 'O:U': [1150, null], 'O:Os': [40.6, 129.7], 'O:Re': [220, 360], 'O:Sb': [656, 1425],
  'O:Bi': [817, 1890], 'O:Ge': [1115, null], 'O:As': [312, 465], 'O:Se': [null, 315], 'O:Th': [3350, 4400],
  // sulfides
  'S2:Fe': [1194, null], 'S2:Zn': [1850, null], 'S2:Cu': [1100, null], 'S2:Pb': [1118, null], 'S2:Hg': [580, null],
  'S2:Ag': [836, null], 'S2:Cd': [1750, null], 'S2:Na': [1176, null],
};
export const COMPOUND_DEFAULT_PHASE = { SALT: [800, 1400], OXIDE: [2000, 3000], SULFIDE: [1100, null] };

// Oxides that fall apart when heated: oxide → metal + O₂ (°C).
export const OXIDE_DECOMPOSE = { Hg: 500, Ag: 280, Au: 160, Pt: 450, Pd: 750 };
// Carbonates that release CO₂ when heated (°C); alkali carbonates do not.
export const CARBONATE_DECOMPOSE = { Ca: 825, Mg: 350, Zn: 300, Cu: 290, Fe: 500, Pb: 315, Ba: 1360, Sr: 1268, Mn: 400, Ni: 400, Co: 400, Cd: 357, Ag: 218 };
// Metal hydroxides that dehydrate to the oxide when heated (°C).
export const HYDROXIDE_DECOMPOSE = { Cu: 80, Fe: 200, Ni: 230, Co: 168, Zn: 125, Al: 300, Mg: 350, Ca: 512, Pb: 145, Cd: 130, Mn: 300, Cr: 300 };
// Metal oxides that carbon (or hydrogen) can reduce to the metal when hot.
export const REDUCIBLE_BY_CARBON = new Set(['Fe', 'Cu', 'Zn', 'Sn', 'Pb', 'Ni', 'Co', 'Cd', 'Ag', 'Hg', 'W', 'Mo', 'Bi', 'Sb', 'Mn', 'Ge', 'As']);
export const REDUCIBLE_BY_HYDROGEN = new Set(['Cu', 'Fe', 'Ni', 'Co', 'W', 'Mo', 'Ag', 'Pb', 'Sn', 'Bi']);

// Colours of particular compounds; others fall back to generic colours.
export const COMPOUND_COLOR = {
  'O:Cu': [30, 26, 24], 'O:Zn': [244, 244, 240], 'O:Al': [246, 246, 246], 'O:Ca': [240, 238, 232], 'O:Ti': [250, 250, 250],
  'O:Cr': [70, 130, 60], 'O:Mn': [40, 36, 36], 'O:Co': [40, 40, 70], 'O:Ni': [110, 150, 90], 'O:Pb': [232, 180, 60],
  'O:Hg': [210, 60, 30], 'O:Ag': [60, 40, 30], 'O:V': [230, 140, 30], 'O:U': [50, 60, 40], 'O:Ce': [240, 236, 200],
  'O:Nd': [190, 170, 200], 'O:Pr': [60, 50, 40], 'O:Bi': [240, 220, 90], 'O:Sb': [240, 240, 240], 'O:Mo': [230, 230, 220],
  'O:W': [220, 220, 80], 'O:Cd': [120, 60, 40], 'O:Sn': [240, 240, 236], 'O:Os': [240, 236, 200], 'O:Na': [244, 244, 240],
  'O:K': [240, 240, 200], 'O:Li': [244, 244, 244], 'O:Ba': [240, 240, 240], 'O:Sr': [244, 244, 244], 'O:B': [236, 236, 236],
  'O:Fe': [150, 70, 40],
  'S2:Fe': [50, 46, 40], 'S2:Zn': [240, 240, 230], 'S2:Cu': [30, 30, 32], 'S2:Pb': [60, 62, 70], 'S2:Hg': [200, 40, 30],
  'S2:Cd': [250, 200, 30], 'S2:Ag': [30, 30, 30], 'S2:Sb': [60, 60, 70],
  'OH:Cu': [70, 140, 220], 'OH:Fe': [170, 90, 40], 'OH:Ni': [120, 200, 110], 'OH:Co': [230, 140, 170], 'OH:Cr': [110, 150, 110],
  'OH:Mn': [220, 200, 190],
  'Cu-Cl': [140, 110, 60], 'Cu-S': [230, 236, 236], 'Ni-Cl': [200, 190, 80], 'Co-Cl': [70, 90, 200], 'Fe-Cl': [120, 70, 40],
  'Cr-Cl': [150, 80, 160], 'Mn-Cl': [230, 180, 200], 'Ag-Cl': [250, 250, 250], 'Ag-Br': [240, 236, 190], 'Ag-I': [240, 230, 140],
  'Pb-I': [250, 210, 40], 'Hg-I': [220, 50, 40], 'Cu-N': [60, 110, 200], 'Ni-N': [80, 170, 90],
};
// Colour that a metal's ions give to water.
export const ION_COLOR = {
  Cu: [70, 150, 230], Ni: [80, 190, 110], Co: [230, 110, 150], Fe: [190, 190, 90], Cr: [90, 150, 100], Mn: [236, 196, 210],
  V: [90, 110, 220], Au: [230, 210, 60], Pt: [220, 180, 60], Pd: [180, 120, 60], Nd: [190, 160, 210], Pr: [140, 200, 120],
  Er: [230, 170, 190], U: [200, 220, 90], Pu: [140, 90, 160],
};

// ---------------------------------------------------------------------------
// Physical data (SI units unless stated). Values are room-temperature
// handbook figures; a few marked "est." are estimates.
// ---------------------------------------------------------------------------

// Thermal conductivity, W/(m·K). Elements not listed use a value for their
// category (see elements.js).
export const THERMAL_K = {
  H: 0.18, He: 0.15, Li: 85, Be: 200, B: 27, C: 0.2 /* charcoal powder */, N: 0.026, O: 0.027, F: 0.028, Ne: 0.049,
  Na: 142, Mg: 156, Al: 237, Si: 149, P: 0.24, S: 0.2, Cl: 0.009, Ar: 0.018, K: 102, Ca: 201, Sc: 16, Ti: 22,
  V: 31, Cr: 94, Mn: 7.8, Fe: 80, Co: 100, Ni: 91, Cu: 401, Zn: 116, Ga: 41, Ge: 60, As: 50, Se: 0.5, Br: 0.12,
  Kr: 0.0095, Rb: 58, Sr: 35, Y: 17, Zr: 23, Nb: 54, Mo: 139, Tc: 51, Ru: 117, Rh: 150, Pd: 72, Ag: 429, Cd: 97,
  In: 82, Sn: 67, Sb: 24, Te: 3, I: 0.45, Xe: 0.0057, Cs: 36, Ba: 18, La: 13, Ce: 11, Pr: 12.5, Nd: 16.5, Pm: 15,
  Sm: 13, Eu: 14, Gd: 10.6, Tb: 11, Dy: 10.7, Ho: 16, Er: 14.5, Tm: 17, Yb: 39, Lu: 16, Hf: 23, Ta: 57, W: 173,
  Re: 48, Os: 88, Ir: 147, Pt: 72, Au: 318, Hg: 8.3, Tl: 46, Pb: 35, Bi: 8, Po: 20, At: 2 /* est. */, Rn: 0.0036,
  Fr: 15 /* est. */, Ra: 19, Ac: 12, Th: 54, Pa: 47, U: 27, Np: 6.3, Pu: 6.7,
};

// Latent heats, J/g: [fusion, vaporisation]. Elements not listed use Richards'
// rule (ΔS_fus ≈ 9.6 J/mol·K) and Trouton's rule (ΔS_vap ≈ 95 J/mol·K).
export const LATENT = {
  H: [58, 446], He: [5.2, 20.7], Li: [432, 21180], N: [25.7, 199], O: [13.9, 213], F: [13.4, 166], Ne: [16.6, 86],
  Na: [113, 4240], Mg: [349, 5250], Al: [397, 10500], P: [21, 400], S: [54, 290], Cl: [90, 288], Ar: [29.5, 161],
  K: [59, 2075], Fe: [247, 6090], Cu: [209, 4730], Zn: [112, 1755], Ga: [80, 3700], Br: [66, 187], Ag: [105, 2390],
  Sn: [59, 2490], I: [62, 164], Xe: [13.3, 96], W: [285, 4480], Ti: [295, 8800], Pt: [113, 2620], Au: [64, 1650],
  Hg: [11.4, 295], Pb: [23, 866], U: [38, 1760], Rn: [14, 82], Cs: [16.4, 476],
};

// Kinetics of reactions with water and air, per element.
//   waterFlux   cold water: mol of metal reacting per cm² of contact per second
//   hotWater    the same, but only in water above 70 °C
//   tarnishTau  seconds for a 1 cm³ piece to oxidise right through in air
//   burnTime    seconds for a 1 cm³ piece to burn away once alight
//   igniteTau   seconds of flame contact to light it (otherwise it must be heated to `ignite`)
export const KINETICS = {
  Li: { waterFlux: 2e-4, tarnishTau: 1e6, burnTime: 90 },
  Na: { waterFlux: 1.5e-3, tarnishTau: 2e5, burnTime: 90 },
  K: { waterFlux: 8e-3, tarnishTau: 2e4, burnTime: 45 },
  Rb: { waterFlux: 0.05, burnTime: 30 },
  Cs: { waterFlux: 0.2, burnTime: 20 },
  Fr: { waterFlux: 0.2, burnTime: 20 },
  Ca: { waterFlux: 1e-4, tarnishTau: 1e7, burnTime: 60 },
  Sr: { waterFlux: 4e-4, tarnishTau: 1e6, burnTime: 60 },
  Ba: { waterFlux: 8e-4, tarnishTau: 2e5, burnTime: 60 },
  Ra: { waterFlux: 8e-4, burnTime: 60 },
  Mg: { hotWater: 5e-5, burnTime: 30 },
  Mn: { hotWater: 1e-8 },
  Eu: { waterFlux: 5e-5, tarnishTau: 1e6 },
  Yb: { waterFlux: 1e-5 },
  Y: { waterFlux: 1e-7 }, La: { waterFlux: 1e-7, tarnishTau: 3e7 }, Ce: { waterFlux: 1e-7, tarnishTau: 1e7, burnTime: 30 },
  Pr: { waterFlux: 1e-7 }, Nd: { waterFlux: 1e-7 }, Pm: { waterFlux: 1e-7 }, Sm: { waterFlux: 1e-7 }, Gd: { waterFlux: 1e-7 },
  Tb: { waterFlux: 1e-7 }, Dy: { waterFlux: 1e-7 }, Ho: { waterFlux: 1e-7 }, Er: { waterFlux: 1e-7 }, Tm: { waterFlux: 1e-7 },
  Lu: { waterFlux: 1e-7 },
  C: { burnTime: 600, igniteTau: 10 }, S: { burnTime: 240, igniteTau: 5 }, P: { burnTime: 40, igniteTau: 0.2, airPower: 0.05 /* W of slow oxidation */ },
  B: { burnTime: 60 }, Zn: { burnTime: 60 }, Ti: { burnTime: 60 }, Zr: { burnTime: 60 }, U: { burnTime: 120 },
  Th: { burnTime: 120 }, Np: { burnTime: 120 }, Pu: { burnTime: 120 },
};

// ---------- radioactivity ----------
// Isotopes in the natural decay chains (and the long-lived natural
// radioisotopes of otherwise stable elements). Half-lives in seconds, decay
// energy Q in MeV. `to` is the daughter, or a list of [daughter, branching].
const Y = 3.15576e7, D = 86400, H = 3600, MIN = 60;
export const ISOTOPE_LIST = [
  // uranium-238 series
  ['U-238', 4.468e9 * Y, 'Th-234', 4.27, 'α'], ['Th-234', 24.10 * D, 'Pa-234m', 0.27, 'β'],
  ['Pa-234m', 1.17 * MIN, 'U-234', 2.27, 'β'], ['U-234', 2.455e5 * Y, 'Th-230', 4.86, 'α'],
  ['Th-230', 7.54e4 * Y, 'Ra-226', 4.77, 'α'], ['Ra-226', 1600 * Y, 'Rn-222', 4.87, 'α'],
  ['Rn-222', 3.8235 * D, 'Po-218', 5.59, 'α'], ['Po-218', 3.098 * MIN, 'Pb-214', 6.11, 'α'],
  ['Pb-214', 26.8 * MIN, 'Bi-214', 1.02, 'β'], ['Bi-214', 19.9 * MIN, 'Po-214', 3.27, 'β'],
  ['Po-214', 164.3e-6, 'Pb-210', 7.83, 'α'], ['Pb-210', 22.2 * Y, 'Bi-210', 0.064, 'β'],
  ['Bi-210', 5.012 * D, 'Po-210', 1.16, 'β'], ['Po-210', 138.376 * D, 'Pb-206', 5.41, 'α'], ['Pb-206', null],
  // thorium-232 series
  ['Th-232', 1.405e10 * Y, 'Ra-228', 4.08, 'α'], ['Ra-228', 5.75 * Y, 'Ac-228', 0.046, 'β'],
  ['Ac-228', 6.15 * H, 'Th-228', 2.12, 'β'], ['Th-228', 1.912 * Y, 'Ra-224', 5.52, 'α'],
  ['Ra-224', 3.66 * D, 'Rn-220', 5.79, 'α'], ['Rn-220', 55.6, 'Po-216', 6.40, 'α'],
  ['Po-216', 0.145, 'Pb-212', 6.91, 'α'], ['Pb-212', 10.64 * H, 'Bi-212', 0.57, 'β'],
  ['Bi-212', 60.55 * MIN, [['Po-212', 0.6406], ['Tl-208', 0.3594]], 4.5, 'β/α'],
  ['Po-212', 0.299e-6, 'Pb-208', 8.95, 'α'], ['Tl-208', 3.053 * MIN, 'Pb-208', 5.0, 'β'], ['Pb-208', null],
  // uranium-235 (actinium) series
  ['U-235', 7.04e8 * Y, 'Th-231', 4.68, 'α'], ['Th-231', 25.52 * H, 'Pa-231', 0.39, 'β'],
  ['Pa-231', 3.276e4 * Y, 'Ac-227', 5.15, 'α'], ['Ac-227', 21.772 * Y, [['Th-227', 0.9862], ['Fr-223', 0.0138]], 0.045, 'β'],
  ['Th-227', 18.68 * D, 'Ra-223', 6.15, 'α'], ['Fr-223', 22.0 * MIN, 'Ra-223', 1.15, 'β'],
  ['Ra-223', 11.43 * D, 'Rn-219', 5.98, 'α'], ['Rn-219', 3.96, 'Po-215', 6.95, 'α'],
  ['Po-215', 1.781e-3, 'Pb-211', 7.53, 'α'], ['Pb-211', 36.1 * MIN, 'Bi-211', 1.37, 'β'],
  ['Bi-211', 2.14 * MIN, 'Tl-207', 6.75, 'α'], ['Tl-207', 4.77 * MIN, 'Pb-207', 1.42, 'β'], ['Pb-207', null],
  ['At-219', 56, 'Bi-215', 6.39, 'α'], ['Bi-215', 7.6 * MIN, 'Po-215', 2.25, 'β'],
  // neptunium series
  ['Np-237', 2.144e6 * Y, 'Pa-233', 4.96, 'α'], ['Pa-233', 26.975 * D, 'U-233', 0.57, 'β'],
  ['U-233', 1.592e5 * Y, 'Th-229', 4.91, 'α'], ['Th-229', 7932 * Y, 'Ra-225', 5.17, 'α'],
  ['Ra-225', 14.9 * D, 'Ac-225', 0.36, 'β'], ['Ac-225', 9.92 * D, 'Fr-221', 5.94, 'α'],
  ['Fr-221', 4.8 * MIN, 'At-217', 6.46, 'α'], ['At-217', 32.3e-3, 'Bi-213', 7.2, 'α'],
  ['Bi-213', 45.6 * MIN, 'Po-213', 1.42, 'β'], ['Po-213', 3.72e-6, 'Pb-209', 8.54, 'α'],
  ['Pb-209', 3.253 * H, 'Bi-209', 0.64, 'β'], ['Bi-209', 2.01e19 * Y, 'Tl-205', 3.14, 'α'], ['Tl-205', null],
  // plutonium
  ['Pu-244', 8.0e7 * Y, 'U-240', 4.67, 'α'], ['U-240', 14.1 * H, 'Np-240', 0.39, 'β'],
  ['Np-240', 61.9 * MIN, 'Pu-240', 2.2, 'β'], ['Pu-240', 6561 * Y, 'U-236', 5.26, 'α'],
  ['U-236', 2.342e7 * Y, 'Th-232', 4.57, 'α'], ['Pu-239', 2.411e4 * Y, 'U-235', 5.24, 'α'],
  // other naturally occurring radioisotopes
  ['Tc-99', 2.111e5 * Y, 'Ru-99', 0.294, 'β'], ['Ru-99', null],
  ['Pm-147', 2.6234 * Y, 'Sm-147', 0.224, 'β'], ['Sm-147', 1.06e11 * Y, 'Nd-143', 2.31, 'α'], ['Nd-143', null],
  ['K-40', 1.248e9 * Y, [['Ca-40', 0.8928], ['Ar-40', 0.1072]], 1.31, 'β'], ['Ca-40', null], ['Ar-40', null],
  ['Rb-87', 4.97e10 * Y, 'Sr-87', 0.283, 'β'], ['Sr-87', null],
  ['Lu-176', 3.76e10 * Y, 'Hf-176', 1.19, 'β'], ['Hf-176', null],
  ['Re-187', 4.12e10 * Y, 'Os-187', 0.0026, 'β'], ['Os-187', null],
  ['In-115', 4.41e14 * Y, 'Sn-115', 0.5, 'β'], ['Sn-115', null],
];

// Natural isotopic make-up of each element that has radioactive isotopes
// (fraction of atoms; the remainder, if any, is stable isotopes).
export const NATURAL_ISOTOPES = {
  U: [['U-238', 0.992742], ['U-235', 0.0072], ['U-234', 0.000054]], Th: [['Th-232', 1]], Ra: [['Ra-226', 1]],
  Rn: [['Rn-222', 1]], Po: [['Po-210', 1]], Ac: [['Ac-227', 1]], Pa: [['Pa-231', 1]], Fr: [['Fr-223', 1]],
  At: [['At-219', 1]], Tc: [['Tc-99', 1]], Pm: [['Pm-147', 1]], Np: [['Np-237', 1]], Pu: [['Pu-244', 1]],
  Bi: [['Bi-209', 1]], K: [['K-40', 0.000117]], Rb: [['Rb-87', 0.2783]], Sm: [['Sm-147', 0.15]],
  Lu: [['Lu-176', 0.026]], Re: [['Re-187', 0.626]], In: [['In-115', 0.957]],
};
