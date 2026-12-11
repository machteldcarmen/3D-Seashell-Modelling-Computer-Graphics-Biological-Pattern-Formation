/**
 * ui.js
 *
 * Wire HTML controls to shell generation parameters.
 * Receives the scene API (updateShell, fitCamera, etc.) via initUI().
 */

import PRESETS from "./presets.js";

// ---------------------------------------------------------------
// DOM references
// ---------------------------------------------------------------

const $preset = document.getElementById("preset");
const $lambda = document.getElementById("lambda");
const $lambdaVal = document.getElementById("lambda-val");
const $z0 = document.getElementById("z0");
const $z0Val = document.getElementById("z0-val");
const $turns = document.getElementById("turns");
const $turnsVal = document.getElementById("turns-val");

const $shape = document.getElementById("shape");
const $ellipseParams = document.getElementById("ellipse-params");
const $semiA = document.getElementById("semiA");
const $semiAVal = document.getElementById("semiA-val");
const $semiB = document.getElementById("semiB");
const $semiBVal = document.getElementById("semiB-val");
const $autoSize = document.getElementById("autoSize");

const $frame = document.getElementById("frame");
const $segments = document.getElementById("segments");
const $segmentsVal = document.getElementById("segments-val");

const $wireframe = document.getElementById("wireframe");
const $color = document.getElementById("color");
const $stats = document.getElementById("stats");

// Texture controls
const $textureType = document.getElementById("textureType");
const $imageUploadWrapper = document.getElementById("image-upload-wrapper");
const $textureFile = document.getElementById("textureFile");
const $textureFileName = document.getElementById("textureFileName");
const $texRepeatU = document.getElementById("texRepeatU");
const $texRepeatUVal = document.getElementById("texRepeatU-val");
const $texRepeatV = document.getElementById("texRepeatV");
const $texRepeatVVal = document.getElementById("texRepeatV-val");

// ---------------------------------------------------------------
// Scene API (injected by main.js)
// ---------------------------------------------------------------

let _api = null;
let _presetDeltaT = null; // per-preset override (null → use default)

// ---------------------------------------------------------------
// Populate presets
// ---------------------------------------------------------------

function populatePresets() {
  PRESETS.forEach((p, i) => {
    const opt = document.createElement("option");
    opt.value = i;
    opt.textContent = p.name;
    $preset.appendChild(opt);
  });
}

// ---------------------------------------------------------------
// Read current UI state into a params object
// ---------------------------------------------------------------

function readParams() {
  const p = {
    lambdaStep: parseFloat($lambda.value),
    z0: parseFloat($z0.value),
    turns: parseFloat($turns.value),
    r0: 1.0,
    shape: $shape.value,
    semiA: parseFloat($semiA.value),
    semiB: parseFloat($semiB.value),
    autoSizeCurve: $autoSize.checked,
    useFrenet: $frame.value === "frenet",
    segments: parseInt($segments.value, 10),
  };
  if (_presetDeltaT != null) p.deltaT = _presetDeltaT;
  return p;
}

// ---------------------------------------------------------------
// Apply a preset to the UI controls
// ---------------------------------------------------------------

function applyPreset(idx) {
  const p = PRESETS[idx];
  if (!p) return;

  $lambda.value = p.lambdaStep;
  $z0.value = p.z0;
  $turns.value = p.turns;
  $shape.value = p.shape ?? "circle";
  $semiA.value = p.semiA ?? 1.0;
  $semiB.value = p.semiB ?? 1.0;
  $autoSize.checked = p.autoSizeCurve !== false;
  $frame.value = p.useFrenet !== false ? "frenet" : "axis";
  _presetDeltaT = p.deltaT ?? null; // carry preset's deltaT override

  // Apply preset's suggested texture (if any)
  if (p.texture) {
    $textureType.value = p.texture;
  } else {
    $textureType.value = "none";
  }

  syncReadouts();
  regenerate(true);

  // Apply texture after geometry is built (deferred for RD computation)
  if (p.texture) {
    requestAnimationFrame(() => onTextureTypeChange());
  } else {
    _api.setTexture("none");
  }
}

// ---------------------------------------------------------------
// Update value readouts
// ---------------------------------------------------------------

function syncReadouts() {
  $lambdaVal.textContent = parseFloat($lambda.value).toFixed(3);
  $z0Val.textContent = parseFloat($z0.value).toFixed(2);
  $turnsVal.textContent = parseFloat($turns.value).toFixed(2);
  $semiAVal.textContent = parseFloat($semiA.value).toFixed(2);
  $semiBVal.textContent = parseFloat($semiB.value).toFixed(2);
  $segmentsVal.textContent = $segments.value;
  $texRepeatUVal.textContent = $texRepeatU.value;
  $texRepeatVVal.textContent = $texRepeatV.value;

  // show/hide ellipse sliders
  $ellipseParams.style.display = $shape.value === "ellipse" ? "block" : "none";

  // show/hide image upload
  $imageUploadWrapper.style.display =
    $textureType.value === "image" ? "block" : "none";
}

// ---------------------------------------------------------------
// Regenerate shell mesh
// ---------------------------------------------------------------

let _debounce = null;

function regenerate(fitCam = false) {
  if (_debounce) clearTimeout(_debounce);

  const run = () => {
    const params = readParams();
    const stats = _api.updateShell(params);
    $stats.innerHTML =
      `Vertices: ${stats.vertices.toLocaleString()}<br>` +
      `Triangles: ${stats.faces.toLocaleString()}<br>` +
      `Gen time: ${stats.timeMs.toFixed(1)} ms`;

    if (fitCam) {
      requestAnimationFrame(() => _api.fitCamera());
    }
  };

  // Tiny debounce so rapid slider dragging stays smooth
  _debounce = setTimeout(run, 30);
}

// ---------------------------------------------------------------
// Texture handling
// ---------------------------------------------------------------

let _loadedImage = null; // cached uploaded image element

function onTextureTypeChange() {
  const type = $textureType.value;
  syncReadouts();

  if (type === "image") {
    if (_loadedImage) {
      _api.setTexture("image", _loadedImage);
    } else {
      // Clear texture until a file is uploaded
      _api.setTexture("none");
    }
    return;
  }

  _api.setTexture(type);
}

function onTextureFileChange(e) {
  const file = e.target.files[0];
  if (!file) return;

  $textureFileName.textContent = file.name;

  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      _loadedImage = img;
      if ($textureType.value === "image") {
        _api.setTexture("image", img);
      }
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}

function onTextureRepeatChange() {
  syncReadouts();
  const u = parseInt($texRepeatU.value, 10);
  const v = parseInt($texRepeatV.value, 10);
  _api.setTextureRepeat(u, v);
}

// ---------------------------------------------------------------
// Public initialiser (called by main.js)
// ---------------------------------------------------------------

/**
 * @param {{ updateShell, fitCamera, setColor, setWireframe, setTexture, setTextureRepeat }} api
 */
export function initUI(api) {
  _api = api;

  populatePresets();

  // Preset change
  $preset.addEventListener("change", () => applyPreset(+$preset.value));

  // All parameter inputs -> regenerate
  const paramInputs = [
    $lambda, $z0, $turns,
    $shape, $semiA, $semiB, $autoSize,
    $frame, $segments,
  ];
  for (const el of paramInputs) {
    el.addEventListener("input", () => {
      syncReadouts();
      regenerate();
    });
  }

  // Visual controls (no regeneration needed)
  $wireframe.addEventListener("change", () => _api.setWireframe($wireframe.checked));
  $color.addEventListener("input", () => _api.setColor($color.value));

  // Texture controls
  $textureType.addEventListener("change", onTextureTypeChange);
  $textureFile.addEventListener("change", onTextureFileChange);
  $texRepeatU.addEventListener("input", onTextureRepeatChange);
  $texRepeatV.addEventListener("input", onTextureRepeatChange);

  // Load initial preset
  syncReadouts();
  applyPreset(0);
}
