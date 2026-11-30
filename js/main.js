import { ELEMENTS as EL, E, CATEGORIES, TOOLS, AMBIENT, BY_Z, ISOTOPES, formatDuration } from './elements.js';
import { nameOf, formulaOf, colorOf, materialOf } from './chem.js';
import { World } from './sim.js';
import { render, drawBrush, brushOutline } from './render.js';

const W = 384;
const H = 240;
const SAVE_KEY = 'granule.save.v1';

const world = new World(W, H);
const canvas = document.getElementById('world');
canvas.width = W;
canvas.height = H;
const ctx = canvas.getContext('2d');
const image = ctx.createImageData(W, H);
const buf = new Uint32Array(image.data.buffer);

const $ = (id) => document.getElementById(id);
const state = {
  paused: false,
  stepOnce: false,
  rateIndex: 0,
  heatView: false,
  brush: 4,
  replace: false,
  selected: { kind: 'el', id: E.SAND, sub: 0, sub2: 0 },
  tab: 'powders',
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
const rgb = (c) => `rgb(${c[0]} ${c[1]} ${c[2]})`;

const recent = CATEGORIES.find((c) => c.periodic).items.slice();

function elItem(o) {
  const d = EL[o.id];
  const name = o.name ?? nameOf(o.id, 0, o.sub, o.sub2);
  const formula = d.compound ? formulaOf(o.id, 0, o.sub, o.sub2) : d.formula;
  const desc = formula && formula !== name ? `${formula}. ${d.desc ?? ''}` : d.desc ?? '';
  return { kind: 'el', id: o.id, sub: o.sub || 0, sub2: o.sub2 || 0, name, color: colorOf(o.id, 0, o.sub || 0, o.sub2 || 0), desc };
}

function itemsFor(cat) {
  if (cat === 'tools') return TOOLS.map((t) => ({ kind: 'tool', id: t.id, name: t.name, color: t.color, desc: t.desc }));
  const c = CATEGORIES.find((k) => k.id === cat);
  return (c.periodic ? recent : c.items).map(elItem);
}

const sameItem = (a, b) => a.kind === b.kind && a.id === b.id && (a.sub || 0) === (b.sub || 0) && (a.sub2 || 0) === (b.sub2 || 0);

function select(it) {
  state.selected = { kind: it.kind, id: it.id, sub: it.sub || 0, sub2: it.sub2 || 0, name: it.name };
  buildItems();
  showInfo(`<b>${it.name}</b> — ${it.desc || ''}`);
}

function selectedName() {
  const s = state.selected;
  return s.kind === 'el' ? s.name ?? EL[s.id].name : TOOLS.find((t) => t.id === s.id).name;
}

function buildTabs() {
  tabsEl.innerHTML = '';
  for (const c of CATEGORIES) {
    const b = document.createElement('button');
    b.textContent = c.name;
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', String(c.id === state.tab));
    b.addEventListener('click', () => { state.tab = c.id; buildTabs(); buildItems(); });
    tabsEl.append(b);
  }
}

function buildItems() {
  itemsEl.innerHTML = '';
  const cat = CATEGORIES.find((k) => k.id === state.tab);
  if (cat?.periodic) {
    const b = document.createElement('button');
    b.className = 'el ptable-open';
    b.textContent = 'Periodic table…';
    b.addEventListener('click', openPeriodic);
    itemsEl.append(b);
  }
  for (const it of itemsFor(state.tab)) {
    const b = document.createElement('button');
    b.className = 'el';
    b.style.setProperty('--c', rgb(it.color));
    b.innerHTML = `<span class="sw"></span>`;
    b.append(it.name);
    b.title = it.desc || '';
    b.setAttribute('aria-pressed', String(sameItem(state.selected, it)));
    b.addEventListener('click', () => select(it));
    b.addEventListener('mouseenter', () => showInfo(`<b>${it.name}</b> — ${it.desc || ''}`));
    itemsEl.append(b);
  }
}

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
    if (k < 17) return [p + 3, k + 2]; // La–Lu / Ac–Lr row
    return [p, k - 14];
  }
  return [1, 1];
}

function buildPeriodic() {
  ptableGrid.innerHTML = '';
  for (let z = 1; z < BY_Z.length; z++) {
    const id = BY_Z[z];
    const d = EL[id];
    const [row, col] = gridPos(z);
    const b = document.createElement('button');
    b.className = `pt pt-${d.chem}`;
    b.style.gridRow = String(row);
    b.style.gridColumn = String(col);
    b.innerHTML = `<span class="z">${z}</span><span class="sym">${d.sym}</span>`;
    b.title = `${d.name}: ${d.desc}`;
    b.addEventListener('mouseenter', () => { ptableInfo.innerHTML = `<b>${d.name}</b> (${d.formula}) — ${d.desc}`; });
    b.addEventListener('focus', () => { ptableInfo.innerHTML = `<b>${d.name}</b> (${d.formula}) — ${d.desc}`; });
    b.addEventListener('click', () => {
      const idx = recent.findIndex((r) => r.id === id);
      if (idx >= 0) recent.splice(idx, 1);
      recent.unshift({ id, sub: 0, sub2: 0 });
      state.tab = 'elements';
      buildTabs();
      select(elItem({ id }));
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
  if (s.kind === 'el') return world.paint(x, y, r, s.id, state.replace, s.sub, s.sub2);
  if (s.id === 'heat') return world.heat(x, y, r, 5); // ≈300 °C per second of brushing
  if (s.id === 'cool') return world.heat(x, y, r, -5);
  if (s.id === 'spark') return world.spark(x, y, r);
}

function applyLine(x0, y0, x1, y1, erase) {
  const dx = x1 - x0, dy = y1 - y0;
  const dist = Math.max(Math.abs(dx), Math.abs(dy));
  const stepLen = Math.max(1, state.brush * 0.5);
  const steps = Math.ceil(dist / stepLen);
  for (let k = 1; k <= steps; k++) {
    applyBrush(Math.round(x0 + (dx * k) / steps), Math.round(y0 + (dy * k) / steps), erase);
  }
}

// ---------- pointer input ----------

const pointer = { x: -1, y: -1, inside: false, down: false, erase: false };

function cellFromEvent(e) {
  const rect = canvas.getBoundingClientRect();
  return [
    Math.floor(((e.clientX - rect.left) / rect.width) * W),
    Math.floor(((e.clientY - rect.top) / rect.height) * H),
  ];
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
// ---------- time rate ----------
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

function rect(x0, y0, x1, y1, t) {
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (world.inb(x, y)) world.create(y * W + x, t);
    }
  }
}

function loadDemo() {
  world.clear();
  // ground
  rect(0, H - 8, W - 1, H - 1, E.BRICK);
  // a basin of water with oil floating on top and plants on the rim
  rect(16, 150, 19, H - 9, E.WALL);
  rect(140, 150, 143, H - 9, E.WALL);
  rect(20, 180, 139, H - 9, E.WATER);
  rect(20, 172, 139, 179, E.OIL);
  rect(20, 165, 27, 171, E.PLANT);
  // sand hanging above, ready to fall
  rect(50, 40, 90, 70, E.SAND);
  rect(95, 60, 115, 75, E.SALT);
  // a lamp circuit
  rect(170, H - 20, 175, H - 9, E.BATTERY);
  rect(176, H - 12, 245, H - 12, E.METAL);
  rect(246, H - 18, 253, H - 9, E.LAMP);
  // a wooden hut on a ledge with a fuse to some TNT
  rect(255, 200, 340, 203, E.BRICK);
  rect(285, 170, 288, 199, E.WOOD);
  rect(330, 170, 333, 199, E.WOOD);
  rect(282, 166, 336, 169, E.WOOD);
  rect(300, 190, 318, 199, E.TNT);
  rect(258, 199, 299, 199, E.GUNPOWDER);
  // ice block and a lava drip on the right
  rect(360, 210, 376, H - 9, E.ICE);
  rect(196, 20, 206, 30, E.LAVA);
  rect(186, 110, 216, 113, E.GLASS);
  for (let i = 0; i < W * H; i++) if (!world.type[i]) world.temp[i] = AMBIENT;
}

// ---------- main loop ----------

let lastTime = performance.now();
let fpsAcc = 0, fpsFrames = 0;
const fpsEl = $('stat-fps');
const countEl = $('stat-count');
const clockEl = $('stat-clock');

function hoverInfo() {
  if (performance.now() < infoLock) return;
  if (!pointer.inside || !world.inb(pointer.x, pointer.y)) {
    infoEl.innerHTML = `Selected: <b>${selectedName()}</b>`;
    return;
  }
  const i = pointer.y * W + pointer.x;
  const t = world.type[i];
  const d = EL[t];
  const ct = world.ctype[i], sb = world.sub[i], sb2 = world.sub2[i];
  let name = nameOf(t, ct, sb, sb2);
  const formula = t ? formulaOf(t, ct, sb, sb2) : '';
  if (formula && formula !== name) name += ` (${formula})`;
  if (t === E.CLONE && ct) name = `Cloner (${nameOf(ct, 0, sb, sb2)})`;
  if (d.flammable && world.life[i] > 0) name += ' (burning)';
  const m = t ? materialOf(t, ct) : 0;
  if (m && EL[m].z && sb && ISOTOPES[sb]) {
    const iso = ISOTOPES[sb];
    name += iso.half ? ` · ${iso.name} ☢ t½ ${formatDuration(iso.half)}` : ` · ${iso.name}`;
  }
  const lat = world.latent[i];
  if (lat > 0.5) name += ' (melting/boiling)';
  else if (lat < -0.5) name += ' (freezing/condensing)';
  infoEl.innerHTML = `<b>${name}</b> · ${Math.round(world.temp[i])}°C · ${pointer.x}, ${pointer.y}`;
}

function frame(now) {
  const dt = now - lastTime;
  lastTime = now;
  fpsAcc += dt;
  fpsFrames++;

  if (pointer.down && pointer.inside) applyBrush(pointer.x, pointer.y, pointer.erase);

  const rate = RATES[state.rateIndex];
  if (!state.paused) {
    world.step(Math.min(dt / 1000, 0.05) * rate);
  } else if (state.stepOnce) {
    world.step(rate / 60);
    state.stepOnce = false;
  }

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
