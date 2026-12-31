'use strict';
/* Todos no Volante — um carro só, cooperativo, de 1 a 8 pessoas: cada uma cuida de uma parte dos comandos.
   Usa de game.js: entrada (read), som, texto (txt), botões (glyph, legend), telas. Usa de gl.js: as peças 3D. */
const CR = (() => {
  const hyp = Math.hypot;

  /* ---------- funções do carro ---------- */
  /* gp: botões do controle; k1 e k2: teclas; tag: o que mostrar para quem joga no teclado */
  const FN = {
    E: { n: 'Esquerda', i: '◀', gp: ['◀', 'LB'], k1: 'KeyA', k2: 'ArrowLeft', tag: ['A', '←'] },
    D: { n: 'Direita', i: '▶', gp: ['▶', 'RB'], k1: 'KeyD', k2: 'ArrowRight', tag: ['D', '→'] },
    F: { n: 'Acelerador', i: '▲', gp: ['A', 'RT'], k1: 'KeyW', k2: 'ArrowUp', tag: ['W', '↑'] },
    B: { n: 'Freio', i: '■', gp: ['X', 'LT'], k1: 'KeyS', k2: 'ArrowDown', tag: ['S', '↓'] },
    H: { n: 'Buzina', i: '♪', gp: ['Y'], k1: 'KeyE', k2: 'Period', tag: ['E', '.'] },
    T: { n: 'Turbo', i: '»', gp: ['B'], k1: 'KeyF', k2: 'ShiftRight', tag: ['F', 'Shift'] },
    R: { n: 'Ré', i: '▼', gp: ['▼'], k1: 'KeyX', k2: 'Comma', tag: ['X', ','] },
    M: { n: 'Freio de mão', i: 'P', gp: ['▲'], k1: 'KeyQ', k2: 'Slash', tag: ['Q', ';'] },
  };
  /* quem faz o quê, pela quantidade de pessoas. Até 6, a ré fica no freio (segurar com o carro parado) */
  const SPLIT = [
    ['EDFBHT'],
    ['EBH', 'DFT'],
    ['EH', 'DT', 'FB'],
    ['EH', 'DT', 'F', 'B'],
    ['E', 'D', 'F', 'B', 'HT'],
    ['E', 'D', 'F', 'B', 'H', 'T'],
    ['E', 'D', 'F', 'B', 'H', 'T', 'R'],
    ['E', 'D', 'F', 'B', 'H', 'T', 'R', 'M'],
  ];
  const roles = (n, rot) => {
    const s = SPLIT[clamp(n, 1, 8) - 1];
    return Array.from({ length: n }, (_, i) => [...s[(i + rot) % s.length]]);
  };

  /* ---------- fases ----------
     p: pontos do caminho; w: meia largura da rua; o: obstáculos [tipo, distância no caminho, lado de -1 a 1] */
  const L = [
    {
      n: 'Bairro',
      tip: 'Combinem antes de sair! Desviem dos cones. A vaca só sai com buzina.',
      w: 3.6,
      p: [
        [0, 0],
        [30, 0],
        [30, 24],
        [58, 24],
        [58, 0],
        [82, 0],
      ],
      o: [
        ['cone', 14, -0.4],
        ['cone', 21, 0.45],
        ['cone', 44, 0],
        ['cow', 68, 0],
        ['cone', 94, -0.5],
        ['cone', 100, 0.5],
        ['block', 118, -0.55],
      ],
    },
    {
      n: 'Obra',
      tip: 'Barreiras, lama e um buraco: liguem o turbo antes de chegar na rampa.',
      w: 3.4,
      p: [
        [0, 0],
        [26, 0],
        [40, 14],
        [40, 36],
        [78, 36],
        [78, 10],
        [100, 10],
      ],
      o: [
        ['block', 14, 0.5],
        ['block', 22, -0.5],
        ['mud', 36, 0],
        ['cow', 56, 0],
        ['gap', 86, 0],
        ['block', 108, 0.55],
        ['block', 118, -0.55],
        ['cone', 134, 0],
        ['cow', 148, 0.2],
      ],
    },
    {
      n: 'Ponte',
      tip: 'Cancelas abrem e fecham, caminhões atravessam. Quem freia manda!',
      w: 3.2,
      p: [
        [0, 0],
        [34, 0],
        [34, 30],
        [4, 30],
        [4, 56],
        [50, 56],
        [66, 40],
        [96, 40],
      ],
      o: [
        ['gate', 18, 0],
        ['truck', 46, 0],
        ['cone', 56, 0.5],
        ['gap', 80, 0],
        ['cow', 104, 0],
        ['mud', 118, 0],
        ['gate', 140, 0],
        ['truck', 160, 0],
        ['gap', 196, 0],
        ['block', 212, 0.5],
      ],
    },
  ];
  const THEME = [
    { fog: [168, 208, 224], col: pal(...Array(6).fill('#ffffff'), '#8fb873', '#7aa862') },
    { fog: [214, 196, 168], col: pal(...Array(6).fill('#ffffff'), '#c2a577', '#b0905f') },
    { fog: [238, 190, 150], col: pal(...Array(6).fill('#ffffff'), '#4f9fc4', '#468fb8') },
  ];
  const GAP = 3.2,
    JUMP = 10,
    CAR = 0.75;

  let S = null,
    rot = 0,
    best = [0, 0, 0];
  try {
    const v = JSON.parse(localStorage.getItem('volante-estrelas'));
    if (Array.isArray(v)) best = best.map((_, i) => clamp(v[i] | 0, 0, 3));
  } catch (e) {}
  const save = () => {
    try {
      localStorage.setItem('volante-estrelas', JSON.stringify(best));
    } catch (e) {}
  };
  const locked = (i) => i > 0 && !best[i - 1];
  const snd = (n, b) => {
    if (!S.demo) play(n, undefined, undefined, b);
  };

  /* ---------- caminho ---------- */
  function track(p) {
    const g = [];
    let len = 0;
    for (let i = 1; i < p.length; i++) {
      const [ax, ay] = p[i - 1],
        [bx, by] = p[i],
        l = hyp(bx - ax, by - ay);
      g.push({ ax, ay, dx: (bx - ax) / l, dy: (by - ay) / l, l, s: len, h: Math.atan2(by - ay, bx - ax) });
      len += l;
    }
    return { g, len };
  }
  /* ponto a uma distância s do começo, deslocado para o lado */
  function at_(s, side = 0) {
    const g = S.g.find((q) => s <= q.s + q.l) || S.g[S.g.length - 1],
      u = s - g.s;
    return { x: g.ax + g.dx * u - g.dy * side, y: g.ay + g.dy * u + g.dx * side, h: g.h };
  }
  /* trecho mais próximo, procurando só em volta do atual para não cortar caminho */
  const NEAR = { i: 0, s: 0, l: 0, d: 0, x: 0, y: 0 };
  function near(x, y, from) {
    NEAR.d = 1e9;
    for (let i = Math.max(0, from - 1); i < Math.min(S.g.length, from + 3); i++) {
      const g = S.g[i],
        u = clamp((x - g.ax) * g.dx + (y - g.ay) * g.dy, 0, g.l),
        px = g.ax + g.dx * u,
        py = g.ay + g.dy * u,
        d = hyp(x - px, y - py);
      if (d < NEAR.d) {
        NEAR.i = i;
        NEAR.d = d;
        NEAR.s = g.s + u;
        NEAR.x = px;
        NEAR.y = py;
      }
    }
    return NEAR;
  }

  /* ---------- montagem ---------- */
  function setup(q, list, demo) {
    const l = L[q],
      t = track(l.p),
      n = demo ? 1 : list.length,
      set = roles(n, rot);
    S = {
      q,
      l,
      demo,
      n,
      g: t.g,
      len: t.len,
      time: 0,
      t: 0,
      pen: 0,
      hits: 0,
      ph: 'ko',
      pt: demo ? 0.05 : 5,
      msg: '',
      msgT: 0,
      horn: 0,
      pts: 0,
      pa: [],
      hum: demo
        ? []
        : list.map((h, i) => ({
            h,
            set: set[i],
            /* o que o botão principal (A, espaço, Enter) faz: só vale para quem tem uma função */
            solo: set[i].length === 1,
            on: {},
          })),
      car: null,
      ob: [],
    };
    /* limites de tempo em segundos, com folga para grupos grandes */
    const k = [1, 1.05, 1.1, 1.2, 1.25, 1.3, 1.35, 1.4][clamp(n, 1, 8) - 1];
    S.par = [Math.round((t.len / 2.2 + 20) * k), Math.round((t.len / 3.4 + 8) * k), Math.round((t.len / 4.6 + 6) * k)];
    S.ob = l.o.map(([k, s, side], i) => {
      const p = at_(s, side * l.w);
      return { k, s, side, x: p.x, y: p.y, h: p.h, gone: false, t: i * 1.7, hit: 0 };
    });
    reset(0);
    touches.clear();
    GX.scene(scene);
  }
  function reset(s) {
    const p = at_(s);
    S.car = { x: p.x, y: p.y, a: p.h, cam: p.h, v: 0, z: 0, vz: 0, st: 0, seg: 0, s, tb: 0, cd: 0, bump: 0 };
    S.car.seg = Math.max(
      0,
      S.g.findIndex((g) => s <= g.s + g.l),
    );
  }

  /* ---------- entrada ---------- */
  const touches = new Map();
  const CMD = { E: false, D: false, F: false, B: false, H: false, T: false, R: false, M: false };
  function pressed(p, k, i) {
    const d = p.h.dev;
    if (d[0] === 't') {
      for (const t of touches.values()) if (t.p === p && t.k === k) return true;
      return false;
    }
    if (d === 'kb1' || d === 'kb2') {
      const f = FN[k];
      return !!(K[d === 'kb1' ? f.k1 : f.k2] || (p.solo && K[d === 'kb1' ? 'Space' : 'Enter']));
    }
    if (p.solo && i.a) return true;
    switch (k) {
      case 'E':
        return !!(i.l || i.lb);
      case 'D':
        return !!(i.r || i.rb);
      case 'F':
        return !!(i.a || i.rt);
      case 'B':
        return !!(i.x || i.lt);
      case 'H':
        return !!i.y;
      case 'T':
        return !!i.b;
      case 'R':
        return !!i.d;
      default:
        return !!i.u;
    }
  }
  function controls() {
    for (const k in CMD) CMD[k] = false;
    for (const p of S.hum) {
      const i = read(p.h.dev);
      p.h.lost = i.lost;
      if (i.e && i.e.start) return false;
      for (const k of p.set) {
        const v = pressed(p, k, i);
        p.on[k] = v;
        if (v) CMD[k] = true;
      }
    }
    return true;
  }
  /* toque: botões grandes nos cantos, um canto por pessoa. Sozinho, direção à esquerda e pedais à direita */
  function buttons() {
    const t = S.hum.filter((p) => p.h.dev[0] === 't'),
      r = clamp(Math.min(W, H) * 0.075, 28, 52),
      out = [];
    t.forEach((p, i) => {
      const solo = t.length === 1;
      p.set.forEach((k, j) => {
        let col = j,
          row = 0,
          right = i % 2 === 1;
        if (solo) {
          right = !'EDH'.includes(k);
          col = { E: 0, D: 1, H: 0, F: 0, B: 1, T: 0, R: 0, M: 1 }[k];
          row = 'HT'.includes(k) ? 1 : 0;
        }
        const big = p.set.length === 1 ? 1.4 : 1,
          m = r * big + 12,
          x = m + col * (r * 2 + 10),
          y = m + row * (r * 2 + 10);
        out.push({ p, k, r: r * big, x: right ? W - x : x, y: i < 2 ? H - env.b - y : env.t + y + 60 });
      });
    });
    return out;
  }
  const pauseBtn = () => [W - 30, env.t + 30, 24];
  const hitBtn = (e) =>
    buttons().find((b) => b.p.h.dev[0] === 't' && hyp(e.clientX - b.x, e.clientY - b.y) < b.r * 1.25);
  cvs.addEventListener('pointerdown', (e) => {
    if (MODE !== 'car' || state !== 'play' || !S || !S.hum.some((p) => p.h.dev[0] === 't')) return;
    const q = pauseBtn();
    if (hyp(e.clientX - q[0], e.clientY - q[1]) < q[2] * 1.4) {
      pause();
      return;
    }
    const b = hitBtn(e);
    touches.set(e.pointerId, { p: b && b.p, k: b && b.k });
    try {
      cvs.setPointerCapture(e.pointerId);
    } catch (_) {}
  });
  /* o dedo pode deslizar de um botão para outro */
  cvs.addEventListener('pointermove', (e) => {
    const t = touches.get(e.pointerId);
    if (!t) return;
    const b = hitBtn(e);
    t.p = b && b.p;
    t.k = b && b.k;
  });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, (e) => touches.delete(e.pointerId));

  /* ---------- simulação ---------- */
  function say(m, t = 1.8) {
    S.msg = m;
    S.msgT = t;
  }
  function spark(x, y, z, c, n = 8) {
    for (let i = 0; i < n && S.pa.length < 60; i++)
      S.pa.push({
        x,
        y,
        z,
        vx: rnd(-2, 2),
        vy: rnd(-2, 2),
        vz: rnd(1, 3),
        l: rnd(0.3, 0.7),
        c,
        s: 0.1,
      });
  }
  function penalty(sec, m) {
    S.pen += sec;
    S.hits++;
    say(m + '  +' + sec + 's', 1.2);
    snd('batida');
  }
  /* piloto automático: cartão do hub e testes */
  function bot() {
    const c = S.car,
      o = S.ob.find((o) => !o.gone && o.s > c.s - 2 && o.s < c.s + 12),
      n = near(c.x, c.y, c.seg),
      s = n.s;
    let side = 0,
      v = 7;
    if (o && (o.k === 'cone' || o.k === 'block')) side = -Math.sign(o.side || 1) * S.l.w * 0.45;
    if (o && o.k === 'gate' && closed(o, 1) && o.s - s > 2 && o.s - s < 8) v = 0;
    if (o && o.k === 'truck' && o.s - s < 9 && Math.abs(truckSide(o, 0.6)) < 0.5 && o.s > s + 3) v = 0;
    const gap = S.ob.find((o) => o.k === 'gap' && o.s > s - 1 && o.s < s + 16),
      t = at_(Math.min(S.len, s + 3.5), side),
      d = angd(Math.atan2(t.y - c.y, t.x - c.x) - c.a);
    CMD.E = d < -0.08;
    CMD.D = d > 0.08;
    if (gap) v = 14;
    else if (Math.abs(d) > 0.5) v = 4;
    CMD.F = c.v < v;
    CMD.B = c.v > v + 1.5 || (v === 0 && c.v > 0.3);
    CMD.T = !!gap;
    CMD.H = !!(o && o.k === 'cow');
    CMD.R = CMD.M = false;
  }
  const closed = (o, ahead = 0) => (S.time + ahead + o.t) % 7 < 3;
  const truckSide = (o, ahead = 0) => Math.sin((S.time + ahead) * 0.9 + o.t);

  function drive(dt) {
    const c = S.car,
      mud = S.ob.some((o) => o.k === 'mud' && hyp(c.x - o.x, c.y - o.y) < 2.8),
      air = c.z > 0;
    c.cd -= dt;
    c.tb -= dt;
    c.bump -= dt;
    if (CMD.T && c.cd <= 0) {
      c.tb = 1.4;
      c.cd = 3;
      snd('chute2');
    }
    if (CMD.H && S.horn <= 0) {
      S.horn = 0.7;
      snd('buzina');
      for (const o of S.ob)
        if (o.k === 'cow' && !o.gone && hyp(c.x - o.x, c.y - o.y) < 14) {
          o.gone = true;
          o.hit = 0;
          say('A vaca saiu da frente');
        }
    }
    const max = (c.tb > 0 ? 14 : 8) * (mud && c.tb <= 0 ? 0.4 : 1),
      reverse = CMD.R || (S.n < 7 && CMD.B && c.v <= 0.05);
    if (!air) {
      if (CMD.F) c.v += (c.tb > 0 ? 11 : 5) * dt;
      else if (c.tb > 0) c.v += 8 * dt;
      if (reverse) c.v -= 4 * dt;
      else if (CMD.B) c.v = Math.max(0, c.v - 13 * dt);
      if (CMD.M) c.v *= Math.max(0, 1 - 3 * dt);
      if (!CMD.F && !reverse) c.v *= Math.max(0, 1 - 0.5 * dt);
    }
    c.v = clamp(c.v, -3, Math.max(max, c.v - 14 * dt));
    c.st += ((CMD.D ? 1 : 0) - (CMD.E ? 1 : 0) - c.st) * Math.min(1, dt * 8);
    if (!air) c.a = angd(c.a + c.st * (CMD.M ? 2.7 : 1.8) * clamp(c.v / 3.5, -1, 1) * dt);
    c.x += Math.cos(c.a) * c.v * dt;
    c.y += Math.sin(c.a) * c.v * dt;
    c.cam = angd(c.cam + angd(c.a - c.cam) * (1 - Math.exp(-dt * 4)));
    if (air || c.vz > 0) {
      c.vz -= 14 * dt;
      c.z = Math.max(0, c.z + c.vz * dt);
      if (c.z === 0) {
        c.vz = 0;
        snd('parede');
      }
    }
    const n = near(c.x, c.y, c.seg),
      room = S.l.w - 0.7;
    c.seg = n.i;
    c.s = n.s;
    if (n.d > room) {
      c.x = n.x + ((c.x - n.x) / n.d) * room;
      c.y = n.y + ((c.y - n.y) / n.d) * room;
      if (Math.abs(c.v) > 3 && c.bump <= 0) {
        penalty(2, 'Na calçada!');
        spark(c.x, c.y, 0.4, '#ffd84a');
        c.bump = 1;
      }
      c.v *= Math.max(0, 1 - 4 * dt);
    }
  }
  /* empurra o carro para fora de um círculo; devolve se encostou */
  function push(x, y, r) {
    const c = S.car;
    let hit = false;
    for (let u = -CAR; u <= CAR; u += CAR * 2) {
      const dx = c.x + Math.cos(c.a) * u - x,
        dy = c.y + Math.sin(c.a) * u - y,
        d = hyp(dx, dy);
      if (d > 0 && d < r + 0.6) {
        c.x += (dx / d) * (r + 0.6 - d);
        c.y += (dy / d) * (r + 0.6 - d);
        hit = true;
      }
    }
    return hit;
  }
  function crash(sec, m) {
    const c = S.car;
    if (c.bump <= 0 && Math.abs(c.v) > 1) {
      penalty(sec, m);
      spark(c.x, c.y, 0.6, '#ffd84a');
      c.bump = 1;
      c.v *= -0.3;
    } else c.v *= 0.5;
  }
  function obstacles(dt) {
    const c = S.car;
    for (const o of S.ob) {
      if (o.k === 'cow' && o.gone) {
        o.hit = Math.min(1, o.hit + dt * 1.6);
        continue;
      }
      if (o.gone || Math.abs(o.s - c.s) > 8) continue;
      if (o.k === 'cone') {
        if (push(o.x, o.y, 0.25)) {
          o.gone = true;
          penalty(2, 'Cone!');
          spark(o.x, o.y, 0.5, '#ff8a3b');
        }
      } else if (o.k === 'block') {
        if (push(o.x, o.y, 0.85)) crash(3, 'Barreira!');
      } else if (o.k === 'cow') {
        if (push(o.x, o.y, 0.9)) crash(3, 'Muuu!');
      } else if (o.k === 'truck') {
        const p = at_(o.s, truckSide(o) * (S.l.w - 1));
        o.x = p.x;
        o.y = p.y;
        if (push(p.x, p.y, 1.1)) crash(4, 'Caminhão!');
      } else if (o.k === 'gate') {
        const g = c.s - o.s;
        if (closed(o) && g > -1.6 && g < 0.6) {
          const p = at_(o.s - 1.6);
          if (Math.abs(c.v) > 1) crash(3, 'Cancela!');
          c.x += Math.cos(p.h) * (-1.6 - g);
          c.y += Math.sin(p.h) * (-1.6 - g);
          c.v = Math.min(c.v, 0);
        }
      } else if (o.k === 'gap') {
        const g = c.s - o.s;
        /* a rampa lança quem chega rápido; devagar, o carro cai no buraco */
        if (g > -GAP / 2 - 1 && g < -GAP / 2 && c.v >= JUMP && c.z === 0) {
          c.vz = 4.6;
          c.z = 0.01;
          snd('desliza');
          say('Voando!', 0.8);
        } else if (Math.abs(g) < GAP / 2 - 0.3 && c.z === 0) {
          penalty(5, 'Caiu no buraco! Peguem embalo');
          reset(Math.max(0, o.s - 16));
          return;
        }
      }
    }
  }
  function tick(dt) {
    S.time += dt;
    S.msgT -= dt;
    S.horn -= dt;
    if (!S.demo && !controls()) {
      pause();
      return;
    }
    for (const a of S.pa) {
      a.l -= dt;
      a.vz -= 6 * dt;
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.z = Math.max(0.02, a.z + a.vz * dt);
    }
    S.pa = S.pa.filter((a) => a.l > 0);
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
      S.car.v *= Math.max(0, 1 - 3 * dt);
      if (S.pt <= 0) over();
      return;
    }
    S.t += dt;
    if (S.demo) bot();
    drive(dt);
    obstacles(dt);
    if (S.car.s >= S.len - 1.5) {
      if (S.demo) reset(0);
      else finishLine(true);
    } else if (!S.demo && S.t + S.pen >= S.par[0]) finishLine(false);
  }
  function finishLine(arrived) {
    S.ph = 'fim';
    S.pt = 2;
    S.arrived = arrived;
    S.pts = arrived ? S.par.filter((p) => S.t + S.pen <= p).length : 0;
    say(arrived ? 'Chegaram!' : 'Acabou o tempo', 3);
    snd(arrived ? 'win' : 'no');
  }

  /* ---------- cena fixa: rua, faixas, chegada, árvores ---------- */
  function scene(g) {
    const { at, B, C } = g,
      w = S.l.w;
    for (const s of S.g) {
      at(s.ax + (s.dx * s.l) / 2, 0, s.ay + (s.dy * s.l) / 2, s.h);
      B(0, 0.02 + (s.s % 7) * 0.0004, 0, s.l, 0.04, w * 2, '#5b5963');
      for (const side of [-1, 1]) B(0, 0.05, side * (w - 0.12), s.l - w, 0.05, 0.14, '#f4ecd8', 0.4);
      for (let u = -s.l / 2 + 2; u < s.l / 2 - 1; u += 3) B(u, 0.05, 0, 1.3, 0.04, 0.14, '#f2b632', 0.4);
    }
    /* as curvas ficam redondas */
    for (let i = 1; i < S.g.length; i++) {
      at(S.g[i].ax, 0, S.g[i].ay);
      C(0, 0.012 + i * 0.001, 0, w * 2, 0.03, w * 2, '#5b5963');
    }
    /* um pedaço de rua antes da largada e depois da chegada */
    for (const [p, side] of [
      [at_(0), -1],
      [at_(S.len), 1],
    ]) {
      at(p.x, 0, p.y, p.h);
      B(side * 3, 0.015, 0, 6, 0.03, w * 2, '#5b5963');
    }
    /* postes e árvores dos dois lados, menos onde passa outro trecho */
    const clear = (x, y) =>
      S.g.every((s) => {
        const u = clamp((x - s.ax) * s.dx + (y - s.ay) * s.dy, 0, s.l);
        return hyp(x - s.ax - s.dx * u, y - s.ay - s.dy * u) > w + 0.5;
      });
    for (let u = 1, i = 0; u < S.len; u += 2.8, i++)
      for (const side of [-1, 1]) {
        const p = at_(u, side * (w + 0.7));
        if (clear(p.x, p.y)) {
          at(p.x, 0, p.y);
          C(0, 0.28, 0, 0.22, 0.56, 0.22, i % 2 ? '#e8412c' : '#fff4dc');
        }
        const t = at_(u + (side > 0 ? 1.4 : 0), side * (w + 3 + ((i * 37) % 17) / 6));
        if (i % 2 && clear(t.x, t.y)) {
          at(t.x, 0, t.y, i);
          C(0, 0.35, 0, 0.18, 0.7, 0.18, '#7a4e2e');
          C(0, 1.05, 0, 1.1, 0.9, 1.1, i % 4 === 1 ? '#4f9a48' : '#5fab4c', 0, 0.55);
        }
      }
    for (const o of S.ob) {
      if (o.k === 'mud') {
        at(o.x, 0, o.y);
        C(0, 0.06, 0, 5, 0.02, 5, '#7a5636');
        C(0.6, 0.07, -0.4, 2.4, 0.02, 2.4, '#66462b');
      } else if (o.k === 'gap') {
        at(o.x, 0, o.y, o.h);
        B(0, 0.08, 0, GAP, 0.02, w * 2 + 0.2, '#160a10', 0.8);
        for (let k = 0; k < 3; k++)
          B(-GAP / 2 - 1 + k * 0.32, 0.08 + k * 0.1, 0, 0.34, 0.1 + k * 0.1, w * 2 - 0.3, '#f2b632');
      }
    }
    /* chegada quadriculada */
    const f = at_(S.len - 1.5);
    at(f.x, 0, f.y, f.h);
    for (let i = 0; i < 10; i++)
      for (let j = 0; j < 2; j++)
        B(j * 0.6, 0.07, -w + (i + 0.5) * (w / 5), 0.6, 0.02, w / 5, (i + j) % 2 ? '#241a28' : '#fff4dc', 0.5);
    for (const side of [-1, 1]) C(0, 1.3, side * (w + 0.2), 0.3, 2.6, 0.3, '#241a28');
    B(0, 2.75, 0, 0.3, 0.5, w * 2 + 0.7, '#e8412c');
  }

  /* ---------- o que se move ---------- */
  function build(g) {
    const { at, B, C, shadow } = g,
      c = S.car,
      w = S.l.w;
    for (const o of S.ob) {
      if (Math.abs(o.s - c.s) > 40) continue;
      if (o.k === 'cone' && !o.gone) {
        at(o.x, 0, o.y);
        B(0, 0.05, 0, 0.55, 0.08, 0.55, '#241a28');
        C(0, 0.42, 0, 0.42, 0.7, 0.42, '#ff7a2b', 0, 0.2);
        C(0, 0.46, 0, 0.29, 0.14, 0.29, '#fff4dc');
      } else if (o.k === 'block') {
        at(o.x, 0, o.y, o.h);
        for (const side of [-0.6, 0.6]) B(0, 0.3, side, 0.16, 0.6, 0.16, '#241a28');
        for (let i = 0; i < 4; i++) B(0, 0.75, -0.6 + i * 0.4, 0.24, 0.4, 0.4, i % 2 ? '#fff4dc' : '#e8412c');
      } else if (o.k === 'cow') {
        const p = o.gone ? at_(o.s, o.hit * (w + 1.6)) : o;
        at(p.x, 0, p.y, o.h + Math.PI / 2 + (o.gone ? 0 : Math.sin(S.time * 1.5) * 0.12));
        shadow(0.8);
        for (const a of [-0.45, 0.45]) for (const b of [-0.25, 0.25]) B(a, 0.22, b, 0.18, 0.44, 0.18, '#fff4dc');
        B(0, 0.72, 0, 1.4, 0.62, 0.72, '#fff4dc');
        B(-0.15, 0.82, 0, 0.45, 0.48, 0.74, '#2b2530');
        B(0.85, 1.02, 0, 0.45, 0.45, 0.46, '#fff4dc');
        B(1.12, 0.92, 0, 0.14, 0.22, 0.38, '#ff9ccf');
        for (const b of [-0.22, 0.22]) B(0.82, 1.32, b, 0.1, 0.2, 0.1, '#d9a441');
      } else if (o.k === 'truck') {
        const p = at_(o.s, truckSide(o) * (w - 1));
        at(p.x, 0, p.y, o.h + Math.PI / 2);
        shadow(1.3);
        B(-0.35, 0.85, 0, 1.6, 1.2, 1.1, '#35c4b5');
        B(0.85, 0.7, 0, 0.7, 0.9, 1.05, '#f2b632');
        for (const a of [-0.8, 0.75]) for (const b of [-0.58, 0.58]) B(a, 0.22, b, 0.42, 0.42, 0.16, '#241a28');
      } else if (o.k === 'gate') {
        const shut = closed(o),
          soon = !shut && closed(o, 1);
        at(o.x, 0, o.y, o.h);
        for (const side of [-1, 1]) {
          C(0, 0.8, side * (w + 0.1), 0.34, 1.6, 0.34, '#241a28');
          C(0, 1.7, side * (w + 0.1), 0.34, 0.24, 0.34, shut ? '#ff3b2f' : soon ? '#ffd84a' : '#35c48a', 1);
        }
        for (let i = 0; i < 8; i++) {
          const col = i % 2 ? '#fff4dc' : '#e8412c',
            u = -w + (i + 0.5) * (w / 4);
          if (shut) B(0, 0.85, u, 0.18, 0.28, w / 4, col);
          else B(0, 2.7, u, 0.18, 0.28, w / 4, col);
        }
      }
    }
    /* o carro */
    at(c.x, 0, c.y, c.a);
    shadow(1.1);
    at(c.x, c.z, c.y, c.a, 1, c.st * c.v * -0.008);
    B(0, 0.5, 0, 2.2, 0.45, 1.2, '#e8412c');
    B(-0.2, 0.95, 0, 1.15, 0.5, 1.08, '#fff4dc');
    B(0.39, 0.96, 0, 0.06, 0.36, 0.96, '#7fd3f0');
    for (const b of [-0.4, 0.4]) {
      B(1.11, 0.55, b, 0.06, 0.16, 0.24, '#ffe14a', 1);
      B(-1.11, 0.55, b, 0.06, 0.16, 0.24, CMD.B ? '#ff3b2f' : '#8a2a22', CMD.B ? 1 : 0.2);
    }
    for (const a of [-0.7, 0.7])
      for (const b of [-0.6, 0.6]) B(a, 0.27, b, 0.5, 0.5, 0.2, '#241a28', 0, 1, 2, a > 0 ? -c.st * 0.45 : 0);
    if (c.tb > 0) for (const b of [-0.3, 0.3]) B(-1.35, 0.45, b, 0.35 + rnd(0.3), 0.18, 0.18, '#ffd84a', 1);
    for (const a of S.pa) {
      at(a.x, a.z, a.y, a.l * 9);
      B(0, 0, 0, a.s, a.s, a.s, a.c, 0.7);
    }
  }

  /* ---------- desenho ---------- */
  function view3d(r, demo) {
    const c = S.car,
      as = r[2] / r[3],
      ty = as > 1 ? 0.55 : clamp(0.55 / as, 0.55, 0.85),
      a = c.cam + (demo ? 0.35 + Math.sin(S.time * 0.25) * 0.3 : 0),
      d = demo ? 4.5 : 6;
    GX.shot(
      { x: c.x - Math.cos(a) * d, y: c.y - Math.sin(a) * d, eye: d * 0.55, a, p: 0.4, L: ty * as, ty, li: 9, r: 0 },
      r,
      THEME[S.q],
      { fg: 0.1, fd: [0, 0], sz: [1, 1] },
    );
  }
  function scene2(r) {
    GX.dynamic(build);
    view3d(r, true);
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
    GX.dynamic(build);
    view3d([0, 0, W, H]);
    X.setTransform(DPR, 0, 0, DPR, 0, 0);
    X.clearRect(0, 0, W, H);
    if (state !== 'res') hud();
  }
  const PAUSE = [[['Start'], 'Pausa']];
  /* cartão de cada pessoa: nome e o que ela faz no carro. big: apresentação antes da largada */
  function card(p, x, y, w, u) {
    const c = COR[p.h.c],
      lh = u * 1.75,
      h = u * 1.6 + p.set.length * lh,
      d = p.h.dev;
    X.fillStyle = 'rgba(22,10,16,.86)';
    X.fillRect(x, y, w, h);
    X.fillStyle = c;
    X.fillRect(x, y, w, u * 0.3);
    txt(NOME[p.h.c], x + u * 0.5, y + u * 1.3, u, c, 'left', false, w - u);
    if (p.h.lost) txt('sem controle', x + w - u * 0.4, y + u * 1.3, u * 0.8, '#ff5b45', 'right');
    for (let j = 0; j < p.set.length; j++) {
      const k = p.set[j],
        f = FN[k],
        cy = y + u * 2.4 + j * lh;
      if (p.on[k]) {
        X.fillStyle = c;
        X.fillRect(x + u * 0.2, cy - lh * 0.46, w - u * 0.4, lh * 0.92);
      }
      let q = x + u * 0.45;
      if (d[0] === 'g') {
        if (p.solo && k !== 'F') q += glyph('A', q, cy, u) + u * 0.15;
        for (const b of f.gp) q += glyph(b, q, cy, u) + u * 0.15;
      } else if (d[0] !== 't') q += glyph(f.tag[d === 'kb1' ? 0 : 1], q, cy, u) + u * 0.15;
      else {
        txt(f.i, q + u * 0.5, cy + u * 0.35, u, '#ffeecb', 'center');
        q += u * 1.1;
      }
      txt(f.n, q + u * 0.2, cy + u * 0.35, u, '#ffeecb', 'left', false, Math.max(1, x + w - q - u * 0.4));
    }
    return h;
  }
  function cards(u, bottom) {
    const n = S.hum.length,
      /* os cartões não encolhem demais: sem largura, quebram em mais linhas */
      per = Math.max(1, Math.min(n, Math.ceil(n / Math.ceil((n * (u * 9 + 6)) / (W - 12))))),
      w = Math.min(u * 11, (W - 12) / per - 6);
    let y = bottom;
    for (let r = Math.ceil(n / per) - 1; r >= 0; r--) {
      let rows = 1;
      const from = r * per,
        to = Math.min(n, from + per);
      for (let i = from; i < to; i++) rows = Math.max(rows, S.hum[i].set.length);
      y -= u * 1.6 + rows * u * 1.75 + 6;
      for (let i = from; i < to; i++)
        card(S.hum[i], W / 2 - ((to - from) * (w + 6)) / 2 + (i - from) * (w + 6) + 3, y, w, u);
    }
  }
  function hud() {
    const u = clamp(Math.min(W, H * 1.3) / 48, 10.5, 20),
      touch = S.hum.some((p) => p.h.dev[0] === 't'),
      total = S.t + S.pen,
      left = Math.max(0, Math.ceil(S.par[0] - total)),
      bw = Math.min(W - (touch ? 130 : 16), u * 24),
      x = W / 2 - bw / 2,
      y = env.t + 6,
      stars = S.par.filter((p) => total <= p).length;
    X.fillStyle = 'rgba(22,10,16,.86)';
    X.fillRect(x, y, bw, u * 3.3);
    txt(
      ((left / 60) | 0) + ':' + String(left % 60).padStart(2, '0'),
      x + u * 0.7,
      y + u * 1.8,
      u * 1.6,
      left < 11 && (S.time * 3) & 1 ? '#ff5b45' : '#ffeecb',
    );
    for (let k = 0; k < 3; k++)
      txt('★', x + bw - u * 3.6 + k * u * 1.3, y + u * 1.8, u * 1.5, k < stars ? '#ffd84a' : '#5c4a55', 'center');
    if (stars > 1)
      txt(
        '+' + stars + '★ por ' + Math.ceil(S.par[stars - 1] - total) + 's',
        x + bw / 2,
        y + u * 1.6,
        u,
        '#ffd84a',
        'center',
      );
    /* quanto falta do caminho */
    X.fillStyle = '#4a2a34';
    X.fillRect(x + u * 0.7, y + u * 2.4, bw - u * 1.4, u * 0.45);
    X.fillStyle = '#57e0b0';
    X.fillRect(x + u * 0.7, y + u * 2.4, (bw - u * 1.4) * clamp(S.car.s / S.len, 0, 1), u * 0.45);
    if (S.ph === 'ko') {
      const m = Math.min(u * 2, W / 18);
      X.fillStyle = 'rgba(22,10,16,.72)';
      X.fillRect(0, y + u * 4, W, m * 4.2);
      txt(S.l.n + ': um carro, várias mãos', W / 2, y + u * 4 + m * 1.5, m, '#ffeecb', 'center', 1, W * 0.92);
      const tip = W < 620 ? S.l.tip.match(/.{1,40}(\s|$)/g) : [S.l.tip];
      tip.forEach((s, i) =>
        txt(s.trim(), W / 2, y + u * 4 + m * (2.6 + i * 0.7), m * 0.6, '#ffd84a', 'center', 0, W * 0.94),
      );
      if (S.pt < 3) txt(Math.ceil(S.pt), W / 2, y + u * 4 + m * 7, m * 2.2, '#ffeecb', 'center', 1);
    }
    if (S.msgT > 0) txt(S.msg, W / 2, H * 0.34, Math.min(u * 2.4, W * 0.065), '#ffeecb', 'center', 1, W * 0.94);
    /* toque: os próprios botões mostram o que cada um faz */
    if (touch) {
      for (const b of buttons()) {
        X.beginPath();
        X.arc(b.x, b.y, b.r, 0, TAU);
        X.fillStyle = b.p.on[b.k] ? COR[b.p.h.c] : 'rgba(22,10,16,.66)';
        X.fill();
        X.lineWidth = 3;
        X.strokeStyle = COR[b.p.h.c];
        X.stroke();
        txt(FN[b.k].i, b.x, b.y + b.r * 0.08, b.r * 0.7, '#ffeecb', 'center');
        txt(FN[b.k].n, b.x, b.y + b.r * 0.6, b.r * 0.34, '#ffeecb', 'center', false, b.r * 1.8);
      }
      const q = pauseBtn();
      X.beginPath();
      X.arc(q[0], q[1], q[2], 0, TAU);
      X.fillStyle = 'rgba(22,10,16,.75)';
      X.fill();
      txt('II', q[0], q[1] + 7, 20, '#ffeecb', 'center');
    }
    /* quem joga de controle ou teclado consulta os cartões embaixo */
    if (S.hum.some((p) => p.h.dev[0] !== 't')) {
      const gp = S.hum.some((p) => p.h.dev[0] === 'g'),
        lg = gp ? legend(PAUSE, W - 8 - u * 4, H - env.b - 4, u * 0.8, u * 9) : 0;
      cards(u, H - env.b - lg - (touch ? 130 : 4));
    }
  }

  /* ---------- fluxo ---------- */
  function enter(q) {
    for (const l of lobby) l.pts = 0;
    setup(q, lobby, false);
    state = 'play';
    step = 0;
    show(null);
  }
  /* a cada largada as funções passam para a pessoa do lado */
  function begin(q) {
    enter(locked(q) ? 0 : q);
  }
  function over() {
    state = 'res';
    resT = performance.now();
    const s = S.pts,
      la = S.q === L.length - 1,
      total = Math.round(S.t + S.pen);
    best[S.q] = Math.max(best[S.q], s);
    save();
    S.nx = s && !la ? S.q + 1 : s ? -1 : S.q;
    $('rt').textContent = ['Não deu tempo', 'Chegaram, por pouco', 'Boa viagem', 'Sintonia perfeita'][s];
    $('rs').textContent =
      '★★★'.slice(0, s) +
      '☆☆☆'.slice(0, 3 - s) +
      '  ' +
      S.l.n +
      (S.arrived ? ' em ' + total + 's' : '') +
      ', ' +
      S.hits +
      (S.hits === 1 ? ' batida' : ' batidas');
    for (const p of S.hum) p.h.pts = s;
    rank(
      S.hum.map((p) => p.h),
      (h) =>
        S.hum
          .find((p) => p.h === h)
          .set.map((k) => FN[k].n)
          .join(', '),
    );
    $('next').textContent = S.nx < 0 ? 'Voltar ao início' : S.nx === S.q ? 'Tentar de novo' : 'Próxima: ' + L[S.nx].n;
    $('redo').hidden = S.nx === S.q;
    show('res');
  }
  function next() {
    rot++;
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
    FN,
    best,
    locked,
    roles,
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
    /* a entrada por toque é própria: não há área por pessoa para o game.js procurar */
    get hum() {
      return [];
    },
    get S() {
      return S;
    },
  };
})();
