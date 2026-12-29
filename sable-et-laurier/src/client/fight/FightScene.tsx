import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { SKILLS, STYLES, WEAPONS } from '../../shared/content';
import { simulateFight } from '../../shared/engine';
import type { FightEvent, FightInput, Side, StatusId } from '../../shared/types';
import { sfx, soundOn, setSound, startAmbience, stopFight } from '../audio';
import { Backdrop, BackdropDefs } from '../art/Backdrop';
import { GladiatorBody } from '../art/Gladiator';
import { INK } from '../art/palette';
import { applyPose, clamp01, collect } from '../art/pose';
import { T, comment } from '../fr';
import { Icon } from '../ui';
import { UNIT, buildTracks, hasStatus, poseAt, positionAt } from './animation';
import { Effects } from './particles';

const Net = () => <g className="net"><path d="M-6 -190C-52 -150 -58 -40 -44 4C-20 14 22 14 46 4C58 -40 50 -150 -6 -190Z" fill="#cdb27e" fillOpacity={0.28} stroke={INK} strokeWidth={3} /><path d="M-34 -150L44 -40M-46 -96L30 6M-50 -44L-4 10M30 -160L-50 -60M46 -110L-34 4M52 -56L8 10" stroke="#e8d3a2" strokeWidth={3.4} fill="none" /></g>;
const Stars = () => <g className="stars">{[0, 1, 2].map((i) => <path key={i} transform={`rotate(${i * 120}) translate(34 0)`} d="M0 -8L2.4 -2.4L8 0L2.4 2.4L0 8L-2.4 2.4L-8 0L-2.4 -2.4Z" fill="#ffe27a" stroke={INK} strokeWidth={2} />)}</g>;

/** Partie fixe du décor et des corps : montée une fois, puis animée directement par la boucle. */
const World = memo(({ input }: { input: FightInput }) => <g id="cam">
  <Backdrop arena={input.arena} />
  <g>{([1, 0] as Side[]).map((s) => {
    const f = input.fighters[s];
    return <g key={s} data-fighter={s}>
      <ellipse data-shadow="" rx={46} ry={9} fill={INK} opacity={0.32} />
      <g data-body="" transform={s === 1 ? 'scale(-1 1)' : undefined}><GladiatorBody appearance={f.appearance} style={f.style} weapon={f.weapon} helmet /></g>
      <g data-fx="entrave" display="none"><Net /></g>
      <g data-fx="etourdi" display="none" transform="translate(0 -214) scale(1 .42)"><Stars /></g>
      <g data-fx="galvanise" display="none"><path className="aura" d="M-46 0C-70 -60 -40 -90 -52 -140C-30 -120 -30 -170 -6 -216C6 -180 34 -170 34 -130C52 -110 40 -70 54 -50C62 -26 52 -8 44 0Z" fill="#ff7a2e" opacity={0.38} /></g>
      <g data-fx="centurion" display="none"><path className="aura" d="M34 -200C84 -150 84 -50 34 0" fill="none" stroke="#ffe27a" strokeWidth={9} strokeLinecap="round" transform={s === 1 ? 'scale(-1 1)' : undefined} /></g>
    </g>;
  })}</g>
</g>);

interface Hud { hp: [number, number]; stamina: [number, number]; status: [StatusId[], StatusId[]] }

function Bar({ s, input, hud, max }: { s: Side; input: FightInput; hud: Hud; max: number }) {
  const f = input.fighters[s];
  const hp = hud.hp[s];
  return <div className={`fighter-hud s${s}`}>
    <div className="fh-name"><b>{f.name}</b><span>niv. {f.level}, {f.title}</span></div>
    <div className={`hp ${hp / max < 0.3 ? 'low' : ''}`} role="meter" aria-label={`Vie de ${f.name}`} aria-valuemin={0} aria-valuemax={max} aria-valuenow={hp}><i className="ghost" style={{ transform: `scaleX(${hp / max})` }} /><i style={{ transform: `scaleX(${hp / max})` }} /><em>{hp}</em></div>
    <div className="breath" title="Souffle"><i style={{ transform: `scaleX(${hud.stamina[s] / 100})` }} /></div>
    <div className="fh-tags"><span>{STYLES[f.style].name.replace('Le ', '')}, {WEAPONS[f.weapon]!.name}</span>{hud.status[s].map((id) => <span key={id} className={`tag ${id}`}>{T.status[id]}</span>)}</div>
  </div>;
}

export function FightScene({ input, onDone }: { input: FightInput; onDone: () => void }) {
  const result = useMemo(() => simulateFight(input), [input]);
  const svgRef = useRef<SVGSVGElement>(null), canvasRef = useRef<HTMLCanvasElement>(null), boxRef = useRef<HTMLDivElement>(null);
  const [hud, setHud] = useState<Hud>({ hp: [...result.maxHp], stamina: [100, 100], status: [[], []] });
  const [lines, setLines] = useState<{ id: number; text: string }[]>([]);
  const [speed, setSpeed] = useState(1);
  const [paused, setPaused] = useState(false);
  const [sound, toggleSound] = useState(soundOn());
  const [over, setOver] = useState(false);
  const control = useRef({ speed, paused }); control.current = { speed, paused };
  const done = useRef(onDone); done.current = onDone;

  useEffect(() => { startAmbience(input.arena); return stopFight; }, [input, sound]);

  useEffect(() => {
    const svg = svgRef.current!, canvas = canvasRef.current!, box = boxRef.current!;
    const ctx = canvas.getContext('2d')!;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fx = new Effects(calm);
    const tracks = buildTracks(input, result);
    const names: [string, string] = [input.fighters[0].name, input.fighters[1].name];
    const cam = svg.querySelector<SVGGElement>('#cam')!;
    const layers = [...svg.querySelectorAll<SVGGElement>('[data-depth]')].map((n) => ({ n, d: Number(n.dataset.depth) }));
    const nodes = ([0, 1] as Side[]).map((s) => {
      const g = svg.querySelector<SVGGElement>(`[data-fighter="${s}"]`)!;
      return { g, joints: collect(g), shadow: g.querySelector<SVGElement>('[data-shadow]')!, fx: [...g.querySelectorAll<SVGGElement>('[data-fx]')] };
    });
    let W = 1, H = 1;
    const resize = () => {
      W = box.clientWidth; H = box.clientHeight;
      const r = Math.min(2, devicePixelRatio || 1);
      canvas.width = W * r; canvas.height = H * r; ctx.setTransform(r, 0, 0, r, 0, 0);
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    };
    resize();
    const ro = new ResizeObserver(resize); ro.observe(box);

    let t = 0, last = performance.now(), i = 0, raf = 0, freeze = 0, shake = 0, zoom = 0, cx = 7 * UNIT, finish = 0, lineId = 0, lastLine = -9999;
    const state: Hud = { hp: [...result.maxHp], stamina: [100, 100], status: [[], []] };
    const ground = () => (W < 640 ? H * 0.7 : Math.min(H * 0.77, H - 195));
    const screen = (s: Side, h: number): [number, number] => [(positionAt(tracks[s], s, t).x * UNIT - cx) * zoom + W / 2, ground() - h * zoom];

    function play(e: FightEvent) {
      const line = comment(e, names, i);
      if (line && (!line.minor || t - lastLine > 1500)) { lastLine = t; const id = ++lineId; setLines((l) => [...l.slice(-2), { id, text: line.text }]); }
      switch (e.k) {
        case 'hit': {
          const foe = (1 - e.s) as Side;
          state.hp[foe] = e.hp;
          const [x, y] = screen(foe, 118);
          const heavy = e.atk === 'puissant' || e.atk === 'colosse';
          const dir = e.s === 0 ? -0.5 : Math.PI + 0.5;
          if (e.blocked) { sfx.block(); fx.burst(x + (e.s === 0 ? -26 : 26) * zoom, y, 9, ['#fff3c0', '#ffc233'], { kind: 'spark', speed: 330, dir }); }
          else { sfx.hit(heavy, e.crit); fx.burst(x, y, e.crit ? 20 : 10, e.crit ? ['#ffe27a', '#fff', '#ff7a2e'] : ['#fff3c0', '#ffb84a'], { kind: 'spark', speed: e.crit ? 520 : 340, dir }); if (e.crit || heavy) fx.ring(x, y, 70 * zoom, e.crit ? '#ffe27a' : '#fff'); }
          fx.say(x, y - 70 * zoom, e.crit ? `${e.dmg} !` : String(e.dmg), e.crit ? '#ffd84a' : e.blocked ? '#cfe3ea' : '#fff', e.crit ? 44 : heavy ? 36 : 27);
          if (heavy) { const [fxX, fxY] = screen(foe, 2); fx.burst(fxX, fxY, 14, ['#e8b56a', '#c98a4a', '#f4d9a0'], { speed: 230, dir: -Math.PI / 2, r: 9, g: 420 }); }
          if (!calm) { freeze = e.crit || heavy ? 85 : 28; shake = Math.max(shake, e.atk === 'colosse' ? 17 : e.crit ? 11 : heavy ? 8 : 2.5); }
          break;
        }
        case 'dodge': { sfx.dodge(); const [x, y] = screen(e.s, 190); fx.say(x, y, 'Esquive', '#9ff0e6', 25); const [a, b] = screen(e.s, 2); fx.burst(a, b, 7, ['#e8b56a', '#f4d9a0'], { speed: 150, r: 7, g: 260 }); break; }
        case 'miss': { sfx.dodge(); const [x, y] = screen((1 - e.s) as Side, 190); fx.say(x, y, 'Raté', '#f4e7cf', 21); break; }
        case 'parry': { sfx.parry(); const [x, y] = screen(e.s, 180); fx.say(x, y, 'Parade parfaite', '#ffe27a', 30); fx.ring(x, y + 60 * zoom, 90 * zoom, '#ffe27a'); if (!calm) freeze = 120; break; }
        case 'break': { sfx.break(); const [x, y] = screen(e.s, 200); fx.say(x, y, 'Garde brisée', '#ff9a5a', 29); fx.burst(x, y + 80 * zoom, 14, ['#d79a3a', '#8c5130', '#f0b83c'], { speed: 330, r: 7 }); break; }
        case 'bleed': { state.hp[e.s] = e.hp; sfx.bleed(); const [x, y] = screen(e.s, 150); fx.say(x, y, String(e.dmg), '#ff8f86', 20); fx.burst(x, y + 40 * zoom, 3, ['#c4302b'], { speed: 90, r: 4 }); break; }
        case 'survive': { state.hp[e.s] = e.hp; sfx.survive(); const [x, y] = screen(e.s, 200); fx.say(x, y, 'Dernier souffle', '#fff3b8', 34); fx.ring(x, y + 90 * zoom, 130 * zoom, '#fff3b8'); break; }
        case 'swing': sfx.swing(e.atk === 'puissant' || e.atk === 'colosse'); break;
        case 'skill': {
          sfx.skill(e.id); const [x, y] = screen(e.s, 224); fx.say(x, y, SKILLS[e.id]!.name, '#ffc233', 27);
          if (e.id === 'cri') fx.ring(x, y + 60 * zoom, 190 * zoom, '#ff9a3c');
          if (e.id === 'ombre') fx.burst(x, y + 120 * zoom, 18, ['#3a1238', '#6c2f86'], { speed: 150, r: 11, g: -120 });
          if (e.id === 'charge') { const [a, b] = screen(e.s, 4); fx.burst(a, b, 16, ['#e8b56a', '#f4d9a0'], { speed: 220, r: 10, g: 200 }); }
          break;
        }
        case 'stamina': state.stamina[e.s] = e.v; break;
        case 'fever': sfx.roar(); break;
        case 'end': {
          if (!calm) shake = 14;
          stopFight(); sfx.roar();
          setOver(true);
          for (let k = 0; k < 5; k++) setTimeout(() => { const [x] = screen(e.winner, 0); fx.burst(x, H * 0.12, 16, ['#7fae3a', '#5a9440', '#ffc233'], { kind: 'laurel', speed: 210, g: 170, r: 8, life: 2.4 }); }, 400 + k * 260);
          break;
        }
      }
    }

    function frame(now: number) {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(50, now - last); last = now;
      const { speed, paused } = control.current;
      if (freeze > 0) freeze -= dt * speed;
      else if (!paused) t += dt * (finish ? (t < finish + 700 && !calm ? 0.4 : 1) : speed);
      let changed = false;
      while (i < result.events.length && result.events[i]!.t <= t) {
        const e = result.events[i]!; play(e); i++; changed = true;
        if (e.k === 'end') finish = e.t;
      }
      for (const s of [0, 1] as Side[]) {
        const now = (['etourdi', 'entrave', 'saignement', 'galvanise', 'ombre', 'centurion'] as StatusId[]).filter((id) => !finish && hasStatus(tracks[s], id, t));
        if (now.join() !== state.status[s].join()) { state.status[s] = now; changed = true; }
      }
      if (changed) setHud({ hp: [...state.hp], stamina: [...state.stamina], status: [state.status[0], state.status[1]] });

      const xs = ([0, 1] as Side[]).map((s) => positionAt(tracks[s], s, t).x * UNIT);
      const gap = Math.abs(xs[1]! - xs[0]!);
      const target = Math.max(0.46, Math.min(W / (gap + (W < 640 ? 210 : 380)), H / 470, 1.9)) * (finish && !calm ? 1.12 : 1);
      const winner = result.winner;
      const focus = finish ? xs[winner]! * 0.65 + (xs[0]! + xs[1]!) * 0.175 : (xs[0]! + xs[1]!) / 2;
      const k = zoom === 0 ? 1 : 1 - Math.pow(0.0025, dt / 1000);
      zoom += (target - zoom) * k; cx += (focus - cx) * k;
      shake *= Math.pow(0.002, dt / 1000);
      const sx = shake > 0.3 ? Math.sin(now / 17) * shake : 0, sy = shake > 0.3 ? Math.cos(now / 13) * shake * 0.6 : 0;
      cam.setAttribute('transform', `translate(${(W / 2 + sx).toFixed(2)} ${(ground() + sy).toFixed(2)}) scale(${zoom.toFixed(4)}) translate(${(-cx).toFixed(2)} 0)`);
      for (const { n, d } of layers) if (d < 1) n.setAttribute('transform', `translate(${((cx - 7 * UNIT) * (1 - d)).toFixed(1)} 0)`);

      for (const s of [0, 1] as Side[]) {
        const n = nodes[s]!;
        const pose = poseAt(tracks[s], s, t, calm);
        n.g.setAttribute('transform', `translate(${xs[s]!.toFixed(2)} 0)`);
        applyPose(n.joints, pose);
        n.shadow.setAttribute('transform', `translate(${((s === 0 ? 1 : -1) * pose.x + (pose.rot ? (s === 0 ? -1 : 1) * 70 * clamp01(-pose.rot / 86) : 0)).toFixed(1)} 0) scale(${(1 + clamp01(-pose.rot / 86) * 1.1).toFixed(2)} 1)`);
        for (const el of n.fx) { const on = state.status[s].includes(el.dataset.fx as StatusId); if ((el.getAttribute('display') === null) !== on) { if (on) el.removeAttribute('display'); else el.setAttribute('display', 'none'); } }
      }
      fx.draw(ctx, W, H, paused ? 0 : (dt / 1000) * Math.min(speed, 1.5));
      if (finish && t > finish + 3300) { cancelAnimationFrame(raf); done.current(); }
    }
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [input, result]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLButtonElement && e.key === ' ') return;
      if (e.key === ' ') { e.preventDefault(); setPaused((p) => !p); }
      if (e.key === 'Escape') done.current();
      if (['1', '2', '4'].includes(e.key)) setSpeed(Number(e.key));
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);

  return <div className="fight" ref={boxRef}>
    <svg ref={svgRef} className="stage" aria-hidden="true"><BackdropDefs /><World input={input} /></svg>
    <canvas ref={canvasRef} aria-hidden="true" />
    <div className="hud"><Bar s={0} input={input} hud={hud} max={result.maxHp[0]} /><Bar s={1} input={input} hud={hud} max={result.maxHp[1]} /></div>
    <div className="fight-foot">
      <div className="log" aria-live="polite">{lines.map((l) => <p key={l.id}>{l.text}</p>)}</div>
      <div className="fight-controls">
        <button className="ghost" onClick={() => setPaused(!paused)} aria-label={paused ? 'Reprendre' : 'Pause'}><Icon name={paused ? 'play' : 'pause'} /></button>
        <div className="speeds" role="group" aria-label="Vitesse">{[1, 2, 4].map((v) => <button key={v} aria-pressed={speed === v} onClick={() => setSpeed(v)}>×{v}</button>)}</div>
        <button className="ghost" onClick={() => { setSound(!sound); toggleSound(!sound); }} aria-label={sound ? 'Couper le son' : 'Activer le son'}><Icon name={sound ? 'sound' : 'mute'} /></button>
        <button className="ghost wide" onClick={() => done.current()}>{over ? 'Résultat' : 'Passer'}</button>
      </div>
    </div>
  </div>;
}

