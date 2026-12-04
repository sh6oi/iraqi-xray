export interface SignaturePoint {
  x: number;
  y: number;
  t?: number;
}

export type SignatureStroke = SignaturePoint[];

function dist(a: SignaturePoint, b: SignaturePoint): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Resamples a raw touch/mouse stroke at uniform spatial intervals so
 * speed variations or touch-sensor jitter do not cause kinks.
 */
function resampleStroke(points: SignaturePoint[], step: number): SignaturePoint[] {
  if (points.length <= 2) return points.map((p) => ({ ...p }));

  const out: SignaturePoint[] = [{ ...points[0] }];
  let accumulated = 0;

  for (let i = 1; i < points.length; i++) {
    let prev = points[i - 1];
    const curr = points[i];
    let d = dist(prev, curr);

    while (accumulated + d >= step && d > 1e-6) {
      const ratio = (step - accumulated) / d;
      const nx = lerp(prev.x, curr.x, ratio);
      const ny = lerp(prev.y, curr.y, ratio);
      const nt =
        prev.t !== undefined && curr.t !== undefined
          ? lerp(prev.t, curr.t, ratio)
          : undefined;
      const inserted: SignaturePoint = { x: nx, y: ny, t: nt };
      out.push(inserted);
      prev = inserted;
      d = dist(prev, curr);
      accumulated = 0;
    }
    accumulated += d;
  }

  const last = points[points.length - 1];
  if (dist(out[out.length - 1], last) > step * 0.25) {
    out.push({ ...last });
  } else {
    out[out.length - 1] = { ...last };
  }

  return out;
}

/**
 * Endpoint-anchored Laplacian smoothing + Chaikin corner-cutting passes
 * to eliminate hand tremor and touch-sampling jaggedness.
 */
export function beautifyStroke(rawPoints: SignaturePoint[]): SignatureStroke {
  if (rawPoints.length <= 2) {
    return rawPoints.map((p) => ({ ...p }));
  }

  // 1. Uniform spatial resampling (aspect-aware normalized pad ~ 0..1)
  let pts = resampleStroke(rawPoints, 0.008);
  if (pts.length <= 2) return pts;

  // 2. Three gentle interior Gaussian smoothing passes (anchors start & end)
  for (let pass = 0; pass < 3; pass++) {
    const next: SignaturePoint[] = [{ ...pts[0] }];
    for (let i = 1; i < pts.length - 1; i++) {
      next.push({
        x: 0.22 * pts[i - 1].x + 0.56 * pts[i].x + 0.22 * pts[i + 1].x,
        y: 0.22 * pts[i - 1].y + 0.56 * pts[i].y + 0.22 * pts[i + 1].y,
        t: pts[i].t,
      });
    }
    next.push({ ...pts[pts.length - 1] });
    pts = next;
  }

  // 3. Two Chaikin corner-cutting passes for silky sweeping calligraphic arcs
  for (let pass = 0; pass < 2; pass++) {
    if (pts.length < 3) break;
    const next: SignaturePoint[] = [{ ...pts[0] }];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      if (i > 0) {
        next.push({
          x: 0.75 * p0.x + 0.25 * p1.x,
          y: 0.75 * p0.y + 0.25 * p1.y,
          t: p0.t !== undefined && p1.t !== undefined ? lerp(p0.t, p1.t, 0.25) : p0.t,
        });
      }
      if (i < pts.length - 2) {
        next.push({
          x: 0.25 * p0.x + 0.75 * p1.x,
          y: 0.25 * p0.y + 0.75 * p1.y,
          t: p0.t !== undefined && p1.t !== undefined ? lerp(p0.t, p1.t, 0.75) : p1.t,
        });
      }
    }
    next.push({ ...pts[pts.length - 1] });
    pts = next;
  }

  return resampleStroke(pts, 0.005);
}

/**
 * Renders an array of strokes using variable-width calligraphic ink
 * with tapered start/end tips and zero self-intersection artifacts.
 */
export function renderCalligraphicStrokes(
  ctx: CanvasRenderingContext2D,
  strokes: SignatureStroke[],
  mapX: (nx: number) => number,
  mapY: (ny: number) => number,
  baseWidth: number,
  color = '#FA0505'
) {
  ctx.save();
  ctx.fillStyle = color;

  for (const stroke of strokes) {
    if (stroke.length === 0) continue;

    if (stroke.length === 1) {
      ctx.beginPath();
      ctx.arc(mapX(stroke[0].x), mapY(stroke[0].y), baseWidth * 0.45, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }

    // Map points to target pixel space
    const pts = stroke.map((p) => ({
      x: mapX(p.x),
      y: mapY(p.y),
      t: p.t,
    }));

    // Compute cumulative pixel arc length
    const cumLen: number[] = [0];
    for (let i = 1; i < pts.length; i++) {
      cumLen.push(cumLen[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
    }
    const totalLen = cumLen[cumLen.length - 1];

    if (totalLen < 1) {
      ctx.beginPath();
      ctx.arc(pts[0].x, pts[0].y, baseWidth * 0.45, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }

    // Estimate smoothed local speed for organic stroke modulation
    const radii: number[] = [];
    let prevSpeed = 0;
    for (let i = 0; i < pts.length; i++) {
      const s = cumLen[i] / totalLen;

      // Subtle calligraphic taper at stroke entry & exit tips
      const startTaper = smoothstep(0, Math.min(0.08, 28 / totalLen), s);
      const endTaper = smoothstep(0, Math.min(0.14, 48 / totalLen), 1 - s);
      const taper = 0.36 + 0.64 * Math.min(startTaper, endTaper);

      let speedFactor = 1.0;
      if (i > 0 && pts[i].t !== undefined && pts[i - 1].t !== undefined) {
        const dt = Math.max(1, (pts[i].t as number) - (pts[i - 1].t as number));
        const ds = cumLen[i] - cumLen[i - 1];
        const rawSpeed = ds / dt; // px per ms
        const smoothedSpeed = prevSpeed * 0.72 + rawSpeed * 0.28;
        prevSpeed = smoothedSpeed;
        // Faster sweeping strokes get slightly sleeker; slow deliberate curves stay fuller
        speedFactor = 1.12 - Math.min(0.32, smoothedSpeed * 0.14);
      }

      const radius = Math.max(1.2, (baseWidth / 2) * taper * speedFactor);
      radii.push(radius);
    }

    // Draw a single unified nonzero-winding path of densely interpolated circles
    ctx.beginPath();
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const r0 = radii[i];
      const r1 = radii[i + 1];
      const segLen = Math.hypot(p1.x - p0.x, p1.y - p0.y);
      const stepPx = Math.max(0.8, Math.min(r0, r1) * 0.28);
      const steps = Math.max(1, Math.ceil(segLen / stepPx));

      for (let k = 0; k <= steps; k++) {
        if (i > 0 && k === 0) continue;
        const u = k / steps;
        const cx = lerp(p0.x, p1.x, u);
        const cy = lerp(p0.y, p1.y, u);
        const r = lerp(r0, r1, u);
        ctx.moveTo(cx + r, cy);
        ctx.arc(cx, cy, r, 0, Math.PI * 2, false);
      }
    }
    ctx.fill('nonzero');
  }

  ctx.restore();
}
