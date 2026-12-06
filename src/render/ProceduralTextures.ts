import * as THREE from 'three';
import { ArenaThemeConfig } from '../types';

export function detectSoftwareWebGL(
  existingGl?: WebGLRenderingContext | WebGL2RenderingContext | null
): boolean {
  try {
    const gl =
      existingGl ??
      (() => {
        const canvas = document.createElement('canvas');
        return canvas.getContext('webgl2') || canvas.getContext('webgl');
      })();
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export function createRadialShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.65)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.28)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createParticleSpriteTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.35, 'rgba(255, 255, 255, 0.78)');
  grad.addColorStop(0.75, 'rgba(255, 255, 255, 0.2)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSnowflakeTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, size * 0.45);
  glow.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  glow.addColorStop(0.35, 'rgba(186, 230, 253, 0.42)');
  glow.addColorStop(1, 'rgba(186, 230, 253, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -24);
    ctx.stroke();

    ctx.lineWidth = 1.6;
    for (const [yOff, len] of [
      [-10, 7],
      [-17, 6],
    ]) {
      ctx.beginPath();
      ctx.moveTo(0, yOff);
      ctx.lineTo(-len, yOff - len * 0.7);
      ctx.moveTo(0, yOff);
      ctx.lineTo(len, yOff - len * 0.7);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createFrostMistTexture(): THREE.CanvasTexture {
  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;
  const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, size * 0.48);
  grad.addColorStop(0, 'rgba(224, 242, 254, 0.72)');
  grad.addColorStop(0.45, 'rgba(125, 211, 252, 0.34)');
  grad.addColorStop(0.8, 'rgba(56, 189, 248, 0.1)');
  grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWhiteSmokeTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const puffs = [
    { x: 64, y: 64, r: 44, a: 0.72 },
    { x: 46, y: 54, r: 30, a: 0.52 },
    { x: 82, y: 58, r: 28, a: 0.5 },
    { x: 58, y: 80, r: 30, a: 0.48 },
    { x: 74, y: 42, r: 24, a: 0.42 },
  ];
  for (const p of puffs) {
    const grad = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.r);
    grad.addColorStop(0, `rgba(255, 255, 255, ${p.a})`);
    grad.addColorStop(0.5, `rgba(241, 245, 249, ${p.a * 0.65})`);
    grad.addColorStop(1, 'rgba(226, 232, 240, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildNormalAndRoughnessFromHeight(
  heightCanvas: HTMLCanvasElement,
  roughCanvas: HTMLCanvasElement,
  strength: number,
  maxAnisotropy: number
): { normalMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const hCtx = heightCanvas.getContext('2d')!;
  const src = hCtx.getImageData(0, 0, w, h).data;

  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = w;
  normalCanvas.height = h;
  const nCtx = normalCanvas.getContext('2d')!;
  const out = nCtx.createImageData(w, h);
  const dst = out.data;

  const sample = (x: number, y: number): number => {
    const cx = (x + w) % w;
    const cy = (y + h) % h;
    return src[(cy * w + cx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const hL = sample(x - 1, y);
      const hR = sample(x + 1, y);
      const hU = sample(x, y - 1);
      const hD = sample(x, y + 1);
      const dx = (hL - hR) * strength;
      const dy = (hU - hD) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);
      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((dx * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((dy * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  nCtx.putImageData(out, 0, 0);

  const normalMap = new THREE.CanvasTexture(normalCanvas);
  normalMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = maxAnisotropy;

  return { normalMap, roughnessMap };
}

export function createArenaFloorTexture(
  theme: ArenaThemeConfig,
  maxAnisotropy: number
): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 1024;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const isRoman = theme.id === 'colosseum';
  const isAquaRing = theme.id === 'aquaring';
  const isSkySanctum = theme.id === 'sky_sanctum';
  const isValleyEnd = theme.id === 'valley_end';
  const isCleanArena = theme.id === 'clean_arena';

  const cx = size / 2;
  const cy = size / 2;
  const bg = cCtx.createRadialGradient(cx, cy, 36, cx, cy, size * 0.5);
  bg.addColorStop(0, theme.floorSecondary);
  bg.addColorStop(0.55, theme.floorPrimary);
  bg.addColorStop(
    1,
    isRoman
      ? '#58391d'
      : isAquaRing
        ? '#6f5129'
        : isValleyEnd
          ? '#0e4a63'
          : isCleanArena
            ? '#1e2c3d'
            : '#090e18'
  );
  cCtx.fillStyle = bg;
  cCtx.fillRect(0, 0, size, size);

  hCtx.fillStyle = '#848484';
  hCtx.fillRect(0, 0, size, size);

  // Base roughness: smooth arcane/ritual slate for sky_sanctum & clean_arena, rougher sand for Roman
  rCtx.fillStyle = isSkySanctum
    ? '#7a7a7a'
    : isCleanArena
      ? '#6e6e6e'
      : isValleyEnd
        ? '#585858'
        : isRoman
          ? '#dedede'
          : '#b8b8b8';
  rCtx.fillRect(0, 0, size, size);

  // Multi-scale mineral & sand grain + scuff marks
  for (let i = 0; i < (isRoman || isAquaRing ? 14000 : 10000); i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const w = 1 + Math.random() * (isRoman ? 3.2 : 3.6);
    const light = Math.random() > 0.48;
    cCtx.fillStyle = light ? 'rgba(255,255,255,0.055)' : 'rgba(25,14,6,0.075)';
    cCtx.fillRect(x, y, w, w);
    hCtx.fillStyle = light ? 'rgba(228,228,228,0.16)' : 'rgba(38,38,38,0.16)';
    hCtx.fillRect(x, y, w, w);
    rCtx.fillStyle = light ? 'rgba(245,245,245,0.12)' : 'rgba(90,90,90,0.12)';
    rCtx.fillRect(x, y, w, w);
  }

  // Subtle combat wear & wheel/foot scuffs near duel center
  cCtx.save();
  for (let i = 0; i < 42; i++) {
    const a = Math.random() * Math.PI * 2;
    const rad = 45 + Math.random() * 340;
    const span = 0.08 + Math.random() * 0.22;
    cCtx.strokeStyle = isSkySanctum ? 'rgba(147,197,253,0.12)' : 'rgba(35,20,8,0.08)';
    cCtx.lineWidth = 1.5 + Math.random() * 2.5;
    cCtx.beginPath();
    cCtx.arc(cx, cy, rad, a, a + span);
    cCtx.stroke();
  }
  cCtx.restore();

  if (isAquaRing) {
    // Weathered gridded sandstone blocks with recessed mortar joints
    const step = 48;
    for (let gx = 0; gx < size; gx += step) {
      for (let gy = 0; gy < size; gy += step) {
        const shade = (Math.random() - 0.5) * 0.08;
        cCtx.fillStyle = shade > 0 ? `rgba(255,248,225,${shade})` : `rgba(45,25,8,${-shade})`;
        cCtx.fillRect(gx + 2, gy + 2, step - 4, step - 4);
        const rVal = 175 + Math.floor((Math.random() - 0.5) * 34);
        rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
        rCtx.fillRect(gx + 2, gy + 2, step - 4, step - 4);
      }
    }
    cCtx.strokeStyle = 'rgba(72, 46, 16, 0.44)';
    cCtx.lineWidth = 2.6;
    hCtx.strokeStyle = '#303030';
    hCtx.lineWidth = 3.2;
    rCtx.strokeStyle = '#ececec';
    rCtx.lineWidth = 3.2;
    for (let p = step; p < size; p += step) {
      for (const ctx of [cCtx, hCtx, rCtx]) {
        ctx.beginPath();
        ctx.moveTo(p, 0);
        ctx.lineTo(p, size);
        ctx.moveTo(0, p);
        ctx.lineTo(size, p);
        ctx.stroke();
      }
    }

    cCtx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    cCtx.lineWidth = 8;
    cCtx.beginPath();
    cCtx.arc(cx, cy, 448, 0, Math.PI * 2);
    cCtx.stroke();

    cCtx.strokeStyle = '#6f532b';
    cCtx.lineWidth = 18;
    cCtx.beginPath();
    cCtx.arc(cx, cy, 496, 0, Math.PI * 2);
    cCtx.stroke();
  } else if (isRoman) {
    // Raked Roman combat sand with subtle stone center medallion
    cCtx.strokeStyle = 'rgba(84, 50, 18, 0.24)';
    cCtx.lineWidth = 3;
    hCtx.strokeStyle = '#646464';
    hCtx.lineWidth = 3;
    for (const rad of [96, 156, 232, 310, 392, 456]) {
      cCtx.beginPath();
      cCtx.arc(cx, cy, rad, 0, Math.PI * 2);
      cCtx.stroke();
      hCtx.beginPath();
      hCtx.arc(cx, cy, rad, 0, Math.PI * 2);
      hCtx.stroke();
    }

    // Center travertine compass rose inlay
    cCtx.strokeStyle = 'rgba(139, 38, 29, 0.34)';
    cCtx.lineWidth = 4;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      cCtx.beginPath();
      cCtx.moveTo(cx + Math.cos(a) * 32, cy + Math.sin(a) * 32);
      cCtx.lineTo(cx + Math.cos(a) * 94, cy + Math.sin(a) * 94);
      cCtx.stroke();
    }

    // Terracotta inner arena rim
    cCtx.strokeStyle = '#8b261d';
    cCtx.lineWidth = 18;
    cCtx.beginPath();
    cCtx.arc(cx, cy, 492, 0, Math.PI * 2);
    cCtx.stroke();
  } else if (isSkySanctum) {
    // Glowing blue-white illumination radiating from the central pillar base
    const centerGlow = cCtx.createRadialGradient(cx, cy, 48, cx, cy, 460);
    centerGlow.addColorStop(0, 'rgba(219, 234, 254, 0.42)');
    centerGlow.addColorStop(0.28, 'rgba(96, 165, 250, 0.22)');
    centerGlow.addColorStop(0.72, 'rgba(30, 58, 138, 0.08)');
    centerGlow.addColorStop(1, 'rgba(9, 14, 24, 0)');
    cCtx.fillStyle = centerGlow;
    cCtx.fillRect(0, 0, size, size);

    // Subtle stone slate seams
    cCtx.strokeStyle = 'rgba(15, 23, 42, 0.48)';
    cCtx.lineWidth = 2.2;
    for (const rad of [140, 245, 360, 468]) {
      cCtx.beginPath();
      cCtx.arc(cx, cy, rad, 0, Math.PI * 2);
      cCtx.stroke();
    }

    // Intricate glowing cyan-blue Arcane Magic Circle (Ma Phap Tran)
    cCtx.save();
    cCtx.shadowColor = '#60a5fa';
    cCtx.shadowBlur = 12;

    const ringSpecs = [
      { r: 478, w: 6.5, color: 'rgba(147, 197, 253, 0.9)' },
      { r: 454, w: 3.0, color: 'rgba(96, 165, 250, 0.85)' },
      { r: 404, w: 4.5, color: 'rgba(147, 197, 253, 0.88)' },
      { r: 382, w: 2.5, color: 'rgba(96, 165, 250, 0.72)' },
      { r: 266, w: 4.0, color: 'rgba(147, 197, 253, 0.85)' },
      { r: 244, w: 2.2, color: 'rgba(96, 165, 250, 0.72)' },
      { r: 148, w: 4.2, color: 'rgba(191, 219, 254, 0.92)' },
    ];
    for (const rs of ringSpecs) {
      cCtx.strokeStyle = rs.color;
      cCtx.lineWidth = rs.w;
      cCtx.beginPath();
      cCtx.arc(cx, cy, rs.r, 0, Math.PI * 2);
      cCtx.stroke();

      rCtx.strokeStyle = '#484848';
      rCtx.lineWidth = rs.w;
      rCtx.beginPath();
      rCtx.arc(cx, cy, rs.r, 0, Math.PI * 2);
      rCtx.stroke();
    }

    // Two overlapping 6-pointed & 6-pointed hexagram stars (12 vertices around magic circle)
    cCtx.strokeStyle = 'rgba(125, 211, 252, 0.78)';
    cCtx.lineWidth = 3.2;
    const starRadii = [404, 382];
    for (let s = 0; s < 4; s++) {
      const rPoly = starRadii[s % 2];
      const offset = (s * Math.PI) / 6;
      cCtx.beginPath();
      for (let v = 0; v <= 3; v++) {
        const ang = offset + (v / 3) * Math.PI * 2;
        const px = cx + Math.cos(ang) * rPoly;
        const py = cy + Math.sin(ang) * rPoly;
        if (v === 0) cCtx.moveTo(px, py);
        else cCtx.lineTo(px, py);
      }
      cCtx.stroke();
    }

    // Two interlocking large arcane squares rotated by 45 degrees
    cCtx.strokeStyle = 'rgba(96, 165, 250, 0.65)';
    cCtx.lineWidth = 2.6;
    for (let sq = 0; sq < 2; sq++) {
      const off = (sq * Math.PI) / 4;
      cCtx.beginPath();
      for (let v = 0; v <= 4; v++) {
        const ang = off + (v / 4) * Math.PI * 2;
        const px = cx + Math.cos(ang) * 375;
        const py = cy + Math.sin(ang) * 375;
        if (v === 0) cCtx.moveTo(px, py);
        else cCtx.lineTo(px, py);
      }
      cCtx.stroke();
    }

    // 6 Satellite tangent arcane circles + inner sigils around the intermediate band
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const hx = cx + Math.cos(a) * 324;
      const hy = cy + Math.sin(a) * 324;
      cCtx.strokeStyle = 'rgba(147, 197, 253, 0.84)';
      cCtx.lineWidth = 3.0;
      cCtx.beginPath();
      cCtx.arc(hx, hy, 56, 0, Math.PI * 2);
      cCtx.stroke();

      cCtx.lineWidth = 1.8;
      cCtx.beginPath();
      cCtx.arc(hx, hy, 42, 0, Math.PI * 2);
      cCtx.stroke();

      // Inner triangle sigil inside each satellite circle
      cCtx.beginPath();
      for (let v = 0; v <= 3; v++) {
        const va = a + (v / 3) * Math.PI * 2;
        const px = hx + Math.cos(va) * 38;
        const py = hy + Math.sin(va) * 38;
        if (v === 0) cCtx.moveTo(px, py);
        else cCtx.lineTo(px, py);
      }
      cCtx.stroke();
    }

    // Radial arcane spokes
    cCtx.strokeStyle = 'rgba(96, 165, 250, 0.55)';
    cCtx.lineWidth = 2.2;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      cCtx.beginPath();
      cCtx.moveTo(cx + Math.cos(a) * 148, cy + Math.sin(a) * 148);
      cCtx.lineTo(cx + Math.cos(a) * 454, cy + Math.sin(a) * 454);
      cCtx.stroke();
    }

    // Flowing arcane rune script strokes around outer & inner rune bands
    cCtx.strokeStyle = 'rgba(191, 219, 254, 0.85)';
    cCtx.lineWidth = 2.1;
    const glyphBands = [
      { radius: 429, count: 96, len: 10 },
      { radius: 255, count: 60, len: 7.5 },
    ];
    for (const band of glyphBands) {
      for (let g = 0; g < band.count; g++) {
        const a = (g / band.count) * Math.PI * 2;
        const gx = cx + Math.cos(a) * band.radius;
        const gy = cy + Math.sin(a) * band.radius;
        cCtx.save();
        cCtx.translate(gx, gy);
        cCtx.rotate(a + Math.PI / 2);
        cCtx.beginPath();
        const kind = g % 5;
        if (kind === 0) {
          cCtx.moveTo(-band.len * 0.45, -band.len * 0.45);
          cCtx.lineTo(band.len * 0.45, band.len * 0.45);
          cCtx.moveTo(-band.len * 0.35, band.len * 0.35);
          cCtx.lineTo(band.len * 0.35, -band.len * 0.35);
        } else if (kind === 1) {
          cCtx.moveTo(0, -band.len * 0.55);
          cCtx.lineTo(0, band.len * 0.55);
          cCtx.moveTo(-band.len * 0.4, -band.len * 0.15);
          cCtx.lineTo(band.len * 0.4, 0.15 * band.len);
        } else if (kind === 2) {
          cCtx.moveTo(-band.len * 0.4, 0);
          cCtx.lineTo(0, -band.len * 0.55);
          cCtx.lineTo(band.len * 0.4, band.len * 0.35);
        } else if (kind === 3) {
          cCtx.arc(0, 0, band.len * 0.34, 0, Math.PI * 1.4);
          cCtx.lineTo(band.len * 0.42, -band.len * 0.3);
        } else {
          cCtx.moveTo(-band.len * 0.4, -band.len * 0.45);
          cCtx.lineTo(band.len * 0.4, -band.len * 0.45);
          cCtx.lineTo(-band.len * 0.1, band.len * 0.5);
        }
        cCtx.stroke();
        cCtx.restore();
      }
    }
    cCtx.restore();
  } else if (isValleyEnd) {
    // Submerged riverbed cobbles & smooth water-worn stones
    for (let i = 0; i < 650; i++) {
      const rx = Math.random() * size;
      const ry = Math.random() * size;
      const rad = 5 + Math.random() * 14;
      const light = Math.random() > 0.5;
      cCtx.fillStyle = light ? 'rgba(125, 211, 252, 0.08)' : 'rgba(8, 47, 73, 0.16)';
      cCtx.beginPath();
      cCtx.ellipse(rx, ry, rad, rad * (0.65 + Math.random() * 0.35), Math.random() * Math.PI, 0, Math.PI * 2);
      cCtx.fill();

      hCtx.fillStyle = light ? 'rgba(190, 190, 190, 0.2)' : 'rgba(65, 65, 65, 0.2)';
      hCtx.beginPath();
      hCtx.arc(rx, ry, rad * 0.85, 0, Math.PI * 2);
      hCtx.fill();
    }
  } else if (isCleanArena) {
    // Concentric radial ashlar slate stone rings matching Image 2
    const rings = [
      { r0: 0, r1: 88, segs: 8 },
      { r0: 88, r1: 168, segs: 16 },
      { r0: 168, r1: 266, segs: 20 },
      { r0: 266, r1: 374, segs: 24 },
      { r0: 374, r1: 486, segs: 32 },
    ];
    for (let rIdx = 0; rIdx < rings.length; rIdx++) {
      const ring = rings[rIdx];
      const offset = (rIdx % 2) * (Math.PI / ring.segs);
      for (let s = 0; s < ring.segs; s++) {
        const a0 = offset + (s / ring.segs) * Math.PI * 2;
        const a1 = offset + ((s + 1) / ring.segs) * Math.PI * 2;
        const shade = (Math.random() - 0.5) * 0.08;
        cCtx.fillStyle = shade > 0 ? `rgba(186, 230, 253, ${shade})` : `rgba(8, 15, 30, ${-shade * 1.4})`;
        cCtx.beginPath();
        cCtx.arc(cx, cy, ring.r1 - 2, a0, a1);
        cCtx.arc(cx, cy, Math.max(1, ring.r0 + 2), a1, a0, true);
        cCtx.closePath();
        cCtx.fill();

        const rTone = 92 + Math.floor((Math.random() - 0.5) * 28);
        rCtx.fillStyle = `rgb(${rTone},${rTone},${rTone})`;
        rCtx.beginPath();
        rCtx.arc(cx, cy, ring.r1 - 2, a0, a1);
        rCtx.arc(cx, cy, Math.max(1, ring.r0 + 2), a1, a0, true);
        rCtx.closePath();
        rCtx.fill();
      }
    }

    // Crisp concentric & radial mortar seams
    const seamTargets: [CanvasRenderingContext2D, string, number][] = [
      [cCtx, 'rgba(10, 18, 32, 0.72)', 3.2],
      [hCtx, '#242424', 3.6],
      [rCtx, '#dadada', 3.6],
    ];
    for (const [ctx, col, lw] of seamTargets) {
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      for (let rIdx = 0; rIdx < rings.length; rIdx++) {
        const ring = rings[rIdx];
        ctx.beginPath();
        ctx.arc(cx, cy, ring.r1, 0, Math.PI * 2);
        ctx.stroke();

        if (ring.r0 > 0) {
          const offset = (rIdx % 2) * (Math.PI / ring.segs);
          for (let s = 0; s < ring.segs; s++) {
            const a = offset + (s / ring.segs) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(a) * ring.r0, cy + Math.sin(a) * ring.r0);
            ctx.lineTo(cx + Math.cos(a) * ring.r1, cy + Math.sin(a) * ring.r1);
            ctx.stroke();
          }
        }
      }
    }

    // Bright cyan-blue illumination wash cast inward from the perimeter fire ring
    const rimFireWash = cCtx.createRadialGradient(cx, cy, 120, cx, cy, size * 0.5);
    rimFireWash.addColorStop(0, 'rgba(56, 189, 248, 0.04)');
    rimFireWash.addColorStop(0.55, 'rgba(56, 189, 248, 0.14)');
    rimFireWash.addColorStop(0.84, 'rgba(125, 211, 252, 0.42)');
    rimFireWash.addColorStop(0.96, 'rgba(224, 242, 254, 0.75)');
    rimFireWash.addColorStop(1, 'rgba(56, 189, 248, 0.25)');
    cCtx.fillStyle = rimFireWash;
    cCtx.fillRect(0, 0, size, size);

    // Subtle carved inner ritual circle ring
    cCtx.strokeStyle = 'rgba(125, 211, 252, 0.45)';
    cCtx.lineWidth = 3.5;
    cCtx.beginPath();
    cCtx.arc(cx, cy, 168, 0, Math.PI * 2);
    cCtx.stroke();
  }

  if (!isAquaRing && !isSkySanctum && !isValleyEnd && !isCleanArena) {
    cCtx.save();
    cCtx.strokeStyle = theme.runeColor;
    cCtx.globalAlpha = isRoman ? 0.32 : 0.62;
    cCtx.lineWidth = 3.2;
    cCtx.beginPath();
    cCtx.arc(cx, cy, 210, 0, Math.PI * 2);
    cCtx.stroke();

    cCtx.globalAlpha = isRoman ? 0.42 : 0.82;
    cCtx.lineWidth = 5;
    cCtx.beginPath();
    cCtx.arc(cx, cy, 430, 0, Math.PI * 2);
    cCtx.stroke();
    cCtx.restore();

    // Carved rune grooves appear glossier/smoother than dry surrounding stone
    rCtx.strokeStyle = '#505050';
    rCtx.lineWidth = 4;
    rCtx.beginPath();
    rCtx.arc(cx, cy, 210, 0, Math.PI * 2);
    rCtx.stroke();
    rCtx.beginPath();
    rCtx.arc(cx, cy, 430, 0, Math.PI * 2);
    rCtx.stroke();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const { normalMap, roughnessMap } = buildNormalAndRoughnessFromHeight(
    heightCanvas,
    roughCanvas,
    isRoman ? 2.4 : 3.1,
    maxAnisotropy
  );

  return { map, normalMap, roughnessMap };
}

export function createCarvedStoneTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  cCtx.fillStyle = '#dcd7cc';
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#909090';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#c8c8c8';
  rCtx.fillRect(0, 0, size, size);

  // Ashlar masonry courses (staggered travertine / limestone blocks)
  const rows = 8;
  const cols = 4;
  const rowH = size / rows;
  const colW = size / cols;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const bx = c * colW + offset;
      const by = r * rowH;
      const tone = 212 + Math.floor((Math.random() - 0.5) * 24);
      cCtx.fillStyle = `rgb(${tone}, ${tone - 5}, ${tone - 14})`;
      cCtx.fillRect(bx + 2, by + 2, colW - 4, rowH - 4);

      const hTone = 148 + Math.floor((Math.random() - 0.5) * 26);
      hCtx.fillStyle = `rgb(${hTone},${hTone},${hTone})`;
      hCtx.fillRect(bx + 2, by + 2, colW - 4, rowH - 4);

      const rTone = 185 + Math.floor((Math.random() - 0.5) * 35);
      rCtx.fillStyle = `rgb(${rTone},${rTone},${rTone})`;
      rCtx.fillRect(bx + 2, by + 2, colW - 4, rowH - 4);

      // Chisel edge highlight
      cCtx.strokeStyle = 'rgba(255,255,255,0.12)';
      cCtx.lineWidth = 1.5;
      cCtx.strokeRect(bx + 3, by + 3, colW - 6, rowH - 6);
    }
  }

  // Mortar seams & weathering pores
  cCtx.strokeStyle = 'rgba(45, 38, 28, 0.42)';
  cCtx.lineWidth = 3;
  hCtx.strokeStyle = '#282828';
  hCtx.lineWidth = 4;
  rCtx.strokeStyle = '#efefef';
  rCtx.lineWidth = 4;
  for (let r = 0; r <= rows; r++) {
    const y = r * rowH;
    for (const ctx of [cCtx, hCtx, rCtx]) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }
  }
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5);
    const y0 = r * rowH;
    const y1 = y0 + rowH;
    for (let c = 0; c <= cols; c++) {
      const x = (c * colW + offset) % size;
      for (const ctx of [cCtx, hCtx, rCtx]) {
        ctx.beginPath();
        ctx.moveTo(x, y0);
        ctx.lineTo(x, y1);
        ctx.stroke();
      }
    }
  }

  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const s = 1 + Math.random() * 2.5;
    const dark = Math.random() > 0.45;
    cCtx.fillStyle = dark ? 'rgba(30,22,14,0.08)' : 'rgba(255,255,255,0.06)';
    cCtx.fillRect(x, y, s, s);
    hCtx.fillStyle = dark ? 'rgba(30,30,30,0.2)' : 'rgba(235,235,235,0.16)';
    hCtx.fillRect(x, y, s, s);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.anisotropy = maxAnisotropy;

  const { normalMap, roughnessMap } = buildNormalAndRoughnessFromHeight(
    heightCanvas,
    roughCanvas,
    2.6,
    maxAnisotropy
  );
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(2, 2);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2, 2);

  return { map, normalMap, roughnessMap };
}

export function createTerrainTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  cCtx.fillStyle = '#cfcac2';
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#e0e0e0';
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 8500; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 1.5 + Math.random() * 6;
    const light = Math.random() > 0.5;
    cCtx.fillStyle = light ? 'rgba(255,255,255,0.06)' : 'rgba(20,16,12,0.09)';
    cCtx.fillRect(x, y, r, r);
    hCtx.fillStyle = light ? 'rgba(215,215,215,0.16)' : 'rgba(45,45,45,0.16)';
    hCtx.fillRect(x, y, r, r);
    rCtx.fillStyle = light ? 'rgba(245,245,245,0.14)' : 'rgba(170,170,170,0.12)';
    rCtx.fillRect(x, y, r, r);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(8, 8);
  map.anisotropy = maxAnisotropy;

  const { normalMap, roughnessMap } = buildNormalAndRoughnessFromHeight(
    heightCanvas,
    roughCanvas,
    2.2,
    maxAnisotropy
  );
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(8, 8);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(8, 8);

  return { map, normalMap, roughnessMap };
}

export function createCliffRockTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  cCtx.fillStyle = '#9b9674';
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#dadada';
  rCtx.fillRect(0, 0, size, size);

  // Vertical & stepped sedimentary canyon rock ridges matching Image 1
  for (let i = 0; i < 160; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const w = 6 + Math.random() * 22;
    const h = 42 + Math.random() * 140;
    const shade = Math.random();
    if (shade > 0.6) {
      cCtx.fillStyle = 'rgba(186, 182, 146, 0.34)';
      hCtx.fillStyle = 'rgba(215, 215, 215, 0.35)';
    } else if (shade > 0.25) {
      cCtx.fillStyle = 'rgba(122, 118, 90, 0.34)';
      hCtx.fillStyle = 'rgba(95, 95, 95, 0.32)';
    } else {
      cCtx.fillStyle = 'rgba(66, 65, 48, 0.42)';
      hCtx.fillStyle = 'rgba(35, 35, 35, 0.42)';
    }
    cCtx.fillRect(x, y, w, h);
    hCtx.fillRect(x, y, w, h);
  }

  // Deep vertical crag fissures & horizontal bedding seams
  cCtx.strokeStyle = 'rgba(42, 42, 30, 0.48)';
  hCtx.strokeStyle = '#202020';
  for (let i = 0; i < 64; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const len = 30 + Math.random() * 90;
    cCtx.lineWidth = 1.5 + Math.random() * 2.5;
    hCtx.lineWidth = cCtx.lineWidth + 1;
    cCtx.beginPath();
    cCtx.moveTo(x, y);
    cCtx.lineTo(x + (Math.random() - 0.5) * 14, y + len);
    cCtx.stroke();
    hCtx.beginPath();
    hCtx.moveTo(x, y);
    hCtx.lineTo(x + (Math.random() - 0.5) * 14, y + len);
    hCtx.stroke();
  }

  // Mineral grain & subtle mossy speckle
  for (let i = 0; i < 4800; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const s = 1 + Math.random() * 3;
    const kind = Math.random();
    cCtx.fillStyle =
      kind > 0.65
        ? 'rgba(220, 215, 180, 0.08)'
        : kind > 0.2
          ? 'rgba(45, 42, 28, 0.1)'
          : 'rgba(74, 108, 62, 0.12)';
    cCtx.fillRect(x, y, s, s);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 2);
  map.anisotropy = maxAnisotropy;

  const { normalMap, roughnessMap } = buildNormalAndRoughnessFromHeight(
    heightCanvas,
    roughCanvas,
    3.2,
    maxAnisotropy
  );
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(3, 2);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(3, 2);

  return { map, normalMap, roughnessMap };
}

export function createScoreboardTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 256);
  grad.addColorStop(0, '#071426');
  grad.addColorStop(0.5, '#0c2742');
  grad.addColorStop(1, '#071426');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle scanlines
  ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
  for (let y = 0; y < 256; y += 6) {
    ctx.fillRect(0, y, 512, 2);
  }

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, 484, 228);

  // Elemental arena crest rings
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(256, 114, 54, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#e0f2fe';
  ctx.font = 'bold 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('NGUYÊN TỐ CHIẾN TRƯỜNG', 256, 208);

  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('VS', 256, 123);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

const WATER_CIRCLE_PATHS: Record<1 | 2 | 3, string> = {
  1: '/assets/aistudio/_nh_ch_p_m_n_h_nh_2026-11-30_144854_60b11b5e.png',
  2: '/assets/aistudio/_nh_ch_p_m_n_h_nh_2026-11-30_144835_951ce568.png',
  3: '/assets/aistudio/image_c34e5a85.png',
};

const _waterMagicCircleCache = new Map<1 | 2 | 3, THREE.CanvasTexture>();

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-5, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function drawFallbackMagicCircle(ctx: CanvasRenderingContext2D, size: number, kind: 1 | 2 | 3) {
  const cx = size / 2;
  const cy = size / 2;
  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.strokeStyle = kind === 2 ? '#bae6fd' : kind === 3 ? '#22d3ee' : '#60a5fa';
  ctx.shadowColor = '#38bdf8';
  ctx.shadowBlur = 12;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.44, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.34, 0, Math.PI * 2);
  ctx.stroke();
  const points = kind === 2 ? 4 : kind === 3 ? 8 : 6;
  for (let i = 0; i < points; i++) {
    const a = (i / points) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * size * 0.14, cy + Math.sin(a) * size * 0.14);
    ctx.lineTo(cx + Math.cos(a) * size * 0.44, cy + Math.sin(a) * size * 0.44);
    ctx.stroke();
  }
  ctx.restore();
}

export function getWaterMagicCircleTexture(kind: 1 | 2 | 3): THREE.CanvasTexture {
  const existing = _waterMagicCircleCache.get(kind);
  if (existing) return existing;

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  drawFallbackMagicCircle(ctx, size, kind);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  _waterMagicCircleCache.set(kind, tex);

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (!w || !h) return;

    const srcCanvas = document.createElement('canvas');
    srcCanvas.width = w;
    srcCanvas.height = h;
    const sCtx = srcCanvas.getContext('2d')!;
    sCtx.drawImage(img, 0, 0, w, h);
    const srcData = sCtx.getImageData(0, 0, w, h);
    const px = srcData.data;

    // Strip tiny bottom-right watermark text in image 2 before computing bounds
    if (kind === 2) {
      for (let y = Math.floor(h * 0.88); y < h; y++) {
        for (let x = Math.floor(w * 0.56); x < w; x++) {
          const i = (y * w + x) * 4;
          px[i] = 0;
          px[i + 1] = 0;
          px[i + 2] = 0;
        }
      }
      sCtx.putImageData(srcData, 0, 0);
    }

    // Locate the bounding box of actual magic-circle pixels so it centers cleanly
    let minX = w;
    let minY = h;
    let maxX = 0;
    let maxY = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const r = px[i];
        const g = px[i + 1];
        const b = px[i + 2];
        const a = px[i + 3];
        if (a < 20) continue;
        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        const chroma = maxC - minC;

        let active = false;
        if (kind === 1) {
          active = minC < 236 || chroma > 18;
        } else if (kind === 2) {
          active = maxC > 32;
        } else {
          // Image 3: only vivid cyan/blue pixels (ignores gray background & gray watermarks)
          active = chroma > 28 && b > r + 14;
        }

        if (active) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (maxX <= minX || maxY <= minY) {
      minX = 0;
      minY = 0;
      maxX = w - 1;
      maxY = h - 1;
    }

    const cropW = maxX - minX + 1;
    const cropH = maxY - minY + 1;
    const cropSide = Math.max(cropW, cropH);
    const centerX = minX + cropW * 0.5;
    const centerY = minY + cropH * 0.5;
    const sx = centerX - cropSide * 0.5;
    const sy = centerY - cropSide * 0.5;

    ctx.clearRect(0, 0, size, size);
    const pad = size * 0.03;
    ctx.drawImage(srcCanvas, sx, sy, cropSide, cropSide, pad, pad, size - pad * 2, size - pad * 2);

    const out = ctx.getImageData(0, 0, size, size);
    const od = out.data;
    const half = size * 0.5;

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = (y * size + x) * 4;
        const r = od[i];
        const g = od[i + 1];
        const b = od[i + 2];
        const origA = od[i + 3] / 255;

        const nx = (x - half) / half;
        const ny = (y - half) / half;
        const dist = Math.hypot(nx, ny);
        const edgeMask = 1 - smoothstep(0.95, 1.0, dist);

        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        const chroma = (maxC - minC) / 255;

        if (kind === 1) {
          const whiteness = (r + g + b) / (3 * 255);
          const ink = Math.max(0, Math.min(1, (1 - whiteness) * 2.55 + chroma * 2.25));
          const alpha = Math.pow(smoothstep(0.05, 0.42, ink), 0.82) * edgeMask * origA;
          // Bright luminous frost-blue pigment so the circle glows crisply in 3D space
          od[i] = Math.min(255, Math.round(r * 0.8 + 75));
          od[i + 1] = Math.min(255, Math.round(g * 0.96 + 90));
          od[i + 2] = 255;
          od[i + 3] = Math.min(255, Math.round(alpha * 255));
        } else if (kind === 2) {
          const lum = maxC / 255;
          const alpha = smoothstep(0.06, 0.36, lum) * edgeMask * origA;
          od[i] = Math.min(255, Math.round(r * 1.15));
          od[i + 1] = Math.min(255, Math.round(g * 1.18 + 10));
          od[i + 2] = Math.min(255, Math.round(b * 1.24 + 24));
          od[i + 3] = Math.min(255, Math.round(alpha * 255));
        } else {
          // Chroma/blueness keying removes light-gray backdrop & gray watermarks cleanly
          const blueness = Math.max(0, (b - r) / 145);
          const sigil = Math.max(blueness, chroma * 1.45);
          const alpha = smoothstep(0.09, 0.38, sigil) * edgeMask * origA;
          od[i] = Math.min(255, Math.round(r * 0.65 + 48));
          od[i + 1] = Math.min(255, Math.round(g * 1.08 + 56));
          od[i + 2] = 255;
          od[i + 3] = Math.min(255, Math.round(alpha * 255));
        }
      }
    }

    ctx.putImageData(out, 0, 0);
    tex.needsUpdate = true;
  };
  img.src = WATER_CIRCLE_PATHS[kind];

  return tex;
}

let _lightningMagicCircleCache: THREE.CanvasTexture | null = null;

export function getLightningMagicCircleTexture(): THREE.CanvasTexture {
  if (_lightningMagicCircleCache) return _lightningMagicCircleCache;

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size * 0.5;
  const cy = size * 0.5;

  ctx.clearRect(0, 0, size, size);

  // Soft outer golden halo
  const glow = ctx.createRadialGradient(cx, cy, size * 0.16, cx, cy, size * 0.49);
  glow.addColorStop(0, 'rgba(254, 240, 138, 0.22)');
  glow.addColorStop(0.58, 'rgba(250, 204, 21, 0.34)');
  glow.addColorStop(0.82, 'rgba(234, 179, 8, 0.14)');
  glow.addColorStop(1, 'rgba(234, 179, 8, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.shadowColor = '#fde047';
  ctx.shadowBlur = 14;

  // Concentric golden arcane rings
  const rings = [
    { r: size * 0.405, w: 6, color: '#fef9c3' },
    { r: size * 0.378, w: 3.5, color: '#fde047' },
    { r: size * 0.305, w: 5, color: '#fef08a' },
    { r: size * 0.28, w: 2.5, color: '#facc15' },
    { r: size * 0.175, w: 3.5, color: '#fef9c3' },
  ];
  for (const ring of rings) {
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = ring.w;
    ctx.beginPath();
    ctx.arc(cx, cy, ring.r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 8 Protruding glowing crystal diamond spikes around perimeter (matching Image 4)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    const tipR = size * 0.485;
    const midR = size * 0.402;
    const baseR = size * 0.338;
    const halfW = size * 0.036;
    ctx.beginPath();
    ctx.moveTo(0, -tipR);
    ctx.lineTo(halfW, -midR);
    ctx.lineTo(0, -baseR);
    ctx.lineTo(-halfW, -midR);
    ctx.closePath();
    ctx.fillStyle = 'rgba(254, 249, 195, 0.92)';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#facc15';
    ctx.stroke();
    ctx.restore();
  }

  // Inner overlapping triangles (6-pointed sacred star)
  for (let s = 0; s < 2; s++) {
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let k = 0; k <= 3; k++) {
      const ang = (k / 3) * Math.PI * 2 + (s === 0 ? -Math.PI / 2 : Math.PI / 6);
      const px = cx + Math.cos(ang) * size * 0.278;
      const py = cy + Math.sin(ang) * size * 0.278;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  // Outer rune ring sigils
  ctx.strokeStyle = '#fef9c3';
  ctx.lineWidth = 2.4;
  const runeCount = 24;
  for (let i = 0; i < runeCount; i++) {
    const a = (i / runeCount) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * size * 0.342, cy + Math.sin(a) * size * 0.342);
    ctx.rotate(a + Math.PI / 2);
    ctx.beginPath();
    if (i % 3 === 0) {
      // Lightning zigzag glyph
      ctx.moveTo(-4, -9);
      ctx.lineTo(3, -1);
      ctx.lineTo(-3, 1);
      ctx.lineTo(4, 9);
    } else if (i % 3 === 1) {
      ctx.moveTo(-5, -7);
      ctx.lineTo(5, -7);
      ctx.moveTo(0, -7);
      ctx.lineTo(0, 8);
      ctx.moveTo(-4, 2);
      ctx.lineTo(4, 8);
    } else {
      ctx.moveTo(-4, -8);
      ctx.lineTo(0, 8);
      ctx.lineTo(4, -8);
      ctx.moveTo(-5, 0);
      ctx.lineTo(5, 0);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Inner radial lightning bolts
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 2.6;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.06);
    ctx.lineTo(4, -size * 0.11);
    ctx.lineTo(-4, -size * 0.14);
    ctx.lineTo(0, -size * 0.175);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  _lightningMagicCircleCache = tex;
  return tex;
}

let _woodDragonBarkCache: THREE.CanvasTexture | null = null;
let _darkWoodBarkCache: THREE.CanvasTexture | null = null;
let _flamePlasmaCache: THREE.CanvasTexture | null = null;
let _rockStrataCache: THREE.CanvasTexture | null = null;
let _windVortexCache: THREE.CanvasTexture | null = null;
let _iceCrystalCache: THREE.CanvasTexture | null = null;
let _spiritTalismanCache: THREE.CanvasTexture | null = null;
let _blueFlamePlasmaCache: THREE.CanvasTexture | null = null;
let _spiritBarrierCache: THREE.CanvasTexture | null = null;
let _spiritFusumaDoorCache: THREE.CanvasTexture | null = null;
let _spiritOniFusumaDoorCache: THREE.CanvasTexture | null = null;
let _spiritDragonFusumaDoorCache: THREE.CanvasTexture | null = null;
let _spiritRedSmokeCache: THREE.CanvasTexture | null = null;
let _spiritSmokeDiscCache: THREE.CanvasTexture | null = null;
let _spiritGarlandCache: THREE.CanvasTexture | null = null;
let _spiritHexBarrierCache: THREE.CanvasTexture | null = null;
let _spiritBlueCircleCache: THREE.CanvasTexture | null = null;
let _spiritPillarStreakCache: THREE.CanvasTexture | null = null;

function makeSeededRand(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 100000) / 100000;
  };
}

/**
 * Pale celadon/sage-olive bark-grained wood texture matching the anime Wood Dragon artwork.
 */
export function getWoodDragonBarkTexture(): THREE.CanvasTexture {
  if (_woodDragonBarkCache) return _woodDragonBarkCache;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRand(7331);

  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#9db4aa');
  grad.addColorStop(0.5, '#8ca499');
  grad.addColorStop(1, '#768f83');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Fine wavy bark fiber ridges
  for (let i = 0; i < 160; i++) {
    const x = rand() * size;
    const len = 28 + rand() * 90;
    const y0 = rand() * size;
    const light = rand() > 0.45;
    ctx.strokeStyle = light ? 'rgba(218, 232, 224, 0.24)' : 'rgba(22, 34, 29, 0.28)';
    ctx.lineWidth = 1 + rand() * 2.2;
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.bezierCurveTo(
      x + (rand() - 0.5) * 10,
      y0 + len * 0.35,
      x + (rand() - 0.5) * 10,
      y0 + len * 0.7,
      x + (rand() - 0.5) * 6,
      y0 + len
    );
    ctx.stroke();
  }

  // Sharp anime-style ink bark cracks & wood knots
  ctx.strokeStyle = 'rgba(15, 24, 20, 0.58)';
  for (let i = 0; i < 42; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const h = 18 + rand() * 44;
    ctx.lineWidth = 1.4 + rand() * 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 8, y + h * 0.5);
    ctx.lineTo(x + (rand() - 0.5) * 6, y + h);
    ctx.stroke();
  }

  // Organic wood grain rings / knots
  for (let k = 0; k < 5; k++) {
    const kx = 32 + rand() * (size - 64);
    const ky = 32 + rand() * (size - 64);
    ctx.strokeStyle = 'rgba(20, 32, 27, 0.34)';
    ctx.lineWidth = 1.4;
    for (let r = 1; r <= 3; r++) {
      ctx.beginPath();
      ctx.ellipse(kx, ky, r * 6, r * 14, (rand() - 0.5) * 0.3, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  _woodDragonBarkCache = tex;
  return tex;
}

/**
 * Deep obsidian-charcoal shadowed bark texture for dragon underbelly & wooden statue recesses.
 */
export function getDarkWoodBarkTexture(): THREE.CanvasTexture {
  if (_darkWoodBarkCache) return _darkWoodBarkCache;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRand(9107);

  ctx.fillStyle = '#1b2420';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 140; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 24 + rand() * 80;
    ctx.strokeStyle = rand() > 0.4 ? 'rgba(90, 114, 102, 0.22)' : 'rgba(6, 10, 8, 0.55)';
    ctx.lineWidth = 1.2 + rand() * 2.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 7, y + len);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  _darkWoodBarkCache = tex;
  return tex;
}

/**
 * Swirling molten solar plasma texture for Fire skills.
 */
export function getFlamePlasmaTexture(): THREE.CanvasTexture {
  if (_flamePlasmaCache) return _flamePlasmaCache;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRand(4219);

  const baseGrad = ctx.createRadialGradient(128, 128, 12, 128, 128, 145);
  baseGrad.addColorStop(0, '#fffbeb');
  baseGrad.addColorStop(0.35, '#fb923c');
  baseGrad.addColorStop(0.75, '#dc2626');
  baseGrad.addColorStop(1, '#7f1d1d');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 95; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 30 + rand() * 90;
    ctx.strokeStyle = rand() > 0.45 ? 'rgba(254, 249, 195, 0.34)' : 'rgba(127, 29, 29, 0.38)';
    ctx.lineWidth = 2 + rand() * 5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + (rand() - 0.5) * 42, y - len * 0.5, x + (rand() - 0.5) * 26, y - len);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  _flamePlasmaCache = tex;
  return tex;
}

/**
 * Fractured basalt rock strata with subtle glowing amber seams for Earth skills.
 */
export function getRockStrataTexture(): THREE.CanvasTexture {
  if (_rockStrataCache) return _rockStrataCache;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRand(5581);

  ctx.fillStyle = '#6c3818';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 90; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 14 + rand() * 48;
    const h = 8 + rand() * 24;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(161, 98, 52, 0.28)' : 'rgba(42, 20, 8, 0.36)';
    ctx.fillRect(x, y, w, h);
  }

  // Sharp stone cracks & subtle warm mineral veins
  for (let c = 0; c < 36; c++) {
    let px = rand() * size;
    let py = rand() * size;
    const isMineral = c % 5 === 0;
    ctx.strokeStyle = isMineral ? 'rgba(245, 158, 11, 0.45)' : 'rgba(24, 12, 4, 0.65)';
    ctx.lineWidth = isMineral ? 1.6 : 2.2;
    ctx.beginPath();
    ctx.moveTo(px, py);
    for (let s = 0; s < 4; s++) {
      px += (rand() - 0.5) * 42;
      py += 12 + rand() * 28;
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  _rockStrataCache = tex;
  return tex;
}

/**
 * Feathered emerald-white wind streak texture for Wind shields, tunnels & tornadoes.
 */
export function getWindVortexTexture(): THREE.CanvasTexture {
  if (_windVortexCache) return _windVortexCache;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRand(6113);

  ctx.clearRect(0, 0, size, size);
  for (let i = 0; i < 84; i++) {
    const y = rand() * size;
    const x = rand() * size * 0.5;
    const len = 70 + rand() * 140;
    const g = ctx.createLinearGradient(x, y, x + len, y);
    const col = rand() > 0.38 ? '255, 255, 255' : '167, 243, 208';
    g.addColorStop(0, `rgba(${col}, 0)`);
    g.addColorStop(0.35, `rgba(${col}, ${0.35 + rand() * 0.45})`);
    g.addColorStop(0.75, `rgba(${col}, ${0.28 + rand() * 0.4})`);
    g.addColorStop(1, `rgba(${col}, 0)`);
    ctx.strokeStyle = g;
    ctx.lineWidth = 1.8 + rand() * 5.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + len * 0.5, y + (rand() - 0.5) * 18, x + len, y + (rand() - 0.5) * 10);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  _windVortexCache = tex;
  return tex;
}

/**
 * Faceted frost & crystalline ice refraction texture for Water/Ice skills.
 */
export function getIceCrystalTexture(): THREE.CanvasTexture {
  if (_iceCrystalCache) return _iceCrystalCache;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRand(3189);

  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#e0f2fe');
  grad.addColorStop(0.5, '#7dd3fc');
  grad.addColorStop(1, '#0284c7');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 48; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 18 + rand() * 44;
    const h = 22 + rand() * 52;
    ctx.fillStyle = rand() > 0.45 ? 'rgba(255, 255, 255, 0.24)' : 'rgba(3, 105, 161, 0.26)';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y + h * 0.3);
    ctx.lineTo(x + w * 0.6, y + h);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(240, 249, 255, 0.55)';
  ctx.lineWidth = 1.4;
  for (let c = 0; c < 30; c++) {
    const x0 = rand() * size;
    const y0 = rand() * size;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 + (rand() - 0.5) * 65, y0 + (rand() - 0.5) * 65);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  _iceCrystalCache = tex;
  return tex;
}

/**
 * Hand-brushed Onmyoji Ofuda / Hitogata paper talisman texture with soft indigo border
 * and black ink spirit seal calligraphy.
 */
export function getSpiritTalismanTexture(): THREE.CanvasTexture {
  if (_spiritTalismanCache) return _spiritTalismanCache;
  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Soft ivory paper base
  const paperGrad = ctx.createLinearGradient(0, 0, w, h);
  paperGrad.addColorStop(0, '#faf8f2');
  paperGrad.addColorStop(0.55, '#f1eff7');
  paperGrad.addColorStop(1, '#e4e1ef');
  ctx.fillStyle = paperGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle indigo-violet outline aura matching anime Hitogata/Ofuda borders
  ctx.strokeStyle = 'rgba(99, 102, 241, 0.72)';
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, w - 10, h - 10);

  ctx.strokeStyle = 'rgba(139, 92, 246, 0.36)';
  ctx.lineWidth = 2;
  ctx.strokeRect(13, 13, w - 26, h - 26);

  // Hand-drawn black ink Onmyoji seal calligraphy down the center
  ctx.strokeStyle = '#181826';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Top star / crown seal
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(42, 34);
  ctx.lineTo(86, 34);
  ctx.moveTo(64, 24);
  ctx.lineTo(64, 54);
  ctx.moveTo(44, 54);
  ctx.lineTo(84, 54);
  ctx.stroke();

  // Middle kanji-like talisman sigil strokes
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.moveTo(36, 74);
  ctx.lineTo(92, 70);
  ctx.moveTo(42, 74);
  ctx.lineTo(42, 114);
  ctx.lineTo(86, 110);
  ctx.lineTo(86, 70);
  ctx.moveTo(42, 92);
  ctx.lineTo(86, 90);
  ctx.stroke();

  // Central spine & brush hooks
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(64, 62);
  ctx.lineTo(64, 212);
  ctx.moveTo(36, 136);
  ctx.quadraticCurveTo(64, 126, 92, 138);
  ctx.moveTo(38, 166);
  ctx.lineTo(88, 158);
  ctx.moveTo(48, 186);
  ctx.quadraticCurveTo(64, 174, 84, 194);
  ctx.moveTo(42, 214);
  ctx.lineTo(64, 228);
  ctx.lineTo(88, 212);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  _spiritTalismanCache = tex;
  return tex;
}

/**
 * Swirling deep dark-blue / cobalt flame plasma texture for Onmyoji Z fireball.
 */
export function getBlueFlamePlasmaTexture(): THREE.CanvasTexture {
  if (_blueFlamePlasmaCache) return _blueFlamePlasmaCache;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRand(7331);

  const baseGrad = ctx.createRadialGradient(128, 128, 10, 128, 128, 140);
  baseGrad.addColorStop(0, '#dbeafe');
  baseGrad.addColorStop(0.28, '#3b82f6');
  baseGrad.addColorStop(0.65, '#1d4ed8');
  baseGrad.addColorStop(1, '#0f172a');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 95; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 28 + rand() * 88;
    ctx.strokeStyle = rand() > 0.45 ? 'rgba(96, 165, 250, 0.42)' : 'rgba(15, 23, 42, 0.52)';
    ctx.lineWidth = 2 + rand() * 5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + (rand() - 0.5) * 42, y - len * 0.5, x + (rand() - 0.5) * 26, y - len);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  _blueFlamePlasmaCache = tex;
  return tex;
}

/**
 * Swirling translucent cyan-turquoise energy mist texture for the Onmyoji X cube barrier.
 */
export function getSpiritBarrierTexture(): THREE.CanvasTexture {
  if (_spiritBarrierCache) return _spiritBarrierCache;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRand(9107);

  // Semi-translucent teal-cyan base so the cube looks ethereal and luminous
  const bg = ctx.createLinearGradient(0, 0, 0, size);
  bg.addColorStop(0, 'rgba(34, 211, 238, 0.34)');
  bg.addColorStop(0.5, 'rgba(6, 182, 212, 0.22)');
  bg.addColorStop(1, 'rgba(14, 165, 233, 0.36)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Soft swirling cyan-aqua plasma clouds (seamless tileable feel)
  for (let i = 0; i < 64; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const rx = 20 + rand() * 44;
    const ry = 28 + rand() * 56;
    const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, Math.max(rx, ry));
    const bright = rand() > 0.35;
    grad.addColorStop(0, bright ? 'rgba(103, 232, 249, 0.32)' : 'rgba(12, 74, 110, 0.26)');
    grad.addColorStop(1, 'rgba(6, 182, 212, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rising ethereal spirit flame wisps
  for (let w = 0; w < 55; w++) {
    const x = rand() * size;
    const y = rand() * size;
    const h = 36 + rand() * 80;
    ctx.strokeStyle = rand() > 0.4 ? 'rgba(165, 243, 252, 0.28)' : 'rgba(56, 189, 248, 0.24)';
    ctx.lineWidth = 3 + rand() * 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(
      x + (rand() - 0.5) * 38,
      y - h * 0.33,
      x + (rand() - 0.5) * 38,
      y - h * 0.66,
      x + (rand() - 0.5) * 20,
      y - h
    );
    ctx.stroke();
  }

  // Subtle glowing geometric barrier edge flare
  ctx.strokeStyle = 'rgba(165, 243, 252, 0.45)';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, size - 6, size - 6);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  _spiritBarrierCache = tex;
  return tex;
}

/**
 * Traditional Japanese fusuma sliding door painting featuring a golden Kamaitachi
 * wind-sickle yokai with purple bandana, crescent scythe limbs, crimson streaks, and hikite handle.
 */
export function getSpiritFusumaDoorTexture(): THREE.CanvasTexture {
  if (_spiritFusumaDoorCache) return _spiritFusumaDoorCache;
  const w = 256;
  const h = 448;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // 1. Aged parchment / pale rose-ivory background
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#efe7dc');
  bg.addColorStop(0.55, '#e6d3c7');
  bg.addColorStop(1, '#d7bdb1');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // 2. Traditional Japanese suyari cloud bands (soft salmon-terracotta)
  const clouds = [
    [118, 92, 130, 26],
    [138, 128, 118, 22],
    [22, 198, 130, 24],
    [116, 232, 128, 24],
    [26, 298, 112, 22],
    [122, 344, 124, 24],
    [40, 392, 165, 22],
  ];
  for (const [cx, cy, cw, ch] of clouds) {
    ctx.fillStyle = 'rgba(205, 118, 108, 0.56)';
    ctx.strokeStyle = 'rgba(130, 62, 58, 0.42)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(cx, cy, cw, ch, ch * 0.5);
    ctx.fill();
    ctx.stroke();
  }

  // 3. Diagonal crimson wind-slash streaks across the scroll
  ctx.save();
  ctx.strokeStyle = 'rgba(153, 27, 27, 0.56)';
  ctx.lineCap = 'round';
  const slashes = [
    [24, 255, 232, 138, 14],
    [34, 315, 236, 205, 16],
    [18, 142, 178, 52, 9],
    [44, 382, 226, 286, 11],
  ];
  for (const [x1, y1, x2, y2, lw] of slashes) {
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.restore();

  // 4. Kamaitachi (golden wind-weasel yokai) stylized Ukiyo-e illustration
  ctx.save();

  // Upper crescent scythe blade arching over the head
  ctx.fillStyle = '#e2e8f0';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(192, 95);
  ctx.quadraticCurveTo(132, 18, 52, 56);
  ctx.quadraticCurveTo(118, 50, 166, 98);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Dark bristled dorsal mane & tail fur
  ctx.fillStyle = '#292524';
  ctx.beginPath();
  ctx.moveTo(95, 118);
  ctx.quadraticCurveTo(175, 105, 202, 215);
  ctx.quadraticCurveTo(212, 310, 172, 378);
  ctx.quadraticCurveTo(132, 412, 92, 396);
  ctx.quadraticCurveTo(136, 372, 152, 312);
  ctx.quadraticCurveTo(164, 212, 95, 118);
  ctx.fill();

  // Curved golden-yellow Kamaitachi body & coiled tail
  const bodyGrad = ctx.createLinearGradient(60, 110, 190, 395);
  bodyGrad.addColorStop(0, '#facc15');
  bodyGrad.addColorStop(0.5, '#ca8a04');
  bodyGrad.addColorStop(1, '#a16207');
  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = '#1c1917';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(92, 128);
  ctx.bezierCurveTo(168, 106, 200, 178, 188, 256);
  ctx.bezierCurveTo(178, 326, 152, 386, 96, 396);
  ctx.bezierCurveTo(126, 366, 134, 316, 124, 260);
  ctx.bezierCurveTo(112, 205, 88, 185, 76, 158);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Purple/magenta bandana wrapped on head
  ctx.fillStyle = '#a21caf';
  ctx.beginPath();
  ctx.moveTo(74, 126);
  ctx.quadraticCurveTo(106, 92, 138, 106);
  ctx.lineTo(134, 146);
  ctx.quadraticCurveTo(102, 136, 74, 126);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Head & snapping snout
  ctx.fillStyle = '#eab308';
  ctx.beginPath();
  ctx.moveTo(78, 126);
  ctx.quadraticCurveTo(50, 132, 52, 162);
  ctx.quadraticCurveTo(64, 176, 86, 164);
  ctx.quadraticCurveTo(106, 154, 102, 132);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Fierce red-rimmed eye
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(72, 142, 8, 6, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.arc(71, 142, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // Left clawed hand reaching out
  ctx.fillStyle = '#eab308';
  ctx.strokeStyle = '#1c1917';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(86, 178);
  ctx.lineTo(42, 196);
  ctx.lineTo(52, 212);
  ctx.lineTo(94, 198);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Central large silver crescent sickle-arm sweeping down
  const bladeGrad = ctx.createLinearGradient(88, 152, 142, 342);
  bladeGrad.addColorStop(0, '#f8fafc');
  bladeGrad.addColorStop(0.6, '#cbd5e1');
  bladeGrad.addColorStop(1, '#94a3b8');
  ctx.fillStyle = bladeGrad;
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(116, 154);
  ctx.quadraticCurveTo(84, 245, 114, 344);
  ctx.quadraticCurveTo(154, 256, 136, 178);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Lower hind clawed foot
  ctx.fillStyle = '#d4a017';
  ctx.beginPath();
  ctx.moveTo(108, 308);
  ctx.lineTo(66, 336);
  ctx.lineTo(84, 350);
  ctx.lineTo(122, 324);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tiny glowing yellow sparks near bottom left
  const sparks = [
    [48, 250],
    [76, 266],
    [60, 294],
    [42, 326],
    [94, 286],
    [72, 368],
  ];
  ctx.fillStyle = '#fde047';
  for (const [sx, sy] of sparks) {
    ctx.fillRect(sx, sy, 5, 4);
  }
  ctx.restore();

  // 5. Recessed circular hikite door pull handle on middle-right
  ctx.fillStyle = '#1f2937';
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(w - 28, h * 0.56, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#090d16';
  ctx.beginPath();
  ctx.arc(w - 28, h * 0.56, 6.5, 0, Math.PI * 2);
  ctx.fill();

  // 6. Dark metallic / lacquered fusuma border frame
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, w - 14, h - 14);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 14, w - 28, h - 28);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  _spiritFusumaDoorCache = tex;
  return tex;
}

/**
 * Double-leaf Ukiyo-e ink painting fusuma screen featuring a Four-Armed Red Oni
 * with curved horns, cyan-ringed eyes, white tusks, gold talisman confetti, and twin hikite pulls.
 */
export function getSpiritOniFusumaDoorTexture(): THREE.CanvasTexture {
  if (_spiritOniFusumaDoorCache) return _spiritOniFusumaDoorCache;
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRand(9077);

  // 1. Aged bamboo-ochre parchment background
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#dcd5b2');
  bg.addColorStop(0.55, '#c7be96');
  bg.addColorStop(1, '#9f9976');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle parchment ink wash clouds & paper grain
  for (let i = 0; i < 42; i++) {
    const gx = rand() * w;
    const gy = rand() * h;
    const gr = 18 + rand() * 55;
    ctx.fillStyle = `rgba(62, 54, 42, ${0.035 + rand() * 0.045})`;
    ctx.beginPath();
    ctx.arc(gx, gy, gr, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Crimson battle-aura streaks behind upper-right claw
  ctx.save();
  ctx.strokeStyle = 'rgba(185, 48, 42, 0.72)';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(228, 38);
  ctx.lineTo(445, 32);
  ctx.moveTo(265, 92);
  ctx.lineTo(468, 84);
  ctx.stroke();
  ctx.restore();

  // 3. Stylized ink painting of the Four-Armed Red Oni spanning both door panels
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const bodyRed = ctx.createLinearGradient(65, 110, 420, 440);
  bodyRed.addColorStop(0, '#a64d42');
  bodyRed.addColorStop(0.55, '#8a352d');
  bodyRed.addColorStop(1, '#632520');
  ctx.fillStyle = bodyRed;
  ctx.strokeStyle = '#181412';
  ctx.lineWidth = 6;

  // Back muscular torso & arching hind limbs
  ctx.beginPath();
  ctx.moveTo(115, 290);
  ctx.bezierCurveTo(60, 210, 125, 95, 255, 86);
  ctx.bezierCurveTo(360, 78, 430, 165, 442, 295);
  ctx.lineTo(465, 430);
  ctx.lineTo(395, 452);
  ctx.lineTo(352, 345);
  ctx.bezierCurveTo(310, 295, 240, 285, 185, 315);
  ctx.lineTo(148, 445);
  ctx.lineTo(82, 435);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Upper-right reaching extra clawed arm
  ctx.beginPath();
  ctx.moveTo(310, 125);
  ctx.quadraticCurveTo(368, 70, 438, 92);
  ctx.lineTo(476, 58);
  ctx.lineTo(458, 124);
  ctx.lineTo(486, 126);
  ctx.lineTo(454, 152);
  ctx.lineTo(372, 160);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Left heavy muscular clawed fore-arm
  ctx.beginPath();
  ctx.moveTo(126, 200);
  ctx.quadraticCurveTo(46, 248, 42, 340);
  ctx.lineTo(30, 412);
  ctx.lineTo(74, 418);
  ctx.lineTo(118, 332);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // White fur tufts & twisted waist rope
  ctx.fillStyle = '#ece6d4';
  ctx.beginPath();
  ctx.moveTo(222, 232);
  ctx.quadraticCurveTo(270, 224, 304, 248);
  ctx.lineTo(292, 282);
  ctx.quadraticCurveTo(246, 266, 214, 268);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Oni head on left panel
  ctx.fillStyle = '#9c4338';
  ctx.beginPath();
  ctx.ellipse(148, 282, 66, 74, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Twin curved ivory horns
  ctx.fillStyle = '#e8dfc2';
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(148 + dir * 22, 226);
    ctx.quadraticCurveTo(148 + dir * 68, 158, 148 + dir * 48, 94);
    ctx.quadraticCurveTo(148 + dir * 32, 164, 148 + dir * 6, 222);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Cyan Oni eyes with red irises
  for (const side of [-1, 1]) {
    const ex = 148 + side * 24;
    ctx.fillStyle = '#67e8f9';
    ctx.beginPath();
    ctx.ellipse(ex, 276, 13, 15, side * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(ex, 277, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fierce open jaw & upturned white tusks
  ctx.fillStyle = '#991b1b';
  ctx.beginPath();
  ctx.ellipse(148, 326, 30, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(148 + side * 24, 332);
    ctx.quadraticCurveTo(148 + side * 52, 314, 148 + side * 46, 282);
    ctx.quadraticCurveTo(148 + side * 36, 314, 148 + side * 14, 326);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Scattered sumi-e ink dry-brush fur strokes
  ctx.strokeStyle = 'rgba(24, 20, 18, 0.72)';
  ctx.lineWidth = 3;
  for (let s = 0; s < 34; s++) {
    const sx = 90 + rand() * 340;
    const sy = 100 + rand() * 310;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + (rand() - 0.5) * 26, sy + 12 + rand() * 18);
    ctx.stroke();
  }
  ctx.restore();

  // 4. Gold foil talisman flecks (kinpaku) across both door panels
  ctx.fillStyle = 'rgba(250, 204, 21, 0.85)';
  for (let g = 0; g < 64; g++) {
    ctx.save();
    ctx.translate(20 + rand() * (w - 40), 20 + rand() * (h - 40));
    ctx.rotate(rand() * Math.PI);
    ctx.fillRect(-3.5, -2, 7, 4);
    ctx.restore();
  }

  // 5. Recessed circular hikite door pulls on each door leaf near center seam
  for (const hx of [w * 0.5 - 26, w * 0.5 + 26]) {
    ctx.fillStyle = '#1f2937';
    ctx.strokeStyle = '#52525b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(hx, h * 0.53, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.arc(hx, h * 0.53, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  // 6. Dark lacquered fusuma borders & center meeting stile
  ctx.strokeStyle = '#1c1917';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, w - 14, h - 14);
  ctx.fillStyle = '#1c1917';
  ctx.fillRect(w * 0.5 - 6, 0, 12, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  _spiritOniFusumaDoorCache = tex;
  return tex;
}

/**
 * Double-leaf checkered gold-leaf (kinpaku) fusuma painting featuring fierce golden
 * Eastern dragons with glowing crimson eyes, sweeping whiskers, claws, and twin hikite pulls.
 */
export function getSpiritDragonFusumaDoorTexture(): THREE.CanvasTexture {
  if (_spiritDragonFusumaDoorCache) return _spiritDragonFusumaDoorCache;
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRand(8143);

  // 1. Checkered gold-leaf parchment (kinpaku grid)
  const baseGrad = ctx.createLinearGradient(0, 0, w, h);
  baseGrad.addColorStop(0, '#c89b2b');
  baseGrad.addColorStop(0.5, '#a87d1e');
  baseGrad.addColorStop(1, '#7c5815');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  const cell = 32;
  for (let row = 0; row < h / cell; row++) {
    for (let col = 0; col < w / cell; col++) {
      const shade = ((row + col) % 2 === 0 ? 0.14 : -0.09) + (rand() - 0.5) * 0.08;
      ctx.fillStyle =
        shade >= 0
          ? `rgba(253, 224, 71, ${shade.toFixed(3)})`
          : `rgba(74, 48, 8, ${(-shade).toFixed(3)})`;
      ctx.fillRect(col * cell, row * cell, cell, cell);
    }
  }

  // Dark aged parchment cloud & soot wash
  for (let i = 0; i < 48; i++) {
    const gx = rand() * w;
    const gy = rand() * h;
    const gr = 18 + rand() * 54;
    ctx.fillStyle = `rgba(38, 28, 14, ${0.05 + rand() * 0.07})`;
    ctx.beginPath();
    ctx.arc(gx, gy, gr, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Left Door Leaf Dragon (fierce front-facing golden dragon head + coiled body & upper claw)
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const drawDragonBodyStroke = (
    pts: [number, number][],
    width: number,
    colorA: string,
    colorB: string
  ) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, colorA);
    grad.addColorStop(1, colorB);
    ctx.strokeStyle = '#1e1912';
    ctx.lineWidth = width + 8;
    ctx.beginPath();
    pts.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.stroke();

    ctx.strokeStyle = grad;
    ctx.lineWidth = width;
    ctx.beginPath();
    pts.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.stroke();
  };

  // Left leaf coiled serpent body + limb
  drawDragonBodyStroke(
    [
      [188, 395],
      [96, 330],
      [74, 210],
      [148, 128],
      [226, 178],
      [184, 290],
    ],
    44,
    '#eab308',
    '#854d0e'
  );
  // Upper left clawed arm
  drawDragonBodyStroke(
    [
      [126, 152],
      [68, 108],
      [54, 52],
    ],
    22,
    '#d9b648',
    '#7c631c'
  );
  // Right leaf coiled golden dragon tail & scaled ridges
  drawDragonBodyStroke(
    [
      [274, 250],
      [350, 148],
      [446, 200],
      [464, 342],
      [388, 438],
      [310, 355],
      [372, 270],
    ],
    52,
    '#facc15',
    '#854d0e'
  );

  // Overlapping gold-tan dragon scale arcs along painted body
  ctx.strokeStyle = 'rgba(42, 30, 10, 0.65)';
  ctx.fillStyle = 'rgba(253, 224, 71, 0.36)';
  ctx.lineWidth = 2.2;
  for (const [sx, sy] of [
    [95, 220],
    [118, 178],
    [164, 148],
    [354, 178],
    [408, 198],
    [440, 265],
    [426, 348],
    [362, 396],
    [340, 326],
  ]) {
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.arc(sx + k * 11, sy + Math.abs(k) * 6, 13, 0, Math.PI);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Left Dragon Head + golden flame mane
  const hx = 148;
  const hy = 314;
  ctx.fillStyle = '#fde047';
  ctx.strokeStyle = '#1e1912';
  ctx.lineWidth = 4;
  for (let sp = 0; sp < 10; sp++) {
    const a = (sp / 10) * Math.PI * 2;
    const rx = hx + Math.cos(a) * 58;
    const ry = hy + Math.sin(a) * 64;
    ctx.beginPath();
    ctx.moveTo(hx + Math.cos(a - 0.25) * 32, hy + Math.sin(a - 0.25) * 36);
    ctx.lineTo(rx, ry);
    ctx.lineTo(hx + Math.cos(a + 0.25) * 32, hy + Math.sin(a + 0.25) * 36);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Snout + horns
  ctx.fillStyle = '#ca8a04';
  ctx.beginPath();
  ctx.ellipse(hx, hy + 8, 34, 42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fef08a';
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(hx + dir * 12, hy - 22);
    ctx.quadraticCurveTo(hx + dir * 40, hy - 68, hx + dir * 28, hy - 96);
    ctx.quadraticCurveTo(hx + dir * 18, hy - 58, hx + dir * 4, hy - 24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Glowing crimson eyes on both painted dragons
  for (const [ex, ey] of [
    [hx - 15, hy - 4],
    [hx + 15, hy - 4],
    [358, 176],
    [388, 176],
  ]) {
    const glow = ctx.createRadialGradient(ex, ey, 1, ex, ey, 14);
    glow.addColorStop(0, '#ffffff');
    glow.addColorStop(0.35, '#ef4444');
    glow.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(ex, ey, 14, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(ex, ey, 5.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Open fanged dragon maw on left leaf
  ctx.fillStyle = '#450a0a';
  ctx.beginPath();
  ctx.ellipse(hx, hy + 34, 18, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  for (const sx of [-10, -3, 4, 11]) {
    ctx.beginPath();
    ctx.moveTo(hx + sx - 3, hy + 23);
    ctx.lineTo(hx + sx, hy + 35);
    ctx.lineTo(hx + sx + 3, hy + 23);
    ctx.closePath();
    ctx.fill();
  }

  // Sweeping golden whiskers on both panels
  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 3;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(hx + side * 22, hy + 16);
    ctx.bezierCurveTo(
      hx + side * 78,
      hy + 6,
      hx + side * 86,
      hy + 62,
      hx + side * 48,
      hy + 86
    );
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(368, 192);
  ctx.bezierCurveTo(310, 232, 326, 306, 404, 336);
  ctx.stroke();
  ctx.restore();

  // 3. Shimmering gold leaf confetti flecks
  ctx.fillStyle = 'rgba(254, 240, 138, 0.88)';
  for (let g = 0; g < 72; g++) {
    ctx.save();
    ctx.translate(16 + rand() * (w - 32), 16 + rand() * (h - 32));
    ctx.rotate(rand() * Math.PI);
    ctx.fillRect(-3.5, -2, 7, 4);
    ctx.restore();
  }

  // 4. Recessed dark iron circular hikite pulls near center seam
  for (const hx of [w * 0.5 - 26, w * 0.5 + 26]) {
    ctx.fillStyle = '#1f2937';
    ctx.strokeStyle = '#52525b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(hx, h * 0.54, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.arc(hx, h * 0.54, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5. Dark charcoal wood fusuma outer border & center meeting stile
  ctx.strokeStyle = '#1c1917';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, w - 14, h - 14);
  ctx.fillStyle = '#1c1917';
  ctx.fillRect(w * 0.5 - 6, 0, 12, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  _spiritDragonFusumaDoorCache = tex;
  return tex;
}

/**
 * Multi-lobed soft billowing smoke puff texture for Spirit V crimson mist field.
 */
export function getSpiritRedSmokeTexture(): THREE.CanvasTexture {
  if (_spiritRedSmokeCache) return _spiritRedSmokeCache;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRand(5581);

  ctx.clearRect(0, 0, size, size);

  const puffs = [
    { x: 128, y: 132, r: 84, a: 0.72 },
    { x: 86, y: 120, r: 62, a: 0.56 },
    { x: 170, y: 124, r: 60, a: 0.54 },
    { x: 112, y: 86, r: 54, a: 0.48 },
    { x: 152, y: 92, r: 50, a: 0.46 },
    { x: 102, y: 162, r: 58, a: 0.5 },
    { x: 158, y: 160, r: 54, a: 0.48 },
  ];
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 + rand() * 0.4;
    const dist = 26 + rand() * 42;
    puffs.push({
      x: 128 + Math.cos(ang) * dist,
      y: 128 + Math.sin(ang) * dist,
      r: 36 + rand() * 28,
      a: 0.34 + rand() * 0.18,
    });
  }

  for (const p of puffs) {
    const grad = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, p.r);
    grad.addColorStop(0, `rgba(255, 240, 244, ${p.a})`);
    grad.addColorStop(0.45, `rgba(255, 210, 220, ${p.a * 0.62})`);
    grad.addColorStop(0.8, `rgba(244, 160, 180, ${p.a * 0.22})`);
    grad.addColorStop(1, 'rgba(225, 29, 72, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  _spiritRedSmokeCache = tex;
  return tex;
}

/**
 * Feathered radial ground haze disc texture for Spirit V crimson mist field.
 */
export function getSpiritSmokeHazeDiscTexture(): THREE.CanvasTexture {
  if (_spiritSmokeDiscCache) return _spiritSmokeDiscCache;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRand(6123);

  ctx.clearRect(0, 0, size, size);

  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 126);
  grad.addColorStop(0, 'rgba(190, 18, 60, 0.72)');
  grad.addColorStop(0.42, 'rgba(159, 18, 57, 0.56)');
  grad.addColorStop(0.75, 'rgba(136, 19, 55, 0.26)');
  grad.addColorStop(1, 'rgba(136, 19, 55, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(128, 128, 126, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 26; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = rand() * 84;
    const r = 18 + rand() * 26;
    const cx = 128 + Math.cos(ang) * dist;
    const cy = 128 + Math.sin(ang) * dist;
    const pGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
    pGrad.addColorStop(0, 'rgba(225, 29, 72, 0.22)');
    pGrad.addColorStop(1, 'rgba(225, 29, 72, 0)');
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  _spiritSmokeDiscCache = tex;
  return tex;
}

/**
 * Seamless horizontal strip of Hitogata paper-doll talismans strung on a glowing cord
 * for low-draw-call UV-scrolling rows in Spirit B.
 */
export function getSpiritTalismanGarlandTexture(): THREE.CanvasTexture {
  if (_spiritGarlandCache) return _spiritGarlandCache;
  const w = 512;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  // Connecting luminous spirit cord along the top-middle
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 34);
  ctx.lineTo(w, 34);
  ctx.stroke();

  // 4 evenly spaced crisp white Hitogata paper dolls per repeat tile
  const step = w / 4;
  for (let i = 0; i < 4; i++) {
    const cx = i * step + step * 0.5;
    ctx.save();
    ctx.translate(cx, 66);
    ctx.rotate(-0.14);

    // Soft outer glow
    ctx.shadowColor = 'rgba(224, 242, 254, 0.9)';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#f8fafc';

    // Head circle
    ctx.beginPath();
    ctx.arc(0, -34, 11, 0, Math.PI * 2);
    ctx.fill();

    // Horizontal outstretched arms
    ctx.fillRect(-34, -21, 68, 17);

    // Tapered body
    ctx.beginPath();
    ctx.moveTo(-13, -10);
    ctx.lineTo(13, -10);
    ctx.lineTo(9, 44);
    ctx.lineTo(-9, 44);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  _spiritGarlandCache = tex;
  return tex;
}

/**
 * Seamless glowing cyan hexagonal barrier grid with Hitogata emblems inside each hex cell.
 */
export function getSpiritHexBarrierTexture(): THREE.CanvasTexture {
  if (_spiritHexBarrierCache) return _spiritHexBarrierCache;
  const w = 256;
  const h = 222;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Subtle dark-indigo / misty cyan backing
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, 'rgba(14, 116, 144, 0.28)');
  bg.addColorStop(0.5, 'rgba(30, 58, 138, 0.22)');
  bg.addColorStop(1, 'rgba(6, 182, 212, 0.32)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const hexR = 36;
  const dx = hexR * 1.5;
  const dy = hexR * Math.sqrt(3);

  const drawHex = (cx: number, cy: number) => {
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const ang = (k * Math.PI) / 3;
      const vx = cx + Math.cos(ang) * hexR;
      const vy = cy + Math.sin(ang) * hexR;
      if (k === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.85)';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Small Hitogata icon centered inside the hexagon
    ctx.fillStyle = 'rgba(224, 242, 254, 0.42)';
    ctx.beginPath();
    ctx.arc(cx, cy - 10, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(cx - 10, cy - 5, 20, 4.5);
    ctx.fillRect(cx - 3.5, cy - 2, 7, 15);
  };

  for (let col = -1; col <= 4; col++) {
    for (let row = -1; row <= 4; row++) {
      const cx = col * dx;
      const cy = row * dy + (Math.abs(col) % 2 === 1 ? dy * 0.5 : 0);
      drawHex(cx, cy);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  _spiritHexBarrierCache = tex;
  return tex;
}

/**
 * Glowing cyan-blue Onmyoji ground magic circle texture for Spirit B energy pillar.
 */
export function getSpiritBlueMagicCircleTexture(): THREE.CanvasTexture {
  if (_spiritBlueCircleCache) return _spiritBlueCircleCache;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  ctx.clearRect(0, 0, size, size);

  const glow = ctx.createRadialGradient(c, c, 8, c, c, 124);
  glow.addColorStop(0, 'rgba(224, 242, 254, 0.92)');
  glow.addColorStop(0.42, 'rgba(56, 189, 248, 0.55)');
  glow.addColorStop(0.8, 'rgba(14, 165, 233, 0.25)');
  glow.addColorStop(1, 'rgba(14, 165, 233, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(c, c, 124, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#a5f3fc';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(c, c, 110, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(c, c, 94, 0, Math.PI * 2);
  ctx.stroke();

  // 8-pointed Onmyoji star seal (two overlapping squares)
  for (const rot of [0, Math.PI / 4]) {
    ctx.save();
    ctx.translate(c, c);
    ctx.rotate(rot);
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.9)';
    ctx.lineWidth = 3;
    ctx.strokeRect(-65, -65, 130, 130);
    ctx.restore();
  }

  // Rune ticks around outer ring
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a) * 96, c + Math.sin(a) * 96);
    ctx.lineTo(c + Math.cos(a) * 108, c + Math.sin(a) * 108);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  _spiritBlueCircleCache = tex;
  return tex;
}

/**
 * Seamless vertical radiant light-beam streaks texture for Spirit B rising energy pillar.
 */
export function getSpiritPillarStreakTexture(): THREE.CanvasTexture {
  if (_spiritPillarStreakCache) return _spiritPillarStreakCache;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRand(8821);

  const bg = ctx.createLinearGradient(0, 0, size, 0);
  bg.addColorStop(0, 'rgba(56, 189, 248, 0.25)');
  bg.addColorStop(0.5, 'rgba(224, 242, 254, 0.65)');
  bg.addColorStop(1, 'rgba(56, 189, 248, 0.25)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 42; i++) {
    const x = rand() * size;
    const w = 2 + rand() * 8;
    const g = ctx.createLinearGradient(0, 0, 0, size);
    const col = rand() > 0.35 ? '255, 255, 255' : '165, 243, 252';
    g.addColorStop(0, `rgba(${col}, 0)`);
    g.addColorStop(0.3, `rgba(${col}, ${0.35 + rand() * 0.45})`);
    g.addColorStop(0.7, `rgba(${col}, ${0.35 + rand() * 0.45})`);
    g.addColorStop(1, `rgba(${col}, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, w, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  _spiritPillarStreakCache = tex;
  return tex;
}

let _hydroSealCache: THREE.CanvasTexture | null = null;

/**
 * Ornate glowing Fontaine Hydro crest & concentric water-seal rings for Furina F flight & B opera stage.
 */
export function getHydroSealTexture(): THREE.CanvasTexture {
  if (_hydroSealCache) return _hydroSealCache;
  const size = 512;
  const c = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);

  const bg = ctx.createRadialGradient(c, c, 12, c, c, 245);
  bg.addColorStop(0, 'rgba(186, 230, 253, 0.34)');
  bg.addColorStop(0.42, 'rgba(56, 189, 248, 0.24)');
  bg.addColorStop(0.8, 'rgba(37, 99, 235, 0.14)');
  bg.addColorStop(1, 'rgba(37, 99, 235, 0)');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(c, c, 245, 0, Math.PI * 2);
  ctx.fill();

  // Concentric ornate Hydro rings
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.92)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(c, c, 232, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(c, c, 212, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(96, 165, 250, 0.8)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(c, c, 152, 0, Math.PI * 2);
  ctx.stroke();

  // 12 Fontaine decorative arc scallops + bubble pearls around outer band
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const rx = c + Math.cos(a) * 182;
    const ry = c + Math.sin(a) * 182;

    ctx.strokeStyle = 'rgba(165, 243, 252, 0.72)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(rx, ry, 24, a + Math.PI * 0.65, a + Math.PI * 1.35);
    ctx.stroke();

    ctx.fillStyle = i % 2 === 0 ? 'rgba(224, 242, 254, 0.95)' : 'rgba(56, 189, 248, 0.9)';
    ctx.beginPath();
    ctx.arc(c + Math.cos(a) * 222, c + Math.sin(a) * 222, i % 2 === 0 ? 5.5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4 cardinal diamond wave crests
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2;
    ctx.save();
    ctx.translate(c, c);
    ctx.rotate(a);
    ctx.fillStyle = 'rgba(186, 230, 253, 0.88)';
    ctx.beginPath();
    ctx.moveTo(0, -148);
    ctx.lineTo(14, -112);
    ctx.lineTo(0, -86);
    ctx.lineTo(-14, -112);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Central stylized Fontaine water-drop / crown crest
  ctx.fillStyle = 'rgba(224, 242, 254, 0.92)';
  ctx.beginPath();
  ctx.moveTo(c, c - 68);
  ctx.bezierCurveTo(c + 44, c - 14, c + 48, c + 42, c, c + 64);
  ctx.bezierCurveTo(c - 48, c + 42, c - 44, c - 14, c, c - 68);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.95)';
  ctx.lineWidth = 3.5;
  ctx.stroke();

  ctx.fillStyle = 'rgba(37, 99, 235, 0.65)';
  ctx.beginPath();
  ctx.arc(c, c + 12, 18, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  _hydroSealCache = tex;
  return tex;
}

/**
 * Procedural rich brown dirt road texture (cart tracks, earth grain, pebbles, soft road shoulders)
 * for the Castle Gate Siege approach road.
 */
export function createSiegeDirtRoadTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const rand = makeSeededRand(4041);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  // Horizontal gradient across road width: grass-dirt blend at outer edges -> rich warm brown dirt -> sunlit packed center
  const baseGrad = cCtx.createLinearGradient(0, 0, size, 0);
  baseGrad.addColorStop(0.0, '#4f6228');
  baseGrad.addColorStop(0.08, '#6f4e32');
  baseGrad.addColorStop(0.24, '#8b623f');
  baseGrad.addColorStop(0.5, '#9d744d');
  baseGrad.addColorStop(0.76, '#8b623f');
  baseGrad.addColorStop(0.92, '#6f4e32');
  baseGrad.addColorStop(1.0, '#4f6228');
  cCtx.fillStyle = baseGrad;
  cCtx.fillRect(0, 0, size, size);

  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#dcdcdc';
  rCtx.fillRect(0, 0, size, size);

  // Twin subtle worn cart wheel ruts running vertically (along Z)
  for (const rutX of [size * 0.34, size * 0.66]) {
    const rutGrad = cCtx.createLinearGradient(rutX - 38, 0, rutX + 38, 0);
    rutGrad.addColorStop(0, 'rgba(92, 61, 34, 0)');
    rutGrad.addColorStop(0.5, 'rgba(84, 54, 28, 0.42)');
    rutGrad.addColorStop(1, 'rgba(92, 61, 34, 0)');
    cCtx.fillStyle = rutGrad;
    cCtx.fillRect(rutX - 38, 0, 76, size);

    const hRut = hCtx.createLinearGradient(rutX - 30, 0, rutX + 30, 0);
    hRut.addColorStop(0, 'rgba(90, 90, 90, 0)');
    hRut.addColorStop(0.5, 'rgba(65, 65, 65, 0.55)');
    hRut.addColorStop(1, 'rgba(90, 90, 90, 0)');
    hCtx.fillStyle = hRut;
    hCtx.fillRect(rutX - 30, 0, 60, size);
  }

  // Soft anime dirt patches & dusty loam mottling
  for (let i = 0; i < 420; i++) {
    const x = 18 + rand() * (size - 36);
    const y = rand() * size;
    const rx = 8 + rand() * 24;
    const ry = 10 + rand() * 34;
    const lighter = rand() > 0.48;
    cCtx.fillStyle = lighter ? 'rgba(182, 140, 98, 0.14)' : 'rgba(98, 66, 39, 0.15)';
    cCtx.beginPath();
    cCtx.ellipse(x, y, rx, ry, rand() * 0.4, 0, Math.PI * 2);
    cCtx.fill();

    hCtx.fillStyle = lighter ? 'rgba(155, 155, 155, 0.15)' : 'rgba(105, 105, 105, 0.15)';
    hCtx.beginPath();
    hCtx.ellipse(x, y, rx * 0.8, ry * 0.8, 0, 0, Math.PI * 2);
    hCtx.fill();
  }

  // Scattered small trail pebbles and warm earth grit
  for (let i = 0; i < 1600; i++) {
    const x = 14 + rand() * (size - 28);
    const y = rand() * size;
    const r = 1 + rand() * 2.8;
    const bright = rand();
    cCtx.fillStyle =
      bright > 0.78
        ? 'rgba(196, 168, 134, 0.42)'
        : bright > 0.35
          ? 'rgba(116, 82, 54, 0.34)'
          : 'rgba(72, 48, 29, 0.38)';
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();

    if (bright > 0.78) {
      hCtx.fillStyle = 'rgba(210, 210, 210, 0.45)';
      hCtx.beginPath();
      hCtx.arc(x, y, r, 0, Math.PI * 2);
      hCtx.fill();
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1, 6);
  map.anisotropy = maxAnisotropy;

  const { normalMap, roughnessMap } = buildNormalAndRoughnessFromHeight(
    heightCanvas,
    roughCanvas,
    2.4,
    maxAnisotropy
  );
  normalMap.wrapS = THREE.ClampToEdgeWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(1, 6);
  roughnessMap.wrapS = THREE.ClampToEdgeWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(1, 6);

  return { map, normalMap, roughnessMap };
}

/**
 * Vibrant stylized anime meadow grass texture with soft clover/blade strokes and sunlit patches.
 */
export function createAnimeGrassTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const rand = makeSeededRand(7729);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  // Lush sunlit anime meadow green base
  cCtx.fillStyle = '#47943a';
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#787878';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d4d4d4';
  rCtx.fillRect(0, 0, size, size);

  // Broad painterly meadow patches (anime background art feel)
  for (let i = 0; i < 190; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 18 + rand() * 44;
    const kind = rand();
    cCtx.fillStyle =
      kind > 0.62
        ? 'rgba(101, 184, 62, 0.24)'
        : kind > 0.28
          ? 'rgba(56, 132, 47, 0.22)'
          : 'rgba(134, 206, 74, 0.18)';
    cCtx.beginPath();
    cCtx.arc(x, y, rad, 0, Math.PI * 2);
    cCtx.fill();
  }

  // Stylized grass blade tufts painted across the tile
  cCtx.lineCap = 'round';
  hCtx.lineCap = 'round';
  for (let i = 0; i < 2400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 5 + rand() * 11;
    const tilt = (rand() - 0.5) * 6;
    const bright = rand();
    cCtx.strokeStyle =
      bright > 0.72
        ? 'rgba(146, 224, 86, 0.55)'
        : bright > 0.3
          ? 'rgba(72, 152, 54, 0.48)'
          : 'rgba(42, 104, 38, 0.48)';
    cCtx.lineWidth = 1.3 + rand() * 1.3;
    cCtx.beginPath();
    cCtx.moveTo(x, y);
    cCtx.lineTo(x + tilt, y - len);
    cCtx.stroke();

    hCtx.strokeStyle = bright > 0.5 ? 'rgba(180, 180, 180, 0.35)' : 'rgba(95, 95, 95, 0.28)';
    hCtx.lineWidth = 1.4;
    hCtx.beginPath();
    hCtx.moveTo(x, y);
    hCtx.lineTo(x + tilt, y - len);
    hCtx.stroke();
  }

  // Tiny sunlit clover & meadow flower specks
  for (let i = 0; i < 160; i++) {
    const x = rand() * size;
    const y = rand() * size;
    cCtx.fillStyle =
      i % 4 === 0
        ? 'rgba(254, 240, 138, 0.65)'
        : i % 4 === 1
          ? 'rgba(255, 255, 255, 0.6)'
          : 'rgba(163, 230, 53, 0.45)';
    cCtx.beginPath();
    cCtx.arc(x, y, 1.4 + rand() * 1.4, 0, Math.PI * 2);
    cCtx.fill();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(16, 16);
  map.anisotropy = maxAnisotropy;

  const { normalMap, roughnessMap } = buildNormalAndRoughnessFromHeight(
    heightCanvas,
    roughCanvas,
    2.0,
    maxAnisotropy
  );
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(16, 16);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(16, 16);

  return { map, normalMap, roughnessMap };
}

