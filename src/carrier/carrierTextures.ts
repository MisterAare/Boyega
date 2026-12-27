import * as THREE from 'three';

function setupTex(
  canvas: HTMLCanvasElement,
  renderer: THREE.WebGLRenderer,
  isColor = true,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

/** High-detail weathered Nimitz/Ford-class carrier flight deck: CAT 1–4, scorch marks, skid streaks, foul lines, wires, elevator numbers & 78 */
export function createFlightDeckTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const w = 1024;
  const h = 2048;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const dw = w;
  const dh = h;

  // Base weathered non-skid charcoal asphalt (balanced against cool daylight)
  ctx.fillStyle = '#20262E';
  ctx.fillRect(0, 0, dw, dh);

  // Fine non-skid grit speckle for crisp realism close-up
  for (let i = 0; i < 11000; i++) {
    const x = Math.random() * dw;
    const y = Math.random() * dh;
    const v = 22 + Math.floor(Math.random() * 38);
    ctx.fillStyle = `rgba(${v},${v + 3},${v + 7},0.34)`;
    ctx.fillRect(x, y, 3, 3);
  }

  // Broad oil/salt weathering washes
  for (let i = 0; i < 36; i++) {
    const gx = Math.random() * dw;
    const gy = Math.random() * dh;
    const gr = 55 + Math.random() * 140;
    const grad = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
    const dark = Math.random() > 0.35;
    grad.addColorStop(0, dark ? 'rgba(14,18,24,0.28)' : 'rgba(84,94,106,0.16)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
  }

  // Subtle welded steel deck seam plates
  ctx.strokeStyle = 'rgba(12,16,22,0.32)';
  ctx.lineWidth = 2;
  for (let y = 0; y < dh; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(dw, y);
    ctx.stroke();
  }
  for (let x = 0; x < dw; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, dh);
    ctx.stroke();
  }

  // Perimeter yellow/white safety deck edge lines + hazard ticks
  ctx.strokeStyle = '#F0C449';
  ctx.lineWidth = 9;
  ctx.strokeRect(24, 28, dw - 48, dh - 56);
  ctx.strokeStyle = '#C83E3B';
  ctx.lineWidth = 4;
  ctx.setLineDash([22, 18]);
  ctx.strokeRect(42, 46, dw - 84, dh - 92);
  ctx.setLineDash([]);

  // Bow hull number "78" weathered matte off-white (never clips in harsh midday sun)
  ctx.save();
  ctx.fillStyle = '#D8E0E8';
  ctx.font = 'bold 178px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.globalAlpha = 0.84;
  ctx.fillText('78', dw * 0.56, 195);
  ctx.restore();

  // Helper to paint realistic steam catapult track + dark exhaust scorch mark behind JBD
  const drawCatapult = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    label: string,
  ) => {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);

    ctx.save();
    ctx.translate(x1, y1);
    ctx.rotate(angle);

    // Exhaust soot scorch trail just aft of launch point
    const soot = ctx.createRadialGradient(-30, 0, 12, -45, 0, 95);
    soot.addColorStop(0, 'rgba(8,10,13,0.75)');
    soot.addColorStop(1, 'rgba(8,10,13,0)');
    ctx.fillStyle = soot;
    ctx.fillRect(-130, -68, 150, 136);

    // Recessed steel channel
    ctx.fillStyle = '#14191F';
    ctx.fillRect(0, -13, len, 26);
    // Double brushed silver steam shuttle slot rails
    ctx.fillStyle = '#9BA6B2';
    ctx.fillRect(0, -4, len, 3);
    ctx.fillRect(0, 1.5, len, 3);
    // Yellow caution ticks
    ctx.strokeStyle = '#EAB308';
    ctx.lineWidth = 4;
    ctx.setLineDash([28, 22]);
    ctx.beginPath();
    ctx.moveTo(20, -27);
    ctx.lineTo(len - 20, -27);
    ctx.moveTo(20, 27);
    ctx.lineTo(len - 20, 27);
    ctx.stroke();
    ctx.setLineDash([]);

    // Forward green launch arrow
    ctx.fillStyle = 'rgba(226,232,240,0.65)';
    ctx.beginPath();
    ctx.moveTo(len - 18, 0);
    ctx.lineTo(len - 42, -11);
    ctx.lineTo(len - 42, 11);
    ctx.closePath();
    ctx.fill();

    // Label
    ctx.rotate(-angle);
    ctx.fillStyle = 'rgba(241,245,249,0.78)';
    ctx.font = 'bold 26px monospace';
    ctx.fillText(label, -24, 48);
    ctx.restore();
  };

  drawCatapult(dw * 0.34, 590, dw * 0.34, 78, 'CAT 1');
  drawCatapult(dw * 0.59, 640, dw * 0.59, 78, 'CAT 2');

  // Angled landing area markings (port side, angled toward bow-left)
  ctx.save();
  ctx.translate(dw * 0.28, dh * 0.58);
  ctx.rotate(-0.19);

  // Heavy rubber tire touchdown streaks & subtle hydraulic oil wear in landing zone
  const skidGrad = ctx.createLinearGradient(0, -400, 0, 540);
  skidGrad.addColorStop(0, 'rgba(10,12,16,0.08)');
  skidGrad.addColorStop(0.55, 'rgba(10,12,16,0.62)');
  skidGrad.addColorStop(1, 'rgba(10,12,16,0.22)');
  ctx.fillStyle = skidGrad;
  ctx.fillRect(-76, -620, 152, 1280);
  // Individual main-gear twin tire tracks
  ctx.fillStyle = 'rgba(7,9,12,0.52)';
  for (const tx of [-34, -22, 22, 34]) {
    ctx.fillRect(tx, -380, 6, 860);
  }
  for (let i = 0; i < 10; i++) {
    const oy = -180 + i * 74;
    const og = ctx.createRadialGradient((i % 2 === 0 ? -18 : 16), oy, 2, (i % 2 === 0 ? -18 : 16), oy, 28);
    og.addColorStop(0, 'rgba(8,10,14,0.34)');
    og.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = og;
    ctx.fillRect(-48, oy - 28, 96, 56);
  }

  // Outer crisp off-white foul lines with red warning dashes
  ctx.fillStyle = '#E4ECF3';
  ctx.fillRect(-194, -685, 16, 1370);
  ctx.fillRect(178, -685, 16, 1370);
  ctx.fillStyle = '#C43A37';
  for (let y = -685; y < 685; y += 84) {
    ctx.fillRect(-194, y, 16, 40);
    ctx.fillRect(178, y, 16, 40);
  }

  // Yellow shoulder guide rails
  ctx.fillStyle = '#E7BC46';
  ctx.fillRect(-152, -685, 9, 1370);
  ctx.fillRect(143, -685, 9, 1370);

  // Dashed off-white landing centerline & optical touchdown boxes
  ctx.fillStyle = '#ECF2F8';
  for (let y = -640; y < 640; y += 108) {
    ctx.fillRect(-8, y, 16, 56);
  }

  // Aft landing threshold chevrons
  ctx.fillStyle = '#E8EEF5';
  for (const cx of [-92, -32, 32, 92]) {
    ctx.fillRect(cx - 12, 575, 24, 52);
  }

  // 4 Arresting gear steel cables + pulley housings
  for (let i = 0; i < 4; i++) {
    const wy = 205 + i * 94;
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(-188, wy, 376, 6);
    ctx.fillStyle = '#11161D';
    ctx.fillRect(-188, wy + 6, 376, 4);
    ctx.fillStyle = '#EAB308';
    ctx.fillRect(-196, wy - 3, 12, 16);
    ctx.fillRect(184, wy - 3, 12, 16);
  }

  // Waist catapult tracks (CAT 3 & CAT 4)
  ctx.fillStyle = '#14191F';
  ctx.fillRect(-62, -660, 20, 600);
  ctx.fillStyle = '#9BA6B2';
  ctx.fillRect(-54, -660, 4, 600);
  ctx.fillStyle = '#14191F';
  ctx.fillRect(62, -600, 20, 560);
  ctx.fillStyle = '#9BA6B2';
  ctx.fillRect(70, -600, 4, 560);

  ctx.restore();

  // Aft helo / rescue spot "H" painted cleanly on starboard stern apron
  ctx.save();
  ctx.translate(dw * 0.72, dh * 0.87);
  ctx.strokeStyle = '#E5B84B';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, 58, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(248,250,252,0.85)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(-22, -32);
  ctx.lineTo(-22, 32);
  ctx.moveTo(22, -32);
  ctx.lineTo(22, 32);
  ctx.moveTo(-22, 0);
  ctx.lineTo(22, 0);
  ctx.stroke();
  ctx.restore();

  // Elevator boundary yellow seams & stenciled elevator numbers (1–4)
  ctx.strokeStyle = 'rgba(216,174,69,0.62)';
  ctx.lineWidth = 4;
  ctx.setLineDash([16, 10]);
  for (let i = 0; i < 5; i++) {
    const yy = 1280 + i * 145;
    ctx.beginPath();
    ctx.moveTo(dw * 0.68, yy);
    ctx.lineTo(dw * 0.94, yy - 60);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.save();
  ctx.fillStyle = 'rgba(220,227,235,0.64)';
  ctx.font = 'bold 34px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('1', dw * 0.92, 610);
  ctx.fillText('2', dw * 0.92, 860);
  ctx.fillText('3', dw * 0.92, 1390);
  ctx.fillText('4', dw * 0.08, 1290);
  ctx.restore();

  // Aft edge chevron bar
  ctx.strokeStyle = '#E5B84B';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(dw * 0.14, dh - 52);
  ctx.lineTo(dw * 0.88, dh - 52);
  ctx.stroke();

  return setupTex(c, renderer, true);
}

/** Naval haze-gray steel hull plating with welded panel seams, rivets, scupper salt/rust streaks & waterline grime */
export function createHullSteelTexture(renderer: THREE.WebGLRenderer, baseHex = '#7B8894'): THREE.CanvasTexture {
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Subtle deterministic paint/tonal panel modulation (real naval haze-gray repaints in patches)
  let s = 4219;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let y = 0; y < size; y += 64) {
    const offset = (y / 64) % 2 === 0 ? 0 : 64;
    for (let x = -64; x < size + 64; x += 128) {
      const shift = Math.floor((rand() - 0.5) * 14);
      const r = 122 + shift;
      const g = 135 + shift;
      const b = 148 + shift;
      ctx.fillStyle = `rgba(${r},${g},${b},0.35)`;
      ctx.fillRect(x + offset + 1, y + 1, 126, 62);
    }
  }

  // Fine marine spray & matte paint grain
  for (let i = 0; i < 12000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const dark = rand() > 0.5;
    ctx.fillStyle = dark ? 'rgba(30,41,54,0.08)' : 'rgba(226,236,245,0.07)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Crisp horizontal & staggered vertical welded steel plate seams + faint rivet lines
  ctx.strokeStyle = 'rgba(24,33,44,0.34)';
  ctx.lineWidth = 2;
  for (let y = 0; y < size; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
    // Subtle sunlit top weld lip highlight
    ctx.strokeStyle = 'rgba(220,232,244,0.14)';
    ctx.beginPath();
    ctx.moveTo(0, y + 2);
    ctx.lineTo(size, y + 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(24,33,44,0.34)';

    const offset = (y / 64) % 2 === 0 ? 0 : 64;
    for (let x = offset; x < size; x += 128) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 64);
      ctx.stroke();
    }
  }

  // Vertical salt crystal, rust bleed & upper exhaust soot drain streaks from scuppers & hawsepipes
  for (let i = 0; i < 300; i++) {
    const x = rand() * size;
    const y = rand() * size * 0.78;
    const len = 48 + rand() * 230;
    const w = 1.5 + rand() * 5.5;
    const grad = ctx.createLinearGradient(x, y, x, y + len);
    if (i % 3 === 0) {
      grad.addColorStop(0, 'rgba(112,62,34,0.28)');
      grad.addColorStop(0.55, 'rgba(92,52,32,0.12)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
    } else if (i % 4 === 0) {
      grad.addColorStop(0, 'rgba(216,228,238,0.13)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
    } else {
      grad.addColorStop(0, 'rgba(22,30,40,0.24)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, len);
  }

  // Dark weathered boot-top band & sea-spray waterline fouling near bottom edge
  const grime = ctx.createLinearGradient(0, size * 0.70, 0, size);
  grime.addColorStop(0, 'rgba(16,24,32,0)');
  grime.addColorStop(0.55, 'rgba(18,26,34,0.34)');
  grime.addColorStop(0.84, 'rgba(12,19,25,0.68)');
  grime.addColorStop(1, 'rgba(10,16,22,0.78)');
  ctx.fillStyle = grime;
  ctx.fillRect(0, size * 0.70, size, size * 0.30);

  return setupTex(c, renderer, true, 4, 1);
}

/** Matching linear PBR bump & roughness maps for weathered naval haze-gray steel hulls */
export function createHullSteelReliefMaps(renderer: THREE.WebGLRenderer): {
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const bc = document.createElement('canvas');
  bc.width = size;
  bc.height = size;
  const bctx = bc.getContext('2d')!;
  const rc = document.createElement('canvas');
  rc.width = size;
  rc.height = size;
  const rctx = rc.getContext('2d')!;

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);
  // Haze-gray matte painted topside steel ~0.68 roughness (0xAD)
  rctx.fillStyle = '#AEAEAE';
  rctx.fillRect(0, 0, size, size);

  let s = 9187;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  // Micro oil-canning hull plate waviness & paint roughness mottling
  for (let y = 0; y < size; y += 32) {
    const off = (y / 32) % 2 === 0 ? 0 : 32;
    for (let x = -32; x < size + 32; x += 64) {
      const bv = 118 + Math.floor(rand() * 20);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x + off + 1, y + 1, 62, 30);

      const rv = 158 + Math.floor(rand() * 44);
      rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rctx.fillRect(x + off + 1, y + 1, 62, 30);
    }
  }

  // Crisp recessed weld plate grooves
  bctx.strokeStyle = '#383838';
  bctx.lineWidth = 2;
  for (let y = 0; y < size; y += 32) {
    bctx.beginPath();
    bctx.moveTo(0, y);
    bctx.lineTo(size, y);
    bctx.stroke();
    const off = (y / 32) % 2 === 0 ? 0 : 32;
    for (let x = off; x < size; x += 64) {
      bctx.beginPath();
      bctx.moveTo(x, y);
      bctx.lineTo(x, y + 32);
      bctx.stroke();
    }
  }

  // Damp glossy sea-spray band near waterline (lower roughness = crisp ocean sun sheen!)
  const wetGrad = rctx.createLinearGradient(0, size * 0.72, 0, size);
  wetGrad.addColorStop(0, 'rgba(70,70,70,0)');
  wetGrad.addColorStop(1, 'rgba(42,42,42,0.85)');
  rctx.fillStyle = wetGrad;
  rctx.fillRect(0, size * 0.72, size, size * 0.28);

  return {
    bumpMap: setupTex(bc, renderer, false, 4, 1),
    roughnessMap: setupTex(rc, renderer, false, 4, 1),
  };
}

/** Crisp photographic white-foam Kelvin V-wake with diverging wave arms, chevron ripples & aerated prop wash */
export function createWakeTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const w = 512;
  const h = 1024;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  let s = 3307;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  // Turbulent central propeller wash fading softly astern
  const centerGrad = ctx.createLinearGradient(0, 0, 0, h);
  centerGrad.addColorStop(0, 'rgba(248,252,255,0.88)');
  centerGrad.addColorStop(0.22, 'rgba(232,246,255,0.58)');
  centerGrad.addColorStop(0.58, 'rgba(202,232,248,0.24)');
  centerGrad.addColorStop(1, 'rgba(185,222,244,0)');
  ctx.fillStyle = centerGrad;
  ctx.beginPath();
  ctx.moveTo(w * 0.4, 0);
  ctx.lineTo(w * 0.6, 0);
  ctx.lineTo(w * 0.78, h);
  ctx.lineTo(w * 0.22, h);
  ctx.closePath();
  ctx.fill();

  // Frothy organic foam eddies & bubble clusters inside prop wash
  for (let i = 0; i < 620; i++) {
    const t = rand();
    const py = t * h * 0.94;
    const spread = 0.1 + t * 0.3;
    const px = w * (0.5 + (rand() - 0.5) * spread * 2);
    const rad = (4 + rand() * 14) * (1 - t * 0.45);
    const alpha = (1 - t) * (0.28 + rand() * 0.34);
    const fg = ctx.createRadialGradient(px, py, 0, px, py, rad);
    fg.addColorStop(0, `rgba(255,255,255,${alpha.toFixed(3)})`);
    fg.addColorStop(1, 'rgba(220,242,255,0)');
    ctx.fillStyle = fg;
    ctx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
  }

  // Secondary feathered Kelvin diverging V-arms & crisp sunlit leading crest lines
  const drawWakeArm = (sign: -1 | 1) => {
    for (let layer = 0; layer < 2; layer++) {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, layer === 0 ? 'rgba(232,240,247,0.86)' : 'rgba(214,232,244,0.40)');
      grad.addColorStop(0.45, layer === 0 ? 'rgba(216,232,244,0.44)' : 'rgba(196,222,240,0.18)');
      grad.addColorStop(1, 'rgba(185,216,236,0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = layer === 0 ? 9 : 26;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(w * 0.5 + sign * 38, 0);
      ctx.quadraticCurveTo(w * 0.5 + sign * 126, h * 0.38, w * 0.5 + sign * 238, h * 0.96);
      ctx.stroke();
    }

    // Crisp feathered foam teeth along outer Kelvin crest
    for (let i = 0; i < 160; i++) {
      const t = rand() * 0.88;
      const y = t * h;
      const qx = w * 0.5 + sign * (38 + (126 - 38) * 2 * t * (1 - t) + (238 - 38) * t * t);
      const r = 3 + rand() * 11;
      const a = (1 - t) * (0.28 + rand() * 0.4);
      const fg = ctx.createRadialGradient(qx, y, 0, qx, y, r);
      fg.addColorStop(0, `rgba(255,255,255,${a.toFixed(3)})`);
      fg.addColorStop(1, 'rgba(225,244,255,0)');
      ctx.fillStyle = fg;
      ctx.fillRect(qx - r, y - r, r * 2, r * 2);
    }
  };
  drawWakeArm(-1);
  drawWakeArm(1);

  return setupTex(c, renderer, true);
}

/** Soft circular steam / spray / cloud puff texture */
export function createSteamPuffTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(248,252,255,0.88)');
  grad.addColorStop(0.45, 'rgba(225,238,248,0.42)');
  grad.addColorStop(1, 'rgba(215,232,245,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return setupTex(c, renderer, true);
}

/** Procedural flight deck bump & roughness PBR maps (rough gritty asphalt vs slick tire streaks & catapult steel) */
export function createDeckReliefMaps(renderer: THREE.WebGLRenderer): {
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 1024;
  const bc = document.createElement('canvas');
  bc.width = w;
  bc.height = h;
  const bctx = bc.getContext('2d')!;

  const rc = document.createElement('canvas');
  rc.width = w;
  rc.height = h;
  const rctx = rc.getContext('2d')!;

  // Base non-skid height & matte roughness
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, w, h);
  rctx.fillStyle = '#E6E6E6';
  rctx.fillRect(0, 0, w, h);

  // Gritty asphalt micro-relief
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const v = 90 + Math.floor(Math.random() * 110);
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(x, y, 2, 2);
    const rv = 195 + Math.floor(Math.random() * 55);
    rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rctx.fillRect(x, y, 3, 3);
  }

  // Welded steel deck seam grooves
  bctx.strokeStyle = '#383838';
  bctx.lineWidth = 2;
  for (let y = 0; y < h; y += 32) {
    bctx.beginPath();
    bctx.moveTo(0, y);
    bctx.lineTo(w, y);
    bctx.stroke();
  }

  // Recessed catapult tracks (darker bump, much smoother glossy steel roughness!)
  const markTrack = (x1: number, y1: number, x2: number, y2: number) => {
    bctx.strokeStyle = '#242424';
    bctx.lineWidth = 10;
    bctx.beginPath();
    bctx.moveTo(x1, y1);
    bctx.lineTo(x2, y2);
    bctx.stroke();
    rctx.strokeStyle = '#525252';
    rctx.lineWidth = 10;
    rctx.beginPath();
    rctx.moveTo(x1, y1);
    rctx.lineTo(x2, y2);
    rctx.stroke();
  };
  markTrack(w * 0.34, 295, w * 0.34, 39);
  markTrack(w * 0.59, 320, w * 0.59, 39);

  // Glossy worn rubber tire touchdown streaks down angled strip
  rctx.save();
  rctx.translate(w * 0.28, h * 0.58);
  rctx.rotate(-0.19);
  rctx.fillStyle = '#8A8A8A';
  rctx.fillRect(-36, -310, 72, 640);
  rctx.restore();

  return {
    bumpMap: setupTex(bc, renderer, false),
    roughnessMap: setupTex(rc, renderer, false),
  };
}

/** Seamless multi-octave periodic ocean displacement heightmap for real GPU vertex displacement */
export function createOceanDisplacementTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const d = img.data;

  for (let y = 0; y < size; y++) {
    const ny = (y / size) * Math.PI * 2;
    for (let x = 0; x < size; x++) {
      const nx = (x / size) * Math.PI * 2;
      // Seamless periodic wave harmonics
      let h =
        Math.sin(nx * 2 + ny * 1) * 0.36 +
        Math.cos(nx * 1 - ny * 3) * 0.28 +
        Math.sin(nx * 4 + ny * 3) * 0.16 +
        Math.cos(nx * 5 - ny * 4) * 0.1 +
        Math.sin(nx * 7 + ny * 6) * 0.06;
      const v = Math.max(0, Math.min(255, Math.floor((h * 0.5 + 0.5) * 255)));
      const idx = (y * size + x) * 4;
      d[idx] = v;
      d[idx + 1] = v;
      d[idx + 2] = v;
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return setupTex(c, renderer, false, 7, 7);
}

/** Procedural 2D RG Flow Map pushing water organically backward & around moving fleet hulls */
export function createOceanFlowMap(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const d = img.data;

  for (let y = 0; y < size; y++) {
    const vy = (y / size) * 2 - 1;
    for (let x = 0; x < size; x++) {
      const vx = (x / size) * 2 - 1;
      // Flow drifts steadily astern (+Y) with curling eddies diverging smoothly around center hulls
      const dist = Math.hypot(vx * 1.4, vy * 0.85) + 0.08;
      const swirl = Math.exp(-dist * 2.2) * 0.6;
      const fx = Math.sin(vy * 6.0) * 0.12 + (vx / dist) * swirl * 0.55;
      const fy = 0.52 + Math.cos(vx * 5.0) * 0.14;
      const idx = (y * size + x) * 4;
      d[idx] = Math.max(0, Math.min(255, Math.floor((fx * 0.5 + 0.5) * 255)));
      d[idx + 1] = Math.max(0, Math.min(255, Math.floor((fy * 0.5 + 0.5) * 255)));
      d[idx + 2] = 128;
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return setupTex(c, renderer, false, 1, 1);
}

/** Perforated steel diamond safety-net alpha mask for carrier deck perimeter netting & catwalks */
export function createSafetyNetAlphaTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 4.2;
  const step = 16;
  for (let i = -size; i < size * 2; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i + size, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
  }

  // Crisp steel frame border top & bottom
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, size, 8);
  ctx.fillRect(0, size - 8, size, 8);

  return setupTex(c, renderer, false, 10, 1);
}

/** Crisp botanical frond/leaf alpha-mask cutout texture for distant island fractal trees */
export function createFoliageAlphaTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(64, 120);
  ctx.quadraticCurveTo(64, 80, 64, 8);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 6;
  ctx.stroke();

  for (let i = 0; i < 8; i++) {
    const t = i / 7;
    const py = 104 - t * 88;
    const span = 18 + Math.sin(t * Math.PI) * 34;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(64, py);
      ctx.quadraticCurveTo(64 + s * span * 0.65, py - 8, 64 + s * span, py + 6);
      ctx.quadraticCurveTo(64 + s * span * 0.45, py + 5, 64, py + 4);
      ctx.fill();
    }
  }
  return setupTex(c, renderer, false);
}

/** Low-visibility tactical naval fighter jet skin (TPS) with realistic weathered panel modulation, rivets & stencils */
export function createJetLiveryTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#9EAAB6';
  ctx.fillRect(0, 0, size, size);

  let s = 7717;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  // Authentic TPS (Tactical Paint Scheme) touch-up panel variation
  for (let y = 0; y < size; y += 64) {
    for (let x = 0; x < size; x += 64) {
      const shade = 148 + Math.floor(rand() * 24);
      ctx.fillStyle = `rgb(${shade},${shade + 8},${shade + 17})`;
      ctx.fillRect(x + 1, y + 1, 62, 62);
    }
  }

  // Subtle grime washes along access hatches
  for (let i = 0; i < 65; i++) {
    const gx = rand() * size;
    const gy = rand() * size;
    const gr = 14 + rand() * 34;
    const grad = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
    grad.addColorStop(0, 'rgba(38,48,58,0.16)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
  }

  // Crisp dark panel seams
  ctx.strokeStyle = 'rgba(36,46,58,0.42)';
  ctx.lineWidth = 2;
  for (let i = 0; i < size; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  // Subtle low-vis national star & bar insignia
  ctx.fillStyle = 'rgba(51,65,85,0.48)';
  ctx.fillRect(208, 238, 96, 20);
  ctx.beginPath();
  ctx.arc(256, 248, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(226,234,242,0.44)';
  ctx.beginPath();
  ctx.arc(256, 248, 10, 0, Math.PI * 2);
  ctx.fill();

  return setupTex(c, renderer, true);
}

/** Linear panel-seam bump map so sunlight catches subtle aircraft aluminum skin plates */
export function createJetBumpMap(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = '#3A3A3A';
  ctx.lineWidth = 2;
  for (let i = 0; i < size; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }
  return setupTex(c, renderer, false);
}

/** Authentic 32-Cell Mk 41 Vertical Launch System (VLS) armored deck hatch grid texture */
export function createVlsGridTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#36414E';
  ctx.fillRect(0, 0, size, size);

  const cols = 4;
  const rows = 8;
  const cw = size / cols;
  const ch = size / rows;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const x = col * cw + 3;
      const y = r * ch + 2;
      ctx.fillStyle = '#4B5766';
      ctx.fillRect(x, y, cw - 6, ch - 4);
      ctx.strokeStyle = '#1E2732';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, cw - 6, ch - 4);
      // Small red exhaust gas vent strip along edge
      ctx.fillStyle = '#991B1B';
      ctx.fillRect(x + 4, y + 3, cw - 14, 3);
      // Hatch latch detail
      ctx.fillStyle = '#94A3B8';
      ctx.fillRect(x + cw - 14, y + ch / 2 - 4, 4, 6);
    }
  }
  return setupTex(c, renderer, true);
}

/** Virginia-class attack submarine dark anechoic rubber tile hull texture */
export function createSubmarineHullTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1A2632';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 16) {
    for (let x = 0; x < size; x += 32) {
      const off = (y / 16) % 2 === 0 ? 0 : 16;
      const v = 22 + Math.floor(Math.random() * 14);
      ctx.fillStyle = `rgb(${v},${v + 10},${v + 20})`;
      ctx.fillRect((x + off) % size, y, 30, 14);
    }
  }
  return setupTex(c, renderer, true, 3, 2);
}

/**
 * Procedural Voronoi Steel Fracture & Stress-Cracked Armor Plate Maps (`F2 - F1` cell boundaries).
 * Generates coupled linear bumpMap, roughnessMap & scorched steel albedo tint for Carrier JBDs,
 * blast aprons, hull armor belts & turret shields so steel reads as real forged, weathered metal!
 */
export function createVoronoiSteelMaps(renderer: THREE.WebGLRenderer): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 256;
  const ac = document.createElement('canvas');
  ac.width = size;
  ac.height = size;
  const actx = ac.getContext('2d')!;
  const aImg = actx.createImageData(size, size);

  const bc = document.createElement('canvas');
  bc.width = size;
  bc.height = size;
  const bctx = bc.getContext('2d')!;
  const bImg = bctx.createImageData(size, size);

  const rc = document.createElement('canvas');
  rc.width = size;
  rc.height = size;
  const rctx = rc.getContext('2d')!;
  const rImg = rctx.createImageData(size, size);

  // Deterministic tiled 28 Voronoi armor fracture seed sites
  let s = 4243;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  const cellCount = 28;
  const sitesX = new Float32Array(cellCount);
  const sitesY = new Float32Array(cellCount);
  const cellTone = new Float32Array(cellCount);
  for (let i = 0; i < cellCount; i++) {
    sitesX[i] = rand();
    sitesY[i] = rand();
    cellTone[i] = 0.86 + rand() * 0.24;
  }

  for (let y = 0; y < size; y++) {
    const py = y / size;
    for (let x = 0; x < size; x++) {
      const px = x / size;
      let d1 = 999;
      let d2 = 999;
      let nearest = 0;

      for (let i = 0; i < cellCount; i++) {
        // Seamless toroidal distance wrapping
        let dx = Math.abs(px - sitesX[i]);
        let dy = Math.abs(py - sitesY[i]);
        if (dx > 0.5) dx = 1 - dx;
        if (dy > 0.5) dy = 1 - dy;
        const dist = Math.hypot(dx, dy);
        if (dist < d1) {
          d2 = d1;
          d1 = dist;
          nearest = i;
        } else if (dist < d2) {
          d2 = dist;
        }
      }

      // Voronoi edge distance: tight sharp steel fracture crevices & micro-chamfered shards
      const edge = d2 - d1;
      const crack = edge < 0.014 ? 0 : Math.min(1, (edge - 0.014) / 0.032);
      const chip = Math.min(1, edge / 0.055);
      const tone = cellTone[nearest];
      const idx = (y * size + x) * 4;

      // Albedo: weathered gunmetal slate with warm rust/soot darkening inside fracture lines
      const rust = (1 - chip) * 0.55;
      const baseR = (76 * tone + rust * 42) * (0.36 + 0.64 * crack);
      const baseG = (88 * tone + rust * 18) * (0.34 + 0.66 * crack);
      const baseB = (102 * tone - rust * 10) * (0.34 + 0.66 * crack);
      aImg.data[idx] = Math.max(0, Math.min(255, baseR));
      aImg.data[idx + 1] = Math.max(0, Math.min(255, baseG));
      aImg.data[idx + 2] = Math.max(0, Math.min(255, baseB));
      aImg.data[idx + 3] = 255;

      // Bump: deep crevices along Voronoi fracture edges, raised beveled steel shards
      const bv = Math.floor((0.1 + crack * 0.65 + chip * 0.25) * 255);
      bImg.data[idx] = bv;
      bImg.data[idx + 1] = bv;
      bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;

      // Roughness: matte oxide/soot inside cracks (0.88), burnished brushed steel on faces (0.28-0.42)
      const rv = Math.floor((0.88 - crack * 0.52 + (1 - tone) * 0.14) * 255);
      const rvClamp = Math.max(55, Math.min(242, rv));
      rImg.data[idx] = rvClamp;
      rImg.data[idx + 1] = rvClamp;
      rImg.data[idx + 2] = rvClamp;
      rImg.data[idx + 3] = 255;
    }
  }

  actx.putImageData(aImg, 0, 0);
  bctx.putImageData(bImg, 0, 0);
  rctx.putImageData(rImg, 0, 0);

  return {
    map: setupTex(ac, renderer, true, 2, 2),
    bumpMap: setupTex(bc, renderer, false, 2, 2),
    roughnessMap: setupTex(rc, renderer, false, 2, 2),
  };
}
