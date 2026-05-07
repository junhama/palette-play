// palette-play - Complete MVP Implementation

/* ============================================================
   State & References
   ============================================================ */
const state = {
  baseColor: '#f093fb',
  palette: [],
  paletteType: 'analogous',
  paletteName: '',
  savedPalettes: [],
  simMode: null, // null | 'deuteranopia' | 'protanopia' | 'tritanopia'
  gradColor1: '#f093fb',
  gradColor2: '#4facfe',
  gradSteps: 8,
};

const refs = {};

/* ============================================================
   Utility
   ============================================================ */
function hex2hsl(hex) {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  let h = 0, s = 0, l = (mx + mn) / 2;
  if (mx !== mn) {
    const d = mx - mn;
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    switch (mx) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
      case g: h = ((b - r) / d + 2) / 6; break;
      case b: h = ((r - g) / d + 4) / 6; break;
    }
  }
  return { h: h * 360, s: s * 100, l: l * 100 };
}

function hsl2hex(h, s, l) {
  s /= 100; l /= 100;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => {
    const k = (n + h / 30) % 12;
    const c = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * c).toString(16).padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

function hex2rgb(hex) {
  const v = parseInt(hex.slice(1), 16);
  return { r: (v >> 16) & 255, g: (v >> 8) & 255, b: v & 255 };
}

function clamp(v, min, max) { return Math.min(max, Math.max(min, v)); }

function toast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 2500);
}

/* ============================================================
   Color Wheel
   ============================================================ */
function drawWheel(canvas) {
  const ctx = canvas.getContext('2d');
  const s = canvas.width, cx = s / 2, cy = s / 2, r = s / 2 - 4;
  for (let a = 0; a < 360; a++) {
    const rad = (a - 90) * Math.PI / 180;
    const x1 = cx + Math.cos(rad) * (r * 0.15);
    const y1 = cy + Math.sin(rad) * (r * 0.15);
    const x2 = cx + Math.cos(rad) * r;
    const y2 = cy + Math.sin(rad) * r;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = `hsl(${a}, 100%, 50%)`;
    ctx.lineWidth = (r * 0.85) / 180;
    ctx.stroke();
  }
  // Saturation/Lightness overlay
  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 0.85);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.4, 'rgba(255,255,255,0.6)');
  grad.addColorStop(0.7, 'rgba(128,128,128,0.2)');
  grad.addColorStop(1, 'rgba(0,0,0,0.3)');
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.85, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();
}

function pickColorFromWheel(canvas, x, y) {
  const ctx = canvas.getContext('2d');
  const d = ctx.getImageData(x, y, 1, 1).data;
  const hex = `#${[...d].slice(0, 3).map(v => v.toString(16).padStart(2, '0')).join('')}`;
  if (hex === '#000000' || hex === '#ffffff') return null;
  return hex;
}

/* ============================================================
   Palette Generation
   ============================================================ */
function generatePalette(baseHex, type = 'analogous') {
  const { h } = hex2hsl(baseHex);
  const s = 75, l = [55, 45, 65, 40, 60]; // vary lightness
  let hues;
  switch (type) {
    case 'monochromatic':
      hues = [0, 0, 0, 0, 0];
      break;
    case 'complementary':
      hues = [0, 180, 15, 195, -15];
      break;
    case 'triadic':
      hues = [0, 120, 240, 60, 300];
      break;
    case 'split-complementary':
      hues = [0, 150, 210, 30, 180];
      break;
    case 'tetradic':
      hues = [0, 90, 180, 270, 45];
      break;
    case 'analogous':
    default:
      hues = [-30, -15, 0, 15, 30];
      break;
  }
  return hues.map((offset, i) => {
    const hue = ((h + offset) % 360 + 360) % 360;
    return hsl2hex(hue, s - (i * 3), l[i]);
  });
}

/* ============================================================
   Render Functions
   ============================================================ */
function renderPalette() {
  state.palette = generatePalette(state.baseColor, state.paletteType);
  const container = document.getElementById('paletteSwatches');
  if (!container) return;
  container.innerHTML = '';
  state.palette.forEach(hex => {
    const sw = document.createElement('div');
    sw.className = 'palette-swatch';
    sw.style.background = hex;
    const label = document.createElement('span');
    label.className = 'hex-label';
    label.textContent = hex;
    sw.appendChild(label);
    sw.addEventListener('click', () => {
      state.baseColor = hex;
      updateUI();
    });
    container.appendChild(sw);
  });
  document.getElementById('baseColorSwatch').style.background = state.baseColor;
  document.getElementById('baseColorHex').textContent = state.baseColor;
}

function renderSaved() {
  const container = document.getElementById('savedPalettes');
  if (!container) return;
  container.innerHTML = '';
  state.savedPalettes.forEach((p, i) => {
    const card = document.createElement('div');
    card.className = 'saved-palette';
    const mini = document.createElement('div');
    mini.className = 'mini-swatches';
    p.colors.forEach(c => {
      const s = document.createElement('div');
      s.className = 'mini-swatch';
      s.style.background = c;
      mini.appendChild(s);
    });
    const info = document.createElement('div');
    info.className = 'info';
    info.innerHTML = `<span class="name">${escHtml(p.name)}</span>`;
    const acts = document.createElement('div');
    acts.className = 'actions';
    const loadBtn = document.createElement('button');
    loadBtn.textContent = '📋';
    loadBtn.title = 'Load palette';
    loadBtn.addEventListener('click', e => { e.stopPropagation(); loadPalette(i); });
    const delBtn = document.createElement('button');
    delBtn.textContent = '🗑️';
    delBtn.title = 'Delete palette';
    delBtn.addEventListener('click', e => { e.stopPropagation(); deletePalette(i); });
    acts.appendChild(loadBtn);
    acts.appendChild(delBtn);
    info.appendChild(acts);
    card.appendChild(mini);
    card.appendChild(info);
    card.addEventListener('click', () => loadPalette(i));
    container.appendChild(card);
  });
}

function loadPalette(i) {
  const p = state.savedPalettes[i];
  if (!p) return;
  state.baseColor = p.colors[0];
  state.palette = [...p.colors];
  state.paletteName = p.name;
  const input = document.getElementById('paletteNameInput');
  if (input) input.value = p.name;
  updateUI();
  toast(`Loaded: ${p.name}`);
}

function deletePalette(i) {
  state.savedPalettes.splice(i, 1);
  savePalettesToStorage();
  renderSaved();
}

function escHtml(s) {
  const d = document.createElement('div');
  d.textContent = s;
  return d.innerHTML;
}

/* ============================================================
   Color Blind Simulator
   ============================================================ */
// Sim matrices from https://www.color-blindness.com/
const colorBlindFilters = {
  deuteranopia: [
    0.625, 0.375, 0,
    0.7, 0.3, 0,
    0, 0.3, 0.7
  ],
  protanopia: [
    0.567, 0.433, 0,
    0.558, 0.442, 0,
    0, 0.242, 0.758
  ],
  tritanopia: [
    0.95, 0.05, 0,
    0, 0.433, 0.567,
    0, 0.475, 0.525
  ]
};

function applyColorBlindFilter(mode) {
  const target = document.getElementById('simPreview');
  if (!target) return;
  if (!mode) {
    target.style.filter = '';
    target.style.background = '';
    return;
  }
  const m = colorBlindFilters[mode];
  if (!m) return;
  target.style.filter = `url(#${mode})`;
  // Render palette swatches inside sim preview
  target.innerHTML = '<div style="font-size:.8rem;color:var(--text-dim);margin-bottom:4px">Palette preview:</div>';
  const row = document.createElement('div');
  row.style.display = 'flex';
  row.style.gap = '4px';
  row.style.height = '48px';
  state.palette.forEach(c => {
    const sw = document.createElement('div');
    sw.style.flex = '1';
    sw.style.background = c;
    sw.style.borderRadius = '4px';
    row.appendChild(sw);
  });
  target.appendChild(row);
}

/* ============================================================
   Gradient Tool
   ============================================================ */
function renderGradient() {
  const preview = document.getElementById('gradientPreview');
  const steps = document.getElementById('gradientSteps');
  if (!preview || !steps) return;
  const c1 = state.gradColor1, c2 = state.gradColor2, n = state.gradSteps;
  preview.style.background = `linear-gradient(to right, ${c1}, ${c2})`;
  steps.innerHTML = '';
  for (let i = 0; i < n; i++) {
    const t = n > 1 ? i / (n - 1) : 0.5;
    const c = lerpColor(c1, c2, t);
    const div = document.createElement('div');
    div.className = 'gradient-step';
    div.style.background = c;
    div.title = c;
    steps.appendChild(div);
  }
}

function lerpColor(hex1, hex2, t) {
  const { r: r1, g: g1, b: b1 } = hex2rgb(hex1);
  const { r: r2, g: g2, b: b2 } = hex2rgb(hex2);
  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const b = Math.round(b1 + (b2 - b1) * t);
  return `#${r.toString(16).padStart(2,'0')}${g.toString(16).padStart(2,'0')}${b.toString(16).padStart(2,'0')}`;
}

/* ============================================================
   Share
   ============================================================ */
function sharePalette() {
  const data = { name: state.paletteName || 'Untitled', colors: state.palette };
  const encoded = btoa(encodeURIComponent(JSON.stringify(data)));
  const url = `${window.location.origin}${window.location.pathname}#palette=${encoded}`;
  const input = document.getElementById('shareUrlInput');
  if (input) {
    input.value = url;
    input.select();
    navigator.clipboard.writeText(url).catch(() => {});
    toast('Share URL copied!');
  }
}

function loadPaletteFromURL() {
  const match = window.location.hash.match(/palette=([^&]+)/);
  if (!match) return;
  try {
    const data = JSON.parse(decodeURIComponent(atob(match[1])));
    if (data.colors && data.colors.length) {
      state.baseColor = data.colors[0];
      state.palette = data.colors;
      state.paletteName = data.name || 'Shared';
      updateUI();
      toast(`Loaded shared palette: ${data.name || 'Untitled'}`);
    }
  } catch (e) {
    console.warn('Invalid palette URL');
  }
}

/* ============================================================
   Persistence
   ============================================================ */
function savePalettesToStorage() {
  localStorage.setItem('palettePlay_palettes', JSON.stringify(state.savedPalettes));
}

function loadPalettesFromStorage() {
  try {
    const data = localStorage.getItem('palettePlay_palettes');
    if (data) state.savedPalettes = JSON.parse(data);
  } catch (e) { state.savedPalettes = []; }
}

/* ============================================================
   Save current palette
   ============================================================ */
function saveCurrentPalette() {
  const input = document.getElementById('paletteNameInput');
  const name = input ? input.value.trim() : state.paletteName;
  if (!name) { toast('Please name your palette'); return; }
  state.paletteName = name;
  // Check for duplicate name
  const existing = state.savedPalettes.findIndex(p => p.name === name);
  if (existing >= 0) {
    state.savedPalettes[existing].colors = [...state.palette];
    state.savedPalettes[existing].updated = new Date().toISOString();
  } else {
    state.savedPalettes.push({
      name,
      colors: [...state.palette],
      created: new Date().toISOString()
    });
  }
  savePalettesToStorage();
  renderSaved();
  toast(`Saved: ${name}`);
}

async function exportPaletteAsImage() {
  const canvas = document.createElement('canvas');
  const size = 400, swatchH = 70;
  canvas.width = size;
  canvas.height = swatchH * state.palette.length + 40;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#1a1a2e';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#e8e8f0';
  ctx.font = '16px sans-serif';
  ctx.fillText(state.paletteName || 'My Palette', 12, 24);
  state.palette.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.fillRect(20, 40 + i * swatchH, size - 40, swatchH - 8);
    ctx.fillStyle = getContrastColor(c);
    ctx.font = '12px monospace';
    ctx.fillText(c, 28, 40 + i * swatchH + (swatchH - 8) / 2 + 4);
  });
  const link = document.createElement('a');
  link.download = `${state.paletteName || 'palette'}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
  toast('Exported as PNG');
}

function getContrastColor(hex) {
  const { r, g, b } = hex2rgb(hex);
  return (r * 0.299 + g * 0.587 + b * 0.114) > 140 ? '#000' : '#fff';
}

/* ============================================================
   UI Update
   ============================================================ */
function updateUI() {
  renderPalette();
  renderGradient();
  applyColorBlindFilter(state.simMode);
}

/* ============================================================
   Tabs
   ============================================================ */
function switchTab(tabId) {
  document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('.tab-btn').forEach(el => el.classList.remove('active'));
  document.getElementById(tabId)?.classList.add('active');
  document.querySelector(`[data-tab="${tabId}"]`)?.classList.add('active');
}

/* ============================================================
   Initialization
   ============================================================ */
document.addEventListener('DOMContentLoaded', () => {
  // Wheel
  const canvas = document.getElementById('hueWheel');
  if (canvas) {
    drawWheel(canvas);
    canvas.addEventListener('click', e => {
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const color = pickColorFromWheel(canvas, x, y);
      if (color) {
        state.baseColor = color;
        updateUI();
      }
    });
  }

  // Palette type
  const palType = document.getElementById('paletteType');
  if (palType) {
    palType.addEventListener('change', () => {
      state.paletteType = palType.value;
      updateUI();
    });
  }

  // Save
  document.getElementById('savePaletteBtn')?.addEventListener('click', saveCurrentPalette);

  // Share
  document.getElementById('shareBtn')?.addEventListener('click', sharePalette);
  document.getElementById('exportImgBtn')?.addEventListener('click', exportPaletteAsImage);

  // Gradient
  const gc1 = document.getElementById('gradColor1');
  const gc2 = document.getElementById('gradColor2');
  const gs = document.getElementById('gradStepsInput');
  if (gc1) gc1.addEventListener('input', () => { state.gradColor1 = gc1.value; renderGradient(); });
  if (gc2) gc2.addEventListener('input', () => { state.gradColor2 = gc2.value; renderGradient(); });
  const gsl = document.getElementById('gradStepsLabel');
  if (gs) gs.addEventListener('input', () => {
    state.gradSteps = parseInt(gs.value) || 4;
    if (gsl) gsl.textContent = state.gradSteps;
    renderGradient();
  });

  // Color blind sim
  document.querySelectorAll('.sim-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.sim || null;
      state.simMode = state.simMode === mode ? null : mode;
      document.querySelectorAll('.sim-btn').forEach(b => b.classList.remove('active'));
      if (state.simMode) btn.classList.add('active');
      applyColorBlindFilter(state.simMode);
    });
  });

  // Tabs
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // Load saved
  loadPalettesFromStorage();
  renderSaved();

  // Load URL palette
  loadPaletteFromURL();

  // Initial render
  state.paletteName = 'My Palette';
  const nameInput = document.getElementById('paletteNameInput');
  if (nameInput) nameInput.value = state.paletteName;
  updateUI();
});