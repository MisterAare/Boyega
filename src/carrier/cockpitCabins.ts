import * as THREE from 'three';
import type { FlightHudSnapshot, FpvMode } from '../data/fleetData';

export interface CockpitCabinsRig {
  root: THREE.Group;
  jetCabin: THREE.Group;
  heloCabin: THREE.Group;
  bridgeCabin: THREE.Group;
  setActiveMode: (mode: FpvMode) => void;
  update: (mode: FpvMode, hud: FlightHudSnapshot, elapsed: number, dt: number) => void;
  dispose: () => void;
}

const DEG2RAD = Math.PI / 180;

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
  renderer?: THREE.WebGLRenderer,
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; tex: THREE.CanvasTexture } {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (renderer) tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  return { canvas, ctx, tex };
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
  ctx.fillStyle = '#061116';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#134e4a';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, W - 8, H - 8);
  ctx.beginPath(); ctx.moveTo(256, 8); ctx.lineTo(256, H - 8); ctx.stroke();

  // ── LEFT MFD: Artificial Horizon + RADALT ──
  const lx = 128;
  const ly = 122;
  ctx.save();
  ctx.beginPath(); ctx.arc(lx, ly, 78, 0, Math.PI * 2); ctx.clip();
  ctx.translate(lx, ly);
  ctx.rotate(-hud.rollDeg * DEG2RAD);
  const py = Math.max(-36, Math.min(36, hud.pitchDeg * 2.0));
  ctx.fillStyle = '#0e4f68'; ctx.fillRect(-100, -100 + py, 200, 100);
  ctx.fillStyle = '#25323c'; ctx.fillRect(-100, py, 200, 100);
  ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-90, py); ctx.lineTo(90, py); ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = '#5eead4'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(lx, ly, 78, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(lx - 24, ly); ctx.lineTo(lx - 8, ly);
  ctx.moveTo(lx + 8, ly); ctx.lineTo(lx + 24, ly);
  ctx.stroke();

  ctx.font = '700 12px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#5eead4';
  ctx.fillText(`HDG ${String(Math.round(hud.headingDeg) % 360).padStart(3, '0')}°`, lx, 26);
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(`RALT ${Math.round(hud.radarAltFt)} FT`, lx, 232);

  // ── RIGHT MFD: Rotorcraft Torque, RPM & Telemetry ──
  const gauges: [string, number, number, string, string][] = [
    ['TRQ %', 326, 98, `${Math.round(hud.torquePct)}%`, '#5eead4'],
    ['NR RPM', 442, 98, `${Math.round(100 + Math.sin(t * 2) * 0.6)}%`, '#34d399'],
  ];
  for (const [label, gx, gy, val, col] of gauges) {
    ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.arc(gx, gy, 38, Math.PI * 0.75, Math.PI * 2.25); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(gx, gy, 38, Math.PI * 0.75, Math.PI * (0.75 + 1.15));
    ctx.stroke();
    ctx.font = '700 15px ui-monospace, monospace';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(val, gx, gy + 6);
    ctx.font = '700 9px ui-monospace, monospace';
    ctx.fillStyle = '#99f6e4';
    ctx.fillText(label, gx, gy + 24);
  }

  ctx.textAlign = 'left';
  ctx.font = '700 11px ui-monospace, monospace';
  ctx.fillStyle = '#99f6e4';
  ctx.fillText(`IAS: ${Math.round(hud.airspeedKts)} KTS`, 284, 178);
  ctx.fillText('FLIR: TRACK', 284, 200);
  ctx.fillStyle = '#fbbf24';
  ctx.fillText('FUEL: 78%', 284, 224);
}

function drawBridgeEcdis(ctx: CanvasRenderingContext2D, hud: FlightHudSnapshot, t: number) {
  const W = 512;
  const H = 256;
  ctx.fillStyle = '#071626';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(56,189,248,0.45)';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, W - 8, H - 8);

  // Subtle nautical grid
  ctx.strokeStyle = 'rgba(56,189,248,0.12)';
  ctx.lineWidth = 1;
  for (let x = 48; x < 310; x += 48) {
    ctx.beginPath(); ctx.moveTo(x, 12); ctx.lineTo(x, H - 12); ctx.stroke();
  }
  for (let y = 48; y < H; y += 48) {
    ctx.beginPath(); ctx.moveTo(12, y); ctx.lineTo(310, y); ctx.stroke();
  }

  // ECDIS PPI Radar Rings & sweep on left 310px
  const cx = 160;
  const cy = 132;
  const r = 92;
  ctx.strokeStyle = 'rgba(52,245,168,0.3)';
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.62, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.3, 0, Math.PI * 2); ctx.stroke();

  const sw = (t * 1.35) % (Math.PI * 2);
  ctx.strokeStyle = 'rgba(52,245,168,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.sin(sw) * r, cy - Math.cos(sw) * r);
  ctx.stroke();

  // Heading vector
  ctx.strokeStyle = '#38bdf8';
  ctx.setLineDash([5, 4]);
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy - r); ctx.stroke();
  ctx.setLineDash([]);

  // Formation contacts
  ctx.fillStyle = '#38bdf8'; ctx.fillRect(cx - 4, cy - 7, 8, 14);
  ctx.fillStyle = '#22d3ee'; ctx.beginPath(); ctx.arc(cx + 38, cy - 16, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#60a5fa'; ctx.beginPath(); ctx.arc(cx - 48, cy - 26, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#34d399'; ctx.beginPath(); ctx.arc(cx - 32, cy + 8, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(cx + 22, cy + 20, 4, 0, Math.PI * 2); ctx.fill();

  // Right Navigation Status Pane
  ctx.strokeStyle = 'rgba(56,189,248,0.28)';
  ctx.beginPath(); ctx.moveTo(318, 12); ctx.lineTo(318, H - 12); ctx.stroke();

  ctx.textAlign = 'left';
  ctx.font = '700 12px ui-monospace, monospace';
  ctx.fillStyle = '#38bdf8';
  ctx.fillText('CVN-78 ECDIS / NAV', 332, 32);

  const rows: [string, string, string][] = [
    ['SPEED', `${hud.fleetSpeedKts.toFixed(1)} KTS`, '#e2e8f0'],
    ['COURSE', `${String(Math.round(hud.fleetCourseDeg) % 360).padStart(3, '0')}° T`, '#34f5a8'],
    ['WOD', `${hud.windOverDeckKts.toFixed(1)} KTS`, '#7dd3fc'],
    ['STATUS', 'AHEAD FULL', '#facc15'],
    ['DECK', 'GREEN OPS', '#4ade80'],
  ];
  rows.forEach(([k, v, c], i) => {
    const y = 72 + i * 34;
    ctx.font = '700 10px ui-monospace, monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(k, 332, y);
    ctx.font = '700 15px ui-monospace, monospace';
    ctx.fillStyle = c;
    ctx.fillText(v, 332, y + 17);
  });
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
  const heloPanelTex = makeStaticPanelTexture(renderer, 'helo');
  const bridgePanelTex = makeStaticPanelTexture(renderer, 'bridge');

  const jetPanelMat = new THREE.MeshStandardMaterial({
    map: jetPanelTex,
    emissiveMap: jetPanelTex,
    emissive: new THREE.Color(0x9bd7f5),
    emissiveIntensity: 0.36,
    roughness: 0.72,
    metalness: 0.15,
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

  const jetScreen = makeDynamicScreen(512, 256, renderer);
  const heloScreen = makeDynamicScreen(512, 256, renderer);
  const bridgeScreen = makeDynamicScreen(512, 256, renderer);

  const jetScreenMat = new THREE.MeshBasicMaterial({ map: jetScreen.tex, toneMapped: false });
  const heloScreenMat = new THREE.MeshBasicMaterial({ map: heloScreen.tex, toneMapped: false });
  const bridgeScreenMat = new THREE.MeshBasicMaterial({ map: bridgeScreen.tex, toneMapped: false });

  // Pre-seed all 3 screens once so frame 1 is instantly sharp
  const seedHud: FlightHudSnapshot = {
    mode: 'none', headingDeg: 0, pitchDeg: 0, rollDeg: 0,
    airspeedKts: 365, altitudeFt: 4500, radarAltFt: 230, torquePct: 74,
    fleetSpeedKts: 22.4, fleetCourseDeg: 0, windOverDeckKts: 28.5,
  };
  drawJetMfd(jetScreen.ctx, seedHud, 0);
  jetScreen.tex.needsUpdate = true;
  drawHeloMfd(heloScreen.ctx, seedHud, 0);
  heloScreen.tex.needsUpdate = true;
  drawBridgeEcdis(bridgeScreen.ctx, seedHud, 0);
  bridgeScreen.tex.needsUpdate = true;

  // ══════════════════════════════════════════════════════════════
  // 1. F-35C / F/A-18 FIGHTER JET COCKPIT (camera-local coords)
  // ══════════════════════════════════════════════════════════════
  const jetCabin = new THREE.Group();
  jetCabin.visible = false;

  // Curved matte carbon glare shield & dash coaming
  const dashShape = new THREE.Shape();
  dashShape.moveTo(-0.88, -0.58);
  dashShape.lineTo(-0.62, -0.22);
  dashShape.quadraticCurveTo(0, -0.11, 0.62, -0.22);
  dashShape.lineTo(0.88, -0.58);
  dashShape.closePath();
  const dashGeo = new THREE.ExtrudeGeometry(dashShape, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  const jetDash = new THREE.Mesh(dashGeo, matteCarbonMat);
  jetDash.position.set(0, -0.04, -1.24);
  jetCabin.add(jetDash);

  // Side consoles with baked backlit switch/dial panels
  const sideGeo = new THREE.BoxGeometry(0.36, 0.14, 0.92);
  const leftConsole = new THREE.Mesh(sideGeo, jetPanelMat);
  leftConsole.position.set(-0.66, -0.44, -0.82);
  leftConsole.rotation.set(0.14, 0.18, -0.12);
  const rightConsole = new THREE.Mesh(sideGeo, jetPanelMat);
  rightConsole.position.set(0.66, -0.44, -0.82);
  rightConsole.rotation.set(0.14, -0.18, 0.12);
  jetCabin.add(leftConsole, rightConsole);

  // Gold-edge tinted canopy bow arch framing the sky
  const canopyBow = new THREE.Mesh(
    new THREE.TorusGeometry(0.84, 0.038, 8, 28, Math.PI),
    matteCarbonMat,
  );
  canopyBow.position.set(0, 0.02, -0.92);
  canopyBow.scale.set(1.12, 0.88, 1);
  const canopyGoldEdge = new THREE.Mesh(
    new THREE.TorusGeometry(0.805, 0.011, 6, 28, Math.PI),
    goldTrimMat,
  );
  canopyGoldEdge.position.set(0, 0.02, -0.915);
  canopyGoldEdge.scale.set(1.12, 0.88, 1);
  jetCabin.add(canopyBow, canopyGoldEdge);

  // Wide Panoramic MFD Display bezel + live CanvasTexture screen
  const mfdBezel = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.36, 0.05), darkMetalMat);
  mfdBezel.position.set(0, -0.35, -0.89);
  mfdBezel.rotation.x = -0.24;
  const mfdFace = new THREE.Mesh(new THREE.PlaneGeometry(0.69, 0.31), jetScreenMat);
  mfdFace.position.set(0, -0.345, -0.86);
  mfdFace.rotation.x = -0.24;
  jetCabin.add(mfdBezel, mfdFace);

  // Transparent green HUD combiner glass sitting atop the glare shield
  const combinerGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(0.42, 0.25),
    new THREE.MeshBasicMaterial({
      color: 0x34f5a8,
      transparent: true,
      opacity: 0.08,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  combinerGlass.position.set(0, -0.02, -0.84);
  combinerGlass.rotation.x = -0.32;
  const combinerFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.27, 0.014), darkMetalMat);
  combinerFrameL.position.set(-0.215, -0.02, -0.84);
  combinerFrameL.rotation.x = -0.32;
  const combinerFrameR = combinerFrameL.clone();
  combinerFrameR.position.x = 0.215;
  jetCabin.add(combinerGlass, combinerFrameL, combinerFrameR);

  // Left Throttle Quadrant (rails + twin T-handles + amber detent lamp)
  const thrBase = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.32), darkMetalMat);
  thrBase.position.set(-0.56, -0.34, -0.78);
  thrBase.rotation.set(0.12, 0.14, 0);
  const thrArm = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.03), darkMetalMat);
  thrArm.position.set(-0.56, -0.27, -0.80);
  thrArm.rotation.x = -0.25;
  const thrGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.13, 8), rubberMat);
  thrGrip.rotation.z = Math.PI / 2;
  thrGrip.position.set(-0.56, -0.20, -0.82);
  jetCabin.add(thrBase, thrArm, thrGrip);

  // Sculpted HOTAS Control Stick (pivots subtly with roll/pitch!)
  const jetStick = new THREE.Group();
  jetStick.position.set(0.46, -0.46, -0.72);
  const stickBoot = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.09, 10), rubberMat);
  stickBoot.position.y = 0.04;
  const stickShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.24, 8), rubberMat);
  stickShaft.position.y = 0.15;
  const stickHead = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.075, 0.055), darkMetalMat);
  stickHead.position.set(0, 0.27, 0.01);
  const stickHat = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), redCapMat);
  stickHat.position.set(-0.01, 0.315, 0.015);
  jetStick.add(stickBoot, stickShaft, stickHead, stickHat);
  jetCabin.add(jetStick);

  // Ejection-seat yellow/black pull handle edge peeking at lower center
  const ejLoop = new THREE.Mesh(
    new THREE.TorusGeometry(0.042, 0.012, 6, 14),
    yellowAccentMat,
  );
  ejLoop.position.set(0, -0.50, -0.68);
  ejLoop.rotation.x = 0.5;
  jetCabin.add(ejLoop);

  root.add(jetCabin);

  // ══════════════════════════════════════════════════════════════
  // 2. MH-60R HELICOPTER COCKPIT (camera-local coords)
  // ══════════════════════════════════════════════════════════════
  const heloCabin = new THREE.Group();
  heloCabin.visible = false;

  // Wrap-around dark window mullions framing the panoramic bubble glass
  const mullionGeo = new THREE.BoxGeometry(0.042, 1.38, 0.06);
  const mCenter = new THREE.Mesh(mullionGeo, matteCarbonMat);
  mCenter.position.set(0, 0.02, -0.94);
  mCenter.scale.set(0.65, 1.0, 1.0);
  const mLeft = new THREE.Mesh(mullionGeo, matteCarbonMat);
  mLeft.position.set(-0.74, 0.0, -0.86);
  mLeft.rotation.z = -0.18;
  const mRight = new THREE.Mesh(mullionGeo, matteCarbonMat);
  mRight.position.set(0.74, 0.0, -0.86);
  mRight.rotation.z = 0.18;
  heloCabin.add(mCenter, mLeft, mRight);

  // Overhead circuit-breaker / switch console framing top of windshield
  const overheadBox = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.18, 0.42), heloPanelMat);
  overheadBox.position.set(0, 0.52, -0.86);
  overheadBox.rotation.x = 0.36;
  heloCabin.add(overheadBox);

  // Subtle translucent rotating rotor-blade blur strip right above windshield brow
  const heloRotorBlur = new THREE.Group();
  heloRotorBlur.position.set(0, 0.40, -0.98);
  const blurStripMat = new THREE.MeshBasicMaterial({
    color: 0x0f172a,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (let i = 0; i < 2; i++) {
    const blade = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.055), blurStripMat);
    blade.position.x = i === 0 ? -0.58 : 0.58;
    heloRotorBlur.add(blade);
  }
  heloCabin.add(heloRotorBlur);

  // Sloped lower instrument panel & center avionics pedestal
  const heloPanel = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.32, 0.46), matteCarbonMat);
  heloPanel.position.set(0, -0.36, -0.96);
  heloPanel.rotation.x = -0.16;
  heloCabin.add(heloPanel);

  // Dual glowing MFD screens mapped cleanly on lower panel
  const heloMfdFrame = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.29, 0.04), darkMetalMat);
  heloMfdFrame.position.set(0, -0.33, -0.74);
  heloMfdFrame.rotation.x = -0.22;
  const heloMfdFace = new THREE.Mesh(new THREE.PlaneGeometry(0.70, 0.25), heloScreenMat);
  heloMfdFace.position.set(0, -0.325, -0.715);
  heloMfdFace.rotation.x = -0.22;
  heloCabin.add(heloMfdFrame, heloMfdFace);

  // Center radio pedestal sloped between pilot seats
  const pedestal = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.44), heloPanelMat);
  pedestal.position.set(0, -0.49, -0.62);
  pedestal.rotation.x = 0.22;
  heloCabin.add(pedestal);

  // Dual cyclic control sticks (left & right seats)
  const heloCyclic = new THREE.Group();
  heloCyclic.position.set(0.28, -0.50, -0.66);
  const cycShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.25, 8), rubberMat);
  cycShaft.position.y = 0.12;
  const cycGrip = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.068, 0.042), darkMetalMat);
  cycGrip.position.y = 0.25;
  heloCyclic.add(cycShaft, cycGrip);
  const heloCyclicL = heloCyclic.clone();
  heloCyclicL.position.x = -0.28;
  heloCabin.add(heloCyclic, heloCyclicL);

  // Collective pitch lever on left flank
  const colShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.36, 8), darkMetalMat);
  colShaft.position.set(-0.56, -0.40, -0.70);
  colShaft.rotation.x = 0.85;
  const colHead = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.045, 0.095), rubberMat);
  colHead.position.set(-0.56, -0.29, -0.84);
  const colLatch = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.016, 0.04), yellowAccentMat);
  colLatch.position.set(-0.56, -0.26, -0.86);
  heloCabin.add(colShaft, colHead, colLatch);

  // Subtle metallic anti-torque rudder pedal hints low below console
  for (const sx of [-0.22, -0.10, 0.10, 0.22]) {
    const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.09, 0.02), darkMetalMat);
    pedal.position.set(sx, -0.52, -0.86);
    pedal.rotation.x = -0.4;
    heloCabin.add(pedal);
  }

  root.add(heloCabin);

  // ══════════════════════════════════════════════════════════════
  // 3. CVN-78 CARRIER CAPTAIN'S BRIDGE CABIN (camera-local coords)
  // ══════════════════════════════════════════════════════════════
  const bridgeCabin = new THREE.Group();
  bridgeCabin.visible = false;

  // Overhead steel soffit / bridge eyebrow
  const bridgeHeader = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.18, 0.42), navalSteelMat);
  bridgeHeader.position.set(0, 0.56, -1.02);
  bridgeCabin.add(bridgeHeader);

  // Angled matte-grey structural window mullions framing 3 panoramic panes
  const bMullionGeo = new THREE.BoxGeometry(0.055, 1.38, 0.08);
  for (const [mx, rz] of [[-0.96, -0.05], [-0.46, 0.0], [0.46, 0.0], [0.96, 0.05]] as [number, number][]) {
    const m = new THREE.Mesh(bMullionGeo, navalSteelMat);
    m.position.set(mx, 0.0, -1.02);
    m.rotation.z = rz;
    bridgeCabin.add(m);
  }

  // Subtle window glass tint sheen (single ultra-light layer, depthWrite: false)
  const bridgeGlassTint = new THREE.Mesh(
    new THREE.PlaneGeometry(2.1, 1.05),
    new THREE.MeshBasicMaterial({
      color: 0x93c5fd,
      transparent: true,
      opacity: 0.035,
      depthWrite: false,
    }),
  );
  bridgeGlassTint.position.set(0, 0.06, -1.06);
  bridgeCabin.add(bridgeGlassTint);

  // 2 Articulated Overhead Windshield Wipers
  const makeWiper = (px: number) => {
    const piv = new THREE.Group();
    piv.position.set(px, 0.48, -0.99);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.28, 0.012), matteCarbonMat);
    arm.position.y = -0.14;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.18, 0.014), rubberMat);
    blade.position.y = -0.24;
    piv.add(arm, blade);
    bridgeCabin.add(piv);
    return piv;
  };
  const wiperL = makeWiper(-0.68);
  const wiperR = makeWiper(0.68);

  // Wide Sloped Dark-Naval Steel Forward Helm & Navigation Console
  const bConsole = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.30, 0.56), bridgePanelMat);
  bConsole.position.set(0, -0.44, -0.96);
  bConsole.rotation.x = -0.22;
  bridgeCabin.add(bConsole);

  // Crisp Live ECDIS Chart / Radar Screen
  const ecdisFrame = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.29, 0.045), darkMetalMat);
  ecdisFrame.position.set(0.02, -0.34, -0.82);
  ecdisFrame.rotation.x = -0.26;
  const ecdisFace = new THREE.Mesh(new THREE.PlaneGeometry(0.51, 0.25), bridgeScreenMat);
  ecdisFace.position.set(0.02, -0.335, -0.795);
  ecdisFace.rotation.x = -0.26;
  bridgeCabin.add(ecdisFrame, ecdisFace);

  // Compact Ship's Steering Wheel / Helm on left-center plinth
  const helmGroup = new THREE.Group();
  helmGroup.position.set(-0.46, -0.31, -0.74);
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

  // Illuminated Engine-Order Telegraph (EOT) twin throttle levers
  const eotBase = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.20), darkMetalMat);
  eotBase.position.set(0.42, -0.35, -0.78);
  eotBase.rotation.x = -0.18;
  bridgeCabin.add(eotBase);
  for (const ox of [0.385, 0.455]) {
    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.14, 0.02), darkMetalMat);
    lever.position.set(ox, -0.28, -0.80);
    lever.rotation.x = -0.34;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), redCapMat);
    cap.position.set(ox, -0.21, -0.825);
    bridgeCabin.add(lever, cap);
  }

  // Communication Handset resting in cradle
  const handset = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.12, 4, 6), rubberMat);
  handset.rotation.z = Math.PI / 2;
  handset.position.set(-0.26, -0.30, -0.78);
  bridgeCabin.add(handset);

  // Brass & Matte-Black "Big Eyes" Binocular Mount on starboard bridge wing rail
  const binoMount = new THREE.Group();
  binoMount.position.set(0.72, -0.23, -0.88);
  const binoPost = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.22, 8), darkMetalMat);
  binoPost.position.y = -0.06;
  const binoYoke = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.024, 0.03), brassMat);
  binoYoke.position.y = 0.05;
  binoMount.add(binoPost, binoYoke);
  for (const bx of [-0.038, 0.038]) {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.028, 0.20, 10), rubberMat);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(bx, 0.075, -0.04);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.021, 0.004, 6, 10), brassMat);
    ring.position.set(bx, 0.075, 0.055);
    binoMount.add(tube, ring);
  }
  bridgeCabin.add(binoMount);

  root.add(bridgeCabin);

  let screenTimer = 0;

  const setActiveMode = (mode: FpvMode) => {
    jetCabin.visible = mode === 'jetPilot';
    heloCabin.visible = mode === 'heloPilot';
    bridgeCabin.visible = mode === 'carrierCaptain';
  };

  const update = (mode: FpvMode, hud: FlightHudSnapshot, elapsed: number, dt: number) => {
    if (mode === 'none') return;

    // Lightweight animated hardware kinematics (zero allocations)
    if (mode === 'jetPilot') {
      jetStick.rotation.z = -hud.rollDeg * DEG2RAD * 0.28;
      jetStick.rotation.x = hud.pitchDeg * DEG2RAD * 0.25;
    } else if (mode === 'heloPilot') {
      heloRotorBlur.position.x = Math.sin(elapsed * 26) * 0.26;
      heloCyclic.rotation.z = -hud.rollDeg * DEG2RAD * 0.16;
      heloCyclicL.rotation.z = heloCyclic.rotation.z;
    } else if (mode === 'carrierCaptain') {
      const wAng = Math.sin(elapsed * 1.45) * 0.42;
      wiperL.rotation.z = wAng;
      wiperR.rotation.z = wAng;
      helmGroup.rotation.z = Math.sin(elapsed * 0.28) * 0.08;
    }

    // Throttle procedural 2D CanvasTexture screen redraws to ~12 Hz for rock-solid 60 FPS
    screenTimer += dt;
    if (screenTimer < 0.083) return;
    screenTimer = 0;

    if (mode === 'jetPilot') {
      drawJetMfd(jetScreen.ctx, hud, elapsed);
      jetScreen.tex.needsUpdate = true;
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
    heloPanelTex.dispose();
    bridgePanelTex.dispose();
    jetScreen.tex.dispose();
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
