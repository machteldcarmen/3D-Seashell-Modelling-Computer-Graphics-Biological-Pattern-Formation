# Seashell Viewer

Interactive 3D seashell generator and viewer based on the paper:

> **"Modeling seashells"** -- Fowler, Meinhardt, Prusinkiewicz (SIGGRAPH 1992)

The app implements the helico-spiral growth model from the paper (Section 2), combined with reaction-diffusion and cellular-automaton pigmentation pattern generators (Section 3).

## Project

A mathematical modelling project by **Simone Kockelkorn**.

## Website

The application can be hosted on GitHub Pages directly from the root of the `main` branch. In the repository settings, choose Pages → Deploy from a branch → `main` → `/ (root)`.

## Running locally

The viewer is a plain HTML/JS application with no build step. It loads Three.js from a CDN, so you need a local HTTP server (browsers block ES module imports from `file://` URLs).

**Important:** Run the server from inside the `seashells-viewer` folder so that `index.html` is at the root of the served site.

### Option 1: Python (built-in)

```bash
# From a terminal, go into the viewer folder first:
cd path\to\seashells-viewer
python -m http.server 8080 -d .

# Then open http://localhost:8080 in your browser
```

### Option 2: uv (if you have it)

```bash
cd seashells-viewer
uv run python -m http.server 8080 -d .
```

### Option 3: Node.js

```bash
cd seashells-viewer
npx serve .
```

Then open `http://localhost:8080` (or the port shown) in your browser.

## Features

- **20 shell presets** covering the paper's Figure 2 shapes plus 15 species from the Cortie/Picado model
- Real-time mesh generation with adjustable parameters (lambda, z0, turns, cross-section, frame type)
- **Pigmentation patterns** from Section 3 of the paper:
  - Activator-substrate model (Eq. 8): Figs 11, 12, 13
  - Activator-inhibitor model with hormone (Eq. 9): Figs 14, 15
  - Cellular automata: Rule 30 (Oliva porphyria), Rule 90 (Conus marmoreus)
- Procedural textures (growth lines, spiral bands, etc.)
- UV debug and checkerboard textures for mapping verification
- Texture preview panel with save/download and click-to-enlarge
- Image upload for custom textures

## File structure

```
seashells-viewer/
  index.html            Single-page app
  style.css             Layout and styling
  README.md             This file
  js/
    main.js             Three.js scene, camera, render loop, texture management
    shellGenerator.js   Helico-spiral model, Frenet frames, mesh generation
    presets.js          Shell parameter presets (paper figures + species)
    ui.js               Slider/dropdown wiring, parameter panel logic
    textures.js         Procedural texture generators + registry
    pigmentation.js     Reaction-diffusion and cellular automaton simulators
```

## References

- Fowler, Meinhardt, Prusinkiewicz. *Modeling seashells.* SIGGRAPH 1992.
- Meinhardt. *The Algorithmic Beauty of Sea Shells.* Springer, 2003.
- Cortie. *Models for mollusc shell shape.* South African Journal of Science, 1989.
- Wolfram. *A New Kind of Science.* Wolfram Media, 2002. (Rule 30 and Oliva porphyria)
