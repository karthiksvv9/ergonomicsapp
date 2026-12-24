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

function resolvePoseAsset(routine, cameraOverride, pose) {
  if (!routine) return null;
  if (cameraOverride === 'face') return null;
  if (routine.category === 'Eyes & Blink') return null;
  if (routine.sceneMode === 'meditation') return null;

  const id = (routine.id || '').toLowerCase();
  const title = (routine.title || '').toLowerCase();

  if (routine.walkSpeed > 0 || id.includes('walk') || id.includes('run') || id.includes('jog') || id.includes('march')) {
    if (id.includes('run') || id.includes('jog') || id.includes('high-knee') || id.includes('bounce') || title.includes('run')) {
      return './svg/poses/pose-run.svg';
    }
    return './svg/poses/pose-walk.svg';
  }
  if (routine.category === 'Neck' || id.includes('neck') || id.includes('chin')) {
    return './svg/poses/pose-neck.svg';
  }
  if (routine.category === 'Wrists' || routine.category === 'Shoulders' || id.includes('wrist') || id.includes('hand') || id.includes('reach')) {
    return './svg/poses/pose-hand.svg';
  }
  if (id.includes('leg') || id.includes('ankle') || id.includes('calf') || id.includes('knee') || id.includes('hamstring') || id.includes('glute')) {
    return './svg/poses/pose-leg.svg';
  }
  if (routine.posture === 'Sit → Stand' || id.includes('stand-up')) {
    if (pose && pose.hipY >= 165) {
      return './svg/poses/pose-desk-sit.svg';
    }
    return './svg/poses/pose-stand-align.svg';
  }
  if (routine.posture === 'Standing') {
    if (id.includes('align') || id.includes('posture') || id.includes('stand')) {
      return './svg/poses/pose-stand-align.svg';
    }
    return './svg/poses/pose-stand-front.svg';
  }
  if (routine.sceneMode === 'desk-sit') {
    return './svg/poses/pose-desk-sit.svg';
  }
  return './svg/poses/pose-chair-sit.svg';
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

    this.hairSway = new Spring(0, 95, 10);
    this.hairBounce = new Spring(0, 120, 11);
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
    glow.appendChild(el('stop', { offset: '0%', 'stop-color': 'var(--accent)', 'stop-opacity': '0.14' }));
    glow.appendChild(el('stop', { offset: '100%', 'stop-color': 'var(--accent)', 'stop-opacity': '0' }));
    defs.appendChild(glow);

    const cheekGlow = el('radialGradient', { id: 'cheekGlow', cx: '50%', cy: '50%', r: '50%' });
    cheekGlow.appendChild(el('stop', { offset: '0%', 'stop-color': '#FF8474', 'stop-opacity': '0.28' }));
    cheekGlow.appendChild(el('stop', { offset: '100%', 'stop-color': '#FF8474', 'stop-opacity': '0' }));
    defs.appendChild(cheekGlow);

    const glassClip = el('clipPath', { id: 'glassClip' });
    glassClip.appendChild(el('rect', { x: -7, y: -16, width: 14, height: 22, rx: 3.5 }));
    defs.appendChild(glassClip);

    const winClip = el('clipPath', { id: 'winClip' });
    winClip.appendChild(el('rect', { x: 298, y: 26, width: 108, height: 80, rx: 12 }));
    defs.appendChild(winClip);

    // Almond eye clips for natural poised eyes
    const lEyeClip = el('clipPath', { id: 'lEyeClip' });
    this.lEyeClipShape = el('path', { d: 'M-4.6 0.2 Q0 -3.2 4.4 0.2 Q0 3.0 -4.6 0.2 Z' });
    lEyeClip.appendChild(this.lEyeClipShape);
    defs.appendChild(lEyeClip);

    const rEyeClip = el('clipPath', { id: 'rEyeClip' });
    this.rEyeClipShape = el('path', { d: 'M-4.4 0.2 Q0 -3.2 4.6 0.2 Q0 3.0 -4.4 0.2 Z' });
    rEyeClip.appendChild(this.rEyeClipShape);
    defs.appendChild(rEyeClip);

    this.svg.appendChild(defs);

    // Ambient backdrop + subtle lively studio motes
    this.svg.appendChild(el('ellipse', { cx: 220, cy: 145, rx: 205, ry: 132, fill: 'url(#stageGlow)' }));
    this.mote1 = el('circle', { cx: 118, cy: 76, r: 2.2, fill: 'var(--accent)', opacity: 0.22 });
    this.mote2 = el('circle', { cx: 318, cy: 92, r: 1.8, fill: 'var(--accent)', opacity: 0.18 });
    this.mote3 = el('circle', { cx: 266, cy: 52, r: 1.5, fill: 'var(--accent)', opacity: 0.2 });
    this.svg.append(this.mote1, this.mote2, this.mote3);

    // Custom Navy-Blue Suit Pose SVG Layer (animated with live motion)
    this.poseAssetGroup = el('g', { opacity: 0 });
    this.poseAssetImg = el('image', {
      x: 30,
      y: 12,
      width: 380,
      height: 256,
      preserveAspectRatio: 'xMidYMid meet',
    });
    this.poseAssetGroup.appendChild(this.poseAssetImg);
    this.svg.appendChild(this.poseAssetGroup);
    this.currentPoseAsset = null;
    this.vectorWorld = el('g');
    this.svg.appendChild(this.vectorWorld);

    // Breathing Aura Rings (for Meditation & Breathwork)
    this.breathAuraGroup = el('g', { opacity: 0 });
    this.breathRing1 = el('circle', { cx: 205, cy: 160, r: 44, fill: 'var(--accent)', 'fill-opacity': 0.06, stroke: 'var(--accent)', 'stroke-opacity': 0.22, 'stroke-width': 1.2 });
    this.breathRing2 = el('circle', { cx: 205, cy: 160, r: 64, fill: 'none', stroke: 'var(--accent)', 'stroke-opacity': 0.14, 'stroke-width': 1.0, 'stroke-dasharray': '4 5' });
    this.breathAuraGroup.append(this.breathRing2, this.breathRing1);
    this.svg.appendChild(this.breathAuraGroup);

    // Clean Desk-Free Studio Seat (for clean-sit exercises)
    this.cleanSeatGroup = el('g', { opacity: 0 });
    this.cleanSeatGroup.appendChild(el('rect', { x: 142, y: 207, width: 54, height: 10, rx: 5, fill: 'currentColor', opacity: 0.18 }));
    this.cleanSeatGroup.appendChild(el('line', { x1: 169, y1: 217, x2: 169, y2: 256, stroke: 'currentColor', 'stroke-opacity': 0.16, 'stroke-width': 4, 'stroke-linecap': 'round' }));
    this.cleanSeatGroup.appendChild(el('path', { d: 'M150 261 L169 256 L188 261', fill: 'none', stroke: 'currentColor', 'stroke-opacity': 0.18, 'stroke-width': 3.5, 'stroke-linecap': 'round' }));
    this.svg.appendChild(this.cleanSeatGroup);

    // Meditation Mat (for meditation exercises)
    this.meditationMatGroup = el('g', { opacity: 0 });
    this.meditationMatGroup.appendChild(el('ellipse', { cx: 205, cy: 248, rx: 58, ry: 8.5, fill: 'var(--accent)', opacity: 0.14 }));
    this.meditationMatGroup.appendChild(el('ellipse', { cx: 205, cy: 246, rx: 46, ry: 6, fill: 'var(--accent)', opacity: 0.22 }));
    this.svg.appendChild(this.meditationMatGroup);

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

    // Minimalist Adjustable Sit-Stand Desk (telescoping inner legs + smooth height lift)
    this.deskGroup = el('g', { fill: 'none', 'stroke-linecap': 'round' });
    this.deskOuterLeg1 = el('line', { x1: 370, y1: 204, x2: 370, y2: 262, stroke: 'currentColor', 'stroke-opacity': 0.24, 'stroke-width': 5.5 });
    this.deskOuterLeg2 = el('line', { x1: 270, y1: 204, x2: 270, y2: 262, stroke: 'currentColor', 'stroke-opacity': 0.16, 'stroke-width': 4.5 });
    this.deskLeg1 = el('line', { x1: 370, y1: 194, x2: 370, y2: 220, stroke: 'var(--accent)', 'stroke-opacity': 0.45, 'stroke-width': 3.2 });
    this.deskLeg2 = el('line', { x1: 270, y1: 194, x2: 270, y2: 220, stroke: 'var(--accent)', 'stroke-opacity': 0.35, 'stroke-width': 2.5 });
    this.deskLiftIndicator = el('g', { opacity: 0 });
    this.deskLiftIndicator.appendChild(el('path', { d: 'M256 178 L256 158 M252 163 L256 158 L260 163', stroke: 'var(--accent)', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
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
    this.deskGroup.append(this.deskOuterLeg1, this.deskOuterLeg2, this.deskLeg1, this.deskLeg2, this.deskTopGroup, this.deskLiftIndicator);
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
      r: 35,
      fill: 'none',
      stroke: 'var(--accent)',
      'stroke-opacity': 0.22,
      'stroke-width': 1.0,
      'stroke-dasharray': '3 4',
    });
    this.faceOrbitalDot = el('circle', { cx: 0, cy: -35, r: 2.8, fill: 'var(--accent)', opacity: 0.8 });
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

    // ===== PROFESSIONAL BUSINESSWOMAN IN BLAZER SUIT =====

    // Shoulder-length Asymmetrical Lob Back Hair (curves inward cleanly above shoulders)
    this.lobBackHairGroup = el('g');
    this.lobBackHairPath = el('path', {
      d: 'M-19 -6 C-24 6, -26 20, -21 31 C-17 34, -12 31, -13 27 C-10 28, 10 28, 13 27 C12 31, 17 34, 21 31 C26 20, 24 6, 19 -6 C17 -22, -17 -22, -19 -6 Z',
      fill: '#1D1A3B',
    });
    this.lobHairHighlight = el('path', {
      d: 'M11 -17 C19 -11, 23 6, 20 26 C18.5 29, 16.5 29, 15.5 27 C18.5 14, 17 -6, 11 -17 Z',
      fill: '#2C315E',
      opacity: 0.85,
    });
    this.lobBackHairGroup.append(this.lobBackHairPath, this.lobHairHighlight);
    this.svg.appendChild(this.lobBackHairGroup);

    // Back Arm (Left) — tailored blazer sleeve + delicate hand
    this.lSleevePath = el('path', { fill: 'color-mix(in srgb, var(--accent) 36%, #162040)' });
    this.lForearmPath = el('path', { fill: '#E8A882' });
    this.lHandGroup = el('g');
    this.lHandGroup.appendChild(el('ellipse', { cx: 0, cy: 3.0, rx: 3.4, ry: 4.3, fill: '#E8A882' }));
    this.lHandGroup.appendChild(el('path', { d: 'M-1.5 5.6 L-1.5 9.8 M0.2 6.0 L0.2 10.6 M1.9 5.6 L1.9 9.4', stroke: '#D28E68', 'stroke-width': 1.25, 'stroke-linecap': 'round' }));
    this.svg.append(this.lSleevePath, this.lForearmPath, this.lHandGroup);

    // Back Leg (Left) — tailored navy suit trouser + office flat/pump
    this.lThighPath = el('path', { fill: 'color-mix(in srgb, var(--accent) 26%, #131A33)' });
    this.lShinPath = el('path', { fill: 'color-mix(in srgb, var(--accent) 22%, #10162B)' });
    this.lShoeGroup = el('g');
    this.lShoeGroup.appendChild(el('path', { d: 'M-4.5 0 C-4.5 -3 2 -3.5 6.5 0 L14 2.5 C15.5 3.2 14.5 5 11.5 5 L-4.5 5 Z', fill: '#151226' }));
    this.svg.append(this.lThighPath, this.lShinPath, this.lShoeGroup);

    // Front Leg (Right) — tailored suit trouser + office flat/pump
    this.rThighPath = el('path', { fill: 'color-mix(in srgb, var(--accent) 36%, #1A2447)' });
    this.rShinPath = el('path', { fill: 'color-mix(in srgb, var(--accent) 32%, #161F3E)' });
    this.rShoeGroup = el('g');
    this.rShoeGroup.appendChild(el('path', { d: 'M-4.5 0 C-4.5 -3 2 -3.5 6.5 0 L14.5 2.5 C16 3.2 15 5 12 5 L-4.5 5 Z', fill: '#1C1833' }));
    this.svg.append(this.rThighPath, this.rShinPath, this.rShoeGroup);

    // Torso — Tailored Business Suit Blazer + White Collared Dress Shirt + Notched Lapels
    this.torsoGroup = el('g');
    this.blazerLowerPath = el('path', { fill: 'color-mix(in srgb, var(--accent) 32%, #151F3D)' });
    this.blazerPath = el('path', { fill: 'color-mix(in srgb, var(--accent) 52%, #1F3263)' });
    this.shirtVPath = el('path', { fill: '#FFFFFF' });
    this.shirtFoldLine = el('path', { fill: 'none', stroke: '#CBD5E1', 'stroke-width': 0.9, 'stroke-linecap': 'round' });
    this.shirtCollarL = el('path', { fill: '#FFFFFF', stroke: '#E2E8F0', 'stroke-width': 0.7 });
    this.shirtCollarR = el('path', { fill: '#FFFFFF', stroke: '#E2E8F0', 'stroke-width': 0.7 });
    this.lapelL = el('path', { fill: 'color-mix(in srgb, var(--accent) 72%, #284680)' });
    this.lapelR = el('path', { fill: 'color-mix(in srgb, var(--accent) 72%, #284680)' });
    this.torsoGroup.append(
      this.blazerLowerPath,
      this.blazerPath,
      this.shirtVPath,
      this.shirtFoldLine,
      this.shirtCollarL,
      this.shirtCollarR,
      this.lapelL,
      this.lapelR
    );
    this.svg.appendChild(this.torsoGroup);

    // Graceful Neck & Under-Chin Shadow
    this.neckPath = el('path', { fill: '#F0B28B' });
    this.neckShadow = el('path', { fill: '#DE9A72', opacity: 0.75 });
    this.svg.append(this.neckPath, this.neckShadow);

    // ===== FLAT-VECTOR PROFESSIONAL WOMAN HEAD (2.5D RIG) =====
    this.headGroup = el('g');

    // Back hair crown cap
    this.crownBackHair = el('path', {
      d: 'M-18.5 -5 C-20 -22, 20 -22, 18.5 -5 C18 6, 15 14, 11 17 L-11 17 C-15 14, -18 6, -18.5 -5 Z',
      fill: '#1D1A3B',
    });

    // Ears + White Pearl Stud Earrings
    this.earLeftGroup = el('g');
    this.earLeft = el('ellipse', { cx: -15.8, cy: 3.0, rx: 2.6, ry: 4.4, fill: '#EAAC86' });
    this.earringL = el('circle', { cx: -15.6, cy: 6.4, r: 1.5, fill: '#FFFFFF' });
    this.earLeftGroup.append(this.earLeft, this.earringL);

    this.earRightGroup = el('g');
    this.earRight = el('ellipse', { cx: 15.8, cy: 3.0, rx: 2.6, ry: 4.4, fill: '#EAAC86' });
    this.earringR = el('circle', { cx: 15.6, cy: 6.4, r: 1.5, fill: '#FFFFFF' });
    this.earRightGroup.append(this.earRight, this.earringR);

    // Refined Oval Jawline
    this.faceContour = el('path', {
      d: 'M-15.6 -5 C-16.0 6.5, -11.5 16.0, -4.4 20.2 Q0 22.4 4.4 20.2 C11.5 16.0, 16.0 6.5, 15.6 -5 C15.6 -18.5, -15.6 -18.5, -15.6 -5 Z',
      fill: '#F4BC94',
    });

    // 2.5D Face Features
    this.faceFeatures = el('g');

    // Poised Almond Left Eye (warm dark-brown iris + winged upper lash)
    this.lEyeGroup = el('g', { transform: 'translate(-6.6, 0.8)' });
    this.lSclera = el('path', { d: 'M-4.6 0.2 Q0 -3.2 4.4 0.2 Q0 3.0 -4.6 0.2 Z', fill: '#FFFFFF' });
    const lIrisWrap = el('g', { 'clip-path': 'url(#lEyeClip)' });
    this.lIris = el('g');
    this.lIris.appendChild(el('circle', { cx: 0, cy: 0.1, r: 2.55, fill: '#5B2C20' }));
    this.lIris.appendChild(el('circle', { cx: 0, cy: 0.1, r: 1.2, fill: '#22100B' }));
    this.lIris.appendChild(el('circle', { cx: -0.9, cy: -0.9, r: 0.75, fill: '#FFFFFF' }));
    this.lLidCover = el('path', { d: 'M-5.5 -4.5 L5.5 -4.5 L5.5 0.5 L-5.5 0.5 Z', fill: '#F4BC94' });
    lIrisWrap.append(this.lIris, this.lLidCover);
    this.lUpperLash = el('path', {
      d: 'M-5.2 -0.3 Q0 -3.5 4.4 0.1',
      fill: 'none',
      stroke: '#1B162E',
      'stroke-width': 1.35,
      'stroke-linecap': 'round',
    });
    this.lEyeGroup.append(this.lSclera, lIrisWrap, this.lUpperLash);

    // Poised Almond Right Eye
    this.rEyeGroup = el('g', { transform: 'translate(6.6, 0.8)' });
    this.rSclera = el('path', { d: 'M-4.4 0.2 Q0 -3.2 4.6 0.2 Q0 3.0 -4.4 0.2 Z', fill: '#FFFFFF' });
    const rIrisWrap = el('g', { 'clip-path': 'url(#rEyeClip)' });
    this.rIris = el('g');
    this.rIris.appendChild(el('circle', { cx: 0, cy: 0.1, r: 2.55, fill: '#5B2C20' }));
    this.rIris.appendChild(el('circle', { cx: 0, cy: 0.1, r: 1.2, fill: '#22100B' }));
    this.rIris.appendChild(el('circle', { cx: -0.9, cy: -0.9, r: 0.75, fill: '#FFFFFF' }));
    this.rLidCover = el('path', { d: 'M-5.5 -4.5 L5.5 -4.5 L5.5 0.5 L-5.5 0.5 Z', fill: '#F4BC94' });
    rIrisWrap.append(this.rIris, this.rLidCover);
    this.rUpperLash = el('path', {
      d: 'M-4.4 0.1 Q0 -3.5 5.2 -0.3',
      fill: 'none',
      stroke: '#1B162E',
      'stroke-width': 1.35,
      'stroke-linecap': 'round',
    });
    this.rEyeGroup.append(this.rSclera, rIrisWrap, this.rUpperLash);

    // Clean Arched Eyebrows
    this.lBrow = el('path', { d: 'M-10.8 -3.6 Q-6.8 -5.8 -3.0 -3.8', fill: 'none', stroke: '#241E38', 'stroke-width': 1.45, 'stroke-linecap': 'round' });
    this.rBrow = el('path', { d: 'M3.0 -3.8 Q6.8 -5.8 10.8 -3.6', fill: 'none', stroke: '#241E38', 'stroke-width': 1.45, 'stroke-linecap': 'round' });

    // Subtle Nose Bridge Shadow & Tip + Crimson Berry Lips
    this.noseShadow = el('path', { d: 'M-1.2 1.5 L-1.4 7.6 Q-0.6 9.2 0.8 8.6', fill: 'none', stroke: '#E09C74', 'stroke-width': 1.1, 'stroke-linecap': 'round' });
    this.lipsGroup = el('g');
    this.lipsGroup.appendChild(
      el('path', { d: 'M-4.2 13.4 Q-1.8 12.2 0 13.0 Q1.8 12.2 4.2 13.4 Q0 16.4 -4.2 13.4 Z', fill: '#B22A49' })
    );
    this.lipsGroup.appendChild(
      el('path', { d: 'M-3.6 13.5 Q0 14.3 3.6 13.5', fill: 'none', stroke: '#8C1D37', 'stroke-width': 0.75, 'stroke-linecap': 'round' })
    );

    // Warmth cheek glow (matches reference portrait warmth)
    this.cheekGlowL = el('ellipse', { cx: -8.8, cy: 5.5, rx: 4.2, ry: 2.3, fill: 'url(#cheekGlow)' });
    this.cheekGlowR = el('ellipse', { cx: 8.8, cy: 5.5, rx: 4.2, ry: 2.3, fill: 'url(#cheekGlow)' });

    this.faceFeatures.append(
      this.cheekGlowL,
      this.cheekGlowR,
      this.lEyeGroup,
      this.rEyeGroup,
      this.lBrow,
      this.rBrow,
      this.noseShadow,
      this.lipsGroup
    );

    // Sleek Asymmetrical Side-Parted Hair Crown & Sweeping Forehead Bangs
    this.frontHairGroup = el('g');
    this.sideSweepLeft = el('path', {
      d: 'M-17.2 -3 C-18.8 -19.5, 4 -24.5, 11.2 -17.0 C5 -14.5, -9 -7.5, -15.4 0.8 C-16.5 -0.8, -17.0 -2.0, -17.2 -3 Z',
      fill: '#1D1A3B',
    });
    this.sideSweepRight = el('path', {
      d: 'M10.2 -17.5 C16.5 -16.2, 18.8 -7.5, 16.8 1.5 C15.2 -3.5, 13.2 -11.5, 9.5 -16.0 Z',
      fill: '#2B305C',
    });
    this.frontHairGroup.append(this.sideSweepLeft, this.sideSweepRight);

    this.headGroup.append(
      this.crownBackHair,
      this.earLeftGroup,
      this.earRightGroup,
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

    // Front Arm (Right) — tailored blazer sleeve + slender wrist & hand
    this.rSleevePath = el('path', { fill: 'color-mix(in srgb, var(--accent) 46%, #1B2954)' });
    this.rForearmPath = el('path', { fill: '#F4BC94' });
    this.rHandGroup = el('g');
    this.rHandGroup.appendChild(el('ellipse', { cx: 0, cy: 3.0, rx: 3.5, ry: 4.4, fill: '#F4BC94' }));
    this.rHandGroup.appendChild(el('ellipse', { cx: 3.3, cy: 1.9, rx: 1.4, ry: 2.6, transform: 'rotate(24 3.3 1.9)', fill: '#E8A882' }));
    this.rHandGroup.appendChild(el('path', { d: 'M-1.6 5.8 L-1.6 10.2 M0.2 6.2 L0.2 11.2 M1.9 5.8 L1.9 9.8', stroke: '#DC9A74', 'stroke-width': 1.3, 'stroke-linecap': 'round' }));
    this.svg.append(this.rSleevePath, this.rForearmPath, this.rHandGroup);

    // Move all procedural vector scene nodes into this.vectorWorld so poseAsset toggles cleanly
    let afterWorld = false;
    for (const child of [...this.svg.childNodes]) {
      if (child === this.vectorWorld) {
        afterWorld = true;
        continue;
      }
      if (afterWorld) {
        this.vectorWorld.appendChild(child);
      }
    }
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
    if (resolvePoseAsset(this.routine, this.cameraOverride)) {
      return { x: 0, y: 0, w: 440, h: 290 };
    }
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
      const isDeskScene = this.routine.sceneMode === 'desk-sit' || this.routine.sceneMode === 'desk-stand' || this.routine.eyeLensMode === 'horizon';
      const cx = this.routine.eyeLensMode === 'horizon' ? 255 : isDeskScene ? hipX + 42 : hipX + 8;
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
    const mode = this.routine.sceneMode || 'clean-sit';

    // Animate subtle floating background motes
    this.mote1.setAttribute('cy', (76 + Math.sin(elapsedSec * 1.1) * 4).toFixed(1));
    this.mote2.setAttribute('cy', (92 + Math.cos(elapsedSec * 0.9) * 5).toFixed(1));
    this.mote3.setAttribute('cx', (266 + Math.sin(elapsedSec * 0.7) * 5).toFixed(1));

    const poseAsset = resolvePoseAsset(this.routine, this.cameraOverride, pose);
    if (poseAsset) {
      if (this.currentPoseAsset !== poseAsset) {
        this.currentPoseAsset = poseAsset;
        this.poseAssetImg.setAttribute('href', poseAsset);
      }
      this.svg.setAttribute('viewBox', '0 0 440 290');
      this.poseAssetGroup.setAttribute('opacity', 1);
      this.poseAssetGroup.style.display = 'inline';
      if (this.vectorWorld) {
        this.vectorWorld.setAttribute('opacity', 0);
        this.vectorWorld.style.display = 'none';
      }
      this.cleanSeatGroup.setAttribute('opacity', 0);
      this.meditationMatGroup.setAttribute('opacity', 0);
      this.chairGroup.setAttribute('opacity', 0);
      this.deskGroup.setAttribute('opacity', 0);
      this.floorLine.setAttribute('opacity', 1);
      this.floorShadow.setAttribute('opacity', 0.06);
      this.floorShadow.setAttribute('cx', '220');

      // Subtle Live2D-style breathing, stride bounce, or ergonomic stretch sway
      const breath = Math.sin(elapsedSec * 2.1);
      let dx = 0;
      let dy = breath * 1.8;
      let rot = breath * 0.6;
      if (walkSpeed > 0) {
        const stride = Math.sin(elapsedSec * walkSpeed * Math.PI * 2);
        dx = stride * 5.5;
        dy = -Math.abs(Math.cos(elapsedSec * walkSpeed * Math.PI * 2)) * 4.5;
        rot = stride * 1.4;
      } else if (poseAsset.includes('pose-neck') || poseAsset.includes('pose-hand') || poseAsset.includes('pose-leg')) {
        const sway = Math.sin(elapsedSec * 1.7);
        rot = sway * 1.5;
        dy = Math.abs(sway) * -2.2;
      }
      const scaleY = 1 + breath * 0.008;
      this.poseAssetGroup.setAttribute(
        'transform',
        `translate(${dx.toFixed(1)} ${dy.toFixed(1)}) rotate(${rot.toFixed(2)} 220 155) translate(220 268) scale(1 ${scaleY.toFixed(4)}) translate(-220 -268)`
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
      return;
    }

    this.currentPoseAsset = null;
    this.poseAssetGroup.setAttribute('opacity', 0);
    this.poseAssetGroup.style.display = 'none';
    if (this.vectorWorld) {
      this.vectorWorld.setAttribute('opacity', 1);
      this.vectorWorld.style.display = 'inline';
    }

    this.cleanSeatGroup.setAttribute('opacity', 0);
    this.meditationMatGroup.setAttribute('opacity', 0);
    this.floorLine.setAttribute('opacity', 1);
    this.floorShadow.setAttribute('opacity', 0.07);

    this.deskLiftIndicator.setAttribute('opacity', 0);

    if (mode === 'open-floor') {
      this.chairGroup.setAttribute('opacity', 0);
      this.deskGroup.setAttribute('opacity', 0);
      this.floorShadow.setAttribute('cx', pose.hipX.toFixed(1));
    } else if (mode === 'meditation') {
      this.chairGroup.setAttribute('opacity', 0);
      this.deskGroup.setAttribute('opacity', 0);
      this.floorLine.setAttribute('opacity', 0);
      this.floorShadow.setAttribute('opacity', 0);
      this.meditationMatGroup.setAttribute('opacity', 1);
    } else if (mode === 'clean-sit') {
      this.chairGroup.setAttribute('opacity', 0);
      this.deskGroup.setAttribute('opacity', 0);
      this.cleanSeatGroup.setAttribute('opacity', activeCam === 'face' ? 0.16 : 1);
      this.floorShadow.setAttribute('cx', '172');
    } else if (activeCam === 'face') {
      this.chairGroup.setAttribute('opacity', 0.16);
      this.chairGroup.setAttribute('transform', '');
      this.deskGroup.setAttribute('opacity', 0.16);
      this.deskTopGroup.setAttribute('transform', '');
      this.deskLeg1.setAttribute('y1', 194);
      this.deskLeg2.setAttribute('y1', 194);
    } else if (mode === 'desk-stand') {
      const liftPx = clamp(pose.deskHeight ?? 1, 0, 1) * 36;
      const topY = 194 - liftPx;
      this.chairGroup.setAttribute('opacity', 0.6);
      this.chairGroup.setAttribute('transform', 'translate(-20, 0)');
      this.deskGroup.setAttribute('opacity', 1);
      this.deskTopGroup.setAttribute('transform', `translate(0, ${(-liftPx).toFixed(1)})`);
      this.deskLeg1.setAttribute('y1', topY.toFixed(1));
      this.deskLeg2.setAttribute('y1', topY.toFixed(1));
      this.deskLiftIndicator.setAttribute('opacity', liftPx > 4 && liftPx < 34 ? '0.9' : '0');
      this.deskLiftIndicator.setAttribute('transform', `translate(0, ${(-liftPx * 0.6).toFixed(1)})`);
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

    const breath = Math.sin(elapsedSec * 2.1) * 1.1;
    const autoBlinkPhase = elapsedSec % 4.3;
    const autoBlink = autoBlinkPhase > 4.12 ? Math.sin(((autoBlinkPhase - 4.12) / 0.18) * Math.PI) : 0;
    const blinkAmt = clamp(Math.max(pose.blink, autoBlink), 0, 1);

    const hipX = pose.hipX;
    const hipY = pose.hipY;

    // Tailored Suit Trousers & Shoes (or cross-legged lotus silhouette for meditation)
    if (mode === 'meditation') {
      this.lThighPath.setAttribute('d', taperedLimbPath(hipX - 4, hipY + 2, hipX - 34, hipY + 18, 7.6, 6.2));
      this.lShinPath.setAttribute('d', taperedLimbPath(hipX - 34, hipY + 18, hipX + 4, hipY + 22, 6.0, 4.5));
      this.lShoeGroup.setAttribute('transform', `translate(${(hipX + 4).toFixed(1)}, ${(hipY + 22).toFixed(1)})`);

      this.rThighPath.setAttribute('d', taperedLimbPath(hipX + 4, hipY + 2, hipX + 34, hipY + 18, 7.8, 6.3));
      this.rShinPath.setAttribute('d', taperedLimbPath(hipX + 34, hipY + 18, hipX - 4, hipY + 22, 6.1, 4.5));
      this.rShoeGroup.setAttribute('transform', `translate(${(hipX - 10).toFixed(1)}, ${(hipY + 22).toFixed(1)}) scale(-1, 1)`);
    } else {
      const thighLen = 50;
      const shinLen = 50;
      const lHipX = hipX - 3;
      const rHipX = hipX + 3;

      const lKnee = limbEnd(lHipX, hipY, pose.lThigh, thighLen);
      const lAnkle = limbEnd(lKnee.x, lKnee.y, pose.lShin, shinLen);
      this.lThighPath.setAttribute('d', taperedLimbPath(lHipX, hipY, lKnee.x, lKnee.y, 7.6, 5.6));
      this.lShinPath.setAttribute('d', taperedLimbPath(lKnee.x, lKnee.y, lAnkle.x, lAnkle.y, 5.5, 4.1));
      this.lShoeGroup.setAttribute('transform', `translate(${lAnkle.x.toFixed(1)}, ${Math.min(258, lAnkle.y).toFixed(1)})`);

      const rKnee = limbEnd(rHipX, hipY, pose.rThigh, thighLen);
      const rAnkle = limbEnd(rKnee.x, rKnee.y, pose.rShin, shinLen);
      this.rThighPath.setAttribute('d', taperedLimbPath(rHipX, hipY, rKnee.x, rKnee.y, 7.9, 5.8));
      this.rShinPath.setAttribute('d', taperedLimbPath(rKnee.x, rKnee.y, rAnkle.x, rAnkle.y, 5.7, 4.2));
      this.rShoeGroup.setAttribute('transform', `translate(${rAnkle.x.toFixed(1)}, ${Math.min(258, rAnkle.y).toFixed(1)})`);
    }

    // Spine & Blazer Suit Torso
    const leanRad = ((pose.torsoLean + pose.slouch * 14) * Math.PI) / 180;
    const torsoLen = 65 - pose.slouch * 4;
    const shoulderCenterX = hipX + Math.sin(leanRad) * torsoLen;
    const shoulderCenterY = hipY - Math.cos(leanRad) * torsoLen + pose.shoulderLift - breath * 0.45;

    const twistShift = pose.torsoTwist * 10;
    const chestHalfW = 15.0 - Math.abs(pose.torsoTwist) * 2.5 + breath * 0.35;
    const waistHalfW = 11.2;
    const sx = shoulderCenterX + twistShift * 0.4;
    const cx = sx + clamp(pose.headTurn, -1, 1) * 2.5;

    this.blazerLowerPath.setAttribute(
      'd',
      `M ${hipX - waistHalfW - 1.5} ${hipY + 6} L ${hipX - waistHalfW} ${hipY - 12} L ${hipX + waistHalfW} ${hipY - 12} L ${hipX + waistHalfW + 1.5} ${hipY + 6} Z`
    );
    this.blazerPath.setAttribute(
      'd',
      [
        `M ${hipX - waistHalfW} ${hipY - 10}`,
        `Q ${hipX - 11 + pose.slouch * 5} ${(hipY + shoulderCenterY) * 0.5}, ${sx - chestHalfW} ${shoulderCenterY}`,
        `Q ${sx} ${shoulderCenterY - 3}, ${sx + chestHalfW} ${shoulderCenterY}`,
        `Q ${hipX + 12 + pose.slouch * 7} ${(hipY + shoulderCenterY) * 0.5}, ${hipX + waistHalfW} ${hipY - 10}`,
        `Q ${hipX} ${hipY - 5}, ${hipX - waistHalfW} ${hipY - 10}`,
        'Z',
      ].join(' ')
    );

    // Crisp White Collared Shirt + Notched Blazer Lapels
    const vBotY = shoulderCenterY + 26;
    this.shirtVPath.setAttribute(
      'd',
      `M ${(cx - 7.5).toFixed(1)} ${(shoulderCenterY - 1).toFixed(1)} L ${cx.toFixed(1)} ${vBotY.toFixed(1)} L ${(cx + 7.5).toFixed(1)} ${(shoulderCenterY - 1).toFixed(1)} Z`
    );
    this.shirtFoldLine.setAttribute(
      'd',
      `M ${cx.toFixed(1)} ${(shoulderCenterY + 14).toFixed(1)} L ${cx.toFixed(1)} ${vBotY.toFixed(1)}`
    );
    this.shirtCollarL.setAttribute(
      'd',
      `M ${(cx - 7.5).toFixed(1)} ${(shoulderCenterY - 2).toFixed(1)} L ${(cx - 1.5).toFixed(1)} ${(shoulderCenterY + 11).toFixed(1)} L ${(cx - 7).toFixed(1)} ${(shoulderCenterY + 9).toFixed(1)} Z`
    );
    this.shirtCollarR.setAttribute(
      'd',
      `M ${(cx + 7.5).toFixed(1)} ${(shoulderCenterY - 2).toFixed(1)} L ${(cx + 1.5).toFixed(1)} ${(shoulderCenterY + 11).toFixed(1)} L ${(cx + 7).toFixed(1)} ${(shoulderCenterY + 9).toFixed(1)} Z`
    );
    this.lapelL.setAttribute(
      'd',
      `M ${(cx - 8).toFixed(1)} ${(shoulderCenterY - 1).toFixed(1)} L ${(cx - 12.5).toFixed(1)} ${(shoulderCenterY + 7).toFixed(1)} L ${(cx - 10).toFixed(1)} ${(shoulderCenterY + 9).toFixed(1)} L ${(cx - 12).toFixed(1)} ${(shoulderCenterY + 14).toFixed(1)} L ${cx.toFixed(1)} ${(vBotY + 2).toFixed(1)} Z`
    );
    this.lapelR.setAttribute(
      'd',
      `M ${(cx + 8).toFixed(1)} ${(shoulderCenterY - 1).toFixed(1)} L ${(cx + 12.5).toFixed(1)} ${(shoulderCenterY + 7).toFixed(1)} L ${(cx + 10).toFixed(1)} ${(shoulderCenterY + 9).toFixed(1)} L ${(cx + 12).toFixed(1)} ${(shoulderCenterY + 14).toFixed(1)} L ${cx.toFixed(1)} ${(vBotY + 2).toFixed(1)} Z`
    );

    // Graceful Neck & Under-Chin Crescent Shadow
    const neckTopX = shoulderCenterX + pose.slouch * 9 + pose.headTilt * 0.25;
    const neckTopY = shoulderCenterY - 14 + Math.abs(pose.headTilt) * 0.08;
    this.neckPath.setAttribute('d', taperedLimbPath(shoulderCenterX + 0.5, shoulderCenterY + 2, neckTopX, neckTopY, 4.6, 4.2));

    const headX = neckTopX + pose.slouch * 4 + pose.headTilt * 0.25;
    const headY = neckTopY - 13.5;
    this.neckShadow.setAttribute(
      'd',
      `M ${(neckTopX - 4.4).toFixed(1)} ${(neckTopY + 0.5).toFixed(1)} Q ${neckTopX.toFixed(1)} ${(neckTopY + 6.0).toFixed(1)} ${(neckTopX + 4.4).toFixed(1)} ${(neckTopY + 0.5).toFixed(1)} Z`
    );

    // Secondary Spring Physics for Lob Hair Sway
    const headVx = (headX - this.prevHeadX) / Math.max(0.005, dt);
    const headVy = (headY - this.prevHeadY) / Math.max(0.005, dt);
    this.prevHeadX = headX;
    this.prevHeadY = headY;
    const walkWave = walkSpeed > 0 ? Math.sin(walkPhase) * 1.8 : 0;
    const sway = clamp(this.hairSway.step(clamp(-headVx * 0.02 + pose.headTilt * 0.16 + walkWave, -5, 5), dt), -6, 6);
    const hairBob = clamp(this.hairBounce.step(clamp(-headVy * 0.02, -3.5, 3.5), dt), -4, 4);

    const headAngle = pose.headNod * 0.65 + pose.headTilt * 0.85;
    this.headGroup.setAttribute('transform', `translate(${headX.toFixed(1)}, ${headY.toFixed(1)}) rotate(${headAngle.toFixed(1)})`);

    this.lobBackHairGroup.setAttribute(
      'transform',
      `translate(${headX.toFixed(1)}, ${headY.toFixed(1)}) rotate(${(headAngle * 0.45 + sway * 0.85).toFixed(1)}) translate(0, ${(hairBob * 0.45).toFixed(1)})`
    );

    // 2.5D Head Parallax
    const ax = clamp(pose.headTurn, -1, 1);
    const ay = clamp(pose.headNod / 18, -1, 1);
    const px = ax * 6.4;
    const py = ay * 4.0;

    this.crownBackHair.setAttribute('transform', `translate(${(-px * 0.35).toFixed(1)}, ${(-py * 0.2).toFixed(1)})`);
    this.earLeftGroup.setAttribute('transform', `translate(${(-px * 0.25).toFixed(1)}, 0) scale(${clamp(1 + ax * 0.35, 0.25, 1.2).toFixed(2)}, 1)`);
    this.earRightGroup.setAttribute('transform', `translate(${(-px * 0.25).toFixed(1)}, 0) scale(${clamp(1 - ax * 0.35, 0.25, 1.2).toFixed(2)}, 1)`);

    const featScaleX = 1 - Math.abs(ax) * 0.13;
    this.faceFeatures.setAttribute(
      'transform',
      `translate(${px.toFixed(1)}, ${py.toFixed(1)}) scale(${featScaleX.toFixed(3)}, 1)`
    );
    this.frontHairGroup.setAttribute(
      'transform',
      `translate(${(px * 0.55 + sway * 0.25).toFixed(1)}, ${(py * 0.3 + hairBob * 0.25).toFixed(1)})`
    );

    // Almond Eye Blink & 360° Eye Roll
    const lensMode = this.routine.eyeLensMode || 'none';
    let eyeOffsetX = pose.eyeX * 1.9;
    let eyeOffsetY = pose.eyeY * 1.3;

    if (lensMode === 'roll-cw') {
      const ang = progress * Math.PI * 2 - Math.PI / 2;
      eyeOffsetX = Math.cos(ang) * 2.0;
      eyeOffsetY = Math.sin(ang) * 1.4;
    } else if (lensMode === 'roll-ccw') {
      const ang = -progress * Math.PI * 2 - Math.PI / 2;
      eyeOffsetX = Math.cos(ang) * 2.0;
      eyeOffsetY = Math.sin(ang) * 1.4;
    } else if (lensMode === 'figure8') {
      const ang = progress * Math.PI * 2;
      eyeOffsetX = Math.sin(ang) * 2.1;
      eyeOffsetY = Math.sin(ang * 2) * 1.25;
    }

    this.lIris.setAttribute('transform', `translate(${eyeOffsetX.toFixed(2)}, ${eyeOffsetY.toFixed(2)})`);
    this.rIris.setAttribute('transform', `translate(${eyeOffsetX.toFixed(2)}, ${eyeOffsetY.toFixed(2)})`);

    const topArch = lerp(-3.2, 1.4, blinkAmt);
    const botArch = lerp(3.0, 1.4, blinkAmt * 0.72);
    const lClipD = `M-4.6 0.2 Q0 ${topArch.toFixed(2)} 4.4 0.2 Q0 ${botArch.toFixed(2)} -4.6 0.2 Z`;
    const rClipD = `M-4.4 0.2 Q0 ${topArch.toFixed(2)} 4.6 0.2 Q0 ${botArch.toFixed(2)} -4.4 0.2 Z`;
    this.lEyeClipShape.setAttribute('d', lClipD);
    this.rEyeClipShape.setAttribute('d', rClipD);
    this.lSclera.setAttribute('d', lClipD);
    this.rSclera.setAttribute('d', rClipD);

    const lidY = lerp(-4.2, 4.0, blinkAmt);
    this.lLidCover.setAttribute('transform', `translate(0, ${lidY.toFixed(2)})`);
    this.rLidCover.setAttribute('transform', `translate(0, ${lidY.toFixed(2)})`);

    this.lUpperLash.setAttribute('d', `M-5.2 -0.3 Q0 ${(topArch - 0.3).toFixed(2)} 4.4 0.1`);
    this.rUpperLash.setAttribute('d', `M-4.4 0.1 Q0 ${(topArch - 0.3).toFixed(2)} 5.2 -0.3`);

    const browDy = -pose.browLift * 1.4 + blinkAmt * 0.7 - eyeOffsetY * 0.3;
    this.lBrow.setAttribute('transform', `translate(0, ${browDy.toFixed(2)})`);
    this.rBrow.setAttribute('transform', `translate(0, ${browDy.toFixed(2)})`);

    if (lensMode === 'roll-cw' || lensMode === 'roll-ccw' || lensMode === 'figure8') {
      this.faceOrbitalGroup.setAttribute('opacity', 1);
      this.faceOrbitalGroup.setAttribute('transform', `translate(${headX.toFixed(1)}, ${headY.toFixed(1)})`);
      this.faceOrbitalDot.setAttribute('cx', ((eyeOffsetX / 2.1) * 35).toFixed(1));
      this.faceOrbitalDot.setAttribute('cy', ((eyeOffsetY / 1.5) * 35).toFixed(1));
    } else {
      this.faceOrbitalGroup.setAttribute('opacity', 0);
    }

    // Blazer Sleeves & Delicate Hands
    const frontFactor = 1 - clamp(Math.abs(pose.headTurn) * 2.5, 0, 1);
    const lShoulderX = shoulderCenterX - lerp(6, 13.0, frontFactor) - twistShift * 0.85;
    const lShoulderY = shoulderCenterY + 5;
    const rShoulderX = shoulderCenterX + lerp(4.5, 13.0, frontFactor) + twistShift * 0.85;
    const rShoulderY = shoulderCenterY + 5.5;

    const lUpperDeg = lerp(pose.lUpperArm, -10, frontFactor * (this.routine.camera === 'face' ? 1 : 0));
    const lForeDeg = lerp(pose.lForearm, -4, frontFactor * (this.routine.camera === 'face' ? 1 : 0));
    const rUpperDeg = lerp(pose.rUpperArm, 10, frontFactor * (this.routine.camera === 'face' ? 1 : 0));
    const rForeDeg = lerp(pose.rForearm, 4, frontFactor * (this.routine.camera === 'face' ? 1 : 0));

    const lElbow = limbEnd(lShoulderX, lShoulderY, lUpperDeg, 36);
    const lWrist = limbEnd(lElbow.x, lElbow.y, lForeDeg, 32);
    const lSleeveEnd = limbEnd(lElbow.x, lElbow.y, lForeDeg, 22);
    this.lSleevePath.setAttribute(
      'd',
      taperedLimbPath(lShoulderX, lShoulderY, lElbow.x, lElbow.y, 6.2, 5.0) +
        ' ' +
        taperedLimbPath(lElbow.x, lElbow.y, lSleeveEnd.x, lSleeveEnd.y, 5.0, 4.4)
    );
    this.lForearmPath.setAttribute('d', taperedLimbPath(lSleeveEnd.x, lSleeveEnd.y, lWrist.x, lWrist.y, 3.6, 3.0));
    this.lHandGroup.setAttribute(
      'transform',
      `translate(${lWrist.x.toFixed(1)}, ${lWrist.y.toFixed(1)}) rotate(${(-lForeDeg + pose.wristAngle).toFixed(1)})`
    );

    const rElbow = limbEnd(rShoulderX, rShoulderY, rUpperDeg, 36);
    const rWrist = limbEnd(rElbow.x, rElbow.y, rForeDeg, 32);
    const rSleeveEnd = limbEnd(rElbow.x, rElbow.y, rForeDeg, 22);
    this.rSleevePath.setAttribute(
      'd',
      taperedLimbPath(rShoulderX, rShoulderY, rElbow.x, rElbow.y, 6.4, 5.1) +
        ' ' +
        taperedLimbPath(rElbow.x, rElbow.y, rSleeveEnd.x, rSleeveEnd.y, 5.1, 4.5)
    );
    this.rForearmPath.setAttribute('d', taperedLimbPath(rSleeveEnd.x, rSleeveEnd.y, rWrist.x, rWrist.y, 3.7, 3.1));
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

    // Breathing Aura (Meditation & Mindful Breath)
    if (this.routine.breathAura) {
      this.breathAuraGroup.setAttribute('opacity', 1);
      const auraWave = Math.sin(progress * Math.PI * 2 - Math.PI / 2) * 0.5 + 0.5;
      const cxAura = shoulderCenterX;
      const cyAura = shoulderCenterY + 12;
      this.breathRing1.setAttribute('cx', cxAura.toFixed(1));
      this.breathRing1.setAttribute('cy', cyAura.toFixed(1));
      this.breathRing1.setAttribute('r', (38 + auraWave * 18).toFixed(1));
      this.breathRing2.setAttribute('cx', cxAura.toFixed(1));
      this.breathRing2.setAttribute('cy', cyAura.toFixed(1));
      this.breathRing2.setAttribute('r', (54 + auraWave * 24).toFixed(1));
    } else {
      this.breathAuraGroup.setAttribute('opacity', 0);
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
      const topY = Math.max(46, headY - 28);
      this.alignGroup.setAttribute('opacity', pose.alignmentGood.toFixed(2));
      this.alignLine.setAttribute('x1', headX.toFixed(1));
      this.alignLine.setAttribute('y1', (topY + 6).toFixed(1));
      this.alignLine.setAttribute('x2', hipX.toFixed(1));
      this.alignLine.setAttribute('y2', (hipY + 12).toFixed(1));
      this.alignHalo.setAttribute('cx', headX.toFixed(1));
      this.alignHalo.setAttribute('cy', topY.toFixed(1));
      this.alignBadge.setAttribute('cx', headX.toFixed(1));
      this.alignBadge.setAttribute('cy', topY.toFixed(1));
      this.alignLabel.setAttribute('x', headX.toFixed(1));
      this.alignLabel.setAttribute('y', (topY - 10).toFixed(1));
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
