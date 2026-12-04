import type { SignaturePoint, SignatureStroke } from './signatureEnhancer';

type CubicSegment = [
  [number, number], // p0
  [number, number], // c1
  [number, number], // c2
  [number, number], // p1
];

type LetterRecipe = CubicSegment[][];

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sampleCubic(seg: CubicSegment, steps: number): Array<[number, number]> {
  const [p0, c1, c2, p1] = seg;
  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const mt = 1 - t;
    const x =
      mt * mt * mt * p0[0] +
      3 * mt * mt * t * c1[0] +
      3 * mt * t * t * c2[0] +
      t * t * t * p1[0];
    const y =
      mt * mt * mt * p0[1] +
      3 * mt * mt * t * c1[1] +
      3 * mt * t * t * c2[1] +
      t * t * t * p1[1];
    pts.push([x, y]);
  }
  return pts;
}

// Handcrafted expressive calligraphic letter skeletons in canonical [0..1] x [0..1] box
const LETTER_RECIPES: Record<string, LetterRecipe> = {
  A: [
    [
      [[0.04, 0.96], [0.22, 0.56], [0.40, 0.20], [0.58, 0.02]],
      [[0.58, 0.02], [0.66, 0.34], [0.78, 0.68], [0.94, 0.96]],
    ],
    [
      [[0.14, 0.66], [0.44, 0.58], [0.76, 0.52], [1.08, 0.44]],
    ],
  ],
  B: [
    [
      [[0.20, 0.04], [0.16, 0.36], [0.14, 0.68], [0.12, 0.98]],
      [[0.12, 0.98], [0.14, 0.66], [0.18, 0.34], [0.22, 0.08]],
      [[0.22, 0.08], [0.66, -0.02], [0.90, 0.16], [0.76, 0.36]],
      [[0.76, 0.36], [0.64, 0.48], [0.34, 0.50], [0.22, 0.50]],
      [[0.22, 0.50], [0.76, 0.48], [1.02, 0.68], [0.82, 0.90]],
      [[0.82, 0.90], [0.64, 1.02], [0.28, 0.98], [0.10, 0.88]],
    ],
  ],
  C: [
    [
      [[0.92, 0.16], [0.68, -0.04], [0.24, 0.04], [0.12, 0.44]],
      [[0.12, 0.44], [0.00, 0.82], [0.36, 1.04], [0.98, 0.86]],
    ],
  ],
  D: [
    [
      [[0.24, 0.04], [0.20, 0.38], [0.16, 0.68], [0.14, 0.98]],
      [[0.08, 0.14], [0.62, -0.04], [1.00, 0.24], [0.90, 0.60]],
      [[0.90, 0.60], [0.80, 0.92], [0.38, 1.02], [0.08, 0.92]],
    ],
  ],
  E: [
    [
      [[0.88, 0.10], [0.56, -0.02], [0.22, 0.08], [0.20, 0.34]],
      [[0.20, 0.34], [0.20, 0.48], [0.46, 0.50], [0.70, 0.48]],
      [[0.70, 0.48], [0.38, 0.50], [0.12, 0.62], [0.16, 0.84]],
      [[0.16, 0.84], [0.24, 1.02], [0.66, 1.02], [0.98, 0.84]],
    ],
  ],
  F: [
    [
      [[0.26, 0.10], [0.22, 0.42], [0.18, 0.72], [0.14, 1.00]],
    ],
    [
      [[0.08, 0.16], [0.42, 0.04], [0.76, 0.02], [1.04, 0.08]],
    ],
    [
      [[0.10, 0.54], [0.38, 0.48], [0.66, 0.46], [0.90, 0.44]],
    ],
  ],
  G: [
    [
      [[0.90, 0.16], [0.62, -0.04], [0.20, 0.06], [0.10, 0.46]],
      [[0.10, 0.46], [0.02, 0.84], [0.40, 1.02], [0.80, 0.84]],
      [[0.80, 0.84], [0.90, 0.72], [0.88, 0.54], [0.56, 0.56]],
      [[0.56, 0.56], [0.78, 0.52], [0.94, 0.58], [0.98, 0.88]],
    ],
  ],
  H: [
    [
      [[0.18, 0.04], [0.16, 0.38], [0.14, 0.68], [0.10, 0.98]],
    ],
    [
      [[0.86, 0.04], [0.82, 0.38], [0.80, 0.68], [0.82, 0.98]],
    ],
    [
      [[0.04, 0.56], [0.38, 0.46], [0.70, 0.44], [1.04, 0.46]],
    ],
  ],
  I: [
    [
      [[0.22, 0.12], [0.46, 0.04], [0.72, 0.04], [0.92, 0.08]],
    ],
    [
      [[0.58, 0.08], [0.52, 0.38], [0.48, 0.66], [0.42, 0.96]],
    ],
    [
      [[0.18, 0.96], [0.44, 0.90], [0.70, 0.88], [0.94, 0.92]],
    ],
  ],
  J: [
    [
      [[0.26, 0.10], [0.52, 0.04], [0.78, 0.04], [0.98, 0.08]],
    ],
    [
      [[0.70, 0.08], [0.64, 0.44], [0.58, 0.74], [0.44, 0.94]],
      [[0.44, 0.94], [0.30, 1.06], [0.06, 0.92], [0.16, 0.64]],
    ],
  ],
  K: [
    [
      [[0.18, 0.04], [0.16, 0.38], [0.14, 0.68], [0.10, 0.98]],
    ],
    [
      [[0.90, 0.06], [0.62, 0.28], [0.38, 0.44], [0.16, 0.54]],
      [[0.16, 0.54], [0.48, 0.64], [0.76, 0.80], [1.00, 0.96]],
    ],
  ],
  L: [
    [
      [[0.26, 0.04], [0.22, 0.36], [0.18, 0.66], [0.14, 0.94]],
      [[0.14, 0.94], [0.14, 1.00], [0.50, 0.94], [1.00, 0.84]],
    ],
  ],
  M: [
    [
      [[0.04, 0.96], [0.16, 0.54], [0.26, 0.18], [0.36, 0.02]],
      [[0.36, 0.02], [0.42, 0.30], [0.46, 0.54], [0.50, 0.70]],
      [[0.50, 0.70], [0.62, 0.42], [0.74, 0.16], [0.86, 0.04]],
      [[0.86, 0.04], [0.86, 0.38], [0.88, 0.68], [0.94, 0.94]],
    ],
  ],
  N: [
    [
      [[0.10, 0.96], [0.16, 0.58], [0.20, 0.24], [0.24, 0.06]],
      [[0.24, 0.06], [0.46, 0.38], [0.66, 0.68], [0.82, 0.96]],
      [[0.82, 0.96], [0.86, 0.60], [0.90, 0.28], [0.96, 0.04]],
    ],
  ],
  O: [
    [
      [[0.64, 0.06], [0.24, 0.02], [0.04, 0.34], [0.12, 0.70]],
      [[0.12, 0.70], [0.22, 1.00], [0.70, 1.02], [0.90, 0.64]],
      [[0.90, 0.64], [1.02, 0.32], [0.80, 0.04], [0.42, 0.14]],
    ],
  ],
  P: [
    [
      [[0.20, 0.06], [0.18, 0.40], [0.16, 0.70], [0.12, 1.00]],
      [[0.10, 0.16], [0.62, -0.02], [0.98, 0.16], [0.84, 0.42]],
      [[0.84, 0.42], [0.72, 0.58], [0.40, 0.56], [0.12, 0.50]],
    ],
  ],
  Q: [
    [
      [[0.62, 0.06], [0.22, 0.02], [0.04, 0.34], [0.12, 0.68]],
      [[0.12, 0.68], [0.24, 0.98], [0.70, 0.98], [0.88, 0.62]],
      [[0.88, 0.62], [0.98, 0.30], [0.78, 0.04], [0.44, 0.12]],
    ],
    [
      [[0.46, 0.64], [0.66, 0.78], [0.84, 0.90], [1.04, 1.04]],
    ],
  ],
  R: [
    [
      [[0.18, 0.06], [0.16, 0.40], [0.14, 0.70], [0.10, 1.00]],
      [[0.10, 0.14], [0.62, -0.02], [0.96, 0.16], [0.80, 0.40]],
      [[0.80, 0.40], [0.68, 0.56], [0.38, 0.54], [0.20, 0.52]],
      [[0.20, 0.52], [0.50, 0.64], [0.76, 0.80], [0.98, 0.96]],
    ],
  ],
  S: [
    [
      [[0.86, 0.12], [0.60, -0.02], [0.18, 0.06], [0.22, 0.30]],
      [[0.22, 0.30], [0.26, 0.52], [0.88, 0.52], [0.86, 0.76]],
      [[0.86, 0.76], [0.84, 0.98], [0.34, 1.04], [0.08, 0.84]],
    ],
  ],
  T: [
    [
      [[0.04, 0.14], [0.38, 0.06], [0.70, 0.04], [1.02, 0.08]],
    ],
    [
      [[0.54, 0.08], [0.50, 0.40], [0.46, 0.70], [0.42, 1.00]],
    ],
  ],
  U: [
    [
      [[0.16, 0.06], [0.12, 0.46], [0.14, 0.84], [0.36, 0.96]],
      [[0.36, 0.96], [0.58, 1.04], [0.78, 0.80], [0.86, 0.46]],
      [[0.86, 0.46], [0.88, 0.30], [0.90, 0.16], [0.92, 0.04]],
      [[0.92, 0.04], [0.90, 0.42], [0.90, 0.74], [0.96, 0.96]],
    ],
  ],
  V: [
    [
      [[0.06, 0.06], [0.22, 0.40], [0.34, 0.72], [0.44, 0.98]],
      [[0.44, 0.98], [0.62, 0.66], [0.80, 0.34], [0.98, 0.04]],
    ],
  ],
  W: [
    [
      [[0.02, 0.08], [0.12, 0.46], [0.20, 0.76], [0.26, 0.96]],
      [[0.26, 0.96], [0.36, 0.66], [0.44, 0.40], [0.50, 0.22]],
      [[0.50, 0.22], [0.58, 0.48], [0.66, 0.74], [0.72, 0.96]],
      [[0.72, 0.96], [0.84, 0.62], [0.92, 0.30], [1.00, 0.06]],
    ],
  ],
  X: [
    [
      [[0.12, 0.06], [0.38, 0.38], [0.64, 0.68], [0.94, 0.96]],
    ],
    [
      [[0.92, 0.06], [0.64, 0.38], [0.36, 0.68], [0.08, 0.96]],
    ],
  ],
  Y: [
    [
      [[0.10, 0.06], [0.22, 0.36], [0.38, 0.54], [0.56, 0.52]],
      [[0.56, 0.52], [0.74, 0.48], [0.84, 0.28], [0.90, 0.04]],
      [[0.90, 0.04], [0.78, 0.46], [0.64, 0.80], [0.42, 0.98]],
      [[0.42, 0.98], [0.26, 1.08], [0.08, 0.92], [0.22, 0.68]],
    ],
  ],
  Z: [
    [
      [[0.12, 0.12], [0.40, 0.06], [0.68, 0.06], [0.94, 0.10]],
      [[0.94, 0.10], [0.66, 0.40], [0.36, 0.68], [0.08, 0.94]],
      [[0.08, 0.94], [0.38, 0.88], [0.70, 0.86], [1.02, 0.90]],
    ],
  ],
};

function attachSyntheticTimestamps(
  pts: Array<[number, number]>,
  baseSpeed: number
): SignaturePoint[] {
  const result: SignaturePoint[] = [];
  let t = 0;
  for (let i = 0; i < pts.length; i++) {
    if (i > 0) {
      const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      let speedMod = 1.0;
      if (i > 0 && i < pts.length - 1) {
        const ax = pts[i][0] - pts[i - 1][0];
        const ay = pts[i][1] - pts[i - 1][1];
        const bx = pts[i + 1][0] - pts[i][0];
        const by = pts[i + 1][1] - pts[i][1];
        const mag = Math.hypot(ax, ay) * Math.hypot(bx, by);
        if (mag > 1e-6) {
          const cos = Math.max(-1, Math.min(1, (ax * bx + ay * by) / mag));
          speedMod = 0.50 + 0.50 * ((cos + 1) / 2);
        }
      }
      t += (d * 1000) / (baseSpeed * speedMod);
    }
    result.push({ x: pts[i][0], y: pts[i][1], t });
  }
  return result;
}

/**
 * Generates a large, commanding, executive calligraphic signature
 * with sweeping oval entry loops, grand underlines, and diagonal paraph flourishes,
 * uniquely seeded by full name, initial letter (A-Z), and variation index.
 */
export function generateMonogramSignature(
  rawLetter: string,
  fullName: string,
  variantIndex = 0
): SignatureStroke[] {
  const letter = rawLetter.trim().toUpperCase().replace(/[^A-Z]/g, '').slice(0, 1);
  if (!letter || !LETTER_RECIPES[letter]) return [];

  const seedInput = `${fullName.trim().toLowerCase()}|${letter}|exec-v${variantIndex}`;
  const rng = createRng(hashString(seedInput));

  const recipe = LETTER_RECIPES[letter];

  // Large, commanding executive proportions inside the 2.35:1 signature frame
  const slant = 0.24 + rng() * 0.18;
  const scaleX = 0.34 + rng() * 0.08;
  const scaleY = 0.58 + rng() * 0.10;
  const centerX = 0.48 + (rng() - 0.5) * 0.04;
  const centerY = 0.42 + (rng() - 0.5) * 0.04;
  const tiltRad = ((-5 + (rng() - 0.5) * 8) * Math.PI) / 180;
  const cosT = Math.cos(tiltRad);
  const sinT = Math.sin(tiltRad);

  const wavePhase = rng() * Math.PI * 2;
  const waveAmpX = (rng() - 0.5) * 0.036;
  const waveAmpY = (rng() - 0.5) * 0.030;

  const transformPoint = (lx: number, ly: number): [number, number] => {
    const wx = lx + Math.sin(ly * Math.PI + wavePhase) * waveAmpX;
    const wy = ly + Math.cos(lx * Math.PI + wavePhase) * waveAmpY;
    const sx = (wx - 0.5) * scaleX + (0.5 - wy) * slant * scaleY;
    const sy = (wy - 0.5) * scaleY;
    const rx = sx * cosT - sy * sinT;
    const ry = sx * sinT + sy * cosT;
    return [
      Math.max(0.03, Math.min(0.97, centerX + rx)),
      Math.max(0.04, Math.min(0.94, centerY + ry)),
    ];
  };

  const letterPtsAll: Array<Array<[number, number]>> = [];
  for (const chain of recipe) {
    const rawChainPts: Array<[number, number]> = [];
    for (let sIdx = 0; sIdx < chain.length; sIdx++) {
      const segPts = sampleCubic(chain[sIdx], 20);
      for (let k = sIdx === 0 ? 0 : 1; k < segPts.length; k++) {
        rawChainPts.push(transformPoint(segPts[k][0], segPts[k][1]));
      }
    }
    letterPtsAll.push(rawChainPts);
  }

  const firstStroke = letterPtsAll[0];
  const entryPt = firstStroke[0];
  const lastStroke = letterPtsAll[letterPtsAll.length - 1];
  const exitPt = lastStroke[lastStroke.length - 1];

  // 1. Grand Sweeping Left Entry Loop / Oval Approach (always dramatic)
  const entryKind = Math.floor(rng() * 3);
  const farLeftX = 0.04 + rng() * 0.06;

  if (entryKind === 0) {
    // Wide executive horizontal oval loop sweeping from far-left into the letter
    const loopMidY = Math.max(0.30, Math.min(0.76, entryPt[1] + (rng() - 0.3) * 0.16));
    const entryArc1: CubicSegment = [
      [farLeftX + 0.06, Math.min(0.88, entryPt[1] + 0.14)],
      [farLeftX - 0.02, loopMidY + 0.10],
      [farLeftX + 0.02, loopMidY - 0.16],
      [entryPt[0] - 0.10, entryPt[1] - 0.08],
    ];
    const entryArc2: CubicSegment = [
      [entryPt[0] - 0.10, entryPt[1] - 0.08],
      [entryPt[0] - 0.05, entryPt[1] - 0.03],
      [entryPt[0] - 0.02, entryPt[1] - 0.01],
      entryPt,
    ];
    const leadPts = [
      ...sampleCubic(entryArc1, 18),
      ...sampleCubic(entryArc2, 10).slice(1),
    ];
    letterPtsAll[0] = [...leadPts.slice(0, -1), ...firstStroke];
  } else if (entryKind === 1) {
    // Bold sweeping diagonal lead-in from lower-left corner
    const startY = Math.min(0.90, Math.max(0.68, entryPt[1] + 0.18));
    const leadSeg: CubicSegment = [
      [farLeftX, startY],
      [farLeftX + 0.10, startY - 0.10],
      [entryPt[0] - 0.08, entryPt[1] + 0.04],
      entryPt,
    ];
    const leadPts = sampleCubic(leadSeg, 18);
    letterPtsAll[0] = [...leadPts.slice(0, -1), ...firstStroke];
  } else {
    // Graceful high-arcing calligraphic hook before the letter
    const hookSeg: CubicSegment = [
      [farLeftX + 0.02, Math.max(0.18, entryPt[1] - 0.18)],
      [farLeftX + 0.12, Math.max(0.10, entryPt[1] - 0.24)],
      [entryPt[0] - 0.08, entryPt[1] - 0.06],
      entryPt,
    ];
    const leadPts = sampleCubic(hookSeg, 18);
    letterPtsAll[0] = [...leadPts.slice(0, -1), ...firstStroke];
  }

  // 2. Grand Executive Signature Flourishes ("حركات") & Sweeping Underlines
  const flourishKind = Math.floor(rng() * 5);
  const farRightX = 0.88 + rng() * 0.08;
  const farRightY = 0.36 + rng() * 0.24;

  if (flourishKind === 0) {
    // Signature M-style wide crossing oval loop + two crisp diagonal finishing slashes
    const swingOut: CubicSegment = [
      exitPt,
      [exitPt[0] + 0.12, exitPt[1] - 0.04],
      [farRightX, farRightY + 0.06],
      [farRightX, farRightY],
    ];
    const swingBack: CubicSegment = [
      [farRightX, farRightY],
      [farRightX - 0.08, farRightY - 0.10],
      [0.36, 0.72 + rng() * 0.08],
      [0.08 + rng() * 0.08, 0.86 + rng() * 0.06],
    ];
    const tailPts = [
      ...sampleCubic(swingOut, 18).slice(1),
      ...sampleCubic(swingBack, 28).slice(1),
    ];
    letterPtsAll[letterPtsAll.length - 1] = [...lastStroke, ...tailPts];

    // Executive cross-slash accents beneath the main sweep
    const slashBaseY = 0.78 + rng() * 0.06;
    const slash1: CubicSegment = [
      [0.42 + rng() * 0.06, slashBaseY - 0.06],
      [0.52, slashBaseY],
      [0.62, slashBaseY + 0.05],
      [0.72 + rng() * 0.06, slashBaseY + 0.10],
    ];
    const slash2: CubicSegment = [
      [0.36 + rng() * 0.06, slashBaseY + 0.04],
      [0.50, slashBaseY - 0.01],
      [0.64, slashBaseY - 0.05],
      [0.78 + rng() * 0.06, slashBaseY - 0.08],
    ];
    letterPtsAll.push(sampleCubic(slash1, 14), sampleCubic(slash2, 14));
  } else if (flourishKind === 1) {
    // Bold sweeping right tail + grand curved underline + crisp under-accent
    const trailSeg: CubicSegment = [
      exitPt,
      [exitPt[0] + 0.12, exitPt[1] + 0.04],
      [farRightX - 0.08, farRightY + 0.12],
      [farRightX, farRightY],
    ];
    letterPtsAll[letterPtsAll.length - 1] = [
      ...lastStroke,
      ...sampleCubic(trailSeg, 16).slice(1),
    ];

    const uY = 0.78 + rng() * 0.06;
    const underline: CubicSegment = [
      [0.06 + rng() * 0.06, uY + 0.10],
      [0.34, uY - 0.06],
      [0.64, uY - 0.08],
      [0.94, uY - 0.12],
    ];
    const accent: CubicSegment = [
      [0.32 + rng() * 0.08, uY + 0.12],
      [0.48, uY + 0.06],
      [0.64, uY + 0.02],
      [0.80 + rng() * 0.06, uY - 0.02],
    ];
    letterPtsAll.push(sampleCubic(underline, 26), sampleCubic(accent, 16));
  } else if (flourishKind === 2) {
    // Sweeping calligraphic figure-8 return loop + bold upward cross-slash
    const loopOut: CubicSegment = [
      exitPt,
      [exitPt[0] + 0.14, exitPt[1] + 0.02],
      [farRightX, 0.58],
      [farRightX - 0.04, 0.74],
    ];
    const loopIn: CubicSegment = [
      [farRightX - 0.04, 0.74],
      [0.74, 0.88],
      [0.34, 0.88],
      [0.10 + rng() * 0.06, 0.76],
    ];
    const loopUp: CubicSegment = [
      [0.10 + rng() * 0.06, 0.76],
      [0.24, 0.68],
      [0.56, 0.60],
      [0.92, 0.46],
    ];
    letterPtsAll[letterPtsAll.length - 1] = [
      ...lastStroke,
      ...sampleCubic(loopOut, 16).slice(1),
      ...sampleCubic(loopIn, 24).slice(1),
      ...sampleCubic(loopUp, 22).slice(1),
    ];
  } else if (flourishKind === 3) {
    // Flowing executive wave paraph ("حركة التوقيع") + sharp diagonal underline
    const wave1: CubicSegment = [
      exitPt,
      [exitPt[0] + 0.08, exitPt[1] - 0.08],
      [exitPt[0] + 0.16, exitPt[1] + 0.08],
      [Math.min(0.84, exitPt[0] + 0.22), exitPt[1] - 0.02],
    ];
    const wave2: CubicSegment = [
      [Math.min(0.84, exitPt[0] + 0.22), exitPt[1] - 0.02],
      [Math.min(0.90, exitPt[0] + 0.28), exitPt[1] - 0.10],
      [0.92, 0.56],
      [0.95, 0.42],
    ];
    letterPtsAll[letterPtsAll.length - 1] = [
      ...lastStroke,
      ...sampleCubic(wave1, 14).slice(1),
      ...sampleCubic(wave2, 14).slice(1),
    ];

    const strike: CubicSegment = [
      [0.08 + rng() * 0.06, 0.88],
      [0.36, 0.78],
      [0.64, 0.68],
      [0.90, 0.58],
    ];
    const tick: CubicSegment = [
      [0.44 + rng() * 0.06, 0.88],
      [0.54, 0.82],
      [0.64, 0.78],
      [0.74 + rng() * 0.06, 0.74],
    ];
    letterPtsAll.push(sampleCubic(strike, 22), sampleCubic(tick, 12));
  } else {
    // Sweeping double-return ribbon beneath the letter
    const arcRight: CubicSegment = [
      exitPt,
      [exitPt[0] + 0.14, exitPt[1] - 0.04],
      [0.94, 0.44],
      [0.90, 0.62],
    ];
    const arcLeft: CubicSegment = [
      [0.90, 0.62],
      [0.72, 0.78],
      [0.26, 0.76],
      [0.06 + rng() * 0.06, 0.86],
    ];
    const arcFinish: CubicSegment = [
      [0.06 + rng() * 0.06, 0.86],
      [0.34, 0.82],
      [0.64, 0.78],
      [0.88, 0.72],
    ];
    letterPtsAll[letterPtsAll.length - 1] = [
      ...lastStroke,
      ...sampleCubic(arcRight, 16).slice(1),
      ...sampleCubic(arcLeft, 24).slice(1),
      ...sampleCubic(arcFinish, 20).slice(1),
    ];
  }

  const strokes: SignatureStroke[] = [];
  for (let i = 0; i < letterPtsAll.length; i++) {
    // Flourishes travel slightly faster for sleek crisp contrast
    const speed = i === 0 ? 1.5 + rng() * 0.4 : 2.1 + rng() * 0.5;
    strokes.push(attachSyntheticTimestamps(letterPtsAll[i], speed));
  }

  return strokes;
}
