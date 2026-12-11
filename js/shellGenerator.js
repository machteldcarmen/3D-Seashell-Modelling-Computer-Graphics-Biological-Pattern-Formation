/**
 * shellGenerator.js
 *
 * Ported from the Python seashells_generator package.
 * Implements the helico-spiral model from:
 *   "Modeling seashells" -- Fowler, Meinhardt, Prusinkiewicz (SIGGRAPH 92)
 *
 * Uses THREE.Vector3 / THREE.Matrix3 for math, and returns
 * THREE.BufferGeometry directly.
 *
 * UV layout:
 *   u ∈ [0, 1]  around the generating curve (cross-section)
 *   v ∈ [0, 1]  along the helico-spiral (apex → aperture)
 *
 * Each ring has (segments + 1) vertices so that the first and last
 * share the same 3-D position but have u = 0 and u = 1 respectively,
 * eliminating the texture seam that would appear with modular wrapping.
 */

import * as THREE from "three";

const EPS = 1e-12;
const TWO_PI = 2.0 * Math.PI;
const TAPER_STEPS = 5;

// ---------------------------------------------------------------
// Lambda conversion  (paper per-step → per-radian continuous)
// ---------------------------------------------------------------

/**
 * Convert a paper per-step lambda (at Δθ = 10°) to the per-radian
 * continuous rate used internally.
 */
export function lamFromPaper(lamStep) {
  return Math.pow(lamStep, 1.0 / (Math.PI / 18)); // 1 / radians(10)
}

// ---------------------------------------------------------------
// Auto-radius (3-D whorl-gap formula)
// ---------------------------------------------------------------

export function autoRadius(lam, r0, z0) {
  const g = Math.pow(lam, TWO_PI);
  if (g <= 1.0 + EPS) return 1.0;
  const A = Math.sqrt(r0 * r0 + z0 * z0);
  const rMin = (A * (g - 1.0)) / (g + 1.0);
  return Math.max(1.0, rMin * 1.5);
}

// ---------------------------------------------------------------
// Generating curve – analytical sampling (no Bezier needed)
// ---------------------------------------------------------------

/**
 * Sample a circle (or ellipse) centred at the origin.
 * Returns an array of THREE.Vector3 in the local (u, v, 0) plane.
 */
export function sampleCurve(n, a = 1.0, b = 1.0) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const angle = (TWO_PI * i) / n;
    pts.push(new THREE.Vector3(a * Math.cos(angle), b * Math.sin(angle), 0));
  }
  return pts;
}

// ---------------------------------------------------------------
// Frenet frame  (analytical – Paper Eq. 3)
// ---------------------------------------------------------------

function fallbackFrame(tangent) {
  const t = tangent.clone().normalize();
  const up =
    Math.abs(t.z) < 0.9
      ? new THREE.Vector3(0, 0, 1)
      : new THREE.Vector3(0, 1, 0);
  const binormal = new THREE.Vector3().crossVectors(t, up).normalize();
  const normal = new THREE.Vector3().crossVectors(binormal, t).normalize();
  return { tangent: t, normal, binormal };
}

export function computeFrenetFrame(lambdaR, lambdaZ, r0, z0, t) {
  const alpha = lambdaR > EPS ? Math.log(lambdaR) : 0;
  const beta = lambdaZ > EPS ? Math.log(lambdaZ) : 0;

  const r = r0 * Math.pow(lambdaR, t);
  const cosT = Math.cos(t);
  const sinT = Math.sin(t);
  const zFactor = z0 * Math.pow(lambdaZ, t);

  // H'(t)
  const dx = r * (alpha * cosT - sinT);
  const dy = r * (alpha * sinT + cosT);
  const dz = zFactor * beta;
  const hPrime = new THREE.Vector3(dx, dy, dz);
  if (hPrime.length() < EPS) return fallbackFrame(new THREE.Vector3(0, 0, 1));

  // H''(t)
  const a2m1 = alpha * alpha - 1;
  const twoA = 2 * alpha;
  const ddx = r * (a2m1 * cosT - twoA * sinT);
  const ddy = r * (a2m1 * sinT + twoA * cosT);
  const ddz = zFactor * beta * beta;
  const hDoublePrime = new THREE.Vector3(ddx, ddy, ddz);

  const tangent = hPrime.clone().normalize();
  const crossVal = new THREE.Vector3().crossVectors(tangent, hDoublePrime);
  if (crossVal.length() < EPS) return fallbackFrame(tangent);

  const binormal = crossVal.normalize();
  const normal = new THREE.Vector3().crossVectors(binormal, tangent).normalize();
  return { tangent, normal, binormal };
}

// ---------------------------------------------------------------
// Axis-aligned frame
// ---------------------------------------------------------------

export function axisAlignedFrame(t) {
  const cosT = Math.cos(t);
  const sinT = Math.sin(t);
  return {
    tangent: new THREE.Vector3(sinT, -cosT, 0),
    normal: new THREE.Vector3(cosT, sinT, 0),
    binormal: new THREE.Vector3(0, 0, 1),
  };
}

// ---------------------------------------------------------------
// Build a 3×3 rotation matrix from a frame
// ---------------------------------------------------------------

function basisMatrix(normal, binormal, tangent) {
  // Columns: normal, binormal, tangent
  const m = new THREE.Matrix3();
  m.set(
    normal.x, binormal.x, tangent.x,
    normal.y, binormal.y, tangent.y,
    normal.z, binormal.z, tangent.z
  );
  return m;
}

// ---------------------------------------------------------------
// Main entry point – generate shell BufferGeometry
// ---------------------------------------------------------------

/**
 * @typedef {Object} ShellParams
 * @property {number} lambdaStep - Paper per-step lambda (at 10°)
 * @property {number} z0
 * @property {number} turns - Number of full turns (t_max = turns * 2π)
 * @property {number} r0
 * @property {number} [semiA=1] - Radial semi-axis of cross-section
 * @property {number} [semiB=1] - Vertical semi-axis
 * @property {boolean} [autoSizeCurve=true]
 * @property {boolean} [useFrenet=true]
 * @property {number} [segments=64] - Points around the cross-section
 * @property {string} [shape='circle']
 * @property {number} [deltaT] - Override step size (radians)
 */

export function generateShellGeometry(p) {
  const lam = lamFromPaper(p.lambdaStep);
  const r0 = p.r0 ?? 1.0;
  const z0 = p.z0 ?? 0.0;
  const tMax = (p.turns ?? 4) * TWO_PI;
  const deltaT = p.deltaT ?? Math.PI / 18; // 10° default
  const segments = p.segments ?? 64;
  const useFrenet = p.useFrenet ?? true;
  const curveScale = lam; // cross-section grows at spiral rate

  // --- determine cross-section size ---
  let a, b;
  if (p.autoSizeCurve !== false) {
    const R = autoRadius(lam, r0, z0);
    a = p.shape === "ellipse" ? (p.semiA ?? 1) * R : R;
    b = p.shape === "ellipse" ? (p.semiB ?? 1) * R : R;
  } else {
    a = p.semiA ?? 1;
    b = p.semiB ?? 1;
  }

  // --- generate spiral points ---
  const spiralPoints = [];
  const rStep = Math.pow(lam, deltaT);
  const zStep = Math.pow(lam, deltaT);
  let t = 0,
    theta = 0,
    rr = r0,
    zz = z0;
  while (t <= tMax + 1e-9) {
    spiralPoints.push(
      new THREE.Vector3(rr * Math.cos(theta), rr * Math.sin(theta), zz)
    );
    t += deltaT;
    theta += deltaT;
    rr *= rStep;
    zz *= zStep;
  }
  const numRings = spiralPoints.length;
  if (numRings < 2) return new THREE.BufferGeometry();

  // --- sample generating curve ---
  const baseCurve = sampleCurve(segments, a, b);
  // ringSize = segments + 1: the extra vertex duplicates position[0]
  // but carries u = 1.0, closing the UV seam without a wrap-around jump.
  const ringSize = segments + 1;

  // --- allocate typed arrays ---
  // vertex 0 = apex, then numRings * ringSize ring verts, then 1 aperture centroid
  const totalVerts = 1 + numRings * ringSize + 1;
  const positions = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);

  // --- helper to write a vertex ---
  let vi = 0;
  function pushVert(x, y, z, u, v) {
    const i3 = vi * 3;
    positions[i3] = x;
    positions[i3 + 1] = y;
    positions[i3 + 2] = z;
    uvs[vi * 2] = u;
    uvs[vi * 2 + 1] = v;
    vi++;
  }

  // --- vertex 0: apex ---
  const ap = spiralPoints[0];
  pushVert(ap.x, ap.y, ap.z, 0.5, 0);

  // --- ring vertices ---
  const _local = new THREE.Vector3();
  const _rotated = new THREE.Vector3();

  for (let ri = 0; ri < numRings; ri++) {
    const sp = spiralPoints[ri];
    const tVal = ri * deltaT;

    let frame;
    if (useFrenet) {
      frame = computeFrenetFrame(lam, lam, r0, z0, tVal);
    } else {
      frame = axisAlignedFrame(tVal);
    }
    const mat = basisMatrix(frame.normal, frame.binormal, frame.tangent);

    let scale = Math.pow(curveScale, tVal);
    // apex taper
    const taper = Math.min(1.0, (ri + 1) / TAPER_STEPS);
    scale *= taper;

    const vParam = numRings > 1 ? ri / (numRings - 1) : 0;

    for (let si = 0; si <= segments; si++) {
      const cp = baseCurve[si % segments]; // wrap position for duplicate
      _local.set(cp.x * scale, cp.y * scale, cp.z * scale);
      _rotated.copy(_local).applyMatrix3(mat);

      pushVert(
        sp.x + _rotated.x,
        sp.y + _rotated.y,
        sp.z + _rotated.z,
        si / segments,  // u: 0 to 1 inclusive
        vParam
      );
    }
  }

  // --- aperture centroid vertex ---
  const lastStart = 1 + (numRings - 1) * ringSize;
  let cx = 0, cy = 0, cz = 0;
  for (let si = 0; si < segments; si++) { // unique positions only
    const idx3 = (lastStart + si) * 3;
    cx += positions[idx3];
    cy += positions[idx3 + 1];
    cz += positions[idx3 + 2];
  }
  cx /= segments;
  cy /= segments;
  cz /= segments;
  const apertureIdx = vi;
  pushVert(cx, cy, cz, 0.5, 1);

  // --- build index buffer ---
  // apex fan: segments triangles
  // body quads: (numRings-1) * segments * 2 triangles
  // aperture fan: segments triangles
  const numTris =
    segments + (numRings - 1) * segments * 2 + segments;
  const indices = new Uint32Array(numTris * 3);
  let ii = 0;

  // apex fan
  for (let si = 0; si < segments; si++) {
    const j0 = 1 + si;
    const j1 = 1 + si + 1; // no modulo needed – duplicate vertex at end
    indices[ii++] = 0;
    indices[ii++] = j0;
    indices[ii++] = j1;
  }

  // body quads (2 triangles each)
  for (let ri = 0; ri < numRings - 1; ri++) {
    for (let si = 0; si < segments; si++) {
      const i0 = 1 + ri * ringSize + si;
      const i1 = 1 + ri * ringSize + si + 1;       // no modulo
      const i2 = 1 + (ri + 1) * ringSize + si;
      const i3 = 1 + (ri + 1) * ringSize + si + 1; // no modulo
      // triangle 1
      indices[ii++] = i0;
      indices[ii++] = i1;
      indices[ii++] = i3;
      // triangle 2
      indices[ii++] = i0;
      indices[ii++] = i3;
      indices[ii++] = i2;
    }
  }

  // aperture fan (reversed winding)
  for (let si = 0; si < segments; si++) {
    const j0 = lastStart + si;
    const j1 = lastStart + si + 1; // no modulo
    indices[ii++] = apertureIdx;
    indices[ii++] = j1;
    indices[ii++] = j0;
  }

  // --- assemble BufferGeometry ---
  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geom.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geom.setIndex(new THREE.BufferAttribute(indices, 1));
  geom.computeVertexNormals();

  // --- verify & fix normals (same logic as Python) ---
  _verifyNormals(geom, spiralPoints, ringSize);

  return geom;
}

// ---------------------------------------------------------------
// Normal verification / fix
// ---------------------------------------------------------------

function _verifyNormals(geom, spiralPoints, ringSize) {
  const numRings = spiralPoints.length;
  const mid = Math.floor(numRings / 2);
  const ringStart = 1 + mid * ringSize;
  const ringEnd = ringStart + ringSize;

  const posArr = geom.getAttribute("position").array;
  const normArr = geom.getAttribute("normal").array;
  const totalVerts = posArr.length / 3;
  if (ringEnd >= totalVerts) return;

  // find outermost vertex in mid ring
  let bestIdx = ringStart;
  let bestR2 = -1;
  for (let idx = ringStart; idx < ringEnd; idx++) {
    const px = posArr[idx * 3];
    const py = posArr[idx * 3 + 1];
    const r2 = px * px + py * py;
    if (r2 > bestR2) {
      bestR2 = r2;
      bestIdx = idx;
    }
  }

  const vx = posArr[bestIdx * 3];
  const vy = posArr[bestIdx * 3 + 1];
  const len = Math.sqrt(vx * vx + vy * vy);
  if (len < EPS) return;

  const nx = normArr[bestIdx * 3];
  const ny = normArr[bestIdx * 3 + 1];
  if (vx * nx + vy * ny < 0) {
    // flip index winding
    const indexArr = geom.index.array;
    for (let i = 0; i < indexArr.length; i += 3) {
      const tmp = indexArr[i + 1];
      indexArr[i + 1] = indexArr[i + 2];
      indexArr[i + 2] = tmp;
    }
    geom.index.needsUpdate = true;
    geom.computeVertexNormals();
  }
}
