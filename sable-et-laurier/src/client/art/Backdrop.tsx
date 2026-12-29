import { memo } from 'react';
import type { ArenaId } from '../../shared/types';
import { createRng } from '../../shared/rng';
import { INK, shade } from './palette';

/**
 * Décors en coordonnées du monde : le sol est à y = 0 sous les pieds, l'arène va de x = 0 à 840.
 * Chaque calque porte data-depth : 0 suit la caméra (ciel), 1 est fixe dans le monde (sol).
 */
const X0 = -420, X1 = 1460, W = X1 - X0;
const repeat = (from: number, to: number, step: number) => Array.from({ length: Math.ceil((to - from) / step) }, (_, i) => from + i * step);

const CROWDS: Record<ArenaId, string[]> = {
  amphitheatre: ['#f4e7cf', '#f2a423', '#d63a2c', '#0e9f9c', '#f2b585', '#8a4a86'],
  port: ['#f4e7cf', '#ffd27a', '#2c78a8', '#d8705a', '#f2b585', '#5a9440'],
  volcan: ['#5a2348', '#7a2c4c', '#44204a', '#8d3a45', '#331a3c', '#a34b40'],
};
/** La foule : trois groupes entrelacés qui sautent en décalé. */
const Crowd = ({ arena, rows, from = X0, to = X1, gap = 23 }: { arena: ArenaId; rows: number[]; from?: number; to?: number; gap?: number }) => {
  const rng = createRng(arena.length * 31 + rows.length);
  const colors = CROWDS[arena];
  const groups: React.ReactNode[][] = [[], [], []];
  rows.forEach((y, r) => repeat(from + (r % 2) * (gap / 2), to, gap).forEach((x, i) => {
    if (rng.chance(0.07)) return;
    const cx = x + rng.range(-3, 3), body = rng.pick(colors), head = arena === 'volcan' ? shade(body, -0.25) : rng.pick(['#f2b585', '#d8935d', '#b56d3e', '#87502f', '#ffd7b5']);
    groups[(i + r) % 3]!.push(<g key={`${r}-${i}`}><path d={`M${cx - 9} ${y + 17}C${cx - 9} ${y + 3} ${cx + 9} ${y + 3} ${cx + 9} ${y + 17}Z`} fill={body} /><circle cx={cx} cy={y} r={6.6} fill={head} />{rng.chance(0.16) && <path d={`M${cx - 7} ${y + 8}L${cx - 12} ${y - 9}M${cx + 7} ${y + 8}L${cx + 12} ${y - 9}`} stroke={head} strokeWidth={4} strokeLinecap="round" />}</g>);
  }));
  return <>{groups.map((g, i) => <g key={i} className={`crowd c${i}`}>{g}</g>)}</>;
};

const Banner = ({ x, y, color, h = 92 }: { x: number; y: number; color: string; h?: number }) => <g transform={`translate(${x} ${y})`} stroke={INK} strokeWidth={3} strokeLinejoin="round">
  <path d={`M-22 0H22V${h}L0 ${h - 18}L-22 ${h}Z`} fill={color} /><path d="M-27 -5H27V3H-27Z" fill="#f0b83c" />
  <path d="M0 58C-15 52 -17 32 -8 20M0 58C15 52 17 32 8 20" fill="none" stroke="#ffd766" strokeWidth={5} strokeLinecap="round" />
</g>;

function Amphitheatre() {
  return <>
    <g data-depth="0.06"><rect x={X0 * 2} y={-2600} width={W * 2} height={2700} fill="url(#skyDay)" /><circle cx={690} cy={-560} r={74} fill="#fff3b8" /><circle cx={690} cy={-560} r={130} fill="#fff3b8" opacity={0.25} />
      {[[60, -620, 1], [420, -720, 1.3], [980, -660, 0.9], [-240, -700, 1.2]].map(([x, y, s]) => <path key={x} transform={`translate(${x} ${y}) scale(${s})`} d="M-90 0C-86 -30 -48 -34 -34 -20C-22 -50 26 -46 34 -18C58 -32 92 -20 90 0Z" fill="#fffaf0" opacity={0.9} />)}</g>
    <g data-depth="0.45"><path d={`M${X0} -330V-470H${X1}V-330Z`} fill="#e9a94a" />{repeat(X0, X1, 74).map((x) => <path key={x} d={`M${x + 14} -350V-410A22 22 0 0 1 ${x + 58} -410V-350Z`} fill="#8c3a2c" />)}<path d={`M${X0} -478H${X1}V-464H${X0}Z`} fill="#c97a30" />
      {repeat(X0, X1, 148).map((x, i) => <path key={x} d={`M${x} -520C${x + 40} -478 ${x + 108} -478 ${x + 148} -520L${x + 148} -548H${x}Z`} fill={i % 2 ? '#d63a2c' : '#fff0d0'} stroke={INK} strokeWidth={3} />)}</g>
    <g data-depth="0.72"><rect x={X0} y={-352} width={W} height={200} fill="#b9552f" />{[-352, -312, -272, -232, -192].map((y, i) => <rect key={y} x={X0} y={y + 26} width={W} height={12} fill={i % 2 ? '#a14526' : '#93391f'} />)}<Crowd arena="amphitheatre" rows={[-344, -304, -264, -224, -184]} /></g>
    <g data-depth="0.86"><rect x={X0} y={-160} width={W} height={110} fill="#a8231c" /><rect x={X0} y={-168} width={W} height={18} fill="#f0b83c" stroke={INK} strokeWidth={3} /><rect x={X0} y={-72} width={W} height={24} fill="#4a1530" />
      {repeat(X0 + 60, X1, 230).map((x) => <g key={x}><path d={`M${x} -72V-116A26 26 0 0 1 ${x + 52} -116V-72Z`} fill="#3a1026" stroke="#f0b83c" strokeWidth={5} /><path d={`M${x + 14} -72V-134M${x + 26} -72V-142M${x + 38} -72V-134M${x} -100H${x + 52}`} stroke="#7a4a3a" strokeWidth={4} /></g>)}
      {repeat(X0 + 200, X1, 230).map((x, i) => <Banner key={x} x={x} y={-152} color={i % 2 ? '#0e9f9c' : '#74338f'} />)}</g>
    <g data-depth="1"><rect x={X0} y={-52} width={W} height={1700} fill="url(#sandDay)" /><path d={`M${X0} -52H${X1}V-36C1100 -28 200 -28 ${X0} -36Z`} fill="#c9782c" opacity={0.55} />
      {[[40, 60, 90], [380, 104, 140], [690, 44, 70], [900, 130, 120], [-160, 140, 110]].map(([x, y, w]) => <path key={x} d={`M${x} ${y}q${w! / 2} -12 ${w} 0`} stroke="#d58a35" strokeWidth={6} fill="none" strokeLinecap="round" />)}</g>
  </>;
}

function Port() {
  return <>
    <g data-depth="0.05"><rect x={X0 * 2} y={-2600} width={W * 2} height={2700} fill="url(#skySea)" />{[[120, -640, 1.4], [640, -560, 1], [1080, -700, 1.2], [-300, -580, 1]].map(([x, y, s]) => <path key={x} transform={`translate(${x} ${y}) scale(${s})`} d="M-110 0C-104 -22 -60 -40 -30 -22C-10 -48 40 -40 48 -16C76 -24 112 -14 116 0Z" fill="#fff" opacity={0.85} />)}</g>
    <g data-depth="0.2"><path d={`M${X0} -240C-400 -300 -330 -300 -260 -262C-60 -330 60 -300 160 -240Z`} fill="#6fa8a0" /><rect x={X0} y={-250} width={W} height={220} fill="#1597a5" />{repeat(X0, X1, 120).map((x, i) => <path key={x} d={`M${x + (i % 2) * 50} ${-222 + (i % 4) * 22}h54`} stroke="#8fe0dc" strokeWidth={5} strokeLinecap="round" />)}</g>
    <g data-depth="0.38" stroke={INK} strokeWidth={3} strokeLinejoin="round"><path d="M1010 -200L1026 -470H1080L1096 -200Z" fill="#f4e7cf" /><path d="M1022 -410H1084L1087 -360H1019ZM1015 -300H1091L1094 -250H1012Z" fill="#d63a2c" /><path d="M1020 -470H1086V-486H1020ZM1034 -486H1072V-522H1034Z" fill="#8c5130" /><path d="M1028 -522H1078L1053 -556Z" fill="#d63a2c" /><circle cx={1053} cy={-504} r={11} fill="#ffe27a" />
      <g><path d="M60 -232H372C352 -178 330 -168 296 -166H128C92 -170 70 -196 60 -232Z" fill="#8c3a2c" /><path d="M54 -240H378V-226H54Z" fill="#f0b83c" /><path d="M210 -240V-520H220V-240Z" fill="#6b3a22" /><path d="M96 -494C150 -478 280 -478 334 -494C352 -420 350 -350 330 -276C280 -258 150 -258 100 -276C80 -350 78 -420 96 -494Z" fill="#fff0d0" /><path d="M134 -486C126 -420 126 -340 136 -266M296 -486C304 -420 304 -340 294 -266" stroke="#d63a2c" strokeWidth={24} fill="none" strokeLinecap="butt" /><path d="M210 -520L252 -508L210 -496Z" fill="#0e9f9c" /><circle cx={330} cy={-206} r={9} fill="#fffaf0" /></g></g>
    <g data-depth="0.8"><rect x={X0} y={-216} width={W} height={150} fill="#d9a05c" />{[-206, -170, -134].map((y) => <rect key={y} x={X0} y={y + 20} width={W} height={12} fill="#a8683a" />)}<Crowd arena="port" rows={[-196, -160, -124]} /></g>
    <g data-depth="0.9"><rect x={X0} y={-108} width={W} height={62} fill="#8c5130" stroke={INK} strokeWidth={3} />{repeat(X0, X1, 58).map((x) => <path key={x} d={`M${x} -108V-46`} stroke="#5f3320" strokeWidth={3} />)}
      {repeat(X0 + 120, X1, 420).map((x) => <g key={x} stroke={INK} strokeWidth={3} strokeLinejoin="round"><path d={`M${x} -48V-112H${x + 58}V-48Z`} fill="#c98a4a" /><path d={`M${x} -48L${x + 58} -112M${x} -112L${x + 58} -48`} /><path d={`M${x + 84} -48C${x + 66} -80 ${x + 72} -104 ${x + 86} -112H${x + 104}C${x + 118} -104 ${x + 124} -80 ${x + 106} -48Z`} fill="#d8705a" /><path d={`M${x + 80} -118H${x + 110}V-108H${x + 80}Z`} fill="#b5522f" /></g>)}</g>
    <g data-depth="1"><rect x={X0} y={-48} width={W} height={1700} fill="url(#quay)" />{[-20, 24, 84, 164, 270].map((y, r) => <g key={y}><path d={`M${X0} ${y}H${X1}`} stroke="#b98d62" strokeWidth={3} />{repeat(X0 + (r % 2) * 60, X1, 120 + r * 16).map((x) => <path key={x} d={`M${x} ${y}V${[24, 84, 164, 270, 400][r]}`} stroke="#b98d62" strokeWidth={3} />)}</g>)}</g>
  </>;
}

function Volcan() {
  return <>
    <g data-depth="0.05"><rect x={X0 * 2} y={-2600} width={W * 2} height={2700} fill="url(#skyFire)" />{repeat(-500, 1400, 97).map((x, i) => <circle key={x} cx={x} cy={-520 - ((i * 137) % 420)} r={(i % 3) + 1.4} fill="#ffe0b0" opacity={0.7} />)}</g>
    <g data-depth="0.22"><path d="M-260 -180L230 -610C270 -590 350 -590 392 -612L900 -180Z" fill="#4a1a45" /><path d="M392 -612L900 -180H520C470 -330 420 -470 330 -596C350 -592 380 -604 392 -612Z" fill="#6b2450" /><path d="M230 -610C270 -640 350 -640 392 -612C350 -590 270 -590 230 -610Z" fill="#ffcf4a" />
      <path d="M296 -598C290 -520 330 -480 312 -400C300 -340 346 -300 336 -180H372C378 -300 336 -340 346 -400C360 -470 330 -520 338 -596Z" fill="#ff7a2e" /><path d="M308 -598C304 -520 340 -480 324 -400C314 -340 356 -300 350 -180H360C364 -300 326 -340 334 -400C348 -470 316 -520 326 -596Z" fill="#ffd95e" />
      <g className="plume"><path d="M250 -640C190 -700 230 -770 300 -760C300 -840 400 -850 420 -780C490 -790 500 -690 430 -670C410 -640 380 -630 340 -636Z" fill="#7a2f58" opacity={0.85} /></g></g>
    <g data-depth="0.5"><path d={`M${X0} -170L-380 -340L-200 -200L20 -290L160 -200L600 -210L760 -320L900 -230L1100 -350L1300 -220L1500 -320L${X1} -200V-100H${X0}Z`} fill="#34123a" /></g>
    <g data-depth="0.8"><path d={`M${X0} -226H${X1}V-60H${X0}Z`} fill="#5a2140" />{[-206, -168, -130].map((y) => <rect key={y} x={X0} y={y + 20} width={W} height={12} fill="#3f1534" />)}<Crowd arena="volcan" rows={[-196, -158, -120]} /></g>
    <g data-depth="0.9">{repeat(X0, X1, 96).map((x, i) => <path key={x} d={`M${x} -46V${-100 - (i * 53) % 30}L${x + 24} ${-122 - (i * 53) % 30}L${x + 70} ${-112 - (i * 31) % 26}L${x + 98} ${-92 - (i * 53) % 24}V-46Z`} fill={i % 2 ? '#2b1030' : '#381438'} stroke="#1c0820" strokeWidth={3} />)}
      {repeat(X0 + 150, X1, 340).map((x) => <g key={x}><circle cx={x} cy={-138} r={62} fill="#ff9a3c" opacity={0.18} /><path d={`M${x - 20} -118H${x + 20}L${x + 10} -92H${x - 10}Z`} fill="#b5722a" stroke={INK} strokeWidth={3} /><path className="flame" d={`M${x} -170C${x + 20} -146 ${x + 18} -128 ${x + 12} -118H${x - 12}C${x - 20} -130 ${x - 12} -146 ${x} -170Z`} fill="#ffb23a" /></g>)}</g>
    <g data-depth="1"><rect x={X0} y={-48} width={W} height={1700} fill="url(#ash)" />{[[-120, 60, 1], [240, 96, 1.4], [560, 52, 0.9], [820, 110, 1.3], [1040, 60, 1]].map(([x, y, s]) => <path key={x} transform={`translate(${x} ${y}) scale(${s})`} d="M-60 0L-24 -8L0 6L34 -6L66 4" fill="none" stroke="#ff7a2e" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" opacity={0.85} />)}</g>
  </>;
}

export const BackdropDefs = () => <defs>
  {([['skyDay', '#0c8f9c', '#ffe3a0'], ['skySea', '#1f7fc0', '#d8f3ea'], ['skyFire', '#1d0b33', '#e2503a']] as const).map(([id, a, b]) => <linearGradient key={id} id={id} x1="0" y1="0.62" x2="0" y2="0.94"><stop offset="0" stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient>)}
  {([['sandDay', '#f0b456', '#d98a34'], ['quay', '#e8c79a', '#c99a68'], ['ash', '#8a3f45', '#4a1c3a']] as const).map(([id, a, b]) => <linearGradient key={id} id={id} x1="0" y1="0" x2="0" y2="0.3"><stop offset="0" stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient>)}
</defs>;
export const Backdrop = memo(({ arena }: { arena: ArenaId }) => arena === 'port' ? <Port /> : arena === 'volcan' ? <Volcan /> : <Amphitheatre />);

/** Vignette fixe d'un décor, pour les menus. */
export const Scenery = ({ arena, view = '120 -430 620 520' }: { arena: ArenaId; view?: string }) => <svg className="scenery" viewBox={view} preserveAspectRatio="xMidYMax slice" aria-hidden="true"><BackdropDefs /><Backdrop arena={arena} /></svg>;
