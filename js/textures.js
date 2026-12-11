/**
 * textures.js
 *
 * Procedural texture generators for seashell surfaces.
 *
 * UV layout (from shellGenerator.js):
 *   u ∈ [0, 1]  around the generating curve (cross-section)
 *   v ∈ [0, 1]  along the helico-spiral (apex → aperture)
 *
 * In biological terms:
 *   - Constant-v lines = growth lines (aperture shape at a point in time)
 *   - Constant-u lines = spiral trajectories of individual mantle cells
 *
 * All generators return an HTMLCanvasElement that can be passed to
 * THREE.CanvasTexture.
 */

const SIZE = 512;

// ---------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------

function createCanvas(w = SIZE, h = SIZE) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function lerpColor(r1, g1, b1, r2, g2, b2, t) {
  return [
    Math.round(r1 + (r2 - r1) * t),
    Math.round(g1 + (g2 - g1) * t),
    Math.round(b1 + (b2 - b1) * t),
  ];
}

// ---------------------------------------------------------------
// UV Debug  – R = u, G = v, B = 0.5  (with annotation labels)
//
// With flipY=false on the CanvasTexture:
//   canvas row 0 (top)   → v = 0  (apex)
//   canvas row H  (bot)  → v = 1  (aperture)
//   canvas col 0 (left)  → u = 0
//   canvas col W  (right) → u = 1
// ---------------------------------------------------------------

export function uvDebug() {
  const c = createCanvas();
  const ctx = c.getContext("2d");
  const img = ctx.createImageData(SIZE, SIZE);
  const d = img.data;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = (y * SIZE + x) * 4;
      d[i]     = (x / SIZE) * 255;       // R = u
      d[i + 1] = (y / SIZE) * 255;       // G = v
      d[i + 2] = 128;                    // B = constant
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Annotate with labels so the user can verify orientation
  ctx.font = "bold 14px monospace";
  ctx.textBaseline = "top";

  const label = (text, x, y, align = "left") => {
    ctx.textAlign = align;
    ctx.strokeStyle = "black";
    ctx.lineWidth = 3;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = "white";
    ctx.fillText(text, x, y);
  };

  label("v=0 (apex)", 4, 4);
  label("u=0", 4, 22);
  label("u=1", SIZE - 4, 22, "right");
  label("v=1 (aperture)", 4, SIZE - 20);

  return c;
}

// ---------------------------------------------------------------
// Growth Lines  – horizontal bands (constant-v) mimicking growth
// ---------------------------------------------------------------

export function growthLines(count = 40) {
  const c = createCanvas();
  const ctx = c.getContext("2d");

  // Shell-like colors
  const bg = [245, 230, 210];       // cream
  const band1 = [160, 100, 60];     // warm brown
  const band2 = [120, 70, 40];      // darker brown
  const accent = [90, 50, 25];      // deep brown

  ctx.fillStyle = `rgb(${bg})`;
  ctx.fillRect(0, 0, SIZE, SIZE);

  // Draw irregular growth bands
  const bandH = SIZE / count;
  for (let i = 0; i < count; i++) {
    const y = i * bandH;
    const t = i / count;
    const col = (i % 3 === 0) ? accent : (i % 2 === 0) ? band1 : band2;
    const alpha = 0.3 + 0.5 * Math.abs(Math.sin(t * Math.PI * 3));
    const thickness = bandH * (0.2 + 0.6 * Math.random());

    ctx.fillStyle = `rgba(${col[0]}, ${col[1]}, ${col[2]}, ${alpha})`;
    ctx.fillRect(0, y, SIZE, thickness);
  }

  return c;
}

// ---------------------------------------------------------------
// Spiral Bands  – vertical stripes (constant-u) representing
//                 radial pigment lines from individual mantle cells
// ---------------------------------------------------------------

export function spiralBands(count = 24) {
  const c = createCanvas();
  const ctx = c.getContext("2d");

  const bg = [250, 240, 220];
  const stripe = [140, 80, 40];

  ctx.fillStyle = `rgb(${bg})`;
  ctx.fillRect(0, 0, SIZE, SIZE);

  const bandW = SIZE / count;
  for (let i = 0; i < count; i++) {
    const x = i * bandW;
    const alpha = (i % 2 === 0) ? 0.7 : 0.15;
    const w = bandW * (0.3 + 0.4 * ((i * 7 + 3) % 5) / 5); // pseudo-random width

    ctx.fillStyle = `rgba(${stripe[0]}, ${stripe[1]}, ${stripe[2]}, ${alpha})`;
    ctx.fillRect(x, 0, w, SIZE);
  }

  return c;
}

// ---------------------------------------------------------------
// Checkerboard  – classic debug / UV verification
// ---------------------------------------------------------------

export function checkerboard(cellsU = 16, cellsV = 16) {
  const c = createCanvas();
  const ctx = c.getContext("2d");

  const cw = SIZE / cellsU;
  const ch = SIZE / cellsV;

  for (let j = 0; j < cellsV; j++) {
    for (let i = 0; i < cellsU; i++) {
      ctx.fillStyle = (i + j) % 2 === 0 ? "#ffffff" : "#333333";
      ctx.fillRect(i * cw, j * ch, cw, ch);
    }
  }

  return c;
}

// ---------------------------------------------------------------
// Diagonal Lines (V-lines)  – oblique pattern typical of Oliva,
//   Conus, and other cone-shaped shells.  Mimics lines that
//   advance both along the growth direction and the spiral.
// ---------------------------------------------------------------

export function diagonalLines(count = 30, angle = 45) {
  const c = createCanvas();
  const ctx = c.getContext("2d");

  const bg = [250, 235, 210];
  const line = [130, 70, 35];

  ctx.fillStyle = `rgb(${bg})`;
  ctx.fillRect(0, 0, SIZE, SIZE);

  ctx.strokeStyle = `rgba(${line[0]}, ${line[1]}, ${line[2]}, 0.7)`;
  ctx.lineWidth = 3;

  const rad = (angle * Math.PI) / 180;
  const spacing = SIZE / count;
  const ext = SIZE * 2; // extend past canvas for diagonal coverage

  ctx.save();
  ctx.translate(SIZE / 2, SIZE / 2);
  ctx.rotate(rad);
  ctx.translate(-SIZE / 2, -SIZE / 2);

  for (let i = -count; i < count * 2; i++) {
    const y = i * spacing;
    ctx.beginPath();
    ctx.moveTo(-ext, y);
    ctx.lineTo(ext, y);
    ctx.stroke();
  }
  ctx.restore();

  return c;
}

// ---------------------------------------------------------------
// Triangular Waves  – zigzag / chevron pattern reminiscent of
//   Conus or tent-like shell pigmentation
// ---------------------------------------------------------------

export function triangularWaves(rows = 20, amplitude = 0.5) {
  const c = createCanvas();
  const ctx = c.getContext("2d");

  const bg = [255, 245, 230];
  const fg = [100, 55, 25];

  ctx.fillStyle = `rgb(${bg})`;
  ctx.fillRect(0, 0, SIZE, SIZE);

  const rowH = SIZE / rows;
  const amp = rowH * amplitude;

  ctx.strokeStyle = `rgba(${fg[0]}, ${fg[1]}, ${fg[2]}, 0.65)`;
  ctx.lineWidth = 2;

  for (let r = 0; r < rows; r++) {
    const baseY = r * rowH + rowH / 2;
    ctx.beginPath();
    const teeth = 12;
    for (let i = 0; i <= teeth * 2; i++) {
      const x = (i / (teeth * 2)) * SIZE;
      const y = baseY + (i % 2 === 0 ? -amp : amp);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  return c;
}

// ---------------------------------------------------------------
// Natural Shell  – layered bands + noise for a more organic look
// ---------------------------------------------------------------

export function naturalShell() {
  const c = createCanvas();
  const ctx = c.getContext("2d");

  // Base gradient (apex=light, aperture=darker)
  const grad = ctx.createLinearGradient(0, 0, 0, SIZE);
  grad.addColorStop(0, "#f5e6d0");
  grad.addColorStop(0.4, "#e8d0b0");
  grad.addColorStop(1, "#c8a882");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, SIZE, SIZE);

  // Irregular growth lines
  const img = ctx.getImageData(0, 0, SIZE, SIZE);
  const d = img.data;
  for (let y = 0; y < SIZE; y++) {
    // Pseudo-random band intensity based on row
    const band = Math.sin(y * 0.15) * 0.5
               + Math.sin(y * 0.37 + 1.3) * 0.3
               + Math.sin(y * 0.83 + 2.7) * 0.2;
    const darken = Math.max(0, band) * 50;

    for (let x = 0; x < SIZE; x++) {
      const i = (y * SIZE + x) * 4;
      // Add slight u-direction variation
      const uVar = Math.sin(x * 0.05 + y * 0.02) * 10;
      d[i]     = Math.max(0, d[i] - darken + uVar);
      d[i + 1] = Math.max(0, d[i + 1] - darken * 1.2 + uVar * 0.5);
      d[i + 2] = Math.max(0, d[i + 2] - darken * 1.4);
    }
  }
  ctx.putImageData(img, 0, 0);

  return c;
}

// ---------------------------------------------------------------
// Pigmentation (reaction-diffusion from Section 3 of the paper)
// ---------------------------------------------------------------

import {
  fig11Stripes,
  fig12Amoria,
  fig13Volutoconus,
  fig14OlivaRD,
  fig14OlivaCA,
  fig15ConusRD,
  fig15ConusCA,
} from "./pigmentation.js";

// ---------------------------------------------------------------
// Registry – maps type strings to generator functions
// ---------------------------------------------------------------

export const TEXTURE_TYPES = {
  // -- Procedural (simple) --
  "growth-lines":      { label: "Growth Lines",      fn: growthLines },
  "spiral-bands":      { label: "Spiral Bands",      fn: spiralBands },
  "diagonal-lines":    { label: "Diagonal Lines",    fn: diagonalLines },
  "triangular-waves":  { label: "Triangular Waves",  fn: triangularWaves },
  "natural":           { label: "Natural Shell",     fn: naturalShell },

  // -- Reaction-Diffusion (paper Sec. 3, Eq. 8 & 9) --
  "rd-stripes":        { label: "Stripes (Fig 11, RD)",          fn: fig11Stripes },
  "rd-amoria":         { label: "Amoria undulata (Fig 12, RD)",  fn: fig12Amoria },
  "rd-volutoconus":    { label: "Volutoconus (Fig 13, RD)",      fn: fig13Volutoconus },
  "rd-oliva":          { label: "Oliva porphyria (Fig 14, RD)",  fn: fig14OlivaRD },
  "rd-conus":          { label: "Conus marmoreus (Fig 15, RD)",  fn: fig15ConusRD },

  // -- Cellular Automata (Wolfram rules) --
  "ca-oliva":          { label: "Oliva porphyria (Rule 30)",     fn: fig14OlivaCA },
  "ca-conus":          { label: "Conus marmoreus (Rule 90)",     fn: fig15ConusCA },

  // -- Debug --
  "uv-debug":          { label: "UV Debug",          fn: uvDebug },
  "checker":           { label: "Checkerboard",      fn: checkerboard },
};
