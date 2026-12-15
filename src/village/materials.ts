import * as THREE from 'three';

export interface VillageMaterials {
  grass: THREE.MeshStandardMaterial;
  grassBlades: THREE.MeshStandardMaterial;
  dirtPath: THREE.MeshStandardMaterial;
  cobbleStone: THREE.MeshStandardMaterial;
  darkStone: THREE.MeshStandardMaterial;
  plasterWall: THREE.MeshStandardMaterial;
  warmOchreWall: THREE.MeshStandardMaterial;
  timberDark: THREE.MeshStandardMaterial;
  timberWarm: THREE.MeshStandardMaterial;
  thatchRoof: THREE.MeshStandardMaterial;
  terracottaRoof: THREE.MeshStandardMaterial;
  slateRoof: THREE.MeshStandardMaterial;
  mossRoof: THREE.MeshStandardMaterial;
  windowGlow: THREE.MeshStandardMaterial;
  water: THREE.MeshStandardMaterial;
  streamBank: THREE.MeshStandardMaterial;
  sailCanvas: THREE.MeshStandardMaterial;
  pineFoliage: THREE.MeshStandardMaterial;
  broadleafFoliage: THREE.MeshStandardMaterial;
  trunk: THREE.MeshStandardMaterial;
  bushFoliage: THREE.MeshStandardMaterial;
  flowerPetal: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  skin: THREE.MeshStandardMaterial;
  walkerJacket: THREE.MeshStandardMaterial;
  walkerPants: THREE.MeshStandardMaterial;
  walkerBoots: THREE.MeshStandardMaterial;
  walkerHair: THREE.MeshStandardMaterial;
  horseCoat: THREE.MeshStandardMaterial;
  horseBayCoat: THREE.MeshStandardMaterial;
  horseWhiteCoat: THREE.MeshStandardMaterial;
  horseMane: THREE.MeshStandardMaterial;
  horseSaddle: THREE.MeshStandardMaterial;
  navyHull: THREE.MeshStandardMaterial;
  navyCrimson: THREE.MeshStandardMaterial;
  sheepWool: THREE.MeshStandardMaterial;
  deerCoat: THREE.MeshStandardMaterial;
  fishOrange: THREE.MeshStandardMaterial;
  fishGold: THREE.MeshStandardMaterial;
  fishSilver: THREE.MeshStandardMaterial;
  fireFlame: THREE.MeshStandardMaterial;
  castIron: THREE.MeshStandardMaterial;
  // Modern city materials (Afternoon - Valenport sunlit glass & limestone skyline)
  modernConcrete: THREE.MeshStandardMaterial;
  modernCharcoal: THREE.MeshStandardMaterial;
  modernGlass: THREE.MeshStandardMaterial;
  modernStriped: THREE.MeshStandardMaterial;
  modernAsphalt: THREE.MeshStandardMaterial;
  modernPoleGreen: THREE.MeshStandardMaterial;
  modernGoldTrim: THREE.MeshStandardMaterial;
  roadYellow: THREE.MeshStandardMaterial;
  modernWood: THREE.MeshStandardMaterial;
  modernCopper: THREE.MeshStandardMaterial;
  modernSteel: THREE.MeshStandardMaterial;
  carPaint: THREE.MeshStandardMaterial;
  // Futuristic Tokyo brutalist-zen town materials
  flutedBasalt: THREE.MeshStandardMaterial;
  brutalistSlate: THREE.MeshStandardMaterial;
  amberLedStrip: THREE.MeshStandardMaterial;
  amberGlass: THREE.MeshStandardMaterial;
  aerocraftHull: THREE.MeshStandardMaterial;
  aerocraftCanopy: THREE.MeshStandardMaterial;
  // Extra animals (Cows, Ducks, Birds)
  cowHide: THREE.MeshStandardMaterial;
  cowPatch: THREE.MeshStandardMaterial;
  duckBody: THREE.MeshStandardMaterial;
  duckHead: THREE.MeshStandardMaterial;
  duckBeak: THREE.MeshStandardMaterial;
  birdFeather: THREE.MeshStandardMaterial;
  // Dynamic sovereignty, pirate, and tribal battle materials
  townBannerPrimary: THREE.MeshStandardMaterial;
  townBannerAccent: THREE.MeshStandardMaterial;
  navySailAccent: THREE.MeshStandardMaterial;
  pirateHull: THREE.MeshStandardMaterial;
  pirateCrimson: THREE.MeshStandardMaterial;
  pirateSail: THREE.MeshStandardMaterial;
  pirateFlagMat: THREE.MeshStandardMaterial;
  tribeVanguardMat: THREE.MeshStandardMaterial;
  tribeVerdantMat: THREE.MeshStandardMaterial;
  tribeCobaltMat: THREE.MeshStandardMaterial;
  windTime: { value: number };
  textures: THREE.Texture[];
  materials: THREE.Material[];
}

function makeNoiseCanvasTexture(
  size: number,
  baseRgb: [number, number, number],
  variance: number,
  streakVertical = false,
  repeat = 1,
  maxAniso = 4,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const d = img.data;

  let seed = (baseRgb[0] * 73856093) ^ (baseRgb[1] * 19349663) ^ (baseRgb[2] * 83492791);
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let y = 0; y < size; y++) {
    const rowJitter = streakVertical ? (rand() - 0.5) * variance * 0.45 : 0;
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const n = (rand() - 0.5) * variance + rowJitter;
      d[idx] = Math.max(0, Math.min(255, Math.round(baseRgb[0] + n)));
      d[idx + 1] = Math.max(0, Math.min(255, Math.round(baseRgb[1] + n)));
      d[idx + 2] = Math.max(0, Math.min(255, Math.round(baseRgb[2] + n)));
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  if (streakVertical) {
    ctx.globalAlpha = 0.14;
    for (let i = 0; i < 40; i++) {
      const gx = rand() * size;
      ctx.fillStyle = rand() > 0.5 ? '#ffffff' : '#1b140d';
      ctx.fillRect(gx, 0, 1 + rand() * 2, size);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function makeMeadowTextures(maxAniso: number): {
  colorMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  ctx.fillStyle = '#6B992C';
  ctx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#787878';
  bCtx.fillRect(0, 0, size, size);

  let seed = 42197;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Multi-tone natural turf variation (sunlit clover, lush grass, mossy soil pockets)
  for (let i = 0; i < 160; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 16 + rand() * 54;
    const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
    const tone = rand();
    if (tone > 0.62) {
      grad.addColorStop(0, 'rgba(139, 186, 56, 0.34)');
    } else if (tone > 0.25) {
      grad.addColorStop(0, 'rgba(84, 130, 32, 0.28)');
    } else {
      grad.addColorStop(0, 'rgba(104, 118, 42, 0.22)'); // subtle earthy turf undertone
    }
    grad.addColorStop(1, 'rgba(107, 153, 44, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dense fine organic grass blade strokes + matching micro-bump height
  for (let i = 0; i < 5200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const h = 2.5 + rand() * 4.5;
    const tilt = (rand() - 0.5) * 2.2;
    const bright = rand();

    ctx.strokeStyle =
      bright > 0.65
        ? 'rgba(166, 212, 74, 0.36)'
        : bright > 0.3
          ? 'rgba(92, 142, 34, 0.34)'
          : 'rgba(62, 102, 22, 0.32)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + tilt, y - h);
    ctx.stroke();

    bCtx.strokeStyle = bright > 0.5 ? 'rgba(210, 210, 210, 0.35)' : 'rgba(60, 60, 60, 0.3)';
    bCtx.lineWidth = 1.1;
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.lineTo(x + tilt, y - h);
    bCtx.stroke();
  }

  const colorMap = new THREE.CanvasTexture(canvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.repeat.set(13, 13);
  colorMap.anisotropy = maxAniso;
  colorMap.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(13, 13);
  bumpMap.anisotropy = maxAniso;
  bumpMap.needsUpdate = true;

  return { colorMap, bumpMap };
}

function makeBarkTextures(maxAniso: number): {
  colorMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d')!;

  ctx.fillStyle = '#5B3D28';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#707070';
  bCtx.fillRect(0, 0, size, size);

  let seed = 91823;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Vertical bark furrows and weathered ridges
  for (let i = 0; i < 360; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const h = 16 + rand() * 52;
    const w = 1.5 + rand() * 3.5;
    const dark = rand() > 0.45;
    ctx.fillStyle = dark ? 'rgba(42, 26, 16, 0.55)' : 'rgba(132, 98, 68, 0.42)';
    ctx.fillRect(x, y, w, h);

    bCtx.fillStyle = dark ? 'rgba(30, 30, 30, 0.65)' : 'rgba(215, 215, 215, 0.55)';
    bCtx.fillRect(x, y, w, h);
  }

  // Subtle lichen/moss flecks
  for (let i = 0; i < 45; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.fillStyle = 'rgba(104, 134, 62, 0.25)';
    ctx.beginPath();
    ctx.arc(x, y, 2 + rand() * 5, 0, Math.PI * 2);
    ctx.fill();
  }

  const colorMap = new THREE.CanvasTexture(canvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.repeat.set(2, 3);
  colorMap.anisotropy = maxAniso;
  colorMap.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 3);
  bumpMap.anisotropy = maxAniso;
  bumpMap.needsUpdate = true;

  return { colorMap, bumpMap };
}

function makeFoliageTextures(
  isConifer: boolean,
  maxAniso: number,
): {
  colorMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d')!;

  // White/light neutral base so per-instance green color tinting stays faithful
  ctx.fillStyle = '#D8DFD0';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#787878';
  bCtx.fillRect(0, 0, size, size);

  let seed = isConifer ? 33491 : 66109;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  if (isConifer) {
    // Crisp layered pine needles
    for (let i = 0; i < 1800; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const ang = (rand() - 0.5) * 1.4;
      const len = 5 + rand() * 8;
      const bright = rand();

      ctx.strokeStyle =
        bright > 0.6
          ? 'rgba(255, 255, 255, 0.55)'
          : bright > 0.25
            ? 'rgba(170, 185, 160, 0.55)'
            : 'rgba(85, 105, 80, 0.58)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.sin(ang) * len, y + Math.cos(ang) * len);
      ctx.stroke();

      bCtx.strokeStyle = bright > 0.5 ? 'rgba(225,225,225,0.45)' : 'rgba(40,40,40,0.45)';
      bCtx.lineWidth = 1.5;
      bCtx.beginPath();
      bCtx.moveTo(x, y);
      bCtx.lineTo(x + Math.sin(ang) * len, y + Math.cos(ang) * len);
      bCtx.stroke();
    }
  } else {
    // Clustered dappled broadleaf foliage leaves
    for (let i = 0; i < 950; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const rx = 3.2 + rand() * 4.2;
      const ry = 2.0 + rand() * 2.5;
      const rot = rand() * Math.PI;
      const bright = rand();

      ctx.fillStyle =
        bright > 0.62
          ? 'rgba(255, 255, 255, 0.6)'
          : bright > 0.25
            ? 'rgba(195, 208, 185, 0.58)'
            : 'rgba(105, 125, 96, 0.56)';
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
      ctx.fill();

      bCtx.fillStyle = bright > 0.5 ? 'rgba(220,220,220,0.45)' : 'rgba(50,50,50,0.45)';
      bCtx.beginPath();
      bCtx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
      bCtx.fill();
    }
  }

  const colorMap = new THREE.CanvasTexture(canvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.repeat.set(2, 2);
  colorMap.anisotropy = maxAniso;
  colorMap.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);
  bumpMap.anisotropy = maxAniso;
  bumpMap.needsUpdate = true;

  return { colorMap, bumpMap };
}

function makeWaterTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#36A8E4';
  ctx.fillRect(0, 0, size, size);

  let seed = 88123;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < 65; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 14 + rand() * 34;
    ctx.fillStyle = rand() > 0.35 ? 'rgba(186, 236, 255, 0.38)' : 'rgba(28, 126, 189, 0.32)';
    ctx.beginPath();
    ctx.ellipse(x, y, w, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 1);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function makeCurtainWallTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Sunlit cobalt-cerulean sky reflection gradient across curtain-wall glass
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#5FAEE3');
  grad.addColorStop(0.5, '#3C88C4');
  grad.addColorStop(1, '#28649A');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle diagonal daylight cloud reflection sheen
  ctx.fillStyle = 'rgba(220, 242, 255, 0.22)';
  ctx.beginPath();
  ctx.moveTo(0, size * 0.25);
  ctx.lineTo(size * 0.72, 0);
  ctx.lineTo(size, 0);
  ctx.lineTo(0, size * 0.62);
  ctx.closePath();
  ctx.fill();

  // Horizontal aluminum floor spandrels
  for (let y = 0; y < size; y += 32) {
    ctx.fillStyle = 'rgba(22, 46, 72, 0.52)';
    ctx.fillRect(0, y, size, 5);
    ctx.fillStyle = 'rgba(205, 234, 255, 0.26)';
    ctx.fillRect(0, y + 5, size, 2);
  }
  // Vertical glass mullions
  for (let x = 0; x < size; x += 32) {
    ctx.fillStyle = 'rgba(26, 54, 84, 0.42)';
    ctx.fillRect(x, 0, 3, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function makeStripedTowerTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#333C48';
  ctx.fillRect(0, 0, size, size);

  // Crisp alternating cream-white spandrel fins & deep slate window ribbons
  for (let y = 0; y < size; y += 16) {
    ctx.fillStyle = '#EAE6DC';
    ctx.fillRect(0, y, size, 6);
    ctx.fillStyle = '#252E38';
    ctx.fillRect(0, y + 6, size, 7);
    ctx.fillStyle = '#5B7C99';
    ctx.fillRect(0, y + 13, size, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function makePirateFlagTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Weathered charcoal-black pirate ensign with crimson border stripe
  ctx.fillStyle = '#151519';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = '#9e1c24';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, size - 14, size - 14);

  // Crossed white bones / cutlasses
  ctx.strokeStyle = '#ece6d8';
  ctx.lineWidth = 16;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(56, 196);
  ctx.lineTo(200, 72);
  ctx.moveTo(200, 196);
  ctx.lineTo(56, 72);
  ctx.stroke();

  // Stylized skull cranium & jaw
  ctx.fillStyle = '#f3eee2';
  ctx.beginPath();
  ctx.arc(128, 108, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(102, 134, 52, 30);

  // Eye sockets & nose cavity
  ctx.fillStyle = '#151519';
  ctx.beginPath();
  ctx.arc(110, 110, 11, 0, Math.PI * 2);
  ctx.arc(146, 110, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(128, 122);
  ctx.lineTo(120, 136);
  ctx.lineTo(136, 136);
  ctx.closePath();
  ctx.fill();

  // Jaw teeth gaps
  ctx.fillRect(112, 148, 5, 16);
  ctx.fillRect(126, 148, 5, 16);
  ctx.fillRect(140, 148, 5, 16);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function applyWindSwayShader(
  material: THREE.MeshStandardMaterial,
  windTime: { value: number },
  strength: number,
  heightStart: number,
  key: string,
) {
  material.customProgramCacheKey = () => key;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windTime;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
      uniform float uWindTime;`,
    );
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      float swayWeight = max(0.0, position.y - ${heightStart.toFixed(2)});
      #ifdef USE_INSTANCING
        float phaseSeed = instanceMatrix[3][0] * 0.45 + instanceMatrix[3][2] * 0.35;
      #else
        float phaseSeed = 0.0;
      #endif
      float gust = sin(uWindTime * 1.9 + phaseSeed + position.x * 0.5) * 0.65
                 + cos(uWindTime * 1.15 + phaseSeed * 0.7) * 0.35;
      transformed.x += gust * swayWeight * ${strength.toFixed(4)};
      transformed.z += sin(uWindTime * 1.45 + phaseSeed * 1.1) * swayWeight * ${(strength * 0.55).toFixed(4)};`,
    );
  };
}

export function createVillageMaterials(maxAnisotropy: number): VillageMaterials {
  const aniso = Math.min(4, maxAnisotropy);
  const windTime = { value: 0 };

  const meadow = makeMeadowTextures(aniso);
  const bark = makeBarkTextures(aniso);
  const coniferFoliageTex = makeFoliageTextures(true, aniso);
  const broadleafTex = makeFoliageTextures(false, aniso);

  const woodTex = makeNoiseCanvasTexture(128, [120, 79, 48], 26, true, 1, aniso);
  const darkWoodTex = makeNoiseCanvasTexture(128, [86, 54, 34], 22, true, 1, aniso);
  const stoneTex = makeNoiseCanvasTexture(128, [145, 146, 138], 30, false, 1, aniso);
  const plasterTex = makeNoiseCanvasTexture(128, [238, 229, 210], 14, false, 1, aniso);
  const thatchTex = makeNoiseCanvasTexture(128, [196, 148, 70], 26, true, 2, aniso);
  const waterTex = makeWaterTexture(aniso);

  const grass = new THREE.MeshStandardMaterial({
    map: meadow.colorMap,
    bumpMap: meadow.bumpMap,
    bumpScale: 0.035,
    roughness: 0.92,
    metalness: 0.0,
  });

  const grassBlades = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.74,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  applyWindSwayShader(grassBlades, windTime, 0.24, 0.02, 'wind-grass-v1');

  const dirtPath = new THREE.MeshStandardMaterial({
    color: 0xa89268,
    roughness: 0.94,
    metalness: 0.0,
  });

  const cobbleStone = new THREE.MeshStandardMaterial({
    map: stoneTex,
    color: 0xbcb8ad,
    roughness: 0.86,
    metalness: 0.02,
  });

  const darkStone = new THREE.MeshStandardMaterial({
    map: stoneTex,
    color: 0x7b7e78,
    roughness: 0.85,
    metalness: 0.04,
  });

  const plasterWall = new THREE.MeshStandardMaterial({
    map: plasterTex,
    roughness: 0.88,
    metalness: 0.0,
  });

  const warmOchreWall = new THREE.MeshStandardMaterial({
    map: plasterTex,
    color: 0xedd5a8,
    roughness: 0.88,
    metalness: 0.0,
  });

  const timberDark = new THREE.MeshStandardMaterial({
    map: darkWoodTex,
    roughness: 0.72,
    metalness: 0.03,
  });

  const timberWarm = new THREE.MeshStandardMaterial({
    map: woodTex,
    roughness: 0.68,
    metalness: 0.03,
  });

  const thatchRoof = new THREE.MeshStandardMaterial({
    map: thatchTex,
    roughness: 0.9,
    metalness: 0.0,
  });

  const terracottaRoof = new THREE.MeshStandardMaterial({
    color: 0xb6593a,
    roughness: 0.62,
    metalness: 0.05,
  });

  const slateRoof = new THREE.MeshStandardMaterial({
    color: 0x4b5c6b,
    roughness: 0.56,
    metalness: 0.08,
  });

  const mossRoof = new THREE.MeshStandardMaterial({
    map: meadow.colorMap,
    bumpMap: meadow.bumpMap,
    bumpScale: 0.025,
    color: 0x709e33,
    roughness: 0.92,
    metalness: 0.0,
  });

  const windowGlow = new THREE.MeshStandardMaterial({
    color: 0xffd175,
    emissive: 0xffa733,
    emissiveIntensity: 1.45,
    roughness: 0.28,
    metalness: 0.05,
  });

  const water = new THREE.MeshStandardMaterial({
    map: waterTex,
    color: 0x4cc4ff,
    roughness: 0.14,
    metalness: 0.12,
    transparent: true,
    opacity: 0.82,
  });

  const streamBank = new THREE.MeshStandardMaterial({
    color: 0xbba474,
    roughness: 0.94,
    metalness: 0.0,
  });

  const sailCanvas = new THREE.MeshStandardMaterial({
    color: 0xf4ecd8,
    roughness: 0.82,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const pineFoliage = new THREE.MeshStandardMaterial({
    map: coniferFoliageTex.colorMap,
    bumpMap: coniferFoliageTex.bumpMap,
    bumpScale: 0.05,
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.82,
    metalness: 0.0,
  });
  applyWindSwayShader(pineFoliage, windTime, 0.028, 0.7, 'wind-pine-v1');

  const broadleafFoliage = new THREE.MeshStandardMaterial({
    map: broadleafTex.colorMap,
    bumpMap: broadleafTex.bumpMap,
    bumpScale: 0.055,
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.78,
    metalness: 0.0,
  });
  applyWindSwayShader(broadleafFoliage, windTime, 0.032, 0.9, 'wind-broad-v1');

  const trunk = new THREE.MeshStandardMaterial({
    map: bark.colorMap,
    bumpMap: bark.bumpMap,
    bumpScale: 0.06,
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0.0,
  });

  const bushFoliage = new THREE.MeshStandardMaterial({
    map: broadleafTex.colorMap,
    bumpMap: broadleafTex.bumpMap,
    bumpScale: 0.04,
    color: 0xffffff,
    roughness: 0.84,
    metalness: 0.0,
  });
  applyWindSwayShader(bushFoliage, windTime, 0.045, 0.08, 'wind-bush-v1');

  const flowerPetal = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.62,
    metalness: 0.0,
  });

  const brass = new THREE.MeshStandardMaterial({
    color: 0xd4a446,
    roughness: 0.3,
    metalness: 0.82,
  });

  const skin = new THREE.MeshStandardMaterial({
    color: 0xe6b48a,
    roughness: 0.65,
    metalness: 0.0,
  });

  const walkerJacket = new THREE.MeshStandardMaterial({
    color: 0x2f5a40,
    roughness: 0.74,
    metalness: 0.04,
  });

  const walkerPants = new THREE.MeshStandardMaterial({
    color: 0x3a4352,
    roughness: 0.8,
    metalness: 0.02,
  });

  const walkerBoots = new THREE.MeshStandardMaterial({
    color: 0x452b1a,
    roughness: 0.55,
    metalness: 0.08,
  });

  const walkerHair = new THREE.MeshStandardMaterial({
    color: 0x2a1c14,
    roughness: 0.82,
    metalness: 0.0,
  });

  const horseCoat = new THREE.MeshStandardMaterial({
    color: 0x8b4a2b,
    roughness: 0.62,
    metalness: 0.04,
  });

  const horseBayCoat = new THREE.MeshStandardMaterial({
    color: 0x4b2a19,
    roughness: 0.58,
    metalness: 0.04,
  });

  const horseWhiteCoat = new THREE.MeshStandardMaterial({
    color: 0xe7e2d8,
    roughness: 0.64,
    metalness: 0.03,
  });

  const horseMane = new THREE.MeshStandardMaterial({
    color: 0x26170f,
    roughness: 0.84,
    metalness: 0.0,
  });

  const horseSaddle = new THREE.MeshStandardMaterial({
    color: 0x5c3318,
    roughness: 0.56,
    metalness: 0.06,
  });

  const navyHull = new THREE.MeshStandardMaterial({
    map: darkWoodTex,
    color: 0x2c4259,
    roughness: 0.62,
    metalness: 0.14,
  });

  const navyCrimson = new THREE.MeshStandardMaterial({
    color: 0x9b2424,
    roughness: 0.54,
    metalness: 0.08,
  });

  const sheepWool = new THREE.MeshStandardMaterial({
    color: 0xf4efe4,
    roughness: 0.94,
    metalness: 0.0,
  });

  const deerCoat = new THREE.MeshStandardMaterial({
    color: 0xb07543,
    roughness: 0.72,
    metalness: 0.02,
  });

  const fishOrange = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    roughness: 0.25,
    metalness: 0.25,
  });

  const fishGold = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.24,
    metalness: 0.3,
  });

  const fishSilver = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.2,
    metalness: 0.45,
  });

  const fireFlame = new THREE.MeshStandardMaterial({
    color: 0xffb347,
    emissive: 0xff5a14,
    emissiveIntensity: 2.2,
    roughness: 0.3,
    metalness: 0.0,
  });

  const castIron = new THREE.MeshStandardMaterial({
    color: 0x26292e,
    roughness: 0.44,
    metalness: 0.68,
  });

  // Modern city materials (Afternoon - Valenport sunlit glass & limestone skyline)
  const curtainWallTex = makeCurtainWallTexture(aniso);
  const stripedFacadeTex = makeStripedTowerTexture(aniso);

  const modernConcrete = new THREE.MeshStandardMaterial({
    color: 0xedeae2,
    roughness: 0.66,
    metalness: 0.04,
  });

  const modernCharcoal = new THREE.MeshStandardMaterial({
    color: 0x2b343e,
    roughness: 0.44,
    metalness: 0.32,
  });

  const modernGlass = new THREE.MeshStandardMaterial({
    map: curtainWallTex,
    color: 0xffffff,
    emissive: 0x0c4a6e,
    emissiveIntensity: 0.2,
    roughness: 0.14,
    metalness: 0.62,
  });

  const modernStriped = new THREE.MeshStandardMaterial({
    map: stripedFacadeTex,
    color: 0xffffff,
    roughness: 0.46,
    metalness: 0.24,
  });

  const modernAsphalt = new THREE.MeshStandardMaterial({
    color: 0x5c6670,
    roughness: 0.88,
    metalness: 0.02,
  });

  const modernPoleGreen = new THREE.MeshStandardMaterial({
    color: 0x1e4031,
    roughness: 0.36,
    metalness: 0.56,
  });

  const modernGoldTrim = new THREE.MeshStandardMaterial({
    color: 0xe2a92a,
    roughness: 0.32,
    metalness: 0.42,
  });

  const roadYellow = new THREE.MeshStandardMaterial({
    color: 0xe6c44d,
    roughness: 0.78,
    metalness: 0.0,
  });

  const modernWood = new THREE.MeshStandardMaterial({
    color: 0xb97a4b,
    roughness: 0.58,
    metalness: 0.03,
  });

  const modernCopper = new THREE.MeshStandardMaterial({
    color: 0xc97b42,
    roughness: 0.32,
    metalness: 0.72,
  });

  const modernSteel = new THREE.MeshStandardMaterial({
    color: 0x9aa6b5,
    roughness: 0.28,
    metalness: 0.78,
  });

  const carPaint = new THREE.MeshStandardMaterial({
    color: 0xeaf0f6,
    roughness: 0.18,
    metalness: 0.64,
  });

  // Futuristic Tokyo brutalist-zen town materials (vertical fluted basalt, amber glass & titanium craft)
  const flutedTex = makeNoiseCanvasTexture(128, [64, 71, 78], 16, true, 3, aniso);
  const flutedBasalt = new THREE.MeshStandardMaterial({
    map: flutedTex,
    color: 0x5c646c,
    roughness: 0.72,
    metalness: 0.16,
  });

  const brutalistSlate = new THREE.MeshStandardMaterial({
    color: 0x252b31,
    roughness: 0.56,
    metalness: 0.28,
  });

  const amberLedStrip = new THREE.MeshStandardMaterial({
    color: 0xffe8bd,
    emissive: 0xffba5c,
    emissiveIntensity: 1.95,
    roughness: 0.2,
    metalness: 0.1,
  });

  const amberGlass = new THREE.MeshStandardMaterial({
    color: 0x523924,
    emissive: 0xd9862e,
    emissiveIntensity: 0.92,
    roughness: 0.14,
    metalness: 0.64,
  });

  const aerocraftHull = new THREE.MeshStandardMaterial({
    color: 0xdde3eb,
    roughness: 0.16,
    metalness: 0.88,
  });

  const aerocraftCanopy = new THREE.MeshStandardMaterial({
    color: 0x1a222b,
    roughness: 0.08,
    metalness: 0.92,
  });

  // Extra animal materials
  const cowHide = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.84,
    metalness: 0.0,
  });

  const cowPatch = new THREE.MeshStandardMaterial({
    color: 0x3b271b,
    roughness: 0.85,
    metalness: 0.0,
  });

  const duckBody = new THREE.MeshStandardMaterial({
    color: 0xf7f3e3,
    roughness: 0.78,
    metalness: 0.0,
  });

  const duckHead = new THREE.MeshStandardMaterial({
    color: 0x166534,
    roughness: 0.52,
    metalness: 0.08,
  });

  const duckBeak = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.45,
    metalness: 0.04,
  });

  const birdFeather = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.55,
    metalness: 0.05,
  });

  // Dynamic sovereignty, pirate, and tribal battle materials
  const pirateFlagTex = makePirateFlagTexture(aniso);

  const townBannerPrimary = new THREE.MeshStandardMaterial({
    color: 0x9b2424,
    roughness: 0.55,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });

  const townBannerAccent = new THREE.MeshStandardMaterial({
    color: 0xd4a446,
    roughness: 0.42,
    metalness: 0.35,
    side: THREE.DoubleSide,
  });

  const navySailAccent = new THREE.MeshStandardMaterial({
    color: 0x9b2424,
    roughness: 0.56,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });

  const pirateHull = new THREE.MeshStandardMaterial({
    map: darkWoodTex,
    color: 0x1b191d,
    roughness: 0.68,
    metalness: 0.14,
  });

  const pirateCrimson = new THREE.MeshStandardMaterial({
    color: 0x9e1c24,
    roughness: 0.58,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });

  const pirateSail = new THREE.MeshStandardMaterial({
    color: 0x1f1e24,
    roughness: 0.85,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });

  const pirateFlagMat = new THREE.MeshStandardMaterial({
    map: pirateFlagTex,
    color: 0xffffff,
    roughness: 0.68,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });

  const tribeVanguardMat = new THREE.MeshStandardMaterial({
    color: 0x9b2424,
    roughness: 0.58,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });

  const tribeVerdantMat = new THREE.MeshStandardMaterial({
    color: 0x1f6e43,
    roughness: 0.58,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });

  const tribeCobaltMat = new THREE.MeshStandardMaterial({
    color: 0x1e4d8c,
    roughness: 0.58,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });

  const textures = [
    meadow.colorMap,
    meadow.bumpMap,
    bark.colorMap,
    bark.bumpMap,
    coniferFoliageTex.colorMap,
    coniferFoliageTex.bumpMap,
    broadleafTex.colorMap,
    broadleafTex.bumpMap,
    woodTex,
    darkWoodTex,
    stoneTex,
    plasterTex,
    thatchTex,
    waterTex,
    flutedTex,
    curtainWallTex,
    stripedFacadeTex,
    pirateFlagTex,
  ];

  const materials = [
    grass,
    grassBlades,
    dirtPath,
    cobbleStone,
    darkStone,
    plasterWall,
    warmOchreWall,
    timberDark,
    timberWarm,
    thatchRoof,
    terracottaRoof,
    slateRoof,
    mossRoof,
    windowGlow,
    water,
    streamBank,
    sailCanvas,
    pineFoliage,
    broadleafFoliage,
    trunk,
    bushFoliage,
    flowerPetal,
    brass,
    skin,
    walkerJacket,
    walkerPants,
    walkerBoots,
    walkerHair,
    horseCoat,
    horseBayCoat,
    horseWhiteCoat,
    horseMane,
    horseSaddle,
    navyHull,
    navyCrimson,
    sheepWool,
    deerCoat,
    fishOrange,
    fishGold,
    fishSilver,
    fireFlame,
    castIron,
    modernConcrete,
    modernCharcoal,
    modernGlass,
    modernStriped,
    modernAsphalt,
    modernPoleGreen,
    modernGoldTrim,
    roadYellow,
    modernWood,
    modernCopper,
    modernSteel,
    carPaint,
    flutedBasalt,
    brutalistSlate,
    amberLedStrip,
    amberGlass,
    aerocraftHull,
    aerocraftCanopy,
    cowHide,
    cowPatch,
    duckBody,
    duckHead,
    duckBeak,
    birdFeather,
    townBannerPrimary,
    townBannerAccent,
    navySailAccent,
    pirateHull,
    pirateCrimson,
    pirateSail,
    pirateFlagMat,
    tribeVanguardMat,
    tribeVerdantMat,
    tribeCobaltMat,
  ];

  return {
    grass,
    grassBlades,
    dirtPath,
    cobbleStone,
    darkStone,
    plasterWall,
    warmOchreWall,
    timberDark,
    timberWarm,
    thatchRoof,
    terracottaRoof,
    slateRoof,
    mossRoof,
    windowGlow,
    water,
    streamBank,
    sailCanvas,
    pineFoliage,
    broadleafFoliage,
    trunk,
    bushFoliage,
    flowerPetal,
    brass,
    skin,
    walkerJacket,
    walkerPants,
    walkerBoots,
    walkerHair,
    horseCoat,
    horseBayCoat,
    horseWhiteCoat,
    horseMane,
    horseSaddle,
    navyHull,
    navyCrimson,
    sheepWool,
    deerCoat,
    fishOrange,
    fishGold,
    fishSilver,
    fireFlame,
    castIron,
    modernConcrete,
    modernCharcoal,
    modernGlass,
    modernStriped,
    modernAsphalt,
    modernPoleGreen,
    modernGoldTrim,
    roadYellow,
    modernWood,
    modernCopper,
    modernSteel,
    carPaint,
    flutedBasalt,
    brutalistSlate,
    amberLedStrip,
    amberGlass,
    aerocraftHull,
    aerocraftCanopy,
    cowHide,
    cowPatch,
    duckBody,
    duckHead,
    duckBeak,
    birdFeather,
    townBannerPrimary,
    townBannerAccent,
    navySailAccent,
    pirateHull,
    pirateCrimson,
    pirateSail,
    pirateFlagMat,
    tribeVanguardMat,
    tribeVerdantMat,
    tribeCobaltMat,
    windTime,
    textures,
    materials,
  };
}
