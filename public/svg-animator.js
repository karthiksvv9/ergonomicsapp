import { EXERCISES, SIT_BASE } from './exercises.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
export const ROUTINES = EXERCISES;

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v));
}

function easeInOut(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function el(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  return node;
}

function limbEnd(x, y, deg, length) {
  const rad = (deg * Math.PI) / 180;
  return {
    x: x + Math.sin(rad) * length,
    y: y + Math.cos(rad) * length,
  };
}

function taperedLimbPath(x1, y1, x2, y2, r1, r2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 0.001;
  const nx = -dy / len;
  const ny = dx / len;

  const p1x = x1 + nx * r1;
  const p1y = y1 + ny * r1;
  const p2x = x2 + nx * r2;
  const p2y = y2 + ny * r2;
  const p3x = x2 - nx * r2;
  const p3y = y2 - ny * r2;
  const p4x = x1 - nx * r1;
  const p4y = y1 - ny * r1;

  return [
    `M ${p1x.toFixed(1)} ${p1y.toFixed(1)}`,
    `L ${p2x.toFixed(1)} ${p2y.toFixed(1)}`,
    `A ${r2} ${r2} 0 0 0 ${p3x.toFixed(1)} ${p3y.toFixed(1)}`,
    `L ${p4x.toFixed(1)} ${p4y.toFixed(1)}`,
    `A ${r1} ${r1} 0 0 0 ${p1x.toFixed(1)} ${p1y.toFixed(1)}`,
    'Z',
  ].join(' ');
}

function resolveDefaultCamera(routine) {
  if (routine.camera) return routine.camera;
  if (routine.category === 'Neck') return 'face';
  if (routine.category === 'Eyes & Blink') return routine.eyeLensMode === 'horizon' ? 'upper' : 'face';
  if (routine.category === 'Wrists' || routine.category === 'Hydration & Breath') {
    return routine.posture === 'Standing' ? 'full' : 'upper';
  }
  if (routine.category === 'Shoulders') return 'upper';
  if (routine.category === 'Spine' && routine.posture === 'Seated') return 'upper';
  return 'full';
}

class Spring {
  constructor(value = 0, stiffness = 90, damping = 12) {
    this.value = value;
    this.velocity = 0;
    this.stiffness = stiffness;
    this.damping = damping;
  }

  step(target, dt) {
    const force = (target - this.value) * this.stiffness;
    const accel = force - this.velocity * this.damping;
    this.velocity += accel * dt;
    this.value += this.velocity * dt;
    return this.value;
  }
}

export class SvgErgoAnimator {
  constructor({ svgEl, onCueChange, onTimerTick }) {
    this.svg = svgEl;
    this.onCueChange = onCueChange;
    this.onTimerTick = onTimerTick;

    this.routine = EXERCISES[0];
    this.playing = true;
    this.speed = 1;
    this.cameraOverride = 'auto';
    this.elapsedSec = 0;
    this.lastFrameTs = null;
    this.rafId = null;

    this.hairSway = new Spring(0, 85, 8.5);
    this.hairBounce = new Spring(0, 120, 10.5);
    this.skirtSway = new Spring(0, 110, 10);
    this.prevHeadX = 172;
    this.prevHeadY = 112;

    this.cam = { x: 0, y: 0, w: 440, h: 290 };

    this.buildScene();
    this.snapCamera();
    this.renderPose(0, 0.016);
  }

  buildScene() {
    this.svg.innerHTML = '';

    const defs = el('defs');

    const glow = el('radialGradient', { id: 'stageGlow', cx: '50%', cy: '44%', r: '56%' });
    glow.appendChild(el('stop', { offset: '0%', 'stop-color': 'var(--accent)', 'stop-opacity': '0.13' }));
    glow.appendChild(el('stop', { offset: '100%', 'stop-color': 'var(--accent)', 'stop-opacity': '0' }));
    defs.appendChild(glow);

    const skinGrad = el('linearGradient', { id: 'skinGrad', x1: '0%', y1: '0%', x2: '0%', y2: '100%' });
    skinGrad.appendChild(el('stop', { offset: '0%', 'stop-color': '#FFEBE0' }));
    skinGrad.appendChild(el('stop', { offset: '100%', 'stop-color': '#FAD4C0' }));
    defs.appendChild(skinGrad);

    const hairGrad = el('linearGradient', { id: 'hairGrad', x1: '0%', y1: '0%', x2: '0%', y2: '100%' });
    hairGrad.appendChild(el('stop', { offset: '0%', 'stop-color': '#2E2640' }));
    hairGrad.appendChild(el('stop', { offset: '100%', 'stop-color': '#1D172B' }));
    defs.appendChild(hairGrad);

    const cardiganGrad = el('linearGradient', { id: 'cardiganGrad', x1: '0%', y1: '0%', x2: '0%', y2: '100%' });
    cardiganGrad.appendChild(el('stop', { offset: '0%', 'stop-color': 'var(--accent)', 'stop-opacity': '1' }));
    cardiganGrad.appendChild(el('stop', { offset: '100%', 'stop-color': 'var(--accent)', 'stop-opacity': '0.86' }));
    defs.appendChild(cardiganGrad);

    const irisGrad = el('linearGradient', { id: 'irisGrad', x1: '0%', y1: '0%', x2: '0%', y2: '100%' });
    irisGrad.appendChild(el('stop', { offset: '0%', 'stop-color': '#181336' }));
    irisGrad.appendChild(el('stop', { offset: '45%', 'stop-color': 'var(--accent)' }));
    irisGrad.appendChild(el('stop', { offset: '92%', 'stop-color': '#A5F3FC' }));
    defs.appendChild(irisGrad);

    const blushGrad = el('radialGradient', { id: 'blushGrad', cx: '50%', cy: '50%', r: '50%' });
    blushGrad.appendChild(el('stop', { offset: '0%', 'stop-color': '#FF7E8B', 'stop-opacity': '0.45' }));
    blushGrad.appendChild(el('stop', { offset: '100%', 'stop-color': '#FF7E8B', 'stop-opacity': '0' }));
    defs.appendChild(blushGrad);

    const glassClip = el('clipPath', { id: 'glassClip' });
    glassClip.appendChild(el('rect', { x: -7, y: -16, width: 14, height: 22, rx: 3.5 }));
    defs.appendChild(glassClip);

    const winClip = el('clipPath', { id: 'winClip' });
    winClip.appendChild(el('rect', { x: 298, y: 26, width: 108, height: 80, rx: 12 }));
    defs.appendChild(winClip);

    const lEyeClip = el('clipPath', { id: 'lEyeClip' });
    this.lEyeClipShape = el('path', { d: 'M-5.2 0.4 C-4.4 -5.4 4.4 -5.4 5.2 0.4 C4.4 5.4 -4.4 5.4 -5.2 0.4 Z' });
    lEyeClip.appendChild(this.lEyeClipShape);
    defs.appendChild(lEyeClip);

    const rEyeClip = el('clipPath', { id: 'rEyeClip' });
    this.rEyeClipShape = el('path', { d: 'M-5.2 0.4 C-4.4 -5.4 4.4 -5.4 5.2 0.4 C4.4 5.4 -4.4 5.4 -5.2 0.4 Z' });
    rEyeClip.appendChild(this.rEyeClipShape);
    defs.appendChild(rEyeClip);

    this.svg.appendChild(defs);

    // Ambient backdrop
    this.svg.appendChild(el('ellipse', { cx: 220, cy: 145, rx: 205, ry: 132, fill: 'url(#stageGlow)' }));

    // Floor & Walking Track
    this.floorShadow = el('ellipse', { cx: 196, cy: 263, rx: 66, ry: 4.5, fill: 'currentColor', opacity: 0.07 });
    this.floorLine = el('line', {
      x1: 24,
      y1: 263,
      x2: 416,
      y2: 263,
      stroke: 'currentColor',
      'stroke-opacity': 0.13,
      'stroke-width': 1.4,
      'stroke-linecap': 'round',
    });
    this.walkTrack = el('line', {
      x1: 30,
      y1: 271,
      x2: 410,
      y2: 271,
      stroke: 'var(--accent)',
      'stroke-opacity': 0.38,
      'stroke-width': 2.2,
      'stroke-dasharray': '12 14',
      'stroke-linecap': 'round',
      opacity: 0,
    });
    this.svg.append(this.floorShadow, this.floorLine, this.walkTrack);

    // Ergonomic Chair
    this.chairGroup = el('g', { fill: 'none', 'stroke-linecap': 'round' });
    this.chairGroup.appendChild(
      el('path', { d: 'M134 124 Q126 162 136 202', stroke: 'currentColor', 'stroke-opacity': 0.22, 'stroke-width': 6.5 })
    );
    this.chairGroup.appendChild(
      el('path', { d: 'M135 150 Q130 164 134 178', stroke: 'var(--accent)', 'stroke-opacity': 0.35, 'stroke-width': 2.8 })
    );
    this.chairGroup.appendChild(
      el('rect', { x: 134, y: 204, width: 78, height: 8.5, rx: 4.2, fill: 'currentColor', opacity: 0.2 })
    );
    this.chairGroup.appendChild(
      el('line', { x1: 172, y1: 212, x2: 172, y2: 255, stroke: 'currentColor', 'stroke-opacity': 0.2, 'stroke-width': 4 })
    );
    this.chairGroup.appendChild(
      el('path', { d: 'M148 261 L172 255 L196 261', stroke: 'currentColor', 'stroke-opacity': 0.22, 'stroke-width': 3.5 })
    );
    this.svg.appendChild(this.chairGroup);

    // Minimalist Desk
    this.deskGroup = el('g', { fill: 'none', 'stroke-linecap': 'round' });
    this.deskLeg1 = el('line', { x1: 370, y1: 194, x2: 370, y2: 262, stroke: 'currentColor', 'stroke-opacity': 0.18, 'stroke-width': 3.8 });
    this.deskLeg2 = el('line', { x1: 270, y1: 194, x2: 270, y2: 262, stroke: 'currentColor', 'stroke-opacity': 0.12, 'stroke-width': 3 });
    this.deskTopGroup = el('g');
    this.deskTopGroup.appendChild(el('rect', { x: 248, y: 188, width: 142, height: 6, rx: 3, fill: 'currentColor', opacity: 0.22 }));
    this.deskTopGroup.appendChild(
      el('rect', {
        x: 326,
        y: 122,
        width: 48,
        height: 46,
        rx: 6,
        fill: 'var(--surface)',
        stroke: 'currentColor',
        'stroke-opacity': 0.25,
        'stroke-width': 2.2,
      })
    );
    this.deskTopGroup.appendChild(el('rect', { x: 330, y: 126, width: 40, height: 36, rx: 3, fill: 'var(--accent)', opacity: 0.08 }));
    this.deskTopGroup.appendChild(el('path', { d: 'M335 133 L355 133 M335 140 L348 140', stroke: 'var(--accent)', 'stroke-opacity': 0.35, 'stroke-width': 2 }));
    this.deskTopGroup.appendChild(el('path', { d: 'M348 168 L348 188 M335 188 L361 188', stroke: 'currentColor', 'stroke-opacity': 0.24, 'stroke-width': 3.2 }));
    this.deskTopGroup.appendChild(el('rect', { x: 377, y: 175, width: 10, height: 13, rx: 2.5, fill: 'currentColor', opacity: 0.18 }));
    this.deskTopGroup.appendChild(el('path', { d: 'M382 175 Q376 166 374 170 Q378 171 382 175', fill: '#10b981', opacity: 0.6 }));
    this.deskTopGroup.appendChild(el('path', { d: 'M382 175 Q388 165 390 170 Q386 171 382 175', fill: '#10b981', opacity: 0.75 }));
    this.deskGroup.append(this.deskLeg1, this.deskLeg2, this.deskTopGroup);
    this.svg.appendChild(this.deskGroup);

    // Distant Horizon Window (20-20-20)
    this.horizonGroup = el('g', { opacity: 0 });
    this.horizonGroup.appendChild(
      el('rect', { x: 298, y: 26, width: 108, height: 80, rx: 12, fill: 'var(--surface)', stroke: 'var(--accent-border)', 'stroke-width': 1.5 })
    );
    this.horizonGroup.appendChild(el('rect', { x: 298, y: 26, width: 108, height: 80, rx: 12, fill: 'var(--accent)', opacity: 0.08 }));
    const horizonContent = el('g', { 'clip-path': 'url(#winClip)' });
    horizonContent.appendChild(el('path', { d: 'M296 86 Q332 62 366 78 T410 82 L410 108 L296 108 Z', fill: 'var(--accent)', opacity: 0.2 }));
    horizonContent.appendChild(el('path', { d: 'M296 94 Q340 76 378 88 T410 92 L410 108 L296 108 Z', fill: 'var(--accent)', opacity: 0.34 }));
    horizonContent.appendChild(el('circle', { cx: 374, cy: 50, r: 7.5, fill: 'var(--accent)', opacity: 0.58 }));
    this.focusRing1 = el('circle', { cx: 374, cy: 50, r: 13, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 1.2, opacity: 0.45 });
    this.focusRing2 = el('circle', { cx: 374, cy: 50, r: 20, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 1, opacity: 0.22 });
    horizonContent.append(this.focusRing1, this.focusRing2);
    const distTag = el('text', { x: 352, y: 118, 'text-anchor': 'middle', 'font-size': 9, 'font-weight': 600, fill: 'var(--accent)' });
    distTag.textContent = '20 ft / 6 m';
    this.gazeLine = el('line', {
      x1: 205,
      y1: 90,
      x2: 370,
      y2: 50,
      stroke: 'var(--accent)',
      'stroke-width': 1.3,
      'stroke-dasharray': '4 5',
      opacity: 0.6,
    });
    this.horizonGroup.append(horizonContent, distTag, this.gazeLine);
    this.svg.appendChild(this.horizonGroup);

    // Subtle Orbital Guide Ring around face in Eye-Roll / Figure-8 close-up
    this.faceOrbitalGroup = el('g', { opacity: 0 });
    this.faceOrbitalCircle = el('circle', {
      cx: 0,
      cy: 0,
      r: 36,
      fill: 'none',
      stroke: 'var(--accent)',
      'stroke-opacity': 0.2,
      'stroke-width': 1.0,
      'stroke-dasharray': '3 4',
    });
    this.faceOrbitalDot = el('circle', { cx: 0, cy: -36, r: 2.8, fill: 'var(--accent)', opacity: 0.8 });
    this.faceOrbitalGroup.append(this.faceOrbitalCircle, this.faceOrbitalDot);
    this.svg.appendChild(this.faceOrbitalGroup);

    // Posture Alignment Plumb Line
    this.alignGroup = el('g', { opacity: 0 });
    this.alignLine = el('line', { x1: 176, y1: 58, x2: 176, y2: 256, stroke: '#10b981', 'stroke-width': 1.3, 'stroke-dasharray': '3.5 4' });
    this.alignHalo = el('circle', { cx: 176, cy: 52, r: 7.5, fill: '#10b981', opacity: 0.16 });
    this.alignBadge = el('circle', { cx: 176, cy: 52, r: 3.2, fill: '#10b981' });
    this.alignLabel = el('text', { x: 176, y: 40, 'text-anchor': 'middle', 'font-size': 8.8, 'font-weight': 650, fill: '#10b981' });
    this.alignLabel.textContent = 'Aligned';
    this.alignGroup.append(this.alignLine, this.alignHalo, this.alignBadge, this.alignLabel);
    this.svg.appendChild(this.alignGroup);

    // ===== JAPANESE ANIME GIRL CHARACTER =====

    // Long Flowing Back Hair behind body (sways with secondary spring physics!)
    this.longBackHairGroup = el('g');
    this.longBackHairPath = el('path', {
      d: 'M-22 -8 C-28 18, -30 48, -23 64 C-16 61, -13 54, -10 56 C-4 64, 4 64, 10 56 C13 54, 16 61, 23 64 C30 48, 28 18, 22 -8 C20 -24, -20 -24, -22 -8 Z',
      fill: 'url(#hairGrad)',
    });
    this.longBackHairGroup.appendChild(this.longBackHairPath);
    this.svg.appendChild(this.longBackHairGroup);

    // Back Arm (Left) — slim anime proportions
    this.lSleevePath = el('path', { fill: 'var(--accent)', opacity: 0.78 });
    this.lForearmPath = el('path', { fill: '#FAD4C0' });
    this.lHandGroup = el('g');
    this.lHandGroup.appendChild(el('ellipse', { cx: 0, cy: 3.2, rx: 3.5, ry: 4.4, fill: '#FAD4C0' }));
    this.lHandGroup.appendChild(el('path', { d: 'M-1.7 5.8 L-1.7 10.2 M0.2 6.2 L0.2 11.2 M2.0 5.8 L2.0 9.8', stroke: '#E5B49A', 'stroke-width': 1.3, 'stroke-linecap': 'round' }));
    this.svg.append(this.lSleevePath, this.lForearmPath, this.lHandGroup);

    // Back Leg (Left) — slender thigh, shin, white ankle sock & sleek Mary-Jane loafer
    this.lThighPath = el('path', { fill: '#F7D2BD' });
    this.lShinPath = el('path', { fill: '#F5CCB6' });
    this.lSockPath = el('path', { fill: '#E2E8F0' });
    this.lShoeGroup = el('g');
    this.lShoeGroup.appendChild(el('path', { d: 'M-4.5 -0.5 C-4.5 -3.5 3.5 -4 8.5 -0.5 L14 2 C15.5 3 14.5 5.2 11.5 5.2 L-4.5 5.2 Z', fill: '#272033' }));
    this.lShoeGroup.appendChild(el('path', { d: 'M-1 -1.5 Q3 0.2 6.5 -1.5', fill: 'none', stroke: '#4A3F5E', 'stroke-width': 1.1 }));
    this.svg.append(this.lThighPath, this.lShinPath, this.lSockPath, this.lShoeGroup);

    // Front Leg (Right)
    this.rThighPath = el('path', { fill: 'url(#skinGrad)' });
    this.rShinPath = el('path', { fill: '#FFE5D6' });
    this.rSockPath = el('path', { fill: '#FFFFFF' });
    this.rShoeGroup = el('g');
    this.rShoeGroup.appendChild(el('path', { d: 'M-4.5 -0.5 C-4.5 -3.5 3.5 -4 8.5 -0.5 L14.5 2 C16 3 15 5.2 12 5.2 L-4.5 5.2 Z', fill: '#352C44' }));
    this.rShoeGroup.appendChild(el('path', { d: 'M-1 -1.5 Q3 0.2 6.5 -1.5', fill: 'none', stroke: '#5C4E73', 'stroke-width': 1.1 }));
    this.svg.append(this.rThighPath, this.rShinPath, this.rSockPath, this.rShoeGroup);

    // Pleated Skirt (flows over hips)
    this.skirtGroup = el('g');
    this.skirtPath = el('path', { fill: '#282B42' });
    this.skirtPleats = el('path', { fill: 'none', stroke: '#191B2C', 'stroke-width': 1.2, 'stroke-linecap': 'round', opacity: 0.65 });
    this.skirtTrim = el('path', { fill: 'none', stroke: 'var(--accent)', 'stroke-width': 1.4, opacity: 0.55 });
    this.skirtGroup.append(this.skirtPath, this.skirtPleats, this.skirtTrim);
    this.svg.appendChild(this.skirtGroup);

    // Torso — fitted office cardigan over crisp white blouse + ribbon
    this.torsoGroup = el('g');
    this.cardiganPath = el('path', { fill: 'url(#cardiganGrad)' });
    this.blouseV = el('path', { fill: '#FFFFFF' });
    this.collarL = el('path', { fill: '#F8FAFC', stroke: '#CBD5E1', 'stroke-width': 0.7 });
    this.collarR = el('path', { fill: '#F8FAFC', stroke: '#CBD5E1', 'stroke-width': 0.7 });
    this.ribbonGroup = el('g');
    this.ribbonGroup.appendChild(el('path', { d: 'M-1.5 1 L-7 -2 L-6 4 Z M1.5 1 L7 -2 L6 4 Z', fill: 'var(--accent)' }));
    this.ribbonGroup.appendChild(el('path', { d: 'M-1.5 2 L-4 10 L-1 9.5 Z M1.5 2 L4 10 L1 9.5 Z', fill: 'var(--accent)', opacity: 0.85 }));
    this.ribbonGroup.appendChild(el('circle', { cx: 0, cy: 1.5, r: 2.0, fill: '#FFFFFF', opacity: 0.85 }));
    this.torsoGroup.append(this.cardiganPath, this.blouseV, this.collarL, this.collarR, this.ribbonGroup);
    this.svg.appendChild(this.torsoGroup);

    // Slender Anime Neck + Soft Chin Shadow
    this.neckPath = el('path', { fill: '#FAD4C0' });
    this.neckShadow = el('ellipse', { cx: 0, cy: 0, rx: 4.2, ry: 2.5, fill: '#E2AC91', opacity: 0.55 });
    this.svg.append(this.neckPath, this.neckShadow);

    // ===== JAPANESE ANIME GIRL HEAD (2.5D Live2D RIG) =====
    this.headGroup = el('g');

    // Crown back hair cap
    this.crownBackHair = el('path', {
      d: 'M-20.5 -4 C-22 -22, 22 -22, 20.5 -4 C20 6, 17 15, 13 18 C6 20, -6 20, -13 18 C-17 15, -20 6, -20.5 -4 Z',
      fill: 'url(#hairGrad)',
    });

    // Delicate Ears
    this.earLeft = el('ellipse', { cx: -17.5, cy: 3.5, rx: 2.8, ry: 4.5, fill: '#FAD4C0' });
    this.earRight = el('ellipse', { cx: 17.5, cy: 3.5, rx: 2.8, ry: 4.5, fill: '#FAD4C0' });

    // Anime V-Chin Face Contour
    this.faceContour = el('path', {
      d: 'M-17.2 -6 C-17.8 5.5, -13.5 15.5, -5.2 20.5 Q0 23.0 5.2 20.5 C13.5 15.5, 17.8 5.5, 17.2 -6 C17.2 -20, -17.2 -20, -17.2 -6 Z',
      fill: 'url(#skinGrad)',
    });

    // 2.5D Face Features
    this.faceFeatures = el('g');

    // Soft anime cheek blush + tiny highlight dots
    this.blushL = el('ellipse', { cx: -10.2, cy: 8.2, rx: 4.8, ry: 2.6, fill: 'url(#blushGrad)' });
    this.blushR = el('ellipse', { cx: 10.2, cy: 8.2, rx: 4.8, ry: 2.6, fill: 'url(#blushGrad)' });

    // Large Luminous Left Anime Eye
    this.lEyeGroup = el('g', { transform: 'translate(-7.6, 2.2)' });
    this.lSclera = el('path', { d: 'M-5.2 0.4 C-4.4 -5.4 4.4 -5.4 5.2 0.4 C4.4 5.4 -4.4 5.4 -5.2 0.4 Z', fill: '#FFFFFF' });
    const lIrisWrap = el('g', { 'clip-path': 'url(#lEyeClip)' });
    this.lIris = el('g');
    this.lIris.appendChild(el('ellipse', { cx: 0, cy: 0.4, rx: 3.7, ry: 4.5, fill: 'url(#irisGrad)' }));
    this.lIris.appendChild(el('ellipse', { cx: 0, cy: 0.2, rx: 1.7, ry: 2.0, fill: '#120D24' }));
    this.lIris.appendChild(el('ellipse', { cx: 0, cy: 3.2, rx: 2.3, ry: 1.1, fill: '#FFFFFF', opacity: 0.32 }));
    this.lIris.appendChild(el('circle', { cx: -1.4, cy: -1.6, r: 1.35, fill: '#FFFFFF' }));
    this.lIris.appendChild(el('circle', { cx: 1.5, cy: 1.8, r: 0.65, fill: '#FFFFFF', opacity: 0.9 }));
    this.lLidCover = el('path', { d: 'M-6.5 -7 L6.5 -7 L6.5 1 L-6.5 1 Z', fill: '#FFE7DA' });
    lIrisWrap.append(this.lIris, this.lLidCover);
    this.lUpperLash = el('path', {
      d: 'M-5.8 0.2 C-4.4 -5.8 4.0 -6.0 5.4 0.2',
      fill: 'none',
      stroke: '#201930',
      'stroke-width': 1.85,
      'stroke-linecap': 'round',
    });
    this.lLowerLash = el('path', {
      d: 'M-3.0 4.4 Q0 5.0 3.0 4.3',
      fill: 'none',
      stroke: '#8D6E7A',
      'stroke-width': 0.55,
      'stroke-linecap': 'round',
      opacity: 0.32,
    });
    this.lEyeGroup.append(this.lSclera, lIrisWrap, this.lUpperLash, this.lLowerLash);

    // Large Luminous Right Anime Eye
    this.rEyeGroup = el('g', { transform: 'translate(7.6, 2.2)' });
    this.rSclera = el('path', { d: 'M-5.2 0.4 C-4.4 -5.4 4.4 -5.4 5.2 0.4 C4.4 5.4 -4.4 5.4 -5.2 0.4 Z', fill: '#FFFFFF' });
    const rIrisWrap = el('g', { 'clip-path': 'url(#rEyeClip)' });
    this.rIris = el('g');
    this.rIris.appendChild(el('ellipse', { cx: 0, cy: 0.4, rx: 3.7, ry: 4.5, fill: 'url(#irisGrad)' }));
    this.rIris.appendChild(el('ellipse', { cx: 0, cy: 0.2, rx: 1.7, ry: 2.0, fill: '#120D24' }));
    this.rIris.appendChild(el('ellipse', { cx: 0, cy: 3.2, rx: 2.3, ry: 1.1, fill: '#FFFFFF', opacity: 0.32 }));
    this.rIris.appendChild(el('circle', { cx: -1.4, cy: -1.6, r: 1.35, fill: '#FFFFFF' }));
    this.rIris.appendChild(el('circle', { cx: 1.5, cy: 1.8, r: 0.65, fill: '#FFFFFF', opacity: 0.9 }));
    this.rLidCover = el('path', { d: 'M-6.5 -7 L6.5 -7 L6.5 1 L-6.5 1 Z', fill: '#FFE7DA' });
    rIrisWrap.append(this.rIris, this.rLidCover);
    this.rUpperLash = el('path', {
      d: 'M-5.4 0.2 C-4.0 -6.0 4.4 -5.8 5.8 0.2',
      fill: 'none',
      stroke: '#201930',
      'stroke-width': 1.85,
      'stroke-linecap': 'round',
    });
    this.rLowerLash = el('path', {
      d: 'M-3.0 4.3 Q0 5.0 3.0 4.4',
      fill: 'none',
      stroke: '#8D6E7A',
      'stroke-width': 0.55,
      'stroke-linecap': 'round',
      opacity: 0.32,
    });
    this.rEyeGroup.append(this.rSclera, rIrisWrap, this.rUpperLash, this.rLowerLash);

    // Delicate Curved Anime Eyebrows
    this.lBrow = el('path', { d: 'M-11.5 -5.8 Q-7.5 -7.5 -3.6 -5.8', fill: 'none', stroke: '#3A304D', 'stroke-width': 0.95, 'stroke-linecap': 'round' });
    this.rBrow = el('path', { d: 'M3.6 -5.8 Q7.5 -7.5 11.5 -5.8', fill: 'none', stroke: '#3A304D', 'stroke-width': 0.95, 'stroke-linecap': 'round' });

    // Delicate Anime Nose & Sweet Smile
    this.nosePath = el('path', { d: 'M-0.3 8.8 L0.4 9.8', fill: 'none', stroke: '#D49880', 'stroke-width': 0.9, 'stroke-linecap': 'round' });
    this.mouthPath = el('path', { d: 'M-3.0 14.8 Q0 17.0 3.0 14.8', fill: 'none', stroke: '#C86D6D', 'stroke-width': 1.25, 'stroke-linecap': 'round' });

    this.faceFeatures.append(
      this.blushL,
      this.blushR,
      this.lEyeGroup,
      this.rEyeGroup,
      this.lBrow,
      this.rBrow,
      this.nosePath,
      this.mouthPath
    );

    // Lush Sweeping Anime Front Bangs + Angel-Halo Highlight + Hime Side Locks + Cute Hair Clip
    this.frontHairGroup = el('g');
    this.frontHairPath = el('path', {
      d: [
        'M-20.2 -3',
        'C-21.2 -21.5, 21.2 -21.5, 20.2 -3',
        'C18.5 -5.8, 16.2 -7.2, 13.8 -3.2',
        'C12.0 -7.0, 9.6 -7.6, 7.2 -3.6',
        'C5.4 -7.0, 3.0 -7.6, 0.6 -2.6',
        'C-1.4 -7.0, -4.0 -7.6, -6.4 -3.4',
        'C-8.8 -7.0, -11.4 -7.0, -13.8 -3.0',
        'C-16.0 -6.6, -18.2 -5.5, -20.2 -3 Z',
      ].join(' '),
      fill: 'url(#hairGrad)',
    });
    // Anime angel-halo hair sheen
    this.hairHalo = el('path', {
      d: 'M-11.5 -12.8 Q-6 -14.8 -1.5 -13.2 M3.5 -13.2 Q8 -14.5 12 -12.4',
      fill: 'none',
      stroke: '#FFFFFF',
      'stroke-opacity': 0.22,
      'stroke-width': 1.6,
      'stroke-linecap': 'round',
    });
    // Ahoge (cute subtle anime hair strand at crown)
    this.ahoge = el('path', {
      d: 'M0 -19.5 Q3 -25.5 8 -23 Q4 -21.5 1.5 -19.5',
      fill: 'none',
      stroke: '#2B233B',
      'stroke-width': 1.5,
      'stroke-linecap': 'round',
    });
    // Long Face-Framing Hime Side Locks (tuck smoothly from crown past chin)
    this.sideLockL = el('path', {
      d: 'M-19.5 -7 C-21.5 4, -20.0 17, -14.5 27.5 C-13.2 20, -14.5 10, -15.5 -4 Z',
      fill: 'url(#hairGrad)',
    });
    this.sideLockR = el('path', {
      d: 'M19.5 -7 C21.5 4, 20.0 17, 14.5 27.5 C13.2 20, 14.5 10, 15.5 -4 Z',
      fill: 'url(#hairGrad)',
    });
    // Cute Accent Hairpin
    this.hairClip = el('rect', {
      x: 11.5,
      y: -9.5,
      width: 5.5,
      height: 2.0,
      rx: 1,
      transform: 'rotate(24 14 -8.5)',
      fill: 'var(--accent)',
    });
    this.frontHairGroup.append(this.frontHairPath, this.hairHalo, this.ahoge, this.sideLockL, this.sideLockR, this.hairClip);

    this.headGroup.append(
      this.crownBackHair,
      this.earLeft,
      this.earRight,
      this.faceContour,
      this.faceFeatures,
      this.frontHairGroup
    );
    this.svg.appendChild(this.headGroup);

    // Water Glass
    this.glassGroup = el('g', { opacity: 0 });
    this.waterFill = el('rect', { x: -7, y: -6, width: 14, height: 14, fill: '#38BDF8', opacity: 0.82, 'clip-path': 'url(#glassClip)' });
    this.glassGroup.append(
      this.waterFill,
      el('rect', { x: -7, y: -16, width: 14, height: 22, rx: 3.5, fill: 'rgba(255,255,255,0.22)', stroke: 'currentColor', 'stroke-opacity': 0.55, 'stroke-width': 1.5 }),
      el('line', { x1: -3.5, y1: -13, x2: -3.5, y2: 2, stroke: '#FFFFFF', 'stroke-opacity': 0.65, 'stroke-width': 1.2, 'stroke-linecap': 'round' })
    );
    this.svg.appendChild(this.glassGroup);

    // Front Arm (Right) — slim cardigan sleeve + delicate forearm & hand
    this.rSleevePath = el('path', { fill: 'var(--accent)' });
    this.rForearmPath = el('path', { fill: 'url(#skinGrad)' });
    this.rHandGroup = el('g');
    this.rHandGroup.appendChild(el('ellipse', { cx: 0, cy: 3.2, rx: 3.6, ry: 4.5, fill: '#FFE7DA' }));
    this.rHandGroup.appendChild(el('ellipse', { cx: 3.4, cy: 2.0, rx: 1.5, ry: 2.7, transform: 'rotate(24 3.4 2.0)', fill: '#FAD4C0' }));
    this.rHandGroup.appendChild(el('path', { d: 'M-1.7 6.0 L-1.7 10.6 M0.2 6.4 L0.2 11.6 M2.0 6.0 L2.0 10.2', stroke: '#E5B49A', 'stroke-width': 1.35, 'stroke-linecap': 'round' }));
    this.svg.append(this.rSleevePath, this.rForearmPath, this.rHandGroup);
  }

  setRoutine(routineId) {
    const found = EXERCISES.find((r) => r.id === routineId) || EXERCISES[0];
    this.routine = found;
    this.elapsedSec = 0;
    this.renderPose(0, 0.016);
    return found;
  }

  setPlaying(playing) {
    this.playing = Boolean(playing);
    this.lastFrameTs = null;
  }

  cycleSpeed() {
    const steps = [0.75, 1, 1.5];
    const idx = steps.indexOf(this.speed);
    this.speed = steps[(idx + 1) % steps.length];
    return this.speed;
  }

  cycleCameraMode() {
    const modes = ['auto', 'face', 'upper', 'full'];
    const idx = modes.indexOf(this.cameraOverride);
    this.cameraOverride = modes[(idx + 1) % modes.length];
    return this.cameraOverride;
  }

  getTargetViewBox(headX, headY, hipX, hipY) {
    const mode = this.cameraOverride === 'auto' ? resolveDefaultCamera(this.routine) : this.cameraOverride;
    if (mode === 'face') {
      const w = 132;
      const h = 87;
      return {
        x: clamp(headX - w * 0.5, 18, 440 - w - 18),
        y: clamp(headY - h * 0.45, 6, 290 - h - 10),
        w,
        h,
      };
    }
    if (mode === 'upper') {
      const w = 278;
      const h = 183;
      const cx = this.routine.eyeLensMode === 'horizon' ? 255 : hipX + 42;
      return {
        x: clamp(cx - w * 0.48, 10, 440 - w - 10),
        y: clamp(hipY - h * 0.85, 8, 290 - h - 10),
        w,
        h,
      };
    }
    return { x: 0, y: 0, w: 440, h: 290 };
  }

  snapCamera() {
    const target = this.getTargetViewBox(172, 112, 168, 206);
    this.cam = { ...target };
    this.svg.setAttribute('viewBox', `${this.cam.x.toFixed(1)} ${this.cam.y.toFixed(1)} ${this.cam.w.toFixed(1)} ${this.cam.h.toFixed(1)}`);
  }

  start() {
    if (this.rafId) return;
    const step = (ts) => {
      const dt = this.lastFrameTs !== null ? Math.min(0.05, (ts - this.lastFrameTs) / 1000) : 0.016;
      if (this.lastFrameTs !== null && this.playing) {
        this.elapsedSec += dt * this.speed;
      }
      this.lastFrameTs = ts;
      this.renderPose(this.elapsedSec, dt);
      this.rafId = requestAnimationFrame(step);
    };
    this.rafId = requestAnimationFrame(step);
  }

  stop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  sampleKeyframes(progress) {
    const frames = this.routine.keyframes;
    let prev = frames[0];
    let next = frames[frames.length - 1];
    for (let i = 0; i < frames.length - 1; i += 1) {
      if (progress >= frames[i].t && progress <= frames[i + 1].t) {
        prev = frames[i];
        next = frames[i + 1];
        break;
      }
    }
    const span = Math.max(0.0001, next.t - prev.t);
    const localT = easeInOut(clamp((progress - prev.t) / span, 0, 1));

    const numKeys = Object.keys(SIT_BASE);
    const pose = { cue: localT < 0.5 ? prev.cue : next.cue };
    for (const k of numKeys) {
      const a = prev[k] ?? SIT_BASE[k];
      const b = next[k] ?? a;
      pose[k] = lerp(a, b, localT);
    }
    return pose;
  }

  renderPose(elapsedSec, dt = 0.016) {
    const cycleSec = this.routine.cycleSec || 7;
    const cycleNum = Math.floor(elapsedSec / cycleSec) + 1;
    const progress = (elapsedSec % cycleSec) / cycleSec;
    const pose = this.sampleKeyframes(progress);

    const walkSpeed = this.routine.walkSpeed || 0;
    let walkPhase = 0;
    if (walkSpeed > 0) {
      walkPhase = elapsedSec * walkSpeed * Math.PI * 2;
      const isMarch = this.routine.id === 'high-knee-march';
      const strideAmp = isMarch ? 40 : 26;
      const lS = Math.sin(walkPhase);
      const rS = Math.sin(walkPhase + Math.PI);

      pose.lThigh = lS * strideAmp;
      pose.rThigh = rS * strideAmp;
      pose.lShin = lS < 0 ? lS * 1.4 - 11 : Math.max(-10, lS * (isMarch ? -28 : 11));
      pose.rShin = rS < 0 ? rS * 1.4 - 11 : Math.max(-10, rS * (isMarch ? -28 : 11));
      pose.lUpperArm = rS * (isMarch ? 32 : 24);
      pose.lForearm = pose.lUpperArm + (isMarch ? 60 : 24);
      pose.rUpperArm = lS * (isMarch ? 32 : 24);
      pose.rForearm = pose.rUpperArm + (isMarch ? 60 : 24);
      pose.hipY += -Math.abs(Math.cos(walkPhase)) * 3.8;

      this.walkTrack.setAttribute('opacity', 1);
      this.walkTrack.setAttribute('stroke-dashoffset', ((elapsedSec * walkSpeed * 52) % 26).toFixed(1));
    } else {
      this.walkTrack.setAttribute('opacity', 0);
    }

    const activeCam = this.cameraOverride === 'auto' ? resolveDefaultCamera(this.routine) : this.cameraOverride;
    const mode = this.routine.sceneMode || 'desk-sit';
    if (mode === 'open-floor') {
      this.chairGroup.setAttribute('opacity', 0);
      this.deskGroup.setAttribute('opacity', 0);
      this.floorShadow.setAttribute('cx', pose.hipX.toFixed(1));
    } else if (activeCam === 'face') {
      this.chairGroup.setAttribute('opacity', 0.16);
      this.chairGroup.setAttribute('transform', '');
      this.deskGroup.setAttribute('opacity', 0.16);
      this.deskTopGroup.setAttribute('transform', '');
      this.deskLeg1.setAttribute('y1', 194);
      this.deskLeg2.setAttribute('y1', 194);
    } else if (mode === 'desk-stand') {
      this.chairGroup.setAttribute('opacity', 0.6);
      this.chairGroup.setAttribute('transform', 'translate(-20, 0)');
      this.deskGroup.setAttribute('opacity', 1);
      this.deskTopGroup.setAttribute('transform', 'translate(0, -34)');
      this.deskLeg1.setAttribute('y1', 154);
      this.deskLeg2.setAttribute('y1', 154);
      this.floorShadow.setAttribute('cx', pose.hipX.toFixed(1));
    } else {
      this.chairGroup.setAttribute('opacity', 1);
      this.chairGroup.setAttribute('transform', '');
      this.deskGroup.setAttribute('opacity', 1);
      this.deskTopGroup.setAttribute('transform', '');
      this.deskLeg1.setAttribute('y1', 194);
      this.deskLeg2.setAttribute('y1', 194);
      this.floorShadow.setAttribute('cx', '196');
    }

    const breath = Math.sin(elapsedSec * 2.1) * 1.2;
    const autoBlinkPhase = elapsedSec % 4.3;
    const autoBlink = autoBlinkPhase > 4.12 ? Math.sin(((autoBlinkPhase - 4.12) / 0.18) * Math.PI) : 0;
    const blinkAmt = clamp(Math.max(pose.blink, autoBlink), 0, 1);

    const hipX = pose.hipX;
    const hipY = pose.hipY;

    // Slender Anime Legs + White Ankle Socks + Loafers
    const thighLen = 50;
    const shinLen = 50;
    const lHipX = hipX - 3;
    const rHipX = hipX + 3;

    const lKnee = limbEnd(lHipX, hipY, pose.lThigh, thighLen);
    const lAnkle = limbEnd(lKnee.x, lKnee.y, pose.lShin, shinLen);
    const lSockTop = limbEnd(lKnee.x, lKnee.y, pose.lShin, shinLen - 14);
    this.lThighPath.setAttribute('d', taperedLimbPath(lHipX, hipY, lKnee.x, lKnee.y, 6.8, 5.0));
    this.lShinPath.setAttribute('d', taperedLimbPath(lKnee.x, lKnee.y, lSockTop.x, lSockTop.y, 4.9, 3.8));
    this.lSockPath.setAttribute('d', taperedLimbPath(lSockTop.x, lSockTop.y, lAnkle.x, lAnkle.y, 3.8, 3.4));
    this.lShoeGroup.setAttribute('transform', `translate(${lAnkle.x.toFixed(1)}, ${Math.min(258, lAnkle.y).toFixed(1)})`);

    const rKnee = limbEnd(rHipX, hipY, pose.rThigh, thighLen);
    const rAnkle = limbEnd(rKnee.x, rKnee.y, pose.rShin, shinLen);
    const rSockTop = limbEnd(rKnee.x, rKnee.y, pose.rShin, shinLen - 14);
    this.rThighPath.setAttribute('d', taperedLimbPath(rHipX, hipY, rKnee.x, rKnee.y, 7.1, 5.2));
    this.rShinPath.setAttribute('d', taperedLimbPath(rKnee.x, rKnee.y, rSockTop.x, rSockTop.y, 5.1, 3.9));
    this.rSockPath.setAttribute('d', taperedLimbPath(rSockTop.x, rSockTop.y, rAnkle.x, rAnkle.y, 3.9, 3.5));
    this.rShoeGroup.setAttribute('transform', `translate(${rAnkle.x.toFixed(1)}, ${Math.min(258, rAnkle.y).toFixed(1)})`);

    // Spine & Torso (slender anime waist + fitted cardigan)
    const leanRad = ((pose.torsoLean + pose.slouch * 14) * Math.PI) / 180;
    const torsoLen = 65 - pose.slouch * 4;
    const shoulderCenterX = hipX + Math.sin(leanRad) * torsoLen;
    const shoulderCenterY = hipY - Math.cos(leanRad) * torsoLen + pose.shoulderLift - breath * 0.45;

    const twistShift = pose.torsoTwist * 10;
    const chestHalfW = 13.5 - Math.abs(pose.torsoTwist) * 2.5 + breath * 0.35;
    const waistHalfW = 10.5;
    const sx = shoulderCenterX + twistShift * 0.4;

    // Pleated Skirt adapting naturally between seated and standing/walking
    const sitFactor = clamp((pose.lThigh + pose.rThigh) / 160, 0, 1);
    const skirtFlare = this.skirtSway.step(walkSpeed > 0 ? Math.sin(walkPhase) * 3.5 : 0, dt);
    const skirtTopY = hipY - 5;
    const skirtBotY = hipY + lerp(24, 10, sitFactor);
    const skirtFrontX = hipX + lerp(19, 36, sitFactor) + skirtFlare * 0.5;
    const skirtBackX = hipX - lerp(19, 13, sitFactor) + skirtFlare * 0.5;
    this.skirtPath.setAttribute(
      'd',
      `M ${hipX - waistHalfW} ${skirtTopY} L ${hipX + waistHalfW} ${skirtTopY} Q ${hipX + 18} ${(skirtTopY + skirtBotY) * 0.5} ${skirtFrontX.toFixed(1)} ${skirtBotY.toFixed(1)} Q ${hipX} ${(skirtBotY + 3).toFixed(1)} ${skirtBackX.toFixed(1)} ${skirtBotY.toFixed(1)} Q ${hipX - 15} ${(skirtTopY + skirtBotY) * 0.5} ${hipX - waistHalfW} ${skirtTopY} Z`
    );
    this.skirtPleats.setAttribute(
      'd',
      `M ${hipX - 5} ${skirtTopY + 3} L ${(hipX - 8 + skirtFlare * 0.4).toFixed(1)} ${skirtBotY.toFixed(1)} M ${hipX + 2} ${skirtTopY + 3} L ${(hipX + 5 + sitFactor * 8 + skirtFlare * 0.4).toFixed(1)} ${skirtBotY.toFixed(1)}`
    );
    this.skirtTrim.setAttribute(
      'd',
      `M ${skirtBackX.toFixed(1)} ${(skirtBotY - 2.5).toFixed(1)} Q ${hipX} ${(skirtBotY + 0.5).toFixed(1)} ${skirtFrontX.toFixed(1)} ${(skirtBotY - 2.5).toFixed(1)}`
    );

    // Cardigan Torso + White Blouse Collar + Ribbon
    this.cardiganPath.setAttribute(
      'd',
      [
        `M ${hipX - waistHalfW} ${hipY - 3}`,
        `Q ${hipX - 11 + pose.slouch * 5} ${(hipY + shoulderCenterY) * 0.5}, ${sx - chestHalfW} ${shoulderCenterY}`,
        `Q ${sx} ${shoulderCenterY - 3}, ${sx + chestHalfW} ${shoulderCenterY}`,
        `Q ${hipX + 12 + pose.slouch * 7} ${(hipY + shoulderCenterY) * 0.5}, ${hipX + waistHalfW} ${hipY - 3}`,
        'Z',
      ].join(' ')
    );
    const cx = sx + clamp(pose.headTurn, -1, 1) * 2.5;
    this.blouseV.setAttribute(
      'd',
      `M ${(cx - 7).toFixed(1)} ${shoulderCenterY.toFixed(1)} L ${cx.toFixed(1)} ${(shoulderCenterY + 17).toFixed(1)} L ${(cx + 7).toFixed(1)} ${shoulderCenterY.toFixed(1)} Z`
    );
    this.collarL.setAttribute(
      'd',
      `M ${(cx - 8).toFixed(1)} ${(shoulderCenterY - 0.5).toFixed(1)} L ${(cx - 1).toFixed(1)} ${(shoulderCenterY + 7).toFixed(1)} L ${(cx - 5).toFixed(1)} ${(shoulderCenterY + 10).toFixed(1)} Z`
    );
    this.collarR.setAttribute(
      'd',
      `M ${(cx + 8).toFixed(1)} ${(shoulderCenterY - 0.5).toFixed(1)} L ${(cx + 1).toFixed(1)} ${(shoulderCenterY + 7).toFixed(1)} L ${(cx + 5).toFixed(1)} ${(shoulderCenterY + 10).toFixed(1)} Z`
    );
    this.ribbonGroup.setAttribute('transform', `translate(${cx.toFixed(1)}, ${(shoulderCenterY + 7).toFixed(1)})`);

    // Slender Neck & Head
    const neckTopX = shoulderCenterX + pose.slouch * 9 + pose.headTilt * 0.25;
    const neckTopY = shoulderCenterY - 14 + Math.abs(pose.headTilt) * 0.08;
    this.neckPath.setAttribute('d', taperedLimbPath(shoulderCenterX + 0.5, shoulderCenterY + 2, neckTopX, neckTopY, 4.0, 3.5));

    const headX = neckTopX + pose.slouch * 4 + pose.headTilt * 0.25;
    const headY = neckTopY - 13.5;
    this.neckShadow.setAttribute('cx', neckTopX.toFixed(1));
    this.neckShadow.setAttribute('cy', (neckTopY + 1.5).toFixed(1));

    // Secondary Spring Physics for Flowing Anime Hair
    const headVx = (headX - this.prevHeadX) / Math.max(0.005, dt);
    const headVy = (headY - this.prevHeadY) / Math.max(0.005, dt);
    this.prevHeadX = headX;
    this.prevHeadY = headY;
    const walkWave = walkSpeed > 0 ? Math.sin(walkPhase) * 2.2 : 0;
    const sway = clamp(this.hairSway.step(clamp(-headVx * 0.025 + pose.headTilt * 0.18 + walkWave, -6, 6), dt), -7, 7);
    const hairBob = clamp(this.hairBounce.step(clamp(-headVy * 0.022, -4, 4), dt), -4.5, 4.5);

    const headAngle = pose.headNod * 0.65 + pose.headTilt * 0.85;
    this.headGroup.setAttribute('transform', `translate(${headX.toFixed(1)}, ${headY.toFixed(1)}) rotate(${headAngle.toFixed(1)})`);

    // Long flowing back hair anchored to head with gentler rotation so it drapes naturally!
    this.longBackHairGroup.setAttribute(
      'transform',
      `translate(${headX.toFixed(1)}, ${headY.toFixed(1)}) rotate(${(headAngle * 0.35 + sway * 1.1).toFixed(1)}) translate(0, ${(hairBob * 0.5).toFixed(1)})`
    );

    // ===== LIVE2D 2.5D HEAD PARALLAX =====
    const ax = clamp(pose.headTurn, -1, 1);
    const ay = clamp(pose.headNod / 18, -1, 1);
    const px = ax * 6.8;
    const py = ay * 4.2;

    this.crownBackHair.setAttribute(
      'transform',
      `translate(${(-px * 0.38).toFixed(1)}, ${(-py * 0.2).toFixed(1)})`
    );

    this.earLeft.setAttribute('cx', (-17.2 - px * 0.25).toFixed(1));
    this.earLeft.setAttribute('rx', clamp(2.8 * (1 + ax * 0.45), 0.5, 3.6).toFixed(1));
    this.earRight.setAttribute('cx', (17.2 - px * 0.25).toFixed(1));
    this.earRight.setAttribute('rx', clamp(2.8 * (1 - ax * 0.45), 0.5, 3.6).toFixed(1));

    const featScaleX = 1 - Math.abs(ax) * 0.13;
    this.faceFeatures.setAttribute(
      'transform',
      `translate(${px.toFixed(1)}, ${py.toFixed(1)}) scale(${featScaleX.toFixed(3)}, 1)`
    );

    this.frontHairGroup.setAttribute(
      'transform',
      `translate(${(px * 0.6 + sway * 0.32).toFixed(1)}, ${(py * 0.35 + hairBob * 0.3).toFixed(1)})`
    );
    this.sideLockL.setAttribute('transform', `rotate(${(sway * 1.3).toFixed(1)} -17 -5)`);
    this.sideLockR.setAttribute('transform', `rotate(${(sway * 1.3).toFixed(1)} 17 -5)`);
    this.ahoge.setAttribute('transform', `rotate(${(sway * 2.1).toFixed(1)} 0 -19)`);

    // ===== ANIME EYES (LUMINOUS IRIS + BLINK + 360° ROLL) =====
    const lensMode = this.routine.eyeLensMode || 'none';
    let eyeOffsetX = pose.eyeX * 2.2;
    let eyeOffsetY = pose.eyeY * 1.9;

    if (lensMode === 'roll-cw') {
      const ang = progress * Math.PI * 2 - Math.PI / 2;
      eyeOffsetX = Math.cos(ang) * 2.3;
      eyeOffsetY = Math.sin(ang) * 2.0;
    } else if (lensMode === 'roll-ccw') {
      const ang = -progress * Math.PI * 2 - Math.PI / 2;
      eyeOffsetX = Math.cos(ang) * 2.3;
      eyeOffsetY = Math.sin(ang) * 2.0;
    } else if (lensMode === 'figure8') {
      const ang = progress * Math.PI * 2;
      eyeOffsetX = Math.sin(ang) * 2.5;
      eyeOffsetY = Math.sin(ang * 2) * 1.7;
    }

    this.lIris.setAttribute('transform', `translate(${eyeOffsetX.toFixed(2)}, ${eyeOffsetY.toFixed(2)})`);
    this.rIris.setAttribute('transform', `translate(${eyeOffsetX.toFixed(2)}, ${eyeOffsetY.toFixed(2)})`);

    // Graceful anime blink: upper lash sweeps downward into gentle smile-arc
    const topArch = lerp(-5.4, 2.2, blinkAmt);
    const botArch = lerp(5.4, 2.2, blinkAmt * 0.72);
    const clipD = `M-5.2 0.4 C-4.4 ${topArch.toFixed(2)} 4.4 ${topArch.toFixed(2)} 5.2 0.4 C4.4 ${botArch.toFixed(2)} -4.4 ${botArch.toFixed(2)} -5.2 0.4 Z`;
    this.lEyeClipShape.setAttribute('d', clipD);
    this.rEyeClipShape.setAttribute('d', clipD);
    this.lSclera.setAttribute('d', clipD);
    this.rSclera.setAttribute('d', clipD);

    const lidY = lerp(-6.2, 6.0, blinkAmt);
    this.lLidCover.setAttribute('transform', `translate(0, ${lidY.toFixed(2)})`);
    this.rLidCover.setAttribute('transform', `translate(0, ${lidY.toFixed(2)})`);

    const lLashD = `M-5.8 0.2 C-4.4 ${topArch.toFixed(2)} 4.0 ${topArch.toFixed(2)} 5.4 0.2`;
    const rLashD = `M-5.4 0.2 C-4.0 ${topArch.toFixed(2)} 4.4 ${topArch.toFixed(2)} 5.8 0.2`;
    this.lUpperLash.setAttribute('d', lLashD);
    this.rUpperLash.setAttribute('d', rLashD);
    this.lLowerLash.setAttribute('opacity', (0.32 * (1 - blinkAmt)).toFixed(2));
    this.rLowerLash.setAttribute('opacity', (0.32 * (1 - blinkAmt)).toFixed(2));

    const browDy = -pose.browLift * 1.5 + blinkAmt * 0.8 - eyeOffsetY * 0.35;
    this.lBrow.setAttribute('transform', `translate(0, ${browDy.toFixed(2)})`);
    this.rBrow.setAttribute('transform', `translate(0, ${browDy.toFixed(2)})`);

    if (lensMode === 'roll-cw' || lensMode === 'roll-ccw' || lensMode === 'figure8') {
      this.faceOrbitalGroup.setAttribute('opacity', 1);
      this.faceOrbitalGroup.setAttribute('transform', `translate(${headX.toFixed(1)}, ${headY.toFixed(1)})`);
      this.faceOrbitalDot.setAttribute('cx', ((eyeOffsetX / 2.5) * 36).toFixed(1));
      this.faceOrbitalDot.setAttribute('cy', ((eyeOffsetY / 2.1) * 36).toFixed(1));
    } else {
      this.faceOrbitalGroup.setAttribute('opacity', 0);
    }

    // Slender Anime Arms & Hands (symmetrical shoulders when front-facing, 3/4 offset when turned)
    const frontFactor = 1 - clamp(Math.abs(pose.headTurn) * 2.5, 0, 1);
    const lShoulderX = shoulderCenterX - lerp(6, 12.5, frontFactor) - twistShift * 0.85;
    const lShoulderY = shoulderCenterY + 5;
    const rShoulderX = shoulderCenterX + lerp(4.5, 12.5, frontFactor) + twistShift * 0.85;
    const rShoulderY = shoulderCenterY + 5.5;

    const lUpperDeg = lerp(pose.lUpperArm, -10, frontFactor * (this.routine.camera === 'face' ? 1 : 0));
    const lForeDeg = lerp(pose.lForearm, -4, frontFactor * (this.routine.camera === 'face' ? 1 : 0));
    const rUpperDeg = lerp(pose.rUpperArm, 10, frontFactor * (this.routine.camera === 'face' ? 1 : 0));
    const rForeDeg = lerp(pose.rForearm, 4, frontFactor * (this.routine.camera === 'face' ? 1 : 0));

    const lElbow = limbEnd(lShoulderX, lShoulderY, lUpperDeg, 36);
    const lWrist = limbEnd(lElbow.x, lElbow.y, lForeDeg, 32);
    const lMidForearm = limbEnd(lElbow.x, lElbow.y, lForeDeg, 12);
    this.lSleevePath.setAttribute(
      'd',
      taperedLimbPath(lShoulderX, lShoulderY, lElbow.x, lElbow.y, 5.8, 4.7) +
        ' ' +
        taperedLimbPath(lElbow.x, lElbow.y, lMidForearm.x, lMidForearm.y, 4.7, 4.2)
    );
    this.lForearmPath.setAttribute('d', taperedLimbPath(lMidForearm.x, lMidForearm.y, lWrist.x, lWrist.y, 3.8, 3.0));
    this.lHandGroup.setAttribute(
      'transform',
      `translate(${lWrist.x.toFixed(1)}, ${lWrist.y.toFixed(1)}) rotate(${(-lForeDeg + pose.wristAngle).toFixed(1)})`
    );

    const rElbow = limbEnd(rShoulderX, rShoulderY, rUpperDeg, 36);
    const rWrist = limbEnd(rElbow.x, rElbow.y, rForeDeg, 32);
    const rMidForearm = limbEnd(rElbow.x, rElbow.y, rForeDeg, 12);
    this.rSleevePath.setAttribute(
      'd',
      taperedLimbPath(rShoulderX, rShoulderY, rElbow.x, rElbow.y, 6.0, 4.8) +
        ' ' +
        taperedLimbPath(rElbow.x, rElbow.y, rMidForearm.x, rMidForearm.y, 4.8, 4.3)
    );
    this.rForearmPath.setAttribute('d', taperedLimbPath(rMidForearm.x, rMidForearm.y, rWrist.x, rWrist.y, 3.9, 3.1));
    this.rHandGroup.setAttribute(
      'transform',
      `translate(${rWrist.x.toFixed(1)}, ${rWrist.y.toFixed(1)}) rotate(${(-rForeDeg + pose.wristAngle).toFixed(1)})`
    );

    // Water Glass
    if (this.routine.showWater) {
      this.glassGroup.setAttribute('opacity', 1);
      const deskGlassX = 290;
      const deskGlassY = mode === 'desk-stand' ? 142 : 176;
      const gx = lerp(deskGlassX, rWrist.x + 6, Math.min(1, pose.glassHold * 1.4));
      const gy = lerp(deskGlassY, rWrist.y - 4, Math.min(1, pose.glassHold * 1.4));
      const tilt = pose.glassHold > 0.65 ? -26 * ((pose.glassHold - 0.65) / 0.35) : 0;
      this.glassGroup.setAttribute('transform', `translate(${gx.toFixed(1)}, ${gy.toFixed(1)}) rotate(${tilt.toFixed(1)})`);
      const lvl = pose.waterLevel ?? 0.8;
      const h = 16 * lvl;
      this.waterFill.setAttribute('y', (6 - h).toFixed(1));
      this.waterFill.setAttribute('height', h.toFixed(1));
    } else {
      this.glassGroup.setAttribute('opacity', 0);
    }

    // Horizon Window (20-20-20)
    if (lensMode === 'horizon') {
      this.horizonGroup.setAttribute('opacity', 1);
      const pulse = (Math.sin(elapsedSec * 2.5) + 1) * 0.5;
      this.focusRing1.setAttribute('r', (11 + pulse * 5).toFixed(1));
      this.focusRing2.setAttribute('r', (18 + pulse * 7).toFixed(1));
      this.gazeLine.setAttribute('x1', (headX + 14).toFixed(1));
      this.gazeLine.setAttribute('y1', (headY - 2).toFixed(1));
      this.gazeLine.setAttribute('opacity', (0.25 + Math.abs(pose.eyeX) * 0.6).toFixed(2));
    } else {
      this.horizonGroup.setAttribute('opacity', 0);
    }

    // Posture Alignment Plumb Line
    if (pose.alignmentGood > 0.05) {
      this.alignGroup.setAttribute('opacity', pose.alignmentGood.toFixed(2));
      this.alignLine.setAttribute('x1', headX.toFixed(1));
      this.alignLine.setAttribute('x2', hipX.toFixed(1));
      this.alignLine.setAttribute('y2', (hipY + 12).toFixed(1));
      this.alignHalo.setAttribute('cx', headX.toFixed(1));
      this.alignBadge.setAttribute('cx', headX.toFixed(1));
      this.alignLabel.setAttribute('x', headX.toFixed(1));
    } else {
      this.alignGroup.setAttribute('opacity', 0);
    }

    // Smooth Dynamic Camera Interpolation
    const targetCam = this.getTargetViewBox(headX, headY, hipX, hipY);
    const camBlend = 1 - Math.exp(-7.5 * dt);
    this.cam.x = lerp(this.cam.x, targetCam.x, camBlend);
    this.cam.y = lerp(this.cam.y, targetCam.y, camBlend);
    this.cam.w = lerp(this.cam.w, targetCam.w, camBlend);
    this.cam.h = lerp(this.cam.h, targetCam.h, camBlend);
    this.svg.setAttribute(
      'viewBox',
      `${this.cam.x.toFixed(1)} ${this.cam.y.toFixed(1)} ${this.cam.w.toFixed(1)} ${this.cam.h.toFixed(1)}`
    );

    if (this.onCueChange) {
      this.onCueChange(pose.cue, cycleNum);
    }

    if (this.onTimerTick) {
      const dur = this.routine.durationSec || 20;
      const rem = Math.max(0, Math.ceil(dur - (elapsedSec % dur)));
      const ratio = (elapsedSec % dur) / dur;
      this.onTimerTick(rem, ratio);
    }
  }
}
