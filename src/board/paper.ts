/**
 * The drawing on the undersides of the tiles: the signature. Each landing turns
 * up one piece of it in pencil. When the tour is complete it gets signed in ink.
 */
import * as THREE from 'three';
import { SIGNATURE } from '@/components/ui/signature';

const PX = 1024;
/** How much of the board's width the signature takes. */
const WIDTH = 0.74;

export interface Paper {
  texture: THREE.Texture;
  /** 0 is pencil only, 1 is fully signed. */
  sign(done: number): void;
}

export function makePaper(): Paper {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = PX;
  const g = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;

  const path = new Path2D(SIGNATURE.d);
  const [x = 0, y = 0, w = 1, h = 1] = SIGNATURE.viewBox.split(' ').map(Number);
  const scale = (PX * WIDTH) / w;
  const left = (PX - w * scale) / 2;
  const top = (PX - h * scale) / 2;

  const sign = (done: number) => {
    if (!g) return;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#2465a3';
    g.fillRect(0, 0, PX, PX);
    g.strokeStyle = 'rgb(220 235 255 / 0.16)';
    g.lineWidth = 1.5;
    g.beginPath();
    for (let at = 0; at <= PX; at += PX / 32) {
      g.moveTo(at, 0);
      g.lineTo(at, PX);
      g.moveTo(0, at);
      g.lineTo(PX, at);
    }
    g.stroke();

    g.setTransform(scale, 0, 0, scale, left - x * scale, top - y * scale);
    g.strokeStyle = 'rgb(232 217 181 / 0.75)';
    g.lineWidth = 0.5;
    g.stroke(path);
    if (done > 0) {
      g.save();
      g.beginPath();
      g.rect(x, y, w * done, h);
      g.clip();
      g.fillStyle = g.strokeStyle = '#fff1cf';
      g.lineWidth = 1.4;
      g.fill(path);
      g.stroke(path);
      g.restore();
    }
    texture.needsUpdate = true;
  };
  sign(0);
  return { texture, sign };
}
