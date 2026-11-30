// Element definitions for the sandbox.
// Every element is a plain object; the simulation reads these properties:
//   state       NONE | SOLID | POWDER | LIQUID | GAS | ENERGY
//   color       base [r, g, b];  vary = random brightness spread per particle
//   density     heavier things sink through lighter liquids and gases
//   cond        heat conductivity (0 = perfect insulator, 1 = metal)
//   temp        temperature (°C) a freshly drawn particle starts at
//   high / low  phase changes: { t: threshold °C, to: element key, p: chance per frame }
//   flammable   chance per frame of catching from an adjacent flame
//   ignite      temperature at which it catches fire (or detonates, for explosives)
//   burn        [min, max] frames a burning particle lasts
//   explosive   blast radius when it detonates
//   conductive  carries electric sparks

export const AMBIENT = 22;
export const ST = { NONE: 0, SOLID: 1, POWDER: 2, LIQUID: 3, GAS: 4, ENERGY: 5 };

export const CATEGORIES = [
  { id: 'powders', name: 'Powders' },
  { id: 'liquids', name: 'Liquids' },
  { id: 'gases', name: 'Gases' },
  { id: 'solids', name: 'Solids' },
  { id: 'explosive', name: 'Explosive' },
  { id: 'electric', name: 'Electric' },
  { id: 'special', name: 'Special' },
  { id: 'tools', name: 'Tools' },
];

// Render hints (used by render.js)
export const R = { PLAIN: 0, FIRE: 1, FADE: 2, CONDUCTOR: 3, LAMP: 4, CLONE: 5 };

const defs = [
  { key: 'EMPTY', name: 'Air', state: ST.NONE, color: [12, 13, 18], cond: 0.08, density: 0 },

  // ---------- powders ----------
  { key: 'SAND', name: 'Sand', cat: 'powders', state: ST.POWDER, color: [222, 196, 128], vary: 18,
    density: 1.6, cond: 0.3, high: { t: 1700, to: 'LAVA', ctype: 'GLASS' },
    desc: 'Piles into dunes and sinks in water. Melts into glass at extreme heat.' },
  { key: 'SALT', name: 'Salt', cat: 'powders', state: ST.POWDER, color: [236, 236, 240], vary: 12,
    density: 1.5, cond: 0.3, desc: 'Dissolves in water, making salt water.' },
  { key: 'SNOW', name: 'Snow', cat: 'powders', state: ST.POWDER, color: [228, 238, 252], vary: 10,
    density: 0.6, cond: 0.3, temp: -10, high: { t: 0, to: 'WATER', p: 0.02 },
    desc: 'Light, cold flakes. Melts into water above 0°C.' },
  { key: 'STONE', name: 'Stone', cat: 'powders', state: ST.POWDER, color: [128, 124, 120], vary: 14,
    density: 2.2, cond: 0.4, high: { t: 1200, to: 'LAVA' }, desc: 'Heavy gravel. Lava cools into it; melts at 1200°C.' },
  { key: 'ASH', name: 'Ash', cat: 'powders', state: ST.POWDER, color: [92, 90, 88], vary: 16,
    density: 0.5, cond: 0.2, desc: 'What is left after wood burns.' },

  // ---------- liquids ----------
  { key: 'WATER', name: 'Water', cat: 'liquids', state: ST.LIQUID, color: [40, 110, 230], vary: 8,
    density: 1.0, cond: 0.6, spread: 6, acidproof: true,
    high: { t: 100, to: 'STEAM', p: 0.08 }, low: { t: 0, to: 'ICE', p: 0.02 },
    desc: 'Flows and puts out fires. Boils at 100°C, freezes at 0°C.' },
  { key: 'SALTWATER', name: 'Salt Water', cat: 'liquids', state: ST.LIQUID, color: [64, 134, 212], vary: 8,
    density: 1.05, cond: 0.6, spread: 6, acidproof: true,
    high: { t: 104, to: 'STEAM', p: 0.08 }, low: { t: -10, to: 'ICE', p: 0.02 },
    desc: 'Slightly denser than water. Boiling it leaves salt behind.' },
  { key: 'OIL', name: 'Oil', cat: 'liquids', state: ST.LIQUID, color: [74, 52, 26], vary: 6,
    density: 0.8, cond: 0.3, spread: 4, flammable: 0.25, ignite: 220, burn: [40, 90], burnTemp: 650,
    burnsInto: 'SMOKE', desc: 'Floats on water and burns readily.' },
  { key: 'ACID', name: 'Acid', cat: 'liquids', state: ST.LIQUID, color: [120, 240, 60], vary: 10,
    density: 1.1, cond: 0.4, spread: 5, acidproof: true, high: { t: 300, to: 'SMOKE', p: 0.05 },
    desc: 'Eats through almost anything except glass and wall.' },
  { key: 'LAVA', name: 'Lava', cat: 'liquids', state: ST.LIQUID, color: [255, 96, 20], vary: 20,
    density: 2.6, cond: 0.5, spread: 2, visc: 0.35, temp: 1300, low: { t: 900, to: 'STONE', p: 0.03 },
    desc: 'Molten rock (or molten anything). Cools back into what it was.' },
  { key: 'LN2', name: 'Liquid N₂', cat: 'liquids', state: ST.LIQUID, color: [196, 232, 255], vary: 6,
    density: 0.8, cond: 0.6, spread: 6, temp: -196, high: { t: -190, to: 'EMPTY', p: 0.03 },
    desc: 'Extremely cold (-196°C). Freezes whatever it touches, then evaporates.' },

  // ---------- gases ----------
  { key: 'STEAM', name: 'Steam', cat: 'gases', state: ST.GAS, color: [200, 210, 228], vary: 10,
    density: 0.05, cond: 0.3, temp: 110, rise: 0.55, low: { t: 95, to: 'WATER', p: 0.01 },
    desc: 'Rises, cools, and condenses back into water.' },
  { key: 'SMOKE', name: 'Smoke', cat: 'gases', state: ST.GAS, color: [78, 78, 84], vary: 8,
    density: 0.06, cond: 0.15, rise: 0.6, life: [80, 180], render: R.FADE,
    desc: 'Drifts upward and fades away.' },
  { key: 'METHANE', name: 'Methane', cat: 'gases', state: ST.GAS, color: [120, 150, 112], vary: 8,
    density: 0.04, cond: 0.2, rise: 0.45, flammable: 0.9, ignite: 500, burn: [1, 3], burnTemp: 1100,
    burnsInto: 'FIRE', desc: 'Invisible-ish flammable gas. Ignites into a fireball.' },
  { key: 'FIRE', name: 'Fire', cat: 'gases', state: ST.ENERGY, color: [255, 140, 30],
    density: 0.01, cond: 0.6, temp: 900, rise: 0.7, life: [18, 40], render: R.FIRE,
    desc: 'Hot, short-lived flame. Ignites flammable things.' },

  // ---------- solids ----------
  { key: 'WALL', name: 'Wall', cat: 'solids', state: ST.SOLID, color: [110, 112, 124], vary: 6,
    cond: 0, indestructible: true, acidproof: true, strong: true,
    desc: 'Indestructible. Blocks heat completely.' },
  { key: 'BRICK', name: 'Brick', cat: 'solids', state: ST.SOLID, color: [152, 76, 62], vary: 14,
    cond: 0.3, high: { t: 1400, to: 'LAVA' }, desc: 'Sturdy building block. Melts at 1400°C.' },
  { key: 'WOOD', name: 'Wood', cat: 'solids', state: ST.SOLID, color: [130, 82, 40], vary: 14,
    cond: 0.2, flammable: 0.05, ignite: 300, burn: [150, 260], burnTemp: 550, burnsInto: 'FIRE', ash: 0.4,
    desc: 'Burns slowly and leaves ash.' },
  { key: 'PLANT', name: 'Plant', cat: 'solids', state: ST.SOLID, color: [50, 170, 60], vary: 20,
    cond: 0.3, flammable: 0.15, ignite: 180, burn: [30, 60], burnTemp: 450, burnsInto: 'FIRE', ash: 0.2,
    desc: 'Grows into nearby water. Very flammable.' },
  { key: 'GLASS', name: 'Glass', cat: 'solids', state: ST.SOLID, color: [168, 212, 218], vary: 4,
    cond: 0.3, acidproof: true, high: { t: 1600, to: 'LAVA' }, desc: 'Acid-proof. Made by melting sand.' },
  { key: 'ICE', name: 'Ice', cat: 'solids', state: ST.SOLID, color: [172, 216, 250], vary: 6,
    cond: 0.6, temp: -20, high: { t: 0, to: 'WATER', p: 0.01 }, desc: 'Frozen water. Chills its surroundings.' },
  { key: 'METAL', name: 'Metal', cat: 'solids', also: ['electric'], state: ST.SOLID, color: [150, 160, 176], vary: 6,
    cond: 1.0, conductive: true, strong: true, high: { t: 1500, to: 'LAVA' }, render: R.CONDUCTOR,
    desc: 'Conducts heat and electricity. Melts at 1500°C.' },

  // ---------- explosive ----------
  { key: 'GUNPOWDER', name: 'Gunpowder', cat: 'explosive', state: ST.POWDER, color: [72, 72, 84], vary: 20,
    density: 1.4, cond: 0.3, explosive: 3, ignite: 200, desc: 'Small blasts that chain through a pile.' },
  { key: 'NITRO', name: 'Nitro', cat: 'explosive', state: ST.LIQUID, color: [220, 230, 90], vary: 6,
    density: 1.2, cond: 0.4, spread: 4, explosive: 7, ignite: 110, desc: 'Very unstable liquid explosive.' },
  { key: 'TNT', name: 'TNT', cat: 'explosive', state: ST.SOLID, color: [190, 40, 52], vary: 8,
    cond: 0.3, explosive: 6, ignite: 320, desc: 'Solid block explosive. Set it off with fire or a spark.' },

  // ---------- electric ----------
  { key: 'BATTERY', name: 'Battery', cat: 'electric', state: ST.SOLID, color: [232, 190, 40], vary: 4,
    cond: 0.3, strong: true, desc: 'Sends a steady stream of sparks into touching metal.' },
  { key: 'LAMP', name: 'Lamp', cat: 'electric', state: ST.SOLID, color: [72, 68, 52], vary: 4,
    cond: 0.5, conductive: true, render: R.LAMP, desc: 'Conducts sparks and lights up when powered.' },

  // ---------- special ----------
  { key: 'CLONE', name: 'Cloner', cat: 'special', state: ST.SOLID, color: [176, 156, 44], vary: 6,
    cond: 0.3, indestructible: true, acidproof: true, strong: true, render: R.CLONE,
    desc: 'Copies the first element that touches it, forever.' },
  { key: 'VOID', name: 'Void', cat: 'special', state: ST.SOLID, color: [70, 24, 84], vary: 10,
    cond: 0, indestructible: true, acidproof: true, strong: true, desc: 'Deletes anything that touches it.' },
  { key: 'HEATER', name: 'Heater', cat: 'special', state: ST.SOLID, color: [200, 64, 40], vary: 4,
    cond: 0.6, fixedTemp: 600, strong: true, desc: 'Always 600°C.' },
  { key: 'COOLER', name: 'Cooler', cat: 'special', state: ST.SOLID, color: [60, 112, 204], vary: 4,
    cond: 0.6, fixedTemp: -120, strong: true, desc: 'Always -120°C.' },
];

export const E = {};
defs.forEach((d, i) => {
  d.id = i;
  E[d.key] = i;
  d.vary ??= 0;
  d.density ??= 1;
  d.cond ??= 0.3;
  d.spread ??= 0;
  d.rise ??= 0.5;
  d.render ??= R.PLAIN;
});
// Resolve string references into ids now that every element has one.
for (const d of defs) {
  for (const k of ['high', 'low']) {
    if (d[k]) {
      d[k].to = E[d[k].to];
      d[k].p ??= 1;
      if (d[k].ctype) d[k].ctype = E[d[k].ctype];
    }
  }
  if (d.burnsInto) d.burnsInto = E[d.burnsInto];
}

export const ELEMENTS = defs;

// Flat lookup tables for the hot loops.
export const STATE = Uint8Array.from(defs, (d) => d.state);
export const DENSITY = Float32Array.from(defs, (d) => d.density);
export const COND = Float32Array.from(defs, (d) => d.cond);

export const TOOLS = [
  { id: 'erase', name: 'Eraser', color: [40, 40, 48], desc: 'Remove particles. (Right-click erases with any tool.)' },
  { id: 'heat', name: 'Heat', color: [230, 90, 40], desc: 'Raise the temperature under the brush.' },
  { id: 'cool', name: 'Cool', color: [60, 150, 240], desc: 'Lower the temperature under the brush.' },
  { id: 'spark', name: 'Spark', color: [255, 240, 120], desc: 'Electrify metal and lamps under the brush.' },
];
