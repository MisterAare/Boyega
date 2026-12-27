import * as THREE from 'three';
import type { FlightHudSnapshot, FpvMode } from '../data/fleetData';

export interface CockpitCabinsRig {
  root: THREE.Group;
  jetCabin: THREE.Group;
  heloCabin: THREE.Group;
  bridgeCabin: THREE.Group;
  setActiveMode: (mode: FpvMode) => void;
  update: (mode: FpvMode, hud: FlightHudSnapshot, elapsed: number, dt: number, entryPulse?: number) => void;
  dispose: () => void;
}

const DEG2RAD = Math.PI / 180;

/** Lower-Center F/A-18 Full-Color Moving-Map MPCD (between pilot's knees) */
function drawJetMpcd(ctx: CanvasRenderingContext2D, hud: FlightHudSnapshot, t: number) {
  const S = 256;
  // Bright blue-teal nautical tactical chart base (stands out warmly like the real Hornet MPCD)
  ctx.fillStyle = '#0c3554';
  ctx.fillRect(0, 0, S, S);
  ctx.strokeStyle = 'rgba(125,211,252,0.22)';
  ctx.lineWidth = 1;
  for (let i = 32; i < S; i += 32) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, S); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(S, i); ctx.stroke();
  }

  // Range compass circle
  const cx = 128;
  const cy = 136;
  const r = 82;
  ctx.strokeStyle = 'rgba(226,232,240,0.45)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([4, 4]);
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.52, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);

  // Green coastal shoal / waypoint track overlay
  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy + 54);
  ctx.lineTo(cx, cy - 72);
  ctx.lineTo(cx + 34, cy - 102);
  ctx.stroke();

  // Bright amber own-ship chevron & white fleet carrier icon
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 11);
  ctx.lineTo(cx + 8, cy + 9);
  ctx.lineTo(cx, cy + 4);
  ctx.lineTo(cx - 8, cy + 9);
  ctx.closePath();
  ctx.fill();

  const shiftY = (t * 6) % 28;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(cx - 5, cy + 28 + shiftY * 0.25, 10, 18);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(cx + 28, cy + 16, 6, 6);
  ctx.fillRect(cx - 34, cy + 10, 6, 6);

  // Subtle dark border + top status bar
  ctx.fillStyle = 'rgba(2,12,24,0.72)';
  ctx.fillRect(0, 0, S, 26);
  ctx.font = '700 11px ui-monospace, monospace';
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'left';
  ctx.fillText('HSI · MAP', 12, 17);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#fde047';
  ctx.fillText(`CRS ${String(Math.round(hud.headingDeg) % 360).padStart(3, '0')}°`, S - 12, 17);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, S - 6, S - 6);
}

function makeStaticPanelTexture(
  renderer: THREE.WebGLRenderer,
  kind: 'jet' | 'helo' | 'bridge',
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  // Matte dark composite panel base
  ctx.fillStyle = kind === 'bridge' ? '#1c242d' : '#14181e';
  ctx.fillRect(0, 0, 512, 256);

  // Subtle brushed / anodized grain lines
  ctx.strokeStyle = 'rgba(255,255,255,0.03)';
  ctx.lineWidth = 1;
  for (let y = 0; y < 256; y += 8) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Panel seam dividers
  ctx.strokeStyle = 'rgba(0,0,0,0.65)';
  ctx.lineWidth = 2;
  for (const x of [128, 256, 384]) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  ctx.strokeRect(4, 4, 504, 248);

  // Crisp rows of backlit switches, breaker caps, warning annunciators & rotary dials
  const labelColor =
    kind === 'jet' ? '#7dd3fc' : kind === 'helo' ? '#99f6e4' : '#cbd5e1';
  const accent =
    kind === 'jet' ? '#34f5a8' : kind === 'helo' ? '#5eead4' : '#38bdf8';

  const titles =
    kind === 'jet'
      ? ['MASTER ARM', 'FCS / TRIM', 'FUEL / ENG', 'CMDS / RWR']
      : kind === 'helo'
        ? ['DC BUS / CB', 'ROTOR BRK', 'AFCS / SAS', 'COM / TACAN']
        : ['PROPULSION', 'STEERING', 'NAV / AIS', 'FLIGHT OPS'];

  ctx.font = '700 10px ui-monospace, SFMono-Regular, monospace';
  ctx.textAlign = 'center';

  for (let col = 0; col < 4; col++) {
    const ox = col * 128;
    ctx.fillStyle = labelColor;
    ctx.fillText(titles[col], ox + 64, 22);

    // Thin underline bar
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.55;
    ctx.fillRect(ox + 16, 28, 96, 1.5);
    ctx.globalAlpha = 1;

    // Matrix of backlit pushbuttons / circuit breakers
    for (let r = 0; r < 4; r++) {
      for (let b = 0; b < 4; b++) {
        const bx = ox + 16 + b * 25;
        const by = 42 + r * 30;
        ctx.fillStyle = '#262d36';
        ctx.fillRect(bx, by, 18, 16);
        ctx.strokeStyle = 'rgba(255,255,255,0.16)';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx, by, 18, 16);

        // Status LED indicator inside button
        const lit = (col + r * 3 + b) % 5 === 0;
        const warn = kind !== 'bridge' && col === 0 && r === 0 && b === 0;
        ctx.fillStyle = warn
          ? '#f59e0b'
          : lit
            ? accent
            : 'rgba(148,163,184,0.28)';
        ctx.fillRect(bx + 3, by + 3, 12, 4);
      }
    }

    // Bottom pair of rotary encoder knobs with tick rings
    for (const kx of [ox + 38, ox + 90]) {
      const ky = 204;
      ctx.strokeStyle = 'rgba(203,213,225,0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(kx, ky, 22, Math.PI * 0.75, Math.PI * 2.25);
      ctx.stroke();

      ctx.fillStyle = '#0f1318';
      ctx.beginPath();
      ctx.arc(kx, ky, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(kx, ky);
      const a = Math.PI * 1.1 + col * 0.6;
      ctx.lineTo(kx + Math.cos(a) * 12, ky + Math.sin(a) * 12);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  return tex;
}

function makeDynamicScreen(
  width = 512,
  height = 256,
  _renderer?: THREE.WebGLRenderer,
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; tex: THREE.CanvasTexture } {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return { canvas, ctx, tex };
}

/** Crisp white-labeled overhead helicopter breaker & toggle switch texture */
function makeHeloOverheadTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#12151a';
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = 'rgba(226,232,240,0.22)';
  ctx.lineWidth = 2;
  ctx.strokeRect(4, 4, 504, 184);

  const cols = ['MASTER 1', 'ENG / FADEC', 'LIGHTING', 'HYD / SAS', 'AVIONICS', 'MASTER 2'];
  ctx.textAlign = 'center';
  cols.forEach((lbl, i) => {
    const ox = i * 84 + 4;
    ctx.strokeStyle = 'rgba(203,213,225,0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(ox + 2, 10, 80, 172);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 8.5px ui-monospace, monospace';
    ctx.fillText(lbl, ox + 42, 24);
    for (let r = 0; r < 5; r++) {
      for (let b = 0; b < 3; b++) {
        const bx = ox + 16 + b * 24;
        const by = 40 + r * 28;
        const isWarn = (i === 1 && r === 0 && b === 1) || (i === 4 && r === 1 && b === 0);
        // Tiny breaker cap or toggle collar
        ctx.fillStyle = isWarn ? '#dc2626' : '#0b0e12';
        ctx.beginPath(); ctx.arc(bx, by, 7, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1.1; ctx.stroke();
        ctx.fillStyle = (r + b + i) % 3 === 0 ? '#cbd5e1' : '#475569';
        ctx.beginPath(); ctx.arc(bx, by - 1, 2.8, 0, Math.PI * 2); ctx.fill();
      }
    }
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  return tex;
}

/** Narrow center helicopter radio/FMS pedestal texture packed with backlit keys & dials */
function makeHeloPedestalTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#13161b';
  ctx.fillRect(0, 0, 256, 512);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, 248, 504);

  // Horizontal avionics unit dividers
  const bays = [
    { y: 12, h: 66, lbl: 'WARN / CAUT' },
    { y: 84, h: 96, lbl: 'COM 1 / VHF' },
    { y: 186, h: 108, lbl: 'FMS / NAV' },
    { y: 300, h: 98, lbl: 'AFCS / TRIM' },
    { y: 404, h: 92, lbl: 'XPDR / IFF' },
  ];
  ctx.textAlign = 'left';
  for (const bay of bays) {
    ctx.strokeStyle = 'rgba(203,213,225,0.28)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(12, bay.y, 232, bay.h);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '700 9px ui-monospace, monospace';
    ctx.fillText(bay.lbl, 20, bay.y + 14);
  }

  // Green/amber mini display windows in COM & FMS bays
  ctx.fillStyle = '#041a10';
  ctx.fillRect(20, 108, 128, 28);
  ctx.fillRect(20, 208, 146, 36);
  ctx.fillRect(20, 428, 110, 24);
  ctx.fillStyle = '#4ade80';
  ctx.font = '700 12px ui-monospace, monospace';
  ctx.fillText('121.50  STBY', 26, 126);
  ctx.fillText('CVN78  TAC 44', 26, 230);
  ctx.fillStyle = '#fbbf24';
  ctx.fillText('SQK 4210', 26, 444);

  // Bright red/white switch & key matrix
  for (let r = 0; r < 2; r++) {
    for (let k = 0; k < 6; k++) {
      ctx.fillStyle = k === 0 && r === 0 ? '#ef4444' : (r + k) % 3 === 0 ? '#22c55e' : '#334155';
      ctx.fillRect(22 + k * 34, 34 + r * 18, 24, 11);
    }
  }
  for (let r = 0; r < 3; r++) {
    for (let k = 0; k < 6; k++) {
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(22 + k * 24, 250 + r * 13, 18, 9);
      ctx.strokeStyle = 'rgba(226,232,240,0.28)';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(22 + k * 24, 250 + r * 13, 18, 9);
    }
  }
  // Dual rotary knobs on starboard side of bays
  for (const ky of [122, 158, 226, 342, 442]) {
    for (const kx of [186, 220]) {
      ctx.fillStyle = '#090c10';
      ctx.beginPath(); ctx.arc(kx, ky, 11, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath(); ctx.arc(kx + 4, ky - 4, 2, 0, Math.PI * 2); ctx.fill();
    }
  }
  // White/amber guard caps in AFCS bay
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i === 0 ? '#f8fafc' : i === 2 ? '#f59e0b' : '#64748b';
    ctx.fillRect(24 + i * 32, 330, 22, 26);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(28 + i * 32, 338, 14, 10);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  return tex;
}

/** Backlit F-16 style Integrated Control Panel (ICP) keypad + green DED readout texture */
function makeIcpPanelTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#11151b';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#2b3440';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 248);

  // Top narrow green DED (Data Entry Display) window
  ctx.fillStyle = '#04120c';
  ctx.fillRect(20, 16, 216, 36);
  ctx.strokeStyle = '#22c55e';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(20, 16, 216, 36);
  ctx.font = '700 13px ui-monospace, SFMono-Regular, monospace';
  ctx.fillStyle = '#4ade80';
  ctx.textAlign = 'left';
  ctx.fillText('A-A   NAV   STPT 03', 28, 34);
  ctx.font = '700 10px ui-monospace, SFMono-Regular, monospace';
  ctx.fillStyle = '#86efac';
  ctx.fillText('MAN 365  T-14:02', 28, 47);

  // Top row quick-mode backlit buttons (COM1 / COM2 / IFF / LIST)
  const topLabels = ['C1', 'C2', 'IFF', 'LST', 'A-A', 'A-G'];
  ctx.textAlign = 'center';
  ctx.font = '700 9px ui-monospace, SFMono-Regular, monospace';
  for (let i = 0; i < 6; i++) {
    const bx = 18 + i * 37;
    const by = 64;
    ctx.fillStyle = i === 4 ? '#153a2a' : '#20262f';
    ctx.fillRect(bx, by, 31, 22);
    ctx.strokeStyle = i === 4 ? '#34f5a8' : 'rgba(203,213,225,0.28)';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx, by, 31, 22);
    ctx.fillStyle = i === 4 ? '#6ee7b7' : '#cbd5e1';
    ctx.fillText(topLabels[i], bx + 15.5, by + 14);
  }

  // Dense iconic 4x4 numeric/tactical keypad matrix + side rocker switches
  const keys = [
    ['1', '2', '3', 'RCL'],
    ['4', '5', '6', 'ENTR'],
    ['7', '8', '9', 'WX'],
    ['CLR', '0', 'MRK', 'SYM'],
  ];
  for (let r = 0; r < 4; r++) {
    for (let k = 0; k < 4; k++) {
      const bx = 42 + k * 46;
      const by = 98 + r * 32;
      const isEnter = keys[r][k] === 'ENTR';
      ctx.fillStyle = isEnter ? '#1c2c24' : '#232932';
      ctx.fillRect(bx, by, 38, 25);
      ctx.strokeStyle = isEnter ? '#4ade80' : 'rgba(226,232,240,0.26)';
      ctx.strokeRect(bx, by, 38, 25);
      ctx.fillStyle = isEnter ? '#86efac' : '#e2e8f0';
      ctx.font = '700 10px ui-monospace, SFMono-Regular, monospace';
      ctx.fillText(keys[r][k], bx + 19, by + 16);
    }
  }

  // Left vertical DCS/gain wheel ticks
  ctx.fillStyle = '#090c10';
  ctx.fillRect(14, 102, 18, 114);
  ctx.strokeStyle = '#64748b';
  for (let y = 110; y < 210; y += 10) {
    ctx.beginPath();
    ctx.moveTo(17, y);
    ctx.lineTo(29, y);
    ctx.stroke();
  }

  // Bottom master caution / gear / flare LED indicator bar
  const leds: [string, string][] = [
    ['CAUT', '#f59e0b'],
    ['ALT', '#22c55e'],
    ['FLIR', '#38bdf8'],
    ['CHAF', '#e2e8f0'],
  ];
  leds.forEach(([lbl, col], i) => {
    const lx = 24 + i * 54;
    ctx.fillStyle = col;
    ctx.globalAlpha = i === 0 ? 0.92 : 0.72;
    ctx.fillRect(lx, 230, 44, 6);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 7.5px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText(lbl, lx + 22, 245);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  return tex;
}

/** High-contrast black-and-yellow hazard stripe texture for ejection pull loop */
function makeEjectionStripeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = '#111827';
  for (let i = -64; i < 128; i += 16) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 8, 0);
    ctx.lineTo(i - 24, 64);
    ctx.lineTo(i - 32, 64);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Square Left MFD: Live Tactical A/A Radar & Strike Group Contacts */
function drawJetLeftMfd(ctx: CanvasRenderingContext2D, hud: FlightHudSnapshot, t: number) {
  const S = 256;
  ctx.fillStyle = '#040a0e';
  ctx.fillRect(0, 0, S, S);
  ctx.strokeStyle = '#1e3a4c';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, S - 8, S - 8);

  // OSB bezel tick buttons
  ctx.fillStyle = '#334155';
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(36 + i * 44, 2, 16, 5);
    ctx.fillRect(36 + i * 44, S - 7, 16, 5);
    ctx.fillRect(2, 36 + i * 44, 5, 16);
    ctx.fillRect(S - 7, 36 + i * 44, 5, 16);
  }

  const cx = S / 2;
  const cy = S / 2 + 6;
  const r = 82;
  ctx.strokeStyle = 'rgba(52,245,168,0.32)';
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.62, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.28, 0, Math.PI * 2); ctx.stroke();

  ctx.strokeStyle = 'rgba(56,189,248,0.18)';
  ctx.beginPath();
  ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy);
  ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy + r);
  ctx.stroke();

  const sw = (t * 2.2) % (Math.PI * 2);
  ctx.strokeStyle = '#34f5a8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.sin(sw) * r, cy - Math.cos(sw) * r);
  ctx.stroke();

  // Friendly strike group blips
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(cx - 4, cy - 5, 8, 10);
  ctx.fillStyle = '#4ade80';
  ctx.fillRect(cx + 30, cy - 28, 6, 6);
  ctx.fillRect(cx - 40, cy - 16, 6, 6);
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(cx + 22, cy + 28, 5, 5);

  ctx.font = '700 11px ui-monospace, monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#34f5a8';
  ctx.fillText('FCR · A/A', 16, 26);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#7dd3fc';
  ctx.fillText(`HDG ${String(Math.round(hud.headingDeg) % 360).padStart(3, '0')}`, S - 16, 26);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('40NM', 16, S - 16);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#4ade80';
  ctx.fillText('LINK 16', S - 16, S - 16);
}

/** Square Right MFD: Live Synthetic ADI + Engine RPM / Fuel */
function drawJetRightMfd(ctx: CanvasRenderingContext2D, hud: FlightHudSnapshot, t: number) {
  const S = 256;
  ctx.fillStyle = '#040a0e';
  ctx.fillRect(0, 0, S, S);
  ctx.strokeStyle = '#1e3a4c';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, S - 8, S - 8);

  // Upper synthetic horizon ADI
  const ax = 128;
  const ay = 98;
  ctx.save();
  ctx.beginPath();
  ctx.rect(24, 24, 208, 138);
  ctx.clip();
  ctx.translate(ax, ay);
  ctx.rotate(-hud.rollDeg * DEG2RAD);
  const pitchShift = Math.max(-42, Math.min(42, hud.pitchDeg * 1.9));
  ctx.fillStyle = '#0b4f78';
  ctx.fillRect(-160, -140 + pitchShift, 320, 140);
  ctx.fillStyle = '#1c2834';
  ctx.fillRect(-160, pitchShift, 320, 140);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-130, pitchShift); ctx.lineTo(130, pitchShift); ctx.stroke();
  ctx.strokeStyle = 'rgba(248,250,252,0.6)';
  ctx.lineWidth = 1.2;
  for (const p of [-20, -10, 10, 20]) {
    ctx.beginPath(); ctx.moveTo(-24, pitchShift + p * 1.2); ctx.lineTo(24, pitchShift + p * 1.2); ctx.stroke();
  }
  ctx.restore();

  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(ax - 28, ay); ctx.lineTo(ax - 9, ay); ctx.lineTo(ax - 9, ay + 6);
  ctx.moveTo(ax + 28, ay); ctx.lineTo(ax + 9, ay); ctx.lineTo(ax + 9, ay + 6);
  ctx.stroke();

  // Readout boxes flanking ADI
  ctx.fillStyle = '#040a0e';
  ctx.fillRect(28, 86, 44, 22);
  ctx.fillRect(184, 86, 44, 22);
  ctx.strokeStyle = '#34f5a8';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(28, 86, 44, 22);
  ctx.strokeRect(184, 86, 44, 22);
  ctx.font = '700 11px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText(`${Math.round(hud.airspeedKts)}`, 50, 101);
  ctx.fillText(`${Math.round(hud.altitudeFt)}`, 206, 101);

  // Lower compact engine/fuel bars
  const bars: [string, number, string][] = [
    ['RPM', 0.87 + Math.sin(t * 1.6) * 0.04, '#34f5a8'],
    ['FUEL', 0.72, '#38bdf8'],
    ['HYD', 0.92, '#22d3ee'],
  ];
  bars.forEach(([lbl, pct, col], i) => {
    const by = 180 + i * 22;
    ctx.textAlign = 'left';
    ctx.font = '700 10px ui-monospace, monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(lbl, 22, by + 10);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(62, by + 2, 134, 10);
    ctx.fillStyle = col;
    ctx.fillRect(62, by + 2, 134 * pct, 10);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(`${Math.round(pct * 100)}%`, 234, by + 10);
  });
}

function drawJetMfd(ctx: CanvasRenderingContext2D, hud: FlightHudSnapshot, t: number) {
  const W = 512;
  const H = 256;
  ctx.fillStyle = '#050b10';
  ctx.fillRect(0, 0, W, H);

  // Subtle screen bezel border & OSB tick buttons
  ctx.strokeStyle = '#1e3a4c';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, W - 8, H - 8);
  ctx.fillStyle = '#334155';
  for (let i = 0; i < 8; i++) {
    ctx.fillRect(40 + i * 56, 2, 18, 5);
    ctx.fillRect(40 + i * 56, H - 7, 18, 5);
  }

  // Dividers: Left Radar | Center ADI | Right Systems
  ctx.strokeStyle = 'rgba(52,245,168,0.28)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(156, 12); ctx.lineTo(156, H - 12);
  ctx.moveTo(356, 12); ctx.lineTo(356, H - 12);
  ctx.stroke();

  // ── LEFT: Tactical Radar Sub-Display ──
  const rx = 82;
  const ry = 128;
  const rr = 58;
  ctx.strokeStyle = 'rgba(52,245,168,0.35)';
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(rx, ry, rr, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(rx, ry, rr * 0.55, 0, Math.PI * 2); ctx.stroke();
  // Sweep
  const sw = (t * 2.1) % (Math.PI * 2);
  ctx.strokeStyle = '#34f5a8';
  ctx.beginPath();
  ctx.moveTo(rx, ry);
  ctx.lineTo(rx + Math.sin(sw) * rr, ry - Math.cos(sw) * rr);
  ctx.stroke();
  // Friendly fleet blips
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(rx - 3, ry - 4, 6, 8);
  ctx.fillStyle = '#4ade80';
  ctx.fillRect(rx + 22, ry - 18, 5, 5);
  ctx.fillRect(rx - 28, ry - 10, 5, 5);
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(rx + 14, ry + 20, 4, 4);
  ctx.font = '700 10px ui-monospace, monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#34f5a8';
  ctx.fillText('A/A RDR', 18, 28);
  ctx.fillStyle = '#7dd3fc';
  ctx.fillText('40NM', 18, 232);

  // ── CENTER: Live Synthetic Artificial Horizon (ADI) ──
  const ax = 256;
  const ay = 128;
  ctx.save();
  ctx.beginPath();
  ctx.rect(166, 28, 180, 198);
  ctx.clip();

  ctx.translate(ax, ay);
  ctx.rotate(-hud.rollDeg * DEG2RAD);
  const pitchShift = Math.max(-50, Math.min(50, hud.pitchDeg * 2.1));
  // Sky & Sea halves
  ctx.fillStyle = '#0c4a6e';
  ctx.fillRect(-160, -160 + pitchShift, 320, 160);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-160, pitchShift, 320, 160);
  // Crisp horizon line
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-140, pitchShift);
  ctx.lineTo(140, pitchShift);
  ctx.stroke();
  // Pitch bars
  ctx.strokeStyle = 'rgba(226,232,240,0.65)';
  ctx.lineWidth = 1.2;
  for (const p of [-20, -10, 10, 20]) {
    ctx.beginPath();
    ctx.moveTo(-22, pitchShift + p * 1.4);
    ctx.lineTo(22, pitchShift + p * 1.4);
    ctx.stroke();
  }
  ctx.restore();

  // Fixed aircraft wings symbol
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(ax - 32, ay); ctx.lineTo(ax - 10, ay); ctx.lineTo(ax - 10, ay + 6);
  ctx.moveTo(ax + 32, ay); ctx.lineTo(ax + 10, ay); ctx.lineTo(ax + 10, ay + 6);
  ctx.stroke();
  ctx.fillStyle = '#facc15';
  ctx.beginPath(); ctx.arc(ax, ay, 2.5, 0, Math.PI * 2); ctx.fill();

  // Readout pills
  ctx.font = '700 12px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#34f5a8';
  ctx.fillText(`HDG ${String(Math.round(hud.headingDeg) % 360).padStart(3, '0')}°`, ax, 24);
  ctx.fillStyle = '#050b10';
  ctx.fillRect(168, 114, 42, 24);
  ctx.fillRect(302, 114, 46, 24);
  ctx.strokeStyle = '#34f5a8';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(168, 114, 42, 24);
  ctx.strokeRect(302, 114, 46, 24);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText(`${Math.round(hud.airspeedKts)}`, 189, 130);
  ctx.fillText(`${Math.round(hud.altitudeFt)}`, 325, 130);
  ctx.font = '700 9px ui-monospace, monospace';
  ctx.fillStyle = '#7dd3fc';
  ctx.fillText('IAS', 189, 238);
  ctx.fillText('ALT FT', 325, 238);

  // ── RIGHT: Engine & Fuel Bars ──
  ctx.font = '700 10px ui-monospace, monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#34f5a8';
  ctx.fillText('ENG / FUEL', 370, 28);

  const bars: [string, number, string][] = [
    ['RPM L', 0.86 + Math.sin(t * 1.4) * 0.04, '#34f5a8'],
    ['RPM R', 0.84 + Math.cos(t * 1.2) * 0.04, '#34f5a8'],
    ['FUEL', 0.72, '#38bdf8'],
    ['HYD', 0.91, '#22d3ee'],
  ];
  bars.forEach(([lbl, pct, col], i) => {
    const by = 52 + i * 42;
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(lbl, 370, by);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(370, by + 6, 122, 14);
    ctx.fillStyle = col;
    ctx.fillRect(370, by + 6, 122 * Math.max(0.1, Math.min(1, pct)), 14);
    ctx.fillStyle = '#e2e8f0';
    ctx.textAlign = 'right';
    ctx.fillText(`${Math.round(pct * 100)}%`, 492, by);
    ctx.textAlign = 'left';
  });
  ctx.fillStyle = '#34f5a8';
  ctx.fillText('GEAR UP · FLAPS AUTO', 370, 232);
}

function drawHeloMfd(ctx: CanvasRenderingContext2D, hud: FlightHudSnapshot, t: number) {
  const W = 512;
  const H = 256;
  ctx.fillStyle = '#070a0f';
  ctx.fillRect(0, 0, W, H);

  // ── LEFT SCREEN: Vivid Full-Color Moving Map ──
  const mx = 14;
  const my = 16;
  const mw = 172;
  const mh = 224;
  ctx.save();
  ctx.beginPath(); ctx.rect(mx, my, mw, mh); ctx.clip();
  ctx.fillStyle = '#113e75';
  ctx.fillRect(mx, my, mw, mh);
  const shift = (t * 6) % 48;
  ctx.fillStyle = '#1e7159';
  ctx.beginPath();
  ctx.arc(mx + 20, my + 58 + shift * 0.4, 52, 0, Math.PI * 2);
  ctx.arc(mx + 156, my + 168 + shift * 0.3, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#53994b';
  ctx.beginPath();
  ctx.arc(mx + 10, my + 54 + shift * 0.4, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(186,230,253,0.22)';
  ctx.lineWidth = 1;
  for (let gx = mx + 44; gx < mx + mw; gx += 44) {
    ctx.beginPath(); ctx.moveTo(gx, my); ctx.lineTo(gx, my + mh); ctx.stroke();
  }
  for (let gy = my + shift; gy < my + mh; gy += 48) {
    ctx.beginPath(); ctx.moveTo(mx, gy); ctx.lineTo(mx + mw, gy); ctx.stroke();
  }
  const cx = mx + mw / 2;
  const cy = my + mh * 0.62;
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.beginPath(); ctx.arc(cx, cy, 48, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#e879f9';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx - 18, my + 16); ctx.stroke();
  // Fleet blips
  ctx.fillStyle = '#38bdf8'; ctx.fillRect(cx - 22, my + 48, 7, 11);
  ctx.fillStyle = '#93c5fd'; ctx.fillRect(cx + 24, my + 78, 4, 7);
  ctx.fillStyle = '#facc15';
  ctx.beginPath(); ctx.moveTo(cx, cy - 8); ctx.lineTo(cx + 6, cy + 7); ctx.lineTo(cx - 6, cy + 7); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#334155'; ctx.lineWidth = 3;
  ctx.strokeRect(mx, my, mw, mh);
  ctx.fillStyle = 'rgba(4,12,24,0.68)';
  ctx.fillRect(mx + 2, my + 2, mw - 4, 17);
  ctx.font = '700 9.5px ui-monospace, monospace';
  ctx.textAlign = 'left'; ctx.fillStyle = '#fef08a';
  ctx.fillText(`HDG ${String(Math.round(hud.headingDeg) % 360).padStart(3, '0')}°`, mx + 6, my + 14);
  ctx.textAlign = 'right'; ctx.fillStyle = '#e0f2fe';
  ctx.fillText('5 NM', mx + mw - 6, my + 14);

  // ── CENTER: Circular ADI + Flanking Vertical IAS / RALT Tapes + Mini HSI ──
  const ax = 270;
  const ay = 100;
  // Compact vertical IAS tape (left of ADI)
  ctx.fillStyle = '#0f141b'; ctx.fillRect(194, 34, 28, 128);
  ctx.strokeStyle = '#334155'; ctx.lineWidth = 1.2; ctx.strokeRect(194, 34, 28, 128);
  const spdPct = Math.max(0.08, Math.min(1, hud.airspeedKts / 140));
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(197, 159 - spdPct * 122, 6, spdPct * 122);
  ctx.fillStyle = '#e0f2fe'; ctx.font = '700 9px ui-monospace, monospace'; ctx.textAlign = 'center';
  ctx.fillText(`${Math.round(hud.airspeedKts)}`, 208, 102);
  ctx.fillStyle = '#38bdf8'; ctx.font = '700 7px ui-monospace, monospace';
  ctx.fillText('IAS', 208, 174);

  // Compact vertical RALT tape (right of ADI)
  ctx.fillStyle = '#0f141b'; ctx.fillRect(318, 34, 28, 128);
  ctx.strokeStyle = '#334155'; ctx.strokeRect(318, 34, 28, 128);
  const altPct = Math.max(0.08, Math.min(1, hud.radarAltFt / 400));
  ctx.fillStyle = '#facc15';
  ctx.fillRect(337, 159 - altPct * 122, 6, altPct * 122);
  ctx.fillStyle = '#fef9c3'; ctx.font = '700 9px ui-monospace, monospace';
  ctx.fillText(`${Math.round(hud.radarAltFt)}`, 332, 102);
  ctx.fillStyle = '#facc15'; ctx.font = '700 7px ui-monospace, monospace';
  ctx.fillText('RALT', 332, 174);

  // Circular Artificial Horizon (ADI)
  ctx.save();
  ctx.beginPath(); ctx.arc(ax, ay, 44, 0, Math.PI * 2); ctx.clip();
  ctx.translate(ax, ay);
  ctx.rotate(-hud.rollDeg * DEG2RAD);
  const py = Math.max(-22, Math.min(22, hud.pitchDeg * 1.45));
  ctx.fillStyle = '#0ea5e9'; ctx.fillRect(-60, -60 + py, 120, 60);
  ctx.fillStyle = '#5c4028'; ctx.fillRect(-60, py, 120, 60);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-50, py); ctx.lineTo(50, py); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(ax, ay, 44, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(ax - 18, ay); ctx.lineTo(ax - 5, ay); ctx.moveTo(ax + 5, ay); ctx.lineTo(ax + 18, ay); ctx.stroke();

  // Mini HSI compass below ADI
  const hx = 270;
  const hy = 200;
  ctx.fillStyle = '#0e1319';
  ctx.beginPath(); ctx.arc(hx, hy, 36, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#475569'; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(hx, hy, 30, Math.PI * 1.25, Math.PI * 1.75); ctx.stroke();
  ctx.font = '700 11px ui-monospace, monospace'; ctx.textAlign = 'center';
  ctx.fillStyle = '#4ade80';
  ctx.fillText(`${String(Math.round(hud.headingDeg) % 360).padStart(3, '0')}°`, hx, hy + 5);
  ctx.fillStyle = '#cbd5e1'; ctx.font = '700 7.5px ui-monospace, monospace';
  ctx.fillText('HSI', hx, hy - 14);

  // ── RIGHT: Classic Round Engine/Rotor Dials + Annunciator Strip ──
  const dials: [number, number, string, string, string, number][] = [
    [392, 66, `${Math.round(hud.torquePct)}%`, 'TRQ', '#4ade80', Math.min(1, hud.torquePct / 110)],
    [466, 66, '100', 'NR %', '#2dd4bf', 0.96],
    [392, 148, '718', 'TOT°', '#fbbf24', 0.68],
    [466, 148, '84%', 'FUEL', '#38bdf8', 0.84],
  ];
  for (const [dx, dy, val, lbl, col, pct] of dials) {
    ctx.fillStyle = '#0e1319';
    ctx.beginPath(); ctx.arc(dx, dy, 31, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#334155'; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(dx, dy, 25, Math.PI * 0.78, Math.PI * (0.78 + pct * 1.44));
    ctx.stroke();
    ctx.font = '700 12.5px ui-monospace, monospace'; ctx.textAlign = 'center';
    ctx.fillStyle = '#f8fafc'; ctx.fillText(val, dx, dy + 4);
    ctx.font = '700 7.5px ui-monospace, monospace'; ctx.fillStyle = col;
    ctx.fillText(lbl, dx, dy + 17);
  }

  // Bottom caution annunciator strip
  const lamps: [string, string][] = [
    ['ENG 1 OK', '#22c55e'],
    ['AP COUPLED', '#38bdf8'],
    ['DECK GREEN', '#4ade80'],
  ];
  lamps.forEach(([txt, col], idx) => {
    const lx = 356 + idx * 48;
    ctx.fillStyle = '#111827'; ctx.fillRect(lx, 206, 44, 24);
    ctx.strokeStyle = col; ctx.lineWidth = 1.2; ctx.strokeRect(lx, 206, 44, 24);
    ctx.fillStyle = col; ctx.font = '700 6.5px ui-monospace, monospace';
    ctx.textAlign = 'center'; ctx.fillText(txt, lx + 22, 221);
  });
}

function drawBridgeEcdis(ctx: CanvasRenderingContext2D, hud: FlightHudSnapshot, t: number) {
  const W = 512;
  const H = 256;
  ctx.fillStyle = '#051322';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(56,189,248,0.48)';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, W - 8, H - 8);

  // Heading tape across top left chart area
  ctx.fillStyle = 'rgba(15,23,42,0.85)';
  ctx.fillRect(10, 10, 300, 24);
  ctx.font = '700 11px ui-monospace, monospace';
  ctx.textAlign = 'center';
  const hdg = Math.round(hud.fleetCourseDeg) % 360;
  ctx.fillStyle = '#7dd3fc';
  ctx.fillText(`${String((hdg + 350) % 360).padStart(3, '0')}   ·   HDG ${String(hdg).padStart(3, '0')}° T   ·   ${String((hdg + 10) % 360).padStart(3, '0')}`, 160, 26);

  // Subtle nautical grid
  ctx.strokeStyle = 'rgba(56,189,248,0.12)';
  ctx.lineWidth = 1;
  for (let x = 48; x < 310; x += 48) {
    ctx.beginPath(); ctx.moveTo(x, 38); ctx.lineTo(x, H - 12); ctx.stroke();
  }
  for (let y = 62; y < H; y += 44) {
    ctx.beginPath(); ctx.moveTo(12, y); ctx.lineTo(310, y); ctx.stroke();
  }

  // ECDIS PPI Radar Rings & sweep on left 310px
  const cx = 160;
  const cy = 140;
  const r = 84;
  ctx.strokeStyle = 'rgba(52,245,168,0.32)';
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.62, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.3, 0, Math.PI * 2); ctx.stroke();

  const sw = (t * 1.25) % (Math.PI * 2);
  ctx.strokeStyle = 'rgba(52,245,168,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.sin(sw) * r, cy - Math.cos(sw) * r);
  ctx.stroke();

  // Heading vector + Wind-Over-Deck vector arrow (cyan)
  ctx.strokeStyle = '#38bdf8';
  ctx.setLineDash([4, 4]);
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy - r); ctx.stroke();
  ctx.setLineDash([]);
  const wodAng = -0.18 + Math.sin(t * 0.4) * 0.08;
  const wx = cx + Math.sin(wodAng) * 58;
  const wy = cy - Math.cos(wodAng) * 58;
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(wx, wy); ctx.stroke();
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath(); ctx.arc(wx, wy, 3.2, 0, Math.PI * 2); ctx.fill();

  // Formation contacts
  ctx.fillStyle = '#38bdf8'; ctx.fillRect(cx - 4, cy - 7, 8, 14);
  ctx.fillStyle = '#22d3ee'; ctx.beginPath(); ctx.arc(cx + 34, cy - 16, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#60a5fa'; ctx.beginPath(); ctx.arc(cx - 44, cy - 22, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#34d399'; ctx.beginPath(); ctx.arc(cx - 30, cy + 8, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(cx + 22, cy + 18, 4, 0, Math.PI * 2); ctx.fill();

  // Right Navigation & WOD Status Pane
  ctx.strokeStyle = 'rgba(56,189,248,0.28)';
  ctx.beginPath(); ctx.moveTo(318, 12); ctx.lineTo(318, H - 12); ctx.stroke();

  ctx.textAlign = 'left';
  ctx.font = '700 11px ui-monospace, monospace';
  ctx.fillStyle = '#38bdf8';
  ctx.fillText('CVN-78 ECDIS / WOD', 330, 30);

  const rows: [string, string, string][] = [
    ['SPEED', `${hud.fleetSpeedKts.toFixed(1)} KTS`, '#e2e8f0'],
    ['WIND DECK', `${hud.windOverDeckKts.toFixed(1)} KT REL`, '#fbbf24'],
    ['COURSE', `${String(hdg).padStart(3, '0')}° TRUE`, '#34f5a8'],
    ['TELEGRAPH', 'AHEAD FULL', '#f8fafc'],
    ['FLT DECK', 'GREEN OPS', '#4ade80'],
  ];
  rows.forEach(([k, v, c], i) => {
    const y = 58 + i * 32;
    ctx.font = '700 9.5px ui-monospace, monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(k, 330, y);
    ctx.font = '700 13.5px ui-monospace, monospace';
    ctx.fillStyle = c;
    ctx.fillText(v, 330, y + 15);
  });

  // Compact rudder indicator bar along bottom right
  const rMid = 412;
  const rOff = Math.sin(t * 0.28) * 20;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(330, 224, 164, 12);
  ctx.strokeStyle = 'rgba(148,163,184,0.45)';
  ctx.strokeRect(330, 224, 164, 12);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(rMid + rOff - 4, 224, 8, 12);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 8.5px ui-monospace, monospace';
  ctx.textAlign = 'left'; ctx.fillText('PORT', 330, 220);
  ctx.textAlign = 'right'; ctx.fillText('STBD', 494, 220);
}

/**
 * Builds all 3 lightweight physical 3D cockpit/bridge cabin interiors attached to camera local space.
 * Only 1 cabin is ever visible at a time (`visible = false` in Overview), keeping GPU overhead near zero.
 */
export function createCockpitCabins(renderer: THREE.WebGLRenderer): CockpitCabinsRig {
  const root = new THREE.Group();
  root.name = 'fpv_cockpit_cabins';

  // Shared PBR material palette (distinct matte vs satin vs metallic vs brass vs glass roughness contrast)
  const matteCarbonMat = new THREE.MeshStandardMaterial({ color: 0x151920, roughness: 0.9, metalness: 0.08 });
  const navalSteelMat = new THREE.MeshStandardMaterial({ color: 0x29323d, roughness: 0.62, metalness: 0.42 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x1e252e, roughness: 0.42, metalness: 0.68 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x0f1216, roughness: 0.94, metalness: 0.02 });
  const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xc29b48, roughness: 0.28, metalness: 0.88 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xb8933f, roughness: 0.24, metalness: 0.9 });
  const redCapMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.36, metalness: 0.2, emissive: 0x450a0a, emissiveIntensity: 0.4 });
  const yellowAccentMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.46, metalness: 0.12 });

  const jetPanelTex = makeStaticPanelTexture(renderer, 'jet');
  const jetIcpTex = makeIcpPanelTexture(renderer);
  const ejStripeTex = makeEjectionStripeTexture();
  const heloPanelTex = makeStaticPanelTexture(renderer, 'helo');
  const heloOverheadTex = makeHeloOverheadTexture(renderer);
  const heloPedestalTex = makeHeloPedestalTexture(renderer);
  const bridgePanelTex = makeStaticPanelTexture(renderer, 'bridge');

  const jetPanelMat = new THREE.MeshStandardMaterial({
    map: jetPanelTex,
    emissiveMap: jetPanelTex,
    emissive: new THREE.Color(0x9bd7f5),
    emissiveIntensity: 0.34,
    roughness: 0.72,
    metalness: 0.15,
  });
  const jetIcpMat = new THREE.MeshStandardMaterial({
    map: jetIcpTex,
    emissiveMap: jetIcpTex,
    emissive: new THREE.Color(0xa7f3d0),
    emissiveIntensity: 0.42,
    roughness: 0.65,
    metalness: 0.18,
  });
  const heloPanelMat = new THREE.MeshStandardMaterial({
    map: heloPanelTex,
    emissiveMap: heloPanelTex,
    emissive: new THREE.Color(0x8be9df),
    emissiveIntensity: 0.38,
    roughness: 0.72,
    metalness: 0.15,
  });
  const bridgePanelMat = new THREE.MeshStandardMaterial({
    map: bridgePanelTex,
    emissiveMap: bridgePanelTex,
    emissive: new THREE.Color(0x93c5fd),
    emissiveIntensity: 0.32,
    roughness: 0.68,
    metalness: 0.22,
  });

  // Realistic fighter pilot flight suit, G-suit straps, air hose & flight glove materials
  const flightSuitMat = new THREE.MeshStandardMaterial({ color: 0x4b5344, roughness: 0.9, metalness: 0.02 });
  const gSuitMat = new THREE.MeshStandardMaterial({ color: 0x353b31, roughness: 0.86, metalness: 0.05 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x1e2226, roughness: 0.78, metalness: 0.06 });
  const hoseMat = new THREE.MeshStandardMaterial({ color: 0x5d675c, roughness: 0.74, metalness: 0.12 });
  const skinCuffMat = new THREE.MeshStandardMaterial({ color: 0x26292e, roughness: 0.92, metalness: 0.0 });
  const fuselageGreyMat = new THREE.MeshStandardMaterial({ color: 0x6f7c88, roughness: 0.58, metalness: 0.24 });
  const ejStripeMat = new THREE.MeshStandardMaterial({ map: ejStripeTex, roughness: 0.5, metalness: 0.08 });

  const jetLeftScreen = makeDynamicScreen(256, 256, renderer);
  const jetRightScreen = makeDynamicScreen(256, 256, renderer);
  const jetMpcdScreen = makeDynamicScreen(256, 256, renderer);
  const heloScreen = makeDynamicScreen(512, 256, renderer);
  const bridgeScreen = makeDynamicScreen(512, 256, renderer);

  const jetLeftScreenMat = new THREE.MeshBasicMaterial({ map: jetLeftScreen.tex, toneMapped: false });
  const jetRightScreenMat = new THREE.MeshBasicMaterial({ map: jetRightScreen.tex, toneMapped: false });
  const jetMpcdScreenMat = new THREE.MeshBasicMaterial({ map: jetMpcdScreen.tex, toneMapped: false });
  const heloScreenMat = new THREE.MeshBasicMaterial({ map: heloScreen.tex, toneMapped: false });
  const bridgeScreenMat = new THREE.MeshBasicMaterial({ map: bridgeScreen.tex, toneMapped: false });

  // Pre-seed all screens once so frame 1 is instantly sharp
  const seedHud: FlightHudSnapshot = {
    mode: 'none', headingDeg: 0, pitchDeg: 0, rollDeg: 0,
    airspeedKts: 365, altitudeFt: 4500, radarAltFt: 230, torquePct: 74,
    fleetSpeedKts: 22.4, fleetCourseDeg: 0, windOverDeckKts: 28.5,
  };
  drawJetLeftMfd(jetLeftScreen.ctx, seedHud, 0);
  jetLeftScreen.tex.needsUpdate = true;
  drawJetRightMfd(jetRightScreen.ctx, seedHud, 0);
  jetRightScreen.tex.needsUpdate = true;
  drawJetMpcd(jetMpcdScreen.ctx, seedHud, 0);
  jetMpcdScreen.tex.needsUpdate = true;
  drawHeloMfd(heloScreen.ctx, seedHud, 0);
  heloScreen.tex.needsUpdate = true;
  drawBridgeEcdis(bridgeScreen.ctx, seedHud, 0);
  bridgeScreen.tex.needsUpdate = true;

  // ══════════════════════════════════════════════════════════════
  // 1. FRAMELESS BUBBLE-CANOPY FIGHTER JET COCKPIT (F-16 / F-35 inspired)
  // ══════════════════════════════════════════════════════════════
  const jetCabin = new THREE.Group();
  jetCabin.visible = false;

  // ── Exterior Sleek Grey Fuselage Cheek Fairings visible past canopy rails ──
  const cheekGeo = new THREE.BoxGeometry(0.32, 0.08, 1.38);
  const cheekL = new THREE.Mesh(cheekGeo, fuselageGreyMat);
  cheekL.position.set(-0.68, -0.32, -0.84);
  cheekL.rotation.set(0.08, -0.14, 0.24);
  const cheekR = new THREE.Mesh(cheekGeo, fuselageGreyMat);
  cheekR.position.set(0.68, -0.32, -0.84);
  cheekR.rotation.set(0.08, 0.14, -0.24);
  jetCabin.add(cheekL, cheekR);

  // Subtle dark grey forward nose fairing ridge leading away below the glare shield
  const noseSpine = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.65), fuselageGreyMat);
  noseSpine.position.set(0, -0.26, -1.52);
  noseSpine.rotation.x = 0.09;
  jetCabin.add(noseSpine);

  // ── Thin Curved Black Anodized Bubble-Canopy Sill Rails (NO heavy overhead arch!) ──
  const railGeo = new THREE.BoxGeometry(0.048, 0.055, 1.24);
  const railL = new THREE.Mesh(railGeo, matteCarbonMat);
  railL.position.set(-0.54, -0.26, -0.74);
  railL.rotation.set(0.09, -0.15, 0.12);
  const railR = new THREE.Mesh(railGeo, matteCarbonMat);
  railR.position.set(0.54, -0.26, -0.74);
  railR.rotation.set(0.09, 0.15, -0.12);
  jetCabin.add(railL, railR);

  // Tiny subtle canopy latch hooks along inner sills
  for (const sx of [-0.50, 0.50]) {
    for (const sz of [-0.46, -0.84]) {
      const latch = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.022, 0.05), darkMetalMat);
      latch.position.set(sx, -0.23 + (sz + 0.46) * -0.06, sz);
      jetCabin.add(latch);
    }
  }

  // Ultra-faint bubble glass rim sheen (crystal-clear unobstructed view!)
  const bubbleTint = new THREE.Mesh(
    new THREE.SphereGeometry(1.18, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.48),
    new THREE.MeshBasicMaterial({
      color: 0xbce6ff,
      transparent: true,
      opacity: 0.025,
      side: THREE.BackSide,
      depthWrite: false,
    }),
  );
  bubbleTint.position.set(0, -0.12, -0.22);
  bubbleTint.scale.set(0.68, 0.56, 1.05);
  jetCabin.add(bubbleTint);

  // Lower-Center Full-Color Moving-Map MPCD (between pilot's knees — F/A-18 signature!)
  const mpcdBezel = new THREE.Mesh(new THREE.BoxGeometry(0.195, 0.165, 0.04), darkMetalMat);
  mpcdBezel.position.set(0, -0.435, -0.79);
  mpcdBezel.rotation.x = -0.34;
  const mpcdFace = new THREE.Mesh(new THREE.PlaneGeometry(0.172, 0.145), jetMpcdScreenMat);
  mpcdFace.position.set(0, -0.430, -0.768);
  mpcdFace.rotation.x = -0.34;
  jetCabin.add(mpcdBezel, mpcdFace);

  // ── Sleek Narrow Trapezoidal Glare Shield & Coaming ──
  const dashShape = new THREE.Shape();
  dashShape.moveTo(-0.58, -0.46);
  dashShape.lineTo(-0.34, -0.17);
  dashShape.quadraticCurveTo(0, -0.12, 0.34, -0.17);
  dashShape.lineTo(0.58, -0.46);
  dashShape.closePath();
  const dashGeo = new THREE.ExtrudeGeometry(dashShape, {
    depth: 0.30,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.018,
    bevelSegments: 2,
  });
  const jetDash = new THREE.Mesh(dashGeo, matteCarbonMat);
  jetDash.position.set(0, -0.02, -1.16);
  jetCabin.add(jetDash);

  // Subtle glowing annunciator brow strips (Master Caution / Fire / Gear)
  const browWarnGeo = new THREE.BoxGeometry(0.065, 0.018, 0.018);
  const browL = new THREE.Mesh(browWarnGeo, new THREE.MeshBasicMaterial({ color: 0xf59e0b, toneMapped: false }));
  browL.position.set(-0.24, -0.19, -0.84);
  browL.rotation.set(-0.18, 0.25, 0.08);
  const browR = new THREE.Mesh(browWarnGeo, new THREE.MeshBasicMaterial({ color: 0x34f5a8, toneMapped: false }));
  browR.position.set(0.24, -0.19, -0.84);
  browR.rotation.set(-0.18, -0.25, -0.08);
  jetCabin.add(browL, browR);

  // ── Sleek Wide-Angle Curved-Top HUD Combiner Glass atop Glare Shield ──
  const combinerGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(0.34, 0.22),
    new THREE.MeshBasicMaterial({
      color: 0x34f5a8,
      transparent: true,
      opacity: 0.075,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  combinerGlass.position.set(0, -0.04, -0.91);
  combinerGlass.rotation.x = -0.34;
  const hudPostGeo = new THREE.CylinderGeometry(0.006, 0.008, 0.23, 6);
  const combinerFrameL = new THREE.Mesh(hudPostGeo, darkMetalMat);
  combinerFrameL.position.set(-0.17, -0.04, -0.91);
  combinerFrameL.rotation.x = -0.34;
  const combinerFrameR = combinerFrameL.clone();
  combinerFrameR.position.x = 0.17;
  // Curved thin top lip reflecting faint cyan-green optical edge
  const combinerTopEdge = new THREE.Mesh(
    new THREE.TorusGeometry(0.175, 0.0045, 6, 18, Math.PI),
    new THREE.MeshBasicMaterial({ color: 0x6ee7b7, transparent: true, opacity: 0.42 }),
  );
  combinerTopEdge.position.set(0, 0.045, -0.875);
  combinerTopEdge.scale.set(0.97, 0.28, 1);
  combinerTopEdge.rotation.x = -0.34;
  jetCabin.add(combinerGlass, combinerFrameL, combinerFrameR, combinerTopEdge);

  // ── Iconic Prominent Center Backlit ICP / Up-Front Control Keypad ──
  const icpHousing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.21, 0.07), darkMetalMat);
  icpHousing.position.set(0, -0.275, -0.82);
  icpHousing.rotation.x = -0.32;
  const icpFace = new THREE.Mesh(new THREE.PlaneGeometry(0.215, 0.19), jetIcpMat);
  icpFace.position.set(0, -0.27, -0.782);
  icpFace.rotation.x = -0.32;
  jetCabin.add(icpHousing, icpFace);

  // ── Twin Angled Flanking Square MFDs (FCR Radar Left + ADI/Engine Right) ──
  const mfdBezelGeo = new THREE.BoxGeometry(0.21, 0.21, 0.042);
  const mfdFaceGeo = new THREE.PlaneGeometry(0.184, 0.184);

  const mfdBezelL = new THREE.Mesh(mfdBezelGeo, darkMetalMat);
  mfdBezelL.position.set(-0.245, -0.355, -0.80);
  mfdBezelL.rotation.set(-0.26, 0.18, 0);
  const mfdFaceL = new THREE.Mesh(mfdFaceGeo, jetLeftScreenMat);
  mfdFaceL.position.set(-0.240, -0.350, -0.777);
  mfdFaceL.rotation.set(-0.26, 0.18, 0);

  const mfdBezelR = new THREE.Mesh(mfdBezelGeo, darkMetalMat);
  mfdBezelR.position.set(0.245, -0.355, -0.80);
  mfdBezelR.rotation.set(-0.26, -0.18, 0);
  const mfdFaceR = new THREE.Mesh(mfdFaceGeo, jetRightScreenMat);
  mfdFaceR.position.set(0.240, -0.350, -0.777);
  mfdFaceR.rotation.set(-0.26, -0.18, 0);
  jetCabin.add(mfdBezelL, mfdFaceL, mfdBezelR, mfdFaceR);

  // ── Low-Slung Side Consoles Packed with Backlit Switches & Knobs ──
  const sideGeo = new THREE.BoxGeometry(0.24, 0.13, 0.88);
  const leftConsole = new THREE.Mesh(sideGeo, jetPanelMat);
  leftConsole.position.set(-0.50, -0.45, -0.66);
  leftConsole.rotation.set(0.12, 0.15, -0.14);
  const rightConsole = new THREE.Mesh(sideGeo, jetPanelMat);
  rightConsole.position.set(0.50, -0.45, -0.66);
  rightConsole.rotation.set(0.12, -0.15, 0.14);
  jetCabin.add(leftConsole, rightConsole);

  // Dark recessed cockpit tub floor
  const tubFloor = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.08, 1.05), rubberMat);
  tubFloor.position.set(0, -0.62, -0.64);
  jetCabin.add(tubFloor);

  // ── Seated Pilot Lower Body (Olive Flight Suit Thighs + G-Suit Straps + Oxygen Hose!) ──
  const thighGeo = new THREE.CapsuleGeometry(0.088, 0.34, 6, 10);
  const thighL = new THREE.Mesh(thighGeo, flightSuitMat);
  thighL.rotation.x = Math.PI / 2 - 0.14;
  thighL.rotation.z = -0.10;
  thighL.position.set(-0.145, -0.535, -0.46);
  const thighR = new THREE.Mesh(thighGeo, flightSuitMat);
  thighR.rotation.x = Math.PI / 2 - 0.14;
  thighR.rotation.z = 0.10;
  thighR.position.set(0.145, -0.535, -0.46);
  jetCabin.add(thighL, thighR);

  // Dark padded G-suit thigh wraps & harness buckles
  const strapGeo = new THREE.CylinderGeometry(0.094, 0.094, 0.032, 10);
  for (const sx of [-0.155, 0.155]) {
    const strap = new THREE.Mesh(strapGeo, gSuitMat);
    strap.rotation.x = Math.PI / 2 - 0.14;
    strap.position.set(sx, -0.525, -0.48);
    jetCabin.add(strap);
  }

  // Ribbed G-suit / oxygen hose curving organically across left thigh
  const hoseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.34, -0.43, -0.48),
    new THREE.Vector3(-0.22, -0.445, -0.34),
    new THREE.Vector3(-0.08, -0.475, -0.28),
    new THREE.Vector3(0.02, -0.50, -0.30),
  ]);
  const gHose = new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 12, 0.015, 7, false), hoseMat);
  jetCabin.add(gHose);

  // Iconic black-and-yellow striped Ejection Handle Loop nestled between the knees
  const ejLoop = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.013, 6, 16), ejStripeMat);
  ejLoop.position.set(0, -0.495, -0.58);
  ejLoop.rotation.x = 0.56;
  jetCabin.add(ejLoop);

  // ── Left Sliding Throttle Quadrant + Gloved Left Hand Gripping Throttle ──
  const thrRail = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.04, 0.30), darkMetalMat);
  thrRail.position.set(-0.44, -0.37, -0.64);
  thrRail.rotation.set(0.12, 0.14, 0);
  jetCabin.add(thrRail);

  const jetThrottleGroup = new THREE.Group();
  jetThrottleGroup.position.set(-0.44, -0.34, -0.64);
  const thrArm = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.11, 0.028), darkMetalMat);
  thrArm.position.set(0, 0.045, 0);
  thrArm.rotation.x = -0.22;
  const thrGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.105, 8), rubberMat);
  thrGrip.rotation.z = Math.PI / 2;
  thrGrip.position.set(0, 0.095, -0.02);
  // Left gloved hand + sleeve cuff wrapping naturally over throttle
  const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.040, 8, 6), gloveMat);
  lHand.scale.set(1.15, 0.72, 1.05);
  lHand.position.set(-0.01, 0.115, -0.01);
  const lArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.24, 4, 8), skinCuffMat);
  lArm.rotation.set(Math.PI / 2 - 0.16, 0, -0.24);
  lArm.position.set(-0.04, 0.075, 0.15);
  jetThrottleGroup.add(thrArm, thrGrip, lHand, lArm);
  jetCabin.add(jetThrottleGroup);

  // ── Right Contoured HOTAS Sidestick + Gloved Right Hand Pivoting Dynamically ──
  const jetStick = new THREE.Group();
  jetStick.position.set(0.41, -0.45, -0.60);
  const stickBoot = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.075, 10), rubberMat);
  stickBoot.position.y = 0.035;
  const stickShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.18, 8), rubberMat);
  stickShaft.position.y = 0.125;
  const stickHead = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.068, 0.048), darkMetalMat);
  stickHead.position.set(0, 0.22, 0.008);
  const stickHat = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 6), redCapMat);
  stickHat.position.set(-0.008, 0.258, 0.012);
  // Right gloved hand + sleeve cuff gripping the HOTAS stick
  const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.039, 8, 6), gloveMat);
  rHand.scale.set(1.05, 0.92, 1.08);
  rHand.position.set(0.012, 0.19, 0.022);
  const rArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.24, 4, 8), skinCuffMat);
  rArm.rotation.set(Math.PI / 2 - 0.18, 0, 0.26);
  rArm.position.set(0.05, 0.12, 0.17);
  jetStick.add(stickBoot, stickShaft, stickHead, stickHat, rHand, rArm);
  jetCabin.add(jetStick);

  root.add(jetCabin);

  // ══════════════════════════════════════════════════════════════
  // 2. REALISTIC HELICOPTER COCKPIT (Reference panoramic layout:
  //    left-of-center post, blue sunshade, curved single-texture overhead console,
  //    compact angled moving-map/ADI/tape/dial cluster, narrow FMS pedestal + kneeboard,
  //    anchored left collective lever & visible right-seat pilot + helmet edge + cyclic)
  // ══════════════════════════════════════════════════════════════
  const heloCabin = new THREE.Group();
  heloCabin.visible = false;
  const heloRig = new THREE.Group();
  // Shift slightly left relative to camera so center post stays left-of-center & pilot fills right side
  heloRig.position.set(-0.045, 0.0, 0.0);
  heloCabin.add(heloRig);

  const heloOverheadMat = new THREE.MeshStandardMaterial({
    map: heloOverheadTex,
    emissiveMap: heloOverheadTex,
    emissive: new THREE.Color(0xcbd5e1),
    emissiveIntensity: 0.24,
    roughness: 0.72,
    metalness: 0.18,
    side: THREE.DoubleSide,
  });
  const heloPedestalMat = new THREE.MeshStandardMaterial({
    map: heloPedestalTex,
    emissiveMap: heloPedestalTex,
    emissive: new THREE.Color(0xa7f3d0),
    emissiveIntensity: 0.30,
    roughness: 0.72,
    metalness: 0.16,
  });
  const seatGreyMat = new THREE.MeshStandardMaterial({ color: 0x7b8288, roughness: 0.88, metalness: 0.05 });
  const paperMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.92, metalness: 0.0 });
  const helmetShellMat = new THREE.MeshStandardMaterial({ color: 0xdfe4ea, roughness: 0.42, metalness: 0.12 });
  const pilotJacketMat = new THREE.MeshStandardMaterial({ color: 0x2a313a, roughness: 0.88, metalness: 0.04 });

  // Subtle top blue-tinted windshield sunshade band (no detached floating rotor strip in upper sky)
  const sunshadeBand = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 0.22),
    new THREE.MeshBasicMaterial({
      color: 0x3b82f6,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  sunshadeBand.position.set(0.02, 0.455, -0.96);
  heloRig.add(sunshadeBand);

  // Curved overhead breaker/switch console descending from the sunshade band (1 mesh, 1 baked CanvasTexture)
  const overheadGeo = new THREE.PlaneGeometry(0.84, 0.28, 12, 3);
  const ohPos = overheadGeo.attributes.position;
  for (let i = 0; i < ohPos.count; i++) {
    const vx = ohPos.getX(i);
    const vy = ohPos.getY(i);
    const t = (vy + 0.14) / 0.28; // 0 = rear/pilot brow, 1 = front/sunshade edge
    const arch = 1 - (vx / 0.42) * (vx / 0.42);
    const nz = -0.58 - t * 0.36;
    const ny = 0.35 + Math.sin(t * Math.PI * 0.5) * 0.135 - (1 - arch) * 0.024;
    ohPos.setXYZ(i, vx, ny, nz);
  }
  overheadGeo.computeVertexNormals();
  const overheadConsole = new THREE.Mesh(overheadGeo, heloOverheadMat);
  heloRig.add(overheadConsole);

  // Slim dark upper coaming strip tying front edge of curved overhead console into windshield top
  const ohLip = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.024, 0.04), matteCarbonMat);
  ohLip.position.set(0, 0.482, -0.94);
  heloRig.add(ohLip);

  // Single slender center windshield mullion post positioned left-of-center (anchored top-to-hood!)
  const centerPost = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.62, 0.036), matteCarbonMat);
  centerPost.position.set(-0.055, 0.18, -0.945);
  centerPost.rotation.x = 0.14;
  heloRig.add(centerPost);

  // Compact, angled rounded instrument cluster tucked cleanly ABOVE the first-person pill bar
  const clusterGroup = new THREE.Group();
  clusterGroup.position.set(-0.02, -0.215, -0.94);
  clusterGroup.rotation.set(-0.18, 0.055, 0);

  const stackShape = new THREE.Shape();
  stackShape.moveTo(-0.27, -0.125);
  stackShape.lineTo(-0.285, 0.065);
  stackShape.quadraticCurveTo(-0.28, 0.125, -0.21, 0.128);
  stackShape.lineTo(0.21, 0.128);
  stackShape.quadraticCurveTo(0.28, 0.125, 0.285, 0.065);
  stackShape.lineTo(0.27, -0.125);
  stackShape.closePath();
  const hStackGeo = new THREE.ExtrudeGeometry(stackShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.01,
    bevelSegments: 2,
  });
  const hStack = new THREE.Mesh(hStackGeo, matteCarbonMat);
  hStack.position.set(0, 0, -0.14);

  const hHood = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.028, 0.21), matteCarbonMat);
  hHood.position.set(0, 0.132, -0.075);
  hHood.rotation.x = 0.06;

  // Single vivid 512x256 dynamic glass screen (moving map left + circular ADI/tapes/HSI center + round dials right)
  const heloMainFace = new THREE.Mesh(new THREE.PlaneGeometry(0.535, 0.228), heloScreenMat);
  heloMainFace.position.set(0, -0.002, 0.016);
  clusterGroup.add(hStack, hHood, heloMainFace);
  heloRig.add(clusterGroup);

  // Subtle curved bottom-left cabin tub/seat bolster anchoring the left collective lever
  const seatBolsterL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.50), seatGreyMat);
  seatBolsterL.position.set(-0.37, -0.49, -0.44);
  seatBolsterL.rotation.set(0.18, 0.14, -0.12);
  heloRig.add(seatBolsterL);

  // Narrow center avionics/radio/FMS pedestal extending cleanly toward lower edge
  const pedestal = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.11, 0.68), heloPedestalMat);
  pedestal.position.set(-0.01, -0.445, -0.62);
  pedestal.rotation.x = 0.24;
  // Crisp white folded paper checklist strip tucked cleanly on port edge of pedestal
  const kneeboard = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.014, 0.21), paperMat);
  kneeboard.position.set(-0.128, -0.415, -0.54);
  kneeboard.rotation.set(0.24, 0.05, -0.22);
  heloRig.add(pedestal, kneeboard);

  // Left collective lever with grip, FIRMLY ANCHORED into the left seat bolster (zero floating cylinder!)
  const heloCollectiveGroup = new THREE.Group();
  heloCollectiveGroup.position.set(-0.275, -0.465, -0.48);
  const colBoot = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.036, 0.06, 8), rubberMat);
  colBoot.position.set(-0.02, 0.02, -0.02);
  const colShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.014, 0.28, 8), darkMetalMat);
  colShaft.position.set(-0.06, 0.09, -0.11);
  colShaft.rotation.set(0.76, 0, 0.28);
  const colHead = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.032, 0.095), rubberMat);
  colHead.position.set(-0.105, 0.18, -0.21);
  colHead.rotation.set(-0.32, 0.22, 0.08);
  const colLatch = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.014, 0.02), yellowAccentMat);
  colLatch.position.set(-0.112, 0.198, -0.245);
  heloCollectiveGroup.add(colBoot, colShaft, colHead, colLatch);
  heloRig.add(heloCollectiveGroup);

  // ── Right-Seat Pilot Presence (bolster, torso/shoulder, helmet edge, thigh, arm & cyclic) ──
  const seatBolsterR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.42, 0.28), seatGreyMat);
  seatBolsterR.position.set(0.41, -0.32, -0.39);
  seatBolsterR.rotation.set(0.12, -0.22, 0.08);

  const pilotTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.22, 6, 8), pilotJacketMat);
  pilotTorso.position.set(0.355, -0.26, -0.46);
  pilotTorso.rotation.set(0.16, 0.14, 0.12);

  const pilotShoulder = new THREE.Mesh(new THREE.SphereGeometry(0.082, 8, 6), pilotJacketMat);
  pilotShoulder.scale.set(1.15, 0.85, 1.0);
  pilotShoulder.position.set(0.285, -0.17, -0.48);

  // Subtle helmet & dark headset earcup edge tucked naturally along right margin
  const pilotHelmet = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 8), helmetShellMat);
  pilotHelmet.scale.set(0.95, 1.02, 1.08);
  pilotHelmet.position.set(0.385, -0.025, -0.46);
  const pilotVisor = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.052, 0.085), rubberMat);
  pilotVisor.position.set(0.34, -0.032, -0.525);
  pilotVisor.rotation.y = 0.28;
  const pilotPatch = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.046, 0.014), yellowAccentMat);
  pilotPatch.position.set(0.345, -0.195, -0.555);
  pilotPatch.rotation.set(0.08, -0.25, 0.14);

  const pilotLeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.30, 6, 8), gSuitMat);
  pilotLeg.rotation.set(Math.PI / 2 - 0.16, 0, 0.12);
  pilotLeg.position.set(0.235, -0.44, -0.44);
  heloRig.add(seatBolsterR, pilotTorso, pilotShoulder, pilotHelmet, pilotVisor, pilotPatch, pilotLeg);

  // Tall cyclic stick with gloved right hand + forearm reaching cleanly from pilot shoulder
  const heloCyclic = new THREE.Group();
  heloCyclic.position.set(0.145, -0.47, -0.58);
  const cycShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.25, 8), rubberMat);
  cycShaft.position.y = 0.125;
  const cycGrip = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.066, 0.034), darkMetalMat);
  cycGrip.position.y = 0.245;
  const cycBtn = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 6), redCapMat);
  cycBtn.position.set(0, 0.28, 0.012);
  const cycHand = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), gloveMat);
  cycHand.scale.set(1.0, 0.88, 1.05);
  cycHand.position.set(0.012, 0.225, 0.018);
  const cycArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.034, 0.22, 4, 8), pilotJacketMat);
  cycArm.rotation.set(Math.PI / 2 - 0.18, 0, 0.44);
  cycArm.position.set(0.088, 0.19, 0.125);
  heloCyclic.add(cycShaft, cycGrip, cycBtn, cycHand, cycArm);

  // Pilot left gloved hand cue resting cleanly toward starboard pedestal edge
  const heloRightColHand = new THREE.Group();
  heloRightColHand.position.set(0.24, -0.355, -0.66);
  const rColGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.07, 8), rubberMat);
  rColGrip.rotation.x = 0.9;
  const rColHand = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), gloveMat);
  rColHand.position.set(0.01, 0.016, 0.02);
  heloRightColHand.add(rColGrip, rColHand);
  heloRig.add(heloCyclic, heloRightColHand);

  root.add(heloCabin);

  // ══════════════════════════════════════════════════════════════
  // 3. CVN-78 BRIDGE WING / PRI-FLY CABIN (Match Jet Pilot depth, 1 ECDIS CanvasTexture)
  // ══════════════════════════════════════════════════════════════
  const bridgeCabin = new THREE.Group();
  bridgeCabin.visible = false;

  // Overhead gunmetal-steel soffit / bridge eyebrow with subtle indicator strip
  const bridgeHeader = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.16, 0.42), navalSteelMat);
  bridgeHeader.position.set(0, 0.54, -1.0);
  const headerTrim = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.02, 0.04), darkMetalMat);
  headerTrim.position.set(0, 0.455, -0.82);
  bridgeCabin.add(bridgeHeader, headerTrim);

  // Canted gunmetal-grey structural steel window mullions framing panoramic flight-deck panes
  const bMullionGeo = new THREE.BoxGeometry(0.048, 1.38, 0.075);
  for (const [mx, rz] of [[-0.96, -0.07], [-0.47, -0.02], [0.47, 0.02], [0.96, 0.07]] as [number, number][]) {
    const m = new THREE.Mesh(bMullionGeo, navalSteelMat);
    m.position.set(mx, 0.0, -1.0);
    m.rotation.set(0.08, 0, rz);
    bridgeCabin.add(m);
  }

  // Subtle armored-glass tint sheen (single ultra-light layer, depthWrite: false)
  const bridgeGlassTint = new THREE.Mesh(
    new THREE.PlaneGeometry(2.15, 1.02),
    new THREE.MeshBasicMaterial({
      color: 0x93c5fd,
      transparent: true,
      opacity: 0.03,
      depthWrite: false,
    }),
  );
  bridgeGlassTint.position.set(0, 0.06, -1.05);
  bridgeCabin.add(bridgeGlassTint);

  // 2 Articulated Overhead Windshield Wipers
  const makeWiper = (px: number) => {
    const piv = new THREE.Group();
    piv.position.set(px, 0.46, -0.97);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.28, 0.011), matteCarbonMat);
    arm.position.y = -0.14;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.017, 0.19, 0.014), rubberMat);
    blade.position.y = -0.25;
    piv.add(arm, blade);
    bridgeCabin.add(piv);
    return piv;
  };
  const wiperL = makeWiper(-0.70);
  const wiperR = makeWiper(0.70);

  // Wide Sloped Dark-Naval Steel Forward Helm & Navigation Console + flanking wing ledges
  const bConsole = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.30, 0.56), bridgePanelMat);
  bConsole.position.set(0, -0.44, -0.96);
  bConsole.rotation.x = -0.22;
  const bTrim = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.025, 0.06), darkMetalMat);
  bTrim.position.set(0, -0.295, -0.715);
  bridgeCabin.add(bConsole, bTrim);

  // Crisp Live ECDIS Chart / Radar & Wind-Over-Deck Display
  const ecdisFrame = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.30, 0.045), darkMetalMat);
  ecdisFrame.position.set(0.02, -0.34, -0.82);
  ecdisFrame.rotation.x = -0.26;
  const ecdisFace = new THREE.Mesh(new THREE.PlaneGeometry(0.53, 0.26), bridgeScreenMat);
  ecdisFace.position.set(0.02, -0.335, -0.794);
  ecdisFace.rotation.x = -0.26;
  bridgeCabin.add(ecdisFrame, ecdisFace);

  // Compact Ship's Steering Wheel / Helm on left-center plinth
  const helmGroup = new THREE.Group();
  helmGroup.position.set(-0.47, -0.305, -0.74);
  helmGroup.rotation.x = -0.32;
  const helmRim = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.014, 8, 18), darkMetalMat);
  const helmHub = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.05, 8), brassMat);
  helmHub.rotation.x = Math.PI / 2;
  helmGroup.add(helmRim, helmHub);
  for (let i = 0; i < 4; i++) {
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.21, 6), brassMat);
    sp.rotation.z = (i * Math.PI) / 4;
    helmGroup.add(sp);
  }
  bridgeCabin.add(helmGroup);

  // Illuminated Engine-Order Telegraph (EOT) twin throttle levers (animated on entry!)
  const eotBase = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.085, 0.21), darkMetalMat);
  eotBase.position.set(0.43, -0.35, -0.78);
  eotBase.rotation.x = -0.18;
  const eotGlowStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.13, 0.01, 0.018),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, toneMapped: false }),
  );
  eotGlowStrip.position.set(0.43, -0.308, -0.70);
  bridgeCabin.add(eotBase, eotGlowStrip);
  const eotLeverGroup = new THREE.Group();
  eotLeverGroup.position.set(0.43, -0.33, -0.78);
  for (const ox of [-0.036, 0.036]) {
    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.145, 0.02), darkMetalMat);
    lever.position.set(ox, 0.06, -0.02);
    lever.rotation.x = -0.28;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), redCapMat);
    cap.position.set(ox, 0.13, -0.045);
    eotLeverGroup.add(lever, cap);
  }
  bridgeCabin.add(eotLeverGroup);

  // Coiled-style Comms Handset resting in cradle
  const handsetCradle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.025, 0.055), darkMetalMat);
  handsetCradle.position.set(-0.27, -0.315, -0.78);
  const handset = new THREE.Mesh(new THREE.CapsuleGeometry(0.017, 0.12, 4, 6), rubberMat);
  handset.rotation.z = Math.PI / 2;
  handset.position.set(-0.27, -0.295, -0.775);
  bridgeCabin.add(handsetCradle, handset);

  // Brass & Matte-Black "Big Eyes" Binocular / Pelorus Gyro-Compass Mount on starboard bridge wing
  const binoMount = new THREE.Group();
  binoMount.position.set(0.73, -0.23, -0.87);
  const binoPost = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.026, 0.23, 8), darkMetalMat);
  binoPost.position.y = -0.065;
  const pelorusRing = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.008, 6, 16), brassMat);
  pelorusRing.rotation.x = Math.PI / 2;
  pelorusRing.position.y = 0.01;
  const binoYoke = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.024, 0.03), brassMat);
  binoYoke.position.y = 0.055;
  binoMount.add(binoPost, pelorusRing, binoYoke);
  for (const bx of [-0.038, 0.038]) {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.028, 0.20, 10), rubberMat);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(bx, 0.08, -0.04);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.021, 0.004, 6, 10), brassMat);
    ring.position.set(bx, 0.08, 0.055);
    binoMount.add(tube, ring);
  }
  bridgeCabin.add(binoMount);

  root.add(bridgeCabin);

  // Disable shadow casting & receiving on all interior cabin geometry (saves shadow passes)
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = false;
      obj.receiveShadow = false;
    }
  });
  root.visible = false;

  let screenTimer = 0;

  const setActiveMode = (mode: FpvMode) => {
    root.visible = mode !== 'none';
    jetCabin.visible = mode === 'jetPilot';
    heloCabin.visible = mode === 'heloPilot';
    bridgeCabin.visible = mode === 'carrierCaptain';
    if (mode !== 'none') screenTimer = 0.083; // instant sharp screen update on entry
  };

  const update = (mode: FpvMode, hud: FlightHudSnapshot, elapsed: number, dt: number, entryPulse = 0) => {
    if (mode === 'none') return;

    // Lightweight animated hardware kinematics (zero allocations, active cabin only)
    if (mode === 'jetPilot') {
      jetStick.rotation.z = -hud.rollDeg * DEG2RAD * 0.28;
      jetStick.rotation.x = hud.pitchDeg * DEG2RAD * 0.25;
      const thrShift = Math.max(-0.04, Math.min(0.04, (hud.airspeedKts - 365) * 0.0012));
      jetThrottleGroup.position.z = -0.64 - thrShift;
    } else if (mode === 'heloPilot') {
      heloCyclic.rotation.z = -hud.rollDeg * DEG2RAD * 0.16;
      heloCyclic.rotation.x = -entryPulse * 0.14 + hud.pitchDeg * DEG2RAD * 0.12;
      heloCollectiveGroup.rotation.x = 0.03 + entryPulse * 0.12 + Math.sin(elapsed * 1.1) * 0.022;
      heloRightColHand.rotation.x = heloCollectiveGroup.rotation.x * 0.45;
    } else if (mode === 'carrierCaptain') {
      const wAng = Math.sin(elapsed * 1.45) * 0.42;
      wiperL.rotation.z = wAng;
      wiperR.rotation.z = wAng;
      // Subtle helm & EOT lever response when stepping onto the bridge wing
      helmGroup.rotation.z = Math.sin(elapsed * 0.28) * 0.08 + entryPulse * 0.22;
      eotLeverGroup.rotation.x = -0.06 - entryPulse * 0.28;
    }

    // Throttle procedural 2D CanvasTexture screen redraws to ~12 Hz for rock-solid 60 FPS
    screenTimer += dt;
    if (screenTimer < 0.083) return;
    screenTimer = 0;

    if (mode === 'jetPilot') {
      drawJetLeftMfd(jetLeftScreen.ctx, hud, elapsed);
      jetLeftScreen.tex.needsUpdate = true;
      drawJetRightMfd(jetRightScreen.ctx, hud, elapsed);
      jetRightScreen.tex.needsUpdate = true;
      drawJetMpcd(jetMpcdScreen.ctx, hud, elapsed);
      jetMpcdScreen.tex.needsUpdate = true;
    } else if (mode === 'heloPilot') {
      drawHeloMfd(heloScreen.ctx, hud, elapsed);
      heloScreen.tex.needsUpdate = true;
    } else if (mode === 'carrierCaptain') {
      drawBridgeEcdis(bridgeScreen.ctx, hud, elapsed);
      bridgeScreen.tex.needsUpdate = true;
    }
  };

  const dispose = () => {
    jetPanelTex.dispose();
    jetIcpTex.dispose();
    ejStripeTex.dispose();
    heloPanelTex.dispose();
    heloOverheadTex.dispose();
    heloPedestalTex.dispose();
    bridgePanelTex.dispose();
    jetLeftScreen.tex.dispose();
    jetRightScreen.tex.dispose();
    jetMpcdScreen.tex.dispose();
    heloScreen.tex.dispose();
    bridgeScreen.tex.dispose();
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
  };

  return { root, jetCabin, heloCabin, bridgeCabin, setActiveMode, update, dispose };
}
