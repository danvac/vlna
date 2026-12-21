import { buildElements, createSimulator, energyEstimate } from "./physics.js";
import { drawProfile, drawImpedancePlane } from "./render.js";

const STEEL = { rho: 7800, c: 5600 };
/** Free-field acoustic impedance Z₀ ≈ 415 Pa·s/m (ρ₀ c₀, non-zero). */
const FREE = { rho: 1.21, c: 343 };

const PRESETS = {
  empty: {
    dt: 1.28e-6,
    S: 1e-4,
    maxSteps: 48,
    layers: [],
  },
  hammer: {
    dt: 1.28e-6,
    S: 1e-4,
    maxSteps: 48,
    layers: [
      { name: "PadL", ...FREE, n: 2, sigma0: 0, u0: 0 },
      { name: "Hammer", ...STEEL, n: 2, sigma0: 0, u0: 10 },
      { name: "Anvil", ...STEEL, n: 12, sigma0: 0, u0: 0 },
      { name: "PadR", ...FREE, n: 2, sigma0: 0, u0: 0 },
    ],
  },
  sandwich: {
    dt: 0.05,
    S: 1,
    maxSteps: 40,
    layers: [
      { name: "PadL", ...FREE, n: 2, sigma0: 0, u0: 0 },
      { name: "S1", rho: 1, c: 1, n: 8, sigma0: 1, u0: 0 },
      { name: "S2", rho: 2, c: 1, n: 8, sigma0: 0, u0: 0 },
      { name: "S3", rho: 1, c: 1, n: 8, sigma0: 0, u0: 0 },
      { name: "PadR", ...FREE, n: 2, sigma0: 0, u0: 0 },
    ],
  },
  inserts: {
    dt: 1.28e-6,
    S: 1e-4,
    maxSteps: 64,
    layers: [
      { name: "PadL", ...FREE, n: 2, sigma0: 0, u0: 0 },
      { name: "BarL", ...STEEL, n: 2, sigma0: 0, u0: 8 },
      { name: "BarL", ...STEEL, n: 6, sigma0: 0, u0: 0 },
      { name: "InsL", rho: 780, c: 5600, n: 2, sigma0: 0, u0: 0 },
      { name: "InsH", rho: 78000, c: 5600, n: 2, sigma0: 0, u0: 0 },
      { name: "InsL2", rho: 780, c: 5600, n: 2, sigma0: 0, u0: 0 },
      { name: "BarR", ...STEEL, n: 8, sigma0: 0, u0: 0 },
      { name: "PadR", ...FREE, n: 2, sigma0: 0, u0: 0 },
    ],
  },
  /** Saved stack from tmp/VLNA — 1D finite-Bez chyb.html */
  bezChyb: {
    dt: 1.28e-6,
    S: 1e-4,
    maxSteps: 80,
    layers: [
      { name: "PadL", ...FREE, n: 2, sigma0: 0, u0: 0 },
      { name: "Hammer", ...STEEL, n: 2, sigma0: 0, u0: 0 },
      { name: "Anvil", ...STEEL, n: 2, sigma0: 0, u0: 0 },
      { name: "Anvil", ...STEEL, n: 2, sigma0: 9e6, u0: 0.2 },
      { name: "Anvil", ...STEEL, n: 2, sigma0: 2e7, u0: 0.5 },
      { name: "Anvil", ...STEEL, n: 2, sigma0: 4e7, u0: 0.9 },
      { name: "Anvil", ...STEEL, n: 2, sigma0: 6e7, u0: 1.4 },
      { name: "Anvil", ...STEEL, n: 2, sigma0: 9e7, u0: 2 },
      { name: "Anvil", ...STEEL, n: 2, sigma0: 1.1e8, u0: 2.7 },
      { name: "Anvil", ...STEEL, n: 2, sigma0: 1.6e8, u0: 3.6 },
      { name: "Anvil", ...STEEL, n: 2, sigma0: 2e8, u0: 4.7 },
      { name: "Anvil", ...STEEL, n: 2, sigma0: 2.8e8, u0: 6.3 },
      { name: "Anvil", ...STEEL, n: 2, sigma0: 3.6e8, u0: 8.2 },
      { name: "Anvil", ...STEEL, n: 2, sigma0: 4.4e8, u0: 10 },
      { name: "PMMA", rho: 1200, c: 3000, n: 2, sigma0: 0, u0: 0 },
      { name: "Anvil", ...STEEL, n: 2, sigma0: 0, u0: 0 },
      { name: "PMMA", rho: 1200, c: 3000, n: 2, sigma0: 0, u0: 0 },
      { name: "Anvil", ...STEEL, n: 2, sigma0: 0, u0: 0 },
      { name: "PMMA", rho: 1200, c: 3000, n: 2, sigma0: 0, u0: 0 },
      { name: "Anvil", ...STEEL, n: 2, sigma0: 0, u0: 0 },
      { name: "PMMA", rho: 1200, c: 3000, n: 2, sigma0: 0, u0: 0 },
      { name: "Anvil", ...STEEL, n: 40, sigma0: 0, u0: 0 },
      { name: "PadR", rho: 1.2, c: 343, n: 2, sigma0: 0, u0: 0 },
    ],
  },
};

const HISTORY_CAP = 80;

const state = {
  layers: structuredClone(PRESETS.hammer.layers),
  dt: PRESETS.hammer.dt,
  S: PRESETS.hammer.S,
  running: false,
  stepDelayMs: 100,
  lastStepAt: 0,
  maxSteps: 48,
  stepCount: 0,
  interfaceIndex: 1,
  sampleStepIdx: 0,
  sampleElemIdx: 0,
  sMax: 1,
  sim: null,
  e0: 1,
  history: [],
  initial: null,
  mesh: null,
  lastSnap: null,
  tableDirty: true,
  tableBuilt: false,
  paintedCount: 0,
  lastTablePaint: 0,
  layersLabel: "hammer",
};

const els = {
  preset: document.getElementById("preset"),
  segBody: document.getElementById("seg-body"),
  addSeg: document.getElementById("add-seg"),
  copyLayers: document.getElementById("btn-download-layers"),
  pasteLayers: document.getElementById("btn-upload-layers"),
  layersFile: document.getElementById("layers-file"),
  reset: document.getElementById("btn-reset"),
  play: document.getElementById("btn-play"),
  step: document.getElementById("btn-step"),
  dt: document.getElementById("dt"),
  area: document.getElementById("area"),
  stepDelay: document.getElementById("step-delay"),
  iface: document.getElementById("iface"),
  sampleStep: document.getElementById("sample-step"),
  sampleElem: document.getElementById("sample-elem"),
  sampleT: document.getElementById("sample-t"),
  sampleX: document.getElementById("sample-x"),
  sampleReadout: document.getElementById("sample-readout"),
  copySample: document.getElementById("btn-copy-sample"),
  tLabel: document.getElementById("t-label"),
  stepLabel: document.getElementById("step-label"),
  eLabel: document.getElementById("e-label"),
  parityLabel: document.getElementById("parity-label"),
  maxSteps: document.getElementById("max-steps"),
  stepTable: document.getElementById("step-table"),
  stepTableWrap: document.getElementById("step-table-wrap"),
  distTable: document.getElementById("dist-table"),
  distTableWrap: document.getElementById("dist-table-wrap"),
  copyDistTable: document.getElementById("btn-copy-dist-table"),
  copyTable: document.getElementById("btn-copy-table"),
  copySummary: document.getElementById("btn-copy-summary"),
  copyInterface: document.getElementById("btn-copy-interface"),
  profile: document.getElementById("canvas-profile"),
  impedance: document.getElementById("canvas-impedance"),
};

function renderLayerTable() {
  els.segBody.innerHTML = "";
  if (!state.layers.length) {
    const tr = document.createElement("tr");
    tr.innerHTML = `<td colspan="8" class="empty-layers">No layers — use Add layer or pick another preset.</td>`;
    els.segBody.appendChild(tr);
    refreshInterfaceSelect();
    return;
  }
  state.layers.forEach((layer, i) => {
    const z = layer.rho * layer.c;
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><input data-i="${i}" data-k="name" value="${layer.name}" /></td>
      <td><input data-i="${i}" data-k="rho" type="number" step="any" value="${layer.rho}" /></td>
      <td><input data-i="${i}" data-k="c" type="number" step="any" value="${layer.c}" /></td>
      <td class="z-cell">${fmt(z)}</td>
      <td><input data-i="${i}" data-k="n" type="number" min="2" step="2" value="${layer.n}" /></td>
      <td><input data-i="${i}" data-k="u0" type="number" step="any" value="${layer.u0}" /></td>
      <td><input data-i="${i}" data-k="sigma0" type="number" step="any" value="${layer.sigma0}" /></td>
      <td><button type="button" class="btn-x" data-del="${i}" title="Remove">×</button></td>
    `;
    els.segBody.appendChild(tr);
  });
  refreshInterfaceSelect();
}

function refreshInterfaceSelect() {
  if (!state.sim) {
    els.iface.innerHTML = "";
    refreshSampleControls();
    return;
  }
  const elsms = state.sim.snapshot().elements;
  const prev = state.interfaceIndex;
  els.iface.innerHTML = "";
  for (let i = 0; i < elsms.length - 1; i++) {
    const opt = document.createElement("option");
    opt.value = String(i);
    opt.textContent = `${i + 1}|${i + 2}  ${elsms[i].name} · ${elsms[i + 1].name}`;
    els.iface.appendChild(opt);
  }
  state.interfaceIndex = Math.min(prev, Math.max(0, elsms.length - 2));
  els.iface.value = String(state.interfaceIndex);
  els.iface.disabled = elsms.length < 2;
  refreshSampleControls();
}

function refreshSampleControls() {
  if (!els.sampleStep || !els.sampleElem) return;
  const hist = state.history;
  const prevStep = state.sampleStepIdx;
  const prevElem = state.sampleElemIdx;
  els.sampleStep.innerHTML = "";
  els.sampleElem.innerHTML = "";
  if (!hist.length) {
    els.sampleStep.disabled = true;
    els.sampleElem.disabled = true;
    if (els.sampleT) els.sampleT.value = "";
    if (els.sampleX) els.sampleX.value = "";
    renderSampleReadout(null);
    return;
  }
  els.sampleStep.disabled = false;
  els.sampleElem.disabled = false;
  const shown = tableHistory();
  shown.forEach((row, i) => {
    const opt = document.createElement("option");
    opt.value = String(i);
    const tag = row.k === 0 ? "t₀" : `t₀ + ${row.k}Δt`;
    opt.textContent = `k=${row.k} · ${tag} · t=${fmt(row.t)} s`;
    els.sampleStep.appendChild(opt);
  });
  state.sampleStepIdx = Math.min(prevStep, shown.length - 1);
  // Prefer latest step when history grows past previous selection at the end
  if (prevStep === shown.length - 2 && shown.length > 1) state.sampleStepIdx = shown.length - 1;
  els.sampleStep.value = String(state.sampleStepIdx);

  const els0 = state.mesh || [];
  els0.forEach((e, i) => {
    const opt = document.createElement("option");
    opt.value = String(i);
    const sub = e.repeated ? ` #${e.elementInLayer}` : "";
    opt.textContent = `${i + 1} · ${e.name}${sub} · x=${fmt(e.xc)} m`;
    els.sampleElem.appendChild(opt);
  });
  state.sampleElemIdx = Math.min(prevElem, Math.max(0, els0.length - 1));
  els.sampleElem.value = String(state.sampleElemIdx);
  syncSampleCoordInputs();
  updateSampleReadout();
}

function syncSampleCoordInputs() {
  const row = tableHistory()[state.sampleStepIdx];
  if (!row || !els.sampleT || !els.sampleX) return;
  const e = state.mesh?.[state.sampleElemIdx];
  if (!e) return;
  els.sampleT.value = String(row.t);
  els.sampleX.value = String(e.xc);
}

function nearestHistoryIndexByT(t) {
  const hist = tableHistory();
  if (!hist.length) return 0;
  let best = 0;
  let bestD = Math.abs(hist[0].t - t);
  for (let i = 1; i < hist.length; i++) {
    const d = Math.abs(hist[i].t - t);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

function nearestElementIndexByX(x, elements) {
  if (!elements.length) return 0;
  let best = 0;
  let bestD = Math.abs(elements[0].xc - x);
  for (let i = 1; i < elements.length; i++) {
    const d = Math.abs(elements[i].xc - x);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

function getSample() {
  const row = tableHistory()[state.sampleStepIdx];
  if (!row) return null;
  const dyn = row.elements[state.sampleElemIdx];
  const geo = state.mesh?.[state.sampleElemIdx];
  if (!dyn || !geo) return null;
  return { row, e: { ...geo, ...dyn }, stepIdx: state.sampleStepIdx, elemIdx: state.sampleElemIdx };
}

function renderSampleReadout(sample) {
  if (!els.sampleReadout) return;
  if (!sample) {
    els.sampleReadout.innerHTML = `
      <div><dt>I</dt><dd>—</dd></div>
      <div><dt>H</dt><dd>—</dd></div>
      <div><dt>σ</dt><dd>—</dd></div>
      <div><dt>uₚ</dt><dd>—</dd></div>`;
    return;
  }
  const { row, e, elemIdx } = sample;
  const parity =
    row.k === 0 ? "initial" : row.k % 2 === 1 ? "even interfaces" : "odd interfaces";
  els.sampleReadout.innerHTML = `
    <div><dt>k</dt><dd>${row.k} (${parity})</dd></div>
    <div><dt>t</dt><dd>${fmt(row.t)} s</dd></div>
    <div><dt>elem</dt><dd>${elemIdx + 1} · ${e.name}</dd></div>
    <div><dt>x</dt><dd>${fmt(e.xc)} m  [${fmt(e.x0)} … ${fmt(e.x1)}]</dd></div>
    <div><dt>I</dt><dd>${fmt(e.I)} N·s${e.copied ? " ↓" : ""}</dd></div>
    <div><dt>H</dt><dd>${fmt(e.H)} kg·m/s</dd></div>
    <div><dt>σ</dt><dd>${fmt(e.sigma)} Pa</dd></div>
    <div><dt>uₚ</dt><dd>${fmt(e.u)} m/s</dd></div>
    <div><dt>Z</dt><dd>${fmt(e.z)} Pa·s/m</dd></div>
    <div><dt>m</dt><dd>${fmt(e.m)} kg</dd></div>`;
}

function updateSampleReadout() {
  renderSampleReadout(getSample());
}

function sampleCsv() {
  const s = getSample();
  if (!s) return "";
  const { row, e, elemIdx } = s;
  return [
    "k,t_s,elem,name,x_m,x0_m,x1_m,I_Ns,H_kgms,sigma_Pa,u_mps,Z,m_kg,copied",
    [
      row.k,
      row.t,
      elemIdx + 1,
      e.name,
      e.xc,
      e.x0,
      e.x1,
      e.I,
      e.H,
      e.sigma,
      e.u,
      e.z,
      e.m,
      e.copied ? 1 : 0,
    ].join(","),
  ].join("\n");
}

function csvEscape(value) {
  const s = String(value ?? "");
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function parseCsvLine(line) {
  const fields = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i++;
        } else inQuotes = false;
      } else cur += ch;
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      fields.push(cur);
      cur = "";
    } else cur += ch;
  }
  fields.push(cur);
  return fields;
}

function layersCsv() {
  const header = "name,rho,c,n,u0,sigma0";
  const rows = state.layers.map((L) =>
    [csvEscape(L.name), L.rho, L.c, L.n, L.u0, L.sigma0].join(",")
  );
  return [header, ...rows].join("\n");
}

function fileSafeLabel(text) {
  const cleaned = String(text ?? "")
    .normalize("NFKD")
    .replace(/[^\w.-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return cleaned || "custom";
}

function uploadedLayersLabel(filename) {
  let stem = String(filename || "")
    .replace(/^.*[\\/]/, "")
    .replace(/\.[^.]+$/, "");
  stem = stem.replace(/^vlna-layers-/i, "");
  stem = stem.replace(/-\d+layers-\d{8}-\d{6}$/i, "");
  return fileSafeLabel(stem);
}

function layersDownloadName() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  const label = fileSafeLabel(state.layersLabel || "custom");
  return `vlna-layers-${label}-${state.layers.length}layers-${stamp}.csv`;
}

function markLayersCustom() {
  state.layersLabel = "custom";
}

/** Download UTF-8 CSV (open tabular format). */
function downloadCsv(filename, text) {
  const blob = new Blob([text], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function flashButton(btn, okLabel, idleLabel, failLabel, ok) {
  if (!btn) return;
  btn.textContent = ok ? okLabel : failLabel;
  setTimeout(() => {
    btn.textContent = idleLabel;
  }, ok ? 1200 : 1600);
}

function normalizeLayerN(n) {
  let v = Math.max(2, Math.floor(Number(n) || 2));
  if (v % 2 === 1) v += 1;
  return v;
}

function parseLayersCsv(text) {
  const raw = String(text ?? "").replace(/^\uFEFF/, "").trim();
  if (!raw) throw new Error("Empty CSV");
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length);
  if (!lines.length) throw new Error("Empty CSV");

  const header = parseCsvLine(lines[0]).map((h) => h.trim().toLowerCase());
  const idx = {
    name: header.indexOf("name"),
    rho: header.indexOf("rho"),
    c: header.indexOf("c"),
    n: header.indexOf("n"),
    u0: header.indexOf("u0"),
    sigma0: header.indexOf("sigma0"),
  };
  if (idx.name < 0 || idx.rho < 0 || idx.c < 0 || idx.n < 0 || idx.u0 < 0 || idx.sigma0 < 0) {
    throw new Error("Bad header");
  }

  const layers = [];
  for (let li = 1; li < lines.length; li++) {
    const cols = parseCsvLine(lines[li]);
    const name = (cols[idx.name] ?? "").trim() || `S${layers.length + 1}`;
    const rho = Number(cols[idx.rho]);
    const c = Number(cols[idx.c]);
    const u0 = Number(cols[idx.u0]);
    const sigma0 = Number(cols[idx.sigma0]);
    if (!(rho > 0 && c > 0)) throw new Error(`Bad row ${li + 1}`);
    if (![u0, sigma0].every(Number.isFinite)) throw new Error(`Bad row ${li + 1}`);
    layers.push({
      name,
      rho,
      c,
      n: normalizeLayerN(cols[idx.n]),
      u0,
      sigma0,
    });
  }
  return { layers };
}

function applyLayers(layers) {
  state.layers = layers;
  renderLayerTable();
  rebuild();
}

function fmt(v) {
  if (!Number.isFinite(v)) return "—";
  if (v === 0) return "0";
  const a = Math.abs(v);
  if (a < 1e-4 || a >= 1e8) return v.toExponential(6);
  return String(Number(v.toPrecision(8)));
}

function tableHistory() {
  if (!state.history.length) return state.initial ? [state.initial] : [];
  if (state.history[0].k === 0 || !state.initial) return state.history;
  return [state.initial, ...state.history];
}

function meshOf(elements) {
  const counts = new Map();
  for (const e of elements) counts.set(e.name, (counts.get(e.name) || 0) + 1);
  return elements.map((e) => ({
    name: e.name,
    elementInLayer: e.elementInLayer,
    repeated: (counts.get(e.name) || 0) > 1,
    z: e.z,
    m: e.m,
    dx: e.dx,
    x0: e.x0,
    x1: e.x1,
    xc: e.xc,
  }));
}

function syncMaxSteps() {
  const n = Math.max(0, Math.floor(Number(els.maxSteps.value)));
  state.maxSteps = Number.isFinite(n) ? n : 0;
}

function remainingSteps() {
  syncMaxSteps();
  if (state.maxSteps <= 0) return Infinity;
  return Math.max(0, state.maxSteps - state.stepCount);
}

function maxLabel() {
  return state.maxSteps > 0 ? String(state.maxSteps) : "∞";
}

function recordSnapshot(snap) {
  state.lastSnap = snap;
  if (!state.mesh || snap.k === 0) state.mesh = meshOf(snap.elements);
  const row = {
    k: snap.k,
    t: snap.t,
    parity: snap.nextParity,
    elements: snap.elements.map((e) => ({
      I: e.I,
      H: e.H,
      sigma: e.sigma,
      u: e.u,
      copied: e.copied,
    })),
  };
  if (snap.k === 0) state.initial = row;
  state.history.push(row);
  if (state.history.length > HISTORY_CAP) state.history.shift();
  state.tableDirty = true;
}

function stepCells(row) {
  return row.elements
    .map((e) => {
      const arrow = e.copied ? `<span class="copied" title="copied, not updated">↓</span>` : "";
      return `<td class="${e.copied ? "is-copied" : ""}">${arrow}<span class="ih">${fmt(e.I)}</span><span class="ih">${fmt(e.H)}</span></td>`;
    })
    .join("");
}

function stepRowHtml(row, final) {
  const tag = row.k === 0 ? "t = t₀" : `t₀ + ${row.k}Δt`;
  const who =
    row.k === 0 ? "I₀ ; H₀ (initial)" : row.k % 2 === 1 ? "even interfaces" : "odd interfaces";
  const rowClass = row.k === 0 ? "row-initial" : final ? "row-final" : "";
  return `<tr class="${rowClass}" data-k="${row.k}"><th class="sticky-col">${tag}<br><span class="th-name">${who}</span></th>${stepCells(row)}</tr>`;
}

function renderVlnaTable() {
  const hist = tableHistory();
  const mesh = state.mesh;
  if (!hist.length || !mesh?.length) {
    els.stepTable.innerHTML = "<tbody><tr><td>No steps yet.</td></tr></tbody>";
    return;
  }
  const head = `<tr><th class="sticky-col">Table 1</th>${mesh
    .map((e, i) => {
      const sub = e.repeated ? `<span class="th-sub">#${e.elementInLayer}</span>` : "";
      return `<th>${i + 1}<br><span class="th-name">${e.name}</span>${sub}</th>`;
    })
    .join("")}</tr>`;
  const metaRow = (label, key) =>
    `<tr><th class="sticky-col">${label}</th>${mesh.map((e) => `<td>${fmt(e[key])}</td>`).join("")}</tr>`;
  const stepRows = hist.map((row, ri) => stepRowHtml(row, ri === hist.length - 1 && row.k > 0)).join("");
  els.stepTable.innerHTML = `<thead>${head}</thead><tbody>${metaRow("Z [Pa·s/m]", "z")}${metaRow("m [kg]", "m")}${metaRow("Δx [m]", "dx")}${stepRows}</tbody>`;
}

function distHeadCell(row, final) {
  const tag = row.k === 0 ? "t₀" : `+${row.k}Δt`;
  const who = row.k === 0 ? "I₀ ; H₀" : row.k % 2 === 1 ? "even" : "odd";
  const cls = row.k === 0 ? "row-initial" : final ? "row-final" : "";
  return `<th class="${cls}" data-k="${row.k}">${tag}<br><span class="th-name">${who}</span></th>`;
}

function distCell(row, i) {
  const e = row.elements[i];
  if (!e) return `<td data-k="${row.k}">—</td>`;
  const arrow = e.copied ? `<span class="copied" title="copied, not updated">↓</span>` : "";
  return `<td data-k="${row.k}" class="${e.copied ? "is-copied" : ""}">${arrow}<span class="ih">${fmt(e.I)}</span><span class="ih">${fmt(e.H)}</span></td>`;
}

function renderDistanceTable() {
  const hist = tableHistory();
  const mesh = state.mesh;
  if (!els.distTable) return;
  if (!hist.length || !mesh?.length) {
    els.distTable.innerHTML = "<tbody><tr><td>No elements yet.</td></tr></tbody>";
    return;
  }
  const head = `<tr><th class="sticky-col">Table 2 · x</th>${hist
    .map((row, ri) => distHeadCell(row, ri === hist.length - 1 && row.k > 0))
    .join("")}</tr>`;
  const body = mesh
    .map((e0, i) => {
      const sub = e0.repeated ? ` #${e0.elementInLayer}` : "";
      const xLabel = Number.isFinite(e0.xc) ? fmt(e0.xc) : "—";
      const cells = hist.map((row) => distCell(row, i)).join("");
      return `<tr><th class="sticky-col">${i + 1} · ${e0.name}${sub}<br><span class="th-name">x = ${xLabel} m</span></th>${cells}</tr>`;
    })
    .join("");
  els.distTable.innerHTML = `<thead>${head}</thead><tbody>${body}</tbody>`;
}

function appendTables(rows) {
  if (!rows.length) return;
  const body1 = els.stepTable?.tBodies?.[0];
  const head2 = els.distTable?.tHead?.rows?.[0];
  const body2 = els.distTable?.tBodies?.[0];
  if (!body1 || !head2 || !body2) {
    renderVlnaTable();
    renderDistanceTable();
    return;
  }
  const prevFinal = els.stepTable.querySelector("tr.row-final");
  if (prevFinal) prevFinal.classList.remove("row-final");
  const prevHead = els.distTable.querySelector("th.row-final");
  if (prevHead) prevHead.classList.remove("row-final");
  for (const row of rows) {
    body1.insertAdjacentHTML("beforeend", stepRowHtml(row, false));
    head2.insertAdjacentHTML("beforeend", distHeadCell(row, false));
    [...body2.rows].forEach((tr, i) => tr.insertAdjacentHTML("beforeend", distCell(row, i)));
  }
  const last = rows[rows.length - 1];
  if (last.k > 0) {
    body1.querySelector(`tr[data-k="${last.k}"]`)?.classList.add("row-final");
    head2.querySelector(`th[data-k="${last.k}"]`)?.classList.add("row-final");
  }
}

function dropOldestTableStep(k) {
  els.stepTable?.querySelector(`tr[data-k="${k}"]`)?.remove();
  els.distTable?.querySelectorAll(`[data-k="${k}"]`).forEach((node) => node.remove());
}

function refreshTable(force = false) {
  if (!els.stepTable) return;
  if (!state.tableDirty && !force) return;
  const now = performance.now();
  if (!force && state.running && now - state.lastTablePaint < 80) return;
  const shown = tableHistory();
  if (!state.tableBuilt || force || !state.paintedCount) {
    renderVlnaTable();
    renderDistanceTable();
    refreshSampleControls();
    state.tableBuilt = true;
  } else {
    const have = new Set(
      [...(els.stepTable.tBodies[0]?.rows || [])]
        .map((tr) => Number(tr.dataset.k))
        .filter((k) => Number.isFinite(k))
    );
    const missing = shown.filter((row) => !have.has(row.k));
    for (const k of have) {
      if (!shown.some((row) => row.k === k)) dropOldestTableStep(k);
    }
    appendTables(missing);
    refreshSampleControls();
  }
  state.paintedCount = shown.length;
  state.tableDirty = false;
  state.lastTablePaint = now;
  els.stepTableWrap.scrollTop = els.stepTableWrap.scrollHeight;
  if (els.distTableWrap) els.distTableWrap.scrollLeft = els.distTableWrap.scrollWidth;
}

function summaryCsv() {
  const initial = state.initial;
  const final = state.history[state.history.length - 1];
  const mesh = state.mesh;
  if (!initial || !final || !mesh) return "";
  const head = mesh.map((e, i) => `x${i + 1}_${e.name}`);
  const row = (label, src) => {
    const vals = src.elements.flatMap((e) => [e.I, e.H]);
    return [label, ...vals].join(",");
  };
  const cols = head.flatMap((h) => [`I_${h}`, `H_${h}`]).join(",");
  return `# initial and final loading I(x); H(x)\n${cols}\n${row("initial", initial)}\n${row("final", final)}`;
}

function interfaceCsv() {
  const hist = tableHistory();
  const i = state.interfaceIndex;
  const mesh = state.mesh;
  if (hist.length < 1 || i < 0 || !mesh) return "";
  const left = mesh[i];
  const right = mesh[i + 1];
  if (!left || !right) return "";
  const lines = [
    `# interface ${i + 1}|${i + 2}  ${left.name} · ${right.name}`,
    "step,t,k,I_left,H_left,I_right,H_right,sigma_left,u_left,sigma_right,u_right",
  ];
  hist.forEach((row) => {
    const L = row.elements[i];
    const R = row.elements[i + 1];
    lines.push([row.k, row.t, row.k, L.I, L.H, R.I, R.H, L.sigma, L.u, R.sigma, R.u].join(","));
  });
  return lines.join("\n");
}

function csvCell(v) {
  return `"${String(v).replaceAll('"', '""')}"`;
}

function distTableCsv() {
  const hist = tableHistory();
  const mesh = state.mesh;
  if (!hist.length || !mesh) return "";
  const head = ["x", ...hist.map((row) => `k=${row.k}`)].map(csvCell).join(",");
  const body = mesh.map((e0, i) => {
    const cells = hist.flatMap((row) => {
      const e = row.elements[i];
      return e ? [e.I, e.H] : ["", ""];
    });
    return [`${i + 1} ${e0.name} x=${e0.xc}`, ...cells].map(csvCell).join(",");
  });
  return [head, ...body].join("\n");
}

function tableCsv() {
  const hist = tableHistory();
  const mesh = state.mesh;
  if (!hist.length || !mesh) return "";
  const head = ["step", ...mesh.map((e, i) => `${i + 1} ${e.name}`)].map(csvCell).join(",");
  const meta = (label, key) => [label, ...mesh.map((e) => e[key])].map(csvCell).join(",");
  const rows = hist.map((row) => {
    const vals = row.elements.flatMap((e) => [e.I, e.H]);
    return [`k=${row.k}`, ...vals].map(csvCell).join(",");
  });
  return [head, meta("Z", "z"), meta("m", "m"), meta("dx", "dx"), ...rows].join("\n");
}

function readLayersFromForm() {
  state.dt = Number(els.dt.value);
  state.S = Number(els.area.value);
  syncStepDelay();
}

function syncStepDelay() {
  const raw = Number(els.stepDelay.value);
  state.stepDelayMs = Number.isFinite(raw) ? Math.max(0, raw) : 100;
  els.stepDelay.value = String(state.stepDelayMs);
}

function rebuild() {
  readLayersFromForm();
  syncMaxSteps();
  if (!(state.dt > 0 && state.S > 0)) {
    alert("Δt and area S must be > 0.");
    return;
  }
  if (!state.layers.length) {
    state.sim = null;
    state.history = [];
    state.initial = null;
    state.mesh = null;
    state.tableBuilt = false;
    state.paintedCount = 0;
    state.stepCount = 0;
    state.running = false;
    state.lastSnap = null;
    els.play.textContent = "Play";
    els.tLabel.textContent = "t = —";
    els.stepLabel.textContent = `step 0 / ${maxLabel()}`;
    els.parityLabel.textContent = "next: —";
    els.eLabel.textContent = "E / E₀ = —";
    els.iface.innerHTML = "";
    els.iface.disabled = true;
    if (els.stepTable) {
      els.stepTable.innerHTML = "<tbody><tr><td>Add layers, then Reset or change a field to build the table.</td></tr></tbody>";
    }
    if (els.distTable) {
      els.distTable.innerHTML = "<tbody><tr><td>Add layers to build the distance table.</td></tr></tbody>";
    }
    refreshSampleControls();
    const blank = { cells: [], totalLength: 1, segments: [], layers: [] };
    drawProfile(els.profile.getContext("2d"), blank, { sMax: 1 });
    drawImpedancePlane(els.impedance.getContext("2d"), null);
    return;
  }
  if (state.layers.some((L) => !(L.rho > 0 && L.c > 0 && L.n >= 2))) {
    alert("Each layer needs ρ > 0, c > 0, and at least two identical elements (n ≥ 2).");
    return;
  }
  const model = buildElements(state.layers, state.dt, state.S);
  state.sim = createSimulator(model);
  const snap0 = state.sim.snapshot();
  state.e0 = energyEstimate(snap0.cells, state.S, state.dt) || 1;
  state.sMax = Math.max(
    1e-6,
    ...snap0.cells.map((c) => Math.abs(c.sigma)),
    ...snap0.cells.map((c) => Math.abs(c.z * c.u))
  );
  state.stepCount = 0;
  state.history = [];
  state.initial = null;
  state.mesh = null;
  state.tableBuilt = false;
  state.paintedCount = 0;
  recordSnapshot(snap0);
  state.running = false;
  els.play.textContent = "Play";
  refreshInterfaceSelect();
  const elsms = state.sim.snapshot().elements;
  const hit = elsms.findIndex((e, i) => elsms[i + 1] && e.name.startsWith("Hammer") && elsms[i + 1].name.startsWith("Anvil"));
  if (hit >= 0) state.interfaceIndex = hit;
  els.iface.value = String(state.interfaceIndex);
  paint();
  refreshTable(true);
}

function paint() {
  if (!state.sim) return;
  const snap = state.sim.snapshot();
  const pctx = els.profile.getContext("2d");
  const info = drawProfile(pctx, snap, { sMax: state.sMax });
  state.sMax = Math.max(state.sMax * 0.999, info.sMax);

  const probe = state.sim.interfaceProbe(state.interfaceIndex);
  drawImpedancePlane(els.impedance.getContext("2d"), probe);

  els.tLabel.textContent = `t = ${snap.t.toExponential(3)} s`;
  els.stepLabel.textContent = `step ${state.stepCount} / ${maxLabel()}`;
  els.parityLabel.textContent = `next: ${snap.nextParity} interfaces`;
  const e = energyEstimate(snap.cells, state.S, state.dt);
  els.eLabel.textContent = `E / E₀ = ${(e / state.e0).toFixed(4)}`;
  refreshTable();
}

function advance(n) {
  if (!state.sim) return;
  const take = Math.min(n, remainingSteps());
  if (take <= 0) {
    stopRun();
    return;
  }
  for (let i = 0; i < take; i++) {
    state.sim.step();
    state.stepCount++;
    recordSnapshot(state.sim.snapshot());
  }
  paint();
  if (remainingSteps() <= 0) stopRun();
}

function stopRun() {
  state.running = false;
  els.play.textContent = "Play";
  refreshTable(true);
}

function loop(now) {
  if (state.running && now - state.lastStepAt >= state.stepDelayMs) {
    advance(1);
    state.lastStepAt = now;
  }
  requestAnimationFrame(loop);
}

function applyPreset(name) {
  const p = PRESETS[name];
  if (!p) return;
  state.layers = structuredClone(p.layers);
  state.layersLabel = name;
  state.dt = p.dt;
  state.S = p.S;
  if (p.maxSteps != null) {
    state.maxSteps = p.maxSteps;
    els.maxSteps.value = String(p.maxSteps);
  }
  els.dt.value = String(p.dt);
  els.area.value = String(p.S);
  renderLayerTable();
  rebuild();
}

els.segBody.addEventListener("change", (e) => {
  const t = e.target;
  if (!(t instanceof HTMLInputElement)) return;
  const i = Number(t.dataset.i);
  const k = t.dataset.k;
  if (k === "name") state.layers[i].name = t.value;
  else if (k === "n") {
    state.layers[i].n = Math.max(2, Math.floor(Number(t.value) || 2));
    if (state.layers[i].n % 2 === 1) state.layers[i].n += 1;
  } else state.layers[i][k] = Number(t.value);
  markLayersCustom();
  renderLayerTable();
  rebuild();
});

els.segBody.addEventListener("click", (e) => {
  const t = e.target;
  if (!(t instanceof HTMLElement) || t.dataset.del === undefined) return;
  if (!state.layers.length) return;
  state.layers.splice(Number(t.dataset.del), 1);
  markLayersCustom();
  renderLayerTable();
  rebuild();
});

els.addSeg.addEventListener("click", () => {
  state.layers.push({
    name: `S${state.layers.length + 1}`,
    rho: 1,
    c: 1,
    n: 2,
    u0: 0,
    sigma0: 0,
  });
  markLayersCustom();
  renderLayerTable();
  rebuild();
});

els.copyLayers?.addEventListener("click", () => {
  try {
    downloadCsv(layersDownloadName(), layersCsv());
    flashButton(els.copyLayers, "Downloaded", "Download layers", "Download failed", true);
  } catch {
    flashButton(els.copyLayers, "Downloaded", "Download layers", "Download failed", false);
  }
});

els.pasteLayers?.addEventListener("click", () => {
  els.layersFile?.click();
});

els.layersFile?.addEventListener("change", async () => {
  const file = els.layersFile.files?.[0];
  els.layersFile.value = "";
  if (!file) return;
  try {
    const text = await file.text();
    const { layers } = parseLayersCsv(text);
    state.layersLabel = uploadedLayersLabel(file.name);
    applyLayers(layers);
    els.pasteLayers.textContent = "Uploaded";
    setTimeout(() => {
      els.pasteLayers.textContent = "Upload layers";
    }, 1200);
  } catch (err) {
    els.pasteLayers.textContent = err?.message || "Bad CSV";
    setTimeout(() => {
      els.pasteLayers.textContent = "Upload layers";
    }, 1600);
  }
});

els.preset.addEventListener("change", () => applyPreset(els.preset.value));
els.reset.addEventListener("click", rebuild);
els.step.addEventListener("click", () => advance(1));
els.play.addEventListener("click", () => {
  syncMaxSteps();
  if (state.running) {
    stopRun();
    return;
  }
  if (remainingSteps() <= 0) rebuild();
  state.running = true;
  state.lastStepAt = 0;
  els.play.textContent = "Pause";
});

els.iface.addEventListener("change", () => {
  state.interfaceIndex = Number(els.iface.value) || 0;
  paint();
});

els.sampleStep?.addEventListener("change", () => {
  state.sampleStepIdx = Number(els.sampleStep.value) || 0;
  syncSampleCoordInputs();
  updateSampleReadout();
});

els.sampleElem?.addEventListener("change", () => {
  state.sampleElemIdx = Number(els.sampleElem.value) || 0;
  syncSampleCoordInputs();
  updateSampleReadout();
});

els.sampleT?.addEventListener("change", () => {
  const t = Number(els.sampleT.value);
  if (!Number.isFinite(t) || !tableHistory().length) return;
  state.sampleStepIdx = nearestHistoryIndexByT(t);
  els.sampleStep.value = String(state.sampleStepIdx);
  syncSampleCoordInputs();
  updateSampleReadout();
});

els.sampleX?.addEventListener("change", () => {
  const x = Number(els.sampleX.value);
  if (!Number.isFinite(x) || !state.mesh?.length) return;
  state.sampleElemIdx = nearestElementIndexByX(x, state.mesh);
  els.sampleElem.value = String(state.sampleElemIdx);
  syncSampleCoordInputs();
  updateSampleReadout();
});

els.copySample?.addEventListener("click", () => {
  try {
    const csv = sampleCsv();
    if (!csv) throw new Error("empty");
    downloadCsv("vlna-sample.csv", csv);
    flashButton(els.copySample, "Downloaded", "Download sample", "Download failed", true);
  } catch {
    flashButton(els.copySample, "Downloaded", "Download sample", "Download failed", false);
  }
});

els.maxSteps.addEventListener("input", () => {
  syncMaxSteps();
  if (state.sim) els.stepLabel.textContent = `step ${state.stepCount} / ${maxLabel()}`;
  if (remainingSteps() <= 0) stopRun();
});

els.stepDelay.addEventListener("input", syncStepDelay);
els.stepDelay.addEventListener("change", syncStepDelay);

els.dt.addEventListener("change", rebuild);
els.area.addEventListener("change", rebuild);

els.copyTable.addEventListener("click", () => {
  try {
    downloadCsv("vlna-table1.csv", tableCsv());
    flashButton(els.copyTable, "Downloaded", "Download CSV", "Download failed", true);
  } catch {
    flashButton(els.copyTable, "Downloaded", "Download CSV", "Download failed", false);
  }
});

els.copyDistTable?.addEventListener("click", () => {
  try {
    downloadCsv("vlna-table2.csv", distTableCsv());
    flashButton(els.copyDistTable, "Downloaded", "Download CSV", "Download failed", true);
  } catch {
    flashButton(els.copyDistTable, "Downloaded", "Download CSV", "Download failed", false);
  }
});

els.copySummary.addEventListener("click", () => {
  try {
    downloadCsv("vlna-ih-summary.csv", summaryCsv());
    flashButton(els.copySummary, "Downloaded", "I/H summary", "Download failed", true);
  } catch {
    flashButton(els.copySummary, "Downloaded", "I/H summary", "Download failed", false);
  }
});

els.copyInterface.addEventListener("click", () => {
  try {
    downloadCsv("vlna-interface-trace.csv", interfaceCsv());
    flashButton(els.copyInterface, "Downloaded", "Interface trace", "Download failed", true);
  } catch {
    flashButton(els.copyInterface, "Downloaded", "Interface trace", "Download failed", false);
  }
});

function fitCanvases() {
  for (const c of [els.profile, els.impedance]) {
    const rect = c.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(300, Math.floor(rect.width * dpr));
    const h = Math.max(160, Math.floor(rect.height * dpr));
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
  }
  if (state.sim) paint();
}

window.addEventListener("resize", () => {
  fitCanvases();
});

renderLayerTable();
els.maxSteps.value = String(state.maxSteps);
fitCanvases();
rebuild();
requestAnimationFrame(loop);
