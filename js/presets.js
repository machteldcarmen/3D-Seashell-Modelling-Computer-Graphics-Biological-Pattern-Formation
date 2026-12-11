/**
 * presets.js
 *
 * Shell parameter presets.
 *
 * ── Section 1 ── Figure 2 shells from:
 *   "Modeling seashells" -- Fowler, Meinhardt, Prusinkiewicz (SIGGRAPH 92)
 *   lambdaStep and z0 are EXACT from the paper.
 *   All use a unit circle (semiA = semiB = 1) and Frenet frames.
 *
 * ── Section 2 ── Species presets converted from:
 *   SeashellGenerator (Gene Kogan / Phillip Stearns)
 *   https://github.com/genekogan/SeashellGenerator
 *   which uses the Picado/Cortie parameterisation (α, β, A, a, b, φ, μ, ω).
 *
 * Conversion from Cortie to Fowler:
 *   λ_step  = exp(Δθ · cot(α)),  Δθ = 10° = π/18
 *   z0/r0   = cot(|β|)
 *   r0_abs  = A · sin(|β|)
 *   eff_a   = √(a²·cos²φ + b²·sin²φ)   (bounding-box of rotated ellipse)
 *   eff_b   = √(a²·sin²φ + b²·cos²φ)
 *   semiA   = eff_a / r0_abs             (normalized to r0 = 1)
 *   semiB   = eff_b / r0_abs
 *
 * Notes:
 *   - Cortie's φ rotation of the generating curve is approximated via the
 *     effective bounding-box dimensions. The axis-aligned frame is used for
 *     species presets (closest to Cortie's orientation model when μ ≈ 0).
 *   - Surface features (nodules: L, P, W1, W2, N) and the μ/ω orientation
 *     offsets are not supported by this viewer and are omitted.
 *   - Lapa (α=2°) produces λ_step ≈ 148, far outside renderable range; use
 *     the Patelliform (Fig 2) preset for a limpet-type shell instead.
 */

const PRESETS = [
  // ════════════════════════════════════════════════════════════════
  //  FIGURE 2  – Paper exact (unit circle, Frenet frame)
  // ════════════════════════════════════════════════════════════════
  {
    name: "Turbinate (Fig 2)",
    lambdaStep: 1.007,
    z0: 1.9,
    turns: 8,
    shape: "circle",
    semiA: 1.0,
    semiB: 1.0,
    useFrenet: true,
    autoSizeCurve: false,
  },
  {
    name: "Patelliform (Fig 2)",
    lambdaStep: 1.34,
    z0: 0,
    turns: 0.25,
    shape: "circle",
    semiA: 1.0,
    semiB: 1.0,
    useFrenet: true,
    autoSizeCurve: false,
    deltaT: (2 * Math.PI) / 180, // 2° fine step for short arc
  },
  {
    name: "Tubular (Fig 2)",
    lambdaStep: 1.011,
    z0: 0,
    turns: 7,
    shape: "circle",
    semiA: 1.0,
    semiB: 1.0,
    useFrenet: true,
    autoSizeCurve: false,
  },
  {
    name: "Spherical (Fig 2)",
    lambdaStep: 1.03,
    z0: 1.5,
    turns: 3,
    shape: "circle",
    semiA: 1.0,
    semiB: 1.0,
    useFrenet: true,
    autoSizeCurve: false,
  },
  {
    name: "Diskoid (Fig 2)",
    lambdaStep: 1.014,
    z0: 1.4,
    turns: 6,
    shape: "circle",
    semiA: 1.0,
    semiB: 1.0,
    useFrenet: true,
    autoSizeCurve: false,
  },

  // ════════════════════════════════════════════════════════════════
  //  SPECIES  – Converted from SeashellGenerator (Cortie model)
  //            axis-aligned frame, autoSizeCurve = false
  // ════════════════════════════════════════════════════════════════

  // ── Boat Ear Moon  (Naticarius) ───────────────────────────────
  // Cortie: α=83°, β=42°, A=25, a=12, b=20, φ=70°
  // μ=10°, ω=30° (not modelled)
  {
    name: "Boat Ear Moon",
    lambdaStep: 1.0217,
    z0: 1.1,
    turns: 4,
    shape: "ellipse",
    semiA: 1.15,
    semiB: 0.79,
    useFrenet: false,
    autoSizeCurve: false,
  },

  // ── Horse Conch  (Triplofusus) ────────────────────────────────
  // Cortie: α=84°, β=19° (|β|), A=50, a=40, b=14, φ=45°
  // L=8 (nodules not modelled)
  {
    name: "Horse Conch",
    lambdaStep: 1.0185,
    z0: 2.9,
    turns: 6,
    shape: "circle",
    semiA: 1.84,
    semiB: 1.84,
    useFrenet: false,
    autoSizeCurve: false,
  },

  // ── Turritella ────────────────────────────────────────────────
  // Cortie: α=88.9°, β=4°, A=22.2, a=1.3, b=1.5, φ=55°
  // Often has spiral stripe patterns
  {
    name: "Turritella",
    lambdaStep: 1.0034,
    z0: 14.3,
    turns: 18,
    shape: "ellipse",
    semiA: 0.93,
    semiB: 0.88,
    useFrenet: false,
    autoSizeCurve: false,
    texture: "rd-stripes",
  },

  // ── Troques  (Tectus) ────────────────────────────────────────
  // Cortie: α=84.9°, β=7°, A=47, a=40, b=19, φ=-36°
  {
    name: "Troques",
    lambdaStep: 1.0157,
    z0: 8.1,
    turns: 6,
    shape: "ellipse",
    semiA: 5.98,
    semiB: 4.9,
    useFrenet: false,
    autoSizeCurve: false,
  },

  // ── Cone  (Conus) ────────────────────────────────────────────
  // Cortie: α=87°, β=7°, A=7, a=4.3, b=1, φ=78°
  // Paper Fig 15 pigmentation: triangular tent markings
  {
    name: "Cone (Conus)",
    lambdaStep: 1.0092,
    z0: 8.1,
    turns: 6,
    shape: "ellipse",
    semiA: 1.55,
    semiB: 4.94,
    useFrenet: false,
    autoSizeCurve: false,
    texture: "ca-conus",
  },

  // ── Precious Wentletrap  (Epitonium) ──────────────────────────
  // Cortie: α=86°, β=10°, A=90, a=20, b=20, φ=-45°
  // L=14 (blade-like varices not modelled); Frenet for orthoclinal effect
  {
    name: "Precious Wentletrap (Epitonium)",
    lambdaStep: 1.0123,
    z0: 5.7,
    turns: 10,
    shape: "circle",
    semiA: 1.28,
    semiB: 1.28,
    useFrenet: true,
    autoSizeCurve: false,
  },

  // ── Neptune Carved  (Fusinus) ─────────────────────────────────
  // Cortie: α=87°, β=4°, A=46, a=6, b=26, φ=-36°
  {
    name: "Neptune Carved (Fusinus)",
    lambdaStep: 1.0092,
    z0: 14.3,
    turns: 8,
    shape: "ellipse",
    semiA: 5.0,
    semiB: 6.65,
    useFrenet: false,
    autoSizeCurve: false,
  },

  // ── Ancilla ───────────────────────────────────────────────────
  // Cortie: α=86°, β=7°, A=100, a=15, b=35, φ=0°
  // Similar to Amoria (Fig 12): undulating waves
  {
    name: "Ancilla",
    lambdaStep: 1.0123,
    z0: 8.1,
    turns: 6,
    shape: "ellipse",
    semiA: 1.23,
    semiB: 2.87,
    useFrenet: false,
    autoSizeCurve: false,
    texture: "rd-amoria",
  },

  // ── Oliva porphyria ───────────────────────────────────────────
  // Cortie: α=88°, β=12°, A=7, a=6, b=1.5, φ=78°
  // Paper Fig 14 pigmentation: oblique traveling waves / Rule 30
  {
    name: "Oliva porphyria",
    lambdaStep: 1.0061,
    z0: 4.7,
    turns: 6,
    shape: "ellipse",
    semiA: 1.32,
    semiB: 4.04,
    useFrenet: false,
    autoSizeCurve: false,
    texture: "ca-oliva",
  },

  // ── Conch  (Strombus) ─────────────────────────────────────────
  // Cortie: α=86°, β=11°, A=95, a=20, b=35, φ=-22°
  // ω=24° (not modelled)
  {
    name: "Conch (Strombus)",
    lambdaStep: 1.0123,
    z0: 5.1,
    turns: 4,
    shape: "ellipse",
    semiA: 1.25,
    semiB: 1.84,
    useFrenet: false,
    autoSizeCurve: false,
  },

  // ── Barrel  (Tonna) ───────────────────────────────────────────
  // Cortie: α=82°, β=2°, A=46, a=38, b=45, φ=-56°
  // ω=10° (not modelled); extreme ratio due to very small β
  {
    name: "Barrel (Tonna)",
    lambdaStep: 1.0248,
    z0: 28.6,
    turns: 4,
    shape: "ellipse",
    semiA: 26.74,
    semiB: 25.12,
    useFrenet: false,
    autoSizeCurve: false,
  },

  // ── Ostrich Foot  (Struthiolaria) ─────────────────────────────
  // Cortie: α=86.9°, β=13°, A=5, a=1.8, b=1.6, φ=40°
  // L=0.5, ω=30° (not modelled)
  {
    name: "Ostrich Foot (Struthiolaria)",
    lambdaStep: 1.0095,
    z0: 4.3,
    turns: 6,
    shape: "circle",
    semiA: 1.53,
    semiB: 1.5,
    useFrenet: false,
    autoSizeCurve: false,
  },

  // ── Serpentine Conch ──────────────────────────────────────────
  // Cortie: α=83°, β=8°, A=180, a=16, b=16, φ=55°
  // μ=10° (not modelled)
  {
    name: "Serpentine Conch",
    lambdaStep: 1.0217,
    z0: 7.1,
    turns: 4,
    shape: "circle",
    semiA: 0.64,
    semiB: 0.64,
    useFrenet: false,
    autoSizeCurve: false,
  },

  // ── Snail Shell  (Helix) ──────────────────────────────────────
  // Cortie: α=84°, β=85°, A=50, a=25, b=45, φ=20°
  {
    name: "Snail Shell (Helix)",
    lambdaStep: 1.0185,
    z0: 0.1,
    turns: 3,
    shape: "ellipse",
    semiA: 0.56,
    semiB: 0.87,
    useFrenet: false,
    autoSizeCurve: false,
  },

  // ── Shell Helmet  (Cassis) ────────────────────────────────────
  // Cortie: α=43°, β=50°, A=9, a=8, b=7, φ=-10°
  // ω=-30° (not modelled); very fast growth (W ≈ 844 per turn)
  {
    name: "Shell Helmet (Cassis)",
    lambdaStep: 1.2058,
    z0: 0.8,
    turns: 2,
    shape: "ellipse",
    semiA: 1.16,
    semiB: 1.02,
    useFrenet: false,
    autoSizeCurve: false,
  },
];

export default PRESETS;
