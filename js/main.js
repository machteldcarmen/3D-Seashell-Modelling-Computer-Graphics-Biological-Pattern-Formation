/**
 * main.js
 *
 * Three.js scene setup, render loop, and mesh update orchestration.
 */

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { generateShellGeometry } from "./shellGenerator.js";
import { TEXTURE_TYPES } from "./textures.js";
import { initUI } from "./ui.js";

// ---------------------------------------------------------------
// Scene, camera, renderer
// ---------------------------------------------------------------

const canvas = document.getElementById("viewport");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setClearColor(0x1a1a2e);

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 10000);
camera.position.set(30, 30, 30);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 1;
controls.maxDistance = 5000;

// ---------------------------------------------------------------
// Lighting
// ---------------------------------------------------------------

const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
scene.add(ambientLight);

const dirLight1 = new THREE.DirectionalLight(0xffffff, 0.9);
dirLight1.position.set(5, 10, 7);
scene.add(dirLight1);

const dirLight2 = new THREE.DirectionalLight(0x8888cc, 0.4);
dirLight2.position.set(-5, -3, -5);
scene.add(dirLight2);

// ---------------------------------------------------------------
// Shell mesh (shared across updates)
// ---------------------------------------------------------------

let shellMesh = null;
let wireframeMesh = null;

const shellMaterial = new THREE.MeshStandardMaterial({
  color: 0xd4956a,
  roughness: 0.55,
  metalness: 0.05,
  side: THREE.DoubleSide,
});

const wireframeMaterial = new THREE.MeshBasicMaterial({
  color: 0x000000,
  wireframe: true,
  transparent: true,
  opacity: 0.15,
});

// ---------------------------------------------------------------
// Texture state
// ---------------------------------------------------------------

let _userColor = 0xd4956a;      // current solid color chosen by user
let _activeTexture = null;       // currently applied THREE.Texture (or null)
let _textureType = "none";       // "none" | "image" | key from TEXTURE_TYPES
let _repeatU = 1;
let _repeatV = 1;

// ---------------------------------------------------------------
// Texture preview
// ---------------------------------------------------------------

const _previewCanvas = document.getElementById("texPreview");
const _previewWrapper = document.getElementById("texPreviewWrapper");
const _previewSaveLink = document.getElementById("texPreviewSave");

/** Draw the texture source into the small preview canvas. */
function _updatePreview(tex) {
  if (!_previewCanvas || !_previewWrapper) return;

  if (!tex || !tex.image) {
    _previewWrapper.style.display = "none";
    return;
  }

  _previewWrapper.style.display = "block";
  const ctx = _previewCanvas.getContext("2d");
  const w = _previewCanvas.width;
  const h = _previewCanvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(tex.image, 0, 0, w, h);

  // Update the "Save" download link
  if (_previewSaveLink) {
    try {
      const src = tex.image;
      if (src instanceof HTMLCanvasElement) {
        _previewSaveLink.href = src.toDataURL("image/png");
      } else if (src.src) {
        _previewSaveLink.href = src.src;
      }
    } catch (_e) { /* cross-origin or other error – ignore */ }
  }
}

// Click preview → open full-size texture in a new tab
if (_previewCanvas) {
  _previewCanvas.addEventListener("click", () => {
    if (!_activeTexture || !_activeTexture.image) return;
    const source = _activeTexture.image;
    let dataUrl;
    try {
      if (source instanceof HTMLCanvasElement) {
        dataUrl = source.toDataURL("image/png");
      } else if (source.src) {
        dataUrl = source.src;
      }
    } catch (_e) { return; }
    if (!dataUrl) return;

    const w = window.open("", "_blank");
    if (w) {
      w.document.title = "Texture Preview";
      w.document.body.style.cssText =
        "margin:0;background:#1a1a2e;display:flex;align-items:center;justify-content:center;min-height:100vh";
      const img = w.document.createElement("img");
      img.src = dataUrl;
      img.style.cssText = "max-width:100%;max-height:100vh;image-rendering:pixelated";
      w.document.body.appendChild(img);
    }
  });
}

/**
 * Apply or remove a texture from the shell material.
 * When a texture is active, the base color is set to white so the texture
 * colours appear faithfully; when removed, the user's chosen colour returns.
 */
function _applyTexture(tex) {
  if (_activeTexture && _activeTexture !== tex) {
    _activeTexture.dispose();
  }
  _activeTexture = tex;

  if (tex) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(_repeatU, _repeatV);
    tex.needsUpdate = true;

    shellMaterial.map = tex;
    shellMaterial.color.set(0xffffff);
  } else {
    shellMaterial.map = null;
    shellMaterial.color.set(_userColor);
  }
  shellMaterial.needsUpdate = true;

  // Update the small texture preview panel
  _updatePreview(tex);
}

// ---------------------------------------------------------------
// Scene API (passed to ui.js)
// ---------------------------------------------------------------

/**
 * Regenerate the shell mesh from the given parameters.
 * Returns { vertices, faces, timeMs } stats.
 */
function updateShell(params) {
  const t0 = performance.now();
  const geom = generateShellGeometry(params);
  const timeMs = performance.now() - t0;

  // Remove old meshes (they share geometry, dispose once)
  if (shellMesh) {
    const oldGeom = shellMesh.geometry;
    scene.remove(shellMesh);
    if (wireframeMesh) scene.remove(wireframeMesh);
    oldGeom.dispose();
  }

  shellMesh = new THREE.Mesh(geom, shellMaterial);
  scene.add(shellMesh);

  wireframeMesh = new THREE.Mesh(geom, wireframeMaterial);
  wireframeMesh.visible =
    document.getElementById("wireframe")?.checked ?? false;
  scene.add(wireframeMesh);

  const verts = geom.getAttribute("position").count;
  const faces = geom.index ? geom.index.count / 3 : 0;

  return { vertices: verts, faces, timeMs };
}

/**
 * Fit camera to the shell bounding box.
 */
function fitCamera() {
  if (!shellMesh) return;
  const box = new THREE.Box3().setFromObject(shellMesh);
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z);
  const dist = maxDim * 1.6;

  controls.target.copy(center);
  camera.position.copy(center).add(
    new THREE.Vector3(dist * 0.6, dist * 0.5, dist * 0.7)
  );
  camera.near = Math.max(0.01, maxDim * 0.01);
  camera.far = Math.max(100, maxDim * 100);
  camera.updateProjectionMatrix();
  controls.update();
}

/**
 * Update shell color.
 */
function setColor(hex) {
  _userColor = hex;
  // Only apply to material if no texture is active
  if (!_activeTexture) {
    shellMaterial.color.set(hex);
  }
}

/**
 * Toggle wireframe overlay.
 */
function setWireframe(on) {
  if (wireframeMesh) wireframeMesh.visible = on;
}

/**
 * Set the active texture type.
 * @param {"none"|"image"|string} type  - key from TEXTURE_TYPES or special values
 * @param {HTMLImageElement} [imageEl]  - required when type === "image"
 */
function setTexture(type, imageEl) {
  _textureType = type;

  if (type === "none") {
    _applyTexture(null);
    return;
  }

  if (type === "image" && imageEl) {
    const tex = new THREE.Texture(imageEl);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    _applyTexture(tex);
    return;
  }

  const entry = TEXTURE_TYPES[type];
  if (entry) {
    // For simulation-based textures, show brief status and defer
    const isSim = type.startsWith("rd-") || type.startsWith("ca-");
    const statsEl = document.getElementById("stats");
    if (isSim && statsEl) {
      statsEl.innerHTML += "<br>Computing pattern…";
    }

    // Use requestAnimationFrame to let the UI update before simulation
    requestAnimationFrame(() => {
      const t0 = performance.now();
      const cvs = entry.fn();
      const ms = performance.now() - t0;

      const tex = new THREE.CanvasTexture(cvs);
      // Canvas textures must use flipY=false so that canvas row 0 (top)
      // maps to UV v=0 (apex) and canvas bottom maps to UV v=1 (aperture).
      // The default flipY=true would invert this mapping.
      tex.flipY = false;
      tex.colorSpace = THREE.SRGBColorSpace;
      _applyTexture(tex);

      if (isSim && statsEl) {
        statsEl.innerHTML = statsEl.innerHTML.replace(
          "Computing pattern…",
          `Pattern: ${ms.toFixed(0)} ms`
        );
      }
    });
    return;
  }

  // Unknown type – clear
  _applyTexture(null);
}

/**
 * Set texture repeat values.
 */
function setTextureRepeat(u, v) {
  _repeatU = u;
  _repeatV = v;
  if (_activeTexture) {
    _activeTexture.repeat.set(u, v);
    _activeTexture.needsUpdate = true;
  }
}

// ---------------------------------------------------------------
// Resize handling
// ---------------------------------------------------------------

function onResize() {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (canvas.width !== w || canvas.height !== h) {
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
}

// ---------------------------------------------------------------
// Render loop
// ---------------------------------------------------------------

function animate() {
  requestAnimationFrame(animate);
  onResize();
  controls.update();
  renderer.render(scene, camera);
}

// ---------------------------------------------------------------
// Boot
// ---------------------------------------------------------------

initUI({
  updateShell,
  fitCamera,
  setColor,
  setWireframe,
  setTexture,
  setTextureRepeat,
});
animate();
