/** Petites particules et chiffres volants, dessinés sur un canevas au-dessus de la scène, en pixels écran. */
interface Bit { x: number; y: number; vx: number; vy: number; g: number; r: number; life: number; max: number; color: string; kind: 'dot' | 'spark' | 'ring' | 'laurel'; spin: number }
interface Label { x: number; y: number; text: string; color: string; size: number; life: number; max: number; vx: number }
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export class Effects {
  private bits: Bit[] = [];
  private labels: Label[] = [];
  constructor(private calm: boolean) {}
  burst(x: number, y: number, n: number, colors: string[], o: { speed?: number; g?: number; r?: number; kind?: Bit['kind']; dir?: number; life?: number } = {}) {
    if (this.calm) n = Math.ceil(n / 4);
    for (let i = 0; i < n && this.bits.length < 260; i++) {
      const a = o.dir === undefined ? rnd(0, Math.PI * 2) : o.dir + rnd(-0.7, 0.7), v = rnd(0.3, 1) * (o.speed ?? 260), life = rnd(0.5, 1) * (o.life ?? 0.6);
      this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: o.g ?? 700, r: rnd(0.5, 1) * (o.r ?? 5), life, max: life, color: colors[i % colors.length]!, kind: o.kind ?? 'dot', spin: rnd(-6, 6) });
    }
  }
  ring(x: number, y: number, r: number, color: string) { this.bits.push({ x, y, vx: 0, vy: 0, g: 0, r, life: 0.35, max: 0.35, color, kind: 'ring', spin: 0 }); }
  say(x: number, y: number, text: string, color: string, size: number) { this.labels.push({ x: x + rnd(-14, 14), y, text, color, size, life: 1.05, max: 1.05, vx: rnd(-18, 18) }); if (this.labels.length > 16) this.labels.shift(); }
  draw(c: CanvasRenderingContext2D, w: number, h: number, dt: number) {
    c.clearRect(0, 0, w, h);
    for (const b of this.bits) {
      b.life -= dt; b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.life <= 0) continue;
      const u = b.life / b.max;
      c.globalAlpha = Math.min(1, u * 2); c.fillStyle = c.strokeStyle = b.color;
      if (b.kind === 'spark') { c.lineWidth = b.r * 0.7; c.lineCap = 'round'; c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(b.x - b.vx * 0.045, b.y - b.vy * 0.045); c.stroke(); }
      else if (b.kind === 'ring') { c.lineWidth = 9 * u; c.beginPath(); c.arc(b.x, b.y, b.r * (1.25 - u), 0, 7); c.stroke(); }
      else if (b.kind === 'laurel') { c.beginPath(); c.ellipse(b.x, b.y, b.r * 1.7, b.r * 0.7, b.spin * b.life, 0, 7); c.fill(); }
      else { c.beginPath(); c.arc(b.x, b.y, b.r * (0.4 + u * 0.6), 0, 7); c.fill(); }
    }
    this.bits = this.bits.filter((b) => b.life > 0);
    c.textAlign = 'center'; c.lineJoin = 'round';
    for (const l of this.labels) {
      l.life -= dt; if (l.life <= 0) continue;
      const u = 1 - l.life / l.max, pop = u < 0.12 ? 0.6 + (u / 0.12) * 0.6 : 1.2 - Math.min(0.2, (u - 0.12) * 1.6);
      l.x += l.vx * dt;
      c.globalAlpha = Math.min(1, l.life * 3.2); c.font = `400 ${l.size * pop}px Rakkas, serif`;
      const y = l.y - 74 * (1 - (1 - u) * (1 - u));
      c.lineWidth = l.size * 0.26; c.strokeStyle = '#2b0f1e'; c.strokeText(l.text, l.x, y); c.fillStyle = l.color; c.fillText(l.text, l.x, y);
    }
    this.labels = this.labels.filter((l) => l.life > 0);
    c.globalAlpha = 1;
  }
}
