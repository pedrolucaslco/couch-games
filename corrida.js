'use strict';
/* Pé na Tábua — corrida arcade em tela dividida, de 1 a 8 pessoas; o computador completa o grid.
   A pista é uma linha: cada carro tem a distância percorrida (s) e a posição lateral (x).
   As curvas só entortam o desenho e empurram o carro para fora.
   Usa de game.js: entrada (read, btns), som, texto (txt), legend, telas. Usa de gl.js: as peças 3D. */
const PT = (() => {
  const RW = 4.2,
    CARS = 8,
    VMAX = 30,
    VTURBO = 42,
    AHEAD = 5 /* distância da câmera até o carro */,
    VIEW = 38 /* o motor não desenha nada além de uns 40 m */,
    STEP = 3,
    LONG = 1.6; /* estica as pistas: cerca de um minuto de corrida */

  /* ---------- pistas: [comprimento, curva] — curva positiva vira para a direita ---------- */
  const L = [
    {
      n: 'Litoral',
      tip: 'Siga as moedas. O turbo vale mais na reta!',
      seg: [
        [160, 0],
        [120, 0.5],
        [100, 0],
        [130, -0.6],
        [140, 0],
        [110, 0.8],
        [90, -0.4],
        [200, 0],
      ],
      deco: 'palm',
      fog: [150, 208, 236],
      grass: ['#e8cf8e', '#dfc27c'],
      hill: '#3f8fb5',
      sun: '#fff2b0',
      skill: 0.94,
    },
    {
      n: 'Serra',
      tip: 'Curvas fechadas: tire o pé ou segure firme. De olho na gasolina.',
      seg: [
        [130, 0],
        [110, -0.9],
        [80, 0],
        [110, 1],
        [90, -0.7],
        [120, 0],
        [120, 1.1],
        [100, -1],
        [130, 0],
        [110, 0.7],
        [180, 0],
      ],
      deco: 'pine',
      fog: [184, 206, 214],
      grass: ['#6f9e58', '#659250'],
      hill: '#58707e',
      sun: '#ffffff',
      skill: 0.97,
    },
    {
      n: 'Sertão ao entardecer',
      tip: 'A pista é longa. Sem gasolina o carro se arrasta!',
      seg: [
        [200, 0],
        [140, 0.9],
        [60, -0.9],
        [220, 0],
        [120, -1.1],
        [120, 1.2],
        [180, 0],
        [100, -0.8],
        [160, 0.6],
        [240, 0],
      ],
      deco: 'cactus',
      fog: [240, 164, 112],
      grass: ['#c9784a', '#bd6d42'],
      hill: '#8a4a5c',
      sun: '#ffd25a',
      skill: 0.99,
    },
  ];
  const THEME = L.map((l) => ({
    fog: l.fog,
    col: pal('#ffffff', '#ffffff', '#ffffff', '#ffffff', ...l.grass, ...l.grass),
  }));
  const PAD = [
    [['LS'], 'Virar'],
    [['A', 'RT'], 'Acelerar'],
    [['X', 'LT'], 'Frear'],
    [['B', 'Y'], 'Turbo'],
    [['Start'], 'Pausa'],
  ];

  let S = null,
    best = [0, 0, 0];
  try {
    const v = JSON.parse(localStorage.getItem('corrida-estrelas'));
    if (Array.isArray(v)) best = best.map((_, i) => clamp(v[i] | 0, 0, 3));
  } catch (e) {}
  const save = () => {
    try {
      localStorage.setItem('corrida-estrelas', JSON.stringify(best));
    } catch (e) {}
  };
  const locked = (i) => i > 0 && !best[i - 1];
  const rh = (a, b = 0) => {
    const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5;
    return v - Math.floor(v);
  };
  const snd = (n) => {
    if (!S.demo) play(n);
  };

  /* curva no ponto s, com entrada e saída suaves */
  function curve(s) {
    let a = 0;
    for (const [n, c] of S.l.seg) {
      const len = n * LONG;
      if (s < a + len) return c * clamp(Math.min(s - a, a + len - s) / 30, 0, 1);
      a += len;
    }
    return 0;
  }

  /* ---------- montagem ---------- */
  /* moedas em fila, turbos e galões: os mesmos para todo mundo, cada pessoa pega os seus */
  function makeItems(len, q) {
    const o = [];
    let n = 0;
    for (let s = 60; s < len - 50; s += 34, n++) {
      const x = (((rh(n, q + 1) * 3) | 0) - 1) * RW * 0.6;
      if (n % 9 === 4) o.push({ k: 'fuel', s, x });
      else if (n % 6 === 2) o.push({ k: 'turbo', s, x });
      else for (let i = 0; i < 4; i++) o.push({ k: 'coin', s: s + i * 4, x });
    }
    return o;
  }
  function setup(q, list, demo) {
    const l = L[q],
      len = l.seg.reduce((a, b) => a + b[0] * LONG, 0),
      humans = demo ? 0 : list.length;
    S = {
      q,
      l,
      demo,
      len,
      time: 0,
      ph: 'ko',
      pt: demo ? 0.05 : 4,
      msgT: 0,
      items: makeItems(len, q),
      cars: [],
      hum: [],
      done: 0,
      wait: 0,
    };
    for (let i = 0; i < CARS; i++) {
      /* as pessoas largam no meio do pelotão */
      const h = i >= CARS - humans ? list[i - (CARS - humans)] : null,
        c = {
          h,
          c: h ? h.c : 0,
          s: 24 - ((i / 2) | 0) * 4 - (i % 2) * 1.5,
          x: (i % 2 ? 1 : -1) * RW * 0.45,
          v: 0,
          st: 0,
          fuel: 100,
          turbo: 1,
          tb: 0,
          coins: 0,
          got: new Set(),
          end: 0,
          place: i + 1,
          bump: 0,
          prev: false,
          lane: (rh(i, 9) * 2 - 1) * 0.7,
          pace: l.skill - rh(i, q) * 0.07,
          rc: [0, 0, 1, 1],
          msg: '',
          msgT: 0,
        };
      S.cars.push(c);
      if (h) S.hum.push(c);
    }
    /* cores dos carros do computador: as que sobraram */
    let k = 0;
    for (const c of S.cars)
      if (!c.h) {
        while (S.hum.some((p) => p.c === k)) k++;
        c.c = k++;
      }
    GX.scene(() => {}); /* só o chão; o resto anda e é montado a cada quadro */
  }

  /* ---------- simulação ---------- */
  function note(c, m) {
    c.msg = m;
    c.msgT = 1.1;
  }
  function input(c, dt) {
    const d = c.h.dev,
      i = c.in || {},
      td = d[0] === 't',
      kb = d === 'kb1' || d === 'kb2';
    let st = i.mx || 0;
    if (!td && Math.abs(st) < 0.1) st = (i.r ? 1 : 0) - (i.l ? 1 : 0);
    const gas = td || (kb ? i.a || i.my > 0.4 : i.a || i.rt),
      brake = td ? i.sw || i.hold : kb ? i.my < -0.4 : i.x || i.lt,
      boost = !!(td ? i.fire : kb ? i.b || i.y : i.b || i.y);
    if (boost && !c.prev && c.turbo > 0 && c.tb <= 0) {
      c.turbo--;
      c.tb = 2;
      snd('chute2');
    }
    c.prev = boost;
    drive(c, dt, clamp(st, -1, 1), gas && !brake, brake);
  }
  function bot(c, dt) {
    /* desvia de quem está na frente; aperta um pouco se ficou muito para trás */
    let tx = c.lane * RW;
    for (const o of S.cars)
      if (o !== c && o.s > c.s && o.s - c.s < 12 && Math.abs(o.x - tx) < 1.8) tx += o.x > 0 ? -2.4 : 2.4;
    const lead = S.hum.length ? Math.max(...S.hum.map((p) => p.s)) : c.s,
      target = VMAX * c.pace * (1 + clamp((lead - c.s) / 1200, -0.04, 0.07));
    drive(
      c,
      dt,
      clamp((clamp(tx, -RW + 0.8, RW - 0.8) - c.x) * 0.8 + curve(c.s) * 0.6, -1, 1),
      c.v < target,
      c.v > target + 1,
    );
  }
  function drive(c, dt, st, gas, brake) {
    c.tb -= dt;
    c.bump -= dt;
    c.msgT -= dt;
    const off = Math.abs(c.x) > RW,
      dry = c.fuel <= 0;
    let max = c.tb > 0 ? VTURBO : VMAX;
    if (off) max = Math.min(max, 14);
    if (dry) max = 9;
    if (c.tb > 0) c.v += 26 * dt;
    else if (gas) c.v += 13 * (1 - (c.v / VMAX) * 0.6) * dt;
    else c.v -= 5 * dt;
    if (brake) c.v -= 30 * dt;
    if (c.v > max) c.v = Math.max(max, c.v - (off ? 30 : 14) * dt);
    c.v = Math.max(0, c.v);
    c.st += (st - c.st) * Math.min(1, dt * 10);
    const k = Math.min(1, c.v / 10),
      pull = curve(c.s) * (c.v / VMAX) ** 2 * 4.6;
    c.x = clamp(c.x + (c.st * 7.5 * k - pull) * dt, -RW - 2.4, RW + 2.4);
    c.s += c.v * dt;
    if (c.h && !c.end) c.fuel = Math.max(0, c.fuel - dt * (c.tb > 0 ? 3 : 1.9));
  }
  function pickup(c) {
    for (let n = 0; n < S.items.length; n++) {
      const o = S.items[n];
      if (Math.abs(o.s - c.s) > 1.8 || Math.abs(o.x - c.x) > 1.4 || c.got.has(n)) continue;
      c.got.add(n);
      if (o.k === 'coin') {
        c.coins++;
        snd('get');
      } else if (o.k === 'turbo') {
        c.turbo = Math.min(3, c.turbo + 1);
        note(c, '+1 turbo');
        snd('sino');
      } else {
        c.fuel = Math.min(100, c.fuel + 45);
        note(c, 'Tanque reabastecido');
        snd('join');
      }
    }
  }
  function collide() {
    for (let i = 0; i < S.cars.length; i++)
      for (let j = i + 1; j < S.cars.length; j++) {
        const a = S.cars[i],
          b = S.cars[j],
          ds = a.s - b.s,
          dx = a.x - b.x;
        if (Math.abs(ds) > 2.2 || Math.abs(dx) > 1.5) continue;
        const front = ds > 0 ? a : b,
          back = ds > 0 ? b : a,
          side = dx >= 0 ? 1 : -1,
          push = (1.5 - Math.abs(dx)) / 2;
        a.x += side * push;
        b.x -= side * push;
        if (Math.abs(ds) > 0.8 && back.v > front.v) {
          if (back.h && back.bump <= 0) snd('batida');
          back.bump = 0.6;
          back.v = front.v * 0.8;
          front.v += 2;
        }
      }
  }
  function tick(dt) {
    S.time += dt;
    S.msgT -= dt;
    if (!S.demo)
      for (const c of S.hum) {
        const i = read(c.h.dev);
        c.h.lost = i.lost;
        if (i.e && i.e.start) {
          pause();
          return;
        }
        c.in = i;
      }
    if (S.ph === 'ko') {
      const o = S.pt;
      S.pt -= dt;
      if (!S.demo && Math.ceil(o) !== Math.ceil(S.pt) && S.pt > 0 && S.pt < 3) play('bip');
      if (S.pt <= 0) {
        S.ph = 'on';
        snd('apito');
      }
      return;
    }
    if (S.ph === 'fim') {
      S.pt -= dt;
      if (S.pt <= 0) over();
      return;
    }
    for (const c of S.cars) {
      if (c.end) drive(c, dt, clamp(-c.x, -1, 1), false, c.v > 10);
      else if (c.h && !S.demo) {
        input(c, dt);
        pickup(c);
      } else bot(c, dt);
      if (!c.end && c.s >= S.len) {
        if (S.demo) c.s = 0;
        else {
          c.end = ++S.done;
          if (c.h) {
            note(c, c.end + 'º lugar!');
            snd('win');
          }
        }
      }
    }
    collide();
    for (const c of S.cars) c.place = c.end || 1 + S.cars.filter((o) => o !== c && (o.end || o.s > c.s)).length;
    if (S.demo) return;
    /* acaba quando todas as pessoas chegam, ou um tempo depois da primeira */
    if (S.hum.some((c) => c.end)) S.wait += dt;
    if (S.hum.every((c) => c.end) || S.wait > 15) {
      S.ph = 'fim';
      S.pt = 2;
    }
  }

  /* ---------- cena: tudo relativo a quem está olhando ---------- */
  let ME = null,
    ox = 0;
  const BEND = new Float32Array(VIEW / STEP + 4);
  function bend(s) {
    let x = 0,
      dx = 0;
    for (let i = 0; i < BEND.length; i++) {
      BEND[i] = x;
      dx += curve(s + i * STEP) * STEP * 0.011;
      x += dx * STEP * 0.3;
    }
  }
  /* desvio lateral a d metros do carro */
  function side(d) {
    const u = clamp(d / STEP, 0, BEND.length - 2),
      i = u | 0;
    return BEND[i] + (BEND[i + 1] - BEND[i]) * (u - i);
  }
  function car(g, c, x, z, mine) {
    const { at, B, shadow } = g,
      col = COR[c.c];
    at(x, 0, z);
    shadow(1.1);
    at(x, 0, z, c.st * 0.12, 1, mine ? c.st * -0.05 : 0);
    B(0, 0.42, 0, 2.1, 0.4, 1.3, col);
    B(-0.2, 0.78, 0, 1, 0.36, 1.06, col);
    B(-0.72, 0.8, 0, 0.05, 0.26, 0.9, '#241a28');
    B(-1.02, 0.86, 0, 0.3, 0.07, 1.3, '#241a28');
    for (const b of [-0.45, 0.45]) B(-1.07, 0.45, b, 0.06, 0.14, 0.26, '#ff3b2f', 0.8);
    for (const a of [-0.68, 0.68]) for (const b of [-0.68, 0.68]) B(a, 0.25, b, 0.5, 0.48, 0.22, '#241a28');
    if (c.tb > 0) for (const b of [-0.3, 0.3]) B(-1.35 - rnd(0.2), 0.4, b, 0.4 + rnd(0.4), 0.16, 0.16, '#7ff0ff', 1);
  }
  function deco(g, kind, x, z, n) {
    const { at, B, C } = g;
    at(x, 0, z, n);
    if (kind === 'palm') {
      C(0, 1, 0, 0.28, 2, 0.28, '#8a5a34');
      for (let i = 0; i < 4; i++)
        B(
          Math.cos(i * 1.57) * 0.6,
          2.05,
          Math.sin(i * 1.57) * 0.6,
          i % 2 ? 0.4 : 1.3,
          0.1,
          i % 2 ? 1.3 : 0.4,
          '#3f9a4c',
        );
    } else if (kind === 'pine') {
      C(0, 0.3, 0, 0.3, 0.6, 0.3, '#6b4428');
      C(0, 1.3, 0, 1.6, 1.5, 1.6, '#2f6b3f', 0, 0.15);
      C(0, 2.2, 0, 1.1, 1.2, 1.1, '#3a7d48', 0, 0.1);
    } else {
      C(0, 0.9, 0, 0.42, 1.8, 0.42, '#3f7d4a');
      B(0, 1.05, 0.45, 0.24, 0.24, 0.6, '#3f7d4a');
      B(0, 1.4, 0.68, 0.24, 0.8, 0.24, '#3f7d4a');
    }
  }
  function build(g) {
    const { at, B, C } = g,
      me = ME,
      l = S.l,
      X0 = ox + AHEAD,
      first = Math.floor((me.s - 9) / STEP);
    for (let n = first; n * STEP < me.s + VIEW; n++) {
      const s = n * STEP + STEP / 2,
        d = s - me.s,
        z = side(d),
        yaw = Math.atan2(side(d + 2) - side(d - 2), d > 2 ? 4 : d + 2 || 1),
        odd = n & 1;
      at(X0 + d, 0, z, yaw);
      B(0, 0.01, 0, STEP + 0.25, 0.02, RW * 2, odd ? '#5b5963' : '#57555f', 0.3);
      for (const k of [-1, 1]) B(0, 0.03, k * (RW + 0.22), STEP, 0.05, 0.44, odd ? '#e8412c' : '#fff4dc', 0.4);
      if (odd) for (const k of [-1, 1]) B(0, 0.035, (k * RW) / 3, STEP * 0.7, 0.02, 0.12, '#fff4dc', 0.6);
      if (d > -6 && !(n % 2) && n > 0) {
        const k = rh(n, 5) < 0.5 ? -1 : 1;
        deco(g, l.deco, X0 + d, z + k * (RW + 2.2 + rh(n, 2) * 5), n);
        if (rh(n, 7) < 0.4) deco(g, l.deco, X0 + d, z - k * (RW + 7 + rh(n, 3) * 9), n * 3);
      }
      /* placas nas curvas, do lado de fora, apontando para onde vira */
      const cv = curve(s);
      if (Math.abs(cv) > 0.55 && !(n % 4)) {
        const k = cv > 0 ? -1 : 1;
        at(X0 + d, 0, z + k * (RW + 1.4));
        B(0, 0.45, 0, 0.1, 0.9, 0.1, '#241a28');
        B(0, 1.2, 0, 0.1, 0.8, 1.2, '#f2b632', 0.5);
        for (const u of [-1, 1]) B(-0.07, 1.2 + u * 0.16, -k * 0.12, 0.04, 0.14, 0.5, '#241a28', 0, 1, 1, u * k * 0.6);
      }
    }
    /* largada e chegada quadriculadas */
    for (const s of [0, S.len]) {
      const d = s - me.s + (s ? 0 : 27);
      if (d < -8 || d > VIEW) continue;
      at(X0 + d, 0, side(d));
      for (let i = 0; i < 12; i++)
        for (let j = 0; j < 2; j++)
          B(j * 0.7, 0.06, -RW + (i + 0.5) * (RW / 6), 0.7, 0.02, RW / 6, (i + j) % 2 ? '#241a28' : '#fff4dc', 0.6);
      for (const k of [-1, 1]) C(0, 1.8, k * (RW + 0.7), 0.3, 3.6, 0.3, '#241a28');
      B(0, 3.8, 0, 0.3, 0.7, RW * 2 + 1.7, s ? '#e8412c' : '#35c4b5');
    }
    for (let n = 0; n < S.items.length; n++) {
      const o = S.items[n],
        d = o.s - me.s;
      if (d < -5 || d > VIEW - 2 || me.got.has(n)) continue;
      const x = X0 + d,
        z = side(d) + o.x,
        t = S.time * 3 + n;
      if (o.k === 'coin') {
        at(x, 0, z, t);
        C(0, 0.75, 0, 0.7, 0.12, 0.7, '#ffd84a', 0.5, 1, 1, Math.PI / 2);
      } else if (o.k === 'turbo') {
        at(x, 0, z, t * 0.5);
        C(0, 0.8, 0, 0.55, 0.9, 0.55, '#35c4b5', 0.3);
        C(0, 1.34, 0, 0.24, 0.18, 0.24, '#fff4dc', 0.4);
        B(0, 0.8, 0, 0.62, 0.18, 0.62, '#7ff0ff', 1);
      } else {
        at(x, 0, z, t * 0.5);
        B(0, 0.75, 0, 0.5, 0.95, 0.8, '#e8412c', 0.3);
        B(0, 1.32, -0.18, 0.18, 0.2, 0.22, '#241a28');
        B(0, 0.75, 0, 0.54, 0.16, 0.84, '#fff4dc', 0.5);
      }
    }
    for (const c of S.cars) {
      const d = c.s - me.s;
      if (c === me || d < -4 || d > VIEW - 2) continue;
      car(g, c, X0 + d, side(d) + c.x);
    }
    car(g, me, X0, me.x, true);
    /* horizonte: morros que escorregam com as curvas, e o sol */
    const turn = clamp(BEND[BEND.length - 1] * 0.25, -9, 9);
    for (let i = -6; i <= 6; i++) {
      at(ox + 39, 0, i * 6.5 - turn);
      C(0, 0, 0, 9 + rh(i, S.q) * 4, 3 + rh(i, 3) * 5, 2, l.hill, 0.45, 0.15);
    }
    at(ox + 39.4, 0, 9 - turn);
    C(0, 7, 0, 3.6, 0.1, 3.6, l.sun, 1, 1, 3, Math.PI / 2);
  }

  /* ---------- desenho ---------- */
  function shot(c, r, demo) {
    ME = c;
    ox = c.s % 2; /* o chão quadriculado repete a cada 2 m: a câmera anda só esse pedaço */
    bend(c.s);
    GX.dynamic(build);
    const as = r[2] / r[3],
      ty = as > 1 ? 0.56 : clamp(0.56 / as, 0.56, 0.9);
    GX.shot(
      {
        x: ox,
        y: c.x * 0.85,
        eye: demo ? 3.2 : 2.5,
        a: 0,
        p: demo ? 0.22 : 0.17,
        L: ty * as,
        ty,
        li: 13,
        r: 0,
      },
      r,
      THEME[S.q],
      { fg: 0.02, fd: [95, 95], sz: [1, 1] },
    );
  }
  function scene2(r) {
    shot(S.cars[5], r, true);
  }
  function draw() {
    if (!GX.ok) return;
    GX.begin(Q);
    if (S.demo) {
      scene2([0, 0, W, H]);
      X.setTransform(1, 0, 0, 1, 0, 0);
      X.clearRect(0, 0, cvs.width, cvs.height);
      return;
    }
    const rs = rects(S.hum.length);
    S.hum.forEach((c, i) => {
      c.rc = c.h.rc = rs[i];
      shot(c, rs[i]);
    });
    X.setTransform(DPR, 0, 0, DPR, 0, 0);
    X.clearRect(0, 0, W, H);
    if (state === 'res') return;
    for (const c of S.hum) {
      X.save();
      X.beginPath();
      X.rect(...c.rc);
      X.clip();
      hud(c);
      X.restore();
    }
    for (let i = S.hum.length; i < rs.length; i++) {
      const r = rs[i],
        s = clamp(Math.min(r[3] / 13, r[2] / 14), 11, 28);
      X.fillStyle = '#2b1720';
      X.fillRect(...r);
      txt('Classificação', r[0] + r[2] / 2, r[1] + s * 1.8, s * 1.1, '#ffeecb', 'center', 1);
      for (const c of S.cars)
        txt(
          c.place + 'º ' + NOME[c.c] + (c.h ? ' ◀' : ''),
          r[0] + r[2] / 2,
          r[1] + s * (2.4 + c.place),
          s * 0.85,
          COR[c.c],
          'center',
        );
    }
    if (rs.length > 1) {
      X.fillStyle = '#160a10';
      for (const r of rs) {
        X.fillRect(r[0] - 1.5, r[1], 3, r[3]);
        X.fillRect(r[0], r[1] - 1.5, r[2], 3);
      }
    }
  }
  function hud(c) {
    const [x, y, w, h] = c.rc,
      u = clamp(Math.min(w, h * 1.3) / 30, 10, 24),
      td = c.h.dev[0] === 't',
      top = y + (y < 4 ? env.t : 0),
      bottom = y + h - (y + h > H - 4 ? env.b : 0),
      cx = x + w / 2;
    X.fillStyle = 'rgba(22,10,16,.82)';
    X.fillRect(x + 6, top + 6, u * 5.4, u * 3.7);
    txt(c.place + 'º', x + u * 0.8, top + u * 2.2 + 4, u * 2, '#ffd84a', 'left', true);
    txt('de ' + CARS, x + u * 3.6, top + u * 2.2 + 4, u * 0.85);
    txt(NOME[c.c], x + u * 0.8, top + u * 3.3 + 4, u * 0.9, COR[c.c], 'left', false, u * 4.6);
    /* caminho percorrido, com todos os carros */
    const bw = Math.min(w * 0.4, u * 14),
      bx = x + w - bw - (td ? u * 4 : 12);
    X.fillStyle = 'rgba(22,10,16,.82)';
    X.fillRect(bx - 4, top + 10, bw + 8, u * 0.5 + 4);
    for (const o of S.cars) {
      X.fillStyle = COR[o.c];
      const s = o === c ? u * 0.9 : u * 0.45;
      X.fillRect(bx + bw * clamp(o.s / S.len, 0, 1) - s / 2, top + 12 + u * 0.25 - s / 2, s, s);
    }
    txt(c.coins + ' moedas', x + w - (td ? u * 4 : 12), top + u * 2.6, u, '#ffd84a', 'right');
    const lg = c.h.dev[0] === 'g' ? legend(PAD, cx, bottom - 4, clamp(u * 0.72, 10, 18), w - 16) : 0;
    /* velocidade, gasolina e turbos */
    const py = td ? top + u * 5 : bottom - lg - u * 3.6;
    X.fillStyle = 'rgba(22,10,16,.82)';
    X.fillRect(x + 6, py, u * 8.4, u * 3.2);
    txt(Math.round(c.v * 7) + ' km/h', x + u * 0.8, py + u * 1.25, u * 1.2);
    txt('Gas.', x + u * 0.8, py + u * 2.5, u * 0.8);
    X.fillStyle = '#4a2a34';
    X.fillRect(x + u * 2.7, py + u * 1.9, u * 5.4, u * 0.6);
    X.fillStyle = c.fuel > 25 ? '#57e0b0' : '#ff5b45';
    X.fillRect(x + u * 2.7, py + u * 1.9, (u * 5.4 * c.fuel) / 100, u * 0.6);
    for (let i = 0; i < 3; i++)
      txt('»', x + u * (6 + i * 0.75), py + u * 1.3, u * 1.5, i < c.turbo ? '#7ff0ff' : '#4a2a34');
    if (c.fuel <= 0) txt('Sem gasolina!', cx, y + h * 0.3, u * 1.5, '#ff5b45', 'center', 1);
    if (c.msgT > 0) txt(c.msg, cx, y + h * 0.4, u * 1.4, '#ffeecb', 'center', 1, w * 0.9);
    if (c.h.lost) txt('Controle desconectado', cx, y + h * 0.5, u * 1.2, '#ff5b45', 'center');
    if (S.ph === 'ko') {
      txt(S.l.n, cx, y + h * 0.24, u * 1.8, '#ffeecb', 'center', 1, w * 0.9);
      txt(S.l.tip, cx, y + h * 0.24 + u * 1.6, u, '#ffd84a', 'center', false, w * 0.94);
      if (S.pt < 3) txt(Math.ceil(S.pt), cx, y + h * 0.55, u * 4, '#ffeecb', 'center', 1);
    }
    if (td) {
      const b = btns(c.h),
        ci = (q, a, s, k) => {
          X.beginPath();
          X.arc(q[0], q[1], q[2], 0, TAU);
          X.fillStyle = a;
          X.fill();
          X.lineWidth = 3;
          X.strokeStyle = COR[c.c];
          X.stroke();
          txt(s, q[0], q[1] + q[2] * k * 0.35, q[2] * k, '#ffeecb', 'center');
        };
      ci(b.fire, 'rgba(15,111,107,.85)', 'Turbo', 0.52);
      ci(b.sw, 'rgba(200,50,36,.85)', 'Freio', 0.56);
      if (x + w >= W - 1 && y < 1) ci(b.pause, 'rgba(22,10,16,.75)', 'II', 1);
      let st = b.stick,
        k = 0;
      for (const q of touches.values())
        if (q.p === c.h && q.m === 'mv') {
          st = [q.x0, q.y0, st[2]];
          k = clamp((q.x - q.x0) / st[2], -1, 1);
        }
      X.beginPath();
      X.arc(st[0], st[1], st[2], 0, TAU);
      X.fillStyle = 'rgba(22,10,16,.35)';
      X.fill();
      X.stroke();
      X.beginPath();
      X.arc(st[0] + k * st[2], st[1], st[2] * 0.45, 0, TAU);
      X.fillStyle = 'rgba(255,238,203,.7)';
      X.fill();
    }
  }

  /* ---------- fluxo ---------- */
  function enter(q) {
    for (const l of lobby) l.pts = 0;
    const r = rects(lobby.length);
    lobby.forEach((l, i) => (l.rc = r[i]));
    touches.clear();
    setup(q, lobby, false);
    state = 'play';
    step = 0;
    show(null);
  }
  function begin(q) {
    enter(locked(q) ? 0 : q);
  }
  function over() {
    state = 'res';
    resT = performance.now();
    const la = S.q === L.length - 1,
      R = [...S.hum].sort((a, b) => a.place - b.place),
      p = R[0].place,
      s = !R[0].end ? 0 : p === 1 ? 3 : p <= 3 ? 2 : p <= 5 ? 1 : 0;
    best[S.q] = Math.max(best[S.q], s);
    save();
    S.nx = best[S.q] && !la ? S.q + 1 : s ? -1 : S.q;
    $('rt').textContent = p === 1 ? 'Deu ' + NOME[R[0].c] + '!' : s ? 'Boa corrida' : 'O computador levou';
    $('rs').textContent =
      '★★★'.slice(0, s) +
      '☆☆☆'.slice(0, 3 - s) +
      '  ' +
      S.l.n +
      (s ? '' : '. Cheguem entre os 5 primeiros para liberar a próxima.');
    for (const c of R) c.h.pts = c.coins;
    rank(
      R.map((c) => c.h),
      (h) => S.hum.find((c) => c.h === h).place + 'º na corrida, moedas:',
    );
    $('next').textContent = S.nx < 0 ? 'Voltar ao início' : S.nx === S.q ? 'Tentar de novo' : 'Próxima: ' + L[S.nx].n;
    $('redo').hidden = S.nx === S.q;
    show('res');
  }
  function next() {
    if (S.nx < 0) {
      level = 0;
      home();
    } else {
      level = S.nx;
      enter(level);
    }
  }
  return {
    L,
    best,
    locked,
    tick,
    draw,
    begin,
    next,
    retry() {
      enter(S.q);
    },
    scene: scene2,
    view() {},
    demo(q) {
      setup(q, [], true);
    },
    setup,
    get hum() {
      return S ? S.hum.map((c) => c.h) : [];
    },
    get S() {
      return S;
    },
  };
})();
