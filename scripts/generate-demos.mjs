/**
 * Pure-Node Anti-Aliased Biomechanical GIF Generator for HelpMeRip
 * Generates crisp looping GIF89a demonstrations for every exercise in src/data/exercises.ts
 * Zero native bindings — uses software SDF rasterization + gifenc.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { GIFEncoder, quantize, applyPalette } = require('gifenc');

const W = 320;
const H = 220;
const FRAMES = 24;
const DELAY_MS = 65; // ~1.56s loop

// Palette — Swiss Editorial Athletic Atlas
const C_BG = [250, 249, 246]; // #FAF9F6 warm drafting paper
const C_GRID = [235, 232, 224]; // #EBE8E0 subtle grid
const C_FLOOR = [208, 203, 192]; // #D0CBC0 floor datum
const C_TRACK = [226, 222, 213]; // progress track
const C_PROP = [125, 121, 113]; // bench / pulley / rack
const C_PROP_DARK = [46, 44, 41]; // barbell / plates / dumbbells
const C_BODY = [184, 179, 169]; // neutral athletic mannequin
const C_BODY_SHADE = [148, 143, 134]; // rear limb depth
const C_OUTLINE = [32, 30, 28]; // crisp editorial ink outline
const C_PRIME = [200, 50, 35]; // #C83223 arterial vermilion prime mover
const C_PRIME_SOFT = [238, 174, 166]; // glow halo
const C_SYN = [44, 95, 138]; // #2C5F8A clinical slate synergist
const C_PATH = [196, 190, 178]; // dotted motion arc
const C_WHITE = [255, 255, 255];

function clamp(v, min = 0, max = 1) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function mix2(a, b, t) {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
}

/** Smooth rep cycle phase: 0 (start/top) -> 1 (bottom/peak stretch) -> 0 (lockout) */
function repPhase(frameIdx) {
  const u = frameIdx / FRAMES;
  // Slightly deliberate eccentric + tiny hold + crisp concentric
  if (u < 0.42) return 0.5 - 0.5 * Math.cos((u / 0.42) * Math.PI);
  if (u < 0.54) return 1.0;
  if (u < 0.90) return 0.5 + 0.5 * Math.cos(((u - 0.54) / 0.36) * Math.PI);
  return 0.0;
}

/** 2-bone analytical Inverse Kinematics solver */
function solveIK(ax, ay, tx, ty, l1, l2, bendSign = 1) {
  let dx = tx - ax;
  let dy = ty - ay;
  let d = Math.hypot(dx, dy);
  const maxD = Math.max(0.001, l1 + l2 - 0.5);
  const minD = Math.abs(l1 - l2) + 0.5;
  if (d > maxD) {
    dx *= maxD / d;
    dy *= maxD / d;
    d = maxD;
  } else if (d < minD) {
    dx *= minD / d;
    dy *= minD / d;
    d = minD;
  }
  const cosA = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  const angle = Math.atan2(dy, dx) + bendSign * Math.acos(cosA);
  return [ax + Math.cos(angle) * l1, ay + Math.sin(angle) * l1];
}

class Canvas {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.data = new Uint8ClampedArray(w * h * 4);
    this.clear(C_BG);
  }

  clear(rgb) {
    for (let i = 0; i < this.w * this.h * 4; i += 4) {
      this.data[i] = rgb[0];
      this.data[i + 1] = rgb[1];
      this.data[i + 2] = rgb[2];
      this.data[i + 3] = 255;
    }
  }

  blend(x, y, rgb, alpha) {
    if (alpha <= 0 || x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const ix = x | 0;
    const iy = y | 0;
    const idx = (iy * this.w + ix) * 4;
    const a = clamp(alpha, 0, 1);
    const inv = 1 - a;
    this.data[idx] = Math.round(this.data[idx] * inv + rgb[0] * a);
    this.data[idx + 1] = Math.round(this.data[idx + 1] * inv + rgb[1] * a);
    this.data[idx + 2] = Math.round(this.data[idx + 2] * inv + rgb[2] * a);
  }

  rect(x, y, rw, rh, rgb, alpha = 1) {
    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(this.w - 1, Math.ceil(x + rw));
    const y1 = Math.min(this.h - 1, Math.ceil(y + rh));
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        this.blend(px, py, rgb, alpha);
      }
    }
  }

  line(x1, y1, x2, y2, width, rgb, alpha = 1) {
    const pad = Math.ceil(width + 2);
    const minX = Math.max(0, Math.floor(Math.min(x1, x2) - pad));
    const maxX = Math.min(this.w - 1, Math.ceil(Math.max(x1, x2) + pad));
    const minY = Math.max(0, Math.floor(Math.min(y1, y2) - pad));
    const maxY = Math.min(this.h - 1, Math.ceil(Math.max(y1, y2) + pad));
    const vx = x2 - x1;
    const vy = y2 - y1;
    const vv = vx * vx + vy * vy || 0.0001;
    const hw = width * 0.5;
    for (let py = minY; py <= maxY; py++) {
      for (let px = minX; px <= maxX; px++) {
        const t = clamp(((px - x1) * vx + (py - y1) * vy) / vv, 0, 1);
        const d = Math.hypot(px - (x1 + t * vx), py - (y1 + t * vy));
        if (d < hw + 1.0) {
          this.blend(px, py, rgb, alpha * clamp(hw + 0.5 - d, 0, 1));
        }
      }
    }
  }

  dashedLine(x1, y1, x2, y2, rgb) {
    const dist = Math.hypot(x2 - x1, y2 - y1);
    const steps = Math.max(2, Math.floor(dist / 6));
    for (let i = 0; i < steps; i += 2) {
      const a = mix2([x1, y1], [x2, y2], i / steps);
      const b = mix2([x1, y1], [x2, y2], Math.min(1, (i + 1) / steps));
      this.line(a[0], a[1], b[0], b[1], 1.4, rgb, 0.9);
    }
  }

  circle(cx, cy, r, rgb, outlineRgb = null, outlineW = 1.6) {
    const pad = Math.ceil(r + outlineW + 2);
    const minX = Math.max(0, Math.floor(cx - pad));
    const maxX = Math.min(this.w - 1, Math.ceil(cx + pad));
    const minY = Math.max(0, Math.floor(cy - pad));
    const maxY = Math.min(this.h - 1, Math.ceil(cy + pad));
    for (let py = minY; py <= maxY; py++) {
      for (let px = minX; px <= maxX; px++) {
        const d = Math.hypot(px - cx, py - cy);
        if (outlineRgb && d < r + outlineW + 0.8 && d >= r - 0.5) {
          const a = clamp(r + outlineW + 0.3 - d, 0, 1);
          this.blend(px, py, outlineRgb, a);
        }
        if (d < r + 0.8) {
          this.blend(px, py, rgb, clamp(r + 0.3 - d, 0, 1));
        }
      }
    }
  }

  capsule(a, b, r, fill, outline = C_OUTLINE, glow = null) {
    const x1 = a[0], y1 = a[1], x2 = b[0], y2 = b[1];
    const pad = Math.ceil(r + (glow ? 7 : 3));
    const minX = Math.max(0, Math.floor(Math.min(x1, x2) - pad));
    const maxX = Math.min(this.w - 1, Math.ceil(Math.max(x1, x2) + pad));
    const minY = Math.max(0, Math.floor(Math.min(y1, y2) - pad));
    const maxY = Math.min(this.h - 1, Math.ceil(Math.max(y1, y2) + pad));
    const vx = x2 - x1;
    const vy = y2 - y1;
    const vv = vx * vx + vy * vy || 0.0001;
    for (let py = minY; py <= maxY; py++) {
      for (let px = minX; px <= maxX; px++) {
        const t = clamp(((px - x1) * vx + (py - y1) * vy) / vv, 0, 1);
        const d = Math.hypot(px - (x1 + t * vx), py - (y1 + t * vy));
        if (glow && d < r + 6.5) {
          const ga = clamp((r + 6.0 - d) / 5.5, 0, 1) * 0.48;
          this.blend(px, py, glow, ga);
        }
        if (outline && d < r + 2.0) {
          this.blend(px, py, outline, clamp(r + 1.5 - d, 0, 1));
        }
        if (d < r + 0.6) {
          this.blend(px, py, fill, clamp(r + 0.2 - d, 0, 1));
        }
      }
    }
  }

  capsuleTaper(a, b, r1, r2, fill, outline = C_OUTLINE, glow = null) {
    const x1 = a[0], y1 = a[1], x2 = b[0], y2 = b[1];
    const maxR = Math.max(r1, r2);
    const pad = Math.ceil(maxR + (glow ? 7 : 3));
    const minX = Math.max(0, Math.floor(Math.min(x1, x2) - pad));
    const maxX = Math.min(this.w - 1, Math.ceil(Math.max(x1, x2) + pad));
    const minY = Math.max(0, Math.floor(Math.min(y1, y2) - pad));
    const maxY = Math.min(this.h - 1, Math.ceil(Math.max(y1, y2) + pad));
    const vx = x2 - x1;
    const vy = y2 - y1;
    const vv = vx * vx + vy * vy || 0.0001;
    for (let py = minY; py <= maxY; py++) {
      for (let px = minX; px <= maxX; px++) {
        const t = clamp(((px - x1) * vx + (py - y1) * vy) / vv, 0, 1);
        const r = lerp(r1, r2, t);
        const d = Math.hypot(px - (x1 + t * vx), py - (y1 + t * vy));
        if (glow && d < r + 6.5) {
          const ga = clamp((r + 6.0 - d) / 5.5, 0, 1) * 0.48;
          this.blend(px, py, glow, ga);
        }
        if (outline && d < r + 2.0) {
          this.blend(px, py, outline, clamp(r + 1.5 - d, 0, 1));
        }
        if (d < r + 0.6) {
          this.blend(px, py, fill, clamp(r + 0.2 - d, 0, 1));
        }
      }
    }
  }

  ellipse(cx, cy, rx, ry, angle, fill, outline = C_OUTLINE, glow = null) {
    const pad = Math.ceil(Math.max(rx, ry) + (glow ? 7 : 4));
    const minX = Math.max(0, Math.floor(cx - pad));
    const maxX = Math.min(this.w - 1, Math.ceil(cx + pad));
    const minY = Math.max(0, Math.floor(cy - pad));
    const maxY = Math.min(this.h - 1, Math.ceil(cy + pad));
    const ca = Math.cos(-angle), sa = Math.sin(-angle);
    for (let py = minY; py <= maxY; py++) {
      for (let px = minX; px <= maxX; px++) {
        const dx = px - cx, dy = py - cy;
        const lx = (dx * ca - dy * sa) / rx;
        const ly = (dx * sa + dy * ca) / ry;
        const nd = Math.hypot(lx, ly);
        const dApprox = (nd - 1) * Math.min(rx, ry);
        if (glow && dApprox < 6.0) {
          this.blend(px, py, glow, clamp((6.0 - dApprox) / 6.0, 0, 1) * 0.42);
        }
        if (outline && dApprox < 1.8) {
          this.blend(px, py, outline, clamp(1.3 - dApprox, 0, 1));
        }
        if (dApprox < 0.6) {
          this.blend(px, py, fill, clamp(0.2 - dApprox, 0, 1));
        }
      }
    }
  }

  drawGridAndFrame(phase, isPeakBottom) {
    // Architectural grid
    for (let x = 20; x < W; x += 20) {
      this.rect(x, 0, 1, H - 16, C_GRID, 0.75);
    }
    for (let y = 20; y < H - 16; y += 20) {
      this.rect(0, y, W, 1, C_GRID, 0.75);
    }
    // Floor datum
    this.rect(20, 180, W - 40, 2, C_FLOOR, 1);
    // Subtle corner datum ticks
    this.rect(14, 14, 8, 1, C_FLOOR, 0.9);
    this.rect(14, 14, 1, 8, C_FLOOR, 0.9);
    this.rect(W - 22, 14, 8, 1, C_FLOOR, 0.9);
    this.rect(W - 15, 14, 1, 8, C_FLOOR, 0.9);

    // Phase progress bar along bottom edge (Swiss minimalist tempo strip)
    this.rect(24, 200, W - 48, 4, C_TRACK, 1);
    const barW = (W - 48) * phase;
    this.rect(24, 200, barW, 4, isPeakBottom ? C_PRIME : C_OUTLINE, 0.92);
    this.circle(24 + barW, 202, 4, C_PRIME, C_WHITE, 1.2);
  }

  barbellPlate(cx, cy, radius = 14) {
    this.circle(cx, cy, radius, C_PROP_DARK, C_OUTLINE, 1);
    this.circle(cx, cy, radius * 0.62, [74, 71, 66], null, 0);
    this.circle(cx, cy, 3.2, C_WHITE, C_OUTLINE, 1);
  }

  dumbbell(cx, cy, angle = 0) {
    const dx = Math.cos(angle) * 7;
    const dy = Math.sin(angle) * 7;
    this.line(cx - dx, cy - dy, cx + dx, cy + dy, 4, C_OUTLINE, 1);
    this.circle(cx - dx, cy - dy, 5.2, C_PROP_DARK, C_OUTLINE, 1);
    this.circle(cx + dx, cy + dy, 5.2, C_PROP_DARK, C_OUTLINE, 1);
  }
}

/** Draw color selector for muscle segment */
function segStyle(group, primarySet, synSet, intensity) {
  const isP = primarySet.has(group);
  const isS = synSet.has(group);
  if (isP) {
    const blend = 0.72 + 0.28 * intensity;
    const fill = [
      Math.round(lerp(220, C_PRIME[0], blend)),
      Math.round(lerp(90, C_PRIME[1], blend)),
      Math.round(lerp(75, C_PRIME[2], blend)),
    ];
    return { fill, glow: C_PRIME_SOFT };
  }
  if (isS) {
    return { fill: C_SYN, glow: null };
  }
  return { fill: C_BODY, glow: null };
}

function drawHead(c, cx, cy, r = 9.5) {
  c.circle(cx, cy, r, C_BODY, C_OUTLINE, 1.5);
  c.circle(cx + 3, cy - 1, 1.3, C_OUTLINE, null, 0);
}

function drawShoe(c, ankleX, floorY, dir = 1) {
  c.capsule([ankleX - 3 * dir, floorY - 5], [ankleX + 10 * dir, floorY - 4.5], 3.8, C_PROP_DARK, C_OUTLINE);
}

function drawFrontLegs(c, floorY, styleQuads = null, styleCalves = null, spread = 12) {
  const lx = 160 - spread, rx = 160 + spread;
  const qFill = styleQuads ? styleQuads.fill : C_BODY;
  const qGlow = styleQuads ? styleQuads.glow : null;
  const cFill = styleCalves ? styleCalves.fill : C_BODY;
  const cGlow = styleCalves ? styleCalves.glow : null;
  // Calves first
  c.capsuleTaper([lx, 149], [lx, floorY - 8], 5.6, 4.1, cFill, C_OUTLINE, cGlow);
  c.capsuleTaper([rx, 149], [rx, floorY - 8], 5.6, 4.1, cFill, C_OUTLINE, cGlow);
  // Shoes
  drawShoe(c, lx, floorY, -0.5);
  drawShoe(c, rx, floorY, 0.5);
  // Quads
  c.capsuleTaper([lx, 121], [lx, 149], 7.4, 5.4, qFill, C_OUTLINE, qGlow);
  c.capsuleTaper([rx, 121], [rx, 149], 7.4, 5.4, qFill, C_OUTLINE, qGlow);
  // Pelvis bridge
  c.capsule([lx + 1, 118], [rx - 1, 118], 7.6, C_BODY, C_OUTLINE);
}

function drawFrontTorso(c, hipY, shoulderY, chestStyle = null, torsoStyle = null) {
  const tFill = torsoStyle ? torsoStyle.fill : C_BODY;
  const tGlow = torsoStyle ? torsoStyle.glow : null;
  // Tapered athletic V-torso (waist 10.5 -> upper chest 17)
  c.capsuleTaper([160, hipY], [160, shoulderY + 2], 10.6, 16.4, tFill, C_OUTLINE, tGlow);
  if (chestStyle) {
    // Crisp sculpted pectoral plates instead of dots
    c.ellipse(150.5, shoulderY + 9, 8.6, 6.2, -0.14, chestStyle.fill, C_OUTLINE, chestStyle.glow);
    c.ellipse(169.5, shoulderY + 9, 8.6, 6.2, 0.14, chestStyle.fill, C_OUTLINE, chestStyle.glow);
  }
}

/** Draw crisp scene per exercise demoPattern */
function renderScene(c, pattern, p, primarySet, synSet) {
  const S = (g) => segStyle(g, primarySet, synSet, p);

  // Utility helpers for drawing a side-view human cleanly
  const floorY = 180;

  switch (pattern) {
    case 'squat':
    case 'goblet-squat': {
      const ankle = [160, floorY - 7];
      const hip = mix2([155, 102], [126, 134], p);
      const knee = solveIK(ankle[0], ankle[1], hip[0], hip[1], 40, 40, 1);
      const shoulder = mix2([158, 58], [156, 86], p);
      const head = [shoulder[0] + 6, shoulder[1] - 16];
      const hand = pattern === 'goblet-squat'
        ? [shoulder[0] + 22, shoulder[1] + 10]
        : [shoulder[0] - 4, shoulder[1] + 2];
      const elbow = solveIK(shoulder[0], shoulder[1], hand[0], hand[1], 20, 18, -1);

      if (pattern === 'squat') {
        c.dashedLine(154, 44, 154, 102, C_PATH);
        c.rect(112, 48, 4, 132, C_PROP, 0.45);
      }

      drawShoe(c, ankle[0], floorY, 1);
      c.capsule(ankle, [knee[0] + 3, knee[1] + 1], 5.5, C_BODY_SHADE, C_OUTLINE);
      c.capsuleTaper(ankle, knee, 4.4, 5.8, S('calves').fill, C_OUTLINE, S('calves').glow);
      const q = S('quads');
      const h = S('hamstrings');
      c.capsuleTaper(knee, hip, 6.2, 8.2, q.fill, C_OUTLINE, q.glow);
      if (primarySet.has('hamstrings') || synSet.has('hamstrings')) {
        c.capsule(mix2(knee, hip, 0.15), mix2(knee, hip, 0.85), 4.2, h.fill, null, h.glow);
      }
      c.circle(hip[0] - 3, hip[1], 7.8, S('glutes').fill, C_OUTLINE, 1.4);
      c.capsuleTaper(hip, shoulder, 8.8, 10.6, S('lower-back').fill, C_OUTLINE, S('lower-back').glow);
      c.capsule(mix2(hip, shoulder, 0.18), mix2(hip, shoulder, 0.7), 6.2, S('abs').fill, null, S('abs').glow);
      drawHead(c, head[0], head[1]);
      c.capsule(shoulder, elbow, 4.5, C_BODY, C_OUTLINE);
      c.capsule(elbow, hand, 4, C_BODY, C_OUTLINE);

      if (pattern === 'goblet-squat') {
        c.dumbbell(hand[0], hand[1], Math.PI / 2);
      } else {
        c.barbellPlate(shoulder[0] - 3, shoulder[1] - 3, 13);
      }
      break;
    }

    case 'rdl':
    case 'db-rdl':
    case 'good-morning': {
      const ankle = [148, floorY - 4];
      const hip = mix2([150, 102], [122, 106], p);
      const knee = mix2([154, 140], [148, 141], p);
      const shoulder = mix2([152, 58], [190, 96], p);
      const head = [shoulder[0] + lerp(3, 15, p), shoulder[1] - lerp(15, 7, p)];
      const hand = pattern === 'good-morning'
        ? [shoulder[0] - 4, shoulder[1] + 2]
        : mix2([158, 108], [176, 148], p);
      const elbow = solveIK(shoulder[0], shoulder[1], hand[0], hand[1], 22, 22, -1);

      c.dashedLine(176, 106, 176, 152, C_PATH);
      c.capsule(ankle, knee, 5.2, S('calves').fill, C_OUTLINE, S('calves').glow);
      // Posterior thigh hamstrings prominently lit
      const h = S('hamstrings');
      c.capsule(knee, hip, 7.6, h.fill, C_OUTLINE, h.glow);
      c.circle(hip[0] - 2, hip[1], 8.2, S('glutes').fill, C_OUTLINE, 1.5);
      // Torso (erectors highlighted)
      c.capsule(hip, shoulder, 9.5, S('lower-back').fill, C_OUTLINE, S('lower-back').glow);
      drawHead(c, head[0], head[1]);
      c.capsule(shoulder, elbow, 4.5, C_BODY, C_OUTLINE);
      c.capsule(elbow, hand, 4, C_BODY, C_OUTLINE);

      if (pattern === 'db-rdl') {
        c.dumbbell(hand[0], hand[1], 0);
      } else if (pattern === 'good-morning') {
        c.barbellPlate(shoulder[0] - 3, shoulder[1] - 2, 13);
      } else {
        c.barbellPlate(hand[0], hand[1], 14);
      }
      break;
    }

    case 'deadlift': {
      const ankle = [148, floorY - 7];
      const hip = mix2([152, 102], [116, 128], p);
      const knee = mix2([156, 140], [164, 144], p);
      const shoulder = mix2([154, 58], [176, 104], p);
      const hand = mix2([160, 108], [176, 165], p);
      const head = [shoulder[0] + lerp(4, 12, p), shoulder[1] - lerp(15, 9, p)];

      c.dashedLine(176, 108, 176, 166, C_PATH);
      drawShoe(c, ankle[0], floorY, 1);
      c.capsuleTaper(ankle, knee, 4.4, 5.6, S('calves').fill, C_OUTLINE);
      c.capsuleTaper(knee, hip, 6.2, 8.2, S('hamstrings').fill, C_OUTLINE, S('hamstrings').glow);
      c.circle(hip[0] - 2, hip[1], 8.2, S('glutes').fill, C_OUTLINE, 1.5);
      c.capsuleTaper(hip, shoulder, 8.8, 10.6, S('lower-back').fill, C_OUTLINE, S('lower-back').glow);
      drawHead(c, head[0], head[1]);
      c.capsule(shoulder, hand, 4.4, S('forearms').fill, C_OUTLINE, S('forearms').glow);
      c.barbellPlate(hand[0], Math.min(floorY - 14, hand[1]), 14);
      break;
    }

    case 'bench-press':
    case 'incline-db-press':
    case 'skullcrusher': {
      const isInc = pattern === 'incline-db-press';
      const benchY = 132;
      // Bench frame
      if (isInc) {
        c.line(108, 134, 174, 88, 10, C_PROP, 1);
        c.rect(112, 134, 6, 46, C_PROP, 1);
        c.rect(164, 96, 6, 84, C_PROP, 1);
        c.rect(176, 136, 40, 8, C_PROP, 1);
        c.rect(206, 140, 6, 40, C_PROP, 1);
      } else {
        c.rect(96, benchY, 124, 10, C_PROP, 1);
        c.rect(108, benchY + 10, 8, 38, C_PROP, 1);
        c.rect(198, benchY + 10, 8, 38, C_PROP, 1);
      }
      // Body
      const hip = isInc ? [146, 124] : [168, benchY - 6];
      const shoulder = isInc ? [116, 94] : [118, benchY - 10];
      const knee = isInc ? [196, 128] : [206, benchY - 6];
      const foot = [knee[0] + 10, floorY - 3];
      const head = isInc ? [shoulder[0] - 12, shoulder[1] - 13] : [shoulder[0] - 16, shoulder[1] + 2];

      let hand, elbow;
      if (pattern === 'skullcrusher') {
        hand = mix2([shoulder[0] - 4, shoulder[1] - 48], [shoulder[0] - 24, shoulder[1] - 14], p);
        elbow = mix2([shoulder[0] - 3, shoulder[1] - 24], [shoulder[0] - 8, shoulder[1] - 24], p);
      } else if (isInc) {
        hand = mix2([shoulder[0] + 16, shoulder[1] - 48], [shoulder[0] + 10, shoulder[1] - 12], p);
        elbow = solveIK(shoulder[0], shoulder[1], hand[0], hand[1], 24, 24, 1);
      } else {
        hand = mix2([shoulder[0] + 6, shoulder[1] - 54], [shoulder[0] + 14, shoulder[1] - 10], p);
        elbow = solveIK(shoulder[0], shoulder[1], hand[0], hand[1], 24, 24, 1);
      }

      // Dashed motion arc
      c.dashedLine(
        pattern === 'skullcrusher' ? shoulder[0] - 4 : hand[0],
        isInc ? 46 : 68,
        pattern === 'skullcrusher' ? shoulder[0] - 24 : hand[0],
        isInc ? 82 : 112,
        C_PATH,
      );

      // Legs
      drawShoe(c, foot[0], floorY, 1);
      c.capsuleTaper([foot[0], floorY - 7], knee, 4.4, 5.6, C_BODY, C_OUTLINE);
      c.capsuleTaper(knee, hip, 6.2, 7.6, C_BODY, C_OUTLINE);
      // Torso + clear prominent chest mound
      c.capsuleTaper(hip, shoulder, 8.6, 10.6, C_BODY, C_OUTLINE);
      const chestStyle = S('chest');
      c.ellipse(shoulder[0] + (isInc ? 9 : 11), shoulder[1] - (isInc ? 8 : 10), 10.5, 6.2, isInc ? -0.58 : -0.1, chestStyle.fill, C_OUTLINE, chestStyle.glow);
      drawHead(c, head[0], head[1], 9);
      // Arm drawn behind barbell plate
      const armColor = S('triceps');
      c.capsule(shoulder, elbow, 5, pattern === 'skullcrusher' ? C_BODY : S('front-delts').fill, C_OUTLINE, S('front-delts').glow);
      c.capsule(elbow, hand, 4.2, armColor.fill, C_OUTLINE, armColor.glow);

      if (pattern === 'bench-press') {
        c.barbellPlate(hand[0], hand[1] - 4, 12.5);
      } else {
        c.dumbbell(hand[0], hand[1], 0);
      }
      break;
    }

    case 'push-up': {
      const foot = [92, floorY - 5];
      const hand = [212, floorY - 4];
      const shoulder = mix2([208, 128], [212, 162], p);
      const hip = mix2([150, 148], [150, 166], p);
      const head = [shoulder[0] + 15, shoulder[1] - 5];
      const elbow = solveIK(shoulder[0], shoulder[1], hand[0], hand[1], 24, 24, -1);

      c.dashedLine(shoulder[0], 126, shoulder[0], 164, C_PATH);
      c.capsule(foot, hip, 6.2, C_BODY, C_OUTLINE);
      c.capsule(hip, shoulder, 8.8, S('abs').fill, C_OUTLINE, S('abs').glow);
      c.circle(shoulder[0] - 4, shoulder[1] + 5, 7.6, S('chest').fill, C_OUTLINE, 1.4);
      drawHead(c, head[0], head[1], 8.5);
      c.capsule(shoulder, elbow, 4.6, S('triceps').fill, C_OUTLINE, S('triceps').glow);
      c.capsule(elbow, hand, 4.1, C_BODY, C_OUTLINE);
      break;
    }

    case 'machine-press':
    case 'seated-row': {
      const isPush = pattern === 'machine-press';
      const seatY = 132;
      c.rect(126, seatY, 44, 8, C_PROP, 1);
      c.rect(144, seatY + 8, 8, 40, C_PROP, 1);
      if (isPush) {
        c.rect(122, 68, 8, 66, C_PROP, 1);
        c.rect(226, 48, 22, 132, C_PROP, 0.35);
      } else {
        c.rect(240, 56, 20, 124, C_PROP, 0.45);
        c.line(212, 140, 236, 174, 6, C_PROP, 1);
      }

      const hip = [146, seatY - 6];
      const knee = [188, seatY - 6];
      const foot = [isPush ? 196 : 226, isPush ? floorY - 4 : 158];
      const shoulder = [144, 82];
      const head = [shoulder[0], shoulder[1] - 16];
      const hand = isPush
        ? mix2([212, 86], [164, 86], p)
        : mix2([226, 92], [162, 102], p);
      const elbow = solveIK(shoulder[0], shoulder[1], hand[0], hand[1], 24, 24, 1);

      if (!isPush) c.line(hand[0], hand[1], 242, 92, 2, C_PROP_DARK, 0.9);
      c.dashedLine(162, isPush ? 86 : 102, 224, isPush ? 86 : 92, C_PATH);

      c.capsule(foot, knee, 5, C_BODY, C_OUTLINE);
      c.capsule(knee, hip, 6.8, C_BODY, C_OUTLINE);
      c.capsule(hip, shoulder, 9.2, isPush ? S('chest').fill : S('lats').fill, C_OUTLINE, isPush ? S('chest').glow : S('lats').glow);
      if (!isPush) c.circle(shoulder[0] + 2, shoulder[1] + 10, 8, S('upper-back').fill, null, 0);
      drawHead(c, head[0], head[1], 9);
      c.capsule(shoulder, elbow, 4.8, isPush ? S('triceps').fill : S('biceps').fill, C_OUTLINE, isPush ? S('triceps').glow : S('biceps').glow);
      c.capsule(elbow, hand, 4.2, C_BODY, C_OUTLINE);
      if (isPush) c.line(hand[0], hand[1], hand[0], 56, 4.5, C_PROP_DARK, 1);
      break;
    }

    case 'pull-up':
    case 'dead-hang':
    case 'hanging-leg-raise': {
      // Bar overhead
      c.rect(96, 30, 128, 6, C_PROP_DARK, 1);
      c.rect(96, 30, 6, 150, C_PROP, 0.4);
      c.rect(218, 30, 6, 150, C_PROP, 0.4);

      const moveY = pattern === 'pull-up' ? lerp(0, 42, 1 - p) : 42;
      const handL = [132, 34];
      const handR = [188, 34];
      const shoulderL = [142, 62 + moveY];
      const shoulderR = [178, 62 + moveY];
      const midS = [160, 62 + moveY];
      const hip = [160, 108 + moveY];
      const knee = pattern === 'hanging-leg-raise'
        ? mix2([160, 146], [202, 106], p)
        : [160, 144 + moveY * 0.6];
      const foot = pattern === 'hanging-leg-raise'
        ? mix2([160, 174], [226, 94], p)
        : [160, Math.min(176, 172 + moveY * 0.3)];

      const elbowL = solveIK(shoulderL[0], shoulderL[1], handL[0], handL[1], 24, 24, -1);
      const elbowR = solveIK(shoulderR[0], shoulderR[1], handR[0], handR[1], 24, 24, 1);

      if (pattern === 'pull-up') c.dashedLine(160, 42, 160, 88, C_PATH);
      if (pattern === 'hanging-leg-raise') c.dashedLine(160, 172, 224, 94, C_PATH);

      // Legs split cleanly left/right
      if (pattern === 'hanging-leg-raise') {
        c.capsule(knee, hip, 6.2, C_BODY, C_OUTLINE);
        c.capsule(foot, knee, 5, C_BODY, C_OUTLINE);
      } else {
        c.capsuleTaper([150, hip[1]], [150, Math.min(floorY - 8, 170 + moveY * 0.25)], 6.6, 4.4, C_BODY, C_OUTLINE);
        c.capsuleTaper([170, hip[1]], [170, Math.min(floorY - 8, 170 + moveY * 0.25)], 6.6, 4.4, C_BODY, C_OUTLINE);
        c.capsule([150, hip[1] - 2], [170, hip[1] - 2], 7.4, C_BODY, C_OUTLINE);
      }
      // Sculpted V-taper torso (lats / abs)
      const torsoColor = pattern === 'hanging-leg-raise' ? S('abs') : S('lats');
      c.capsuleTaper(hip, midS, 10.6, 17.5, torsoColor.fill, C_OUTLINE, torsoColor.glow);
      // Arms: UPPER arm = biceps, FOREARM = forearms!
      const upperArm = pattern === 'dead-hang' ? { fill: C_BODY, glow: null } : S('biceps');
      const foreArm = pattern === 'dead-hang' ? S('forearms') : { fill: C_BODY, glow: null };
      c.capsule(shoulderL, elbowL, 5.0, upperArm.fill, C_OUTLINE, upperArm.glow);
      c.capsule(elbowL, handL, 4.0, foreArm.fill, C_OUTLINE, foreArm.glow);
      c.capsule(shoulderR, elbowR, 5.0, upperArm.fill, C_OUTLINE, upperArm.glow);
      c.capsule(elbowR, handR, 4.0, foreArm.fill, C_OUTLINE, foreArm.glow);
      drawHead(c, 160, midS[1] - 16, 9);
      break;
    }

    case 'lat-pulldown': {
      // Pulley frame + seat + centered thigh pad
      c.rect(144, 22, 32, 8, C_PROP_DARK, 1);
      c.rect(130, 134, 60, 8, C_PROP, 1);
      c.rect(156, 142, 8, 38, C_PROP, 1);
      c.rect(136, 122, 48, 8, C_PROP_DARK, 0.85);

      const barY = lerp(42, 84, p);
      c.line(160, 30, 160, barY, 2, C_PROP_DARK, 1);
      c.line(118, barY, 202, barY, 4.5, C_PROP_DARK, 1);
      c.dashedLine(112, 42, 112, 84, C_PATH);

      const hip = [160, 128];
      const shoulderL = [142, 82];
      const shoulderR = [178, 82];
      const handL = [122, barY];
      const handR = [198, barY];
      const elbowL = solveIK(shoulderL[0], shoulderL[1], handL[0], handL[1], 24, 24, -1);
      const elbowR = solveIK(shoulderR[0], shoulderR[1], handR[0], handR[1], 24, 24, 1);

      drawShoe(c, 146, floorY, -0.4);
      drawShoe(c, 174, floorY, 0.4);
      c.capsuleTaper([146, 134], [146, floorY - 7], 5.8, 4.2, C_BODY_SHADE, C_OUTLINE);
      c.capsuleTaper([174, 134], [174, floorY - 7], 5.8, 4.2, C_BODY_SHADE, C_OUTLINE);
      c.capsuleTaper(hip, [160, 82], 10.6, 17.5, S('lats').fill, C_OUTLINE, S('lats').glow);
      // Upper arms = biceps (blue!), forearms neutral
      c.capsule(shoulderL, elbowL, 5.0, S('biceps').fill, C_OUTLINE, S('biceps').glow);
      c.capsule(elbowL, handL, 4.0, C_BODY, C_OUTLINE);
      c.capsule(shoulderR, elbowR, 5.0, S('biceps').fill, C_OUTLINE, S('biceps').glow);
      c.capsule(elbowR, handR, 4.0, C_BODY, C_OUTLINE);
      drawHead(c, 160, 66, 9);
      break;
    }

    case 'barbell-row':
    case 'db-row':
    case 'bent-rear-fly': {
      const ankle = [124, floorY - 4];
      const knee = [132, 140];
      const hip = [118, 108];
      const shoulder = [178, 92];
      const head = [shoulder[0] + 15, shoulder[1] - 7];
      const hand = pattern === 'bent-rear-fly'
        ? mix2([182, 142], [182, 92], p)
        : mix2([180, 144], [154, 108], p);
      const elbow = pattern === 'bent-rear-fly'
        ? mix2([180, 118], [178, 90], p)
        : solveIK(shoulder[0], shoulder[1], hand[0], hand[1], 24, 24, -1);

      c.dashedLine(180, 144, 154, 108, C_PATH);
      c.capsule(ankle, knee, 5.2, C_BODY, C_OUTLINE);
      c.capsule(knee, hip, 6.8, C_BODY, C_OUTLINE);
      const backM = pattern === 'bent-rear-fly' ? 'rear-delts' : 'lats';
      c.capsule(hip, shoulder, 9.5, S(backM).fill, C_OUTLINE, S(backM).glow);
      if (pattern !== 'bent-rear-fly') c.circle(shoulder[0] - 10, shoulder[1] + 2, 7.6, S('upper-back').fill, null, 0);
      drawHead(c, head[0], head[1], 8.5);
      c.capsule(shoulder, elbow, 4.8, S(pattern === 'bent-rear-fly' ? 'rear-delts' : 'biceps').fill, C_OUTLINE, S(pattern === 'bent-rear-fly' ? 'rear-delts' : 'biceps').glow);
      c.capsule(elbow, hand, 4.1, C_BODY, C_OUTLINE);
      if (pattern === 'barbell-row') {
        c.barbellPlate(hand[0], hand[1], 13);
      } else {
        c.dumbbell(hand[0], hand[1], 0);
      }
      break;
    }

    case 'chest-supported-row': {
      // Incline bench
      c.line(112, 134, 178, 86, 10, C_PROP, 1);
      c.rect(118, 136, 6, 44, C_PROP, 1);
      c.rect(168, 94, 6, 86, C_PROP, 1);

      const hip = [126, 124];
      const shoulder = [166, 88];
      const hand = mix2([168, 138], [148, 98], p);
      const elbow = solveIK(shoulder[0], shoulder[1], hand[0], hand[1], 24, 24, -1);
      c.dashedLine(168, 138, 148, 98, C_PATH);
      c.capsule([104, floorY - 4], hip, 6.2, C_BODY, C_OUTLINE);
      c.capsule(hip, shoulder, 9.2, S('upper-back').fill, C_OUTLINE, S('upper-back').glow);
      drawHead(c, shoulder[0] + 13, shoulder[1] - 11, 8.5);
      c.capsule(shoulder, elbow, 4.8, S('rear-delts').fill, C_OUTLINE, S('rear-delts').glow);
      c.capsule(elbow, hand, 4, C_BODY, C_OUTLINE);
      c.dumbbell(hand[0], hand[1], 0);
      break;
    }

    case 'inverted-row': {
      c.rect(108, 114, 104, 6, C_PROP_DARK, 1);
      c.rect(108, 114, 6, 66, C_PROP, 0.45);
      const hand = [148, 117];
      const foot = [226, floorY - 4];
      const shoulder = mix2([142, 160], [148, 128], p);
      const hip = mix2([182, 168], [186, 152], p);
      const elbow = solveIK(shoulder[0], shoulder[1], hand[0], hand[1], 20, 20, -1);
      c.dashedLine(142, 160, 148, 128, C_PATH);
      c.capsule(foot, hip, 6, C_BODY, C_OUTLINE);
      c.capsule(hip, shoulder, 9, S('upper-back').fill, C_OUTLINE, S('upper-back').glow);
      drawHead(c, shoulder[0] - 14, shoulder[1] - 4, 8.5);
      c.capsule(shoulder, elbow, 4.5, S('biceps').fill, C_OUTLINE);
      c.capsule(elbow, hand, 4, C_BODY, C_OUTLINE);
      break;
    }

    case 'face-pull':
    case 'reverse-fly': {
      // Cable column
      c.rect(236, 40, 20, 140, C_PROP, 0.4);
      const pulleyY = pattern === 'face-pull' ? 68 : 82;
      const hip = [126, 114];
      const shoulder = [126, 74];
      const hand = pattern === 'face-pull'
        ? mix2([210, 74], [122, 60], p)
        : mix2([208, 84], [116, 84], p);
      const elbow = pattern === 'face-pull'
        ? mix2([176, 76], [114, 72], p)
        : mix2([176, 88], [116, 94], p);
      c.line(hand[0], hand[1], 238, pulleyY, 2, C_PROP_DARK, 1);
      c.dashedLine(210, pulleyY, 122, pulleyY - 8, C_PATH);

      c.capsule([122, floorY - 4], hip, 6.2, C_BODY, C_OUTLINE);
      c.capsule(hip, shoulder, 9.2, S('upper-back').fill, C_OUTLINE, S('upper-back').glow);
      c.circle(shoulder[0], shoulder[1] + 2, 7.6, S('rear-delts').fill, C_OUTLINE, 1.4);
      drawHead(c, shoulder[0], shoulder[1] - 16, 9);
      c.capsule(shoulder, elbow, 4.8, S('rear-delts').fill, C_OUTLINE, S('rear-delts').glow);
      c.capsule(elbow, hand, 4, C_BODY, C_OUTLINE);
      break;
    }

    case 'cable-fly': {
      c.rect(58, 34, 14, 146, C_PROP, 0.35);
      c.rect(248, 34, 14, 146, C_PROP, 0.35);
      const handL = mix2([92, 64], [150, 108], p);
      const handR = mix2([228, 64], [170, 108], p);
      c.line(68, 48, handL[0], handL[1], 1.8, C_PROP_DARK, 0.9);
      c.line(252, 48, handR[0], handR[1], 1.8, C_PROP_DARK, 0.9);
      c.dashedLine(92, 64, 150, 108, C_PATH);
      c.dashedLine(228, 64, 170, 108, C_PATH);

      const shoulderL = [142, 78];
      const shoulderR = [178, 78];
      const elbowL = mix2([118, 76], [142, 104], p);
      const elbowR = mix2([202, 76], [178, 104], p);
      drawFrontLegs(c, floorY, null, null, 12);
      drawFrontTorso(c, 118, 78, S('chest'), null);
      drawHead(c, 160, 60, 9);
      c.capsule(shoulderL, elbowL, 4.8, C_BODY, C_OUTLINE);
      c.capsule(elbowL, handL, 4, C_BODY, C_OUTLINE);
      c.capsule(shoulderR, elbowR, 4.8, C_BODY, C_OUTLINE);
      c.capsule(elbowR, handR, 4, C_BODY, C_OUTLINE);
      break;
    }

    case 'ohp':
    case 'db-shoulder-press': {
      if (pattern === 'db-shoulder-press') {
        c.rect(136, 78, 10, 56, C_PROP, 1);
        c.rect(142, 130, 36, 8, C_PROP, 1);
        c.rect(158, 138, 8, 42, C_PROP, 1);
      }
      const shoulderL = [141, 80];
      const shoulderR = [179, 80];
      const topY = 30;
      const botY = 74;
      const y = lerp(botY, topY, p);
      const handL = [130, y];
      const handR = [190, y];
      const elbowL = solveIK(shoulderL[0], shoulderL[1], handL[0], handL[1], 24, 24, -1);
      const elbowR = solveIK(shoulderR[0], shoulderR[1], handR[0], handR[1], 24, 24, 1);

      c.dashedLine(128, topY, 128, botY, C_PATH);
      drawFrontLegs(c, floorY, null, null, 12);
      drawFrontTorso(c, 118, 78, null, null);
      // Draw arms first so front delt caps sit cleanly on top
      c.capsule(shoulderL, elbowL, 4.8, S('triceps').fill, C_OUTLINE, S('triceps').glow);
      c.capsule(elbowL, handL, 4, C_BODY, C_OUTLINE);
      c.capsule(shoulderR, elbowR, 4.8, S('triceps').fill, C_OUTLINE, S('triceps').glow);
      c.capsule(elbowR, handR, 4, C_BODY, C_OUTLINE);
      c.circle(shoulderL[0], shoulderL[1], 7.4, S('front-delts').fill, C_OUTLINE, 1.4);
      c.circle(shoulderR[0], shoulderR[1], 7.4, S('front-delts').fill, C_OUTLINE, 1.4);
      drawHead(c, 160, 62, 9);

      if (pattern === 'ohp') {
        c.line(108, y, 212, y, 4.5, C_PROP_DARK, 1);
        c.barbellPlate(108, y, 10);
        c.barbellPlate(212, y, 10);
      } else {
        c.dumbbell(handL[0], handL[1], 0);
        c.dumbbell(handR[0], handR[1], 0);
      }
      break;
    }

    case 'lateral-raise':
    case 'cable-lateral-raise': {
      const isCable = pattern === 'cable-lateral-raise';
      if (isCable) c.rect(92, 40, 16, 140, C_PROP, 0.4);
      const shoulderL = [141, 79];
      const shoulderR = [179, 79];
      const angle = lerp(Math.PI * 0.46, 0.04, p);
      const armLen = 44;
      const handL = isCable ? [136, 122] : [shoulderL[0] - Math.cos(angle) * armLen, shoulderL[1] + Math.sin(angle) * armLen];
      const handR = [shoulderR[0] + Math.cos(angle) * armLen, shoulderR[1] + Math.sin(angle) * armLen];
      if (isCable) c.line(104, 122, handR[0], handR[1], 1.8, C_PROP_DARK, 0.9);
      c.dashedLine(shoulderR[0] + 6, 122, shoulderR[0] + 44, 80, C_PATH);

      drawFrontLegs(c, floorY, null, null, 12);
      drawFrontTorso(c, 118, 78, null, null);
      c.capsule(shoulderL, handL, 4.4, C_BODY, C_OUTLINE);
      c.capsule(shoulderR, handR, 4.4, C_BODY, C_OUTLINE);
      c.circle(shoulderL[0], shoulderL[1], 7.8, S('side-delts').fill, C_OUTLINE, 1.4);
      c.circle(shoulderR[0], shoulderR[1], 7.8, S('side-delts').fill, C_OUTLINE, 1.4);
      drawHead(c, 160, 60, 9);
      if (!isCable) {
        c.dumbbell(handL[0], handL[1], Math.PI / 2);
        c.dumbbell(handR[0], handR[1], Math.PI / 2);
      }
      break;
    }

    case 'front-raise': {
      c.rect(108, 46, 14, 134, C_PROP, 0.35);
      const shoulder = [160, 76];
      const angle = lerp(Math.PI * 0.45, 0.0, p);
      const hand = [shoulder[0] + Math.cos(angle) * 44, shoulder[1] + Math.sin(angle) * 44];
      c.line(120, 152, hand[0], hand[1], 1.8, C_PROP_DARK, 0.9);
      c.dashedLine(166, 120, 204, 76, C_PATH);
      c.capsule([160, 124], [160, floorY - 3], 6.2, C_BODY, C_OUTLINE);
      c.capsule([160, 124], shoulder, 9.2, C_BODY, C_OUTLINE);
      c.circle(shoulder[0] + 2, shoulder[1] + 2, 7.6, S('front-delts').fill, C_OUTLINE, 1.4);
      drawHead(c, shoulder[0], shoulder[1] - 16, 9);
      c.capsule(shoulder, hand, 4.5, C_BODY, C_OUTLINE);
      break;
    }

    case 'shrug':
    case 'db-shrug':
    case 'upright-row': {
      const lift = lerp(0, pattern === 'upright-row' ? 32 : 11, p);
      const shoulderL = [140, 80 - lift * (pattern === 'upright-row' ? 0.3 : 1)];
      const shoulderR = [180, 80 - lift * (pattern === 'upright-row' ? 0.3 : 1)];
      const trapL = [148, 70 - lift * 0.5];
      const trapR = [172, 70 - lift * 0.5];
      const handL = pattern === 'upright-row' ? [146, 124 - lift] : [132, 126 - lift];
      const handR = pattern === 'upright-row' ? [174, 124 - lift] : [188, 126 - lift];
      const elbowL = pattern === 'upright-row' ? [120, 102 - lift * 0.8] : [136, 103 - lift];
      const elbowR = pattern === 'upright-row' ? [200, 102 - lift * 0.8] : [184, 103 - lift];

      c.capsule([148, 124], [148, floorY - 3], 6, C_BODY, C_OUTLINE);
      c.capsule([172, 124], [172, floorY - 3], 6, C_BODY, C_OUTLINE);
      c.capsule([160, 124], [160, 80], 13, C_BODY, C_OUTLINE);
      // Trap ridges lit arterial red!
      c.capsule(shoulderL, [160, 66 - lift * 0.45], 6.4, S('traps').fill, C_OUTLINE, S('traps').glow);
      c.capsule(shoulderR, [160, 66 - lift * 0.45], 6.4, S('traps').fill, C_OUTLINE, S('traps').glow);
      void trapL; void trapR;
      drawHead(c, 160, 60, 9);
      c.capsule(shoulderL, elbowL, 4.6, C_BODY, C_OUTLINE);
      c.capsule(elbowL, handL, 4.1, C_BODY, C_OUTLINE);
      c.capsule(shoulderR, elbowR, 4.6, C_BODY, C_OUTLINE);
      c.capsule(elbowR, handR, 4.1, C_BODY, C_OUTLINE);
      if (pattern === 'shrug' || pattern === 'upright-row') {
        c.line(118, handL[1], 202, handR[1], 4.5, C_PROP_DARK, 1);
        c.barbellPlate(116, handL[1], 11);
        c.barbellPlate(204, handR[1], 11);
      } else {
        c.dumbbell(handL[0], handL[1], Math.PI / 2);
        c.dumbbell(handR[0], handR[1], Math.PI / 2);
      }
      break;
    }

    case 'curl':
    case 'cable-curl':
    case 'incline-curl': {
      const isInc = pattern === 'incline-curl';
      const isCab = pattern === 'cable-curl';
      if (isInc) {
        c.line(118, 134, 152, 74, 10, C_PROP, 1);
        c.rect(126, 134, 6, 46, C_PROP, 1);
      }
      if (isCab) c.rect(226, 40, 18, 140, C_PROP, 0.4);
      const shoulder = isInc ? [146, 86] : [156, 76];
      const hip = isInc ? [168, 124] : [156, 120];
      const elbow = isInc ? [144, 112] : [158, 104];
      const angle = lerp(Math.PI * 0.48, -Math.PI * 0.36, p);
      const hand = [elbow[0] + Math.cos(angle) * 26, elbow[1] + Math.sin(angle) * 26];
      if (isCab) c.line(hand[0], hand[1], 228, 158, 1.8, C_PROP_DARK, 0.9);
      c.dashedLine(elbow[0] + 4, elbow[1] + 24, elbow[0] + 10, elbow[1] - 24, C_PATH);

      if (isInc) {
        c.capsule([208, floorY - 4], [202, 132], 5.2, C_BODY, C_OUTLINE);
        c.capsule([202, 132], hip, 6.8, C_BODY, C_OUTLINE);
      } else {
        c.capsule([156, floorY - 4], hip, 6.2, C_BODY, C_OUTLINE);
      }
      c.capsule(hip, shoulder, 9.2, C_BODY, C_OUTLINE);
      drawHead(c, shoulder[0], shoulder[1] - 16, 9);
      c.capsule(shoulder, elbow, 5.4, S('biceps').fill, C_OUTLINE, S('biceps').glow);
      c.capsule(elbow, hand, 4.3, S('forearms').fill, C_OUTLINE, S('forearms').glow);
      if (pattern === 'curl') c.barbellPlate(hand[0], hand[1], 9);
      else c.dumbbell(hand[0], hand[1], 0);
      break;
    }

    case 'pushdown':
    case 'overhead-extension': {
      const isOH = pattern === 'overhead-extension';
      c.rect(222, 34, 18, 146, C_PROP, 0.4);
      const hip = [148, 120];
      const shoulder = [148, 76];
      const elbow = isOH ? [154, 52] : [156, 102];
      const hand = isOH
        ? mix2([136, 66], [190, 42], p)
        : mix2([176, 86], [160, 128], p);
      c.line(hand[0], hand[1], 224, isOH ? 114 : 40, 1.8, C_PROP_DARK, 0.9);
      c.dashedLine(hand[0], hand[1], isOH ? 190 : 160, isOH ? 42 : 128, C_PATH);

      c.capsule([148, floorY - 4], hip, 6.2, C_BODY, C_OUTLINE);
      c.capsule(hip, shoulder, 9.2, C_BODY, C_OUTLINE);
      drawHead(c, shoulder[0], shoulder[1] - 16, 9);
      c.capsule(shoulder, elbow, 5.4, S('triceps').fill, C_OUTLINE, S('triceps').glow);
      c.capsule(elbow, hand, 4.2, C_BODY, C_OUTLINE);
      break;
    }

    case 'dip': {
      c.rect(120, 102, 80, 6, C_PROP_DARK, 1);
      c.rect(124, 108, 6, 72, C_PROP, 0.45);
      c.rect(190, 108, 6, 72, C_PROP, 0.45);
      const drop = lerp(0, 26, p);
      const hand = [160, 102];
      const shoulder = [160, 68 + drop];
      const hip = [150, 114 + drop];
      const elbow = [140, 86 + drop * 0.7];
      c.dashedLine(160, 68, 160, 94, C_PATH);
      c.capsule([144, 146 + drop * 0.5], hip, 6, C_BODY, C_OUTLINE);
      c.capsule(hip, shoulder, 9.5, S('chest').fill, C_OUTLINE, S('chest').glow);
      drawHead(c, shoulder[0] + 2, shoulder[1] - 16, 9);
      c.capsule(shoulder, elbow, 5, S('triceps').fill, C_OUTLINE, S('triceps').glow);
      c.capsule(elbow, hand, 4.2, C_BODY, C_OUTLINE);
      break;
    }

    case 'wrist-curl': {
      c.rect(98, 134, 96, 10, C_PROP, 1);
      c.rect(108, 144, 8, 36, C_PROP, 1);
      const elbow = [126, 126];
      const wrist = [184, 126];
      const hand = mix2([204, 138], [202, 110], p);
      c.dashedLine(204, 138, 202, 110, C_PATH);
      c.capsule(elbow, wrist, 6.8, S('forearms').fill, C_OUTLINE, S('forearms').glow);
      c.capsule(wrist, hand, 4.5, C_BODY, C_OUTLINE);
      c.dumbbell(hand[0], hand[1], 0);
      break;
    }

    case 'cable-crunch': {
      c.rect(228, 34, 16, 146, C_PROP, 0.4);
      const knee = [132, floorY - 5];
      const hip = [130, 132];
      const shoulder = mix2([150, 88], [176, 126], p);
      const hand = [shoulder[0] + 10, shoulder[1] - 8];
      c.line(hand[0], hand[1], 230, 42, 1.8, C_PROP_DARK, 0.9);
      c.dashedLine(150, 88, 176, 126, C_PATH);
      c.capsule([94, floorY - 5], knee, 5.2, C_BODY, C_OUTLINE);
      c.capsule(knee, hip, 6.8, C_BODY, C_OUTLINE);
      c.capsule(hip, shoulder, 9.5, S('abs').fill, C_OUTLINE, S('abs').glow);
      drawHead(c, shoulder[0] + 12, shoulder[1] - 10, 8.5);
      c.capsule(shoulder, hand, 4.2, C_BODY, C_OUTLINE);
      break;
    }

    case 'ab-wheel': {
      const knee = [96, floorY - 5];
      const hip = mix2([118, 130], [156, 152], p);
      const shoulder = mix2([168, 122], [218, 152], p);
      const wheel = mix2([168, floorY - 12], [238, floorY - 12], p);
      c.dashedLine(168, 168, 238, 168, C_PATH);
      c.capsule([62, floorY - 5], knee, 5.2, C_BODY, C_OUTLINE);
      c.capsule(knee, hip, 6.5, C_BODY, C_OUTLINE);
      c.capsule(hip, shoulder, 9, S('abs').fill, C_OUTLINE, S('abs').glow);
      drawHead(c, shoulder[0] + 10, shoulder[1] - 12, 8.5);
      c.capsule(shoulder, wheel, 4.2, C_BODY, C_OUTLINE);
      c.circle(wheel[0], wheel[1], 11, C_PROP_DARK, C_OUTLINE, 1.5);
      c.circle(wheel[0], wheel[1], 4, C_WHITE, C_OUTLINE, 1);
      break;
    }

    case 'plank':
    case 'side-plank': {
      const breath = Math.sin(p * Math.PI * 2) * 1.8;
      const foot = [88, floorY - 5];
      const elbow = [212, floorY - 5];
      const shoulder = [208, 148 + breath];
      const hip = [148, 152 + breath];
      c.capsule(foot, hip, 6.2, C_BODY, C_OUTLINE);
      const m = pattern === 'side-plank' ? 'obliques' : 'abs';
      c.capsule(hip, shoulder, 9.2, S(m).fill, C_OUTLINE, S(m).glow);
      drawHead(c, shoulder[0] + 15, shoulder[1] - 3, 8.5);
      c.capsule(shoulder, elbow, 4.5, C_BODY, C_OUTLINE);
      c.capsule(elbow, [elbow[0] + 16, elbow[1]], 4, C_BODY, C_OUTLINE);
      break;
    }

    case 'woodchopper': {
      c.rect(74, 38, 14, 142, C_PROP, 0.35);
      const hand = mix2([122, 66], [202, 126], p);
      c.line(82, 50, hand[0], hand[1], 1.8, C_PROP_DARK, 0.9);
      c.dashedLine(122, 66, 202, 126, C_PATH);
      c.capsule([148, 124], [148, floorY - 3], 6, C_BODY, C_OUTLINE);
      c.capsule([172, 124], [172, floorY - 3], 6, C_BODY, C_OUTLINE);
      c.capsule([160, 124], [160, 78], 13, S('obliques').fill, C_OUTLINE, S('obliques').glow);
      drawHead(c, 160, 60, 9);
      c.capsule([150, 82], hand, 4.2, C_BODY, C_OUTLINE);
      c.capsule([170, 82], hand, 4.2, C_BODY, C_OUTLINE);
      break;
    }

    case 'suitcase-carry': {
      const step = Math.sin(p * Math.PI * 2);
      const hip = [160, 118];
      c.capsule(hip, [160 + step * 16, floorY - 4], 6, C_BODY, C_OUTLINE);
      c.capsule(hip, [160 - step * 16, floorY - 4], 6, C_BODY_SHADE, C_OUTLINE);
      c.capsule(hip, [160, 74], 12.5, S('obliques').fill, C_OUTLINE, S('obliques').glow);
      drawHead(c, 160, 56, 9);
      c.capsule([144, 78], [134, 124], 4.5, S('forearms').fill, C_OUTLINE, S('forearms').glow);
      c.capsule([176, 78], [186, 116], 4.5, C_BODY, C_OUTLINE);
      c.dumbbell(134, 126, Math.PI / 2);
      break;
    }

    case 'hip-thrust':
    case 'glute-bridge': {
      const hasBench = pattern === 'hip-thrust';
      if (hasBench) {
        c.rect(78, 122, 40, 14, C_PROP, 1);
        c.rect(86, 136, 8, 44, C_PROP, 1);
      }
      const shoulder = hasBench ? [108, 116] : [96, floorY - 8];
      const foot = [226, floorY - 4];
      const hip = hasBench
        ? mix2([158, 152], [160, 116], p)
        : mix2([154, floorY - 8], [156, 134], p);
      const knee = hasBench
        ? mix2([216, 130], [218, 120], p)
        : mix2([196, 130], [212, 134], p);
      c.dashedLine(hip[0], hasBench ? 152 : 172, hip[0], hasBench ? 116 : 134, C_PATH);
      drawShoe(c, foot[0], floorY, 1);
      c.capsuleTaper([foot[0], floorY - 7], knee, 4.4, 5.6, C_BODY, C_OUTLINE);
      c.capsuleTaper(knee, hip, 6.2, 7.6, C_BODY, C_OUTLINE);
      c.capsuleTaper(hip, shoulder, 9.6, 10.4, S('glutes').fill, C_OUTLINE, S('glutes').glow);
      drawHead(c, shoulder[0] - 15, shoulder[1] - 6, 8.5);
      if (hasBench) c.barbellPlate(hip[0], hip[1] - 6, 12);
      break;
    }

    case 'split-squat':
    case 'lunge': {
      const hasBench = pattern === 'split-squat';
      if (hasBench) {
        c.rect(68, 130, 34, 10, C_PROP, 1);
        c.rect(76, 140, 8, 40, C_PROP, 1);
      }
      const footF = [194, floorY - 4];
      const footR = hasBench ? [90, 128] : [102, floorY - 4];
      const hip = mix2([152, 102], [152, 136], p);
      const kneeF = solveIK(footF[0], footF[1], hip[0], hip[1], 38, 38, 1);
      const kneeR = hasBench
        ? mix2([122, 136], [122, 166], p)
        : mix2([126, 142], [126, floorY - 6], p);
      const shoulder = [hip[0] + 6, hip[1] - 44];
      c.dashedLine(152, 102, 152, 136, C_PATH);
      c.capsule(footR, kneeR, 5, C_BODY_SHADE, C_OUTLINE);
      c.capsule(kneeR, hip, 6.5, C_BODY_SHADE, C_OUTLINE);
      c.capsule(footF, kneeF, 5.2, C_BODY, C_OUTLINE);
      c.capsule(kneeF, hip, 7.6, S('quads').fill, C_OUTLINE, S('quads').glow);
      c.circle(hip[0] - 2, hip[1], 8.2, S('glutes').fill, C_OUTLINE, 1.4);
      c.capsule(hip, shoulder, 9, C_BODY, C_OUTLINE);
      drawHead(c, shoulder[0] + 4, shoulder[1] - 16, 9);
      c.capsule(shoulder, [shoulder[0], shoulder[1] + 42], 4.2, C_BODY, C_OUTLINE);
      c.dumbbell(shoulder[0], shoulder[1] + 44, 0);
      break;
    }

    case 'pull-through': {
      c.rect(72, 46, 16, 134, C_PROP, 0.4);
      const hip = mix2([156, 104], [124, 112], p);
      const shoulder = mix2([158, 60], [186, 100], p);
      const hand = mix2([160, 108], [134, 128], p);
      c.line(86, 156, hand[0], hand[1], 1.8, C_PROP_DARK, 0.9);
      c.dashedLine(160, 108, 134, 128, C_PATH);
      c.capsule([156, floorY - 4], [156, 140], 5.2, C_BODY, C_OUTLINE);
      c.capsule([156, 140], hip, 7.5, S('hamstrings').fill, C_OUTLINE, S('hamstrings').glow);
      c.circle(hip[0] - 2, hip[1], 8.2, S('glutes').fill, C_OUTLINE, 1.4);
      c.capsule(hip, shoulder, 9.2, C_BODY, C_OUTLINE);
      drawHead(c, shoulder[0] + 6, shoulder[1] - 14, 9);
      c.capsule(shoulder, hand, 4.2, C_BODY, C_OUTLINE);
      break;
    }

    case 'leg-press': {
      c.line(84, 118, 126, 158, 10, C_PROP, 1); // backrest
      c.line(130, 162, 232, 82, 4, C_PROP, 0.5); // rail
      const hip = [132, 146];
      const foot = mix2([216, 90], [176, 122], p);
      const knee = solveIK(hip[0], hip[1], foot[0], foot[1], 44, 44, -1);
      c.line(foot[0] - 8, foot[1] - 18, foot[0] + 18, foot[1] + 12, 8, C_PROP_DARK, 1);
      c.dashedLine(176, 122, 216, 90, C_PATH);
      c.capsule(hip, [96, 110], 9.2, C_BODY, C_OUTLINE);
      drawHead(c, 86, 96, 8.5);
      c.capsule(hip, knee, 8, S('quads').fill, C_OUTLINE, S('quads').glow);
      c.capsule(knee, foot, 5.5, C_BODY, C_OUTLINE);
      break;
    }

    case 'leg-extension':
    case 'leg-curl': {
      const isExt = pattern === 'leg-extension';
      c.rect(112, 126, 54, 10, C_PROP, 1);
      c.rect(108, 76, 10, 56, C_PROP, 1);
      c.rect(134, 136, 8, 44, C_PROP, 1);
      const hip = [128, 118];
      const knee = [168, 118];
      const foot = isExt
        ? mix2([170, 162], [214, 118], p)
        : mix2([214, 118], [166, 162], p);
      c.dashedLine(170, 162, 214, 118, C_PATH);
      c.capsule(hip, [122, 78], 9, C_BODY, C_OUTLINE);
      drawHead(c, 122, 62, 9);
      c.capsule(hip, knee, 8, S(isExt ? 'quads' : 'hamstrings').fill, C_OUTLINE, S(isExt ? 'quads' : 'hamstrings').glow);
      c.capsule(knee, foot, 5.4, C_BODY, C_OUTLINE);
      c.circle(foot[0], foot[1], 5.5, C_PROP_DARK, C_OUTLINE, 1);
      break;
    }

    case 'back-extension': {
      c.line(108, floorY - 4, 152, 124, 6, C_PROP, 1);
      c.circle(152, 124, 8, C_PROP_DARK, C_OUTLINE, 1);
      const hip = [152, 118];
      const shoulder = mix2([202, 82], [186, 152], p);
      c.dashedLine(202, 82, 186, 152, C_PATH);
      c.capsule([104, floorY - 8], hip, 6.8, S('hamstrings').fill, C_OUTLINE);
      c.circle(hip[0], hip[1], 7.8, S('glutes').fill, C_OUTLINE, 1.4);
      c.capsule(hip, shoulder, 9.2, S('lower-back').fill, C_OUTLINE, S('lower-back').glow);
      drawHead(c, shoulder[0] + 12, shoulder[1] - 6, 8.5);
      break;
    }

    case 'nordic-curl': {
      const ankle = [96, floorY - 6];
      const knee = [132, floorY - 6];
      const angle = lerp(-Math.PI * 0.45, -0.18, p);
      const hip = [knee[0] + Math.cos(angle) * 44, knee[1] + Math.sin(angle) * 44];
      const shoulder = [knee[0] + Math.cos(angle) * 86, knee[1] + Math.sin(angle) * 86];
      c.rect(76, floorY - 12, 26, 6, C_PROP_DARK, 1);
      c.capsule(ankle, knee, 5.2, C_BODY, C_OUTLINE);
      c.capsule(knee, hip, 7.6, S('hamstrings').fill, C_OUTLINE, S('hamstrings').glow);
      c.capsule(hip, shoulder, 9, C_BODY, C_OUTLINE);
      drawHead(c, shoulder[0] + 10, shoulder[1] - 8, 8.5);
      break;
    }

    case 'hip-adduction':
    case 'cossack-squat': {
      const isCos = pattern === 'cossack-squat';
      const spread = isCos ? 54 : lerp(46, 10, p);
      const hip = isCos ? mix2([160, 114], [122, 146], p) : [160, 120];
      const footL = [160 - spread, floorY - 4];
      const footR = [160 + spread, floorY - 4];
      const kneeL = isCos ? solveIK(footL[0], footL[1], hip[0], hip[1], 36, 36, -1) : [160 - spread * 0.85, 146];
      const kneeR = isCos ? mix2([160 + spread * 0.6, 148], [164, 162], p) : [160 + spread * 0.85, 146];
      c.capsule(footL, kneeL, 5.2, C_BODY, C_OUTLINE);
      c.capsule(footR, kneeR, 5.2, C_BODY, C_OUTLINE);
      c.capsule(kneeL, hip, 7.4, S('adductors').fill, C_OUTLINE, S('adductors').glow);
      c.capsule(kneeR, hip, 7.4, S('adductors').fill, C_OUTLINE, S('adductors').glow);
      c.capsule(hip, [hip[0], hip[1] - 44], 10.5, C_BODY, C_OUTLINE);
      drawHead(c, hip[0], hip[1] - 60, 9);
      break;
    }

    case 'calf-raise':
    case 'seated-calf-raise': {
      const isSeated = pattern === 'seated-calf-raise';
      c.rect(134, 168, 52, 12, C_PROP, 1); // step
      const heelDrop = lerp(12, -16, p);
      const toe = [174, 168];
      const ankle = [148, 166 + heelDrop * 0.5];
      const knee = isSeated ? [152, 126 + heelDrop * 0.4] : [148, 122 + heelDrop * 0.4];
      c.dashedLine(148, 160, 148, 174, C_PATH);
      c.capsule(toe, ankle, 4.5, C_BODY, C_OUTLINE);
      c.capsule(ankle, knee, 7.2, S('calves').fill, C_OUTLINE, S('calves').glow);
      if (isSeated) {
        c.rect(92, 128, 48, 8, C_PROP, 1);
        c.capsule(knee, [114, 122], 7.5, C_BODY, C_OUTLINE);
        c.capsule([114, 122], [114, 78], 9, C_BODY, C_OUTLINE);
        c.dumbbell(knee[0], knee[1] - 10, 0);
        drawHead(c, 114, 62, 9);
      } else {
        const hip = [148, 84 + heelDrop * 0.4];
        c.capsule(knee, hip, 7.2, C_BODY, C_OUTLINE);
        c.capsule(hip, [148, 44 + heelDrop * 0.4], 9.2, C_BODY, C_OUTLINE);
        drawHead(c, 148, 28 + heelDrop * 0.4, 8.5);
      }
      break;
    }

    default: {
      // Clean fallback silhouette
      c.capsule([160, 124], [160, floorY - 3], 6.5, C_BODY, C_OUTLINE);
      c.capsule([160, 124], [160, 74], 12, S('chest').fill, C_OUTLINE, S('chest').glow);
      drawHead(c, 160, 56, 9);
    }
  }
}

// Parse exercise metadata cleanly from src/data/exercises.ts
const exercisesSrc = fs.readFileSync(path.resolve('src/data/exercises.ts'), 'utf8');
const entryRegex = /\{\s*id:\s*'([^']+)'[\s\S]*?primaryMuscles:\s*\[([^\]]*)\][\s\S]*?synergistMuscles:\s*\[([^\]]*)\][\s\S]*?demoPattern:\s*'([^']+)'/g;

const outDir = path.resolve('public/demos');
fs.mkdirSync(outDir, { recursive: true });

let count = 0;
let match;
while ((match = entryRegex.exec(exercisesSrc)) !== null) {
  const [, id, primRaw, synRaw, pattern] = match;
  const parseList = (raw) =>
    raw
      .split(',')
      .map((s) => s.trim().replace(/^'|'$/g, ''))
      .filter(Boolean);
  const primarySet = new Set(parseList(primRaw));
  const synSet = new Set(parseList(synRaw));

  const gif = GIFEncoder();
  let palette = null;

  for (let f = 0; f < FRAMES; f++) {
    const p = repPhase(f);
    const canvas = new Canvas(W, H);
    canvas.drawGridAndFrame(p, p > 0.85);
    renderScene(canvas, pattern, p, primarySet, synSet);

    if (!palette) {
      palette = quantize(canvas.data, 32);
    }
    const index = applyPalette(canvas.data, palette);
    gif.writeFrame(index, W, H, { palette, delay: DELAY_MS });
  }

  gif.finish();
  const outPath = path.join(outDir, `${id}.gif`);
  fs.writeFileSync(outPath, Buffer.from(gif.bytes()));
  count++;
}

console.log(`Generated ${count} animated exercise GIFs in public/demos/`);
