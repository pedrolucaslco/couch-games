'use strict';
/* Revolta dos Eletros — FPS de sofá de 1 a 8 jogadores. O desenho do mundo está em gl.js.
   Ordem: utilidades, som, cores, fases, entrada, simulação, HUD, telas, laço. */
const $ = (i) => document.getElementById(i),
  PI = Math.PI,
  TAU = PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const angd = (a) => {
  a = (a + PI) % TAU;
  return (a < 0 ? a + TAU : a) - PI;
};
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const COR = ['#ff6b4a', '#35c4b5', '#f7c53b', '#8fb4ff', '#ff9ccf', '#a5dd5b', '#e9e0d2', '#c79bff'];
const NOME = ['Tomate', 'Menta', 'Mostarda', 'Azulejo', 'Chiclete', 'Limão', 'Farinha', 'Uva'];

/* ---------- som ---------- */
let AC,
  master,
  noise,
  muted = false;
function audio() {
  if (AC) {
    if (AC.state === 'suspended') AC.resume();
    return;
  }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    master = AC.createGain();
    master.gain.value = muted ? 0 : 0.5;
    const comp = AC.createDynamicsCompressor();
    master.connect(comp);
    comp.connect(AC.destination);
    noise = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  } catch (e) {
    AC = null;
  }
}
function tone(type, f0, f1, dur, vol, t = 0) {
  if (!AC) return;
  const s = AC.currentTime + t,
    o = AC.createOscillator(),
    g = AC.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, s);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), s + dur);
  g.gain.setValueAtTime(vol, s);
  g.gain.exponentialRampToValueAtTime(0.001, s + dur);
  o.connect(g);
  g.connect(master);
  o.start(s);
  o.stop(s + dur);
}
function hiss(f, dur, vol, t = 0, q = 0.8) {
  if (!AC) return;
  const s = AC.currentTime + t,
    b = AC.createBufferSource(),
    fl = AC.createBiquadFilter(),
    g = AC.createGain();
  b.buffer = noise;
  b.loop = true;
  fl.type = 'bandpass';
  fl.frequency.setValueAtTime(f, s);
  fl.frequency.exponentialRampToValueAtTime(Math.max(60, f * 0.3), s + dur);
  fl.Q.value = q;
  g.gain.setValueAtTime(vol, s);
  g.gain.exponentialRampToValueAtTime(0.001, s + dur);
  b.connect(fl);
  fl.connect(g);
  g.connect(master);
  b.start(s, Math.random() * 0.5);
  b.stop(s + dur);
}
const SFX = {
  w0: (v) => {
    hiss(2400, 0.14, 0.5 * v);
    tone('square', 520, 140, 0.09, 0.12 * v);
  },
  w1: (v) => {
    hiss(900, 0.35, 1 * v);
    tone('triangle', 190, 40, 0.22, 0.7 * v);
    tone('sine', 300, 900, 0.08, 0.2 * v, 0.3);
  },
  w2: (v) => {
    hiss(3200, 0.06, 0.35 * v);
    tone('sawtooth', 240, 90, 0.06, 0.2 * v);
  },
  dry: (v) => tone('square', 160, 120, 0.05, 0.12 * v),
  hit: (v) => tone('square', 900, 300, 0.05, 0.1 * v),
  boom: (v) => {
    hiss(500, 0.7, 1.2 * v, 0, 0.4);
    tone('sine', 120, 28, 0.6, 0.9 * v);
  },
  die: (v) => {
    tone('sawtooth', 420, 50, 0.4, 0.25 * v);
    hiss(1800, 0.25, 0.4 * v, 0.05);
    tone('square', 90, 40, 0.3, 0.15 * v, 0.1);
  },
  toast: (v) => {
    tone('sine', 300, 820, 0.1, 0.3 * v);
    hiss(3000, 0.05, 0.2 * v);
  },
  bzz: (v) => tone('sawtooth', 110, 130, 0.3, 0.2 * v),
  wake: (v) => {
    tone('square', 320, 640, 0.08, 0.12 * v);
    tone('square', 640, 960, 0.1, 0.12 * v, 0.09);
  },
  hurt: (v) => {
    tone('triangle', 260, 110, 0.18, 0.45 * v);
    hiss(700, 0.1, 0.3 * v);
  },
  down: (v) => tone('sawtooth', 360, 60, 0.7, 0.3 * v),
  get: (v) => {
    tone('square', 620, 640, 0.06, 0.12 * v);
    tone('square', 930, 940, 0.1, 0.12 * v, 0.06);
  },
  key: (v) => [523, 659, 784, 1047].forEach((f, i) => tone('square', f, f, 0.12, 0.14 * v, i * 0.08)),
  door: (v) => {
    hiss(420, 0.35, 0.3 * v, 0, 2);
    tone('sawtooth', 70, 110, 0.3, 0.12 * v);
  },
  no: (v) => {
    tone('square', 150, 140, 0.1, 0.15 * v);
    tone('square', 110, 100, 0.16, 0.15 * v, 0.12);
  },
  win: (v) => [392, 523, 659, 784, 1047].forEach((f, i) => tone('square', f, f, 0.2, 0.14 * v, i * 0.12)),
  chute: (v) => {
    hiss(700, 0.08, 0.6 * v);
    tone('sine', 190, 70, 0.12, 0.7 * v);
  },
  chute2: (v) => {
    hiss(900, 0.14, 0.9 * v);
    tone('sine', 230, 55, 0.18, 1 * v);
  },
  passe: (v) => {
    hiss(1100, 0.05, 0.3 * v);
    tone('sine', 260, 120, 0.08, 0.45 * v);
  },
  desliza: (v) => hiss(1700, 0.32, 0.4 * v, 0, 0.6),
  parede: (v) => {
    tone('triangle', 150, 80, 0.09, 0.35 * v);
    hiss(500, 0.06, 0.2 * v);
  },
  trave: (v) => {
    tone('square', 620, 600, 0.25, 0.12 * v);
    tone('sine', 1240, 1200, 0.4, 0.2 * v);
  },
  bip: (v) => tone('square', 660, 660, 0.09, 0.1 * v),
  apito: (v) => {
    for (const t of [0, 0.22]) {
      tone('square', 2350, 2300, t ? 0.4 : 0.14, 0.07 * v, t);
      tone('square', 2420, 2380, t ? 0.4 : 0.14, 0.06 * v, t);
    }
  },
  gol: (v) => {
    hiss(900, 2.4, 0.9 * v, 0, 0.3);
    hiss(1500, 2, 0.5 * v, 0.1, 0.3);
    [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone('square', f, f, 0.16, 0.12 * v, i * 0.11));
  },
  buzina: (v) => {
    for (const f of [311, 392]) {
      tone('sawtooth', f, f, 0.28, 0.1 * v);
      tone('square', f, f, 0.28, 0.05 * v);
    }
  },
  porta: (v) => {
    hiss(3200, 0.28, 0.3 * v, 0, 0.7);
    tone('sine', 300, 160, 0.12, 0.1 * v, 0.18);
  },
  batida: (v) => {
    hiss(500, 0.3, 0.9 * v, 0, 0.5);
    tone('triangle', 140, 45, 0.25, 0.6 * v);
    tone('square', 700, 200, 0.08, 0.1 * v);
  },
  pega: (v) => tone('triangle', 360, 560, 0.07, 0.3 * v),
  solta: (v) => {
    tone('triangle', 420, 230, 0.08, 0.3 * v);
    hiss(700, 0.05, 0.15 * v);
  },
  agua: (v) => {
    hiss(500, 0.7, 0.4 * v, 0, 1.5);
    tone('sine', 180, 320, 0.3, 0.15 * v);
  },
  dobra: (v) => hiss(2600, 0.08, 0.22 * v),
  sino: (v) => {
    tone('sine', 1320, 1310, 0.35, 0.28 * v);
    tone('sine', 1760, 1750, 0.45, 0.22 * v, 0.09);
  },
  join: (v) => {
    tone('square', 440, 880, 0.12, 0.14 * v);
  },
};
function play(n, x, y, b = 1) {
  let v = b;
  if (x !== undefined && G && MODE === 'fps') {
    let d = 99;
    for (const p of G.pl) d = Math.min(d, Math.hypot(p.x - x, p.y - y));
    v *= clamp(1.15 - d / 13, 0, 1);
  }
  if (v > 0.03 && AC) SFX[n](v);
}
let step = 0,
  nextT = 0;
const RIFF = [
  [0, 0, 12, 0, 0, 10, 0, 0, 8, 0, 0, 6, 0, 7, 8, 0],
  [0, 12, 0, 3, 0, 12, 0, 5, 0, 12, 0, 6, 5, 3, 0, -2],
  [0, 0, 1, 0, 0, 12, 1, 0, 0, 0, 1, 0, 6, 5, 3, 1],
];
setInterval(() => {
  if (!AC || AC.state !== 'running' || state !== 'play' || !G) return;
  if (nextT < AC.currentTime) nextT = AC.currentTime + 0.05;
  if (MODE === 'fut') {
    while (nextT < AC.currentTime + 0.2) {
      const t = nextT - AC.currentTime,
        i = step % 16;
      if (i % 4 === 0) tone('sine', i % 8 ? 72 : 98, i % 8 ? 44 : 52, 0.2, i % 8 ? 0.5 : 0.26, t);
      hiss(6500, 0.035, i % 4 === 0 ? 0.13 : i % 2 ? 0.05 : 0.08, t);
      if ([2, 5, 7, 10, 13, 15].includes(i)) tone('triangle', 420, 360, 0.05, 0.16, t);
      if ([0, 3, 6, 10, 12].includes(i)) tone('square', 880, 860, 0.03, 0.03, t);
      step++;
      nextT += 0.118;
    }
    return;
  }
  if (MODE === 'bus') {
    const A0 = [
        [0, 4, 7, 11],
        [9, 12, 16, 19],
        [2, 5, 9, 12],
        [7, 11, 14, 17],
      ],
      bs = [0, -3, 2, -5];
    while (nextT < AC.currentTime + 0.2) {
      const t = nextT - AC.currentTime,
        i = step % 16,
        b = (step >> 4) % 4,
        f = 110 * 2 ** (bs[b] / 12);
      if (i === 0 || i === 6 || i === 8 || i === 14)
        tone('triangle', f * (i === 6 || i === 14 ? 1.5 : 1), f * (i === 6 || i === 14 ? 1.5 : 1), 0.2, 0.17, t);
      if ([2, 5, 8, 11, 14].includes(i))
        for (const k of A0[b]) tone('sine', 220 * 2 ** (k / 12), 220 * 2 ** (k / 12), 0.13, 0.035, t);
      hiss(7000, 0.02, i % 4 === 2 ? 0.07 : 0.03, t);
      if ([0, 3, 6, 10, 12].includes(i)) tone('square', 1100, 1080, 0.02, 0.02, t);
      step++;
      nextT += 0.125;
    }
    return;
  }
  if (MODE === 'lav') {
    const B0 = [0, 0, 7, 0, 5, 0, 7, 9, 0, 0, 7, 0, 10, 9, 7, 5],
      hot = LV.S.t < 30 && !LV.S.demo ? 0.86 : 1;
    while (nextT < AC.currentTime + 0.2) {
      const t = nextT - AC.currentTime,
        i = step % 16,
        f = 98 * ((step >> 5) & 1 ? 1.335 : 1) * 2 ** (B0[i] / 12);
      if (i % 2 === 0 || i === 7) tone('triangle', f, f, 0.12, 0.2, t);
      if (i % 4 === 2)
        for (const k of [4, 4 * 1.26, 6])
          tone('square', (((f / f) * 98 * k) / 2) * ((step >> 5) & 1 ? 1.335 : 1), (98 * k) / 2, 0.05, 0.022, t);
      if (i % 8 === 0) tone('sine', 120, 45, 0.12, 0.3, t);
      if (i % 8 === 4) hiss(1800, 0.07, 0.16, t);
      hiss(7500, 0.025, i % 2 ? 0.03 : 0.06, t);
      step++;
      nextT += 0.128 * hot;
    }
    return;
  }
  while (nextT < AC.currentTime + 0.2) {
    const sp = [0.135, 0.125, 0.112][G.li],
      t = nextT - AC.currentTime,
      r = RIFF[G.li][step % 16],
      root = [55, 49, 46.25][G.li] * ((step >> 5) & 1 ? 1.122 : 1),
      f = root * 2 ** (r / 12);
    tone('sawtooth', f, f * 0.99, sp * 1.1, 0.11, t);
    tone('square', f / 2, f / 2, sp, 0.07, t);
    if (step % 8 === 0) tone('sine', 130, 40, 0.14, 0.4, t);
    if (step % 8 === 4) hiss(1500, 0.1, 0.22, t);
    if (step % 2 === 0) hiss(8000, 0.03, 0.07, t);
    if (G.boss && step % 4 === 2) tone('square', f * 4, f * 4, 0.05, 0.04, t);
    step++;
    nextT += sp;
  }
}, 60);

/* ---------- cores das fases e retrato dos jogadores ---------- */
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
/* parede A, B, junta, faixa, chão A, B, teto A, B */
const pal = (...c) => new Float32Array(c.flatMap(hex).map((v) => v / 255));
const THEME = [
  {
    fog: [16, 7, 14],
    wh: 1.1,
    amb: 0.3,
    col: pal('#c06247', '#9c4b39', '#4e2c2c', '#4e2c2c', '#8a7466', '#6f5c52', '#5d4742', '#4d3b38'),
  },
  {
    fog: [10, 20, 22],
    wh: 1.3,
    amb: 0.42,
    col: pal('#e4efdd', '#cfe2d2', '#2f8f8a', '#2f9a94', '#ecd9b0', '#b9473a', '#9aa89e', '#8b998f'),
  },
  {
    fog: [40, 18, 12],
    wh: 1.75,
    amb: 0.46,
    col: pal('#97705a', '#7b5744', '#f2b632', '#241a20', '#6d5a57', '#584846', '#43333a', '#372a30'),
  },
];
function face(c, box) {
  const k = document.createElement('canvas');
  k.width = k.height = 144;
  const g = k.getContext('2d'),
    col = COR[c],
    d = '#241a28';
  g.scale(1.5, 1.5);
  g.lineWidth = 2;
  g.strokeStyle = '#17080f';
  const R = (x, y, w, h, f, r = 2) => {
    g.fillStyle = f;
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fill();
    g.stroke();
  };
  R(35, 72, 11, 18, '#3f5078');
  R(50, 72, 11, 18, '#3f5078');
  R(31, 86, 16, 7, d);
  R(49, 86, 16, 7, d);
  R(22, 50, 10, 20, col);
  R(64, 50, 10, 20, col);
  R(30, 46, 36, 28, col);
  R(30, 68, 36, 6, d);
  R(32, 20, 32, 28, '#d99a6c');
  g.fillStyle = d;
  g.fillRect(40, 30, 4, 7);
  g.fillRect(52, 30, 4, 7);
  g.fillRect(42, 41, 12, 2);
  R(68, 17, 20, 5, d);
  R(25, 18, 46, 5, d);
  R(27, 7, 42, 13, col, 4);
  box.prepend(k);
}

/* ---------- fases ---------- */
const MAPS = [
  [
    '#########################',
    '#P..P#.....a....#g.....h#',
    '#....#..*.....*.#..t....#',
    '#.*..D..........D....*.K#',
    '#....#....o.....#..t....#',
    '#P..P#.......b..#......b#',
    '#########D#####D#####D###',
    '#h.....#....#.......#...#',
    '#..2...D..*.#..a..a.D.*.#',
    '#......#....#...*...#...#',
    '#g..*..#.t..#.......#a..#',
    '#......#....###D#########',
    '###D####....#......#....#',
    '#......#.a..#..o...#.g..#',
    '#..*...D....D...*..L..*X#',
    '#.a..a.#..*.#..t...#....#',
    '#.....b#....#h...o.#.g..#',
    '#########################',
  ],
  [
    '#############################',
    '#P..P#....#..t.....t..#h...b#',
    '#....#.a..#...........#.*...#',
    '#..*.D....D.*..==..*..D...m.#',
    '#....#..*.#....==.....#.....#',
    '#P..P#....#..a.....a..#g..3.#',
    '####D####D######D########D###',
    '#g.....#.....#......#.......#',
    '#..o...#..t..#.t..t.#..*....#',
    '#...*..D.....D...*..D....a..#',
    '#......#..*..#......#.......#',
    '#.a..b.#.....#..o.h.#.a...o.#',
    '####D######D###D#############',
    '#.........#.....#...........#',
    '#..*...m..#..a..#..*.....*..#',
    '#.........D.....#....t......#',
    '#K........#..*..L........X..#',
    '#g..*..a..#.....#....t......#',
    '#....h....#b....#..*.....*..#',
    '#############################',
  ],
  [
    '###############################',
    '#P..P#.......#......#........h#',
    '#....#.a..t..#..m...#..t...t..#',
    '#..*.D...*...D...*..D....*....#',
    '#....#.......#......#.a......K#',
    '#P..P#..b..h.#..2.3.#......b..#',
    '#######D########D####D#########',
    '#g......#.................#..g#',
    '#..m..*.#.*....o...o....*.#.h.#',
    '#.......D.................D.*.#',
    '#..a..b.#....a..........a.#.b.#',
    '##########......===.......#####',
    '#########.......===.......#####',
    '#########.................#####',
    '#################L#############',
    '#.............................#',
    '#..*....=...........=.....*...#',
    '#.b...........................#',
    '#.............B............h..#',
    '#..*....=...........=.....*...#',
    '#h.......................b....#',
    '###############################',
  ],
];
const FASE = ['Porão', 'Cozinha', 'Fábrica'];
const CAM = [
  [7.2, 4.8, -0.35],
  [11.6, 2.2, 0.55],
  [9.6, 10.2, -0.3],
];
const ET = {
  asp: { hp: 30, sp: 2.35, r: 0.25, sz: 0.62, pts: 50, cd: 0.8 },
  tor: { hp: 48, sp: 1.35, r: 0.28, sz: 0.78, pts: 100, cd: 2 },
  mic: { hp: 160, sp: 0.95, r: 0.36, sz: 1, pts: 250, cd: 2.6 },
  bos: { hp: 1500, sp: 1.25, r: 0.62, sz: 1.6, pts: 500, cd: 2 },
  gas: { hp: 16, sp: 0, r: 0.25, sz: 0.72, pts: 0 },
};
const WP = [
  { n: 'Secador', cd: 0.3, d: 15, am: null },
  { n: 'Desentupidor 12', cd: 0.85, d: 10, pel: 7, am: 0, sp: 0.11 },
  { n: 'Batedeira', cd: 0.09, d: 10, am: 1, sp: 0.05 },
];

let G = null,
  state = 'hub',
  lobby = [],
  level = 0,
  MODE = 'fps';
function load(li, list, demo) {
  const m = MAPS[li],
    h = m.length,
    w = m[0].length,
    t = THEME[li];
  const grid = new Uint8Array(w * h),
    doors = [],
    sp = [];
  G = {
    li,
    w,
    h,
    t,
    grid,
    doorAt: {},
    doors,
    en: [],
    sh: [],
    pk: [],
    pa: [],
    dn: [],
    co: [],
    lamps: [],
    pl: [],
    seen: new Uint8Array(w * h),
    key: false,
    exit: null,
    time: 0,
    msg: '',
    msgT: 0,
    flow: new Int16Array(w * h),
    flowT: 0,
    boss: null,
    end: 0,
    flash: 0,
    demo,
    wipe: 0,
  };
  const n = Math.max(1, list.length);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const c = m[y][x],
        i = y * w + x,
        X = x + 0.5,
        Y = y + 0.5;
      if (c === '#') grid[i] = (x * 7 + y * 13 + x * y) % 6 === 0 ? 5 : 1;
      else if (c === '=') grid[i] = 2;
      else if (c === 'D' || c === 'L') {
        grid[i] = c === 'D' ? 3 : 4;
        const d = { x, y, o: 0, t: 0, lock: c === 'L', on: false };
        doors.push(d);
        G.doorAt[i] = d;
      } else if (c === 'P') sp.push([X, Y]);
      else if (c === '*') {
        G.lamps.push([X, Y]);
      } else if (c === 'X') {
        G.exit = { x: X, y: Y };
      } else if ('atmBo'.includes(c) && c !== '.') {
        const k = { a: 'asp', t: 'tor', m: 'mic', B: 'bos', o: 'gas' }[c],
          e = ET[k],
          hp = k === 'gas' ? e.hp : e.hp * (1 + (k === 'bos' ? 0.7 : 0.28) * (n - 1));
        G.en.push({
          k,
          x: X,
          y: Y,
          hp,
          max: hp,
          cd: rnd(0.6, 1.6),
          aw: false,
          an: rnd(9),
          hu: 0,
          at: 0,
          fa: demo ? Math.atan2(CAM[li][1] - Y, CAM[li][0] - X) : rnd(TAU),
        });
      } else if ('hb23Kg'.includes(c)) {
        const k = { h: 'hp', b: 'am', 2: 'w1', 3: 'w2', K: 'key', g: 'gear' }[c];
        G.pk.push({ k, x: X, y: Y, b: rnd(6) });
        if ((c === 'h' || c === 'b') && n > 3)
          G.pk.push({ k, x: X + 0.35, y: Y + 0.35 < y + 1 ? Y + 0.3 : Y, b: rnd(6) });
      }
    }
  G.boss = null;
  bake();
  mapInit();
  GX.level(G);
  list.forEach((l, i) => {
    const s = sp[i % sp.length],
      o = i >= 4 ? 0.35 : 0;
    const a = Math.atan2(3.5 - s[1], 5.5 - s[0]);
    G.pl.push(
      Object.assign(l, {
        x: s[0] + (s[0] < 3 ? o : -o),
        y: s[1] + (s[1] < 3 ? o : -o),
        a,
        hp: 100,
        cd: 0,
        down: 0,
        rev: 0,
        hurt: 0,
        bob: 0,
        rec: 0,
        fl: 0,
        inv: 2,
        shk: 0,
        got: '',
        gotT: 0,
        out: false,
        w: l.w || 0,
        guns: l.guns || [1, 0, 0],
        am: l.am || [0, 0],
        sw: 0,
        mv: 0,
        lv0: {
          gear: l.gear || 0,
          pts: l.pts,
          kills: l.kills,
          guns: [...(l.guns || [1, 0, 0])],
          am: [...(l.am || [0, 0])],
        },
      }),
    );
  });
  if (!demo) say(li === 2 ? 'Ache o cartão e desligue a Geladeira' : 'Ache o cartão vermelho', 4);
}
const LS = 4;
function bake() {
  const { w, h, lamps, t } = G,
    W = w * LS,
    L = (G.light = new Float32Array(W * h * LS).fill(t.amb));
  for (const [lx, ly] of lamps) {
    const r = G.li === 2 ? 6.5 : 5.2;
    for (let y = Math.max(0, ((ly - r) * LS) | 0); y < Math.min(h * LS, (ly + r) * LS); y++)
      for (let x = Math.max(0, ((lx - r) * LS) | 0); x < Math.min(W, (lx + r) * LS); x++) {
        const X = (x + 0.5) / LS,
          Y = (y + 0.5) / LS,
          d = Math.hypot(X - lx, Y - ly);
        if (d < r && !G.grid[(Y | 0) * w + (X | 0)] && los(lx, ly, X, Y, true)) {
          const k = 1 - d / r;
          L[y * W + x] = Math.min(1.1, L[y * W + x] + k * k * 1.15);
        }
      }
  }
  /* portas e paredes herdam a luz vizinha */
  const M = L.slice();
  for (let y = 1; y < h * LS - 1; y++)
    for (let x = 1; x < W - 1; x++)
      M[y * W + x] =
        (L[y * W + x] * 2 + L[y * W + x - 1] + L[y * W + x + 1] + L[(y - 1) * W + x] + L[(y + 1) * W + x]) / 6;
  for (let y = 1; y < h * LS - 1; y++)
    for (let x = 1; x < W - 1; x++)
      if (G.grid[((y / LS) | 0) * w + ((x / LS) | 0)]) {
        let m = 0;
        for (const o of [-1, 1, -W, W]) {
          const j = y * W + x + o,
            q =
              G.grid[
                (((y + (o === -W ? -1 : o === W ? 1 : 0)) / LS) | 0) * w +
                  (((x + (o === -1 ? -1 : o === 1 ? 1 : 0)) / LS) | 0)
              ];
          if (!q) m = Math.max(m, M[j]);
        }
        if (m) L[y * W + x] = m * 0.8;
        else L[y * W + x] = M[y * W + x];
      } else L[y * W + x] = M[y * W + x];
}
/* mapa explorado: uma imagem de 1 pixel por célula, repintada só quando algo novo aparece */
const mapC = document.createElement('canvas'),
  mapX = mapC.getContext('2d');
let seeT = 0;
function mapInit() {
  mapC.width = G.w;
  mapC.height = G.h;
  seeT = 0;
}
function see() {
  for (const p of G.pl)
    if (!p.out)
      for (let i = -14; i <= 14; i++) {
        const a = p.a + i * 0.05,
          dx = Math.cos(a) * 0.24,
          dy = Math.sin(a) * 0.24;
        let x = p.x,
          y = p.y;
        for (let n = 0; n < 60; n++) {
          const j = (y | 0) * G.w + (x | 0);
          if (!G.seen[j]) {
            G.seen[j] = 1;
            const k = G.grid[j];
            mapX.fillStyle = k === 0 ? '#4a3340' : k === 3 ? '#57e0b0' : k === 4 ? '#ff3b2f' : '#c9a88c';
            mapX.fillRect(x | 0, y | 0, 1, 1);
          }
          if (solid(x | 0, y | 0)) break;
          x += dx;
          y += dy;
        }
      }
}
function say(t, s = 2.5) {
  G.msg = t;
  G.msgT = s;
}

/* ---------- colisão e visão ---------- */
function solid(cx, cy) {
  if (cx < 0 || cy < 0 || cx >= G.w || cy >= G.h) return true;
  const c = G.grid[cy * G.w + cx];
  if (!c) return false;
  if (c === 3 || c === 4) return G.doorAt[cy * G.w + cx].o < 0.75;
  return true;
}
function free(x, y, r) {
  return !(
    solid((x - r) | 0, (y - r) | 0) ||
    solid((x + r) | 0, (y - r) | 0) ||
    solid((x - r) | 0, (y + r) | 0) ||
    solid((x + r) | 0, (y + r) | 0)
  );
}
function move(e, dx, dy, r) {
  let ok = false;
  if (free(e.x + dx, e.y, r)) {
    e.x += dx;
    ok = true;
  }
  if (free(e.x, e.y + dy, r)) {
    e.y += dy;
    ok = true;
  }
  return ok;
}
function los(x0, y0, x1, y1, st) {
  const d = Math.hypot(x1 - x0, y1 - y0),
    n = Math.ceil(d * 6);
  for (let i = 1; i < n; i++) {
    const x = (x0 + ((x1 - x0) * i) / n) | 0,
      y = (y0 + ((y1 - y0) * i) / n) | 0;
    if (st ? G.grid[y * G.w + x] : solid(x, y)) return false;
  }
  return true;
}
function rayLen(x, y, a, max = 24) {
  const dx = Math.cos(a) * 0.06,
    dy = Math.sin(a) * 0.06;
  let d = 0;
  while (d < max) {
    x += dx;
    y += dy;
    d += 0.06;
    if (solid(x | 0, y | 0)) return d;
  }
  return max;
}
function flow() {
  const f = G.flow.fill(9999),
    q = [];
  for (const p of G.pl)
    if (!p.down) {
      const i = (p.y | 0) * G.w + (p.x | 0);
      f[i] = 0;
      q.push(i);
    }
  for (let h = 0; h < q.length; h++) {
    const i = q[h],
      d = f[i] + 1;
    for (const j of [i - 1, i + 1, i - G.w, i + G.w]) {
      const c = G.grid[j];
      if (f[j] > d && (c === 0 || c === 3 || (c === 4 && G.key))) {
        f[j] = d;
        q.push(j);
      }
    }
  }
}

/* ---------- entrada ---------- */
const K = {},
  prev = {};
let mouse = { dx: 0, fire: false, sw: 0, lock: false };
const touches = new Map(),
  hot = {};
addEventListener('keydown', (e) => {
  if (e.metaKey || (e.ctrlKey && e.code !== 'ControlRight')) return;
  const ui = e.target.closest && e.target.closest('button');
  if (ui && (e.code === 'Enter' || e.code === 'Space')) {
    ui.blur();
  }
  if (/^(Arrow|Space|Tab|Enter|Slash|Quote)/.test(e.code) && !(e.code === 'Tab' && state !== 'play'))
    e.preventDefault();
  K[e.code] = true;
  audio();
});
addEventListener('keyup', (e) => {
  K[e.code] = false;
});
addEventListener('blur', () => {
  for (const k in K) K[k] = false;
  mouse.fire = false;
  if (state === 'play' && !window.__test) pause();
});
const cvs = $('c');
document.addEventListener('pointerlockchange', () => {
  const was = mouse.lock;
  mouse.lock = document.pointerLockElement === cvs;
  if (was && !mouse.lock && state === 'play') pause();
});
document.addEventListener('mousemove', (e) => {
  if (mouse.lock) mouse.dx += clamp(e.movementX, -200, 200);
});
addEventListener(
  'wheel',
  (e) => {
    if (mouse.lock) mouse.sw = 1;
  },
  { passive: true },
);
cvs.addEventListener('pointerdown', (e) => {
  audio();
  const fut = !!ext(),
    PLS = fut ? ext().hum : G.pl;
  if (fut && e.pointerType === 'mouse' && !PLS.some((p) => p.dev[0] === 't')) return;
  if (!fut && e.pointerType === 'mouse') {
    if (state === 'play' && G.pl.some((p) => p.dev === 'kb1')) {
      if (!mouse.lock) {
        try {
          const r = cvs.requestPointerLock();
          r && r.catch && r.catch(() => {});
        } catch (_) {}
      } else if (e.button === 2) mouse.sw = 1;
      else mouse.fire = true;
      return;
    }
    if (state !== 'play' || !G.pl.some((p) => p.dev.startsWith('t'))) return;
  }
  if (state !== 'play') return;
  e.preventDefault();
  const x = e.clientX,
    y = e.clientY;
  const p = PLS.find(
    (p) => p.dev[0] === 't' && x >= p.rc[0] && x < p.rc[0] + p.rc[2] && y >= p.rc[1] && y < p.rc[1] + p.rc[3],
  );
  if (!p) return;
  const b = btns(p),
    near = (q, k = 1.25) => Math.hypot(x - q[0], y - q[1]) < q[2] * k,
    h = hot[p.dev] || (hot[p.dev] = {});
  if (near(b.pause) && (!fut || (p.rc[0] + p.rc[2] >= W - 1 && p.rc[1] < 1))) {
    pause();
    return;
  }
  if (!fut && near(b.map)) {
    h.map = 1;
    return;
  }
  if (fut && near(b.chg)) {
    h.chg = 1;
    return;
  }
  const g = fut ? null : bag(p),
    gi = g ? Math.floor((x - g.x) / (g.z + g.g)) : 0;
  if (g && y >= g.y && y <= g.y + g.z && x >= g.x && gi < 5) {
    if (gi < 3) h.pick = gi + 1;
    return;
  }
  const t = {
    p,
    x,
    y,
    x0: x,
    y0: y,
    lx: x,
    m: near(b.sw) ? 'sw' : near(b.fire) ? 'fire' : x < p.rc[0] + p.rc[2] * 0.45 ? 'mv' : 'look',
  };
  if (t.m === 'sw') h.sw = 1;
  if (t.m === 'fire') h.fire = 1;
  if (t.m === 'mv') {
    p.sx = x;
    p.sy = y;
  }
  touches.set(e.pointerId, t);
  try {
    cvs.setPointerCapture(e.pointerId);
  } catch (_) {}
});
cvs.addEventListener('pointermove', (e) => {
  const t = touches.get(e.pointerId);
  if (!t) return;
  t.x = e.clientX;
  t.y = e.clientY;
});
for (const n of ['pointerup', 'pointercancel'])
  addEventListener(n, (e) => {
    if (e.pointerType === 'mouse') mouse.fire = false;
    touches.delete(e.pointerId);
  });
cvs.addEventListener('contextmenu', (e) => e.preventDefault());
function btns(p) {
  const [x, y, w, h] = p.rc,
    u = clamp(Math.min(w, h) * 0.115, 26, 58),
    sb = h >= innerHeight - 2 ? 14 : 4;
  return {
    fire: [x + w - u * 1.6, y + h - u * 2 - sb, u],
    sw: [x + w - u * 3.5, y + h - u * 1.25 - sb, u * 0.62],
    chg: [x + w - u * 3.45, y + h - u * 2.85 - sb, u * 0.58],
    map: [x + w - u * 2.1, y + u * 0.9, u * 0.45],
    pause: [x + w - u * 0.85, y + u * 0.9, u * 0.45],
    stick: [x + u * 2, y + h - u * 2 - sb, u * 1.15],
  };
}
const EK = ['fire', 'sw', 'chg', 'map', 'start', 'l', 'r', 'u', 'd', 'a', 'b', 'y', 'lb', 'rb'];
function read(dev) {
  /* mx lateral, my frente, tn giro por segundo, lk giro direto */
  const fut = !!ext(),
    o = {
      chg: false,
      mx: 0,
      my: 0,
      tn: 0,
      lk: 0,
      fire: false,
      sw: false,
      map: false,
      start: false,
      l: false,
      r: false,
    };
  if (dev === 'kb1') {
    o.my = (K.KeyW ? 1 : 0) - (K.KeyS ? 1 : 0);
    const s = (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0);
    if (mouse.lock) {
      o.mx = s;
      o.lk = mouse.dx * 0.0026;
      mouse.dx = 0;
    } else o.tn = s;
    if (fut) o.chg = !!(K.KeyE || K.KeyQ);
    else o.mx += (K.KeyE ? 1 : 0) - (K.KeyQ ? 1 : 0);
    o.fire = !!K.Space || mouse.fire;
    o.sw = !!K.KeyF || !!mouse.sw;
    mouse.sw = 0;
    o.pick = K.Digit1 ? 1 : K.Digit2 ? 2 : K.Digit3 ? 3 : 0;
    o.map = !!K.KeyM || !!K.Tab;
    o.start = !!K.Escape || !!K.KeyP;
    o.a = !!K.Space;
    o.b = !!K.KeyF || !!K.Escape || !!K.Backspace;
    o.y = !!K.KeyE;
    o.l = !!K.KeyA;
    o.r = !!K.KeyD;
  } else if (dev === 'kb2') {
    o.my = (K.ArrowUp ? 1 : 0) - (K.ArrowDown ? 1 : 0);
    o.tn = (K.ArrowRight ? 1 : 0) - (K.ArrowLeft ? 1 : 0);
    if (fut) o.chg = !!(K.Period || K.Comma);
    else o.mx = (K.Period ? 1 : 0) - (K.Comma ? 1 : 0);
    o.fire = !!(K.Enter || K.NumpadEnter || K.ControlRight || K.Numpad0);
    o.sw = !!(K.ShiftRight || K.NumpadDecimal);
    o.map = !!K.Slash;
    o.a = !!(K.Enter || K.NumpadEnter);
    o.b = !!K.ShiftRight;
    o.y = !!K.Period;
    o.l = !!K.ArrowLeft;
    o.r = !!K.ArrowRight;
  } else if (dev[0] === 'g') {
    const g = pads()[+dev.slice(2)];
    if (!g) {
      o.lost = true;
      return o;
    }
    const { b, ax } = padMap(g),
      dz = (v) => (Math.abs(v || 0) < 0.18 ? 0 : (v - Math.sign(v) * 0.18) / 0.82);
    o.mx = dz(ax[0]);
    o.my = -dz(ax[1]);
    const t = dz(ax[2]);
    o.a = b(0);
    o.b = b(1);
    o.y = b(3);
    o.x = b(2);
    o.lt = b(6);
    o.rt = b(7);
    o.lb = b(4);
    o.rb = b(5);
    o.tn = t * Math.abs(t) * 0.6 + t * 0.55;
    if (b(12)) o.my = 1;
    if (b(13)) o.my = -1;
    if (b(14)) {
      o.tn = -1;
      o.l = true;
    }
    if (b(15)) {
      o.tn = 1;
      o.r = true;
    }
    o.fire = b(0) || b(7) || b(5);
    o.chg = b(3) || b(4);
    o.sw = b(1) || b(2) || (!fut && o.chg);
    o.map = b(8);
    o.start = b(9);
    if (ax[0] < -0.6) o.l = true;
    if (ax[0] > 0.6) o.r = true;
  } else if (dev[0] === 't') {
    for (const t of touches.values())
      if (t.p.dev === dev) {
        const u = btns(t.p).stick[2];
        if (t.m === 'mv') {
          o.mx = clamp((t.x - t.x0) / u, -1, 1);
          o.my = clamp(-(t.y - t.y0) / u, -1, 1);
        } else {
          o.lk += (t.x - t.lx) * 0.0085 * clamp(420 / Math.min(t.p.rc[2], t.p.rc[3]), 0.55, 1.4);
          t.lx = t.x;
          if (t.m === 'fire') o.fire = true;
          if (t.m === 'sw') o.hold = true;
        }
      }
    const h = hot[dev] || {};
    if (h.fire) o.fire = true;
    o.sw = !!h.sw;
    o.chg = !!h.chg;
    o.pick = h.pick || 0;
    o.map = !!h.map;
    hot[dev] = {};
  }
  o.u = o.my > 0.6;
  o.d = o.my < -0.6;
  const q = prev[dev] || {},
    n = {};
  o.e = {};
  for (const k of EK) {
    n[k] = !!o[k];
    o.e[k] = n[k] && !q[k];
  }
  prev[dev] = n;
  return o;
}
function padMap(g) {
  const bt = (i) => !!(g.buttons[i] && (g.buttons[i].pressed || g.buttons[i].value > 0.35)),
    A = g.axes;
  if (g.mapping === 'standard' || g.mapping === undefined || A.length < 6) return { b: bt, ax: A };
  /* sem mapa: eixos 2 e 5 são gatilhos, 3 é o analógico direito, 6 e 7 (ou o 9, em ângulos) são o direcional */
  const h = A.length > 9 && A[9] <= 1.01 ? Math.round((A[9] + 1) * 3.5) : -1,
    dx = A.length >= 8 && A.length < 9 ? A[6] : 0,
    dy = A.length >= 8 && A.length < 9 ? A[7] : 0,
    D = {
      12: dy < -0.5 || [7, 0, 1].includes(h),
      13: dy > 0.5 || [3, 4, 5].includes(h),
      14: dx < -0.5 || [5, 6, 7].includes(h),
      15: dx > 0.5 || [1, 2, 3].includes(h),
    },
    T = { 8: 6, 9: 7, 6: -2, 7: -5 };
  return {
    ax: A.length >= 8 && A.length < 9 ? [A[0], A[1], A[3], A[4]] : [A[0], A[1], A[2], A[5]],
    b: (i) =>
      i in D ? D[i] : A.length >= 8 && A.length < 9 && i in T ? (T[i] < 0 ? A[-T[i]] > 0.2 : bt(T[i])) : bt(i),
  };
}
function pads() {
  if (window.__pads) return window.__pads;
  try {
    return navigator.getGamepads ? [...navigator.getGamepads()] : [];
  } catch (e) {
    return [];
  }
}
const allDev = () => [
  'kb1',
  'kb2',
  ...pads()
    .map((g, i) => (g ? 'gp' + i : 0))
    .filter(Boolean),
];

/* ---------- simulação ---------- */
function hurtP(p, d, sx, sy) {
  if (p.down || p.inv > 0 || G.end) return;
  p.hp -= d;
  p.hurt = 1;
  p.ha = angd(Math.atan2(sy - p.y, sx - p.x) - p.a);
  play('hurt', p.x, p.y);
  if (p.hp <= 0) {
    p.hp = 0;
    p.down = 12;
    p.rev = 0;
    p.pts = Math.max(0, p.pts - 50);
    play('down', p.x, p.y);
    if (G.pl.length > 1) say(NOME[p.c] + ' caiu. Chegue perto para levantar', 3);
  }
}
function spark(x, y, z, n, cols, v = 2) {
  for (let i = 0; i < n && G.pa.length < 260; i++)
    G.pa.push({
      x,
      y,
      z,
      vx: rnd(-v, v),
      vy: rnd(-v, v),
      vz: rnd(0, v * 1.3),
      l: rnd(0.3, 0.9),
      c: cols[i % cols.length],
      s: rnd(0.018, 0.05),
    });
}
function hurtE(e, d, p) {
  if (e.dead) return;
  wake(e);
  d = Math.min(d, e.hp);
  e.hp -= d;
  e.hu = 0.1;
  if (e.k === 'bos' && p) p.pts += Math.round(d / 2);
  if (e.hp <= 0) {
    e.dead = true;
    if (e.k === 'gas') {
      boom(e.x, e.y, p);
      return;
    }
    play('die', e.x, e.y);
    spark(
      e.x,
      e.y,
      0.4,
      e.k === 'bos' ? 120 : 26,
      ['#ffd84a', '#ff8a1f', '#9aa5ab', '#e8412c'],
      e.k === 'bos' ? 5 : 2.4,
    );
    G.co.push({ x: e.x, y: e.y, sz: ET[e.k].sz * 0.9 });
    if (p) {
      p.pts += ET[e.k].pts;
      p.kills++;
    }
    if (e.k === 'bos') {
      G.flash = 1;
      boom(e.x + 0.7, e.y, null, true);
      for (const o of G.en)
        if (!o.dead && o.k !== 'gas') {
          o.hp = 0;
          o.dead = true;
          spark(o.x, o.y, 0.4, 14, ['#ffd84a', '#9aa5ab']);
        }
      G.sh = [];
      G.end = 4;
      say('Geladeira desligada!', 4);
      play('win');
    }
  }
}
function boom(x, y, p, soft) {
  play('boom', x, y);
  G.flash = Math.max(G.flash, 0.5);
  spark(x, y, 0.4, 46, ['#fffbe0', '#ffd84a', '#ff8a1f', '#e8412c', '#4a3a40'], 4);
  if (soft) return;
  for (const e of G.en)
    if (!e.dead) {
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < 2.4 && los(x, y, e.x, e.y))
        setTimeout(
          () => {
            if (!G || e.dead) return;
            const v = 110 * (1 - d / 3.2);
            if (e.k !== 'gas') dmgN(p, e, v, 3);
            hurtE(e, v, p);
          },
          e.k === 'gas' ? 140 : 0,
        );
    }
  for (const q of G.pl) {
    const d = Math.hypot(q.x - x, q.y - y);
    if (d < 2.2) hurtP(q, 45 * (1 - d / 2.8), x, y);
  }
}
/* número de dano: aparece só na tela de quem acertou, somando os tiros do mesmo disparo */
const DH = { asp: 0.42, tor: 0.68, mic: 0.95, bos: 1.15, gas: 0.7 },
  DC = ['#fff6df', '#ffb03a', '#6ff0dd', '#ff8a6b'];
function dmgN(p, e, v, k) {
  if (!p) return;
  p.side = -(p.side || 1);
  G.dn.push({ p, x: e.x, y: e.y, z: DH[e.k], v: Math.round(v), k, l: 0.85, o: p.side * rnd(0.3, 1) });
  if (G.dn.length > 60) G.dn.shift();
}
function drawDmg(p, c, r, u) {
  const [x, y, w, h] = r,
    L = clamp((0.62 * (w / h)) / 1.5, 0.5, 0.95),
    ty = (L * h) / w,
    ca = Math.cos(c.a),
    sa = Math.sin(c.a),
    eye = c.down ? 0.16 : 0.52;
  for (const n of G.dn) {
    if (n.p !== p) continue;
    const dx = n.x - c.x,
      dy = n.y - c.y,
      D = dx * ca + dy * sa;
    if (D < 0.15) continue;
    const q = 1 - n.l / 0.85,
      z = u * clamp(1 + n.v / 45, 1.2, 2.5) * (calm ? 1 : 1 + Math.max(0, 0.18 - q) * 2.5);
    const X0 = x + (w / 2) * (1 + (-dx * sa + dy * ca) / (D * L)) + n.o * u * (1 + q * 1.6),
      Y0 = y + (h / 2) * (1 - (n.z - eye) / (D * ty)) - q * u * 2.6;
    X.globalAlpha = Math.min(1, n.l * 3.5);
    txt(
      '-' + n.v,
      clamp(X0, x + u * 2, x + w - u * 2),
      clamp(Y0, y + u * (G.msgT > 0 ? (p.dev[0] === 't' ? 8.2 : 5.6) : 3), y + h * 0.8),
      z,
      DC[n.k],
      'center',
    );
  }
  X.globalAlpha = 1;
}
function wake(e) {
  if (e.aw || e.k === 'gas') return;
  e.aw = true;
  e.cd = Math.max(e.cd, 0.7);
  play('wake', e.x, e.y, 0.7);
  if (e.k === 'bos') {
    G.boss = e;
    say('Geladeira Suprema', 3);
  }
}
function fire(p) {
  const w = WP[p.w];
  if (w.am !== null && p.am[w.am] <= 0) {
    p.cd = 0.3;
    play('dry', p.x, p.y);
    const o = [2, 1, 0].find((i) => p.guns[i] && (WP[i].am === null || p.am[WP[i].am] > 0));
    p.w = o;
    p.sw = 1;
    return;
  }
  if (w.am !== null) p.am[w.am]--;
  p.cd = w.cd;
  p.rec = 1;
  p.fl = 0.07;
  p.spin = (p.spin || 0) + 0.9;
  play('w' + p.w, p.x, p.y);
  for (const e of G.en) if (!e.aw && Math.hypot(e.x - p.x, e.y - p.y) < 7 && los(p.x, p.y, e.x, e.y)) wake(e);
  /* ajuda de mira horizontal */
  let a = p.a,
    bd = p.dev[0] === 't' ? 0.17 : p.dev === 'kb1' && mouse.lock ? 0.035 : 0.12,
    tg = 0;
  for (const e of G.en)
    if (!e.dead) {
      const d = Math.hypot(e.x - p.x, e.y - p.y),
        da = angd(Math.atan2(e.y - p.y, e.x - p.x) - p.a);
      if (Math.abs(da) < bd && d < 16 && (e.k !== 'gas' || !tg) && los(p.x, p.y, e.x, e.y)) {
        bd = Math.abs(da);
        tg = da;
      }
    }
  a += tg;
  let hit = false;
  const sum = new Map();
  for (let i = 0; i < (w.pel || 1); i++) {
    const b = a + (w.sp ? rnd(-w.sp, w.sp) : 0),
      L = rayLen(p.x, p.y, b),
      cx = Math.cos(b),
      cy = Math.sin(b);
    let best = null,
      bt = L;
    for (const e of G.en)
      if (!e.dead) {
        const dx = e.x - p.x,
          dy = e.y - p.y,
          t = dx * cx + dy * cy,
          r = ET[e.k].r + 0.05;
        if (t > 0 && t < bt && Math.abs(dx * cy - dy * cx) < r) {
          bt = t;
          best = e;
        }
      }
    if (best) {
      hit = true;
      hurtE(best, w.d, p);
      if (best.k !== 'gas') sum.set(best, (sum.get(best) || 0) + w.d);
      spark(p.x + cx * (bt - 0.2), p.y + cy * (bt - 0.2), rnd(0.35, 0.6), 3, ['#ffd84a', '#fffbe0'], 1.4);
    } else spark(p.x + cx * (L - 0.1), p.y + cy * (L - 0.1), rnd(0.35, 0.65), 3, ['#c9b8a8', '#8a7a70'], 1);
  }
  for (const [e, v] of sum) dmgN(p, e, v, p.w);
  if (hit) play('hit', p.x, p.y);
  p.hitT = hit ? 0.12 : p.hitT;
}
function shoot(e, s, a, sp, dmg, z = 0.42) {
  G.sh.push({
    x: e.x + Math.cos(a) * 0.3,
    y: e.y + Math.sin(a) * 0.3,
    vx: Math.cos(a) * sp,
    vy: Math.sin(a) * sp,
    s,
    d: dmg,
    z,
    l: 5,
  });
}
function grab(p, k) {
  const o = k.k;
  if (o === 'hp') {
    if (p.hp >= 100) return false;
    p.hp = Math.min(100, p.hp + 35);
    p.got = 'Sanduíche: +35 de vida';
  } else if (o === 'am') {
    if (!p.guns[1] && !p.guns[2]) {
      p.got = '';
    }
    p.am[0] = Math.min(60, p.am[0] + 8);
    p.am[1] = Math.min(300, p.am[1] + 45);
    p.got = 'Pilhas: munição para as armas';
    pop(p, 1);
    pop(p, 2);
  } else if (o === 'w1' || o === 'w2') {
    const i = +o[1];
    for (const q of G.pl) {
      if (!q.guns[i]) {
        q.guns[i] = 1;
        q.w = i;
        q.sw = 1;
      }
      q.am[i - 1] += i === 1 ? 14 : 90;
      pop(q, i);
      q.got = WP[i].n + '!';
      q.gotT = 2.5;
    }
    play('key', p.x, p.y);
    return true;
  } else if (o === 'key') {
    G.key = true;
    G.pl.forEach((q) => pop(q, 3));
    play('key');
    say('Cartão na mão. Abra a porta vermelha', 4);
    p.pts += 100;
    return true;
  } else if (o === 'gear') {
    p.pts += 25;
    p.gear = (p.gear || 0) + 1;
    pop(p, 4);
    p.got = 'Engrenagem: +25';
  }
  p.gotT = 1.6;
  play('get', p.x, p.y);
  return true;
}
function tick(dt) {
  G.time += dt;
  G.msgT -= dt;
  if ((seeT -= dt) < 0) {
    seeT = 0.15;
    see();
  }
  G.flash = Math.max(0, G.flash - dt * 2.5);
  const up = G.pl.filter((p) => !p.down && !p.out);
  for (const p of G.pl) {
    const i = read(p.dev);
    p.lost = i.lost;
    if (i.e && i.e.start) {
      pause();
      return;
    }
    for (const k of ['hurt', 'rec', 'fl', 'inv', 'gotT', 'hitT', 'sw'])
      p[k] = Math.max(0, (p[k] || 0) - dt * (k === 'hurt' ? 2.2 : k === 'rec' ? 6 : k === 'sw' ? 4 : 1));
    if (p.pop) for (let j = 0; j < 5; j++) p.pop[j] = Math.max(0, p.pop[j] - dt * 1.6);
    if (i.e && i.e.map) p.map = ((p.map || 0) + 1) % 3;
    p.a = angd(p.a + i.tn * 2.9 * dt + i.lk);
    p.mv = 0;
    if (p.down) {
      p.down -= dt;
      const h = up.find((q) => Math.hypot(q.x - p.x, q.y - p.y) < 1);
      if (h) {
        p.rev += dt / 1.4;
        if (p.rev >= 1) {
          p.down = 0;
          p.hp = 50;
          p.inv = 2;
          h.pts += 50;
          h.got = 'Levantou ' + NOME[p.c] + ': +50';
          h.gotT = 2;
          play('get', p.x, p.y);
        }
      } else p.rev = Math.max(0, p.rev - dt);
      if (p.down <= 0 && !p.hp && up.length) {
        const q = up[0];
        p.x = q.x;
        p.y = q.y;
        p.hp = 50;
        p.down = 0;
        p.inv = 2;
      }
      continue;
    }
    if (p.out) continue;
    const l = Math.hypot(i.mx, i.my),
      n = l > 1 ? 1 / l : 1,
      c = Math.cos(p.a),
      s = Math.sin(p.a),
      v = 3.5 * dt * n;
    if (l > 0.05) {
      move(p, (c * i.my - s * i.mx) * v, (s * i.my + c * i.mx) * v, 0.22);
      p.mv = Math.min(1, l);
      p.bob += dt * 11 * p.mv;
    }
    if (i.e && i.e.sw) {
      let w = p.w;
      do w = (w + 1) % 3;
      while (!p.guns[w]);
      if (w !== p.w) {
        p.w = w;
        p.sw = 1;
      }
    }
    if (i.pick && p.guns[i.pick - 1] && p.w !== i.pick - 1) {
      p.w = i.pick - 1;
      p.sw = 1;
    }
    p.cd -= dt;
    if (i.fire && p.cd <= 0 && !G.end) fire(p);
    for (const k of G.pk) if (!k.g && Math.hypot(k.x - p.x, k.y - p.y) < 0.55 && grab(p, k)) k.g = true;
    if (G.exit && Math.hypot(G.exit.x - p.x, G.exit.y - p.y) < 0.75) {
      p.out = true;
      p.pts += 100;
      play('win');
      if (!G.leave && G.pl.length > 1) {
        G.leave = 10;
        say('Corram para a saída!', 3);
      }
    }
  }
  G.pk = G.pk.filter((k) => !k.g);
  /* fim de fase, derrota */
  if (G.pl.every((p) => p.out) || (G.leave && (G.leave -= dt) <= 0)) {
    finish();
    return;
  }
  if (G.end) {
    G.end -= dt;
    if (G.end <= 0) {
      finish();
      return;
    }
  } else if (G.pl.every((p) => p.down || p.out) && !G.pl.some((p) => p.out)) {
    G.wipe += dt;
    if (G.wipe > 2.4) {
      retry();
      return;
    }
  } else G.wipe = 0;
  /* portas */
  for (const d of G.doors) {
    let n = false;
    const X = d.x + 0.5,
      Y = d.y + 0.5;
    for (const p of G.pl)
      if (Math.hypot(p.x - X, p.y - Y) < 1.25) {
        if (d.lock && !G.key) {
          if (!d.on) {
            d.on = true;
            play('no', X, Y);
            say('Precisa do cartão vermelho');
          }
        } else n = true;
      } else if (d.lock && !G.key && G.pl.every((q) => Math.hypot(q.x - X, q.y - Y) > 1.6)) d.on = false;
    if (!d.lock || d.o > 0)
      for (const e of G.en) if (!e.dead && (e.aw || d.o > 0) && Math.hypot(e.x - X, e.y - Y) < 1.1) n = true;
    if (n) {
      if (!d.o) play('door', X, Y);
      d.t = 2.2;
      d.o = Math.min(1, d.o + dt * 3);
    } else if ((d.t -= dt) < 0) d.o = Math.max(0, d.o - dt * 2);
  }
  if ((G.flowT -= dt) < 0) {
    G.flowT = 0.25;
    flow();
  }
  for (const e of G.en) if (!e.dead && e.k !== 'gas') ai(e, dt, up);
  G.en = G.en.filter((e) => !e.dead);
  for (const s of G.sh) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.l -= dt;
    if (solid(s.x | 0, s.y | 0)) {
      s.l = 0;
      spark(s.x - s.vx * 0.03, s.y - s.vy * 0.03, s.z, 6, ['#ffd84a', '#ff8a1f'], 1.5);
    } else
      for (const p of G.pl)
        if (!p.down && !p.out && Math.hypot(p.x - s.x, p.y - s.y) < 0.34) {
          hurtP(p, s.d, s.x - s.vx, s.y - s.vy);
          s.l = 0;
          break;
        }
  }
  G.sh = G.sh.filter((s) => s.l > 0);
  parts(dt);
}
function parts(dt) {
  for (const n of G.dn) n.l -= dt;
  G.dn = G.dn.filter((n) => n.l > 0);
  for (const a of G.pa) {
    a.l -= dt;
    a.vz -= 7 * dt;
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.z += a.vz * dt;
    if (a.z < 0.02) {
      a.z = 0.02;
      a.vz *= -0.4;
      a.vx *= 0.6;
      a.vy *= 0.6;
    }
  }
  G.pa = G.pa.filter((a) => a.l > 0);
}
function ai(e, dt, up) {
  const T = ET[e.k];
  e.an += dt * (e.aw ? 1 : 0.5);
  e.hu -= dt;
  e.at -= dt;
  let t = null,
    bd = 99;
  for (const p of up) {
    const d = Math.hypot(p.x - e.x, p.y - e.y);
    if (d < bd) {
      bd = d;
      t = p;
    }
  }
  if (!t) return;
  e.vis = (e.vt = (e.vt || 0) - dt) < 0 ? ((e.vt = 0.15), los(e.x, e.y, t.x, t.y)) : e.vis;
  if (!e.aw) {
    if (e.vis && bd < (e.k === 'bos' ? 11 : 9)) wake(e);
    return;
  }
  e.cd -= dt;
  let mx = 0,
    my = 0;
  const ang = Math.atan2(t.y - e.y, t.x - e.x);
  if (e.vis) {
    const keep = e.k === 'asp' ? 0 : e.k === 'bos' ? 2.4 : e.k === 'tor' ? 3 : 2.6;
    const k = bd > keep ? 1 : bd < keep - 0.8 && e.k === 'tor' ? -0.6 : 0;
    e.st = e.st || (rnd() < 0.5 ? 1 : -1);
    if ((e.stT = (e.stT || 0) - dt) < 0) {
      e.stT = rnd(0.8, 2);
      e.st *= -1;
    }
    const s = e.k === 'asp' ? Math.sin(e.an * 5) * 0.35 : e.st * 0.55;
    mx = Math.cos(ang) * k - Math.sin(ang) * s;
    my = Math.sin(ang) * k + Math.cos(ang) * s;
  } else {
    const cx = e.x | 0,
      cy = e.y | 0,
      i = cy * G.w + cx;
    let b = G.flow[i],
      bx = cx,
      by = cy;
    for (const [a, c] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const f = G.flow[(cy + c) * G.w + cx + a];
      if (f < b) {
        b = f;
        bx = cx + a;
        by = cy + c;
      }
    }
    const dx = bx + 0.5 - e.x,
      dy = by + 0.5 - e.y,
      l = Math.hypot(dx, dy) || 1;
    mx = dx / l;
    my = dy / l;
  }
  for (const o of G.en)
    if (o !== e && !o.dead) {
      const dx = e.x - o.x,
        dy = e.y - o.y,
        d = Math.hypot(dx, dy),
        m = T.r + ET[o.k].r;
      if (d < m && d > 0.001) {
        mx += (dx / d) * 0.8;
        my += (dy / d) * 0.8;
      }
    }
  const fc = e.vis ? ang : Math.atan2(my, mx);
  e.fa = (e.fa || 0) + angd(fc - (e.fa || 0)) * Math.min(1, dt * 9);
  const v = T.sp * dt * (e.at > 0 && e.k !== 'asp' ? 0.15 : 1) * (e.k === 'bos' && e.hp < e.max * 0.4 ? 1.5 : 1);
  if (!move(e, mx * v, my * v, T.r) && e.k === 'bos') e.st *= -1;
  if (e.k === 'asp') {
    if (bd < 0.75 && e.cd < 0) {
      e.cd = T.cd;
      e.at = 0.25;
      hurtP(t, 9, e.x, e.y);
      play('bzz', e.x, e.y);
    }
  } else if (e.cd < 0 && e.vis && bd < 12) {
    if (e.k === 'tor') {
      e.cd = T.cd + rnd(0.8);
      e.at = 0.4;
      shoot(e, 'toast', ang + rnd(-0.06, 0.06), 5.2, 10);
      play('toast', e.x, e.y);
    }
    if (e.k === 'mic') {
      e.cd = T.cd;
      e.at = 0.6;
      for (const o of [-0.2, 0, 0.2]) shoot(e, 'ray', ang + o, 4.4, 12);
      play('bzz', e.x, e.y);
      play('toast', e.x, e.y);
    }
    if (e.k === 'bos') {
      const mad = e.hp < e.max * 0.4;
      e.n = (e.n || 0) + 1;
      e.at = 0.6;
      e.cd = mad ? 1.15 : 1.8;
      play('toast', e.x, e.y);
      play('bzz', e.x, e.y);
      if (e.n % 4 === 3) {
        for (let i = 0; i < 14; i++) shoot(e, 'ice', (i * TAU) / 14 + e.n, 3.4, 11, 0.4);
      } else if (e.n % 4 === 0 && G.en.filter((o) => o.k === 'asp').length < 4 + G.pl.length) {
        for (const s of [-1, 1]) {
          const x = e.x - Math.sin(ang) * s,
            y = e.y + Math.cos(ang) * s;
          if (free(x, y, 0.25)) {
            const hp = 30;
            G.en.push({ k: 'asp', x, y, hp, max: hp, cd: 0.8, aw: true, an: 0, hu: 0, at: 0 });
            spark(x, y, 0.3, 14, ['#c9f4ff', '#fff']);
          }
        }
      } else for (let i = -2; i < 3; i++) shoot(e, 'ice', ang + i * 0.16, 5.4, 11, 0.45);
    }
  }
}

/* ---------- divisão de tela e HUD ---------- */
const X = cvs.getContext('2d');
let W = 0,
  H = 0,
  DPR = 1,
  Q = 1,
  qk = window.__q || 1;
function size() {
  DPR = Math.min(1.5, devicePixelRatio || 1);
  Q = Math.min(2, devicePixelRatio || 1) * qk;
  W = innerWidth;
  H = innerHeight;
  cvs.width = (W * DPR) | 0;
  cvs.height = (H * DPR) | 0;
}
addEventListener('resize', size);
size();
function rects(n) {
  const wide = W >= H;
  let c, r;
  if (n <= 1) {
    c = r = 1;
  } else if (n === 2) {
    c = wide && W / H > 1.2 ? 2 : 1;
    r = 3 - c;
  } else if (n <= 4) c = r = 2;
  else if (n <= 6) {
    c = wide ? 3 : 2;
    r = wide ? 2 : 3;
  } else {
    c = wide ? 4 : 2;
    r = wide ? 2 : 4;
  }
  const o = [];
  for (let i = 0; i < c * r; i++) o.push([((i % c) * W) / c, (((i / c) | 0) * H) / r, W / c, H / r]);
  return o;
}
const F = (s, b) =>
  `${b ? '400' : '700'} ${s}px ${b ? 'Bungee,Impact' : '"Barlow Condensed","Arial Narrow"'},sans-serif`;
function txt(s, x, y, sz, c = '#ffeecb', al = 'left', b = false, max) {
  X.font = F(sz, b);
  X.textAlign = al;
  X.textBaseline = 'alphabetic';
  X.lineJoin = 'round';
  X.lineWidth = sz * 0.2;
  X.strokeStyle = 'rgba(22,10,16,.85)';
  X.strokeText(s, x, y, max);
  X.fillStyle = c;
  X.fillText(s, x, y, max);
}
/* ---------- botões do controle no HUD ---------- */
/* a letra vai sempre escrita: a cor só ajuda. A, B, X e Y são redondos; o resto é uma pílula */
const PADC = { A: '#2f8f3c', B: '#c9382e', X: '#2f6fc4', Y: '#a87708' };
const glyphW = (k, u) => {
  if (PADC[k]) return u * 1.3;
  X.font = F(u * 0.85);
  return Math.max(u * 1.3, X.measureText(k).width + u * 0.6);
};
function glyph(k, x, y, u) {
  const w = glyphW(k, u),
    h = u * 1.3;
  X.fillStyle = PADC[k] || '#4a3a44';
  X.beginPath();
  X.roundRect(x, y - h / 2, w, h, PADC[k] ? h / 2 : u * 0.3);
  X.fill();
  X.lineWidth = Math.max(1, u * 0.09);
  X.strokeStyle = '#ffeecb';
  X.stroke();
  X.font = F(u * 0.85);
  X.textAlign = 'center';
  X.textBaseline = 'middle';
  X.fillStyle = '#fff';
  X.fillText(k, x + w / 2, y + u * 0.05);
  X.textBaseline = 'alphabetic';
  return w;
}
/* itens [[botões], ação]; quebra em linhas até caber em max. x é o centro, ou a borda esquerda com left.
   Desenha de baixo para cima a partir de bottom e devolve a altura ocupada */
const LW = [],
  LR = [];
function legend(items, x, bottom, u, max, left) {
  const gap = u * 0.8,
    pad = u * 0.35,
    lh = u * 1.65;
  let rows = 1,
    row = 0;
  LR[0] = 0;
  for (let i = 0; i < items.length; i++) {
    const [keys, label] = items[i];
    let w = 0;
    for (const k of keys) w += glyphW(k, u) + u * 0.15;
    X.font = F(u);
    w += X.measureText(label).width + u * 0.15;
    LW[i] = w;
    if (row && row + gap + w > max - pad * 2) {
      LR[rows++] = i;
      row = 0;
    }
    row += (row ? gap : 0) + w;
  }
  LR[rows] = items.length;
  const height = rows * lh + pad;
  for (let r = 0; r < rows; r++) {
    let w = -gap;
    for (let i = LR[r]; i < LR[r + 1]; i++) w += LW[i] + gap;
    let px = left ? x + pad : x - w / 2;
    const y = bottom - height + pad / 2 + lh * (r + 0.5);
    X.fillStyle = 'rgba(22,10,16,.82)';
    X.fillRect(px - pad, y - lh / 2, w + pad * 2, lh);
    for (let i = LR[r]; i < LR[r + 1]; i++) {
      const [keys, label] = items[i];
      let q = px;
      for (const k of keys) q += glyph(k, q, y, u) + u * 0.15;
      X.font = F(u);
      X.textAlign = 'left';
      X.textBaseline = 'middle';
      X.fillStyle = '#ffeecb';
      X.fillText(label, q + u * 0.15, y);
      X.textBaseline = 'alphabetic';
      px += LW[i] + gap;
    }
  }
  return height;
}
const FPS_PAD = [
  [['LS'], 'Andar'],
  [['RS'], 'Virar'],
  [['A', 'RT'], 'Atirar'],
  [['X'], 'Trocar arma'],
  [['Select'], 'Mapa'],
  [['Start'], 'Pausa'],
];
let odd = 0;
function draw() {
  if (!GX.ok) return;
  GX.begin(Q);
  GX.build(G, G.time);
  if (G.demo) {
    const m = CAM[G.li];
    GX.view(
      G,
      { x: m[0], y: m[1], a: m[2] + (calm ? 0 : Math.sin(G.time * 0.25) * 0.28), eye: 0.5, fl: 0 },
      [0, 0, W, H],
      -9,
      0,
    );
    if (odd !== 9) {
      odd = 9;
      X.setTransform(1, 0, 0, 1, 0, 0);
      X.clearRect(0, 0, cvs.width, cvs.height);
    }
    return;
  }
  const rs = rects(G.pl.length),
    fl = calm ? 0 : G.flash * 0.6;
  G.pl.forEach((p, i) => {
    p.rc = rs[i];
    const c = p.out ? G.pl.find((q) => !q.out) || p : p;
    p.cam = c;
    GX.view(
      G,
      {
        x: c.x,
        y: c.y,
        a: c.a,
        eye: c.down ? 0.16 : 0.52 + (calm ? 0 : Math.sin(c.bob) * 0.012 * c.mv),
        fl: c.fl > 0 ? 1 : 0,
        p: c,
      },
      rs[i],
      G.pl.indexOf(c),
      fl,
    );
  });
  /* o HUD muda devagar: metade dos quadros basta */
  odd = odd === 1 ? 0 : 1;
  if (odd === 0 && state === 'play') return;
  X.setTransform(DPR, 0, 0, DPR, 0, 0);
  X.clearRect(0, 0, W, H);
  if (state === 'res') return;
  G.pl.forEach((p, i) => {
    X.save();
    X.beginPath();
    X.rect(...rs[i]);
    X.clip();
    hud(p, p.cam, rs[i]);
    X.restore();
  });
  for (let i = G.pl.length; i < rs.length; i++) {
    const r = rs[i],
      l = [...G.pl].sort((a, b) => b.pts - a.pts),
      s = clamp(Math.min(r[3] / (l.length + 3), r[2] / 12), 13, 30);
    X.fillStyle = '#2b1720';
    X.fillRect(...r);
    txt('Ranking', r[0] + r[2] / 2, r[1] + s * 1.8, s * 1.1, '#ffeecb', 'center', 1);
    l.forEach((p, j) => {
      const y = r[1] + s * (3.3 + j * 1.05);
      txt(NOME[p.c], r[0] + r[2] * 0.2, y, s * 0.85, COR[p.c]);
      txt(p.pts, r[0] + r[2] * 0.8, y, s * 0.85, '#ffeecb', 'right');
    });
  }
  if (G.pl.length > 1) {
    X.fillStyle = '#160a10';
    for (const r of rs) {
      X.fillRect(r[0] - 1.5, r[1], 3, r[3]);
      X.fillRect(r[0], r[1] - 1.5, r[2], 3);
    }
  }
}
/* barra de itens: 0-2 armas, 3 cartão, 4 engrenagens. Ícones em vetor, pintados uma única vez */
const ICON = [
  (g) => {
    g.fillStyle = '#a82a1c';
    g.fillRect(24, 34, 11, 22);
    g.fillStyle = '#e8412c';
    g.beginPath();
    g.roundRect(8, 14, 34, 23, 11);
    g.fill();
    g.fillStyle = '#241a28';
    g.fillRect(42, 18, 12, 15);
    g.fillStyle = '#ff8a6b';
    g.fillRect(16, 18, 16, 4);
  },
  (g) => {
    g.translate(32, 32);
    g.rotate(-0.7);
    g.fillStyle = '#d9a25f';
    g.fillRect(-28, -4, 36, 8);
    g.fillStyle = '#e8412c';
    g.beginPath();
    g.moveTo(6, -7);
    g.lineTo(25, -17);
    g.lineTo(25, 17);
    g.lineTo(6, 7);
    g.fill();
    g.fillStyle = '#a82a1c';
    g.fillRect(22, -17, 5, 34);
  },
  (g) => {
    g.fillStyle = '#1f7d76';
    g.fillRect(12, 12, 28, 7);
    g.fillRect(12, 12, 7, 18);
    g.fillStyle = '#35c4b5';
    g.beginPath();
    g.roundRect(7, 24, 38, 16, 6);
    g.fill();
    g.strokeStyle = '#eef4f5';
    g.lineWidth = 3;
    for (const x of [20, 36]) {
      g.beginPath();
      g.moveTo(x, 40);
      g.lineTo(x, 57);
      g.stroke();
      g.beginPath();
      g.ellipse(x, 50, 6, 8, 0, 0, TAU);
      g.stroke();
    }
  },
  (g) => {
    g.fillStyle = '#ff5b45';
    g.beginPath();
    g.roundRect(6, 15, 52, 34, 5);
    g.fill();
    g.fillStyle = '#3a1216';
    g.fillRect(6, 21, 52, 8);
    g.fillStyle = '#f2b632';
    g.fillRect(12, 35, 13, 9);
    g.fillStyle = '#ffd9cf';
    g.fillRect(31, 36, 20, 3);
    g.fillRect(31, 42, 13, 3);
  },
  (g) => {
    g.translate(32, 32);
    g.fillStyle = '#f2b632';
    for (let i = 0; i < 8; i++) {
      g.rotate(PI / 4);
      g.fillRect(-5, -25, 10, 12);
    }
    g.beginPath();
    g.arc(0, 0, 18, 0, TAU);
    g.fill();
    g.fillStyle = '#4a2a34';
    g.beginPath();
    g.arc(0, 0, 7, 0, TAU);
    g.fill();
  },
].map((d) => {
  const mk = (f) => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    g.scale(2, 2);
    d(g);
    if (f) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = '#ffeecb';
      g.fillRect(0, 0, 128, 128);
    }
    return c;
  };
  return [mk(0), mk(1)];
});
const pop = (p, i) => {
  (p.pop || (p.pop = [0, 0, 0, 0, 0]))[i] = 1;
};
function bag(p) {
  const [x, y, w, h] = p.rc,
    u = clamp(Math.min(w, h * 1.25) / 24, 11, 30),
    t = p.dev[0] === 't',
    pt = y < 4 ? env.t : 0,
    pb = y + h > H - 4 ? env.b : 0,
    g = 3;
  if (t) {
    const b = btns(p),
      L = b.stick[0] + b.stick[2],
      R = b.sw[0] - b.sw[2],
      z = clamp((R - L - 24) / 5 - g, 0, 52);
    if (z >= 38) return { x: (L + R) / 2 - (z + g) * 2.5, y: y + h - z - 8 - pb, z, g };
    const q = clamp((w * 0.64) / 5 - g, 24, 44);
    return { x: x + u * 0.6, y: y + pt + u * 3.6, z: q, g, top: q + u * 0.6 };
  }
  {
    const z = clamp(u * 2.5, 40, 64);
    if (w / 2 - (z + g) * 2.5 > u * 1.2 + Math.min(w * 0.3, u * 8))
      return { x: x + w / 2 - (z + g) * 2.5, y: y + h - z - u * 0.5 - pb, z, g };
  }
  const z = Math.min(u * 2, (w * 0.58) / 5 - g);
  return { x: x + w - u * 0.6 - (z + g) * 5 + g, y: y + h - z - u * 0.5 - pb, z, g, small: 1 };
}
function drawBag(p, b) {
  const { z, g } = b;
  X.imageSmoothingEnabled = true;
  for (let i = 0; i < 5; i++) {
    const x = b.x + i * (z + g),
      y = b.y,
      gun = i < 3,
      has = gun ? p.guns[i] : i === 3 ? G.key : p.gear > 0,
      on = gun && p.w === i,
      k = p.pop ? p.pop[i] : 0;
    X.fillStyle = on ? COR[p.c] : 'rgba(22,10,16,.9)';
    X.fillRect(x, y, z, z);
    if (on) {
      X.fillStyle = 'rgba(22,10,16,.85)';
      X.fillRect(x + 2.5, y + 2.5, z - 5, z - 5);
    }
    if (k > 0) {
      X.fillStyle = `rgba(255,238,203,${k * 0.85})`;
      X.fillRect(x, y, z, z);
    }
    const s = z * (0.82 + (calm ? 0 : Math.sin(k * PI) * 0.45)),
      cy = y + z / 2 - (gun || i === 4 ? z * 0.06 : 0);
    X.globalAlpha = has ? 1 : 0.2;
    X.drawImage(ICON[i][has ? 0 : 1], x + z / 2 - s / 2, cy - s / 2, s, s);
    X.globalAlpha = 1;
    const n = i === 0 ? '∞' : gun ? (has || p.am[i - 1] ? p.am[i - 1] : '') : i === 4 && p.gear ? '×' + p.gear : '';
    if (n !== '')
      txt(n, x + z - 2.5, y + z - 3, Math.max(11, z * 0.34), gun && has && n === 0 ? '#ff8a6b' : '#ffeecb', 'right');
    if (p.dev === 'kb1' && gun && z >= 36) txt(i + 1, x + 4, y + z * 0.32, z * 0.28, 'rgba(255,238,203,.75)');
  }
}
function hud(p, c, r) {
  const [x, y, w, h] = r,
    u = clamp(Math.min(w, h * 1.25) / 24, 11, 30),
    t = p.dev[0] === 't',
    pt = y < 4 ? env.t : 0,
    pb = y + h > H - 4 ? env.b : 0;
  if (p.out) {
    txt('Você saiu!', x + w / 2, y + h * 0.45, u * 1.8, COR[p.c], 'center', 1);
    if (G.leave) txt('Fecha em ' + Math.ceil(G.leave), x + w / 2, y + h * 0.45 + u * 1.8, u * 1.2, '#ffeecb', 'center');
    return;
  }
  drawDmg(p, c, r, u);
  /* mira */
  const cx = x + w / 2,
    cy = y + h / 2,
    m = u * 0.35;
  X.lineWidth = 2;
  for (const [k, cc] of [
    [1, 'rgba(22,10,16,.7)'],
    [0, p.hitT > 0 ? '#ff5b45' : '#ffeecb'],
  ]) {
    X.strokeStyle = cc;
    X.beginPath();
    for (const [a, b] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      X.moveTo(cx + a * m + k, cy + b * m + k);
      X.lineTo(cx + a * m * 2.1 + k, cy + b * m * 2.1 + k);
    }
    X.stroke();
  }
  if (p.hurt > 0) {
    const g = X.createRadialGradient(cx, cy, Math.min(w, h) * 0.25, cx, cy, Math.max(w, h) * 0.62);
    g.addColorStop(0, 'rgba(232,40,30,0)');
    g.addColorStop(1, `rgba(232,40,30,${0.75 * p.hurt})`);
    X.fillStyle = g;
    X.fillRect(x, y, w, h);
    const a = (p.ha || 0) - PI / 2,
      R0 = Math.min(w, h) * 0.24;
    X.fillStyle = `rgba(255,91,69,${p.hurt})`;
    X.beginPath();
    X.arc(cx, cy, R0, a - 0.3, a + 0.3);
    X.arc(cx, cy, R0 * 0.86, a + 0.3, a - 0.3, true);
    X.fill();
  }
  if (G.flash > 0 && !calm) {
    X.fillStyle = `rgba(255,226,150,${G.flash * 0.35})`;
    X.fillRect(x, y, w, h);
  }
  /* vida e munição */
  const by = t ? y + pt + u * 0.6 : y + h - u * 2.3 - pb,
    bw = Math.min(w * 0.3, u * 8);
  X.fillStyle = 'rgba(22,10,16,.8)';
  X.fillRect(x + u * 0.6 - 3, by - 3, bw + 6, u * 1.1 + 6);
  X.fillStyle = '#4a2a34';
  X.fillRect(x + u * 0.6, by, bw, u * 1.1);
  X.fillStyle = p.hp < 30 && (G.time * 4) & 1 ? '#ffeecb' : COR[p.c];
  X.fillRect(x + u * 0.6, by, (bw * p.hp) / 100, u * 1.1);
  txt(Math.ceil(p.hp), x + u * 0.85, by + u * 0.95, u * 1.05, '#fff');
  txt(NOME[p.c] + '  ' + p.pts, x + u * 0.6, by + (t ? u * 2.4 : -u * 0.55), u * 1.05, COR[p.c]);
  const bg = bag(p),
    wp = WP[p.w],
    am = wp.am === null ? '∞' : p.am[wp.am];
  if (t) {
    const b = btns(p),
      B = (q, a, s, k = 0.55) => {
        X.beginPath();
        X.arc(q[0], q[1], q[2], 0, TAU);
        X.fillStyle = a;
        X.fill();
        X.lineWidth = 2;
        X.strokeStyle = 'rgba(255,238,203,.8)';
        X.stroke();
        txt(s, q[0], q[1] + q[2] * k * 0.35, q[2] * k, '#ffeecb', 'center');
      };
    B(b.fire, 'rgba(232,65,44,.65)', 'Fogo');
    B(b.sw, 'rgba(15,111,107,.65)', 'Troca', 0.62);
    B(b.map, 'rgba(22,10,16,.6)', 'M', 1);
    B(b.pause, 'rgba(22,10,16,.6)', 'II', 1);
    let st = b.stick,
      k = [0, 0];
    for (const q of touches.values())
      if (q.p === p && q.m === 'mv') {
        st = [q.x0, q.y0, st[2]];
        const dx = q.x - q.x0,
          dy = q.y - q.y0,
          l = Math.max(1, Math.hypot(dx, dy) / st[2]);
        k = [dx / l, dy / l];
      }
    X.beginPath();
    X.arc(st[0], st[1], st[2], 0, TAU);
    X.fillStyle = 'rgba(22,10,16,.3)';
    X.fill();
    X.strokeStyle = 'rgba(255,238,203,.6)';
    X.stroke();
    X.beginPath();
    X.arc(st[0] + k[0], st[1] + k[1], st[2] * 0.45, 0, TAU);
    X.fillStyle = 'rgba(255,238,203,.6)';
    X.fill();
    txt(wp.n + ' ' + am, b.fire[0] + b.fire[2], b.fire[1] - b.fire[2] * 1.35, u, '#ffeecb', 'right');
  } else if (bg.small) txt(wp.n + ' ' + am, x + w - u * 0.6, bg.y - u * 0.45, u, '#ffeecb', 'right', 0, w * 0.6);
  else {
    txt(am, x + w - u * 0.6, y + h - u * 1.1 - pb, u * 1.7, '#ffeecb', 'right', 1);
    txt(wp.n, x + w - u * 0.6, y + h - u * 2.9 - pb, u, '#ffeecb', 'right');
  }
  if (!p.down) drawBag(p, bg);
  if (p.dev[0] === 'g' && !p.down) {
    const bottom = Math.min(bg.small ? bg.y - u * 1.6 : bg.y, by - u * 1.8) - 4;
    legend(FPS_PAD, x + w / 2, bottom, clamp(u * 0.8, 10, 20), w * 0.92);
  }
  /* mensagens */
  const top = y + pt + (t ? u * 4.6 : u * 1.7) + (bg.top || 0);
  if (G.boss && !G.boss.dead) {
    const B = G.boss,
      bw2 = w * 0.5,
      X0 = x + w / 2 - bw2 / 2,
      Y0 = top - u * 0.6;
    X.fillStyle = '#1a0d14';
    X.fillRect(X0 - 3, Y0 - 3, bw2 + 6, u * 0.7 + 6);
    X.fillStyle = '#8ff0ff';
    X.fillRect(X0, Y0, (bw2 * B.hp) / B.max, u * 0.7);
  }
  if (G.msgT > 0) {
    const mm =
      (p.map || 0) === 0 && Math.min(w, h) >= 250 ? 14 * clamp((Math.min(w, h) * 0.26) / 14, 3, 8) + u * 1.4 : 0;
    X.font = F(u * 1.25);
    const tw = X.measureText(G.msg).width,
      cl = tw / 2 > w / 2 - mm - u;
    txt(
      G.msg,
      cl ? x + (w - mm) / 2 : x + w / 2,
      top + u * 1.8,
      u * 1.25,
      '#ffeecb',
      'center',
      0,
      cl ? w - mm - u : w * 0.9,
    );
  }
  if (p.gotT > 0 && p.got) txt(p.got, x + w / 2, y + h / 2 + u * 2.9, u * 1.05, '#f2b632', 'center', 0, w * 0.9);
  if (p.lost) txt('Controle desconectado', x + w / 2, y + h * 0.5 - u * 2, u * 1.2, '#ff5b45', 'center');
  if (p.down) {
    X.fillStyle = 'rgba(60,8,12,.45)';
    X.fillRect(x, y, w, h);
    const al = G.pl.every((q) => q.down);
    txt(al ? 'Queimou o fusível' : 'Você caiu', x + w / 2, y + h * 0.42, u * 1.9, '#ffeecb', 'center', 1, w * 0.9);
    txt(
      al ? 'Recomeçando a fase' : p.rev > 0 ? 'Levantando…' : 'Volta em ' + Math.ceil(p.down),
      x + w / 2,
      y + h * 0.42 + u * 1.7,
      u * 1.2,
      '#ffeecb',
      'center',
    );
    if (p.rev > 0) {
      X.fillStyle = '#57e0b0';
      X.fillRect(x + w * 0.3, y + h * 0.42 + u * 2.3, w * 0.4 * p.rev, u * 0.4);
    }
  }
  /* mapa: 0 pequeno, 1 grande, 2 oculto */
  const md = p.map || 0;
  if (md < 2 && !(md === 0 && Math.min(w, h) < 250)) {
    const big = md === 1,
      s = big ? Math.min((w * 0.8) / G.w, (h * 0.72) / G.h) : clamp((Math.min(w, h) * 0.26) / 14, 3, 8),
      V = 7;
    const ox = big ? x + w / 2 - (G.w * s) / 2 : x + w - u * 0.6 - V * 2 * s,
      oy = big ? y + h / 2 - (G.h * s) / 2 : y + pt + (t ? btns(p).pause[2] * 3.4 : u * 0.6);
    const cx0 = big ? 0 : Math.round(c.x - V),
      cy0 = big ? 0 : Math.round(c.y - V),
      nw = big ? G.w : V * 2,
      nh = big ? G.h : V * 2;
    X.globalAlpha = big ? 0.88 : 0.75;
    X.fillStyle = '#160a10';
    X.fillRect(ox - 2, oy - 2, nw * s + 4, nh * s + 4);
    X.imageSmoothingEnabled = false;
    X.save();
    X.beginPath();
    X.rect(ox, oy, nw * s, nh * s);
    X.clip();
    X.drawImage(mapC, ox - cx0 * s, oy - cy0 * s, G.w * s, G.h * s);
    X.restore();
    const dot = (o, cc, z) => {
      const a = (o.x - cx0) * s,
        b = (o.y - cy0) * s;
      if (a < 0 || b < 0 || a > nw * s || b > nh * s) return;
      X.fillStyle = cc;
      X.beginPath();
      X.arc(ox + a, oy + b, z, 0, TAU);
      X.fill();
    };
    for (const k of G.pk) if (k.k === 'key' && G.seen[(k.y | 0) * G.w + (k.x | 0)]) dot(k, '#ff3b2f', s * 0.7);
    if (G.exit && G.seen[(G.exit.y | 0) * G.w + (G.exit.x | 0)]) dot(G.exit, '#22ff9a', s * 0.8);
    for (const q of G.pl) if (!q.out) dot(q, COR[q.c], s * 0.6);
    X.strokeStyle = '#fff';
    X.lineWidth = 2;
    X.beginPath();
    X.moveTo(ox + (c.x - cx0) * s, oy + (c.y - cy0) * s);
    X.lineTo(ox + (c.x - cx0 + Math.cos(c.a) * 1.6) * s, oy + (c.y - cy0 + Math.sin(c.a) * 1.6) * s);
    X.stroke();
    X.globalAlpha = 1;
  }
}
const env = { t: 0, b: 0 };
{
  const d = document.createElement('div');
  d.style.cssText =
    'position:fixed;visibility:hidden;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)';
  document.body.append(d);
  const m = () => {
    const s = getComputedStyle(d);
    env.t = parseFloat(s.paddingTop) || 0;
    env.b = parseFloat(s.paddingBottom) || 0;
  };
  m();
  addEventListener('resize', m);
}

/* ---------- telas ---------- */
const DN = (d) =>
  d === 'kb1'
    ? 'Teclado 1'
    : d === 'kb2'
      ? 'Teclado 2'
      : d[0] === 'g'
        ? 'Controle ' + (+d.slice(2) + 1)
        : 'Toque ' + d.slice(1);
const FASES = {
  fps: FASE,
  fut: ['Rua', 'Sabão', 'Quintal'],
  lav: ['Trouxa', 'Dobra', 'Vermelho', 'Mar', 'Esteira', 'Lados'],
  bus: ['Bairro', 'Centro', 'Rush'],
  car: ['Bairro', 'Obra', 'Ponte'],
  run: ['Litoral', 'Serra', 'Sertão'],
};
/* jogos de tela única expõem a mesma interface: tick, draw, begin, retry, next, demo, scene, view, hum, S */
const EXT = {
    get fut() {
      return FT;
    },
    get lav() {
      return LV;
    },
    get bus() {
      return BS;
    },
    get car() {
      return CR;
    },
    get run() {
      return PT;
    },
  },
  ext = () => (MODE && MODE !== 'fps' ? EXT[MODE] : null);
/* jogos com estrelas que liberam as próximas fases */
const prog = () => (MODE === 'lav' ? LV : MODE === 'bus' ? BS : MODE === 'car' ? CR : MODE === 'run' ? PT : null);
const lockd = (l) => !!prog() && prog().locked(l);
function fases() {
  const b = $('fases');
  b.textContent = '';
  FASES[MODE].forEach((n, i) => {
    const e = document.createElement('button');
    e.className = 'fase';
    e.dataset.l = i;
    const lk = lockd(i),
      st = prog() ? prog().best[i] : 0;
    e.textContent = i + 1 + '. ' + n + (st ? ' ' + '★'.repeat(st) : '');
    if (lk) {
      e.disabled = true;
      e.title = 'Ganhe uma estrela na fase anterior';
    }
    e.onclick = () => pick(i);
    b.append(e);
  });
  mark();
}
const mark = () =>
  document.querySelectorAll('[data-l]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.l === level));
const step1 = (d) => {
  const n = FASES[MODE].length;
  let l = level;
  do l = (l + d + n) % n;
  while (lockd(l));
  pick(l);
};
const versus = () => MODE === 'fut' && (FT.opt.vs || lobby.length > 4);
function slots() {
  const b = $('slots');
  b.textContent = '';
  if (MODE === 'fut') FT.teams();
  for (let i = 0; i < 8; i++) {
    const p = lobby[i],
      e = document.createElement(p ? 'button' : 'div');
    e.className = 'slot' + (p ? ' on' : '') + (p && p.ok ? ' ok' : '');
    const s = document.createElement('b');
    s.textContent = p
      ? DN(p.dev)
      : i === lobby.length
        ? MODE === 'fps'
          ? 'Aperte atirar'
          : 'Aperte A ou espaço'
        : 'Livre';
    e.append(s);
    if (p) {
      e.style.setProperty('--p', COR[p.c]);
      if (MODE === 'fut') {
        e.style.setProperty('--t', FT.TEAM[p.team].c);
        e.classList.add('tm');
      }
      face(p.c, e);
      e.setAttribute(
        'aria-label',
        NOME[p.c] +
          ', ' +
          DN(p.dev) +
          (versus() ? ', time ' + FT.TEAM[p.team].n + ', tocar para trocar de time ou sair' : ', tocar para sair'),
      );
      e.onclick = () => {
        if (versus() && !p.tog) {
          p.side = 1 - p.team;
          p.tog = 1;
        } else lobby.splice(lobby.indexOf(p), 1);
        slots();
      };
    }
    b.append(e);
  }
  $('addt').hidden = lobby.filter((p) => p.dev[0] === 't').length >= 4 || lobby.length >= 8;
  $('vs').textContent = versus() ? 'Um contra o outro' : 'Juntos contra o computador';
  $('dif').textContent = 'Computador: ' + FT.DIF[FT.opt.dif].n;
  $('dif').hidden = MODE !== 'fut' || versus();
  $('vs').hidden = MODE !== 'fut' && MODE !== 'bus';
  if (MODE === 'bus') $('vs').textContent = BS.opt.vs ? 'Disputa: cada um por si' : 'Juntos pela meta';
}
/* troca de jogo: mesmos jogadores, outro título, fases e instruções */
function mode(m) {
  MODE = m;
  level = 0;
  const f = m === 'fut';
  $('lobby').classList.toggle('fut', f);
  const la = m === 'lav',
    bu = m === 'bus',
    ca = m === 'car',
    ru = m === 'run';
  $('lobby').classList.toggle('lav', la || bu || ca || ru);
  $('ttl').innerHTML = ru
    ? 'Pé na<br>Tábua'
    : ca
      ? 'Todos no<br>Volante'
      : bu
        ? 'Linha<br>Doida'
        : la
          ? 'Lavanderia<br>Turbulenta'
          : f
            ? 'Futebol<br>do Barulho'
            : 'Revolta<br>dos Eletros';
  $('sub').textContent = ru
    ? 'Corrida até o horizonte. Ultrapasse, pegue turbo e moedas e não fique sem gasolina.'
    : ca
      ? 'Um carro só. Cada pessoa cuida de uma parte: virar, acelerar, frear, buzinar.'
      : bu
        ? 'Cada um no seu ônibus, na mesma cidade. Pare na baia, leve o pessoal e dirija macio.'
        : la
          ? 'Os clientes deixam a roupa no balcão. Lave, seque, dobre e devolva a tempo.'
          : f
            ? 'Quatro contra quatro, sem falta e sem lateral. O computador completa os times.'
            : 'A casa inteira ligou sozinha. Pegue o secador e desligue todo mundo.';
  fases();
  const H = ru
    ? [
        'Analógico vira. A acelera, X freia, B ou Y liga o turbo.',
        'A e D viram, W ou espaço acelera, S freia, E ou F liga o turbo.',
        'Setas viram, aceleram e freiam, ponto ou Shift direito liga o turbo.',
        'O carro acelera sozinho. Volante na esquerda, turbo e freio na direita.',
      ]
    : ca
      ? [
          'As funções são divididas entre vocês. A tela mostra o seu botão; com uma função só, A também vale.',
          'A e D viram, W acelera, S freia e dá ré, E buzina, F liga o turbo.',
          'Setas viram, aceleram e freiam, ponto buzina, Shift direito liga o turbo.',
          'Botões grandes nos cantos, um canto por pessoa. Até 4 no mesmo iPad.',
        ]
      : bu
        ? [
            'Analógico vira. A acelera, X freia e dá ré, Y buzina e troca o destino.',
            'WASD dirige. Espaço acelera, F freia, E buzina e troca o destino.',
            'Setas dirigem. Enter acelera, Shift direito freia, ponto buzina e troca o destino.',
            'Volante na esquerda, pedais na direita. Até 4 pessoas no mesmo iPad.',
          ]
        : la
          ? [
              'Analógico anda. A pega e solta, X liga a máquina, dobra ou corre.',
              'WASD anda, espaço pega e solta, F liga, dobra ou corre.',
              'Setas andam, Enter pega e solta, Shift direito liga, dobra ou corre.',
              'Esquerda anda, dois botões na direita. Sozinho, "Mudar" alterna entre dois funcionários.',
            ]
          : f
            ? [
                'A chuta ou dá carrinho, X passa ou corre, Y ou LB muda de jogador. Segure A para chutar forte.',
                'WASD anda, espaço chuta ou dá carrinho, F passa ou corre, E muda de jogador.',
                'Setas andam, Enter chuta ou dá carrinho, Shift direito passa ou corre, ponto muda de jogador.',
                'Esquerda anda, três botões na direita. No iPad, uma pessoa de cada lado.',
              ]
            : [
                'Analógicos andam e viram. A ou RT atira, X troca de arma.',
                'WASD anda, espaço atira, F ou 1 a 3 troca. Clique na tela para mirar com o mouse.',
                'Setas andam e viram, Enter atira, Shift direito troca.',
                'Esquerda anda, direita vira. Até 4 pessoas no mesmo iPad.',
              ];
  $('how')
    .querySelectorAll('span')
    .forEach((e, i) => (e.textContent = H[i]));
  $('ph').textContent = 'Direcional escolhe, A, espaço ou Enter confirma. B, Start ou Esc volta ao jogo.';
  pick(0);
  slots();
}
$('vs').onclick = () => {
  if (MODE === 'bus') {
    BS.opt.vs = !BS.opt.vs;
    slots();
    return;
  }
  FT.opt.vs = !FT.opt.vs;
  for (const p of lobby) {
    p.side = null;
    p.tog = 0;
  }
  slots();
};
$('dif').onclick = () => {
  FT.opt.dif = (FT.opt.dif + 1) % 3;
  slots();
};
function join(dev) {
  if (lobby.length >= 8 || lobby.some((p) => p.dev === dev)) return;
  let c = 0;
  while (lobby.some((p) => p.c === c)) c++;
  lobby.push({ dev, c, pts: 0, kills: 0, ok: false });
  play('join');
  slots();
}
function pick(l) {
  level = l;
  mark();
  if (ext()) ext().demo(l);
  else load(l, [], true);
}
$('addt').onclick = () => {
  audio();
  for (let i = 1; i < 5; i++)
    if (!lobby.some((p) => p.dev === 't' + i)) {
      join('t' + i);
      break;
    }
};
$('full').onclick = () => {
  const d = document.documentElement;
  try {
    const r = document.fullscreenElement
      ? document.exitFullscreen()
      : (d.requestFullscreen || d.webkitRequestFullscreen || (() => {})).call(d);
    r && r.catch && r.catch(() => {});
  } catch (e) {}
};
if (!document.fullscreenEnabled && !document.webkitFullscreenEnabled) $('full').hidden = true;
const touchy = () => matchMedia('(pointer:coarse)').matches;
$('go').onclick = () => {
  audio();
  if (!lobby.length) join(touchy() ? 't1' : 'kb1');
  begin(level);
};
function show(id) {
  curS = ''; /* toda tela abre com o cursor no botão principal */
  for (const k of ['hub', 'lobby', 'pause', 'res']) $(k).hidden = k !== id;
  document.activeElement && document.activeElement.blur && document.activeElement.blur();
}
function begin(l) {
  level = l;
  if (ext()) {
    ext().begin(l);
    return;
  }
  for (const p of lobby) {
    p.pts = 0;
    p.kills = 0;
    p.gear = 0;
    p.pop = null;
    p.w = l ? 1 : 0;
    p.guns = [1, l ? 1 : 0, 0];
    p.am = [l ? 20 : 0, 0];
    p.map = 0;
  }
  enter(l);
}
function enter(l) {
  for (const p of lobby) {
    p.w = p.w || 0;
  }
  load(l, lobby, false);
  touches.clear();
  state = 'play';
  step = 0;
  show(null);
}
function retry() {
  if (ext()) {
    ext().retry();
    return;
  }
  for (const p of lobby)
    if (p.lv0) {
      p.pts = p.lv0.pts;
      p.gear = p.lv0.gear;
      p.kills = p.lv0.kills;
      p.guns = [...p.lv0.guns];
      p.am = [...p.lv0.am];
      if (!p.guns[p.w]) p.w = 0;
    }
  enter(G.li);
}
function pause() {
  if (state !== 'play') return;
  state = 'pause';
  touches.clear();
  show('pause');
  if (mouse.lock) document.exitPointerLock();
}
function resume() {
  state = 'play';
  show(null);
}
function home() {
  for (const p of lobby) {
    p.ok = false;
  }
  state = 'lobby';
  show('lobby');
  slots();
  pick(level);
}
$('cont').onclick = resume;
$('again').onclick = retry;
$('quit').onclick = home;
const SND = document.querySelectorAll('[data-snd]');
SND.forEach(
  (b) =>
    (b.onclick = () => {
      muted = !muted;
      audio();
      if (master) master.gain.value = muted ? 0 : 0.5;
      SND.forEach((e) => (e.textContent = 'Som: ' + (muted ? 'desligado' : 'ligado')));
    }),
);
let resT = 0;
function rank(l, desc) {
  const b = $('rank');
  b.textContent = '';
  l.forEach((p, i) => {
    const d = document.createElement('div');
    d.style.setProperty('--p', COR[p.c]);
    const mk = (t, c) => {
      const e = document.createElement('span');
      e.textContent = t;
      if (c) e.className = c;
      return e;
    };
    const f = document.createElement('span');
    face(p.c, f);
    d.append(mk(i + 1 + 'º', 'big'), f, mk(NOME[p.c]), mk(desc(p)), mk(p.pts, 'big'));
    b.append(d);
  });
}
function finish() {
  state = 'res';
  resT = performance.now();
  if (mouse.lock) document.exitPointerLock();
  const last = G.li === 2,
    l = [...G.pl].sort((a, b) => b.pts - a.pts);
  $('rt').textContent = last ? 'Casa em paz' : 'Fase ' + (G.li + 1) + ' vencida';
  const s = G.time | 0;
  $('rs').textContent =
    FASE[G.li] +
    ' em ' +
    ((s / 60) | 0) +
    ':' +
    String(s % 60).padStart(2, '0') +
    (last && l.length > 1 ? '. Campeão da faxina: ' + NOME[l[0].c] : '');
  rank(l, (p) => p.kills + ' desligados');
  $('redo').hidden = false;
  $('next').textContent = last ? 'Voltar ao início' : 'Ir para ' + FASE[G.li + 1];
  show('res');
}
function next() {
  if (performance.now() - resT < 900) return;
  if (ext()) {
    ext().next();
    return;
  }
  if (G.li === 2) {
    level = 0;
    home();
  } else {
    level = G.li + 1;
    enter(level);
  }
}
$('next').onclick = next;
$('resq').onclick = () => {
  if (performance.now() - resT > 900) home();
};
$('redo').onclick = () => {
  if (performance.now() - resT > 900) retry();
};
/* ---------- hub: um cartão por jogo. Para incluir outro jogo, basta acrescentar uma linha aqui ---------- */
const GAMES = [
  {
    id: 'fps',
    n: 'Revolta dos Eletros',
    d: 'Tiro em primeira pessoa contra os eletrodomésticos da casa.',
    m: '1 a 8 pessoas, todos no mesmo time',
    k: '#e8412c',
    kt: '#fff6e4',
  },
  {
    id: 'lav',
    n: 'Lavanderia Turbulenta',
    d: 'Cuide da roupa de cada cliente antes que ele perca a paciência.',
    m: '1 a 8 pessoas, todos no mesmo time',
    k: '#3f82dc',
    kt: '#ffffff',
  },
  {
    id: 'bus',
    n: 'Linha Doida',
    d: 'Dirija o ônibus, pare nos pontos e não sacuda ninguém.',
    m: '1 a 8 pessoas, juntos ou em disputa',
    k: '#8a5ad0',
    kt: '#ffffff',
  },
  {
    id: 'car',
    n: 'Todos no Volante',
    d: 'Um carro só: cada pessoa cuida de um comando e a equipe passa pelos obstáculos.',
    m: '1 a 8 pessoas, todos no mesmo carro',
    k: '#2f9e6e',
    kt: '#ffffff',
  },
  {
    id: 'run',
    n: 'Pé na Tábua',
    d: 'Corrida arcade até o horizonte, com turbo, moedas e gasolina pelo caminho.',
    m: '1 a 8 pessoas, cada uma no seu carro',
    k: '#d8439a',
    kt: '#ffffff',
  },
  {
    id: 'fut',
    n: 'Futebol do Barulho',
    d: 'Quatro contra quatro em três quadras, sem falta e sem lateral.',
    m: '1 a 8 pessoas, juntos ou em times',
    k: '#f2b632',
    kt: '#2a1410',
  },
];
let foc = 0;
GAMES.forEach((g, i) => {
  const b = document.createElement('button');
  b.className = 'card';
  b.dataset.g = g.id;
  b.style.setProperty('--k', g.k);
  b.style.setProperty('--kt', g.kt);
  b.innerHTML =
    '<div class="pic"><canvas></canvas></div><div class="cap"><div class="big"></div><span class="d"></span><span class="n"></span></div>';
  const e = b.querySelectorAll('.cap>*');
  e[0].textContent = g.n;
  e[1].textContent = g.d;
  e[2].textContent = g.m;
  g.el = b;
  g.cv = b.querySelector('canvas');
  b.onpointerenter = (e) => {
    if (e.pointerType === 'mouse') focus(i);
  };
  b.onfocus = () => focus(i);
  b.onclick = () => {
    audio();
    openGame(i);
  };
  $('cards').append(b);
});
function focus(i) {
  if (state !== 'hub') return;
  if (foc !== i && AC) play('bip');
  foc = i;
  GAMES.forEach((g, j) => g.el.classList.toggle('on', j === i));
  if (MODE !== GAMES[i].id || (!G.hub && MODE === 'fps')) prep(GAMES[i]);
}
/* monta a cena de demonstração do cartão */
function prep(g) {
  mode(g.id);
  if (g.id === 'fps') {
    G.hub = true;
    const c = [7.4, 4.1, -0.16],
      E = (k, x, y) =>
        G.en.push({
          k,
          x,
          y,
          hp: 99,
          max: 99,
          cd: 9,
          aw: true,
          an: rnd(3),
          hu: 0,
          at: 0,
          fa: Math.atan2(c[1] - y, c[0] - x),
        });
    G.en = [];
    E('tor', 9.9, 2.9);
    E('mic', 11.8, 3.9);
    E('asp', 9.3, 4.6);
    E('gas', 12.9, 2.1);
    G.pl = [{ x: c[0], y: c[1], a: c[2], c: 0, w: 0, bob: 0, mv: 0, rec: 0, sw: 0, fl: 0, hurt: 0, down: 0, hub: 1 }];
  } else {
    const r = g.el.querySelector('.pic').getBoundingClientRect();
    const m = EXT[g.id];
    m.view(r.width, r.height);
    for (let i = 0; i < (g.id === 'lav' ? 1100 : 150); i++) m.tick(1 / 60);
  }
}
function paint(g) {
  const r = g.el.querySelector('.pic').getBoundingClientRect(),
    w = Math.min(W, r.width),
    h = Math.min(H, r.height);
  if (!GX.ok || w < 8 || h < 8) return;
  GX.begin(Q);
  const k = $('gl').width / innerWidth;
  if (g.id === 'fps') {
    const p = G.pl[0];
    if (!p) return;
    p.rc = [0, 0, w, h];
    GX.build(G, G.time);
    GX.view(
      G,
      { x: p.x, y: p.y, a: p.a + (calm ? 0 : Math.sin(G.time * 0.5) * 0.05), eye: 0.5, fl: p.fl > 0 ? 1 : 0, p },
      [0, 0, w, h],
      0,
      0,
    );
  } else {
    EXT[g.id].view(w, h);
    EXT[g.id].scene([0, 0, w, h]);
  }
  const c = g.cv,
    cw = Math.round(w * k),
    ch = Math.round(h * k);
  if (c.width !== cw || c.height !== ch) {
    c.width = cw;
    c.height = ch;
  }
  c.getContext('2d').drawImage($('gl'), 0, 0, cw, ch, 0, 0, cw, ch);
}
function hubTick(dt) {
  if (MODE !== 'fps' || !G.hub) return;
  const p = G.pl[0];
  p.fl = Math.max(0, p.fl - dt);
  p.rec = Math.max(0, p.rec - dt * 6);
  for (const e of G.en) e.hu -= dt;
  parts(dt);
  if (!calm && (G.shT = (G.shT || 1) - dt) < 0) {
    G.shT = rnd(0.5, 1.5);
    p.fl = 0.07;
    p.rec = 1;
    const e = G.en[(Math.random() * 3) | 0];
    e.hu = 0.1;
    spark(e.x - 0.3, e.y, 0.45, 8, ['#ffd84a', '#fffbe0'], 1.8);
  }
}
function shots() {
  const f = foc;
  for (const g of GAMES) {
    prep(g);
    paint(g);
  }
  const g = GAMES[f];
  if (MODE !== g.id) prep(g);
  GAMES.forEach((g, j) => g.el.classList.toggle('on', j === f));
}
function hub() {
  for (const p of lobby) p.ok = false;
  state = 'hub';
  qp = null;
  qLock = false;
  show('hub');
  shots();
}
function openGame(i) {
  foc = i;
  FT.view(0);
  LV.view(0);
  BS.view(0);
  CR.view(0);
  PT.view(0);
  state = 'lobby';
  mode(GAMES[i].id);
  show('lobby');
  $('lobby').scrollTop = 0;
}
$('back').onclick = hub;
$('other').onclick = hub;
/* ---------- navegação por controle e teclado, igual em todas as telas ----------
   Um cursor por tela: o direcional anda pelos botões visíveis, A confirma, B volta. */
let CUR = null,
  curS = '';
const rep = {};
const NAV_BOX = { hub: 'hub', lobby: 'lobby', pause: 'pause', res: 'res' };
/* tela cheia fica de fora porque o navegador só aceita esse pedido por clique, toque ou tecla */
/* janela aberta por cima da tela: a navegação fica presa nela */
const modal = () => document.querySelector('.modal:not([hidden])');
const navItems = () =>
  state in NAV_BOX
    ? [...(modal() || $(NAV_BOX[state])).querySelectorAll('button')].filter(
        (b) =>
          !b.disabled &&
          !b.classList.contains('slot') &&
          b.id !== 'full' &&
          b.id !== 'addt' &&
          b.offsetParent !== null &&
          b.getClientRects().length,
      )
    : [];
const navHome = () => {
  if (modal()) return navItems()[0];
  return state === 'hub' ? GAMES[foc].el : $({ lobby: 'go', pause: 'cont', res: 'next' }[state]);
};
function setCur(e, quiet) {
  if (CUR && CUR !== e) CUR.classList.remove('cur');
  CUR = e;
  if (!e) return;
  e.classList.add('cur');
  if (!quiet) e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  const i = GAMES.findIndex((g) => g.el === e);
  if (i >= 0 && i !== foc) focus(i);
}
function navSync() {
  const it = navItems();
  if (curS !== state || !CUR || !it.includes(CUR)) {
    curS = state;
    setCur(navHome(), true);
  }
  return it;
}
function navMove(dx, dy) {
  const it = navSync(),
    c = CUR.getBoundingClientRect();
  let best = null,
    m = 1e9;
  for (const e of it) {
    if (e === CUR) continue;
    const q = e.getBoundingClientRect(),
      al = dx ? (dx > 0 ? q.left - c.right : c.left - q.right) : dy > 0 ? q.top - c.bottom : c.top - q.bottom,
      mid = dx ? ((q.left + q.right - c.left - c.right) / 2) * dx : ((q.top + q.bottom - c.top - c.bottom) / 2) * dy;
    if (mid < 4 || al < -Math.min(dx ? q.width : q.height, dx ? c.width : c.height) * 0.6) continue;
    const gap = dx ? Math.max(0, q.top - c.bottom, c.top - q.bottom) : Math.max(0, q.left - c.right, c.left - q.right),
      off = dx ? Math.abs(q.top + q.bottom - c.top - c.bottom) / 2 : Math.abs(q.left + q.right - c.left - c.right) / 2;
    const s = Math.max(0, al) + gap * (dx ? 6 : 2.2) + off * (dx ? 0.6 : 0.25);
    if (s < m) {
      m = s;
      best = e;
    }
  }
  if (best) {
    if (AC) play('bip');
    setCur(best);
  }
}
/* direção com repetição enquanto segura */
function navDir(d, i) {
  const h = i.u ? 'u' : i.d ? 'd' : i.l ? 'l' : i.r ? 'r' : '',
    t = performance.now(),
    q = rep[d] || (rep[d] = { h: '', t: 0 });
  if (!h) {
    q.h = '';
    return;
  }
  if (h !== q.h) {
    q.h = h;
    q.t = t + 420;
  } else if (t < q.t) return;
  else q.t = t + 140;
  navMove(h === 'r' ? 1 : h === 'l' ? -1 : 0, h === 'd' ? 1 : h === 'u' ? -1 : 0);
}
const padOn = (v) => document.body.classList.toggle('pad', v);
for (const n of ['pointermove', 'pointerdown'])
  addEventListener(
    n,
    (e) => {
      if (n === 'pointerdown' || Math.abs(e.movementX) + Math.abs(e.movementY) > 3) padOn(false);
      if (n === 'pointerdown') audio();
    },
    { passive: true, capture: true },
  );
/* controle que cai no meio do jogo pausa a partida; ao voltar, mesmo com outro número, aperte A */
addEventListener('gamepaddisconnected', (e) => {
  if (state === 'play' && lobby.some((p) => p.dev === 'gp' + e.gamepad.index)) pause();
});
function adopt(d) {
  const live = pads(),
    p = lobby.find((p) => p.dev[0] === 'g' && !live[+p.dev.slice(2)]);
  if (!p || d[0] !== 'g' || lobby.some((q) => q.dev === d)) return false;
  p.dev = d;
  play('join');
  return true;
}
let tipN = '';
function tip() {
  const n = pads().filter(Boolean).length,
    mute = document.body.classList.contains('pad') && n && (!AC || AC.state !== 'running') && !muted,
    k = n + '|' + mute + state + versus() + MODE;
  if (k === tipN) return;
  tipN = k;
  document.body.classList.toggle('haspad', n > 0);
  const s = mute ? ' Para ligar o som, clique ou toque na tela uma vez.' : '';
  if (GX.ok)
    $('tip').textContent =
      (n
        ? n === 1
          ? '1 controle conectado. '
          : n + ' controles conectados. '
        : 'Aperte um botão no controle para ele aparecer. ') +
      'Direcional escolhe, A, espaço ou Enter confirma.' +
      s;
  $('ltip').textContent =
    'A entra e confirma, B sai, LB e RB mudam a fase' +
    (versus() ? ', Y muda de time' : '') +
    ', Start começa, Select volta aos jogos.' +
    s;
}
let rsT = 0;
addEventListener('resize', () => {
  clearTimeout(rsT);
  rsT = setTimeout(() => {
    if (state === 'hub') shots();
  }, 150);
});
function menus() {
  tip();
  navSync();
  const st = state;
  for (const d of allDev()) {
    const i = read(d),
      e = i.e;
    if (!e) continue;
    const g = d[0] === 'g',
      any = EK.some((k) => e[k]);
    if (any) padOn(true);
    if (st === 'hub') {
      const m = modal();
      if (m && e.b) {
        m.hidden = true;
        continue;
      }
      navDir(d, i);
      if (e.a || (g && e.start)) {
        audio();
        const k = GAMES.findIndex((q) => q.el === CUR);
        if (k >= 0) {
          openGame(k);
          if (g) join(d);
        } else CUR.click();
      }
    } else if (st === 'lobby') {
      const p = lobby.find((q) => q.dev === d);
      if (!p) {
        if (e.a || (g && e.start)) {
          audio();
          join(d);
        } else if (e.b || e.map || (!g && e.start)) hub();
      } else if (e.b) {
        if (p.ok) p.ok = false;
        else if (!g && e.start) {
          hub();
          return;
        } else lobby.splice(lobby.indexOf(p), 1);
        slots();
      } else if (e.map) hub();
      else if (e.start) {
        audio();
        begin(level);
      } else if (e.y && versus()) {
        p.side = 1 - p.team;
        p.ok = false;
        slots();
      } else if (g && (e.lb || e.rb)) step1(e.rb ? 1 : -1);
      else if (e.a) {
        audio();
        if (CUR.id === 'go') {
          p.ok = !p.ok;
          slots();
        } else CUR.click();
      } else if (!p.ok) navDir(d, i);
    } else if (st === 'pause') {
      if (e.a && adopt(d)) continue;
      if (e.b || e.start) resume();
      else if (e.a) CUR.click();
      else navDir(d, i);
    } else if (st === 'res') {
      if (e.a || (e.start && g)) {
        if (performance.now() - resT > 900) (e.start ? $('next') : CUR).click();
      } else navDir(d, i);
    }
    if (state !== st) return;
  }
  if (st === 'lobby' && lobby.length && lobby.every((p) => p.ok || p.dev[0] === 't') && lobby.some((p) => p.ok))
    begin(level);
}

/* ---------- laço ---------- */
let last = performance.now(),
  slow = 0,
  qT = 3,
  qp = null,
  qLock = false;
function frame(n) {
  ST.start();
  const raw = (n - last) / 1000,
    dt = Math.min(0.05, raw);
  last = n;
  if (ext()) {
    if (state === 'play') ext().tick(dt);
    else {
      menus();
      const m = ext();
      if (m && state !== 'play' && m.S.demo) m.tick(dt);
    }
  } else if (state === 'play') tick(dt);
  else {
    menus();
    if (G.demo) {
      G.time += dt;
      for (const e of G.en) e.an += dt * 0.5;
    } else if (state === 'res') parts(dt);
  }
  if (state === 'play' && raw < 0.3) {
    slow = slow * 0.96 + raw * 0.04;
    if ((qT -= raw) < 0) {
      qT = 1.2;
      const q = qk;
      /* reduz a resolução quando pesa; se duas reduções não ajudaram, o limite é outro (trava de 30 FPS, processador) e a nitidez volta */
      if (slow > 0.0215 && !qLock) {
        if (!qp) qp = { q: qk, s: slow, k: 0 };
        else if (++qp.k === 2) {
          if (slow > qp.s * 0.93) {
            qk = qp.q;
            qLock = true;
          } else qp = { q: qk, s: slow, k: 0 };
        }
        if (!qLock) qk = Math.max(0.45, qk * 0.84);
      }
      if (q !== qk) size();
    }
  }
  if (state === 'hub') {
    hubTick(dt);
    paint(GAMES[foc]);
  } else if (ext()) {
    odd = 8;
    ext().draw();
  } else draw();
  GX.end();
  ST.end(n);
  requestAnimationFrame(frame);
}
if (!GX.init())
  (($('tip').style.display = 'block'),
    ($('tip').textContent = 'Este navegador não abre jogos 3D (WebGL 2). Tente atualizar ou usar o Chrome.'));
if (!touchy()) $('addt').hidden = !('ontouchstart' in window);
addEventListener('DOMContentLoaded', () => {
  MODE = '';
  hub();
  ST.boot();
  requestAnimationFrame(frame);
});
window.__g = {
  get G() {
    return G;
  },
  get state() {
    return state;
  },
  mode,
  see,
  hud: draw,
  get q() {
    return Q;
  },
  lobby,
  MAPS,
  enter,
  begin,
  tick,
  hurtE,
  solid,
};
