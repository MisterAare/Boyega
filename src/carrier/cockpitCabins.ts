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
  const W = 640;
  const H = 256;
  ctx.fillStyle = '#0c1117';
  ctx.fillRect(0, 0, W, H);

  // Subtle recessed bezel frame divider lines matching dark matte gunmetal cluster
  const bezel = (x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = '#060a0f';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#25313d';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(x, y, w, h);
  };

  // ── 1. FAR-LEFT: Coastal Moving Chart (x: 10..108) ──
  bezel(10, 20, 98, 214);
  ctx.save();
  ctx.beginPath(); ctx.rect(12, 22, 94, 210); ctx.clip();
  ctx.fillStyle = '#184f86';
  ctx.fillRect(12, 22, 94, 210);
  const shift = (t * 5) % 44;
  ctx.fillStyle = '#2a8f6a';
  ctx.beginPath();
  ctx.arc(104, 82 + shift * 0.3, 46, 0, Math.PI * 2);
  ctx.arc(98, 174 + shift * 0.25, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#b4c97d';
  ctx.beginPath();
  ctx.arc(108, 92 + shift * 0.3, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(186,230,253,0.22)';
  ctx.lineWidth = 1;
  for (let gx = 36; gx < 106; gx += 26) { ctx.beginPath(); ctx.moveTo(gx, 22); ctx.lineTo(gx, 232); ctx.stroke(); }
  for (let gy = 22 + shift; gy < 232; gy += 36) { ctx.beginPath(); ctx.moveTo(12, gy); ctx.lineTo(106, gy); ctx.stroke(); }
  ctx.restore();

  // ── 2. INNER-LEFT: Tactical Radar / Route Plot (x: 116..244) ──
  bezel(116, 16, 128, 224);
  ctx.save();
  ctx.beginPath(); ctx.rect(118, 18, 124, 220); ctx.clip();
  ctx.fillStyle = '#0c2d5e';
  ctx.fillRect(118, 18, 124, 220);
  // Translucent emerald/green terrain warning zones
  ctx.fillStyle = 'rgba(74,222,128,0.26)';
  ctx.beginPath(); ctx.arc(140, 88, 36, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(224, 176, 40, 0, Math.PI * 2); ctx.fill();
  // Cyan grid
  ctx.strokeStyle = 'rgba(56,189,248,0.22)';
  ctx.lineWidth = 1;
  for (let gx = 148; gx < 240; gx += 30) { ctx.beginPath(); ctx.moveTo(gx, 18); ctx.lineTo(gx, 238); ctx.stroke(); }
  for (let gy = 48 + shift * 0.5; gy < 238; gy += 40) { ctx.beginPath(); ctx.moveTo(118, gy); ctx.lineTo(242, gy); ctx.stroke(); }
  const rcx = 180;
  const rcy = 152;
  ctx.strokeStyle = 'rgba(226,232,240,0.45)';
  ctx.beginPath(); ctx.arc(rcx, rcy, 44, 0, Math.PI * 2); ctx.stroke();
  // Magenta active flight route + yellow helo chevron
  ctx.strokeStyle = '#e879f9';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(rcx, rcy); ctx.lineTo(rcx + 20, 26); ctx.stroke();
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(rcx - 24, 72, 6, 10);
  ctx.fillStyle = '#facc15';
  ctx.beginPath(); ctx.moveTo(rcx, rcy - 9); ctx.lineTo(rcx + 7, rcy + 7); ctx.lineTo(rcx - 7, rcy + 7); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(6,12,24,0.72)';
  ctx.fillRect(118, 18, 124, 16);
  ctx.font = '700 8.5px ui-monospace, monospace';
  ctx.textAlign = 'left'; ctx.fillStyle = '#38bdf8';
  ctx.fillText(`CRS ${String(Math.round(hud.headingDeg) % 360).padStart(3, '0')}°`, 122, 29);
  ctx.textAlign = 'right'; ctx.fillStyle = '#4ade80';
  ctx.fillText('5 NM', 238, 29);

  // ── 3. CENTER: Primary Flight Display — ADI + IAS/RALT Tapes + Mini HSI (x: 252..388) ──
  bezel(252, 16, 136, 224);
  const ax = 320;
  const ay = 98;
  // IAS tape (left)
  ctx.fillStyle = '#0d141d'; ctx.fillRect(258, 30, 24, 132);
  ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1; ctx.strokeRect(258, 30, 24, 132);
  const spdPct = Math.max(0.02, Math.min(1, hud.airspeedKts / 140));
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(261, 159 - spdPct * 126, 5, spdPct * 126);
  ctx.fillStyle = '#f0f9ff'; ctx.font = '700 8.5px ui-monospace, monospace'; ctx.textAlign = 'center';
  ctx.fillText(`${Math.round(hud.airspeedKts)}`, 270, 98);
  ctx.fillStyle = '#38bdf8'; ctx.font = '700 6.5px ui-monospace, monospace';
  ctx.fillText('IAS', 270, 174);
  // RALT tape (right)
  ctx.fillStyle = '#0d141d'; ctx.fillRect(358, 30, 24, 132);
  ctx.strokeStyle = '#facc15'; ctx.lineWidth = 1; ctx.strokeRect(358, 30, 24, 132);
  const altPct = Math.max(0.02, Math.min(1, hud.radarAltFt / 400));
  ctx.fillStyle = '#facc15';
  ctx.fillRect(374, 159 - altPct * 126, 5, altPct * 126);
  ctx.fillStyle = '#fef9c3'; ctx.font = '700 8.5px ui-monospace, monospace';
  ctx.fillText(`${Math.round(hud.radarAltFt)}`, 370, 98);
  ctx.fillStyle = '#facc15'; ctx.font = '700 6.5px ui-monospace, monospace';
  ctx.fillText('RALT', 370, 174);
  // Circular ADI ball
  ctx.save();
  ctx.beginPath(); ctx.arc(ax, ay, 34, 0, Math.PI * 2); ctx.clip();
  ctx.translate(ax, ay);
  ctx.rotate(-hud.rollDeg * DEG2RAD);
  const py = Math.max(-18, Math.min(18, hud.pitchDeg * 1.2));
  ctx.fillStyle = '#0ea5e9'; ctx.fillRect(-46, -46 + py, 92, 46);
  ctx.fillStyle = '#73532d'; ctx.fillRect(-46, py, 92, 46);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(-40, py); ctx.lineTo(40, py); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(ax, ay, 34, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(ax - 14, ay); ctx.lineTo(ax - 4, ay); ctx.moveTo(ax + 4, ay); ctx.lineTo(ax + 14, ay); ctx.stroke();
  // Mini HSI compass below
  const hx = 320;
  const hy = 198;
  ctx.fillStyle = '#0c141d';
  ctx.beginPath(); ctx.arc(hx, hy, 31, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#475569'; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(hx, hy, 26, Math.PI * 1.25, Math.PI * 1.75); ctx.stroke();
  ctx.font = '700 10.5px ui-monospace, monospace'; ctx.textAlign = 'center';
  ctx.fillStyle = '#4ade80';
  ctx.fillText(`${String(Math.round(hud.headingDeg) % 360).padStart(3, '0')}°`, hx, hy + 4);
  ctx.fillStyle = '#38bdf8'; ctx.font = '700 6.5px ui-monospace, monospace';
  ctx.fillText('HSI', hx, hy - 12);

  // ── 4. INNER-RIGHT: 4 Glowing Circular Engine/Rotor Dials + Status Lamps (x: 396..524) ──
  bezel(396, 16, 128, 224);
  const liveNr = Math.max(0, Math.min(105, Math.round(hud.rotorNrPct)));
  const liveTot = Math.round(540 + (hud.torquePct / 100) * 215);
  const dials: [number, number, string, string, string, number][] = [
    [430, 68, `${liveTot}`, 'TOT°', liveTot > 730 ? '#facc15' : '#4ade80', Math.min(1, liveTot / 900)],
    [490, 68, `${liveNr}`, 'NR %', liveNr >= 96 ? '#38bdf8' : '#facc15', Math.min(1, liveNr / 105)],
    [430, 146, `${Math.round(hud.torquePct)}%`, 'TRQ', '#facc15', Math.min(1, hud.torquePct / 110)],
    [490, 146, '88%', 'FUEL', '#38bdf8', 0.88],
  ];
  for (const [dx, dy, val, lbl, col, pct] of dials) {
    ctx.fillStyle = '#0c131b';
    ctx.beginPath(); ctx.arc(dx, dy, 26, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#334155'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(dx, dy, 21, Math.PI * 0.78, Math.PI * (0.78 + pct * 1.44));
    ctx.stroke();
    ctx.font = '700 11px ui-monospace, monospace'; ctx.textAlign = 'center';
    ctx.fillStyle = '#f8fafc'; ctx.fillText(val, dx, dy + 4);
    ctx.font = '700 6.5px ui-monospace, monospace'; ctx.fillStyle = col;
    ctx.fillText(lbl, dx, dy + 14);
  }
  const phaseTxt =
    hud.phaseLabel === 'DECK SPOOL'
      ? 'SPOOL'
      : hud.phaseLabel === 'HOVER'
        ? 'HOVER'
        : hud.phaseLabel === 'DEPART'
          ? 'DEPART'
          : 'DECK GRN';
  const phaseCol = hud.phaseLabel === 'DECK SPOOL' ? '#facc15' : hud.phaseLabel === 'HOVER' ? '#38bdf8' : '#4ade80';
  const lamps: [string, string][] = [['ENG OK', '#4ade80'], ['AP ON', '#38bdf8'], [phaseTxt, phaseCol]];
  lamps.forEach(([txt, col], idx) => {
    const lx = 403 + idx * 39;
    ctx.fillStyle = '#0e1722'; ctx.fillRect(lx, 200, 36, 22);
    ctx.strokeStyle = col; ctx.lineWidth = 1.1; ctx.strokeRect(lx, 200, 36, 22);
    ctx.fillStyle = col; ctx.font = '700 5.5px ui-monospace, monospace';
    ctx.textAlign = 'center'; ctx.fillText(txt, lx + 18, 214);
  });

  // ── 5. FAR-RIGHT: Standby ADI + Tactical Vector Scope (x: 532..630) ──
  bezel(532, 20, 98, 214);
  // Small standby attitude dial
  ctx.save();
  ctx.beginPath(); ctx.arc(581, 68, 26, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = '#0284c7'; ctx.fillRect(555, 42, 52, 26);
  ctx.fillStyle = '#6b4c28'; ctx.fillRect(555, 68, 52, 26);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(555, 68); ctx.lineTo(607, 68); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(581, 68, 26, 0, Math.PI * 2); ctx.stroke();
  // Lower green/cyan compass radar rose
  const sx = 581;
  const sy = 166;
  ctx.strokeStyle = 'rgba(74,222,128,0.45)';
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(sx, sy, 34, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(sx, sy, 18, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(56,189,248,0.35)';
  ctx.beginPath();
  ctx.moveTo(sx - 34, sy); ctx.lineTo(sx + 34, sy);
  ctx.moveTo(sx, sy - 34); ctx.lineTo(sx, sy + 34);
  ctx.stroke();
  const sw = (t * 1.8) % (Math.PI * 2);
  ctx.strokeStyle = '#4ade80';
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(sx + Math.sin(sw) * 32, sy - Math.cos(sw) * 32);
  ctx.stroke();
}

function drawBridgeEcdis(ctx: CanvasRenderingContext2D, hud: FlightHudSnapshot, t: number) {
  const W = 768;
  const H = 192;
  ctx.fillStyle = '#0a1017';
  ctx.fillRect(0, 0, W, H);

  const bezel = (x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = '#060c13';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#2b3947';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(x, y, w, h);
  };

  // ── 1. PANE 0 (x: 0..192): ECDIS Nautical Chart ──
  bezel(6, 6, 180, 180);
  ctx.save();
  ctx.beginPath(); ctx.rect(8, 8, 176, 176); ctx.clip();
  ctx.fillStyle = '#144b7d';
  ctx.fillRect(8, 8, 176, 176);
  // Coastal shelf depth band
  ctx.fillStyle = '#246b9e';
  ctx.beginPath();
  ctx.moveTo(8, 40);
  ctx.quadraticCurveTo(96, 72, 84, 134);
  ctx.quadraticCurveTo(72, 168, 8, 184);
  ctx.closePath();
  ctx.fill();
  // Landmass green/olive contour
  ctx.fillStyle = '#4f8c60';
  ctx.beginPath();
  ctx.moveTo(8, 62);
  ctx.quadraticCurveTo(74, 86, 64, 138);
  ctx.quadraticCurveTo(52, 168, 8, 184);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8cb577';
  ctx.beginPath();
  ctx.moveTo(8, 84);
  ctx.quadraticCurveTo(46, 98, 36, 144);
  ctx.lineTo(8, 168);
  ctx.closePath();
  ctx.fill();
  // Cyan nautical grid
  ctx.strokeStyle = 'rgba(186,230,253,0.22)';
  ctx.lineWidth = 1;
  for (let gx = 42; gx < 180; gx += 34) { ctx.beginPath(); ctx.moveTo(gx, 8); ctx.lineTo(gx, 184); ctx.stroke(); }
  for (let gy = 44; gy < 180; gy += 34) { ctx.beginPath(); ctx.moveTo(8, gy); ctx.lineTo(184, gy); ctx.stroke(); }
  // Waypoint track & ownship marker
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 1.9;
  ctx.beginPath(); ctx.moveTo(96, 172); ctx.lineTo(126, 102); ctx.lineTo(158, 38); ctx.stroke();
  ctx.fillStyle = '#facc15';
  ctx.beginPath(); ctx.arc(126, 102, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath(); ctx.arc(96, 172, 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(4,12,24,0.78)';
  ctx.fillRect(8, 8, 176, 19);
  ctx.font = '700 9px ui-monospace, monospace';
  ctx.textAlign = 'left'; ctx.fillStyle = '#38bdf8';
  ctx.fillText('ECDIS · WOD', 14, 21);
  ctx.textAlign = 'right'; ctx.fillStyle = '#fbbf24';
  ctx.fillText(`${hud.windOverDeckKts.toFixed(0)}KT`, 178, 21);

  // ── 2. PANE 1 (x: 192..384): HDG / Attitude / Speed / Rudder PFD ──
  const p1 = 192;
  bezel(p1 + 6, 6, 180, 180);
  const hdg = Math.round(hud.fleetCourseDeg) % 360;
  ctx.fillStyle = '#0e1722'; ctx.fillRect(p1 + 12, 12, 168, 19);
  ctx.font = '700 10px ui-monospace, monospace'; ctx.textAlign = 'center';
  ctx.fillStyle = '#38bdf8';
  ctx.fillText(`HDG ${String(hdg).padStart(3, '0')}° TRUE`, p1 + 96, 25);
  // Speed tape (left)
  ctx.fillStyle = '#0c141d'; ctx.fillRect(p1 + 14, 38, 26, 106);
  ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.1; ctx.strokeRect(p1 + 14, 38, 26, 106);
  const sPct = Math.max(0.1, Math.min(1, hud.fleetSpeedKts / 34));
  ctx.fillStyle = '#38bdf8'; ctx.fillRect(p1 + 17, 141 - sPct * 100, 6, sPct * 100);
  ctx.fillStyle = '#f0f9ff'; ctx.font = '700 8.5px ui-monospace, monospace';
  ctx.fillText(`${hud.fleetSpeedKts.toFixed(0)}`, p1 + 29, 94);
  ctx.fillStyle = '#38bdf8'; ctx.font = '700 7px ui-monospace, monospace';
  ctx.fillText('KTS', p1 + 27, 155);
  // Rudder tape (right)
  ctx.fillStyle = '#0c141d'; ctx.fillRect(p1 + 152, 38, 26, 106);
  ctx.strokeStyle = '#4ade80'; ctx.strokeRect(p1 + 152, 38, 26, 106);
  const rPct = 0.5 + Math.sin(t * 0.35) * 0.22;
  ctx.fillStyle = '#4ade80'; ctx.fillRect(p1 + 168, 141 - rPct * 100, 6, 10);
  ctx.fillStyle = '#4ade80'; ctx.font = '700 7px ui-monospace, monospace';
  ctx.fillText('RUD', p1 + 165, 155);
  // Circular gyro attitude ball (perfect 1:1 circle synced to live carrier pitch/roll)
  const ax = p1 + 96;
  const ay = 92;
  ctx.save();
  ctx.beginPath(); ctx.arc(ax, ay, 40, 0, Math.PI * 2); ctx.clip();
  ctx.translate(ax, ay);
  ctx.rotate(-hud.rollDeg * DEG2RAD * 2.2);
  const bpy = Math.max(-16, Math.min(16, hud.pitchDeg * 2.2));
  ctx.fillStyle = '#0284c7'; ctx.fillRect(-52, -52 + bpy, 104, 52);
  ctx.fillStyle = '#7c5a2f'; ctx.fillRect(-52, bpy, 104, 52);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(-44, bpy); ctx.lineTo(44, bpy); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(ax, ay, 40, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(ax - 15, ay); ctx.lineTo(ax - 5, ay); ctx.moveTo(ax + 5, ay); ctx.lineTo(ax + 15, ay); ctx.stroke();
  // Bottom propulsion status strip
  ctx.fillStyle = '#0e1722'; ctx.fillRect(p1 + 20, 162, 152, 18);
  ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 1.2; ctx.strokeRect(p1 + 20, 162, 152, 18);
  ctx.fillStyle = '#4ade80'; ctx.font = '700 9px ui-monospace, monospace';
  ctx.fillText('AHEAD FULL · GREEN', p1 + 96, 174);

  // ── 3. PANE 2 (x: 384..576): Engine Gauges & Channel Inset ──
  const p2 = 384;
  bezel(p2 + 6, 6, 180, 180);
  ctx.font = '700 8px ui-monospace, monospace'; ctx.textAlign = 'left'; ctx.fillStyle = '#38bdf8';
  ctx.fillText('PROPULSION · RX 1/2', p2 + 14, 21);
  // Top 3 crisp circular engine RPM gauges
  for (let i = 0; i < 3; i++) {
    const gx = p2 + 40 + i * 56;
    const gy = 54;
    const pct = 0.78 + Math.sin(t * 0.9 + i) * 0.06;
    ctx.fillStyle = '#0c141d'; ctx.beginPath(); ctx.arc(gx, gy, 21, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#334155'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.strokeStyle = i === 1 ? '#38bdf8' : '#4ade80'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(gx, gy, 17, Math.PI * 0.8, Math.PI * (0.8 + pct * 1.4)); ctx.stroke();
    ctx.fillStyle = '#f8fafc'; ctx.font = '700 8.5px ui-monospace, monospace';
    ctx.textAlign = 'center'; ctx.fillText(`${Math.round(pct * 100)}`, gx, gy + 3);
  }
  // Shaft / reactor bars
  const eBars: [string, number, string][] = [
    ['PORT', 0.84, '#4ade80'],
    ['STBD', 0.82, '#4ade80'],
    ['STEAM', 0.91, '#38bdf8'],
  ];
  eBars.forEach(([lbl, p, col], idx) => {
    const by = 86 + idx * 14;
    ctx.textAlign = 'left'; ctx.fillStyle = '#94a3b8'; ctx.font = '700 7.5px ui-monospace, monospace';
    ctx.fillText(lbl, p2 + 14, by + 8);
    ctx.fillStyle = '#1e293b'; ctx.fillRect(p2 + 52, by + 2, 120, 7);
    ctx.fillStyle = col; ctx.fillRect(p2 + 52, by + 2, 120 * p, 7);
  });
  // Secondary coastal channel inset map at bottom
  ctx.fillStyle = '#7dd3fc'; ctx.fillRect(p2 + 14, 132, 164, 46);
  ctx.fillStyle = '#cfc394'; ctx.fillRect(p2 + 14, 132, 50, 46); ctx.fillRect(p2 + 126, 132, 52, 46);
  ctx.strokeStyle = '#1d4ed8'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(p2 + 95, 132); ctx.lineTo(p2 + 95, 178); ctx.stroke();
  ctx.fillStyle = '#0f172a'; ctx.font = '700 7px ui-monospace, monospace'; ctx.textAlign = 'center';
  ctx.fillText('TRANSIT CORRIDOR', p2 + 95, 174);

  // ── 4. PANE 3 (x: 576..768): ARPA Tactical Radar Scope ──
  const p3 = 576;
  bezel(p3 + 6, 6, 180, 180);
  const cx = p3 + 96;
  const cy = 98;
  const r = 64;
  ctx.fillStyle = '#041219';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(74,222,128,0.36)'; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.64, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.32, 0, Math.PI * 2); ctx.stroke();
  const sw = (t * 1.25) % (Math.PI * 2);
  ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.sin(sw) * r, cy - Math.cos(sw) * r); ctx.stroke();
  // Heading dashed vector + WOD amber vector
  ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.2; ctx.setLineDash([3, 3]);
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy - r); ctx.stroke();
  ctx.setLineDash([]);
  const wodAng = -0.18 + Math.sin(t * 0.4) * 0.08;
  ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 1.9;
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.sin(wodAng) * 44, cy - Math.cos(wodAng) * 44); ctx.stroke();
  // Fleet blips
  ctx.fillStyle = '#38bdf8'; ctx.fillRect(cx - 3, cy - 5, 6, 10);
  ctx.fillStyle = '#4ade80'; ctx.beginPath(); ctx.arc(cx + 26, cy - 16, 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.arc(cx - 32, cy - 20, 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(cx + 18, cy + 20, 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.font = '700 8.5px ui-monospace, monospace'; ctx.textAlign = 'left'; ctx.fillStyle = '#38bdf8';
  ctx.fillText('ARPA · 12NM', p3 + 14, 21);
  ctx.textAlign = 'right'; ctx.fillStyle = '#4ade80';
  ctx.fillText('LIVE', p3 + 178, 21);
  ctx.textAlign = 'center'; ctx.fillStyle = '#94a3b8';
  ctx.fillText(`${String(hdg).padStart(3, '0')}° T`, cx, 178);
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
  const heloScreen = makeDynamicScreen(640, 256, renderer);
  const bridgeScreen = makeDynamicScreen(768, 192, renderer);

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
    rotorNrPct: 100, phaseLabel: 'PATROL',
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
  // 2. PANORAMIC NAVAL ROTORCRAFT COCKPIT (Symmetric MH-60R layout:
  //    dark matte slate #1E262E, twin angled mullions + wipers, blue drop visors,
  //    curved single-texture overhead breaker console, wide 5-pane display cluster,
  //    narrow center FMS pedestal + white checklist, dual sticks/collectives, zero right obstruction)
  // ══════════════════════════════════════════════════════════════
  const heloCabin = new THREE.Group();
  heloCabin.visible = false;
  const heloRig = new THREE.Group();
  heloCabin.add(heloRig);

  const heloFrameMat = new THREE.MeshStandardMaterial({ color: 0x1e262e, roughness: 0.78, metalness: 0.24 });
  const heloGrabRedMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.48, metalness: 0.25 });
  const heloOverheadMat = new THREE.MeshStandardMaterial({
    map: heloOverheadTex,
    emissiveMap: heloOverheadTex,
    emissive: new THREE.Color(0xbae6fd),
    emissiveIntensity: 0.24,
    roughness: 0.72,
    metalness: 0.18,
    side: THREE.DoubleSide,
  });
  const heloPedestalMat = new THREE.MeshStandardMaterial({
    map: heloPedestalTex,
    emissiveMap: heloPedestalTex,
    emissive: new THREE.Color(0x93f5d4),
    emissiveIntensity: 0.28,
    roughness: 0.72,
    metalness: 0.16,
  });
  const paperMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.92, metalness: 0.0 });
  const visorBlueMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // Upper panoramic slate canopy brow tying overhead console & outer frames together
  const canopyBrow = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.06, 0.18), heloFrameMat);
  canopyBrow.position.set(0, 0.495, -0.94);
  heloRig.add(canopyBrow);

  // Twin translucent blue drop-down sun visors flanking overhead breaker console
  const visorGeo = new THREE.PlaneGeometry(0.28, 0.088);
  const visorL = new THREE.Mesh(visorGeo, visorBlueMat);
  visorL.position.set(-0.37, 0.43, -0.89);
  visorL.rotation.set(0.22, 0.12, 0.08);
  const visorR = new THREE.Mesh(visorGeo, visorBlueMat);
  visorR.position.set(0.37, 0.43, -0.89);
  visorR.rotation.set(0.22, -0.12, -0.08);
  heloRig.add(visorL, visorR);

  // Curved overhead switch/breaker console (1 mesh, 1 baked CanvasTexture — zero button loops)
  const overheadGeo = new THREE.PlaneGeometry(0.68, 0.29, 10, 3);
  const ohPos = overheadGeo.attributes.position;
  for (let i = 0; i < ohPos.count; i++) {
    const vx = ohPos.getX(i);
    const vy = ohPos.getY(i);
    const t = (vy + 0.145) / 0.29;
    const arch = 1 - (vx / 0.34) * (vx / 0.34);
    const nz = -0.56 - t * 0.38;
    const ny = 0.365 + Math.sin(t * Math.PI * 0.5) * 0.125 - (1 - arch) * 0.018;
    ohPos.setXYZ(i, vx, ny, nz);
  }
  overheadGeo.computeVertexNormals();
  const overheadConsole = new THREE.Mesh(overheadGeo, heloOverheadMat);
  heloRig.add(overheadConsole);

  // Twin angled gunmetal center canopy mullions framing wide unobstructed center windshield
  const mullionGeo = new THREE.BoxGeometry(0.036, 0.56, 0.052);
  const mullionL = new THREE.Mesh(mullionGeo, heloFrameMat);
  mullionL.position.set(-0.225, 0.24, -0.94);
  mullionL.rotation.set(0.14, 0, 0.14);
  const mullionR = new THREE.Mesh(mullionGeo, heloFrameMat);
  mullionR.position.set(0.225, 0.24, -0.94);
  mullionR.rotation.set(0.14, 0, -0.14);
  heloRig.add(mullionL, mullionR);

  // Subtle parked windshield wiper blades hugging inner lower edges of center windshield
  const wiperGeo = new THREE.BoxGeometry(0.008, 0.18, 0.009);
  const heloWiperL = new THREE.Mesh(wiperGeo, matteCarbonMat);
  heloWiperL.position.set(-0.185, 0.065, -0.96);
  heloWiperL.rotation.z = -0.16;
  const heloWiperR = new THREE.Mesh(wiperGeo, matteCarbonMat);
  heloWiperR.position.set(0.185, 0.065, -0.96);
  heloWiperR.rotation.z = 0.16;
  heloRig.add(heloWiperL, heloWiperR);

  // Slim far-outer panoramic side frames (leaves left & right ocean views wide open!)
  const outerGeo = new THREE.BoxGeometry(0.044, 1.05, 0.07);
  const outerL = new THREE.Mesh(outerGeo, heloFrameMat);
  outerL.position.set(-0.88, 0.04, -0.84);
  outerL.rotation.set(0.08, 0, -0.20);
  const outerR = new THREE.Mesh(outerGeo, heloFrameMat);
  outerR.position.set(0.88, 0.04, -0.84);
  outerR.rotation.set(0.08, 0, 0.20);
  heloRig.add(outerL, outerR);

  // Wide matte-slate multi-display instrument panel raised cleanly above pill bar & bottom dock
  const clusterGroup = new THREE.Group();
  clusterGroup.position.set(0, -0.145, -0.96);
  clusterGroup.rotation.x = -0.14;

  const stackShape = new THREE.Shape();
  stackShape.moveTo(-0.425, -0.125);
  stackShape.lineTo(-0.445, 0.072);
  stackShape.quadraticCurveTo(-0.435, 0.132, -0.355, 0.135);
  stackShape.lineTo(0.355, 0.135);
  stackShape.quadraticCurveTo(0.435, 0.132, 0.445, 0.072);
  stackShape.lineTo(0.425, -0.125);
  stackShape.closePath();
  const hStackGeo = new THREE.ExtrudeGeometry(stackShape, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.01,
    bevelSegments: 2,
  });
  const hStack = new THREE.Mesh(hStackGeo, heloFrameMat);
  hStack.position.set(0, 0, -0.16);

  const hHood = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.028, 0.23), matteCarbonMat);
  hHood.position.set(0, 0.14, -0.085);
  hHood.rotation.x = 0.05;

  // Compact centered standby magnetic compass pod atop glare shield
  const compassPod = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.042, 0.05), heloFrameMat);
  compassPod.position.set(0, 0.172, -0.025);

  // Single vivid 640x256 5-pane glass display (cyan/green accents)
  const heloMainFace = new THREE.Mesh(new THREE.PlaneGeometry(0.815, 0.228), heloScreenMat);
  heloMainFace.position.set(0, 0.0, 0.018);
  clusterGroup.add(hStack, hHood, compassPod, heloMainFace);
  heloRig.add(clusterGroup);

  // Narrow center avionics/radio/FMS pedestal tucked cleanly below console bezel
  const pedestal = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.64), heloPedestalMat);
  pedestal.position.set(0, -0.445, -0.64);
  pedestal.rotation.x = 0.24;
  // Crisp white folded checklist/clipboard on starboard edge of pedestal (matches reference!)
  const kneeboard = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.014, 0.19), paperMat);
  kneeboard.position.set(0.115, -0.415, -0.56);
  kneeboard.rotation.set(0.24, -0.04, 0.18);
  heloRig.add(pedestal, kneeboard);

  // Symmetric dual side-console ledges with subtle anodized red grab-handles
  const sideLedgeGeo = new THREE.BoxGeometry(0.24, 0.12, 0.62);
  const ledgeL = new THREE.Mesh(sideLedgeGeo, heloFrameMat);
  ledgeL.position.set(-0.62, -0.42, -0.62);
  ledgeL.rotation.set(0.12, 0.28, -0.14);
  const ledgeR = new THREE.Mesh(sideLedgeGeo, heloFrameMat);
  ledgeR.position.set(0.62, -0.42, -0.62);
  ledgeR.rotation.set(0.12, -0.28, 0.14);
  const grabGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.24, 6);
  const grabL = new THREE.Mesh(grabGeo, heloGrabRedMat);
  grabL.position.set(-0.64, -0.325, -0.62);
  grabL.rotation.set(Math.PI / 2 - 0.14, 0.28, 0);
  const grabR = new THREE.Mesh(grabGeo, heloGrabRedMat);
  grabR.position.set(0.64, -0.325, -0.62);
  grabR.rotation.set(Math.PI / 2 - 0.14, -0.28, 0);
  heloRig.add(ledgeL, ledgeR, grabL, grabR);

  // Dual sculpted control sticks (cyclic grips flanking pedestal symmetrically)
  const buildHeloCyclic = (px: number) => {
    const g = new THREE.Group();
    g.position.set(px, -0.46, -0.66);
    const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.032, 0.05, 8), rubberMat);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.014, 0.22, 8), darkMetalMat);
    shaft.position.y = 0.11;
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.068, 0.034), matteCarbonMat);
    grip.position.y = 0.22;
    const hat = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 6), redCapMat);
    hat.position.set(0, 0.256, 0.012);
    g.add(boot, shaft, grip, hat);
    heloRig.add(g);
    return g;
  };
  const heloCyclicL = buildHeloCyclic(-0.32);
  const heloCyclicR = buildHeloCyclic(0.32);

  // Dual low-profile collective levers nestled cleanly beside center pedestal
  const heloCollectiveGroup = new THREE.Group();
  heloCollectiveGroup.position.set(0, -0.455, -0.60);
  for (const sx of [-0.175, 0.175]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.22, 8), darkMetalMat);
    arm.position.set(sx, 0.06, -0.09);
    arm.rotation.x = 0.72;
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.026, 0.075), rubberMat);
    grip.position.set(sx, 0.125, -0.17);
    grip.rotation.x = -0.34;
    heloCollectiveGroup.add(arm, grip);
  }
  heloRig.add(heloCollectiveGroup);

  root.add(heloCabin);

  // ══════════════════════════════════════════════════════════════
  // 3. CVN-78 PANORAMIC BRIDGE WING CABIN (Slim outward-angled mullions,
  //    tucked upper-frame pantograph wipers, compact sloped wrap-around
  //    navigation console with 4 UV-cropped 1:1 ECDIS/PFD/Engine/ARPA panes
  //    clear above the pill bar, raised right-pedestal naval EOT throttle
  //    quadrant, red grab rails, brass compass binnacle & comms handsets)
  // ══════════════════════════════════════════════════════════════
  const bridgeCabin = new THREE.Group();
  bridgeCabin.visible = false;

  const bridgeSteelMat = new THREE.MeshStandardMaterial({ color: 0x24303c, roughness: 0.72, metalness: 0.30 });
  const bridgeTrimMat = new THREE.MeshStandardMaterial({ color: 0x334150, roughness: 0.58, metalness: 0.36 });
  const bridgeGrabRedMat = new THREE.MeshStandardMaterial({ color: 0xc22222, roughness: 0.42, metalness: 0.24 });

  // Watertight slim overhead bridge header wrapping Front + Port Wing + Starboard Wing (zero corner sky slivers)
  const bridgeHeader = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.095, 0.34), bridgeSteelMat);
  bridgeHeader.position.set(0, 0.548, -0.96);
  const headerTrim = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.014, 0.03), darkMetalMat);
  headerTrim.position.set(0, 0.502, -0.82);
  const wingHeaderGeo = new THREE.BoxGeometry(0.14, 0.095, 1.72);
  const portHeader = new THREE.Mesh(wingHeaderGeo, bridgeSteelMat);
  portHeader.position.set(-1.26, 0.548, -0.22);
  const stbdHeader = new THREE.Mesh(wingHeaderGeo, bridgeSteelMat);
  stbdHeader.position.set(1.26, 0.548, -0.22);
  // Diagonal corner gussets sealing the upper front-port & front-starboard joints completely
  const gussetGeo = new THREE.BoxGeometry(0.46, 0.10, 0.24);
  const portGusset = new THREE.Mesh(gussetGeo, bridgeSteelMat);
  portGusset.position.set(-1.12, 0.546, -0.88);
  portGusset.rotation.y = Math.PI / 4;
  const stbdGusset = new THREE.Mesh(gussetGeo, bridgeSteelMat);
  stbdGusset.position.set(1.12, 0.546, -0.88);
  stbdGusset.rotation.y = -Math.PI / 4;
  bridgeCabin.add(bridgeHeader, headerTrim, portHeader, stbdHeader, portGusset, stbdGusset);

  // Compact overhead breaker / switch console tucked neatly under the front brow (1 baked CanvasTexture)
  const bridgeOverhead = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.068, 0.145), bridgePanelMat);
  bridgeOverhead.position.set(0.04, 0.466, -0.81);
  bridgeOverhead.rotation.x = 0.56;
  bridgeCabin.add(bridgeOverhead);
  const ohGrabGeo = new THREE.CylinderGeometry(0.005, 0.005, 0.10, 6);
  const ohMountGeo = new THREE.BoxGeometry(0.012, 0.030, 0.012);
  for (const gx of [-0.11, 0.19]) {
    const gb = new THREE.Mesh(ohGrabGeo, darkMetalMat);
    gb.rotation.z = Math.PI / 2;
    gb.position.set(gx, 0.424, -0.76);
    const mL = new THREE.Mesh(ohMountGeo, darkMetalMat);
    mL.position.set(gx - 0.045, 0.440, -0.76);
    const mR = new THREE.Mesh(ohMountGeo, darkMetalMat);
    mR.position.set(gx + 0.045, 0.440, -0.76);
    bridgeCabin.add(gb, mL, mR);
  }

  // 4 Slim front window mullions angled outward + slender side-wing stanchions seated cleanly into headers & sills
  const bMullionGeo = new THREE.BoxGeometry(0.018, 0.90, 0.032);
  for (const [mx, rz] of [[-0.96, 0.10], [-0.31, 0.035], [0.31, -0.035], [0.96, -0.10]] as [number, number][]) {
    const m = new THREE.Mesh(bMullionGeo, bridgeSteelMat);
    m.position.set(mx, 0.16, -0.97);
    m.rotation.set(0.06, 0, rz);
    bridgeCabin.add(m);
  }
  const sideMullionGeo = new THREE.BoxGeometry(0.030, 0.86, 0.020);
  for (const [sx, sz, rx] of [[-1.24, -0.24, -0.04], [1.24, -0.24, -0.04], [-1.24, 0.50, 0.05], [1.24, 0.50, 0.05]] as [number, number, number][]) {
    const sm = new THREE.Mesh(sideMullionGeo, bridgeSteelMat);
    sm.position.set(sx, 0.17, sz);
    sm.rotation.set(rx, 0, 0);
    bridgeCabin.add(sm);
  }
  // Corner steel posts tightly joining front header to side headers (zero sky slivers)
  const cornerPostGeo = new THREE.BoxGeometry(0.036, 0.92, 0.036);
  for (const cx of [-1.22, 1.22]) {
    const cp = new THREE.Mesh(cornerPostGeo, bridgeSteelMat);
    cp.position.set(cx, 0.16, -0.94);
    bridgeCabin.add(cp);
  }

  // Flush header wiper motor bosses ONLY (zero hanging wiper bars or clipped flat glass planes!)
  const bossGeo = new THREE.BoxGeometry(0.026, 0.014, 0.022);
  for (const bx of [-0.56, 0, 0.56]) {
    const boss = new THREE.Mesh(bossGeo, matteCarbonMat);
    boss.position.set(bx, 0.498, -0.95);
    bridgeCabin.add(boss);
  }

  // ── Sleek Enclosed Bridge-Wing Side Ledges & Continuous Side Bulkheads (ZERO floating planks / rail gaps!) ──
  const sideSillGeo = new THREE.BoxGeometry(0.20, 0.048, 1.78);
  const sideCapGeo = new THREE.BoxGeometry(0.22, 0.016, 1.80);
  const sideBulkheadGeo = new THREE.BoxGeometry(0.08, 0.48, 1.78);
  for (const sign of [-1, 1]) {
    const sill = new THREE.Mesh(sideSillGeo, bridgeSteelMat);
    sill.position.set(sign * 1.22, -0.214, -0.18);
    const cap = new THREE.Mesh(sideCapGeo, bridgeTrimMat);
    cap.position.set(sign * 1.22, -0.186, -0.18);
    // Solid continuous lower side bulkhead anchored straight down to floor slab (y = -0.66)
    const bulkhead = new THREE.Mesh(sideBulkheadGeo, bridgeSteelMat);
    bulkhead.position.set(sign * 1.28, -0.43, -0.18);
    bridgeCabin.add(sill, cap, bulkhead);

    // Side red grab rail seated on solid flanged stanchions embedded into sill cap (zero gap!)
    const sRail = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.54, 6), bridgeGrabRedMat);
    sRail.rotation.x = Math.PI / 2;
    sRail.position.set(sign * 1.135, -0.148, -0.20);
    bridgeCabin.add(sRail);
    for (const bz of [-0.86, -0.22, 0.42]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.008, 0.046, 6), darkMetalMat);
      post.position.set(sign * 1.15, -0.171, bz);
      post.rotation.z = sign * -0.24;
      const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.016, 0.012, 8), darkMetalMat);
      flange.position.set(sign * 1.16, -0.184, bz);
      bridgeCabin.add(post, flange);
    }

    // Brass pelorus / bearing repeater bollard embedded flush into widened side ledge cap (zero floating seam!)
    const grp = new THREE.Group();
    grp.position.set(sign * 1.215, -0.188, -0.32);
    const baseFlange = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.064, 0.022, 12), darkMetalMat);
    baseFlange.position.y = 0.008;
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.046, 0.110, 12), bridgeSteelMat);
    ped.position.y = 0.066;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.007, 6, 14), brassMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.124;
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.018, 12), matteCarbonMat);
    dial.position.y = 0.118;
    grp.add(baseFlange, ped, ring, dial);
    bridgeCabin.add(grp);
  }

  // Solid interior bridge deck floor slab sealing the entire enclosed lower tub (y = -0.66)
  const floorSlab = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.06, 1.92), bridgeSteelMat);
  floorSlab.position.set(0, -0.66, -0.16);
  bridgeCabin.add(floorSlab);

  // ── Watertight Enclosed Sloped Forward Console (ZERO gaps, ZERO floating planks, clear above dock!) ──
  // Continuous sealed gunmetal front bulkhead wall running floor-to-brow wall-to-wall (-1.34..+1.34)
  const sealBacking = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.62, 0.14), bridgeSteelMat);
  sealBacking.position.set(0, -0.36, -1.035);
  bridgeCabin.add(sealBacking);

  // Center & angled wing console bodies overlapping cleanly with solid corner plugs (zero light leaks!)
  const consoleCenterBody = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.185, 0.26), bridgeSteelMat);
  consoleCenterBody.position.set(-0.01, -0.165, -0.985);
  consoleCenterBody.rotation.x = -0.38;
  const wingGeo = new THREE.BoxGeometry(0.88, 0.185, 0.26);
  const portWing = new THREE.Mesh(wingGeo, bridgeSteelMat);
  portWing.position.set(-0.85, -0.172, -0.915);
  portWing.rotation.set(-0.32, 0.24, 0);
  const stbdWing = new THREE.Mesh(wingGeo, bridgeSteelMat);
  stbdWing.position.set(0.83, -0.172, -0.915);
  stbdWing.rotation.set(-0.32, -0.24, 0);

  // Continuous 3-segment mitered glare-shield brow sealing top of console flush into both wing corners
  const browCenter = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.020, 0.09), matteCarbonMat);
  browCenter.position.set(-0.01, -0.052, -0.955);
  const browWingGeo = new THREE.BoxGeometry(0.88, 0.020, 0.09);
  const browPort = new THREE.Mesh(browWingGeo, matteCarbonMat);
  browPort.position.set(-0.86, -0.064, -0.890);
  browPort.rotation.y = 0.24;
  const browStbd = new THREE.Mesh(browWingGeo, matteCarbonMat);
  browStbd.position.set(0.84, -0.064, -0.890);
  browStbd.rotation.y = -0.24;
  // Solid corner plugs sealing brow transitions completely
  const plugGeo = new THREE.BoxGeometry(0.30, 0.24, 0.24);
  const portPlug = new THREE.Mesh(plugGeo, bridgeSteelMat);
  portPlug.position.set(-0.48, -0.165, -0.975);
  const stbdPlug = new THREE.Mesh(plugGeo, bridgeSteelMat);
  stbdPlug.position.set(0.46, -0.165, -0.975);
  bridgeCabin.add(consoleCenterBody, portWing, stbdWing, browCenter, browPort, browStbd, portPlug, stbdPlug);

  // 4 UV-cropped angled 1:1 display panes (ECDIS / HDG-Attitude / Engine / ARPA) clear above pill bar & dock
  const makeBridgePane = (uIdx: number, px: number, py: number, pz: number, ry: number) => {
    const paneGeo = new THREE.PlaneGeometry(0.172, 0.152);
    const uv = paneGeo.attributes.uv as THREE.BufferAttribute;
    const u0 = uIdx * 0.25;
    const u1 = u0 + 0.25;
    for (let i = 0; i < uv.count; i++) {
      uv.setX(i, uv.getX(i) < 0.5 ? u0 : u1);
    }
    uv.needsUpdate = true;
    const grp = new THREE.Group();
    grp.position.set(px, py, pz);
    grp.rotation.set(-0.36, ry, 0);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.190, 0.168, 0.024), matteCarbonMat);
    frame.position.z = -0.013;
    const screen = new THREE.Mesh(paneGeo, bridgeScreenMat);
    grp.add(frame, screen);
    bridgeCabin.add(grp);
  };
  makeBridgePane(0, -0.335, -0.130, -0.900, 0.15);
  makeBridgePane(1, -0.118, -0.126, -0.925, 0.05);
  makeBridgePane(2, 0.098, -0.126, -0.925, -0.05);
  makeBridgePane(3, 0.315, -0.130, -0.900, -0.15);

  // Solid grounded lower waist apron connecting console cleanly down into the deck floor (ZERO floating plank!)
  const lowerDeck = new THREE.Mesh(new THREE.BoxGeometry(2.56, 0.44, 0.30), bridgeSteelMat);
  lowerDeck.position.set(0, -0.44, -0.84);
  const waistPanel = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.024, 0.26), bridgePanelMat);
  waistPanel.position.set(0, -0.222, -0.83);
  waistPanel.rotation.x = 0.06;
  const coamingLip = new THREE.Mesh(new THREE.BoxGeometry(2.56, 0.018, 0.032), bridgeTrimMat);
  coamingLip.position.set(0, -0.214, -0.695);
  bridgeCabin.add(lowerDeck, waistPanel, coamingLip);

  const bridgeRailGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.30, 6);
  const fPostGeo = new THREE.CylinderGeometry(0.007, 0.008, 0.040, 6);
  const fFlangeGeo = new THREE.CylinderGeometry(0.014, 0.015, 0.010, 8);
  for (const [rx, ry, rz, ryRot] of [[-0.42, -0.184, -0.755, 0.14], [0.56, -0.184, -0.755, -0.14]] as [number, number, number, number][]) {
    const rGrp = new THREE.Group();
    rGrp.position.set(rx, ry, rz);
    rGrp.rotation.y = ryRot;
    const rRail = new THREE.Mesh(bridgeRailGeo, bridgeGrabRedMat);
    rRail.rotation.z = Math.PI / 2;
    for (const bx of [-0.115, 0.115]) {
      const post = new THREE.Mesh(fPostGeo, darkMetalMat);
      post.position.set(bx, -0.020, 0);
      const flange = new THREE.Mesh(fFlangeGeo, darkMetalMat);
      flange.position.set(bx, -0.036, 0);
      rGrp.add(post, flange);
    }
    rGrp.add(rRail);
    bridgeCabin.add(rGrp);
  }

  // Commanding Right-Pedestal Naval Engine-Order Telegraph (EOT) Quadrant grounded straight to the floor!
  const eotPedestal = new THREE.Group();
  eotPedestal.position.set(0.39, -0.205, -0.77);
  eotPedestal.rotation.set(-0.04, -0.18, 0);
  const eotHousing = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.48, 0.19), bridgeSteelMat);
  eotHousing.position.set(0, -0.196, 0);
  const eotTopPlate = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.012, 0.165), darkMetalMat);
  eotTopPlate.position.set(0, 0.044, 0);
  const eotGlowStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.125, 0.009, 0.012),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false }),
  );
  eotGlowStrip.position.set(0, 0.048, 0.068);
  const arcGeo = new THREE.TorusGeometry(0.052, 0.008, 6, 14, Math.PI * 0.92);
  for (const ax of [-0.036, 0.036]) {
    const arc = new THREE.Mesh(arcGeo, darkMetalMat);
    arc.rotation.y = Math.PI / 2;
    arc.rotation.z = 0.04;
    arc.position.set(ax, 0.045, -0.005);
    eotPedestal.add(arc);
  }
  eotPedestal.add(eotHousing, eotTopPlate, eotGlowStrip);

  const eotLeverGroup = new THREE.Group();
  eotLeverGroup.position.set(0, 0.046, -0.005);
  for (const ox of [-0.036, 0.036]) {
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.102, 0.016), darkMetalMat);
    stalk.position.set(ox, 0.048, -0.016);
    stalk.rotation.x = -0.32;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.018, 8), redCapMat);
    collar.position.set(ox, 0.086, -0.029);
    collar.rotation.z = Math.PI / 2;
    const tBar = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.054, 10), rubberMat);
    tBar.rotation.z = Math.PI / 2;
    tBar.position.set(ox, 0.096, -0.033);
    const tCapL = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.006, 8), brassMat);
    tCapL.rotation.z = Math.PI / 2;
    tCapL.position.set(ox - 0.026, 0.096, -0.033);
    const tCapR = tCapL.clone();
    tCapR.position.x = ox + 0.026;
    eotLeverGroup.add(stalk, collar, tBar, tCapL, tCapR);
  }
  eotPedestal.add(eotLeverGroup);
  bridgeCabin.add(eotPedestal);

  // Compact Ship's Helm wheel seated on grounded port pedestal running straight down to the floor
  const helmPed = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.44, 0.10), bridgeSteelMat);
  helmPed.position.set(-0.48, -0.415, -0.78);
  const helmGroup = new THREE.Group();
  helmGroup.position.set(-0.48, -0.188, -0.77);
  helmGroup.rotation.set(-0.28, 0.16, 0);
  const helmRim = new THREE.Mesh(new THREE.TorusGeometry(0.060, 0.008, 6, 16), darkMetalMat);
  const helmHub = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.019, 0.032, 8), brassMat);
  helmHub.rotation.x = Math.PI / 2;
  helmGroup.add(helmRim, helmHub);
  bridgeCabin.add(helmPed, helmGroup);

  // Starboard Brass Compass Binnacle seated FLUSH on a solid console plinth (zero gap!)
  const binnacle = new THREE.Group();
  binnacle.position.set(0.515, -0.074, -0.885);
  const binPlinth = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.058, 0.078, 12), bridgeSteelMat);
  binPlinth.position.y = -0.028;
  const binBase = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.040, 0.068, 10), darkMetalMat);
  binBase.position.y = 0.034;
  const binRing = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.007, 6, 16), brassMat);
  binRing.rotation.x = Math.PI / 2;
  binRing.position.y = 0.068;
  const binCap = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.018, 12), matteCarbonMat);
  binCap.position.y = 0.063;
  binnacle.add(binPlinth, binBase, binRing, binCap);
  bridgeCabin.add(binnacle);

  // Starboard & port comms handsets seated flush in cradles on the angled console wings
  const handsetCradleR = new THREE.Mesh(new THREE.BoxGeometry(0.040, 0.094, 0.042), darkMetalMat);
  handsetCradleR.position.set(0.645, -0.088, -0.870);
  handsetCradleR.rotation.y = -0.24;
  const handsetR = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.070, 4, 6), rubberMat);
  handsetR.position.set(0.641, -0.088, -0.850);
  handsetR.rotation.y = -0.24;
  const handsetCradleL = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.086, 0.040), darkMetalMat);
  handsetCradleL.position.set(-0.565, -0.118, -0.878);
  handsetCradleL.rotation.set(-0.22, 0.24, 0);
  const handsetL = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.064, 4, 6), rubberMat);
  handsetL.position.set(-0.561, -0.118, -0.860);
  handsetL.rotation.set(-0.22, 0.24, 0);
  bridgeCabin.add(handsetCradleR, handsetR, handsetCradleL, handsetL);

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
    bridgeCabin.quaternion.identity();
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
      const rz = -hud.rollDeg * DEG2RAD * 0.16;
      const rx = -entryPulse * 0.10 + hud.pitchDeg * DEG2RAD * 0.14;
      const spoolVib = hud.phaseLabel === 'DECK SPOOL' ? Math.sin(elapsed * 52) * 0.008 : 0;
      heloCyclicL.rotation.set(rx + spoolVib, 0, rz);
      heloCyclicR.rotation.set(rx + spoolVib, 0, rz);
      heloCollectiveGroup.rotation.x = 0.02 + entryPulse * 0.16 + (hud.torquePct / 100) * 0.05;
    } else if (mode === 'carrierCaptain') {
      // Subtle helm & EOT lever response when stepping onto the bridge wing
      helmGroup.rotation.z = Math.sin(elapsed * 0.28) * 0.08 + entryPulse * 0.22;
      eotLeverGroup.rotation.x = -0.04 - entryPulse * 0.24;
    }

    // Throttle procedural 2D CanvasTexture screen redraws to ~13.3 Hz (within 12–15 Hz budget)
    screenTimer += dt;
    if (screenTimer < 0.075) return;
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
