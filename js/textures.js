// Vân bề mặt vẽ bằng canvas, không cần tải ảnh ngoài.
import * as THREE from 'three';
export function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function rng(s) { return () => ((s = Math.imul(s ^ (s >>> 15), 1 | s), s ^= s + Math.imul(s ^ (s >>> 7), 61 | s), (s ^ (s >>> 14)) >>> 0) / 4294967296); }

export function pine(seed, w = 2048, h = 128) {
  return canvasTex(w, h, (g) => {
    const r = rng(seed);
    g.fillStyle = '#dfb274'; g.fillRect(0, 0, w, h);
    const knots = Array.from({ length: 5 }, (_, i) => ({ x: (i + .2 + r() * .6) * w / 5, y: h * (.2 + r() * .6), s: 9 + r() * 13 }));
    for (let i = 0; i < 170; i++) {
      const y0 = r() * h * 1.2 - h * .1, dark = r();
      g.strokeStyle = dark > .72 ? `rgba(150,88,36,${.12 + r() * .22})` : dark > .4 ? `rgba(192,132,66,${.15 + r() * .2})` : `rgba(248,218,164,${.12 + r() * .2})`;
      g.lineWidth = .6 + r() * 2.4;
      g.beginPath();
      const f = .002 + r() * .003, p = r() * 6;
      for (let x = 0; x <= w; x += 16) {
        let y = y0 + Math.sin(x * f + p) * 4;
        for (const k of knots) { const d = (x - k.x) / (k.s * 3.2); y += (y0 < k.y ? -1 : 1) * k.s * .9 * Math.exp(-d * d) * Math.exp(-Math.abs(y0 - k.y) / (k.s * 2.4)); }
        x ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.stroke();
    }
    for (const k of knots) {
      g.save(); g.translate(k.x, k.y); g.scale(1.5, 1);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, k.s);
      gr.addColorStop(0, '#4a2410'); gr.addColorStop(.45, '#7d431c'); gr.addColorStop(.75, 'rgba(160,96,44,.75)'); gr.addColorStop(1, 'rgba(190,128,66,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(0, 0, k.s, 0, 7); g.fill();
      g.strokeStyle = 'rgba(60,28,10,.4)'; g.lineWidth = 1;
      for (let a = 2; a < k.s * .7; a += 2.6) { g.beginPath(); g.arc(0, 0, a, 0, 7); g.stroke(); }
      g.restore();
    }
  });
}

export function parquet() {
  const t = canvasTex(1024, 1024, (g, w) => {
    const r = rng(77);
    for (let row = 0; row < 16; row++) {
      let x = -r() * 300;
      while (x < w) {
        const len = 190 + r() * 170, l = 56 + r() * 11;
        g.fillStyle = `hsl(${29 + r() * 5} ${40 + r() * 8}% ${l}%)`;
        g.fillRect(x, row * 64, len, 64);
        for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(110,64,26,${r() * .1})`; g.fillRect(x, row * 64 + r() * 62, len, 1 + r() * 2); }
        g.fillStyle = 'rgba(60,34,14,.5)'; g.fillRect(x, row * 64, 1.5, 64);
        x += len;
      }
      g.fillStyle = 'rgba(60,34,14,.45)'; g.fillRect(0, row * 64, w, 1.5);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(9, 9);
  return t;
}

// Biểu tượng nguy hại sinh học, vẽ bằng các cung tròn. R = bán kính ngoài
export function biohazard(g, cx, cy, R, fg, bg) {
  const u = R / 30;
  g.save(); g.translate(cx, cy); g.scale(u, u); g.rotate(Math.PI);
  const each = f => { for (let i = 0; i < 3; i++) { g.save(); g.rotate(i * 2 * Math.PI / 3); f(); g.restore(); } };
  const disc = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  each(() => disc(0, 13.5, 14.5, fg));
  each(() => disc(0, 16.8, 11, bg));
  each(() => { g.fillStyle = bg; g.fillRect(-2.2, 21, 4.4, 14); });
  disc(0, 0, 3.2, bg);
  each(() => { g.fillStyle = bg; g.fillRect(-.8, 2, 1.6, 6); });
  g.lineWidth = 3.4; g.strokeStyle = fg;
  each(() => { g.beginPath(); g.arc(0, 0, 13.4, Math.PI / 2 - .52, Math.PI / 2 + .52); g.stroke(); });
  g.restore();
}
