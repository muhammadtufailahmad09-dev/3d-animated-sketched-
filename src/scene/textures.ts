import * as THREE from 'three';

export interface ProceduralTextureSet {
  plazaColor: THREE.CanvasTexture;
  plazaBump: THREE.CanvasTexture;
  roadColor: THREE.CanvasTexture;
  sidewalkColor: THREE.CanvasTexture;
  windowColor: THREE.CanvasTexture;
  windowEmissive: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const aniso = Math.max(1, Math.min(8, maxAnisotropy));

  // 1. Plaza stone tiles (warm architectural travertine grid)
  const [plazaC, pCtx] = makeCanvas(512, 512);
  pCtx.fillStyle = '#9c9284';
  pCtx.fillRect(0, 0, 512, 512);
  const tile = 64;
  for (let y = 0; y < 512; y += tile) {
    for (let x = 0; x < 512; x += tile) {
      const shade = 148 + ((x * 7 + y * 13) % 20) - 10;
      pCtx.fillStyle = `rgb(${shade + 8}, ${shade}, ${shade - 10})`;
      pCtx.fillRect(x + 2, y + 2, tile - 4, tile - 4);
      // Subtle speckle
      pCtx.fillStyle = 'rgba(70,60,50,0.12)';
      for (let i = 0; i < 8; i++) {
        pCtx.fillRect(x + ((i * 19 + y) % (tile - 6)) + 3, y + ((i * 11 + x) % (tile - 6)) + 3, 2, 2);
      }
    }
  }
  pCtx.strokeStyle = 'rgba(65,58,48,0.42)';
  pCtx.lineWidth = 2;
  for (let i = 0; i <= 512; i += tile) {
    pCtx.beginPath();
    pCtx.moveTo(i, 0);
    pCtx.lineTo(i, 512);
    pCtx.stroke();
    pCtx.beginPath();
    pCtx.moveTo(0, i);
    pCtx.lineTo(512, i);
    pCtx.stroke();
  }
  const plazaColor = new THREE.CanvasTexture(plazaC);
  plazaColor.colorSpace = THREE.SRGBColorSpace;
  plazaColor.wrapS = plazaColor.wrapT = THREE.RepeatWrapping;
  plazaColor.repeat.set(6, 6);
  plazaColor.anisotropy = aniso;

  // Plaza bump map (linear)
  const [bumpC, bCtx] = makeCanvas(256, 256);
  bCtx.fillStyle = '#cfcfcf';
  bCtx.fillRect(0, 0, 256, 256);
  bCtx.strokeStyle = '#686868';
  bCtx.lineWidth = 3;
  for (let i = 0; i <= 256; i += 32) {
    bCtx.beginPath();
    bCtx.moveTo(i, 0);
    bCtx.lineTo(i, 256);
    bCtx.stroke();
    bCtx.beginPath();
    bCtx.moveTo(0, i);
    bCtx.lineTo(256, i);
    bCtx.stroke();
  }
  const plazaBump = new THREE.CanvasTexture(bumpC);
  plazaBump.wrapS = plazaBump.wrapT = THREE.RepeatWrapping;
  plazaBump.repeat.set(6, 6);
  plazaBump.anisotropy = aniso;

  // 2. Road asphalt with crisp dashed lane line
  const [roadC, rCtx] = makeCanvas(512, 256);
  rCtx.fillStyle = '#333740';
  rCtx.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 900; i++) {
    const v = 46 + (i % 20);
    rCtx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    rCtx.fillRect((i * 73) % 512, (i * 41) % 256, 2, 2);
  }
  // Edge lines
  rCtx.fillStyle = '#d4d8de';
  rCtx.fillRect(0, 12, 512, 6);
  rCtx.fillRect(0, 238, 512, 6);
  // Dashed center line
  rCtx.fillStyle = '#e8c468';
  for (let x = 16; x < 512; x += 96) {
    rCtx.fillRect(x, 123, 52, 10);
  }
  const roadColor = new THREE.CanvasTexture(roadC);
  roadColor.colorSpace = THREE.SRGBColorSpace;
  roadColor.wrapS = roadColor.wrapT = THREE.RepeatWrapping;
  roadColor.repeat.set(6, 1);
  roadColor.anisotropy = aniso;

  // 3. Sidewalk concrete
  const [swC, swCtx] = makeCanvas(256, 256);
  swCtx.fillStyle = '#b4b8bf';
  swCtx.fillRect(0, 0, 256, 256);
  swCtx.strokeStyle = 'rgba(70,74,82,0.22)';
  swCtx.lineWidth = 2;
  for (let i = 0; i <= 256; i += 64) {
    swCtx.beginPath();
    swCtx.moveTo(i, 0);
    swCtx.lineTo(i, 256);
    swCtx.stroke();
    swCtx.beginPath();
    swCtx.moveTo(0, i);
    swCtx.lineTo(256, i);
    swCtx.stroke();
  }
  const sidewalkColor = new THREE.CanvasTexture(swC);
  sidewalkColor.colorSpace = THREE.SRGBColorSpace;
  sidewalkColor.wrapS = sidewalkColor.wrapT = THREE.RepeatWrapping;
  sidewalkColor.repeat.set(10, 2);
  sidewalkColor.anisotropy = aniso;

  // 4. Stylized architectural windows (albedo + emissive for night scenes)
  const [winC, wCtx] = makeCanvas(256, 256);
  const [winE, eCtx] = makeCanvas(256, 256);
  wCtx.fillStyle = '#dfd9cf';
  wCtx.fillRect(0, 0, 256, 256);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, 256, 256);

  const cols = 4;
  const rows = 4;
  const cellW = 256 / cols;
  const cellH = 256 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const wx = c * cellW + 12;
      const wy = r * cellH + 10;
      const ww = cellW - 24;
      const wh = cellH - 22;
      // Window frame
      wCtx.fillStyle = '#4c5663';
      wCtx.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);
      // Glass gradient
      const g = wCtx.createLinearGradient(wx, wy, wx, wy + wh);
      g.addColorStop(0, '#4f6e88');
      g.addColorStop(1, '#2f4558');
      wCtx.fillStyle = g;
      wCtx.fillRect(wx, wy, ww, wh);
      // Subtle reflection diagonal
      wCtx.fillStyle = 'rgba(255,255,255,0.16)';
      wCtx.fillRect(wx + 4, wy + 4, ww * 0.35, 3);
      // Emissive warm lights on ~60% of windows
      if ((r * 3 + c * 5) % 5 !== 0) {
        eCtx.fillStyle = (r + c) % 3 === 0 ? '#ffd796' : '#f2be72';
        eCtx.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
      }
    }
  }
  const windowColor = new THREE.CanvasTexture(winC);
  windowColor.colorSpace = THREE.SRGBColorSpace;
  windowColor.wrapS = windowColor.wrapT = THREE.RepeatWrapping;
  windowColor.anisotropy = aniso;

  const windowEmissive = new THREE.CanvasTexture(winE);
  windowEmissive.colorSpace = THREE.SRGBColorSpace;
  windowEmissive.wrapS = windowEmissive.wrapT = THREE.RepeatWrapping;

  // 5. Soft radial contact shadow
  const [csC, csCtx] = makeCanvas(128, 128);
  const grad = csCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(12,16,24,0.62)');
  grad.addColorStop(0.55, 'rgba(12,16,24,0.22)');
  grad.addColorStop(1, 'rgba(12,16,24,0)');
  csCtx.fillStyle = grad;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(csC);

  return {
    plazaColor,
    plazaBump,
    roadColor,
    sidewalkColor,
    windowColor,
    windowEmissive,
    contactShadow,
    dispose: () => {
      plazaColor.dispose();
      plazaBump.dispose();
      roadColor.dispose();
      sidewalkColor.dispose();
      windowColor.dispose();
      windowEmissive.dispose();
      contactShadow.dispose();
    },
  };
}
