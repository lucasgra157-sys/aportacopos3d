import * as THREE from 'three';
import type { CupDesignPreset, CupPatternId, LatteArtId } from '../types/studio';

export const STITCH_W = 0.62;
const STITCHES = 6;

export class TextureLibrary {
  private maxAnisotropy: number;
  private stitchCanvas: HTMLCanvasElement;
  private stitchCache = new Map<string, THREE.CanvasTexture>();
  private cupTextures = new Map<
    string,
    { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture }
  >();
  private disposables: THREE.Texture[] = [];

  constructor(maxAnisotropy = 8) {
    this.maxAnisotropy = Math.min(maxAnisotropy, 16);
    this.stitchCanvas = this.createStitchCanvas();
  }

  private createStitchCanvas(): HTMLCanvasElement {
    const S = 256;
    const c = document.createElement('canvas');
    c.width = S;
    c.height = S;
    const g = c.getContext('2d')!;
    g.fillStyle = '#a0a0a0';
    g.fillRect(0, 0, S, S);
    const cw = S / STITCHES;
    g.lineCap = 'round';
    for (let r = 0; r < STITCHES; r++) {
      for (let i = 0; i < STITCHES; i++) {
        const cx = (i + (r % 2 ? 0.5 : 0)) * cw + cw / 2;
        const cy = r * cw + cw / 2;
        for (const dx of [-S, 0, S]) {
          for (const s of [-1, 1]) {
            g.beginPath();
            g.moveTo(cx + dx + s * cw * 0.34, cy - cw * 0.38);
            g.quadraticCurveTo(
              cx + dx + s * cw * 0.14,
              cy + cw * 0.02,
              cx + dx,
              cy + cw * 0.38,
            );
            g.strokeStyle = '#5a5a5a';
            g.lineWidth = cw * 0.38;
            g.stroke();
            g.strokeStyle = '#dcdcdc';
            g.lineWidth = cw * 0.28;
            g.stroke();
            g.strokeStyle = '#ffffff';
            g.lineWidth = cw * 0.1;
            g.stroke();
          }
        }
      }
    }
    return c;
  }

  getStitchTex(rx: number, ry: number, srgb: boolean): THREE.CanvasTexture {
    const key = `${rx}x${ry}_${srgb ? 'srgb' : 'lin'}`;
    const existing = this.stitchCache.get(key);
    if (existing) return existing;

    const tex = new THREE.CanvasTexture(this.stitchCanvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.anisotropy = this.maxAnisotropy;
    this.stitchCache.set(key, tex);
    this.disposables.push(tex);
    return tex;
  }

  createRoomBackdropTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const g = c.getContext('2d')!;
    const grd = g.createLinearGradient(0, 0, 0, 512);
    grd.addColorStop(0, '#f7ecd8');
    grd.addColorStop(1, '#d4af7d');
    g.fillStyle = grd;
    g.fillRect(0, 0, 512, 512);

    g.filter = 'blur(24px)';
    const blob = (
      x: number,
      y: number,
      rx: number,
      ry: number,
      col: string,
    ) => {
      g.fillStyle = col;
      g.beginPath();
      g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      g.fill();
    };
    blob(65, 185, 80, 155, '#b6834e');
    blob(255, 115, 120, 95, '#688a45');
    blob(330, 165, 75, 65, '#92b35d');
    blob(445, 130, 95, 120, '#96663a');
    blob(470, 55, 65, 50, '#fff7e6');

    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    this.disposables.push(t);
    return t;
  }

  createWoodTableTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 512;
    const g = c.getContext('2d')!;
    g.fillStyle = '#cc9d66';
    g.fillRect(0, 0, 1024, 512);

    const planks = 6;
    const ph = 512 / planks;
    for (let p = 0; p < planks; p++) {
      const hue = 31 + ((p * 3) % 6);
      const sat = 42 + ((p * 5) % 9);
      const lit = 58 + ((p * 4) % 8);
      g.fillStyle = `hsl(${hue}, ${sat}%, ${lit}%)`;
      g.fillRect(0, p * ph, 1024, ph);

      for (let i = 0; i < 85; i++) {
        g.strokeStyle = `rgba(110, 68, 28, ${0.04 + (i % 5) * 0.022})`;
        g.lineWidth = 0.4 + (i % 4) * 0.35;
        const y = p * ph + ((i * 19.7) % ph);
        g.beginPath();
        g.moveTo(0, y);
        g.bezierCurveTo(
          320,
          y + Math.sin(i) * 4,
          700,
          y - Math.cos(i) * 4,
          1024,
          y + Math.sin(i * 0.5) * 2,
        );
        g.stroke();
      }
      g.fillStyle = 'rgba(84, 52, 22, 0.3)';
      g.fillRect(0, p * ph, 1024, 2);
    }

    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = this.maxAnisotropy;
    this.disposables.push(t);
    return t;
  }

  createContactShadowTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(64, 64, 12, 64, 64, 62);
    grad.addColorStop(0, 'rgba(35, 22, 10, 0.55)');
    grad.addColorStop(0.65, 'rgba(35, 22, 10, 0.22)');
    grad.addColorStop(1, 'rgba(35, 22, 10, 0.0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    this.disposables.push(t);
    return t;
  }

  getCupTextures(design: CupDesignPreset): {
    map: THREE.CanvasTexture;
    bumpMap: THREE.CanvasTexture;
  } {
    const existing = this.cupTextures.get(design.id);
    if (existing) return existing;

    const size = 512;
    const colorCanvas = document.createElement('canvas');
    colorCanvas.width = size;
    colorCanvas.height = size;
    const cg = colorCanvas.getContext('2d')!;

    const bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = size;
    bumpCanvas.height = size;
    const bg = bumpCanvas.getContext('2d')!;

    // Base fill
    cg.fillStyle = design.baseColor;
    cg.fillRect(0, 0, size, size);

    bg.fillStyle = '#808080';
    bg.fillRect(0, 0, size, size);

    // Subtle ceramic speckle across all cups
    for (let i = 0; i < 420; i++) {
      const sx = ((i * 73) % 509) + 1;
      const sy = ((i * 137) % 509) + 1;
      const sr = 0.6 + (i % 3) * 0.5;
      cg.fillStyle =
        i % 2 === 0 ? 'rgba(60,40,25,0.12)' : 'rgba(255,255,255,0.16)';
      cg.beginPath();
      cg.arc(sx, sy, sr, 0, Math.PI * 2);
      cg.fill();
    }

    this.drawCupPattern(design.id, cg, bg, size);

    const map = new THREE.CanvasTexture(colorCanvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.ClampToEdgeWrapping;
    map.anisotropy = this.maxAnisotropy;

    const bumpMap = new THREE.CanvasTexture(bumpCanvas);
    bumpMap.colorSpace = THREE.NoColorSpace;
    bumpMap.wrapS = THREE.RepeatWrapping;
    bumpMap.wrapT = THREE.ClampToEdgeWrapping;
    bumpMap.anisotropy = this.maxAnisotropy;

    const pair = { map, bumpMap };
    this.cupTextures.set(design.id, pair);
    this.disposables.push(map, bumpMap);
    return pair;
  }

  private drawStar(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    outerR: number,
    innerR: number,
    points = 5,
  ) {
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (i * Math.PI) / points - Math.PI / 2;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  }

  private drawHeart(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    s: number,
  ) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + s * 0.35);
    ctx.bezierCurveTo(cx - s, cy - s * 0.35, cx - s * 0.5, cy - s, cx, cy - s * 0.38);
    ctx.bezierCurveTo(cx + s * 0.5, cy - s, cx + s, cy - s * 0.35, cx, cy + s * 0.35);
    ctx.closePath();
    ctx.fill();
  }

  private drawCupPattern(
    id: CupPatternId,
    cg: CanvasRenderingContext2D,
    bg: CanvasRenderingContext2D,
    S: number,
  ) {
    if (id === 'stars') {
      // Golden stars, sparkles & crescent moons (raised embossed stars)
      const cols = 6;
      const rows = 4;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = ((c + (r % 2 ? 0.5 : 0)) / cols) * S;
          const y = 70 + r * 95;
          for (const dx of [-S, 0, S]) {
            if (c % 2 === 0) {
              cg.fillStyle = '#ffd54f';
              this.drawStar(cg, x + dx, y, 22, 10, 5);
              cg.fillStyle = '#fff5bd';
              this.drawStar(cg, x + dx, y, 10, 4.5, 5);

              bg.fillStyle = '#d8d8d8';
              this.drawStar(bg, x + dx, y, 22, 10, 5);
            } else {
              // Crescent moon
              cg.fillStyle = '#ffe58f';
              cg.beginPath();
              cg.arc(x + dx, y, 18, 0, Math.PI * 2);
              cg.fill();
              cg.fillStyle = '#233d7b';
              cg.beginPath();
              cg.arc(x + dx + 8, y - 5, 15, 0, Math.PI * 2);
              cg.fill();

              bg.fillStyle = '#cfcfcf';
              bg.beginPath();
              bg.arc(x + dx, y, 17, 0, Math.PI * 2);
              bg.fill();
            }
          }
        }
      }
      // Subtle horizontal spiral ribs in bump
      bg.strokeStyle = '#9a9a9a';
      bg.lineWidth = 3;
      for (let y = 40; y < S; y += 26) {
        bg.beginPath();
        bg.moveTo(0, y);
        bg.lineTo(S, y);
        bg.stroke();
      }
    } else if (id === 'rainbow') {
      // Wavy rainbow bands + fluffy clouds
      const rainbow = [
        '#ef476f',
        '#f78c6b',
        '#ffd166',
        '#06d6a0',
        '#118ab2',
        '#8338ec',
      ];
      rainbow.forEach((col, idx) => {
        const yBase = 110 + idx * 32;
        cg.strokeStyle = col;
        cg.lineWidth = 22;
        cg.beginPath();
        for (let x = 0; x <= S; x += 8) {
          const y = yBase + Math.sin((x / S) * Math.PI * 4) * 18;
          if (x === 0) cg.moveTo(x, y);
          else cg.lineTo(x, y);
        }
        cg.stroke();

        bg.strokeStyle = idx % 2 === 0 ? '#bcbcbc' : '#646464';
        bg.lineWidth = 18;
        bg.beginPath();
        for (let x = 0; x <= S; x += 8) {
          const y = yBase + Math.sin((x / S) * Math.PI * 4) * 18;
          if (x === 0) bg.moveTo(x, y);
          else bg.lineTo(x, y);
        }
        bg.stroke();
      });
      // Cute clouds on top band
      for (const cx of [85, 256, 425]) {
        cg.fillStyle = '#ffffff';
        bg.fillStyle = '#dcdcdc';
        for (const [ox, oy, rr] of [
          [-20, 4, 15],
          [0, -4, 19],
          [20, 4, 15],
        ]) {
          cg.beginPath();
          cg.arc(cx + ox, 70 + oy, rr, 0, Math.PI * 2);
          cg.fill();
          bg.beginPath();
          bg.arc(cx + ox, 70 + oy, rr, 0, Math.PI * 2);
          bg.fill();
        }
      }
    } else if (id === 'polka') {
      // Tactile raised multicolor polka dots
      const dotCols = [
        '#ef476f',
        '#ffd166',
        '#06d6a0',
        '#118ab2',
        '#9b5de5',
        '#f77f00',
      ];
      const cols = 6;
      const rows = 5;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const cx = ((c + (r % 2 ? 0.5 : 0)) / cols) * S;
          const cy = 55 + r * 92;
          const col = dotCols[(r * cols + c) % dotCols.length];
          for (const dx of [-S, 0, S]) {
            cg.fillStyle = col;
            cg.beginPath();
            cg.arc(cx + dx, cy, 22, 0, Math.PI * 2);
            cg.fill();

            // Specular highlight painted softly + tactile dome bump
            const rad = bg.createRadialGradient(
              cx + dx,
              cy,
              2,
              cx + dx,
              cy,
              23,
            );
            rad.addColorStop(0, '#ffffff');
            rad.addColorStop(0.85, '#b8b8b8');
            rad.addColorStop(1, '#808080');
            bg.fillStyle = rad;
            bg.beginPath();
            bg.arc(cx + dx, cy, 23, 0, Math.PI * 2);
            bg.fill();
          }
        }
      }
    } else if (id === 'hearts') {
      // Hearts & smiling faces on quilted diamond texture
      bg.strokeStyle = '#5a5a5a';
      bg.lineWidth = 5;
      for (let i = -S; i < S * 2; i += 64) {
        bg.beginPath();
        bg.moveTo(i, 0);
        bg.lineTo(i + S, S);
        bg.stroke();
        bg.beginPath();
        bg.moveTo(i + S, 0);
        bg.lineTo(i, S);
        bg.stroke();
      }
      const rows = 3;
      const cols = 4;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const cx = ((c + 0.5) / cols) * S;
          const cy = 95 + r * 145;
          if ((r + c) % 2 === 0) {
            cg.fillStyle = '#e63956';
            this.drawHeart(cg, cx, cy, 28);
            bg.fillStyle = '#e2e2e2';
            this.drawHeart(bg, cx, cy, 28);
          } else {
            // Happy sun/smile circle
            cg.fillStyle = '#ffbe0b';
            cg.beginPath();
            cg.arc(cx, cy, 25, 0, Math.PI * 2);
            cg.fill();
            cg.fillStyle = '#3b2a1c';
            cg.beginPath();
            cg.arc(cx - 8, cy - 5, 3.2, 0, Math.PI * 2);
            cg.arc(cx + 8, cy - 5, 3.2, 0, Math.PI * 2);
            cg.fill();
            cg.strokeStyle = '#3b2a1c';
            cg.lineWidth = 3;
            cg.beginPath();
            cg.arc(cx, cy + 1, 11, 0.2, Math.PI - 0.2);
            cg.stroke();

            bg.fillStyle = '#dadada';
            bg.beginPath();
            bg.arc(cx, cy, 25, 0, Math.PI * 2);
            bg.fill();
          }
        }
      }
    } else if (id === 'leaves') {
      // Botanical leaves + dino pawprints + woven linen bump
      bg.strokeStyle = '#6c6c6c';
      bg.lineWidth = 2;
      for (let x = 0; x < S; x += 8) {
        bg.beginPath();
        bg.moveTo(x, 0);
        bg.lineTo(x, S);
        bg.stroke();
      }
      for (let y = 0; y < S; y += 8) {
        bg.beginPath();
        bg.moveTo(0, y);
        bg.lineTo(S, y);
        bg.stroke();
      }
      for (let c = 0; c < 4; c++) {
        const cx = ((c + 0.5) / 4) * S;
        // Leaf cluster
        cg.save();
        cg.translate(cx, 150);
        cg.rotate((c % 2 ? 1 : -1) * 0.25);
        cg.fillStyle = '#2d9354';
        cg.beginPath();
        cg.ellipse(0, 0, 22, 42, 0, 0, Math.PI * 2);
        cg.fill();
        cg.strokeStyle = '#a3e4b5';
        cg.lineWidth = 3;
        cg.beginPath();
        cg.moveTo(0, -35);
        cg.lineTo(0, 35);
        cg.stroke();
        cg.restore();

        bg.save();
        bg.translate(cx, 150);
        bg.rotate((c % 2 ? 1 : -1) * 0.25);
        bg.fillStyle = '#dadada';
        bg.beginPath();
        bg.ellipse(0, 0, 22, 42, 0, 0, Math.PI * 2);
        bg.fill();
        bg.restore();

        // Cute dino pawprint below
        cg.fillStyle = '#e07a32';
        cg.beginPath();
        cg.ellipse(cx, 330, 18, 15, 0, 0, Math.PI * 2);
        cg.fill();
        for (const [ox, oy] of [
          [-16, -20],
          [0, -25],
          [16, -20],
        ]) {
          cg.beginPath();
          cg.arc(cx + ox, 330 + oy, 6.5, 0, Math.PI * 2);
          cg.fill();
        }
        bg.fillStyle = '#4f4f4f';
        bg.beginPath();
        bg.ellipse(cx, 330, 18, 15, 0, 0, Math.PI * 2);
        bg.fill();
      }
    } else if (id === 'watermelon') {
      // Juicy watermelon slices with green rind & black seeds
      const cols = 4;
      const rows = 3;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const cx = ((c + (r % 2 ? 0.5 : 0)) / cols) * S;
          const cy = 95 + r * 140;
          for (const dx of [-S, 0, S]) {
            const x = cx + dx;
            // Green rind
            cg.fillStyle = '#2d9d4e';
            cg.beginPath();
            cg.arc(x, cy, 34, 0, Math.PI);
            cg.closePath();
            cg.fill();
            // White pith
            cg.fillStyle = '#eef8e6';
            cg.beginPath();
            cg.arc(x, cy, 28, 0, Math.PI);
            cg.closePath();
            cg.fill();
            // Red flesh
            cg.fillStyle = '#ef4452';
            cg.beginPath();
            cg.arc(x, cy, 24, 0, Math.PI);
            cg.closePath();
            cg.fill();
            // Seeds
            cg.fillStyle = '#2b1f1a';
            for (const [sx, sy] of [
              [-10, 9],
              [0, 14],
              [10, 9],
            ]) {
              cg.beginPath();
              cg.ellipse(x + sx, cy + sy, 2.2, 3.5, 0, 0, Math.PI * 2);
              cg.fill();
            }

            bg.fillStyle = '#dadada';
            bg.beginPath();
            bg.arc(x, cy, 34, 0, Math.PI);
            bg.closePath();
            bg.fill();
          }
        }
      }
    } else if (id === 'ocean') {
      // Scalloped ocean waves + little orange fish
      const waveCols = ['#4ecdc4', '#2a9fd6', '#1b72a8', '#155485'];
      waveCols.forEach((col, row) => {
        const y = 160 + row * 72;
        cg.fillStyle = col;
        cg.beginPath();
        cg.moveTo(0, S);
        for (let x = 0; x <= S; x += 32) {
          cg.quadraticCurveTo(x + 16, y - 24, x + 32, y);
        }
        cg.lineTo(S, S);
        cg.closePath();
        cg.fill();

        bg.strokeStyle = '#dcdcdc';
        bg.lineWidth = 8;
        bg.beginPath();
        for (let x = 0; x <= S; x += 32) {
          if (x === 0) bg.moveTo(x, y);
          bg.quadraticCurveTo(x + 16, y - 24, x + 32, y);
        }
        bg.stroke();
      });
      // Cute orange fish swimming above waves
      for (const fx of [110, 340]) {
        const fy = 105;
        cg.fillStyle = '#ff7b3b';
        cg.beginPath();
        cg.ellipse(fx, fy, 24, 15, 0, 0, Math.PI * 2);
        cg.fill();
        cg.beginPath();
        cg.moveTo(fx - 20, fy);
        cg.lineTo(fx - 36, fy - 12);
        cg.lineTo(fx - 36, fy + 12);
        cg.closePath();
        cg.fill();
        cg.fillStyle = '#ffffff';
        cg.beginPath();
        cg.arc(fx + 10, fy - 3, 4.5, 0, Math.PI * 2);
        cg.fill();
        cg.fillStyle = '#1d1d1d';
        cg.beginPath();
        cg.arc(fx + 11, fy - 3, 2.2, 0, Math.PI * 2);
        cg.fill();

        bg.fillStyle = '#dcdcdc';
        bg.beginPath();
        bg.ellipse(fx, fy, 24, 15, 0, 0, Math.PI * 2);
        bg.fill();
      }
    } else if (id === 'daisies') {
      // Soft buttercup gingham check + bright white daisies
      const step = 64;
      for (let r = 0; r < S / step; r++) {
        for (let c = 0; c < S / step; c++) {
          if ((r + c) % 2 === 0) {
            cg.fillStyle = 'rgba(244, 178, 52, 0.28)';
            cg.fillRect(c * step, r * step, step, step);
            bg.fillStyle = '#9a9a9a';
            bg.fillRect(c * step, r * step, step, step);
          } else {
            bg.fillStyle = '#6c6c6c';
            bg.fillRect(c * step, r * step, step, step);
          }
        }
      }
      // White daisies
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 4; c++) {
          const cx = ((c + (r % 2 ? 0.5 : 0.25)) / 4) * S;
          const cy = 95 + r * 145;
          for (const dx of [-S, 0, S]) {
            const x = cx + dx;
            cg.fillStyle = '#ffffff';
            bg.fillStyle = '#e5e5e5';
            for (let p = 0; p < 7; p++) {
              const a = (p / 7) * Math.PI * 2;
              const px = x + Math.cos(a) * 16;
              const py = cy + Math.sin(a) * 16;
              cg.beginPath();
              cg.arc(px, py, 8.5, 0, Math.PI * 2);
              cg.fill();
              bg.beginPath();
              bg.arc(px, py, 8.5, 0, Math.PI * 2);
              bg.fill();
            }
            cg.fillStyle = '#f9a825';
            cg.beginPath();
            cg.arc(x, cy, 9.5, 0, Math.PI * 2);
            cg.fill();
          }
        }
      }
    }
  }

  private createCremaBackdrop(baseHex: string): HTMLCanvasElement {
    const S = 256;
    const cx = S / 2;
    const cy = S / 2;
    const c = document.createElement('canvas');
    c.width = S;
    c.height = S;
    const g = c.getContext('2d')!;

    const cremaGrad = g.createRadialGradient(cx, cy, 10, cx, cy, S * 0.5);
    cremaGrad.addColorStop(0, '#b57644');
    cremaGrad.addColorStop(0.55, baseHex);
    cremaGrad.addColorStop(0.88, '#5a3117');
    cremaGrad.addColorStop(1, '#3b1e0c');
    g.fillStyle = cremaGrad;
    g.fillRect(0, 0, S, S);

    for (let i = 0; i < 160; i++) {
      const ang = i * 2.39996;
      const rad = Math.sqrt(i / 160) * (S * 0.45);
      const bx = cx + Math.cos(ang) * rad;
      const by = cy + Math.sin(ang) * rad;
      g.fillStyle =
        i % 3 === 0 ? 'rgba(255, 240, 215, 0.14)' : 'rgba(65, 32, 12, 0.16)';
      g.beginPath();
      g.arc(bx, by, 0.7 + (i % 4) * 0.45, 0, Math.PI * 2);
      g.fill();
    }
    return c;
  }

  createLatteArtSurface(
    id: LatteArtId,
    baseHex = '#8a542d',
  ): {
    texture: THREE.CanvasTexture;
    setProgress: (progress: number, pourOffsetX?: number, pourOffsetY?: number) => void;
    dispose: () => void;
  } {
    const S = 256;
    const cremaBase = this.createCremaBackdrop(baseHex);
    const canvas = document.createElement('canvas');
    canvas.width = S;
    canvas.height = S;
    const g = canvas.getContext('2d')!;

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAnisotropy;
    this.disposables.push(tex);

    const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
    const stepAlpha = (v: number, start: number, end: number) =>
      clamp01((v - start) / Math.max(0.001, end - start));

    const drawProgressive = (
      progress: number,
      pourOffsetX = 0,
      pourOffsetY = 0,
    ) => {
      const p = clamp01(progress);
      g.clearRect(0, 0, S, S);
      g.drawImage(cremaBase, 0, 0);

      if (p <= 0.001) {
        tex.needsUpdate = true;
        return;
      }

      g.save();
      g.scale(0.5, 0.5); // 512x512 virtual space
      const cx = 256;
      const cy = 256;
      const foam = '#fff9ee';
      const foamSoft = '#f4e3ca';
      const cocoa = '#4b2812';

      // Phase A: Creamy milk pool & swirl expanding as milk pours
      if (p < 0.72) {
        const milkExpand = stepAlpha(p, 0.0, 0.44);
        const milkFade = 1 - stepAlpha(p, 0.4, 0.72);
        const poolR = 24 + milkExpand * 136;
        const px = cx + pourOffsetX * 85;
        const py = cy + pourOffsetY * 85;

        g.save();
        g.globalAlpha = 0.85 * milkFade;
        const swirl = g.createRadialGradient(px, py, 6, cx, cy, poolR);
        swirl.addColorStop(0, '#fffdf7');
        swirl.addColorStop(0.55, 'rgba(255, 245, 226, 0.78)');
        swirl.addColorStop(1, 'rgba(255, 245, 226, 0)');
        g.fillStyle = swirl;
        g.beginPath();
        g.arc(cx, cy, poolR, 0, Math.PI * 2);
        g.fill();

        // Subtle concentric foam ripple
        g.strokeStyle = 'rgba(255, 252, 244, 0.65)';
        g.lineWidth = 4;
        g.beginPath();
        g.arc(px, py, 14 + ((p * 280) % 75), 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }

      // Phase B: Progressive barista latte art drawing
      const artP = stepAlpha(p, 0.25, 0.96);
      if (artP > 0) {
        if (id === 'heart') {
          const haloP = stepAlpha(artP, 0, 0.5);
          const coreP = stepAlpha(artP, 0.25, 0.78);
          const pullP = stepAlpha(artP, 0.76, 1.0);
          if (haloP > 0) {
            g.save();
            g.globalAlpha = haloP;
            g.fillStyle = foamSoft;
            this.drawHeart(g, cx, cy + 12, 55 + haloP * 100);
            g.restore();
          }
          if (coreP > 0) {
            g.save();
            g.globalAlpha = coreP;
            g.fillStyle = foam;
            this.drawHeart(g, cx, cy + 10, 42 + coreP * 84);
            g.restore();
          }
          if (pullP > 0) {
            g.strokeStyle = '#9a5f33';
            g.lineWidth = 8;
            g.lineCap = 'round';
            g.beginPath();
            g.moveTo(cx, cy - 90);
            g.lineTo(cx, cy - 90 + pullP * 48);
            g.stroke();
          }
        } else if (id === 'rosetta') {
          g.fillStyle = foam;
          for (let i = 0; i < 7; i++) {
            const leafP = stepAlpha(artP, i * 0.09, i * 0.09 + 0.16);
            if (leafP <= 0) continue;
            const y = cy + 95 - i * 32;
            const span = (128 - i * 11) * leafP;
            for (const s of [-1, 1]) {
              g.save();
              g.globalAlpha = leafP;
              g.translate(cx + s * (span * 0.36), y);
              g.rotate(s * (-0.42 - i * 0.03));
              g.beginPath();
              g.ellipse(0, 0, span * 0.45, 19 * leafP, 0, 0, Math.PI * 2);
              g.fill();
              g.restore();
            }
          }
          const budP = stepAlpha(artP, 0.68, 0.86);
          if (budP > 0) {
            g.save();
            g.globalAlpha = budP;
            g.fillStyle = foam;
            this.drawHeart(g, cx, cy - 115, 20 + budP * 32);
            g.restore();
          }
          const stemP = stepAlpha(artP, 0.82, 1.0);
          if (stemP > 0) {
            g.strokeStyle = '#945b30';
            g.lineWidth = 9;
            g.lineCap = 'round';
            g.beginPath();
            g.moveTo(cx, cy + 135);
            g.lineTo(cx, cy + 135 - stemP * 240);
            g.stroke();
          }
        } else if (id === 'tulip') {
          const tiers = [
            { y: cy + 72, rx: 122, ry: 52, start: 0.0, end: 0.25 },
            { y: cy + 12, rx: 94, ry: 44, start: 0.22, end: 0.48 },
            { y: cy - 44, rx: 68, ry: 36, start: 0.45, end: 0.7 },
          ];
          for (const tier of tiers) {
            const tp = stepAlpha(artP, tier.start, tier.end);
            if (tp <= 0) continue;
            g.save();
            g.globalAlpha = tp;
            g.fillStyle = foamSoft;
            g.beginPath();
            g.ellipse(
              cx,
              tier.y + 6,
              (tier.rx + 10) * tp,
              (tier.ry + 6) * tp,
              0,
              0,
              Math.PI * 2,
            );
            g.fill();
            g.fillStyle = foam;
            g.beginPath();
            g.ellipse(cx, tier.y, tier.rx * tp, tier.ry * tp, 0, 0, Math.PI * 2);
            g.fill();
            g.restore();
          }
          const budP = stepAlpha(artP, 0.66, 0.86);
          if (budP > 0) {
            g.save();
            g.globalAlpha = budP;
            g.fillStyle = foam;
            this.drawHeart(g, cx, cy - 98, 22 + budP * 32);
            g.restore();
          }
          const stemP = stepAlpha(artP, 0.82, 1.0);
          if (stemP > 0) {
            g.strokeStyle = '#7e4823';
            g.lineWidth = 8;
            g.lineCap = 'round';
            g.beginPath();
            g.moveTo(cx, cy + 132);
            g.lineTo(cx, cy + 132 - stemP * 224);
            g.stroke();
          }
        } else if (id === 'bear') {
          const earP = stepAlpha(artP, 0.0, 0.25);
          if (earP > 0) {
            g.save();
            g.globalAlpha = earP;
            g.fillStyle = foamSoft;
            g.beginPath();
            g.arc(cx - 95, cy - 82, 46 * earP, 0, Math.PI * 2);
            g.arc(cx + 95, cy - 82, 46 * earP, 0, Math.PI * 2);
            g.fill();
            g.fillStyle = foam;
            g.beginPath();
            g.arc(cx - 95, cy - 82, 30 * earP, 0, Math.PI * 2);
            g.arc(cx + 95, cy - 82, 30 * earP, 0, Math.PI * 2);
            g.fill();
            g.restore();
          }
          const headP = stepAlpha(artP, 0.14, 0.52);
          if (headP > 0) {
            g.save();
            g.globalAlpha = headP;
            g.fillStyle = foam;
            g.beginPath();
            g.ellipse(cx, cy + 12, 128 * headP, 114 * headP, 0, 0, Math.PI * 2);
            g.fill();
            g.restore();
          }
          const cheekP = stepAlpha(artP, 0.48, 0.68);
          if (cheekP > 0) {
            g.save();
            g.globalAlpha = cheekP;
            g.fillStyle = 'rgba(218, 134, 96, 0.45)';
            g.beginPath();
            g.ellipse(cx - 64, cy + 28, 22, 13, 0, 0, Math.PI * 2);
            g.ellipse(cx + 64, cy + 28, 22, 13, 0, 0, Math.PI * 2);
            g.fill();
            g.restore();
          }
          const faceP = stepAlpha(artP, 0.64, 0.85);
          if (faceP > 0) {
            g.save();
            g.globalAlpha = faceP;
            g.fillStyle = cocoa;
            g.beginPath();
            g.arc(cx - 44, cy - 8, 13 * faceP, 0, Math.PI * 2);
            g.arc(cx + 44, cy - 8, 13 * faceP, 0, Math.PI * 2);
            g.fill();
            g.beginPath();
            g.ellipse(cx, cy + 24, 19 * faceP, 13 * faceP, 0, 0, Math.PI * 2);
            g.fill();
            g.restore();
          }
          const smileP = stepAlpha(artP, 0.82, 1.0);
          if (smileP > 0) {
            g.save();
            g.globalAlpha = smileP;
            g.strokeStyle = cocoa;
            g.lineWidth = 7;
            g.lineCap = 'round';
            g.beginPath();
            g.arc(cx - 14, cy + 44, 14, 0.1, (Math.PI - 0.1) * smileP);
            g.stroke();
            g.beginPath();
            g.arc(cx + 14, cy + 44, 14, 0.1, (Math.PI - 0.1) * smileP);
            g.stroke();
            g.restore();
          }
        } else if (id === 'cat') {
          const earP = stepAlpha(artP, 0.0, 0.25);
          if (earP > 0) {
            g.save();
            g.globalAlpha = earP;
            g.fillStyle = foam;
            g.beginPath();
            g.moveTo(cx - 115, cy - 20);
            g.lineTo(cx - 112, cy - 135);
            g.lineTo(cx - 24, cy - 75);
            g.closePath();
            g.fill();
            g.beginPath();
            g.moveTo(cx + 115, cy - 20);
            g.lineTo(cx + 112, cy - 135);
            g.lineTo(cx + 24, cy - 75);
            g.closePath();
            g.fill();
            g.restore();
          }
          const headP = stepAlpha(artP, 0.14, 0.52);
          if (headP > 0) {
            g.save();
            g.globalAlpha = headP;
            g.fillStyle = foam;
            g.beginPath();
            g.ellipse(cx, cy + 16, 126 * headP, 108 * headP, 0, 0, Math.PI * 2);
            g.fill();
            g.restore();
          }
          const innerEarP = stepAlpha(artP, 0.45, 0.68);
          if (innerEarP > 0) {
            g.save();
            g.globalAlpha = innerEarP;
            g.fillStyle = '#d49a6a';
            g.beginPath();
            g.moveTo(cx - 94, cy - 42);
            g.lineTo(cx - 96, cy - 108);
            g.lineTo(cx - 46, cy - 72);
            g.closePath();
            g.fill();
            g.beginPath();
            g.moveTo(cx + 94, cy - 42);
            g.lineTo(cx + 96, cy - 108);
            g.lineTo(cx + 46, cy - 72);
            g.closePath();
            g.fill();
            g.restore();
          }
          const faceP = stepAlpha(artP, 0.62, 0.84);
          if (faceP > 0) {
            g.save();
            g.globalAlpha = faceP;
            g.fillStyle = cocoa;
            g.beginPath();
            g.arc(cx - 44, cy + 2, 12 * faceP, 0, Math.PI * 2);
            g.arc(cx + 44, cy + 2, 12 * faceP, 0, Math.PI * 2);
            g.fill();
            g.beginPath();
            g.moveTo(cx - 12, cy + 22);
            g.lineTo(cx + 12, cy + 22);
            g.lineTo(cx, cy + 36);
            g.closePath();
            g.fill();
            g.restore();
          }
          const whiskP = stepAlpha(artP, 0.8, 1.0);
          if (whiskP > 0) {
            g.strokeStyle = cocoa;
            g.lineWidth = 6;
            g.lineCap = 'round';
            for (const s of [-1, 1]) {
              for (const dy of [-10, 8, 26]) {
                g.beginPath();
                g.moveTo(cx + s * 68, cy + 18 + dy * 0.4);
                g.lineTo(cx + s * (68 + 48 * whiskP), cy + 14 + dy);
                g.stroke();
              }
            }
          }
        } else if (id === 'swan') {
          const bodyP = stepAlpha(artP, 0.0, 0.35);
          if (bodyP > 0) {
            g.save();
            g.globalAlpha = bodyP;
            g.fillStyle = foamSoft;
            g.beginPath();
            g.ellipse(
              cx + 10,
              cy + 54,
              118 * bodyP,
              58 * bodyP,
              -0.1,
              0,
              Math.PI * 2,
            );
            g.fill();
            g.restore();
          }
          g.fillStyle = foam;
          for (let i = 0; i < 6; i++) {
            const fp = stepAlpha(artP, 0.25 + i * 0.06, 0.4 + i * 0.06);
            if (fp <= 0) continue;
            g.save();
            g.globalAlpha = fp;
            g.translate(cx + 18 + i * 14, cy + 38 - i * 8);
            g.rotate(-0.35 + i * 0.08);
            g.beginPath();
            g.ellipse(0, 0, (54 - i * 4) * fp, 16 * fp, 0, 0, Math.PI * 2);
            g.fill();
            g.restore();
          }
          const neckP = stepAlpha(artP, 0.6, 0.88);
          if (neckP > 0) {
            g.save();
            g.globalAlpha = neckP;
            g.strokeStyle = foam;
            g.lineWidth = 24;
            g.lineCap = 'round';
            g.beginPath();
            g.moveTo(cx - 15, cy + 68);
            g.bezierCurveTo(
              cx - 95,
              cy + 45,
              cx - 105,
              cy - 60,
              cx - 42,
              cy - 95,
            );
            g.stroke();
            g.restore();
          }
          const headP = stepAlpha(artP, 0.82, 1.0);
          if (headP > 0) {
            g.save();
            g.globalAlpha = headP;
            g.fillStyle = foam;
            g.beginPath();
            g.arc(cx - 34, cy - 96, 20 * headP, 0, Math.PI * 2);
            g.fill();
            g.beginPath();
            g.moveTo(cx - 18, cy - 102);
            g.lineTo(cx + 10, cy - 90);
            g.lineTo(cx - 20, cy - 84);
            g.closePath();
            g.fill();
            g.restore();
          }
        } else if (id === 'starburst') {
          const baseP = stepAlpha(artP, 0.0, 0.38);
          if (baseP > 0) {
            g.save();
            g.globalAlpha = baseP;
            g.fillStyle = foam;
            g.beginPath();
            g.arc(cx, cy, 168 * baseP, 0, Math.PI * 2);
            g.fill();
            g.restore();
          }
          const ringsP = stepAlpha(artP, 0.32, 0.64);
          if (ringsP > 0) {
            g.strokeStyle = cocoa;
            g.lineWidth = 10;
            const radii = [42, 84, 126];
            radii.forEach((r, idx) => {
              const rp = stepAlpha(ringsP, idx * 0.25, idx * 0.25 + 0.5);
              if (rp <= 0) return;
              g.beginPath();
              g.arc(cx, cy, r, 0, Math.PI * 2 * rp);
              g.stroke();
            });
          }
          const dragP = stepAlpha(artP, 0.62, 1.0);
          if (dragP > 0) {
            g.strokeStyle = '#6c3a18';
            g.lineWidth = 8;
            for (let i = 0; i < 10; i++) {
              const lp = stepAlpha(dragP, i * 0.06, i * 0.06 + 0.35);
              if (lp <= 0) continue;
              const a = (i / 10) * Math.PI * 2;
              g.beginPath();
              g.moveTo(cx + Math.cos(a) * 18, cy + Math.sin(a) * 18);
              g.lineTo(
                cx + Math.cos(a) * (18 + 147 * lp),
                cy + Math.sin(a) * (18 + 147 * lp),
              );
              g.stroke();
            }
            g.fillStyle = foam;
            g.beginPath();
            g.arc(cx, cy, 22, 0, Math.PI * 2);
            g.fill();
          }
        } else if (id === 'sun') {
          const sunP = stepAlpha(artP, 0.0, 0.45);
          if (sunP > 0) {
            g.save();
            g.globalAlpha = sunP;
            g.fillStyle = foam;
            g.beginPath();
            g.arc(cx, cy, 102 * sunP, 0, Math.PI * 2);
            g.fill();
            g.restore();
          }
          for (let i = 0; i < 12; i++) {
            const rp = stepAlpha(artP, 0.38 + i * 0.03, 0.55 + i * 0.03);
            if (rp <= 0) continue;
            const a = (i / 12) * Math.PI * 2;
            g.save();
            g.globalAlpha = rp;
            g.fillStyle = foam;
            g.translate(cx + Math.cos(a) * 136, cy + Math.sin(a) * 136);
            g.rotate(a);
            g.beginPath();
            g.ellipse(0, 0, 32 * rp, 13 * rp, 0, 0, Math.PI * 2);
            g.fill();
            g.restore();
          }
          const faceP = stepAlpha(artP, 0.72, 1.0);
          if (faceP > 0) {
            g.save();
            g.globalAlpha = faceP;
            g.fillStyle = cocoa;
            g.beginPath();
            g.arc(cx - 34, cy - 18, 11 * faceP, 0, Math.PI * 2);
            g.arc(cx + 34, cy - 18, 11 * faceP, 0, Math.PI * 2);
            g.fill();
            g.strokeStyle = cocoa;
            g.lineWidth = 9;
            g.lineCap = 'round';
            g.beginPath();
            g.arc(cx, cy + 6, 46, 0.25, Math.PI - 0.25);
            g.stroke();
            g.restore();
          }
        }
      }

      // Live foam splash point while milk stream is hitting the coffee
      if (p > 0.03 && p < 0.86) {
        const sx = cx + pourOffsetX * 85;
        const sy = cy + pourOffsetY * 85;
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.arc(sx, sy, 14, 0, Math.PI * 2);
        g.fill();
      }

      g.restore();
      tex.needsUpdate = true;
    };

    drawProgressive(0);

    return {
      texture: tex,
      setProgress: drawProgressive,
      dispose: () => {
        tex.dispose();
      },
    };
  }

  dispose() {
    for (const t of this.disposables) {
      t.dispose();
    }
    this.disposables = [];
    this.stitchCache.clear();
    this.cupTextures.clear();
  }
}
