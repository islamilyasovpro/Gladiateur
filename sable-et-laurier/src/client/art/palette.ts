export const INK = '#2b0f1e';
export const SKINS = ['#ffd7b5', '#f2b585', '#d8935d', '#b56d3e', '#87502f', '#5b3523'];
export const HAIRS = ['#2a1a22', '#63371f', '#b0452a', '#e6b04a', '#c4beb8', '#8a2f78'];
export const EYES = ['#4a2a18', '#2f7fb5', '#3f8f4a', '#c98a1c', '#6d6f7d'];
export const OUTFITS = ['#d63a2c', '#0e9f9c', '#f2a423', '#74338f', '#5a9440', '#f4e7cf'];
export function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const to = amount < 0 ? [43, 15, 60] : [255, 246, 220];
  const k = Math.abs(amount);
  const c = [16, 8, 0].map((s, i) => Math.round(((n >> s) & 255) * (1 - k) + to[i]! * k));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}
