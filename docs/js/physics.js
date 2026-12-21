/**
 * Original VLNA 1D scheme (Majzlík / Hrdlička–Věříš).
 *
 * Each element satisfies Δx_i = C_i Δt, m_i = ρ_i S Δx_i = Z_i S Δt.
 * State is impulse of force I = σ S Δt and momentum H = m u_p.
 * One step updates either even or odd interfaces with eqs. (34), (36), (38).
 * Unpaired edge elements keep the previous I, H (↓ in the table).
 *
 * Hammer–anvil: at the right pad the last anvil elements unload and keep u_p
 * near the original hammer speed. A tensile wave (−I) then runs −x while
 * particles (+H) still move +x. At the left pad the hammer recovers that
 * speed and a new compression wave forms. Cycle repeats; net +x drift.
 * No heat/sound losses. Joints transmit tension (no separation).
 */

export function interactIH(I10, H10, m1, I20, H20, m2) {
  const den = m1 + m2;
  if (!(den > 0)) return { I: 0, H1: 0, H2: 0 };
  const I = (m2 * (I10 + H10) + m1 * (I20 - H20)) / den;
  const H1 = (m1 * (I10 + H10 - I20 + H20)) / den;
  const H2 = (m2 * (I10 + H10 - I20 + H20)) / den;
  return { I, H1, H2 };
}

export function derivedState(el, S, dt) {
  const sigma = dt > 0 && S > 0 ? el.I / (S * dt) : 0;
  const u = el.m > 0 ? el.H / el.m : 0;
  return { sigma, u };
}

function makeElement(layer, layerId, localIndex, x0, dt, S) {
  const z = layer.rho * layer.c;
  const dx = layer.c * dt;
  const m = z * S * dt;
  const sigma0 = Number(layer.sigma0) || 0;
  const u0 = Number(layer.u0) || 0;
  return {
    layerId,
    localIndex,
    name: layer.name,
    elementInLayer: localIndex + 1,
    rho: layer.rho,
    c: layer.c,
    z,
    m,
    dx,
    x0,
    x1: x0 + dx,
    xc: x0 + dx * 0.5,
    I: sigma0 * S * dt,
    H: m * u0,
    copied: false,
  };
}

/** layers: {name, rho, c, n, sigma0, u0}[] */
export function buildElements(layers, dt, S) {
  const elements = [];
  const segments = layers.map((L, id) => ({
    id,
    name: L.name,
    rho: L.rho,
    c: L.c,
    length: 0,
  }));
  let x = 0;
  layers.forEach((layer, layerId) => {
    const n = Math.max(2, Math.floor(Number(layer.n) || 2));
    for (let i = 0; i < n; i++) {
      const el = makeElement({ ...layer, n }, layerId, i, x, dt, S);
      elements.push(el);
      segments[layerId].length += el.dx;
      x += el.dx;
    }
  });
  return { elements, totalLength: x, layers, dt, S, segments };
}

export function createSimulator(model) {
  const dt = model.dt;
  const S = model.S;
  const layers = model.layers;
  let elements = model.elements.map((e) => ({ ...e }));
  let t = 0;
  let k = 0; // completed steps; next step uses even interfaces iff k is even

  function decorate(el) {
    const { sigma, u } = derivedState(el, S, dt);
    return { ...el, sigma, u, F: dt > 0 ? el.I / dt : 0 };
  }

  function snapshot() {
    const cells = elements.map(decorate);
    return {
      t,
      dt,
      S,
      k,
      nextParity: k % 2 === 0 ? "even" : "odd",
      cells,
      elements: cells,
      totalLength: model.totalLength,
      layers,
      segments: model.segments,
    };
  }

  function step() {
    const n = elements.length;
    const even = k % 2 === 0;
    const start = even ? 1 : 0; // even interfaces: (2,3), (4,5), … → indices 1–2, 3–4
    const updated = new Set();
    for (let i = start; i + 1 < n; i += 2) {
      const L = elements[i];
      const R = elements[i + 1];
      const r = interactIH(L.I, L.H, L.m, R.I, R.H, R.m);
      L.I = r.I;
      L.H = r.H1;
      L.copied = false;
      R.I = r.I;
      R.H = r.H2;
      R.copied = false;
      updated.add(i);
      updated.add(i + 1);
    }
    for (let i = 0; i < n; i++) {
      if (!updated.has(i)) elements[i].copied = true;
    }
    k += 1;
    t += dt;
    return t;
  }

  /** Probe interface after element index `e` (between e and e+1). */
  function interfaceProbe(e) {
    if (e < 0 || e >= elements.length - 1) return null;
    const L = decorate(elements[e]);
    const R = decorate(elements[e + 1]);
    const r = interactIH(elements[e].I, elements[e].H, L.m, elements[e + 1].I, elements[e + 1].H, R.m);
    const starI = r.I;
    const starH1 = r.H1;
    const sigma = dt > 0 && S > 0 ? starI / (S * dt) : 0;
    const u = L.m > 0 ? starH1 / L.m : 0;
    return {
      L: { sigma: L.sigma, u: L.u, z: L.z, I: L.I, H: L.H },
      R: { sigma: R.sigma, u: R.u, z: R.z, I: R.I, H: R.H },
      star: { sigma, u, I: starI },
      x: L.x1,
      copiedL: L.copied,
      copiedR: R.copied,
    };
  }

  return {
    get t() {
      return t;
    },
    get dt() {
      return dt;
    },
    get k() {
      return k;
    },
    step,
    snapshot,
    interfaceProbe,
  };
}

export function energyEstimate(cells, S, dt) {
  let e = 0;
  for (const c of cells) {
    const z = c.z;
    if (c.m > 0) e += (c.H * c.H) / (2 * c.m);
    if (z > 0 && S > 0 && dt > 0) e += (c.I * c.I) / (2 * z * S * dt);
  }
  return e;
}
