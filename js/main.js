import { SPECIES, SUBSTANCES, SUB_BY_KEY, S_, ION, ION_BY_KEY, ISOTOPES, BY_Z, WATER, formatDuration } from './species.js';
import { World } from './sim.js';
import { render, drawBrush, brushOutline } from './render.js';

const W = 384;
const H = 240;
const SAVE_KEY = 'granule.save.v3';

const world = new World(W, H);
const canvas = document.getElementById('world');
canvas.width = W;
canvas.height = H;
const ctx = canvas.getContext('2d');
const image = ctx.createImageData(W, H);
const buf = new Uint32Array(image.data.buffer);

const $ = (id) => document.getElementById(id);

// ---------- what can be drawn ----------

// A species id from a substance key ('NaCl' → its standard phase) or a species key ('N2(l)').
function sid(key) {
  if (key.endsWith(')') && S_(key) !== undefined) return S_(key);
  const sub = SUB_BY_KEY[key];
  if (!sub) throw new Error(`Unknown substance ${key}`);
  return sub.species[sub.std];
}

const SOLUTIONS = [
  ['Hydrochloric acid', 'HCl(aq)', [['H+', 1], ['Cl-', 1]]],
  ['Sulfuric acid', 'H₂SO₄(aq)', [['H+', 2], ['SO4-2', 1]]],
  ['Nitric acid', 'HNO₃(aq)', [['H+', 1], ['NO3-', 1]]],
  ['Phosphoric acid', 'H₃PO₄(aq)', [['H3PO4', 1]]],
  ['Hydrofluoric acid', 'HF(aq)', [['HF', 1]]],
  ['Sodium hydroxide', 'NaOH(aq)', [['Na+', 1], ['OH-', 1]]],
  ['Potassium hydroxide', 'KOH(aq)', [['K+', 1], ['OH-', 1]]],
  ['Ammonia solution', 'NH₃(aq)', [['NH3', 1]]],
  ['Limewater', 'Ca(OH)₂(aq)', [['Ca+2', 1], ['OH-', 2]], 0.02],
  ['Brine', 'NaCl(aq)', [['Na+', 1], ['Cl-', 1]]],
  ['Seawater', '0.47 M NaCl + Mg²⁺, SO₄²⁻', [['Na+', 0.47], ['Cl-', 0.55], ['Mg+2', 0.053], ['SO4-2', 0.028]], 1, true],
  ['Copper sulfate', 'CuSO₄(aq)', [['Cu+2', 1], ['SO4-2', 1]]],
  ['Copper chloride', 'CuCl₂(aq)', [['Cu+2', 1], ['Cl-', 2]]],
  ['Silver nitrate', 'AgNO₃(aq)', [['Ag+', 1], ['NO3-', 1]], 0.1],
  ['Lead nitrate', 'Pb(NO₃)₂(aq)', [['Pb+2', 1], ['NO3-', 2]], 0.1],
  ['Potassium iodide', 'KI(aq)', [['K+', 1], ['I-', 1]]],
  ['Sodium bromide', 'NaBr(aq)', [['Na+', 1], ['Br-', 1]]],
  ['Iron(III) chloride', 'FeCl₃(aq)', [['Fe+3', 1], ['Cl-', 3]]],
  ['Iron(II) sulfate', 'FeSO₄(aq)', [['Fe+2', 1], ['SO4-2', 1]]],
  ['Nickel chloride', 'NiCl₂(aq)', [['Ni+2', 1], ['Cl-', 2]]],
  ['Cobalt chloride', 'CoCl₂(aq)', [['Co+2', 1], ['Cl-', 2]]],
  ['Zinc sulfate', 'ZnSO₄(aq)', [['Zn+2', 1], ['SO4-2', 1]]],
  ['Barium chloride', 'BaCl₂(aq)', [['Ba+2', 1], ['Cl-', 2]]],
  ['Calcium chloride', 'CaCl₂(aq)', [['Ca+2', 1], ['Cl-', 2]]],
  ['Sodium carbonate', 'Na₂CO₃(aq)', [['Na+', 2], ['CO3-2', 1]]],
  ['Sodium sulfide', 'Na₂S(aq)', [['Na+', 2], ['S-2', 1]], 0.1],
  ['Carbonated water', 'CO₂(aq)', [['CO2', 1]], 0.03],
  ['Bromine water', 'Br₂(aq)', [['Br2', 1]], 0.05],
];

const CATEGORIES = [
  { id: 'elements', name: 'Elements', periodic: true },
  { id: 'common', name: 'Common', items: ['H2O', 'H2O(s)', 'SiO2', 'SiO2glass', 'NaCl', 'C6H10O5', 'C12H22O11', 'CaCO3', 'Fe2O3',
    'NaHCO3', 'CaO', 'C8H18', 'C2H6O', 'H2O2', 'C', 'Fe', 'Cu', 'Al', 'Hg', 'N2(l)', 'CO2(s)'] },
  { id: 'acids', name: 'Acids & bases', items: ['H2SO4', 'HNO3', 'H3PO4', 'HCl(l)', 'HF(l)', 'NaOH', 'KOH', 'LiOH', 'Ca(OH)2',
    'Mg(OH)2', 'NH3(l)', 'NH4Cl'] },
  { id: 'salts', name: 'Salts', items: ['NaCl', 'KCl', 'CaCl2', 'MgCl2', 'BaCl2', 'CuCl2', 'FeCl3', 'ZnCl2', 'NaBr', 'KBr', 'KI',
    'NaI', 'NaF', 'CaF2', 'AgNO3', 'Pb(NO3)2', 'Cu(NO3)2', 'NaNO3', 'KNO3', 'NH4NO3', 'KClO3', 'KClO4', 'Na2CO3', 'K2CO3',
    'CuSO4', 'CuSO4·5H2O', 'FeSO4', 'ZnSO4', 'Na2SO4', 'CaSO4', 'BaSO4', 'Na3PO4', 'AgCl', 'PbI2', 'Na2S'] },
  { id: 'minerals', name: 'Oxides & minerals', items: ['SiO2', 'Al2O3', 'Fe2O3', 'Fe3O4', 'FeO', 'CuO', 'Cu2O', 'ZnO', 'MgO', 'CaO',
    'TiO2', 'Cr2O3', 'MnO2', 'NiO', 'SnO2', 'PbO', 'HgO', 'Ag2O', 'UO2', 'B2O3', 'P4O10', 'CaCO3', 'MgCO3', 'CuCO3',
    'Ca3(PO4)2', 'FeS', 'ZnS', 'Cu2S', 'PbS', 'HgS', 'Ag2S'] },
  { id: 'solutions', name: 'Solutions', solutions: true },
  { id: 'energetic', name: 'Energetic', items: ['Gunpowder', 'Thermite', 'Flashpowder', 'C7H5N3O6', 'C3H5N3O9', 'NH4NO3', 'KNO3',
    'KClO3', 'KClO4', 'Mg', 'Al', 'P', 'Na', 'K', 'Cs', 'C12H22O11', 'S'] },
  { id: 'gases', name: 'Gases', items: ['H2', 'O2', 'N2', 'Cl2', 'F2', 'CO2', 'CO', 'CH4', 'C3H8', 'NH3', 'H2S', 'HCl', 'NO2', 'NO',
    'N2O', 'SO2', 'SF6', 'H2O(g)', 'He', 'Ne', 'Ar', 'Kr', 'Xe', 'Rn'] },
  { id: 'lab', name: 'Lab equipment', items: ['WALL', 'BATTERY', 'HEATER', 'COOLER', 'LAMP', 'CLONE', 'VOID'] },
  { id: 'tools', name: 'Tools', tools: true },
];

const TOOLS = [
  { id: 'erase', name: 'Eraser', color: [235, 235, 235], desc: 'Removes anything, leaving room air.' },
  { id: 'heat', name: 'Heat', color: [255, 110, 40], desc: 'Raises temperature directly (about 300 °C per second of brushing).' },
  { id: 'cool', name: 'Cool', color: [80, 170, 255], desc: 'Lowers temperature directly.' },
  { id: 'torch', name: 'Torch', color: [255, 160, 60], desc: 'A propane flame: 1900 °C gas that delivers 50 W onto each cm² it touches.' },
  { id: 'spark', name: 'Spark', color: [255, 250, 160], desc: 'An electric spark: ignites gas mixtures, fires blasting caps, pulses through conductors.' },
];

const speciesItem = (key) => {
  const id = SPECIES[S_(key)]?.special ? S_(key) : sid(key);
  const sp = SPECIES[id];
  return { kind: 'sp', id, name: sp.name, formula: sp.special ? '' : sp.formula, color: sp.color, desc: sp.desc || '' };
};

const solutionItem = ([name, formula, ions, defC, fixed]) => {
  let r = 0, g = 0, b = 0, w = 0;
  const water = SPECIES[WATER].color;
  for (const [k] of ions) { const c = ION_BY_KEY[k].color; if (c) { r += c[0]; g += c[1]; b += c[2]; w++; } }
  const color = w ? [(r / w + water[0]) / 2, (g / w + water[1]) / 2, (b / w + water[2]) / 2].map(Math.round) : water;
  return {
    kind: 'sol', id: name, name, formula, color, ions: ions.map(([k, m]) => [ION_BY_KEY[k].idx, m]),
    defC: defC ?? 1, fixed: !!fixed,
    desc: fixed ? `${formula}. Fixed composition.` : `${formula} in water, at the concentration set below.`,
  };
};

const recent = [1, 6, 7, 8, 11, 12, 13, 14, 15, 16, 17, 19, 20, 26, 29, 30, 47, 53, 80, 82, 92, 88];

function itemsFor(catId) {
  const cat = CATEGORIES.find((c) => c.id === catId);
  if (cat.tools) return TOOLS.map((t) => ({ kind: 'tool', ...t }));
  if (cat.solutions) return SOLUTIONS.map(solutionItem);
  if (cat.periodic) return recent.map((z) => speciesItem(SPECIES[BY_Z[z]].key));
  return cat.items.map(speciesItem);
}

const state = {
  paused: false,
  stepOnce: false,
  rateIndex: 0,
  heatView: false,
  brush: 4,
  replace: false,
  conc: 1,
  search: '',
  tab: 'common',
  selected: speciesItem('SiO2'),
};

// ---------- canvas sizing ----------

const stage = $('stage');
function fitCanvas() {
  const cs = getComputedStyle(stage);
  const aw = stage.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const ah = stage.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  let scale = Math.min(aw / W, ah / H);
  if (scale >= 2) scale = Math.floor(scale);
  scale = Math.max(scale, 0.25);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
}
new ResizeObserver(fitCanvas).observe(stage);

// ---------- palette ----------

const tabsEl = $('tabs');
const itemsEl = $('items');
const infoEl = $('info');
const concWrap = $('conc-wrap');
const concInput = $('conc');
const searchInput = $('search');
const rgb = (c) => `rgb(${c[0]} ${c[1]} ${c[2]})`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const sameItem = (a, b) => a.kind === b.kind && a.id === b.id;
const describe = (it) => `<b>${esc(it.name)}</b>${it.formula && it.formula !== it.name ? ` (${esc(it.formula)})` : ''} — ${esc(it.desc)}`;

function select(it) {
  state.selected = it;
  if (it.kind === 'sol' && !it.fixed) { state.conc = it.defC; concInput.value = String(it.defC); }
  concWrap.hidden = !(it.kind === 'sol' && !it.fixed);
  buildItems();
  showInfo(describe(it));
}

function buildTabs() {
  tabsEl.innerHTML = '';
  for (const c of CATEGORIES) {
    const b = document.createElement('button');
    b.textContent = c.name;
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', String(!state.search && c.id === state.tab));
    b.addEventListener('click', () => {
      state.tab = c.id;
      state.search = '';
      searchInput.value = '';
      buildTabs();
      buildItems();
    });
    tabsEl.append(b);
  }
}

// Every drawable substance in every phase, for the search box.
const ALL_ITEMS = SPECIES.filter((sp) => !sp.special || sp.key !== 'AIR').map((sp) => speciesItem(sp.key))
  .concat(SOLUTIONS.map(solutionItem));
const fold = (s) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .replace(/[₀-₉]/g, (c) => String(c.charCodeAt(0) - 0x2080));

function searchItems(q) {
  const f = fold(q.trim());
  if (!f) return [];
  const scored = [];
  for (const it of ALL_ITEMS) {
    const name = fold(it.name), formula = fold(it.formula || '');
    let s = -1;
    if (formula === f || name === f) s = 0;
    else if (name.startsWith(f) || formula.startsWith(f)) s = 1;
    else if (name.includes(f)) s = 2;
    else if (formula.includes(f)) s = 3;
    if (s >= 0) scored.push([s, it]);
  }
  return scored.sort((a, b) => a[0] - b[0] || a[1].name.length - b[1].name.length).slice(0, 80).map((x) => x[1]);
}

function buildItems() {
  itemsEl.innerHTML = '';
  const cat = CATEGORIES.find((k) => k.id === state.tab);
  if (!state.search && cat.periodic) {
    const b = document.createElement('button');
    b.className = 'el ptable-open';
    b.textContent = 'Periodic table…';
    b.addEventListener('click', openPeriodic);
    itemsEl.append(b);
  }
  const list = state.search ? searchItems(state.search) : itemsFor(state.tab);
  if (state.search && !list.length) {
    itemsEl.innerHTML = '<p class="empty">Nothing matches.</p>';
    return;
  }
  for (const it of list) {
    const b = document.createElement('button');
    b.className = 'el';
    b.style.setProperty('--c', rgb(it.color));
    b.innerHTML = '<span class="sw"></span>';
    b.append(it.name);
    b.title = it.formula ? `${it.formula} — ${it.desc}` : it.desc;
    b.setAttribute('aria-pressed', String(sameItem(state.selected, it)));
    b.addEventListener('click', () => select(it));
    b.addEventListener('mouseenter', () => showInfo(describe(it)));
    itemsEl.append(b);
  }
}

searchInput.addEventListener('input', () => {
  state.search = searchInput.value;
  buildTabs();
  buildItems();
});

concInput.addEventListener('input', () => {
  const v = parseFloat(concInput.value);
  if (Number.isFinite(v) && v > 0) state.conc = Math.min(v, 20);
});

// ---------- periodic table picker ----------

const ptable = $('ptable');
const ptableGrid = $('ptable-grid');
const ptableInfo = $('ptable-info');

function gridPos(z) {
  // [row, column] in the standard 18-column layout, with the f-block below.
  if (z === 1) return [1, 1];
  if (z === 2) return [1, 18];
  const periods = [[3, 10, 2], [11, 18, 3], [19, 36, 4], [37, 54, 5], [55, 86, 6], [87, 118, 7]];
  for (const [a, b, p] of periods) {
    if (z < a || z > b) continue;
    const k = z - a;
    if (p <= 3) return [p, k < 2 ? k + 1 : k + 11];
    if (p <= 5) return [p, k + 1];
    if (k < 2) return [p, k + 1];
    if (k < 17) return [p + 3, k + 2];
    return [p, k - 14];
  }
  return [1, 1];
}

function buildPeriodic() {
  ptableGrid.innerHTML = '';
  for (let z = 1; z < BY_Z.length; z++) {
    const sp = SPECIES[BY_Z[z]];
    const sub = SUBSTANCES[sp.sub];
    const [row, col] = gridPos(z);
    const b = document.createElement('button');
    b.className = `pt pt-${sub.cat}`;
    b.style.gridRow = String(row);
    b.style.gridColumn = String(col);
    b.innerHTML = `<span class="z">${z}</span><span class="sym">${sub.sym}</span>`;
    b.title = `${sp.name}: ${sp.desc}`;
    const info = () => { ptableInfo.innerHTML = `<b>${esc(sp.name)}</b> (${esc(sp.formula)}) — ${esc(sp.desc)}`; };
    b.addEventListener('mouseenter', info);
    b.addEventListener('focus', info);
    b.addEventListener('click', () => {
      const idx = recent.indexOf(z);
      if (idx >= 0) recent.splice(idx, 1);
      recent.unshift(z);
      state.tab = 'elements';
      state.search = '';
      searchInput.value = '';
      buildTabs();
      select(speciesItem(sp.key));
      ptable.close();
    });
    ptableGrid.append(b);
  }
}

function openPeriodic() {
  if (!ptableGrid.childElementCount) buildPeriodic();
  ptable.showModal();
}

let infoLock = 0;
function showInfo(html) {
  infoEl.innerHTML = html;
  infoLock = performance.now() + 2500;
}

// ---------- brush ----------

const brushInput = $('brush');
const brushOut = $('brush-out');
let outline = brushOutline(state.brush);
function setBrush(r) {
  state.brush = Math.max(0, Math.min(30, r));
  brushInput.value = state.brush;
  brushOut.textContent = state.brush;
  outline = brushOutline(state.brush);
}
brushInput.addEventListener('input', () => setBrush(+brushInput.value));
$('replace').addEventListener('change', (e) => { state.replace = e.target.checked; });

function applyBrush(x, y, erase) {
  const r = state.brush;
  const s = state.selected;
  if (erase || (s.kind === 'tool' && s.id === 'erase')) return world.erase(x, y, r);
  if (s.kind === 'sp') return world.paint(x, y, r, s.id, state.replace);
  if (s.kind === 'sol') {
    const c = s.fixed ? 1 : state.conc;
    return world.paint(x, y, r, WATER, state.replace, s.ions.map(([id, m]) => [id, m * c]));
  }
  if (s.id === 'heat') return world.heat(x, y, r, 5);
  if (s.id === 'cool') return world.heat(x, y, r, -5);
  if (s.id === 'torch') return world.torch(x, y, r);
  if (s.id === 'spark') return world.arc(x, y, r);
}

function applyLine(x0, y0, x1, y1, erase) {
  const dx = x1 - x0, dy = y1 - y0;
  const dist = Math.max(Math.abs(dx), Math.abs(dy));
  const steps = Math.ceil(dist / Math.max(1, state.brush * 0.5));
  for (let k = 1; k <= steps; k++) applyBrush(Math.round(x0 + (dx * k) / steps), Math.round(y0 + (dy * k) / steps), erase);
}

// ---------- pointer input ----------

const pointer = { x: -1, y: -1, inside: false, down: false, erase: false };

function cellFromEvent(e) {
  const rect = canvas.getBoundingClientRect();
  return [Math.floor(((e.clientX - rect.left) / rect.width) * W), Math.floor(((e.clientY - rect.top) / rect.height) * H)];
}

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  canvas.setPointerCapture(e.pointerId);
  const [x, y] = cellFromEvent(e);
  Object.assign(pointer, { x, y, inside: true, down: true, erase: e.button === 2 });
  applyBrush(x, y, pointer.erase);
});
canvas.addEventListener('pointermove', (e) => {
  const [x, y] = cellFromEvent(e);
  if (pointer.down) applyLine(pointer.x, pointer.y, x, y, pointer.erase);
  pointer.x = x;
  pointer.y = y;
  pointer.inside = true;
});
const endPointer = () => { pointer.down = false; };
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('pointerleave', () => { if (!pointer.down) pointer.inside = false; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  setBrush(state.brush + (e.deltaY < 0 ? 1 : -1));
}, { passive: false });

// ---------- buttons & keys ----------

const pauseBtn = $('btn-pause');
function setPaused(p) {
  state.paused = p;
  pauseBtn.textContent = p ? 'Play' : 'Pause';
  pauseBtn.setAttribute('aria-pressed', String(p));
}
pauseBtn.addEventListener('click', () => setPaused(!state.paused));
$('btn-step').addEventListener('click', () => { setPaused(true); state.stepOnce = true; });

// Simulated seconds per real second.
const YEAR = 3.15576e7;
const RATES = [0.001, 0.01, 0.1, 0.25, 0.5, 1, 2, 5, 10, 30, 60, 300, 600, 1800, 3600, 4 * 3600, 14 * 3600, 86400,
  7 * 86400, 30.44 * 86400, YEAR, 10 * YEAR, 100 * YEAR, 1e3 * YEAR, 1e4 * YEAR, 1e5 * YEAR, 1e6 * YEAR, 1e7 * YEAR,
  1e8 * YEAR, 1e9 * YEAR];
const rateInput = $('rate');
const rateOut = $('rate-out');
rateInput.max = String(RATES.length - 1);
function rateLabel(r) {
  if (r === 1) return 'Real time';
  if (r < 1) return `${r}× (slow motion)`;
  return `1 s = ${formatDuration(r)}`;
}
function setRate(k) {
  state.rateIndex = Math.max(0, Math.min(RATES.length - 1, k));
  rateInput.value = String(state.rateIndex);
  rateOut.textContent = rateLabel(RATES[state.rateIndex]);
}
rateInput.addEventListener('input', () => setRate(+rateInput.value));
setRate(RATES.indexOf(1));

const heatBtn = $('btn-heat');
function toggleHeat() {
  state.heatView = !state.heatView;
  heatBtn.setAttribute('aria-pressed', String(state.heatView));
}
heatBtn.addEventListener('click', toggleHeat);
$('btn-clear').addEventListener('click', () => {
  if (world.count === 0 || confirm('Clear the whole sandbox?')) world.clear();
});
$('btn-demo').addEventListener('click', () => { loadDemo(); toast('Demo scene loaded'); });

const help = $('help');
$('ptable-close').addEventListener('click', () => ptable.close());
$('btn-help').addEventListener('click', () => help.showModal());

document.addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement || help.open || ptable.open || e.ctrlKey || e.metaKey || e.altKey) return;
  switch (e.key) {
    case ' ': e.preventDefault(); setPaused(!state.paused); break;
    case 'f': case 'F': setPaused(true); state.stepOnce = true; break;
    case 'h': case 'H': toggleHeat(); break;
    case 'p': case 'P': openPeriodic(); break;
    case '/': e.preventDefault(); searchInput.focus(); break;
    case '-': setRate(state.rateIndex - 1); break;
    case '=': case '+': setRate(state.rateIndex + 1); break;
    case '[': setBrush(state.brush - 1); break;
    case ']': setBrush(state.brush + 1); break;
  }
});

let toastTimer = 0;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 1800);
}

// ---------- save / load ----------

async function packWorld() {
  const raw = world.serialize();
  if ('CompressionStream' in window) {
    const stream = new Blob([raw]).stream().pipeThrough(new CompressionStream('gzip'));
    const gz = new Uint8Array(await new Response(stream).arrayBuffer());
    const out = new Uint8Array(gz.length + 1);
    out[0] = 1;
    out.set(gz, 1);
    return out;
  }
  const out = new Uint8Array(raw.length + 1);
  out.set(raw, 1);
  return out;
}

async function unpackWorld(bytes) {
  let raw = bytes.subarray(1);
  if (bytes[0] === 1) {
    if (!('DecompressionStream' in window)) throw new Error('This browser cannot open compressed saves');
    const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'));
    raw = new Uint8Array(await new Response(stream).arrayBuffer());
  }
  world.deserialize(raw);
}

function toBase64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
const fromBase64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

$('btn-save').addEventListener('click', async () => {
  try {
    localStorage.setItem(SAVE_KEY, toBase64(await packWorld()));
    toast('Saved in this browser');
  } catch (err) {
    toast(`Could not save: ${err.message}`);
  }
});
$('btn-load').addEventListener('click', async () => {
  try {
    const s = localStorage.getItem(SAVE_KEY);
    if (!s) return toast('No saved sandbox yet');
    await unpackWorld(fromBase64(s));
    toast('Loaded');
  } catch (err) {
    toast(`Could not load: ${err.message}`);
  }
});
$('btn-export').addEventListener('click', async () => {
  const blob = new Blob([await packWorld()], { type: 'application/octet-stream' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `sandbox-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.grn`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
const fileInput = $('file-import');
$('btn-import').addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', async () => {
  const file = fileInput.files[0];
  fileInput.value = '';
  if (!file) return;
  try {
    await unpackWorld(new Uint8Array(await file.arrayBuffer()));
    toast(`Opened ${file.name}`);
  } catch (err) {
    toast(`Could not open file: ${err.message}`);
  }
});

// ---------- demo scene ----------

function rect(x0, y0, x1, y1, key, ions) {
  const t = typeof key === 'number' ? key : speciesItem(key).id;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (!world.inb(x, y)) continue;
      const i = y * W + x;
      world.create(i, t);
      if (ions) for (const [k, c] of ions) world.ionAdd(i, ION_BY_KEY[k].idx, c);
    }
  }
}

function loadDemo() {
  world.clear();
  const floor = H - 5;
  rect(0, floor, W - 1, H - 1, 'WALL');

  // 1. A tank of water with a lump of sodium on a shelf above it. Erase the shelf.
  rect(8, 170, 9, floor - 1, 'WALL');
  rect(70, 170, 71, floor - 1, 'WALL');
  rect(10, 195, 69, floor - 1, 'H2O');
  rect(30, 150, 50, 151, 'WALL');
  rect(36, 144, 44, 149, 'Na');

  // 2. Silver nitrate solution, with a cup of brine above it: erase the cup's floor to pour.
  rect(84, 180, 85, floor - 1, 'WALL');
  rect(146, 180, 147, floor - 1, 'WALL');
  rect(86, 210, 145, floor - 1, 'H2O', [['Ag+', 0.1], ['NO3-', 0.1]]);
  rect(98, 150, 99, 165, 'WALL');
  rect(132, 150, 133, 165, 'WALL');
  rect(100, 164, 131, 165, 'WALL');
  rect(100, 152, 131, 163, 'H2O', [['Na+', 1], ['Cl-', 1]]);

  // 3. Copper sulfate solution with an iron bar: copper plates out over hours (speed up time).
  rect(160, 190, 161, floor - 1, 'WALL');
  rect(204, 190, 205, floor - 1, 'WALL');
  rect(162, 200, 203, floor - 1, 'H2O', [['Cu+2', 1], ['SO4-2', 1]]);
  rect(181, 188, 184, floor - 1, 'Fe');

  // 4. A lamp circuit: battery, copper wire, lamp.
  rect(218, floor - 12, 223, floor - 1, 'BATTERY');
  rect(224, floor - 3, 258, floor - 3, 'Cu');
  rect(259, floor - 9, 264, floor - 1, 'LAMP');

  // 5. A block of wood on a 600 °C hot plate.
  rect(276, floor - 2, 306, floor - 1, 'HEATER');
  rect(282, floor - 14, 300, floor - 3, 'C6H10O5');

  // 6. A gunpowder fuse leading to a flash powder charge: torch the left end of the fuse.
  rect(318, 196, 383, 197, 'WALL');
  rect(320, 195, 362, 195, 'Gunpowder');
  rect(363, 190, 370, 195, 'Flashpowder');

  // 7. An ice block under the shelf.
  rect(326, floor - 18, 346, floor - 1, 'H2O(s)');
}

// ---------- hover info ----------

let lastTime = performance.now();
let fpsAcc = 0, fpsFrames = 0;
const fpsEl = $('stat-fps');
const countEl = $('stat-count');
const clockEl = $('stat-clock');

const fmtM = (c) => (c >= 0.1 ? `${+c.toPrecision(2)} M` : c >= 1e-4 ? `${+(c * 1e3).toPrecision(2)} mM`
  : `${+(c * 1e6).toPrecision(2)} µM`);
const selectedName = () => state.selected.name;

function hoverInfo() {
  if (performance.now() < infoLock) return;
  if (!pointer.inside || !world.inb(pointer.x, pointer.y)) {
    infoEl.innerHTML = `Selected: <b>${esc(selectedName())}</b>`;
    return;
  }
  const i = pointer.y * W + pointer.x;
  const t = world.type[i];
  const sp = SPECIES[t];
  const parts = [];
  let name = `<b>${esc(sp.name)}</b>`;
  if (!sp.special && sp.formula !== sp.name) name += ` (${esc(sp.formula)})`;
  if (t === S_('CLONE') && world.ctype[i]) name += ` copying ${esc(SPECIES[world.ctype[i]].name)}`;
  parts.push(name, `${world.temp[i].toFixed(world.temp[i] < 100 && world.temp[i] > -100 ? 1 : 0)} °C`);

  if (t === WATER) {
    const ions = [];
    for (let k = 0; k < 4; k++) {
      const id = world.ionId[i * 4 + k], c = world.ionC[i * 4 + k];
      if (id && c > 1e-7) ions.push(`${fmtM(c)} ${ION[id].disp}`);
    }
    parts.push(`pH ${world.pH(i).toFixed(1)}`);
    if (ions.length) parts.push(ions.join(', '));
    if (world.ppt[i] && world.pptN[i] > 0) {
      const p = SPECIES[world.ppt[i]];
      parts.push(`${+(world.pptN[i] * 1e3).toPrecision(2)} mmol ${esc(p.name.toLowerCase())} suspended`);
    }
  }
  const iso = world.sub[i] ? ISOTOPES[world.sub[i]] : null;
  if (iso && !sp.special) parts.push(iso.half ? `${iso.name} ☢ t½ ${formatDuration(iso.half)}` : iso.name);
  if (world.prog[i] > 0.005) parts.push(`${Math.round(world.prog[i] * 100)}% reacted`);
  const lat = world.latent[i];
  if (lat > 0.5) parts.push(sp.phase === 's' ? 'melting' : 'boiling');
  else if (lat < -0.5) parts.push(sp.phase === 'l' ? 'freezing' : 'condensing');
  if (world.spark[i]) parts.push('carrying current');
  parts.push(`${pointer.x}, ${pointer.y}`);
  infoEl.innerHTML = parts.join(' · ');
}

// ---------- main loop ----------

function frame(now) {
  const dt = now - lastTime;
  lastTime = now;
  fpsAcc += dt;
  fpsFrames++;

  if (pointer.down && pointer.inside) applyBrush(pointer.x, pointer.y, pointer.erase);

  const rate = RATES[state.rateIndex];
  if (!state.paused) world.step(Math.min(dt / 1000, 0.05) * rate);
  else if (state.stepOnce) { world.step(rate / 60); state.stepOnce = false; }

  render(world, buf, state.heatView);
  if (pointer.inside) drawBrush(buf, W, H, pointer.x, pointer.y, outline);
  ctx.putImageData(image, 0, 0);

  if (fpsAcc > 500) {
    fpsEl.textContent = `${Math.round((fpsFrames * 1000) / fpsAcc)} fps`;
    countEl.textContent = `${world.count.toLocaleString()} particles`;
    clockEl.textContent = `t = ${world.time < 0.01 ? '0 s' : formatDuration(world.time)}`;
    fpsAcc = 0;
    fpsFrames = 0;
  }
  if (fpsFrames % 6 === 0) hoverInfo();
  requestAnimationFrame(frame);
}

buildTabs();
buildItems();
setBrush(state.brush);
fitCanvas();
loadDemo();
requestAnimationFrame(frame);
