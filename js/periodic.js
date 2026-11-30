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
//   water    reacts with cold water: rate per contact per frame.
//   hotWater reacts only with water above 70 °C.
//   tarnish  slowly oxidises in air (rate per frame).
//   ignite   temperature at which a bulk piece catches fire in air;
//            burnTemp flame temperature; flame = flame-test colour.
//   airHeat  self-heating from slow oxidation in air (white phosphorus).
//   decay    radioactive decay { to, p }: p per frame with 1 frame ≈ 1 hour.
//   heatGen  °C per frame of radioactive self-heating. glow: radioluminescence.
//   radioactive  shown in the info line even when too slow to see.

export const ELEMENT_DATA = [
  [1, 'H', 'Hydrogen', 1.008, 'nonmetal', 'g', -259.16, -252.87, null, [220, 230, 255],
    { ox: 1, ignite: 500, burnTemp: 2000, flame: [190, 205, 255] }],
  [2, 'He', 'Helium', 4.0026, 'noble', 'g', -272.2, -268.93, null, [255, 220, 210], { discharge: [255, 190, 160] }],
  [3, 'Li', 'Lithium', 6.94, 'alkali', 'p', 180.5, 1342, 0.534, [196, 198, 204],
    { e0: -3.04, ox: 1, water: 0.03, waterHeat: 30, tarnish: 0.0002, ignite: 180, burnTemp: 1400, flame: [255, 40, 70] }],
  [4, 'Be', 'Beryllium', 9.0122, 'alkaline', 's', 1287, 2469, 1.85, [170, 176, 180], { e0: -1.85, ox: 2 }],
  [5, 'B', 'Boron', 10.81, 'metalloid', 'p', 2076, 3927, 2.34, [82, 70, 60],
    { ox: 3, ignite: 700, burnTemp: 1500, flame: [100, 255, 120] }],
  [6, 'C', 'Carbon', 12.011, 'nonmetal', 'p', null, 3642, 2.267, [40, 40, 44],
    { ox: 4, sublimes: true, ignite: 350, burnTemp: 1000, cond: 0.6 }],
  [7, 'N', 'Nitrogen', 14.007, 'nonmetal', 'g', -210, -195.8, null, [190, 200, 220], { ox: 5 }],
  [8, 'O', 'Oxygen', 15.999, 'nonmetal', 'g', -218.8, -183, null, [140, 190, 255], {}],
  [9, 'F', 'Fluorine', 18.998, 'halogen', 'g', -219.6, -188.1, null, [230, 230, 140], { halogen: 4 }],
  [10, 'Ne', 'Neon', 20.180, 'noble', 'g', -248.6, -246.0, null, [255, 200, 180], { discharge: [255, 80, 30] }],
  [11, 'Na', 'Sodium', 22.990, 'alkali', 'p', 97.8, 883, 0.968, [204, 208, 214],
    { e0: -2.71, ox: 1, water: 0.15, waterHeat: 650, tarnish: 0.0005, ignite: 125, burnTemp: 900, flame: [255, 196, 60] }],
  [12, 'Mg', 'Magnesium', 24.305, 'alkaline', 's', 650, 1090, 1.738, [190, 194, 200],
    { e0: -2.37, ox: 2, hotWater: 0.01, ignite: 600, burnTemp: 3100, flame: [255, 255, 255] }],
  [13, 'Al', 'Aluminium', 26.982, 'post', 's', 660.3, 2519, 2.70, [200, 204, 210], { e0: -1.66, ox: 3, acidSlow: true, cond: 0.95 }],
  [14, 'Si', 'Silicon', 28.085, 'metalloid', 'p', 1414, 3265, 2.329, [104, 112, 132], { ox: 4, cond: 0.7 }],
  [15, 'P', 'Phosphorus', 30.974, 'nonmetal', 'p', 44.1, 280.5, 1.823, [242, 236, 200],
    { ox: 5, oxHal: 3, ignite: 30, airHeat: 0.6, burnTemp: 800, flame: [255, 255, 215], chemGlow: [120, 255, 140], cond: 0.1 }],
  [16, 'S', 'Sulfur', 32.06, 'nonmetal', 'p', 115.2, 444.6, 2.07, [232, 212, 52],
    { ox: 4, oxHal: 6, ignite: 232, burnTemp: 800, flame: [90, 110, 255], cond: 0.1 }],
  [17, 'Cl', 'Chlorine', 35.45, 'halogen', 'g', -101.5, -34.0, null, [190, 230, 90], { halogen: 3 }],
  [18, 'Ar', 'Argon', 39.948, 'noble', 'g', -189.3, -185.8, null, [210, 200, 235], { discharge: [190, 110, 255] }],
  [19, 'K', 'Potassium', 39.098, 'alkali', 'p', 63.5, 759, 0.862, [200, 200, 210],
    { e0: -2.93, ox: 1, water: 0.3, waterHeat: 800, tarnish: 0.002, ignite: 60, burnTemp: 900, flame: [200, 140, 255] }],
  [20, 'Ca', 'Calcium', 40.078, 'alkaline', 'p', 842, 1484, 1.55, [214, 214, 208],
    { e0: -2.87, ox: 2, water: 0.04, waterHeat: 60, tarnish: 0.0001, ignite: 790, burnTemp: 2000, flame: [255, 110, 40] }],
  [21, 'Sc', 'Scandium', 44.956, 'transition', 's', 1541, 2836, 2.985, [200, 200, 196], { e0: -2.08, ox: 3 }],
  [22, 'Ti', 'Titanium', 47.867, 'transition', 's', 1668, 3287, 4.506, [160, 162, 168],
    { e0: -1.63, ox: 4, passive: true, ignite: 1200, burnTemp: 2500, flame: [255, 255, 240], cond: 0.45 }],
  [23, 'V', 'Vanadium', 50.942, 'transition', 's', 1910, 3407, 6.0, [170, 174, 184], { e0: -1.18, ox: 5, oxSalt: 3 }],
  [24, 'Cr', 'Chromium', 51.996, 'transition', 's', 1907, 2671, 7.19, [204, 208, 218], { e0: -0.74, ox: 3 }],
  [25, 'Mn', 'Manganese', 54.938, 'transition', 's', 1246, 2061, 7.21, [168, 158, 158], { e0: -1.18, ox: 2, oxOxide: 4, hotWater: 0.002, cond: 0.3 }],
  [26, 'Fe', 'Iron', 55.845, 'transition', 's', 1538, 2862, 7.874, [150, 160, 176], { e0: -0.44, ox: 2, oxOxide: 3, oxHal: 3 }],
  [27, 'Co', 'Cobalt', 58.933, 'transition', 's', 1495, 2927, 8.90, [156, 158, 178], { e0: -0.28, ox: 2 }],
  [28, 'Ni', 'Nickel', 58.693, 'transition', 's', 1455, 2913, 8.908, [186, 180, 164], { e0: -0.26, ox: 2 }],
  [29, 'Cu', 'Copper', 63.546, 'transition', 's', 1084.6, 2562, 8.96, [194, 112, 62], { e0: 0.34, ox: 2, flame: [80, 230, 170], cond: 1.0 }],
  [30, 'Zn', 'Zinc', 65.38, 'transition', 's', 419.5, 907, 7.14, [176, 186, 196],
    { e0: -0.76, ox: 2, ignite: 900, burnTemp: 1500, flame: [170, 255, 210] }],
  [31, 'Ga', 'Gallium', 69.723, 'post', 's', 29.76, 2400, 5.91, [190, 196, 206], { e0: -0.53, ox: 3, acidSlow: true, cond: 0.5 }],
  [32, 'Ge', 'Germanium', 72.630, 'metalloid', 's', 938.3, 2833, 5.323, [150, 154, 158], { e0: 0.12, ox: 4, cond: 0.5 }],
  [33, 'As', 'Arsenic', 74.922, 'metalloid', 'p', null, 615, 5.727, [112, 116, 122], { e0: 0.3, ox: 3, sublimes: true, cond: 0.4 }],
  [34, 'Se', 'Selenium', 78.971, 'nonmetal', 'p', 221, 685, 4.81, [110, 46, 44], { ox: 4, flame: [100, 120, 255], cond: 0.15 }],
  [35, 'Br', 'Bromine', 79.904, 'halogen', 'l', -7.2, 58.8, 3.1028, [140, 36, 16], { halogen: 2, cond: 0.1 }],
  [36, 'Kr', 'Krypton', 83.798, 'noble', 'g', -157.4, -153.4, null, [220, 220, 235], { discharge: [235, 235, 255] }],
  [37, 'Rb', 'Rubidium', 85.468, 'alkali', 'p', 39.3, 688, 1.532, [196, 194, 200],
    { e0: -2.98, ox: 1, water: 0.5, waterHeat: 900, explodesInWater: 2, ignite: 20, burnTemp: 900, flame: [210, 60, 140] }],
  [38, 'Sr', 'Strontium', 87.62, 'alkaline', 'p', 777, 1377, 2.64, [214, 208, 190],
    { e0: -2.89, ox: 2, water: 0.06, waterHeat: 60, tarnish: 0.0003, ignite: 700, burnTemp: 2000, flame: [255, 30, 40] }],
  [39, 'Y', 'Yttrium', 88.906, 'transition', 's', 1526, 2930, 4.472, [196, 196, 192], { e0: -2.37, ox: 3, water: 0.002, waterHeat: 30 }],
  [40, 'Zr', 'Zirconium', 91.224, 'transition', 's', 1855, 4409, 6.52, [184, 184, 178],
    { e0: -1.45, ox: 4, passive: true, ignite: 1000, burnTemp: 2500, flame: [255, 255, 240], cond: 0.4 }],
  [41, 'Nb', 'Niobium', 92.906, 'transition', 's', 2477, 4744, 8.57, [176, 178, 190], { e0: -1.1, ox: 5, passive: true }],
  [42, 'Mo', 'Molybdenum', 95.95, 'transition', 's', 2623, 4639, 10.28, [170, 172, 180], { e0: -0.2, ox: 6, passive: true, cond: 0.9 }],
  [43, 'Tc', 'Technetium', 98, 'transition', 's', 2157, 4265, 11, [176, 178, 186], { e0: 0.4, ox: 7, radioactive: true, trace: true }],
  [44, 'Ru', 'Ruthenium', 101.07, 'transition', 's', 2334, 4150, 12.45, [184, 186, 192], { e0: 0.46, ox: 4 }],
  [45, 'Rh', 'Rhodium', 102.91, 'transition', 's', 1964, 3695, 12.41, [206, 208, 212], { e0: 0.76, ox: 3 }],
  [46, 'Pd', 'Palladium', 106.42, 'transition', 's', 1554.9, 2963, 12.023, [196, 194, 188], { e0: 0.95, ox: 2 }],
  [47, 'Ag', 'Silver', 107.87, 'transition', 's', 961.8, 2162, 10.49, [218, 220, 226], { e0: 0.80, ox: 1, cond: 1.0 }],
  [48, 'Cd', 'Cadmium', 112.41, 'transition', 's', 321.1, 767, 8.65, [178, 184, 196], { e0: -0.40, ox: 2 }],
  [49, 'In', 'Indium', 114.82, 'post', 's', 156.6, 2072, 7.31, [190, 192, 204], { e0: -0.34, ox: 3, flame: [90, 80, 255] }],
  [50, 'Sn', 'Tin', 118.71, 'post', 's', 231.9, 2602, 7.287, [196, 198, 204], { e0: -0.14, ox: 2, oxOxide: 4, oxHal: 4, cond: 0.65 }],
  [51, 'Sb', 'Antimony', 121.76, 'metalloid', 's', 630.6, 1587, 6.697, [176, 178, 186], { e0: 0.15, ox: 3, cond: 0.45 }],
  [52, 'Te', 'Tellurium', 127.60, 'metalloid', 'p', 449.5, 988, 6.24, [160, 162, 168], { e0: 0.53, ox: 4, oxHal: 6, cond: 0.3 }],
  [53, 'I', 'Iodine', 126.90, 'halogen', 'p', 113.7, 184.3, 4.933, [62, 40, 92], { halogen: 1, vaporColor: [170, 60, 220], cond: 0.1 }],
  [54, 'Xe', 'Xenon', 131.29, 'noble', 'g', -111.8, -108.1, null, [200, 210, 240], { discharge: [120, 150, 255], oxHal: 2 }],
  [55, 'Cs', 'Caesium', 132.91, 'alkali', 'p', 28.5, 671, 1.93, [222, 204, 130],
    { e0: -3.03, ox: 1, water: 0.7, waterHeat: 900, explodesInWater: 3, ignite: 20, burnTemp: 900, flame: [140, 120, 255] }],
  [56, 'Ba', 'Barium', 137.33, 'alkaline', 'p', 727, 1845, 3.51, [188, 190, 196],
    { e0: -2.91, ox: 2, water: 0.08, waterHeat: 60, tarnish: 0.0005, ignite: 550, burnTemp: 2000, flame: [180, 255, 120] }],
  [57, 'La', 'Lanthanum', 138.91, 'lanthanide', 's', 920, 3464, 6.162, [196, 196, 190], { e0: -2.38, ox: 3, water: 0.002, waterHeat: 30, tarnish: 0.0001, ignite: 440 }],
  [58, 'Ce', 'Cerium', 140.12, 'lanthanide', 's', 795, 3443, 6.77, [200, 198, 186], { e0: -2.34, ox: 3, oxOxide: 4, water: 0.002, waterHeat: 30, tarnish: 0.0002, ignite: 160, flame: [255, 255, 220] }],
  [59, 'Pr', 'Praseodymium', 140.91, 'lanthanide', 's', 931, 3520, 6.77, [196, 198, 186], { e0: -2.35, ox: 3, water: 0.002, waterHeat: 30, ignite: 290 }],
  [60, 'Nd', 'Neodymium', 144.24, 'lanthanide', 's', 1021, 3074, 7.01, [192, 192, 190], { e0: -2.32, ox: 3, water: 0.002, waterHeat: 30, ignite: 270 }],
  [61, 'Pm', 'Promethium', 145, 'lanthanide', 's', 1042, 3000, 7.26, [190, 196, 190],
    { e0: -2.30, ox: 3, decay: { to: 'Sm', p: 0.00003 }, glow: [140, 255, 200], radioactive: true, trace: true }],
  [62, 'Sm', 'Samarium', 150.36, 'lanthanide', 's', 1072, 1794, 7.52, [200, 198, 190], { e0: -2.30, ox: 3, water: 0.002, waterHeat: 30, ignite: 150 }],
  [63, 'Eu', 'Europium', 151.96, 'lanthanide', 's', 822, 1529, 5.264, [204, 200, 180], { e0: -2.81, ox: 2, water: 0.02, waterHeat: 50, tarnish: 0.0003, ignite: 180 }],
  [64, 'Gd', 'Gadolinium', 157.25, 'lanthanide', 's', 1312, 3273, 7.90, [196, 196, 192], { e0: -2.28, ox: 3, water: 0.002, waterHeat: 30 }],
  [65, 'Tb', 'Terbium', 158.93, 'lanthanide', 's', 1356, 3230, 8.23, [194, 194, 192], { e0: -2.31, ox: 3, water: 0.002, waterHeat: 30 }],
  [66, 'Dy', 'Dysprosium', 162.50, 'lanthanide', 's', 1407, 2567, 8.54, [194, 196, 196], { e0: -2.29, ox: 3, water: 0.002, waterHeat: 30 }],
  [67, 'Ho', 'Holmium', 164.93, 'lanthanide', 's', 1461, 2720, 8.79, [196, 196, 192], { e0: -2.33, ox: 3, water: 0.002, waterHeat: 30 }],
  [68, 'Er', 'Erbium', 167.26, 'lanthanide', 's', 1529, 2868, 9.066, [198, 196, 196], { e0: -2.31, ox: 3, water: 0.002, waterHeat: 30 }],
  [69, 'Tm', 'Thulium', 168.93, 'lanthanide', 's', 1545, 1950, 9.32, [194, 196, 198], { e0: -2.31, ox: 3, water: 0.002, waterHeat: 30 }],
  [70, 'Yb', 'Ytterbium', 173.05, 'lanthanide', 's', 824, 1196, 6.90, [200, 200, 192], { e0: -2.76, ox: 3, water: 0.01, waterHeat: 40 }],
  [71, 'Lu', 'Lutetium', 174.97, 'lanthanide', 's', 1652, 3402, 9.841, [196, 196, 196], { e0: -2.28, ox: 3, water: 0.002, waterHeat: 30 }],
  [72, 'Hf', 'Hafnium', 178.49, 'transition', 's', 2233, 4603, 13.31, [180, 182, 186], { e0: -1.55, ox: 4, passive: true, cond: 0.4 }],
  [73, 'Ta', 'Tantalum', 180.95, 'transition', 's', 3017, 5458, 16.69, [160, 160, 176], { e0: -0.6, ox: 5, passive: true, cond: 0.6 }],
  [74, 'W', 'Tungsten', 183.84, 'transition', 's', 3422, 5555, 19.25, [140, 142, 150], { e0: -0.12, ox: 6, passive: true, cond: 0.9 }],
  [75, 'Re', 'Rhenium', 186.21, 'transition', 's', 3186, 5596, 21.02, [170, 172, 180], { e0: 0.3, ox: 7 }],
  [76, 'Os', 'Osmium', 190.23, 'transition', 's', 3033, 5012, 22.59, [150, 166, 192], { e0: 0.65, ox: 8 }],
  [77, 'Ir', 'Iridium', 192.22, 'transition', 's', 2446, 4428, 22.56, [206, 206, 210], { e0: 1.16, ox: 4 }],
  [78, 'Pt', 'Platinum', 195.08, 'transition', 's', 1768.3, 3825, 21.45, [214, 214, 216], { e0: 1.18, ox: 4, oxSalt: 2 }],
  [79, 'Au', 'Gold', 196.97, 'transition', 's', 1064.2, 2856, 19.3, [232, 190, 64], { e0: 1.50, ox: 3, cond: 0.95 }],
  [80, 'Hg', 'Mercury', 200.59, 'transition', 'l', -38.83, 356.7, 13.534, [196, 200, 208], { e0: 0.85, ox: 2, cond: 0.45 }],
  [81, 'Tl', 'Thallium', 204.38, 'post', 's', 304, 1473, 11.85, [170, 172, 178], { e0: -0.34, ox: 1, flame: [100, 255, 100] }],
  [82, 'Pb', 'Lead', 207.2, 'post', 's', 327.5, 1749, 11.34, [112, 116, 128], { e0: -0.13, ox: 2, acidSlow: true, cond: 0.55 }],
  [83, 'Bi', 'Bismuth', 208.98, 'post', 's', 271.4, 1564, 9.78, [204, 176, 196], { e0: 0.31, ox: 3, cond: 0.3 }],
  [84, 'Po', 'Polonium', 209, 'post', 's', 254, 962, 9.196, [176, 180, 190],
    { e0: 0.37, ox: 4, decay: { to: 'Pb', p: 0.00021 }, heatGen: 3, glow: [120, 160, 255], radioactive: true }],
  [85, 'At', 'Astatine', 210, 'halogen', 'p', 302, 337, 6.4, [60, 50, 60],
    { halogen: 0, decay: { to: 'Po', p: 0.085 }, heatGen: 5, radioactive: true, trace: true }],
  [86, 'Rn', 'Radon', 222, 'noble', 'g', -71, -61.7, null, [230, 210, 210],
    { discharge: [255, 80, 80], decay: { to: 'Pb', p: 0.0076 }, heatGen: 0.1, radioactive: true }],
  [87, 'Fr', 'Francium', 223, 'alkali', 'p', 27, 677, 1.87, [210, 200, 180],
    { e0: -2.9, ox: 1, water: 0.7, waterHeat: 900, decay: { to: 'Ra', p: 0.8 }, heatGen: 5, radioactive: true, trace: true }],
  [88, 'Ra', 'Radium', 226, 'alkaline', 'p', 700, 1737, 5.5, [214, 216, 206],
    { e0: -2.8, ox: 2, water: 0.08, waterHeat: 60, decay: { to: 'Rn', p: 0.00000005 }, glow: [140, 255, 200], radioactive: true, flame: [255, 60, 80] }],
  [89, 'Ac', 'Actinium', 227, 'actinide', 's', 1050, 3200, 10.07, [204, 206, 210],
    { e0: -2.2, ox: 3, decay: { to: 'Th', p: 0.0000036 }, heatGen: 0.3, glow: [110, 160, 255], radioactive: true }],
  [90, 'Th', 'Thorium', 232.04, 'actinide', 's', 1750, 4788, 11.7, [170, 172, 172], { e0: -1.90, ox: 4, ignite: 800, radioactive: true, cond: 0.45 }],
  [91, 'Pa', 'Protactinium', 231.04, 'actinide', 's', 1568, 4000, 15.37, [176, 178, 176], { e0: -1.4, ox: 5, radioactive: true, trace: true, cond: 0.45 }],
  [92, 'U', 'Uranium', 238.03, 'actinide', 's', 1132.2, 4131, 19.1, [132, 138, 130], { e0: -1.80, ox: 6, oxSalt: 4, ignite: 600, radioactive: true, cond: 0.4 }],
  [93, 'Np', 'Neptunium', 237, 'actinide', 's', 639, 4174, 20.45, [160, 164, 168], { e0: -1.79, ox: 4, ignite: 600, radioactive: true, trace: true, cond: 0.3 }],
  [94, 'Pu', 'Plutonium', 244, 'actinide', 's', 639.4, 3228, 19.82, [150, 150, 150], { e0: -2.0, ox: 4, ignite: 500, heatGen: 0.02, radioactive: true, trace: true, cond: 0.3 }],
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
