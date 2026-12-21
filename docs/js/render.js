const SEG_COLORS = ["#3d6b8e", "#c47a3a", "#4a7c59", "#8b4d6b", "#6b5b8c", "#8a6d3b"];

export function segColor(id) {
  return SEG_COLORS[id % SEG_COLORS.length];
}

function clear(ctx, css) {
  const { width, height } = ctx.canvas;
  ctx.fillStyle = css || "#f4f1ea";
  ctx.fillRect(0, 0, width, height);
}

function niceMax(values, floor = 1e-6) {
  let m = floor;
  for (const v of values) m = Math.max(m, Math.abs(v));
  return m;
}

function axisLabel(v) {
  if (!Number.isFinite(v)) return "—";
  const a = Math.abs(v);
  if (a !== 0 && (a < 1e-3 || a >= 1e6)) return v.toExponential(3);
  return String(Number(v.toPrecision(6)));
}

/** Spatial profile: stress + particle velocity along the sandwich. */
export function drawProfile(ctx, snap, opts = {}) {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  clear(ctx, "#f7f4ef");
  const pad = { l: 52, r: 16, t: 28, b: 36 };
  const pw = W - pad.l - pad.r;
  const ph = H - pad.t - pad.b;
  const L = snap.totalLength || 1;
  const cells = snap.cells || [];
  if (!cells.length) {
    ctx.fillStyle = "#5c574e";
    ctx.font = "13px 'IBM Plex Sans', system-ui, sans-serif";
    ctx.fillText("No elements — add layers to start.", pad.l, pad.t + 24);
    return { sMax: opts.sMax || 1, uMax: opts.uMax || 1 };
  }
  const sMax = opts.sMax || niceMax(cells.map((c) => c.sigma), 0.05);
  const uMax = opts.uMax || niceMax(cells.map((c) => c.u), 0.05);

  // layer / segment bands
  const groups = snap.segments || snap.layers || [];
  for (const seg of groups) {
    const cellsIn = cells.filter((c) => (c.layerId ?? c.segId) === seg.id);
    if (!cellsIn.length) continue;
    const x0 = pad.l + (cellsIn[0].x0 / L) * pw;
    const x1 = pad.l + (cellsIn[cellsIn.length - 1].x1 / L) * pw;
    ctx.fillStyle = segColor(seg.id) + "22";
    ctx.fillRect(x0, pad.t, x1 - x0, ph);
    ctx.fillStyle = segColor(seg.id);
    ctx.font = "600 11px 'IBM Plex Sans', system-ui, sans-serif";
    ctx.fillText(seg.name, x0 + 4, pad.t + 14);
  }

  // axes
  ctx.strokeStyle = "#2a2a28";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pad.l, pad.t);
  ctx.lineTo(pad.l, pad.t + ph);
  ctx.lineTo(pad.l + pw, pad.t + ph);
  ctx.stroke();

  const y0 = pad.t + ph * 0.5;
  ctx.strokeStyle = "#c8c2b8";
  ctx.beginPath();
  ctx.moveTo(pad.l, y0);
  ctx.lineTo(pad.l + pw, y0);
  ctx.stroke();

  const xOf = (x) => pad.l + (x / L) * pw;
  const yS = (s) => y0 - (s / sMax) * (ph * 0.42);
  const yU = (u) => y0 - (u / uMax) * (ph * 0.42);

  // stress
  ctx.strokeStyle = "#b33a3a";
  ctx.lineWidth = 2;
  ctx.beginPath();
  cells.forEach((c, i) => {
    const x = xOf(c.xc);
    const y = yS(c.sigma);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  // velocity
  ctx.strokeStyle = "#1f5f8b";
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  cells.forEach((c, i) => {
    const x = xOf(c.xc);
    const y = yU(c.u);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = "#2a2a28";
  ctx.font = "12px 'IBM Plex Sans', system-ui, sans-serif";
  ctx.fillText("σ [Pa] (solid) / uₚ [m/s] (dashed)", pad.l, 16);
  ctx.fillText("x → [m]", pad.l + pw - 48, H - 12);
  ctx.fillStyle = "#b33a3a";
  ctx.fillText(`±${axisLabel(sMax)}`, 4, pad.t + 10);
  ctx.fillStyle = "#1f5f8b";
  ctx.fillText(`u ±${axisLabel(uMax)}`, 4, pad.t + 26);

  return { sMax, uMax };
}

/** Impedance-plane (σ − uₚ) graphic solution at a probed interface. */
export function drawImpedancePlane(ctx, probe) {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  clear(ctx, "#f7f4ef");
  ctx.fillStyle = "#2a2a28";
  ctx.font = "12px 'IBM Plex Sans', system-ui, sans-serif";
  if (!probe) {
    ctx.fillText("Select an interface to show the σ–uₚ solution.", 16, 28);
    return;
  }

  const pad = 40;
  const { L, R, star } = probe;
  // σ and uₚ have different units, and Z is not a coordinate, so each axis
  // is scaled from the interface points only.
  const sSpan = niceMax([L.sigma, R.sigma, star.sigma], 0.2) * 1.4;
  const uSpan = niceMax([L.u, R.u, star.u], 0.2) * 1.4;
  const xOf = (u) => pad + ((u + uSpan) / (2 * uSpan)) * (W - 2 * pad);
  const yOf = (s) => H - pad - ((s + sSpan) / (2 * sSpan)) * (H - 2 * pad);

  // axes
  ctx.strokeStyle = "#2a2a28";
  ctx.beginPath();
  ctx.moveTo(pad, yOf(0));
  ctx.lineTo(W - pad, yOf(0));
  ctx.moveTo(xOf(0), pad);
  ctx.lineTo(xOf(0), H - pad);
  ctx.stroke();
  ctx.fillText(`uₚ [m/s] →  ±${axisLabel(uSpan)}`, W - pad - 120, yOf(0) - 6);
  ctx.fillText(`σ [Pa]  ±${axisLabel(sSpan)}`, xOf(0) + 6, pad + 12);

  function lineThrough(u0, s0, z, color, label) {
    // impedance line through (u0,s0) with slope ±z (both flips drawn faintly)
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    const u1 = -uSpan;
    const u2 = uSpan;
    // line with slope +z: s - s0 = z (u - u0)
    ctx.beginPath();
    ctx.moveTo(xOf(u1), yOf(s0 + z * (u1 - u0)));
    ctx.lineTo(xOf(u2), yOf(s0 + z * (u2 - u0)));
    ctx.stroke();
    // flipped (slope −z) — post-interaction characteristic
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(xOf(u1), yOf(s0 - z * (u1 - u0)));
    ctx.lineTo(xOf(u2), yOf(s0 - z * (u2 - u0)));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = color;
    ctx.fillText(label, xOf(u0) + 6, yOf(s0) - 8);
  }

  lineThrough(L.u, L.sigma, L.z, "#3d6b8e", "IP₁");
  lineThrough(R.u, R.sigma, R.z, "#c47a3a", "IP₂");

  function dot(u, s, color, label) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(xOf(u), yOf(s), 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#2a2a28";
    ctx.font = "11px 'IBM Plex Sans', system-ui, sans-serif";
    ctx.fillText(label, xOf(u) + 8, yOf(s) + 4);
  }

  dot(L.u, L.sigma, "#3d6b8e", "(σ₁₀, u₁₀)");
  dot(R.u, R.sigma, "#c47a3a", "(σ₂₀, u₂₀)");
  dot(star.u, star.sigma, "#1a1a1a", "(σ*, u*)");

  ctx.fillStyle = "#2a2a28";
  ctx.font = "12px 'IBM Plex Sans', system-ui, sans-serif";
  ctx.fillText(
    `σ* = ${axisLabel(star.sigma)} Pa   u* = ${axisLabel(star.u)} m/s`,
    pad,
    H - 12
  );
}
