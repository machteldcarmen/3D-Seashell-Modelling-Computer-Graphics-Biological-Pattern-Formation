/**
 * pigmentation.js
 *
 * Pigmentation pattern generators from Section 3 of:
 *   "Modeling seashells" -- Fowler, Meinhardt, Prusinkiewicz (SIGGRAPH 92)
 *
 * Three pattern mechanisms are implemented:
 *
 *  1) Activator-Substrate  (Eq. 8)  -- Figs 11, 12, 13
 *     ∂a/∂t = s·(ρ·a²/(1+κ·a²) + ρ₀) − μ·a + Da·∂²a/∂x²
 *     ∂s/∂t = σ(x) − s·(ρ·a²/(1+κ·a²) + ρ₀) − ν·s + Ds·∂²s/∂x²
 *
 *  2) Activator-Inhibitor with hormone  (Eq. 9)  -- Figs 14, 15
 *     ∂a/∂t = ρ/(h+h₀)·(a²/(1+κa²) + ρ₀) − μ·a + Da·∂²a/∂x²
 *     ∂h/∂t = ρ' + ν·a²/(1+κa²) − h/c + Dh·∂²h/∂x²
 *     dc/dt = γ·⟨a⟩ − ε·c
 *
 *  3) Cellular Automaton  (Rule 30, etc.)  -- Oliva/Conus patterns
 *     1D elementary CA (Wolfram numbering) with periodic boundary.
 *     Rule 30 reliably reproduces the Oliva porphyria pattern;
 *     Rule 90 produces Conus-like triangular tent patterns.
 *
 * UV mapping (with flipY=false on the CanvasTexture):
 *   canvas column (x)  →  u  =  spatial position along the growing edge
 *   canvas row    (y)  →  v  =  time (row 0 = apex/earliest, bottom = aperture)
 */

// ===================================================================
//  1) Activator-Substrate model  (Eq. 8)
// ===================================================================

/**
 * Run the activator-substrate simulation.
 *
 * @param {Object} p      - Parameters (see presets below)
 * @param {number} cells  - Number of spatial cells
 * @param {number} steps  - Time rows to record (output rows)
 * @returns {Float32Array} Flattened [steps × cells] activator map
 */
export function simulateActivatorSubstrate(p, cells, steps) {
  const Dmax = Math.max(p.Da, p.Ds, 1e-8);
  const dt = Math.min(1.0, 0.4 / (2 * Dmax));
  const noise = p.rhoNoise ?? 0.025;
  const burnIn = p.burnIn ?? 100;
  const subSteps = p.subSteps ?? 4;

  // Per-cell ρ with fixed random fluctuation (breaks symmetry)
  const rhoCell = new Float64Array(cells);
  for (let i = 0; i < cells; i++) {
    rhoCell[i] = p.rho * (1.0 + noise * (Math.random() * 2 - 1));
  }

  // Initial conditions
  let a = new Float64Array(cells);
  let s = new Float64Array(cells);
  const s0init = (p.sigmaFn(0, cells)) / (p.rho0 + Math.max(p.nu, 0.001));
  for (let i = 0; i < cells; i++) {
    a[i] = 0.001 * Math.random();
    s[i] = Math.max(0.1, s0init);
  }

  const out = new Float32Array(steps * cells);
  const totalRows = burnIn + steps;

  for (let row = 0; row < totalRows; row++) {
    if (row >= burnIn) {
      const outRow = row - burnIn;
      for (let i = 0; i < cells; i++) {
        out[outRow * cells + i] = a[i];
      }
    }

    for (let sub = 0; sub < subSteps; sub++) {
      const aNew = new Float64Array(cells);
      const sNew = new Float64Array(cells);

      for (let i = 0; i < cells; i++) {
        const im = (i - 1 + cells) % cells;
        const ip = (i + 1) % cells;

        const aa = a[i] * a[i];
        const autocat = rhoCell[i] * aa / (1 + p.kappa * aa) + p.rho0;
        const sigma_i = p.sigmaFn(i, cells);

        const da = s[i] * autocat
                 - p.mu * a[i]
                 + p.Da * (a[im] - 2 * a[i] + a[ip]);

        const ds = sigma_i
                 - s[i] * autocat
                 - p.nu * s[i]
                 + p.Ds * (s[im] - 2 * s[i] + s[ip]);

        aNew[i] = Math.max(0, a[i] + dt * da);
        sNew[i] = Math.max(0, s[i] + dt * ds);
      }

      a = aNew;
      s = sNew;
    }
  }

  return out;
}

// ===================================================================
//  2) Activator-Inhibitor model with hormone  (Eq. 9)
// ===================================================================

/**
 * Run the activator-inhibitor simulation with global hormone modulation.
 *
 * Paper Eq. 9:
 *   ∂a/∂t = ρ/(h+h₀) · (a²/(1+κa²) + ρ₀) − μ·a + Da·∂²a/∂x²
 *   ∂h/∂t = ρ' + ν·a²/(1+κa²) − h/c + Dh·∂²h/∂x²
 *   dc/dt = γ·⟨a⟩ − ε·c
 *
 * The hormone c monitors the total activator. Small ⟨a⟩ → small c
 * → fast inhibitor decay (h/c is large) → activator can break through
 * → new traveling waves form.
 *
 * @param {Object} p      - Parameters
 * @param {number} cells  - Spatial resolution
 * @param {number} steps  - Time steps to record
 * @returns {Float32Array} Flattened [steps × cells] activator map
 */
export function simulateActivatorInhibitor(p, cells, steps) {
  const Da = p.Da;
  const Dh = p.Dh ?? 0;
  const Dmax = Math.max(Da, Dh, 1e-8);
  const dt = Math.min(1.0, 0.4 / (2 * Dmax));
  const noise = p.rhoNoise ?? 0.025;
  const burnIn = p.burnIn ?? 200;
  const subSteps = p.subSteps ?? 4;
  const h0 = p.h0 ?? 0.1;

  // Per-cell ρ with random fluctuation
  const rhoCell = new Float64Array(cells);
  for (let i = 0; i < cells; i++) {
    rhoCell[i] = p.rho * (1.0 + noise * (Math.random() * 2 - 1));
  }

  let a = new Float64Array(cells);
  let h = new Float64Array(cells);
  let c = p.c0 ?? 1.0;

  for (let i = 0; i < cells; i++) {
    a[i] = 0.01 * Math.random();
    h[i] = h0;
  }

  const out = new Float32Array(steps * cells);
  const totalRows = burnIn + steps;

  for (let row = 0; row < totalRows; row++) {
    if (row >= burnIn) {
      const outRow = row - burnIn;
      for (let i = 0; i < cells; i++) {
        out[outRow * cells + i] = a[i];
      }
    }

    for (let sub = 0; sub < subSteps; sub++) {
      const aNew = new Float64Array(cells);
      const hNew = new Float64Array(cells);

      for (let i = 0; i < cells; i++) {
        const im = (i - 1 + cells) % cells;
        const ip = (i + 1) % cells;

        const aa = a[i] * a[i];
        const sat = aa / (1 + p.kappa * aa);

        // Paper Eq. 9, line 1:
        // ∂a/∂t = ρ/(h + h₀) · (a²/(1+κa²) + ρ₀) − μ·a + Da·∇²a
        const da = rhoCell[i] / (h[i] + h0) * (sat + p.rho0)
                 - p.mu * a[i]
                 + Da * (a[im] - 2 * a[i] + a[ip]);

        // Paper Eq. 9, line 2:
        // ∂h/∂t = ρ' + ν·a²/(1+κa²) − h/c + Dh·∇²h
        const cSafe = Math.max(c, 0.001);
        const dh = p.rhoPrime + p.nu * sat
                 - h[i] / cSafe
                 + Dh * (h[im] - 2 * h[i] + h[ip]);

        aNew[i] = Math.max(0, a[i] + dt * da);
        hNew[i] = Math.max(0, h[i] + dt * dh);
      }

      // Paper Eq. 9, line 3:
      // dc/dt = γ · ⟨a⟩ − ε · c
      let avgA = 0;
      for (let i = 0; i < cells; i++) avgA += aNew[i];
      avgA /= cells;
      c = Math.max(0.001, c + dt * (p.gamma * avgA - p.epsilon * c));

      a = aNew;
      h = hNew;
    }
  }

  return out;
}

// ===================================================================
//  3) Cellular Automaton  (elementary 1D CA, Wolfram numbering)
// ===================================================================

/**
 * Run a 1D elementary cellular automaton.
 *
 * Rule 30 produces chaotic, Oliva-like diagonal wave patterns.
 * Rule 90 produces Sierpinski-triangle / Conus-like tent patterns.
 *
 * @param {number} rule     - Wolfram rule number (0-255)
 * @param {number} cells    - Spatial cells
 * @param {number} steps    - Time steps (rows in output)
 * @param {number} [density=0.3] - Initial random density
 * @returns {Uint8Array} Flattened [steps × cells] binary (0 or 1)
 */
export function simulateCA(rule, cells, steps, density = 0.3) {
  const out = new Uint8Array(steps * cells);

  // Initial conditions: random binary
  let state = new Uint8Array(cells);
  for (let i = 0; i < cells; i++) {
    state[i] = Math.random() < density ? 1 : 0;
  }

  for (let row = 0; row < steps; row++) {
    // Record
    for (let i = 0; i < cells; i++) {
      out[row * cells + i] = state[i];
    }

    // Update (periodic boundary)
    const next = new Uint8Array(cells);
    for (let i = 0; i < cells; i++) {
      const left   = state[(i - 1 + cells) % cells];
      const center = state[i];
      const right  = state[(i + 1) % cells];
      const idx = (left << 2) | (center << 1) | right;
      next[i] = (rule >> idx) & 1;
    }
    state = next;
  }

  return out;
}

// ===================================================================
//  Parameter presets  (EXACT from paper)
// ===================================================================

/**
 * Figure 11 -- Parallel stripes (activator-substrate, Turing instability)
 *
 * Paper: ρ=0.01 ± 2.5%, ρ₀=0.001, μ=0.01, Da=0.002, σ=0.015,
 *        κ=0, ν=0, Ds=0.4
 */
export const PARAMS_FIG11 = {
  model: "activator-substrate",
  rho: 0.01,
  rho0: 0.001,
  mu: 0.01,
  Da: 0.002,
  Ds: 0.4,
  nu: 0,
  kappa: 0,
  sigmaFn: () => 0.015,
  subSteps: 4,
  burnIn: 150,
  cells: 100,
  steps: 400,
};

/**
 * Figure 12 -- Amoria undulata (undulating wavy lines)
 *
 * Paper: ρ=0.1 ± 2.5%, ρ₀=0.005, μ=0.1, Da=0.004,
 *        σ_max=0.012 (sinusoidal), κ=0, Ds=0.0, ν=1
 *
 * Ds=0 makes the substrate local (refractory mechanism).
 * ν=1 causes substrate decay → temporal oscillations.
 * Spatially varying σ creates waves of different frequencies.
 */
export const PARAMS_FIG12 = {
  model: "activator-substrate",
  rho: 0.1,
  rho0: 0.005,
  mu: 0.1,
  Da: 0.004,
  Ds: 0.0,
  nu: 1,
  kappa: 0,
  sigmaFn: (i, N) => {
    const periods = 5;
    return 0.012 * (0.3 + 0.7 * Math.sin(2 * Math.PI * periods * i / N));
  },
  subSteps: 4,
  burnIn: 150,
  cells: 120,
  steps: 400,
};

/**
 * Figure 13 -- Volutoconus bednalli (permanent stripes + oscillation)
 *
 * Paper: ρ=0.1 ± 2.5%, ρ₀=0.0025, μ=0.1, Da=0.01,
 *        σ_max=0.11 (sinusoidal), κ=0.002, Ds=0.05, ν=0.5
 *
 * σ(x) periodically exceeds μ → permanently active stripes.
 */
export const PARAMS_FIG13 = {
  model: "activator-substrate",
  rho: 0.1,
  rho0: 0.0025,
  mu: 0.1,
  Da: 0.01,
  Ds: 0.05,
  nu: 0.5,
  kappa: 0.002,
  sigmaFn: (i, N) => {
    const periods = 6;
    const x = 2 * Math.PI * periods * i / N;
    return 0.11 * (0.3 + 0.7 * Math.pow(Math.max(0, Math.sin(x)), 2));
  },
  subSteps: 4,
  burnIn: 150,
  cells: 120,
  steps: 400,
};

/**
 * Figure 14 -- Oliva porphyria (oblique traveling waves)
 *
 * Paper Eq. 9: ρ=0.1 ± 2.5%, ρ₀=0.0001, μ=0.1, Da=0.015,
 *              κ=0.0002, ν=0.014, Dh=0.0, ρ'=0.1,
 *              γ=0.1, h₀=0.1, ε=0.25
 *
 * Traveling waves propagate along the growing edge. Collisions → "<".
 * Branching creates new waves. Global hormone regulates wave count.
 */
export const PARAMS_FIG14 = {
  model: "activator-inhibitor",
  rho: 0.1,
  rho0: 0.0001,
  mu: 0.1,
  Da: 0.015,
  kappa: 0.0002,
  rhoPrime: 0.1,   // ρ'
  nu: 0.014,        // ν (activator-dependent inhibitor production)
  Dh: 0.0,
  h0: 0.1,          // h₀
  gamma: 0.1,       // γ
  epsilon: 0.25,     // ε
  c0: 1.0,           // initial hormone
  subSteps: 6,
  burnIn: 300,
  cells: 150,
  steps: 600,
};

/**
 * Figure 15 -- Conus marmoreus (triangular tent patterns)
 *
 * Paper: "The model of Conus marmoreus is similar to that of Oliva."
 * Uses a different regulation mechanism (RD instead of hormone).
 * Parameters not listed; these are tuned to produce tent-like patterns.
 */
export const PARAMS_FIG15 = {
  model: "activator-inhibitor",
  rho: 0.08,
  rho0: 0.0002,
  mu: 0.08,
  Da: 0.01,
  kappa: 0.0004,
  rhoPrime: 0.08,
  nu: 0.01,
  Dh: 0.0,
  h0: 0.15,
  gamma: 0.08,
  epsilon: 0.2,
  c0: 1.0,
  subSteps: 6,
  burnIn: 300,
  cells: 150,
  steps: 600,
};

// ===================================================================
//  Canvas texture generation
// ===================================================================

const PALETTES = {
  stripes:      { bg: [250, 240, 220], fg: [100, 55, 20]  },
  amoria:       { bg: [250, 235, 215], fg: [160, 80, 30]  },
  volutoconus:  { bg: [255, 245, 225], fg: [120, 60, 25]  },
  oliva:        { bg: [220, 200, 165], fg: [70, 40, 15]   },
  conus:        { bg: [255, 250, 240], fg: [30, 15, 5]    },
};

/**
 * Generate a canvas texture from a reaction-diffusion simulation.
 *
 * @param {Object}  params  - Model parameter preset
 * @param {string}  palette - Key into PALETTES
 * @param {number}  [size=512] - Output texture size (square)
 * @returns {HTMLCanvasElement}
 */
export function generateRDTexture(params, palette, size = 512) {
  const cells = params.cells ?? 100;
  const steps = params.steps ?? 400;

  let data;
  if (params.model === "activator-substrate") {
    data = simulateActivatorSubstrate(params, cells, steps);
  } else {
    data = simulateActivatorInhibitor(params, cells, steps);
  }

  // Auto-normalise: robust percentiles
  const sorted = Float32Array.from(data).sort();
  const lo = sorted[Math.floor(sorted.length * 0.01)];
  const hi = sorted[Math.floor(sorted.length * 0.995)];
  const range = hi - lo || 1;

  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(size, size);
  const d = img.data;

  const pal = PALETTES[palette] ?? PALETTES.stripes;
  const [br, bgc, bb] = pal.bg;
  const [fr, fgc, fb] = pal.fg;

  for (let py = 0; py < size; py++) {
    const row = Math.min(Math.floor(py / size * steps), steps - 1);
    for (let px = 0; px < size; px++) {
      const col = Math.min(Math.floor(px / size * cells), cells - 1);
      const raw = (data[row * cells + col] - lo) / range;
      const t = Math.max(0, Math.min(1, raw));
      // Sigmoid for crisper bands
      const sig = 1 / (1 + Math.exp(-10 * (t - 0.4)));

      const pxIdx = (py * size + px) * 4;
      d[pxIdx]     = Math.round(br + (fr - br) * sig);
      d[pxIdx + 1] = Math.round(bgc + (fgc - bgc) * sig);
      d[pxIdx + 2] = Math.round(bb + (fb - bb) * sig);
      d[pxIdx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas;
}

/**
 * Generate a canvas texture from a cellular automaton simulation.
 *
 * @param {number} rule    - Wolfram rule number (0-255)
 * @param {string} palette - Key into PALETTES
 * @param {number} [size=512]
 * @param {number} [density=0.3] - Initial random density
 * @returns {HTMLCanvasElement}
 */
export function generateCATexture(rule, palette, size = 512, density = 0.3) {
  const cells = 200;
  const steps = 600;

  const data = simulateCA(rule, cells, steps, density);

  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(size, size);
  const d = img.data;

  const pal = PALETTES[palette] ?? PALETTES.stripes;
  const [br, bgc, bb] = pal.bg;
  const [fr, fgc, fb] = pal.fg;

  for (let py = 0; py < size; py++) {
    const row = Math.min(Math.floor(py / size * steps), steps - 1);
    for (let px = 0; px < size; px++) {
      const col = Math.min(Math.floor(px / size * cells), cells - 1);
      const val = data[row * cells + col];

      const pxIdx = (py * size + px) * 4;
      d[pxIdx]     = val ? fr : br;
      d[pxIdx + 1] = val ? fgc : bgc;
      d[pxIdx + 2] = val ? fb : bb;
      d[pxIdx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas;
}

// ===================================================================
//  Convenience generators (exported for textures.js)
// ===================================================================

// Reaction-diffusion (paper models)
export function fig11Stripes()     { return generateRDTexture(PARAMS_FIG11,    "stripes"); }
export function fig12Amoria()      { return generateRDTexture(PARAMS_FIG12,    "amoria"); }
export function fig13Volutoconus() { return generateRDTexture(PARAMS_FIG13,    "volutoconus"); }
export function fig14OlivaRD()     { return generateRDTexture(PARAMS_FIG14,    "oliva"); }
export function fig15ConusRD()     { return generateRDTexture(PARAMS_FIG15,    "conus"); }

// Cellular automaton patterns
export function fig14OlivaCA()     { return generateCATexture(30,  "oliva", 512, 0.3); }
export function fig15ConusCA()     { return generateCATexture(90,  "conus", 512, 0.2); }
