'use strict';
/* Linha Doida — ônibus arcade. Cada pessoa dirige um ônibus na mesma cidade, em tela dividida.
   A cidade é uma grade de ruas: esquina (i,j) fica em (i*P, j*P). Mão direita. 1 unidade vale uns 6 metros.
   Um trecho é {a:[i,j], b:[i,j], d:[dx,dy], r:[rx,ry]}: de onde sai, onde chega, direção e lado direito. */
const BS = (() => {
  const hyp = Math.hypot,
    P = 7,
    RW = 0.85,
    LN = 0.42,
    IN = 1.45,
    VM = 3.9,
    D_ = '#241a28';
  const TIPO = {
    casa: { c: '#e0803a', n: 'Casa' },
    escola: { c: '#e8b521', n: 'Escola' },
    mercado: { c: '#2b9be0', n: 'Mercado' },
    hospital: { c: '#e2483d', n: 'Hospital' },
    parque: { c: '#3f9f4a', n: 'Parque' },
    estadio: { c: '#7a55d0', n: 'Estádio' },
    cinema: { c: '#c93f86', n: 'Cinema' },
    cafe: { c: '#8a5a34', n: 'Padaria' },
  };
  /* linhas: cantos do percurso e em quais trechos ficam os pontos */
  const L = [
    {
      n: 'Volta no bairro',
      nx: 4,
      ny: 3,
      t: 160,
      cars: 5,
      lights: false,
      tall: 0,
      cap: 12,
      gap: 3.4,
      tip: 'Siga as setas do chão. Pare na baia azul e a porta abre sozinha.',
      lines: [
        {
          c: '#e8412c',
          k: [
            [1, 0],
            [4, 0],
            [4, 2],
            [2, 2],
            [2, 3],
            [0, 3],
            [0, 1],
            [1, 1],
          ],
          s: [
            [1, 'casa'],
            [3, 'escola'],
            [6, 'mercado'],
            [8, 'parque'],
            [11, 'hospital'],
          ],
        },
      ],
      s: [200, 350, 520],
    },
    {
      n: 'Centro da cidade',
      nx: 5,
      ny: 4,
      t: 180,
      cars: 13,
      lights: true,
      tall: 1,
      cap: 12,
      gap: 3,
      tip: 'Agora tem semáforo e trânsito. Freie com calma: o conforto vale pontos.',
      lines: [
        {
          c: '#e8412c',
          k: [
            [0, 0],
            [3, 0],
            [3, 2],
            [0, 2],
          ],
          s: [
            [1, 'casa'],
            [3, 'cinema'],
            [5, 'mercado'],
            [6, 'cafe'],
            [8, 'escola'],
          ],
        },
        {
          c: '#2b9be0',
          k: [
            [2, 1],
            [5, 1],
            [5, 4],
            [1, 4],
            [1, 3],
            [2, 3],
          ],
          s: [
            [1, 'estadio'],
            [4, 'hospital'],
            [7, 'parque'],
            [9, 'casa'],
            [12, 'cafe'],
          ],
        },
      ],
      s: [200, 380, 580],
    },
    {
      n: 'Hora do rush',
      nx: 6,
      ny: 5,
      t: 200,
      cars: 22,
      lights: true,
      tall: 1,
      cap: 16,
      gap: 2.1,
      free: true,
      tip: 'Caminho livre! Você decide aonde ir. O botão de buzina troca o destino das setas.',
      stops: [
        [[1, 0], [2, 0], 'casa'],
        [[5, 1], [5, 2], 'escola'],
        [[4, 4], [3, 4], 'mercado'],
        [[1, 4], [1, 3], 'hospital'],
        [[2, 2], [3, 2], 'parque'],
        [[4, 2], [4, 1], 'cinema'],
        [[2, 5], [1, 5], 'estadio'],
        [[6, 4], [6, 3], 'cafe'],
      ],
      s: [130, 250, 400],
    },
  ];
  const THEMES = [
    {
      fog: [168, 208, 224],
      col: pal('#ffffff', '#ffffff', '#ffffff', '#ffffff', '#5b5963', '#cfc5b4', '#8fb873', '#7aa862'),
    },
    {
      fog: [176, 196, 214],
      col: pal('#ffffff', '#ffffff', '#ffffff', '#ffffff', '#53525c', '#c9c2b8', '#b3ab9c', '#7fa06a'),
    },
    {
      fog: [238, 190, 150],
      col: pal('#ffffff', '#ffffff', '#ffffff', '#ffffff', '#565059', '#d3bfae', '#b8a592', '#8f9a62'),
    },
  ];
  const GF = [1, 1, 1.5, 2.1, 2.6, 3.1, 3.5, 3.9, 4.2],
    opt = { vs: false };
  let S = null,
    vr = null,
    best = [0, 0, 0];
  try {
    const v = JSON.parse(localStorage.getItem('onibus-estrelas'));
    if (Array.isArray(v)) best = best.map((_, i) => clamp(v[i] | 0, 0, 3));
  } catch (e) {}
  const save = () => {
    try {
      localStorage.setItem('onibus-estrelas', JSON.stringify(best));
    } catch (e) {}
  };
  const locked = (i) => i > 0 && !best[i - 1],
    goal = (k) => Math.round((L[S.q].s[k] * GF[clamp(S.n, 1, 8)]) / 10) * 10;
  const rh = (a, b = 0) => {
    const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5;
    return v - Math.floor(v);
  };
  const seg = (a, b) => {
    const dx = Math.sign(b[0] - a[0]),
      dy = Math.sign(b[1] - a[1]);
    return { a, b, d: [dx, dy], r: [-dy, dx], h: Math.atan2(dy, dx) };
  };
  /* ponto do trecho: s ao longo, l para a direita */
  const pt = (g, s, l) => [g.a[0] * P + g.d[0] * s + g.r[0] * l, g.a[1] * P + g.d[1] * s + g.r[1] * l];
  const snd = (n, b) => {
    if (!S.demo) play(n, undefined, undefined, b);
  };

  function setup(q, list, demo) {
    const l = L[q],
      n = demo ? (+demo > 1 ? +demo : 1) : list.length;
    S = {
      q,
      l,
      demo,
      n,
      bus: [],
      hum: [],
      cars: [],
      st: [],
      lines: [],
      pa: [],
      time: 0,
      t: l.t,
      ph: 'ko',
      pt: demo ? 0.05 : 4.6,
      pts: 0,
      ok: 0,
      lost: 0,
      gap: 0.5,
      msg: '',
      msgT: 0,
      vs: !demo && opt.vs && n > 1,
    };
    const mk = (g, k, li) => {
      const c = pt(g, P / 2, 1.02),
        s = { g, k, li, x: c[0], y: c[1], q: [], id: S.st.length };
      S.st.push(s);
      return s;
    };
    if (l.free) l.stops.forEach(([a, b, k]) => mk(seg(a, b), k, 0));
    else
      l.lines.forEach((ln, li) => {
        const g = [];
        ln.k.forEach((a, i) => {
          const b = ln.k[(i + 1) % ln.k.length],
            m = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
          for (let j = 0; j < m; j++) {
            const u = [a[0] + Math.sign(b[0] - a[0]) * j, a[1] + Math.sign(b[1] - a[1]) * j];
            g.push(seg(u, [u[0] + Math.sign(b[0] - a[0]), u[1] + Math.sign(b[1] - a[1])]));
          }
        });
        S.lines.push({ c: ln.c, g, on: li < n, st: ln.s.map(([i, k]) => Object.assign(mk(g[i], k, li), { gi: i })) });
      });
    for (let i = 0; i < n; i++) {
      const li = l.free ? 0 : i % S.lines.length,
        arr = l.free ? S.st : S.lines[li].st,
        k = l.free ? i % arr.length : ((i / S.lines.length) | 0) % arr.length,
        s = arr[k],
        c = pt(s.g, P / 2 - 2.2 - (i >= arr.length * (S.lines.length || 1) ? 1.9 : 0), LN),
        h = list[i];
      const p = {
        i,
        h: demo ? null : h,
        c: demo ? i : h.c,
        x: c[0],
        y: c[1],
        a: s.g.h,
        v: 0,
        st: 0,
        bf: 0,
        bk: 0,
        lat: 0,
        li,
        arr,
        tg: s,
        on: [],
        cap: l.cap,
        cf: 100,
        door: 0,
        dt: 0,
        at: null,
        cam: s.g.h,
        node: null,
        hit: 0,
        pop: [],
        path: [],
        pth: 0,
        done: 0,
        col: 0,
        red: 0,
        cs: 0,
        cn: 0,
        slow: 0,
      };
      S.bus.push(p);
      if (h && !demo) S.hum.push(p);
    }
    for (const s of S.st) if (l.free || S.lines[s.li].on) for (let i = 0; i < 2; i++) pax(s);
    /* carros começam espalhados em trechos diferentes */
    const all = [];
    for (let j = 0; j <= l.ny; j++)
      for (let i = 0; i <= l.nx; i++)
        for (const [a, b] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ])
          if (i + a >= 0 && j + b >= 0 && i + a <= l.nx && j + b <= l.ny) all.push(seg([i, j], [i + a, j + b]));
    for (let i = 0; i < l.cars; i++) {
      const k = (Math.random() * all.length) | 0,
        g = all.splice(k, 1)[0];
      if (
        !g ||
        S.bus.some((p) => {
          const c = pt(g, 3.5, LN);
          return hyp(c[0] - p.x, c[1] - p.y) < 3;
        })
      ) {
        continue;
      }
      S.cars.push({
        g,
        s: rnd(1.4, 4),
        v: 0,
        t: null,
        x: 0,
        y: 0,
        a: g.h,
        c: ['#f2efe8', '#d8453a', '#3f6fc4', '#f0b52e', '#54575f', '#5fae8a', '#e98a4a'][i % 7],
        k: i % 4 === 3,
        b: 0,
        gh: 0,
        hit: 0,
        off: 0,
      });
    }
    S.map = null;
    GX.scene(scene);
    for (const c of S.cars) place(c);
    if (!demo) layout();
  }
  /* passageiro novo: destino em outro ponto da mesma linha, alguns pontos à frente */
  function pax(s) {
    if (s.q.length >= 9) return;
    const l = S.l;
    let d;
    if (l.free) {
      do d = S.st[(Math.random() * S.st.length) | 0];
      while (d === s);
    } else {
      const a = S.lines[s.li].st,
        i = a.indexOf(s);
      d = a[(i + 1 + ((Math.random() * Math.min(3, a.length - 1)) | 0)) % a.length];
    }
    s.q.push({ d, w: 0, l: (Math.random() * 8) | 0, k: (Math.random() * 4) | 0, in: 0.4, j: rnd() });
  }

  /* ---------- semáforos: ciclo de 14 s, vizinhos alternados ---------- */
  const lit = (i, j) => S.l.lights && !((i === 0 || i === S.l.nx) && (j === 0 || j === S.l.ny));
  function light(i, j, ax) {
    if (!lit(i, j)) return 'g';
    const t = (S.time + ((i + j) % 2) * 7) % 14,
      m = ax ? t : (t + 7) % 14;
    return m < 5.8 ? 'g' : m < 7 ? 'y' : 'r';
  }

  /* ---------- caminho até um ponto (busca nas esquinas, sem meia-volta) ---------- */
  const DR = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ];
  function route(p, s) {
    const l = S.l;
    let k = ((Math.round(p.a / (PI / 2)) % 4) + 4) % 4;
    const d = DR[k];
    let i, j;
    if (d[0]) {
      j = clamp(Math.round(p.y / P), 0, l.ny);
      i = d[0] > 0 ? Math.ceil(p.x / P - 0.16) : Math.floor(p.x / P + 0.16);
    } else {
      i = clamp(Math.round(p.x / P), 0, l.nx);
      j = d[1] > 0 ? Math.ceil(p.y / P - 0.16) : Math.floor(p.y / P + 0.16);
    }
    i = clamp(i, 0, l.nx);
    j = clamp(j, 0, l.ny);
    const cur = seg([i - d[0], j - d[1]], [i, j]),
      same = s.g.b[0] === i && s.g.b[1] === j && s.g.d[0] === d[0] && s.g.d[1] === d[1],
      along = (p.x - cur.a[0] * P) * d[0] + (p.y - cur.a[1] * P) * d[1];
    if (same && along < P / 2 + 1) return { cur, along, g: [], last: true };
    const key = (i, j, k) => i * 100 + j * 10 + k,
      Q = [[0, i, j, k, null]],
      seen = new Set();
    while (Q.length) {
      let b = 0;
      for (let n = 1; n < Q.length; n++) if (Q[n][0] < Q[b][0]) b = n;
      const e = Q.splice(b, 1)[0],
        id = key(e[1], e[2], e[3]);
      if (seen.has(id)) continue;
      seen.add(id);
      for (let m = 0; m < 4; m++) {
        const t = (m - e[3] + 4) % 4,
          o = DR[m],
          a = e[1] + o[0],
          c = e[2] + o[1];
        if (a < 0 || c < 0 || a > l.nx || c > l.ny) continue;
        const g = seg([e[1], e[2]], [a, c]),
          n = [e[0] + P + (t === 2 ? 40 : t === 3 ? 1.6 : t === 1 ? 0.8 : 0), a, c, m, { g, p: e[4] }];
        if (e[1] === s.g.a[0] && e[2] === s.g.a[1] && a === s.g.b[0] && c === s.g.b[1]) {
          const r = [];
          let x = n[4];
          while (x) {
            r.unshift(x.g);
            x = x.p;
          }
          return { cur, along, g: r, last: false };
        }
        Q.push(n);
      }
    }
    return { cur, along, g: [], last: false };
  }
  function poly(p, s) {
    const R = route(p, s),
      o = [[p.x, p.y]],
      add = (g, s0, fin) => {
        if (fin) {
          if (s0 < P / 2 - 1.7) o.push(pt(g, Math.max(s0 + 0.5, P / 2 - 1.7), 0.58));
          o.push(pt(g, P / 2 - 0.5, 1), pt(g, P / 2, 1.02));
        } else {
          if (s0 < P - 1.6) o.push(pt(g, P - 1.05, LN));
        }
      };
    if (R.last) add(R.cur, R.along, true);
    else {
      if (R.along < P - 1.3) o.push(pt(R.cur, Math.min(P - 1.05, R.along + 0.8), LN));
      add(R.cur, R.along, false);
      R.g.forEach((g, i) => {
        o.push(pt(g, 1.05, LN));
        add(g, 1.05, i === R.g.length - 1);
      });
    }
    return o;
  }
  const dist = (o) => {
    let d = 0;
    for (let i = 1; i < o.length; i++) d += hyp(o[i][0] - o[i - 1][0], o[i][1] - o[i - 1][1]);
    return d;
  };
  function walk(o, d) {
    for (let i = 1; i < o.length; i++) {
      const a = o[i - 1],
        b = o[i],
        l = hyp(b[0] - a[0], b[1] - a[1]);
      if (d <= l && l > 0) {
        const k = d / l;
        return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, Math.atan2(b[1] - a[1], b[0] - a[0])];
      }
      d -= l;
    }
    const n = o.length,
      b = o[n - 1],
      a = o[n - 2] || b;
    return [b[0], b[1], Math.atan2(b[1] - a[1], b[0] - a[0])];
  }
  /* próximo destino: na linha, o ponto seguinte; no modo livre, o que mais compensa */
  function choose(p, skip) {
    if (!S.l.free) {
      const a = p.arr;
      p.tg = a[(a.indexOf(p.tg) + 1) % a.length];
    } else {
      const sc = S.st
        .filter((s) => s !== p.at)
        .map((s) => ({
          s,
          v:
            p.on.filter((e) => e.d === s).length * 3 +
            Math.min(s.q.length, p.cap - p.on.length) * 1.1 -
            S.bus.filter((b) => b !== p && b.tg === s).length * 2.5 -
            hyp(s.x - p.x, s.y - p.y) * 0.13,
        }))
        .sort((a, b) => b.v - a.v);
      if (skip) {
        const i = sc.findIndex((e) => e.s === p.tg);
        p.tg = sc[(i + 1) % Math.min(sc.length, 5)].s;
      } else p.tg = sc[0].s;
    }
    p.pth = 0;
  }

  /* ---------- laço ---------- */
  function tick(dt) {
    S.time += dt;
    S.msgT -= dt;
    if (!S.demo)
      for (const p of S.hum) {
        const i = read(p.h.dev);
        p.h.lost = i.lost;
        if (i.e && i.e.start) {
          pause();
          return;
        }
        p.in = i;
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
      if (!S.demo && Math.ceil(o - 0.6) > Math.ceil(S.pt - 0.6) && S.pt > 0.6) play('bip');
      if (S.pt <= 0) {
        S.ph = 'on';
        snd('buzina');
      }
      for (const p of S.bus) cam(p, dt);
      return;
    }
    if (S.ph === 'fim') {
      S.pt -= dt;
      for (const p of S.bus) {
        p.v *= 1 - 2 * dt;
        drive(p, dt, 0, 0, 0);
      }
      engine();
      if (S.pt <= 0) over();
      return;
    }
    if (!S.demo) {
      const o = S.t;
      S.t -= dt;
      if (S.t <= 10 && S.t > 0 && Math.ceil(o) > Math.ceil(S.t)) play('bip');
      if (S.t <= 0) {
        S.ph = 'fim';
        S.pt = 2.2;
        S.msg = 'Fim da linha!';
        S.msgT = 9;
        play('apito');
        play('win');
        return;
      }
    }
    const act = S.l.free ? S.st : S.st.filter((s) => S.lines[s.li].on);
    if ((S.gap -= dt) < 0) {
      S.gap = S.l.gap / [1, 1, 1.75, 2.4, 3, 3.5, 4, 4.4, 4.8][clamp(S.n, 1, 8)];
      pax([...act].sort((a, b) => a.q.length + rnd(3) - b.q.length - rnd(3))[0]);
    }
    for (const s of act) {
      for (const e of s.q) {
        e.w += dt;
        e.in = Math.max(0, e.in - dt);
      }
      const n = s.q.length;
      s.q = s.q.filter((e) => e.w < 85);
      if (!S.demo) S.lost += n - s.q.length;
    }
    for (const c of S.cars) car(c, dt);
    for (const p of S.bus) {
      let st = 0,
        ac = 0,
        br = 0;
      if (p.h && !S.demo) {
        const i = p.in || {};
        let mx = i.mx || 0;
        if (p.h.dev[0] !== 't' && Math.abs(mx) < 0.1) mx = (i.r ? 1 : 0) - (i.l ? 1 : 0);
        st = clamp(mx, -1, 1);
        const td = p.h.dev[0] === 't',
          th = p.h.dev[0] === 'g' ? 0.75 : 0.4;
        ac = i.fire || (!td && i.my > th) ? 1 : 0;
        br = i.sw || i.hold || (!td && i.my < -th) ? 1 : 0;
        if (i.e && i.e.chg) {
          play('buzina');
          choose(p, true);
        }
      } else [st, ac, br] = bot(p, dt);
      drive(p, dt, st, ac, br);
      stop(p, dt);
    }
    for (let i = 0; i < S.bus.length; i++)
      for (let j = i + 1; j < S.bus.length; j++) {
        const p = S.bus[i],
          q = S.bus[j];
        if (hyp(p.x - q.x, p.y - q.y) > 1.9) continue;
        for (const u of [-0.55, 0, 0.55])
          for (const w of [-0.55, 0, 0.55]) {
            const dx = q.x + Math.cos(q.a) * w - p.x - Math.cos(p.a) * u,
              dy = q.y + Math.sin(q.a) * w - p.y - Math.sin(p.a) * u,
              d = hyp(dx, dy) || 0.01;
            if (d < 0.54) {
              const m = (0.54 - d) / 2 / d;
              p.x -= dx * m;
              p.y -= dy * m;
              q.x += dx * m;
              q.y += dy * m;
              if (Math.abs(p.v - q.v) > 1.2) {
                crash(p);
                crash(q);
              }
              p.v *= 0.9;
              q.v *= 0.9;
            }
          }
      }
    engine();
  }
  function crash(p) {
    if (p.hit > 0) return;
    p.hit = 1;
    p.col++;
    p.cf = Math.max(0, p.cf - 14);
    p.shk = 0.4;
    p.pop.push({ t: 'Batida!', c: '#ff7a5c', l: 1.4 });
    snd('batida');
    for (let i = 0; i < 10; i++)
      S.pa.push({
        x: p.x + Math.cos(p.a) * 0.8,
        y: p.y + Math.sin(p.a) * 0.8,
        z: 0.3,
        vx: rnd(-1.5, 1.5),
        vy: rnd(-1.5, 1.5),
        vz: rnd(1, 2.5),
        l: rnd(0.3, 0.7),
        c: ['#ffd84a', '#ffffff', '#c9c2b8'][i % 3],
        s: 0.05,
      });
  }
  function drive(p, dt, st, ac, br) {
    const l = S.l;
    p.hit = Math.max(0, p.hit - dt);
    p.shk = Math.max(0, (p.shk || 0) - dt);
    for (const e of p.pop) e.l -= dt;
    p.pop = p.pop.filter((e) => e.l > 0);
    p.st += (st - p.st) * Math.min(1, dt * 7);
    const v0 = p.v;
    let hard = false;
    /* freio progressivo: um toque é suave, segurar aperta */
    if (br) {
      p.bf = Math.min(1, p.bf + dt * 1.5);
      if (p.v > 0.04) {
        const d = 1.7 + p.bf * 5.2;
        p.v = Math.max(0, p.v - d * dt);
        hard = d > 5 && p.v > 0.7;
        p.bk = 0;
      } else if ((p.bk += dt) > 0.3) p.v = Math.max(-1.3, p.v - 2 * dt);
    } else {
      p.bf = 0;
      p.bk = 0;
      if (ac) p.v = Math.min(VM, p.v + (p.v < 0 ? 5 : 2.7 * (1 - (p.v / VM) * 0.55)) * dt);
      else p.v -= Math.sign(p.v) * Math.min(Math.abs(p.v), 0.85 * dt);
    }
    p.br = br && p.v >= -0.01;
    const w = p.st * 1.75 * clamp(p.v / 1.2, -1, 1) * (1 - (0.3 * Math.max(0, p.v)) / VM);
    p.a = angd(p.a + w * dt);
    p.x += Math.cos(p.a) * p.v * dt;
    p.y += Math.sin(p.a) * p.v * dt;
    p.lat += (p.v * w - p.lat) * Math.min(1, dt * 8);
    /* quarteirões e borda da cidade são sólidos */
    let on = false,
      side = false;
    const W_ = l.nx * P,
      H_ = l.ny * P;
    for (const u of [-0.6, 0, 0.6]) {
      const x = p.x + Math.cos(p.a) * u,
        y = p.y + Math.sin(p.a) * u,
        r = 0.24;
      let px = 0,
        py = 0;
      const bi = Math.floor(x / P),
        bj = Math.floor(y / P);
      if (bi >= 0 && bj >= 0 && bi < l.nx && bj < l.ny) {
        const x0 = bi * P + IN - r,
          x1 = (bi + 1) * P - IN + r,
          y0 = bj * P + IN - r,
          y1 = (bj + 1) * P - IN + r;
        if (x > x0 && x < x1 && y > y0 && y < y1) {
          const m = [x - x0, x1 - x, y - y0, y1 - y],
            k = m.indexOf(Math.min(...m));
          if (k === 0) px = -m[0];
          if (k === 1) px = m[1];
          if (k === 2) py = -m[2];
          if (k === 3) py = m[3];
        }
      }
      if (x < -IN + r) px = -IN + r - x;
      if (x > W_ + IN - r) px = W_ + IN - r - x;
      if (y < -IN + r) py = -IN + r - y;
      if (y > H_ + IN - r) py = H_ + IN - r - y;
      if (px || py) {
        p.x += px;
        p.y += py;
        on = true;
      }
      const nx = Math.abs(x - Math.round(x / P) * P),
        ny = Math.abs(y - Math.round(y / P) * P);
      if (nx > RW + 0.12 && ny > RW + 0.12) side = true;
    }
    if (on) {
      if (Math.abs(p.v) > 1.7) crash(p);
      p.v *= 1 - Math.min(0.9, dt * 5);
    }
    const bay = S.st.some((s) => {
      const dx = p.x - s.x,
        dy = p.y - s.y;
      return Math.abs(dx * s.g.d[0] + dy * s.g.d[1]) < 2 && Math.abs(dx * s.g.r[0] + dy * s.g.r[1]) < 0.7;
    });
    if (side && !bay && p.v > 1.6) p.v -= 2.2 * dt;
    for (const c of S.cars) {
      if (c.gh > 0 || hyp(c.x - p.x, c.y - p.y) > 1.5) continue;
      for (const u of [-0.6, 0, 0.6]) {
        const dx = p.x + Math.cos(p.a) * u - c.x,
          dy = p.y + Math.sin(p.a) * u - c.y,
          d = hyp(dx, dy) || 0.01;
        if (d < 0.5) {
          const m = (0.5 - d) / d;
          p.x += dx * m;
          p.y += dy * m;
          c.hit = 1.1;
          if (Math.abs(p.v) > 1.1) crash(p);
          p.v *= 0.55;
          break;
        }
      }
    }
    /* conforto */
    let bad = 0;
    if (hard) bad += 38;
    const la = Math.abs(p.lat);
    if (la > 3.3) bad += (la - 3.3) * 20;
    if (side && !bay && p.v > 1) bad += 5;
    if (p.on.length || bad === 0) {
      p.cf = clamp(p.cf + (bad ? -bad : p.on.length ? 2.6 : 14) * dt, 0, 100);
    }
    p.why = bad ? (hard ? 'Freou forte' : la > 3.3 ? 'Curva rápida' : 'Calçada') : p.why;
    p.wt = bad && p.on.length ? 0.7 : Math.max(0, (p.wt || 0) - dt);
    if (p.on.length) {
      p.cs += p.cf * dt;
      p.cn += dt;
    }
    /* sinal vermelho: vale a cor no instante em que a frente cruza a faixa de parada */
    {
      const ax = Math.abs(Math.cos(p.a)) > 0.7 ? 1 : 0,
        f = ax ? Math.sign(Math.cos(p.a)) : Math.sign(Math.sin(p.a)),
        q = ax ? p.x : p.y,
        n = f > 0 ? Math.ceil(q / P - 0.1) : Math.floor(q / P + 0.1),
        d = Math.abs(n * P - q),
        ni = ax ? n : Math.round(p.x / P),
        nj = ax ? Math.round(p.y / P) : n,
        id = ni * 10 + nj;
      if (d > 2.6) p.node = null;
      else if (d < 2.3 && p.node !== id) {
        p.node = id;
        if (
          d > 1 &&
          p.v > 0.5 &&
          S.ph === 'on' &&
          ni >= 0 &&
          nj >= 0 &&
          ni <= l.nx &&
          nj <= l.ny &&
          light(ni, nj, ax) === 'r'
        ) {
          p.red++;
          p.cf = Math.max(0, p.cf - 8);
          score(p, -5);
          p.pop.push({ t: 'Sinal vermelho! -5', c: '#ff7a5c', l: 1.6 });
          snd('no');
        }
      }
    }
    cam(p, dt);
  }
  function score(p, v) {
    if (S.demo) {
      S.pts = Math.max(0, S.pts + v);
      return;
    }
    p.h.pts = Math.max(0, p.h.pts + v);
    S.pts = S.hum.reduce((a, b) => a + b.h.pts, 0);
  }
  function cam(p, dt) {
    p.cam = angd(p.cam + angd(p.a + p.st * 0.12 - p.cam) * (1 - Math.exp(-dt * 4.2)));
    p.cv = (p.cv || 0) + (p.v - (p.cv || 0)) * Math.min(1, dt * 3);
  }
  /* ---------- embarque ---------- */
  function stop(p, dt) {
    let at = null;
    if (Math.abs(p.v) < 0.22)
      for (const s of S.st) {
        if (!S.l.free && s.li !== p.li) continue;
        const dx = p.x - s.x,
          dy = p.y - s.y,
          u = dx * s.g.d[0] + dy * s.g.d[1],
          w = dx * s.g.r[0] + dy * s.g.r[1];
        if (Math.abs(u) < 1.15 && w > -0.62 && w < 0.5 && Math.cos(p.a - s.g.h) > 0.8) {
          at = s;
          break;
        }
      }
    if (at && p.at !== at) {
      p.at = at;
      p.dt = 0.35;
      snd('porta');
    }
    if (!at) {
      if (p.at) {
        const s = p.at;
        p.at = null;
        if (p.srv) {
          p.srv = false;
          if (!S.l.free) p.tg = s;
          choose(p);
        }
        snd('porta', 0.5);
      }
      p.door = Math.max(0, p.door - dt * 4);
      return;
    }
    p.door = Math.min(1, p.door + dt * 4);
    if ((p.dt -= dt) > 0) return;
    p.srv = true;
    const i = p.on.findIndex((e) => e.d === at);
    if (i >= 0) {
      const e = p.on.splice(i, 1)[0],
        v = 10 + Math.round(p.cf * 0.06) + Math.round(clamp(1 - (S.time - e.t0) / e.T, 0, 1) * 4);
      score(p, v);
      p.done++;
      S.ok++;
      p.pop.push({ t: '+' + v, c: '#ffd84a', l: 1.2 });
      at.out = (at.out || []).filter((o) => o.l > 0);
      at.out.push({ l: 1.6, k: e.k, s: e.l, x: p.x, y: p.y });
      p.dt = 0.3;
      p.wk = 'd';
      snd('get', 0.8);
      return;
    }
    const j = at.q.findIndex((e) => e.in <= 0);
    if (j >= 0 && p.on.length < p.cap) {
      const e = at.q.splice(j, 1)[0];
      e.t0 = S.time;
      e.T = dist(poly(p, e.d)) / 1.6 + 16;
      p.on.push(e);
      p.dt = 0.28;
      p.wk = 'e';
      snd('pega', 0.7);
      return;
    }
    p.wk = null;
  }
  /* ---------- trânsito ---------- */
  function place(c) {
    let x, y, a;
    if (c.t) {
      const t = c.t,
        k = c.s / t.l,
        u = 1 - k;
      x = u * u * t.p[0][0] + 2 * u * k * t.p[1][0] + k * k * t.p[2][0];
      y = u * u * t.p[0][1] + 2 * u * k * t.p[1][1] + k * k * t.p[2][1];
      const dx = 2 * u * (t.p[1][0] - t.p[0][0]) + 2 * k * (t.p[2][0] - t.p[1][0]),
        dy = 2 * u * (t.p[1][1] - t.p[0][1]) + 2 * k * (t.p[2][1] - t.p[1][1]);
      a = Math.atan2(dy, dx);
    } else {
      [x, y] = pt(c.g, c.s, LN - c.off);
      a = c.g.h;
    }
    c.x = x;
    c.y = y;
    c.a = a;
  }
  function car(c, dt) {
    c.hit = Math.max(0, c.hit - dt);
    c.gh = Math.max(0, c.gh - dt);
    c.off += ((c.gh > 0 && !c.t ? 0.42 : 0) - c.off) * Math.min(1, dt * 3);
    const l = S.l;
    let v = c.k ? 1.5 : 1.9,
      block = false;
    const f = [Math.cos(c.a), Math.sin(c.a)];
    if (!c.gh)
      for (const p of S.bus)
        for (const u of [-0.6, 0, 0.6]) {
          const dx = p.x + Math.cos(p.a) * u - c.x,
            dy = p.y + Math.sin(p.a) * u - c.y,
            s = dx * f[0] + dy * f[1],
            w = Math.abs(-dx * f[1] + dy * f[0]);
          if (s > 0 && s < 1.35 && w < 0.44) {
            v = 0;
            block = true;
          }
        }
    if (!c.gh)
      for (const o of S.cars)
        if (o !== c) {
          const dx = o.x - c.x,
            dy = o.y - c.y;
          if (dx * dx + dy * dy > 3) continue;
          const s = dx * f[0] + dy * f[1],
            w = Math.abs(-dx * f[1] + dy * f[0]);
          if (s > 0 && s < 1.05 && w < 0.32 && Math.cos(o.a - c.a) > -0.3) v = Math.min(v, Math.max(0, (s - 0.78) * 4));
        }
    if (c.hit > 0) v = 0;
    if (!c.t) {
      const e = P - 1.05,
        ln = P - 1.9;
      if (!c.n) {
        const o = [];
        for (let m = 0; m < 4; m++) {
          const d = DR[m],
            t = d[0] * c.g.d[0] + d[1] * c.g.d[1];
          if (t < 0) continue;
          const i = c.g.b[0] + d[0],
            j = c.g.b[1] + d[1];
          if (i < 0 || j < 0 || i > l.nx || j > l.ny) continue;
          const lf = t === 0 && d[0] * c.g.r[0] + d[1] * c.g.r[1] < 0;
          o.push([seg(c.g.b, [i, j]), t === 1 ? 3 : lf ? 0.7 : 1.5, lf]);
        }
        let r = Math.random() * o.reduce((a, b) => a + b[1], 0),
          k = o[0];
        for (const e of o) {
          if ((r -= e[1]) < 0) {
            k = e;
            break;
          }
        }
        c.n = k[0];
        c.lf = k[2];
      }
      if (c.s < ln + 0.12) {
        const ax = c.g.d[0] ? 1 : 0,
          g = light(...c.g.b, ax),
          oc = S.cars.some(
            (o) =>
              o !== c &&
              o.t &&
              o.t.n === c.g.b[0] * 10 + c.g.b[1] &&
              (o.t.ax !== ax || c.lf || o.t.lf) &&
              !(o.t.d === c.g.h),
          ),
          full = S.cars.some(
            (o) =>
              o !== c &&
              !o.t &&
              o.g.a[0] === c.n.a[0] &&
              o.g.a[1] === c.n.a[1] &&
              o.g.b[0] === c.n.b[0] &&
              o.g.b[1] === c.n.b[1] &&
              o.s < 2.1 &&
              o.v < 0.4,
          );
        if (g === 'r' || (g === 'y' && ln - c.s > 0.5) || oc || full) v = Math.min(v, Math.max(0, (ln - c.s) * 2.2));
      }
      if (c.s >= e) {
        const a = pt(c.g, e, LN),
          b = pt(c.n, 1.05, LN),
          st = c.n.h === c.g.h,
          m = st ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] : c.g.d[0] ? [b[0], a[1]] : [a[0], b[1]];
        c.t = {
          p: [a, m, b],
          l: st ? 2.1 : hyp(m[0] - a[0], m[1] - a[1]) * 0.82 + hyp(b[0] - m[0], b[1] - m[1]) * 0.82,
          n: c.g.b[0] * 10 + c.g.b[1],
          ax: c.g.d[0] ? 1 : 0,
          lf: c.lf,
          d: c.g.h,
        };
        c.s = 0;
      }
    } else {
      if (c.t.p && c.n.h !== c.g.h) v = Math.min(v, 1.35);
      if (c.s >= c.t.l) {
        c.g = c.n;
        c.n = null;
        c.t = null;
        c.s = 1.05;
      }
    }
    c.b = block && c.v < 0.1 ? c.b + dt : 0;
    c.id = c.v < 0.05 && !(!c.t && c.s > P - 2.6 && light(...c.g.b, c.g.d[0] ? 1 : 0) !== 'g') ? (c.id || 0) + dt : 0;
    if (c.b > 3.2 || c.id > 9) {
      c.gh = 2.6;
      c.b = c.id = 0;
    }
    c.v += clamp(v - c.v, -6 * dt, 2.2 * dt);
    if (c.v < 0) c.v = 0;
    c.s += c.v * dt;
    place(c);
  }
  /* ---------- motorista automático (cartão do hub e testes) ---------- */
  function bot(p, dt) {
    if ((p.th = (p.th || 0) - dt) < 0 || !p.path.length) {
      p.th = 0.25;
      p.path = poly(p, p.tg);
    }
    const o = p.path;
    o[0] = [p.x, p.y];
    while (o.length > 2 && hyp(o[1][0] - p.x, o[1][1] - p.y) < 0.35) o.splice(1, 1);
    if (p.at) {
      if (p.wk !== null || p.dt > 0 || (p.wait = (p.wait || 0) + dt) < 0.4) return [0, 0, 0];
      p.go = 0.5;
      p.th = 0.3;
      return [0, 1, 0];
    }
    p.wait = 0;
    if (p.go > 0) {
      p.go -= dt;
      return [-0.25, 1, 0];
    }
    const D = dist(o),
      t = walk(o, 0.75 + p.v * 0.42),
      e = angd(Math.atan2(t[1] - p.y, t[0] - p.x) - p.a);
    let vm = 3.3;
    const a1 = walk(o, 0.4)[2];
    for (const k of [0.8, 1.4, 2, 2.6]) {
      if (k < D && Math.abs(angd(walk(o, k)[2] - a1)) > 0.55) {
        vm = Math.min(vm, 1.45 + k * 0.35);
        break;
      }
    }
    if (Math.abs(e) > 0.5) vm = Math.min(vm, 1.5);
    vm = Math.min(vm, D < 0.3 ? 0 : Math.sqrt(2 * 0.95 * D) * 0.95);
    const f = [Math.cos(p.a), Math.sin(p.a)];
    for (const c of S.cars) {
      const dx = c.x - p.x,
        dy = c.y - p.y,
        s = dx * f[0] + dy * f[1],
        w = Math.abs(-dx * f[1] + dy * f[0]);
      if (s > 0 && s < 2.6 + p.v * 0.5 && w < 0.52) vm = Math.min(vm, Math.max(0, (s - 1.35) * 1.5));
    }
    for (const c of S.bus)
      if (c !== p) {
        const dx = c.x - p.x,
          dy = c.y - p.y,
          s = dx * f[0] + dy * f[1],
          w = Math.abs(-dx * f[1] + dy * f[0]);
        if (s > 0 && s < 3.6 && w < 0.55 && Math.cos(c.a - p.a) > 0) vm = Math.min(vm, Math.max(0, (s - 2.05) * 1.4));
      }
    const ax = Math.abs(f[0]) > 0.7 ? 1 : 0,
      ni = ax ? (f[0] > 0 ? Math.ceil(p.x / P - 0.13) : Math.floor(p.x / P + 0.13)) : Math.round(p.x / P),
      nj = ax ? Math.round(p.y / P) : f[1] > 0 ? Math.ceil(p.y / P - 0.13) : Math.floor(p.y / P + 0.13),
      nd = ax ? Math.abs(ni * P - p.x) : Math.abs(nj * P - p.y);
    if (ni >= 0 && nj >= 0 && nd > 2.3 && nd < 6 && light(ni, nj, ax) !== 'g')
      vm = Math.min(vm, Math.sqrt(Math.max(0, 2 * 1.1 * (nd - 2.5))));
    p.sk = p.v < 0.12 && vm > 0.5 ? (p.sk || 0) + dt : 0;
    if (p.sk > 1.4 || p.rv > 0) {
      p.rv = (p.rv > 0 ? p.rv : 1.1) - dt;
      p.sk = 0;
      return [-Math.sign(e), 0, 1];
    }
    return [clamp(e * 2.3, -1, 1), p.v < vm - 0.08 ? 1 : 0, p.v > vm + 0.14 ? 1 : 0];
  }

  /* ---------- cidade ---------- */
  function scene(g) {
    const { at, B, C } = g,
      l = S.l,
      H_ = PI / 2,
      used = new Map();
    for (const s of S.st) {
      const bi = Math.floor(s.x / P + s.g.r[0] * 0.3),
        bj = Math.floor(s.y / P + s.g.r[1] * 0.3);
      used.set(bi + ',' + bj, 1);
    }
    const tree = (x, y, k) => {
      at(x, 0, y, k);
      C(0, 0.16, 0, 0.08, 0.32, 0.08, '#7a4e2e');
      C(0, 0.5, 0, 0.5, 0.44, 0.5, k > 0.5 ? '#4f9a48' : '#5fab4c', 0, 0.6);
      C(0, 0.8, 0, 0.34, 0.3, 0.34, k > 0.5 ? '#5fab4c' : '#6cba57', 0, 0.35);
    };
    const PALH = ['#e8b48a', '#8fbfb4', '#e08a72', '#ecd9a4', '#a8b6d6', '#d8a2b4', '#b8cc92'],
      PALT = ['#b9aaa0', '#8fa3b5', '#c98f6e', '#d9cdb8', '#7f8fa6', '#a8b8a4'];
    for (let j = 0; j < l.ny; j++)
      for (let i = 0; i < l.nx; i++) {
        const cx = (i + 0.5) * P,
          cy = (j + 0.5) * P,
          k0 = rh(i + 1, j + 3);
        if (used.has(i + ',' + j)) {
          for (const [a, b] of [[0, 0]]) if (k0 > 0.4) tree(cx + a, cy + b, k0);
          continue;
        }
        if (k0 < 0.12) {
          for (let n = 0; n < 7; n++) tree(cx + (rh(n, i) - 0.5) * 3.4, cy + (rh(n + 9, j) - 0.5) * 3.4, rh(n, i + j));
          at(cx, 0, cy);
          C(0, 0.02, 0, 1.3, 0.04, 1.3, '#5fb8dc');
          continue;
        }
        for (let a = 0; a < 2; a++)
          for (let b = 0; b < 2; b++) {
            const h0 = rh(i * 7 + a, j * 5 + b),
              x = cx + (a - 0.5) * 2.05,
              y = cy + (b - 0.5) * 2.05,
              w = 1.45 + h0 * 0.35,
              d = 1.45 + rh(b + i, a + j) * 0.35;
            at(x, 0, y);
            if (l.tall && h0 > 0.25) {
              const f = 3 + Math.floor(h0 * 7),
                h = f * 0.36 + 0.2;
              B(0, h / 2, 0, w, h, d, PALT[((h0 * 97) | 0) % 6]);
              for (let n = 0; n < f; n++)
                B(
                  0,
                  0.28 + n * 0.36,
                  0,
                  w + 0.015,
                  0.15,
                  d + 0.015,
                  n % 3 === 1 ? '#ffe9a8' : '#3d5468',
                  n % 3 === 1 ? 0.35 : 0.05,
                );
              B(0, h + 0.03, 0, w + 0.06, 0.06, d + 0.06, '#6f6a70');
              if (h0 > 0.6) B(0.2, h + 0.16, 0.1, 0.4, 0.24, 0.35, '#8d8890');
            } else {
              const h = 0.62 + rh(a + 3, i + b) * 0.35;
              B(0, h / 2, 0, w, h, d, PALH[((h0 * 89) | 0) % 7]);
              B(
                0,
                h + 0.17,
                0,
                w + 0.18,
                0.36,
                d + 0.18,
                ['#a5503a', '#8a4a3a', '#6b5a78'][((h0 * 31) | 0) % 3],
                0,
                0.35,
              );
              for (const s of [-1, 1]) {
                B(s * (w / 2 + 0.005), 0.34, 0.3, 0.01, 0.24, 0.3, '#4a6b7a', 0.1);
                B(0.3, 0.34, s * (d / 2 + 0.005), 0.3, 0.24, 0.01, '#4a6b7a', 0.1);
                B(-0.3, 0.24, s * (d / 2 + 0.005), 0.24, 0.46, 0.01, '#6b4028');
              }
            }
          }
      }
    for (let j = 0; j <= l.ny; j++)
      for (let i = 0; i <= l.nx; i++) {
        if (lit(i, j))
          for (const [dx, dy] of DR) {
            if (i - dx < 0 || j - dy < 0 || i - dx > l.nx || j - dy > l.ny) continue;
            const g = seg([i - dx, j - dy], [i, j]),
              p = pt(g, P - 1.12, 1.12);
            at(p[0], 0, p[1], g.h);
            C(0, 0.55, 0, 0.05, 1.1, 0.05, D_);
            B(0, 1.12, -0.26, 0.05, 0.05, 0.55, D_);
            B(0, 1.02, -0.45, 0.1, 0.36, 0.13, D_);
          }
        if (i < l.nx && rh(i, j + 20) > 0.35)
          for (const s of [-1, 1]) {
            if (j + s * 0.2 < 0 || j + s * 0.2 > l.ny) continue;
            tree((i + 0.5) * P + (rh(i, j) - 0.5) * 3, j * P + s * 1.22, rh(j, i));
          }
      }
    /* linhas pintadas no asfalto */
    for (const ln of S.lines)
      if (ln.on)
        for (const g of ln.g) {
          const a = pt(g, P / 2, LN + (S.lines.length > 1 ? (ln === S.lines[0] ? -0.07 : 0.07) : 0));
          at(a[0], 0, a[1], g.h);
          B(0, 0.006, 0, P - 1.7, 0.012, 0.07, ln.c, 0.55);
        }
    for (const s of S.st) {
      if (!l.free && !S.lines[s.li].on) continue;
      const c = TIPO[s.k].c;
      at(s.x, 0, s.y, s.g.h);
      B(0, 0.008, 0, 2.7, 0.016, 0.66, '#3a6fa8', 0.1);
      for (const q of [-1, 1]) {
        B(q * 1.33, 0.012, 0, 0.05, 0.018, 0.66, '#ffffff', 0.4);
        B(0, 0.012, q * 0.32, 2.7, 0.018, 0.035, '#ffffff', 0.4);
      }
      /* abrigo */ B(0, 0.42, 0.56, 1.1, 0.7, 0.03, '#a8d4e4', 0.1);
      for (const q of [-1, 1]) C(q * 0.55, 0.4, 0.5, 0.035, 0.8, 0.035, D_);
      B(0, 0.82, 0.44, 1.25, 0.05, 0.36, c, 0.1);
      C(0.95, 0.55, 0.4, 0.035, 1.1, 0.035, D_);
      B(0.95, 1.12, 0.4, 0.05, 0.3, 0.3, c, 0.35);
      mark(g, s);
    }
    const m = 2.6;
    for (let i = -1; i <= l.nx; i++)
      for (const y of [-m - 0.4, l.ny * P + m + 0.4])
        for (let n = 0; n < 2; n++)
          tree((i + 0.3 + n * 0.5 + rh(i, n) * 0.2) * P, y + (rh(n, i) - 0.5) * 1.6, rh(i + n, 3));
    for (let j = -1; j <= l.ny; j++)
      for (const x of [-m - 0.4, l.nx * P + m + 0.4])
        for (let n = 0; n < 2; n++)
          tree(x + (rh(n, j) - 0.5) * 1.6, (j + 0.3 + n * 0.5 + rh(j, n) * 0.2) * P, rh(j + n, 7));
  }
  /* prédio de referência atrás do ponto, na cor do ícone; +X é o sentido da rua, +Z fica para dentro da quadra */
  function mark(g, s) {
    const { at, B, C } = g,
      c = TIPO[s.k].c,
      o = pt(s.g, P / 2, IN + 1.35),
      k = s.k;
    at(o[0], 0, o[1], s.g.h);
    const f = -0.76,
      win = (x, y, w = 0.34) => B(x, y, f - 0.005, w, 0.26, 0.01, '#3d5468', 0.1);
    if (k === 'parque') {
      B(0, 0.02, 0, 3.2, 0.03, 1.7, '#79b85a');
      C(0, 0.05, 0, 0.9, 0.06, 0.9, '#5fb8dc', 0.1);
      C(0, 0.2, 0, 0.2, 0.3, 0.2, '#e8e2d8');
      C(0, 0.4, 0, 0.1, 0.2, 0.1, '#bff0ff', 0.5);
      for (const x of [-1.3, 1.3]) {
        C(x, 0.2, 0, 0.09, 0.4, 0.09, '#7a4e2e');
        C(x, 0.62, 0, 0.7, 0.6, 0.7, '#4f9a48', 0, 0.5);
      }
      B(0, 0.9, f - 0.15, 1.5, 0.22, 0.06, c, 0.3);
      for (const q of [-1, 1]) C(q * 0.7, 0.45, f - 0.15, 0.05, 0.9, 0.05, D_);
      return;
    }
    if (k === 'estadio') {
      C(0, 0.45, 0.1, 2.7, 0.9, 1.9, '#e8e2d8', 0, 1.12);
      C(0, 0.92, 0.1, 2.85, 0.12, 2, c, 0.2);
      C(0, 0.99, 0.1, 2.3, 0.02, 1.5, '#5fa83f');
      for (const x of [-1.3, 1.3]) {
        C(x, 0.9, f, 0.05, 1.8, 0.05, D_);
        B(x, 1.8, f, 0.36, 0.2, 0.08, '#fff4c0', 0.9);
      }
      return;
    }
    const h = k === 'hospital' ? 1.7 : k === 'casa' ? 0.8 : 1.15;
    B(
      0,
      h / 2,
      0,
      k === 'casa' ? 1.7 : 2.7,
      h,
      1.5,
      k === 'hospital'
        ? '#f3f1ec'
        : k === 'escola'
          ? '#f0d27a'
          : k === 'mercado'
            ? '#dbe7ee'
            : k === 'cinema'
              ? '#5a3a56'
              : k === 'cafe'
                ? '#f0dcc0'
                : '#f0b98a',
    );
    if (k === 'casa') {
      B(0, h + 0.22, 0, 1.95, 0.46, 1.75, '#a5503a', 0, 0.3);
      B(0, 0.28, f - 0.005, 0.32, 0.54, 0.01, '#6b4028');
      win(-0.5, 0.42);
      win(0.5, 0.42);
      return;
    }
    B(0, h + 0.04, 0, 2.8, 0.08, 1.6, c, 0.1);
    B(0, 0.3, f - 0.005, 0.5, 0.58, 0.01, '#3d5468', 0.15);
    for (const x of [-1, -0.6, 0.6, 1]) win(x, 0.42, 0.28);
    if (h > 1.4) for (const x of [-1, -0.5, 0, 0.5, 1]) win(x, 1.05, 0.28);
    const y = h - 0.2;
    B(0, y, f - 0.03, 1.5, 0.32, 0.05, c, 0.45);
    if (k === 'hospital') {
      B(0, h + 0.4, f + 0.2, 0.14, 0.5, 0.12, '#e2483d', 0.6);
      B(0, h + 0.4, f + 0.2, 0.5, 0.14, 0.12, '#e2483d', 0.6);
    }
    if (k === 'escola') {
      C(1.2, 1.1, f - 0.1, 0.04, 2.2, 0.04, D_);
      B(1.42, 2, f - 0.1, 0.42, 0.26, 0.02, '#3f9f4a', 0.2);
    }
    if (k === 'mercado')
      for (let i = 0; i < 6; i++) B(-1.12 + i * 0.45, 0.72, f - 0.16, 0.45, 0.05, 0.34, i % 2 ? '#ffffff' : c, 0.1);
    if (k === 'cinema')
      for (let i = 0; i < 9; i++) B(-0.68 + i * 0.17, y + 0.21, f - 0.05, 0.06, 0.06, 0.04, '#ffe14a', 1);
    if (k === 'cafe') {
      B(0, 0.74, f - 0.18, 2.4, 0.05, 0.36, '#e0803a', 0.1);
      C(-0.95, h + 0.3, 0.0, 0.34, 0.4, 0.34, '#fff4dc');
      C(-0.95, h + 0.52, 0, 0.36, 0.05, 0.36, '#8a5a34');
    }
  }
  /* pessoa pequena */
  const SHIRT = ['#e8795a', '#5fb08a', '#8f7fd6', '#e0b040', '#5f94c8', '#d67fa8', '#7a8a4a', '#c0564a'],
    SKIN = ['#d99a6c', '#8a5a3c', '#f0c39a', '#b57a50'],
    HAIR = ['#2b1a14', '#5a3217', '#1a1a22', '#c98a3a'];
  function person(g, x, y, a, s, k, h = 0, j = 0) {
    const { at, B } = g;
    at(x, j, y, a, 0.52);
    const w = Math.sin(h) * 0.12;
    for (const q of [-1, 1]) B(w * q, 0.12, q * 0.07, 0.09, 0.24, 0.09, '#3f4a63');
    B(0, 0.36, 0, 0.17, 0.26, 0.28, SHIRT[s]);
    B(0, 0.59, 0, 0.19, 0.19, 0.2, SKIN[k]);
    B(-0.01, 0.7, 0, 0.21, 0.06, 0.22, HAIR[(s + k) % 4]);
  }
  function busM(g, p) {
    const { at, B, C, shadow } = g,
      c = COR[p.c],
      f = [Math.cos(p.a), Math.sin(p.a)],
      rl = clamp(p.lat * 0.022, -0.12, 0.12) + (p.shk > 0 ? Math.sin(S.time * 50) * 0.04 : 0),
      bob = Math.sin(S.time * 14 + p.i) * 0.004;
    at(p.x, 0, p.y, p.a);
    B(0, 0.009, 0, 1.85, 0.004, 0.66, '#000000', -1);
    for (const x of [-0.55, 0.55]) for (const z of [-1, 1]) C(x, 0.1, z * 0.22, 0.2, 0.07, 0.2, D_, 0, 1, 1, PI / 2);
    at(p.x, bob, p.y, p.a, 1, rl);
    B(0, 0.36, 0, 1.74, 0.5, 0.52, c);
    B(0, 0.62, 0, 1.7, 0.03, 0.5, '#fff6e4');
    B(-0.2, 0.67, 0, 0.7, 0.07, 0.34, '#e8dcc8');
    B(0, 0.44, 0, 1.755, 0.19, 0.535, '#2a3b4c', 0.05);
    for (const x of [-0.55, -0.18, 0.19, 0.56]) B(x, 0.44, 0, 0.05, 0.2, 0.54, c);
    B(0, 0.22, 0, 1.75, 0.05, 0.53, '#fff6e4', 0.1);
    B(0.873, 0.43, 0, 0.012, 0.24, 0.46, '#3a5268', 0.1);
    B(0.876, 0.585, 0, 0.012, 0.075, 0.36, S.l.free ? '#ffd84a' : TIPO[p.tg.k].c, 0.9);
    for (const z of [-1, 1]) {
      B(0.876, 0.2, z * 0.18, 0.012, 0.07, 0.1, '#fff4c0', 0.9);
      B(-0.876, 0.22, z * 0.19, 0.012, 0.09, 0.1, p.br ? '#ff2a1a' : '#8a2018', p.br ? 1 : 0.2);
      B(0.84, 0.5, z * 0.31, 0.05, 0.12, 0.04, D_);
    }
    B(-0.874, 0.45, 0, 0.012, 0.18, 0.4, '#2a3b4c');
    /* porta do lado direito */ const d = p.door;
    B(0.5, 0.33, 0.266, 0.26, 0.42, 0.012, d > 0.1 ? '#ffe9a8' : '#2a3b4c', d > 0.1 ? 0.7 : 0);
    for (const z of [-1, 1]) B(0.5 + z * (0.065 + d * 0.13), 0.33, 0.28, 0.12, 0.42, 0.014, '#fff6e4');
    /* cabeças nas janelas mostram a lotação */ const n = Math.min(8, Math.ceil((p.on.length / p.cap) * 8));
    for (let i = 0; i < n; i++) {
      const e = p.on[i % p.on.length];
      B(-0.68 + (i >> 1) * 0.36, 0.45, (i & 1 ? 1 : -1) * 0.2, 0.1, 0.13, 0.1, SKIN[e.k]);
      B(-0.68 + (i >> 1) * 0.36, 0.52, (i & 1 ? 1 : -1) * 0.2, 0.11, 0.03, 0.11, HAIR[e.l % 4]);
    }
  }
  function build(g) {
    const { at, B, C, own } = g,
      t = S.time,
      l = S.l;
    for (const c of S.cars) {
      const w = c.hit > 0 ? Math.sin(t * 40) * 0.05 * c.hit : 0;
      at(c.x, 0, c.y, c.a);
      B(0, 0.009, 0, 0.78, 0.004, 0.4, '#000000', -1);
      for (const x of [-0.22, 0.22])
        for (const z of [-1, 1]) C(x, 0.075, z * 0.14, 0.15, 0.06, 0.15, D_, 0, 1, 1, PI / 2);
      at(c.x, 0, c.y, c.a, 1, w);
      if (c.k) {
        B(-0.08, 0.28, 0, 0.46, 0.36, 0.34, '#f3efe6');
        B(0.24, 0.2, 0, 0.2, 0.24, 0.32, c.c);
        B(0.3, 0.26, 0, 0.1, 0.12, 0.3, '#2a3b4c');
      } else {
        B(0, 0.15, 0, 0.7, 0.15, 0.33, c.c);
        B(-0.03, 0.27, 0, 0.4, 0.13, 0.29, '#2a3b4c', 0.05, 0.82);
        B(-0.03, 0.34, 0, 0.31, 0.02, 0.23, c.c);
      }
      for (const z of [-1, 1]) {
        B(0.352, 0.15, z * 0.11, 0.01, 0.05, 0.07, '#fff4c0', 0.8);
        B(-0.352, 0.15, z * 0.11, 0.01, 0.05, 0.07, c.v < 0.3 ? '#ff2a1a' : '#8a2018', c.v < 0.3 ? 1 : 0.2);
      }
    }
    if (l.lights)
      for (let j = 0; j <= l.ny; j++)
        for (let i = 0; i <= l.nx; i++)
          if (lit(i, j))
            for (const [dx, dy] of DR) {
              if (i - dx < 0 || j - dy < 0 || i - dx > l.nx || j - dy > l.ny) continue;
              const s = seg([i - dx, j - dy], [i, j]),
                p = pt(s, P - 1.12, 1.12),
                v = light(i, j, dx ? 1 : 0),
                k = { r: 0, y: 1, g: 2 }[v];
              at(p[0], 0, p[1], s.h);
              B(-0.055, 1.13 - k * 0.11, -0.45, 0.012, 0.1, 0.1, ['#ff3a2a', '#ffd02a', '#3aff8a'][k], 1);
            }
    for (const s of S.st) {
      if (!l.free && !S.lines[s.li].on) continue;
      s.q.forEach((e, i) => {
        const o = pt(s.g, P / 2 + 0.75 - (i % 5) * 0.36, 1.02 + 0.42 + ((i / 5) | 0) * 0.17 - e.in * 0.6);
        person(
          g,
          o[0],
          o[1],
          s.g.h - PI / 2,
          e.l,
          e.k,
          e.in > 0 ? t * 14 : 0,
          e.w > 60 ? Math.abs(Math.sin(t * 8 + i)) * 0.04 : 0,
        );
      });
      if (s.out)
        for (const o of s.out) {
          o.l -= 0.016;
          const u = 1 - o.l / 1.6,
            b = pt(s.g, P / 2 + 0.5 + u * 0.9, 1.3 + Math.min(0.45, u * 1.2));
          person(g, b[0], b[1], s.g.h, o.s, o.k, t * 14);
        }
    }
    for (const p of S.bus) busM(g, p);
    /* setas até o próximo ponto: cada pessoa vê só as suas */
    if (S.ph !== 'fim')
      for (const p of S.bus) {
        if (S.demo) continue;
        own(50 + p.i);
        if ((p.pth -= 1) <= 0) {
          p.pth = 12;
          p.way = poly(p, p.tg);
          p.wd = dist(p.way);
        }
        p.way[0] = [p.x, p.y];
        const c = TIPO[p.tg.k].c,
          n = Math.min(9, Math.floor((p.wd - 0.4) / 0.95)),
          ph = (t * 1.1) % 1;
        for (let i = 0; i < n; i++) {
          const d = 1.15 + (i + ph) * 0.95;
          if (d > p.wd - 0.3) break;
          const w = walk(p.way, d);
          at(w[0], 0, w[1], w[2]);
          for (const q of [-1, 1]) B(-0.02, 0.022, q * 0.1, 0.32, 0.02, 0.1, c, 1, 1, 2, q * 0.75);
        }
        at(p.tg.x, 1.75 + Math.sin(t * 3) * 0.08, p.tg.y, t * 1.4);
        C(0, 0, 0, 0.44, 0.5, 0.44, c, 0.8, 0.06, 1, PI);
        C(0, 0.27, 0, 0.46, 0.05, 0.46, '#ffffff', 0.6);
        own(-1);
      }
    for (const a of S.pa) {
      at(a.x, a.z, a.y, a.l * 9);
      B(0, 0, 0, a.s, a.s, a.s, a.c, 0.7);
    }
  }
  /* ---------- desenho ---------- */
  function shot(p, r, dem) {
    const as = r[2] / r[3],
      ty = as > 1 ? 0.52 : clamp(0.5 / as, 0.52, 0.8),
      d0 = dem ? 3.1 : 2.75 + (p.cv || 0) * 0.12,
      a = p.cam + (dem ? Math.sin(S.time * 0.25) * 0.5 + 0.35 : 0),
      h0 = dem ? 1.5 : 1.42,
      pi = dem ? 0.3 : 0.29,
      inb = (q) => {
        const x = p.x - Math.cos(a) * q,
          y = p.y - Math.sin(a) * q,
          u = x - Math.floor(x / P) * P,
          v = y - Math.floor(y / P) * P;
        return (
          x > 0 &&
          y > 0 &&
          x < S.l.nx * P &&
          y < S.l.ny * P &&
          u > IN - 0.1 &&
          u < P - IN + 0.1 &&
          v > IN - 0.1 &&
          v < P - IN + 0.1
        );
      };
    let dw = d0;
    while (dw > 1.3 && (inb(dw) || inb(dw * 0.8))) dw -= 0.15;
    if (dem) p.cd = d0;
    else p.cd = (p.cd || dw) + (dw - (p.cd || dw)) * (dw < (p.cd || dw) ? 0.3 : 0.05);
    const d = p.cd,
      h = h0 + (d0 - d) * 0.32,
      c = {
        x: p.x - Math.cos(a) * d,
        y: p.y - Math.sin(a) * d,
        eye: h + (p.shk > 0 && !calm ? Math.sin(S.time * 60) * 0.03 : 0),
        a,
        p: pi,
        L: ty * as,
        ty,
        li: 15,
        r: 0,
      };
    p.c3 = c;
    GX.shot(c, r, THEMES[S.q], { fg: 0.13, fd: [P, RW], sz: [S.l.nx * P, S.l.ny * P], me: dem ? -9 : p.i });
  }
  function scene2(r) {
    GX.dynamic(build);
    shot(S.bus[0], r, true);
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
    if (state !== 'play') engine(true);
    GX.dynamic(build);
    const rs = rects(S.bus.length);
    S.bus.forEach((p, i) => {
      p.rc = p.h.rc = rs[i];
      shot(p, rs[i]);
    });
    X.setTransform(DPR, 0, 0, DPR, 0, 0);
    X.clearRect(0, 0, W, H);
    if (state === 'res') return;
    S.bus.forEach((p) => {
      X.save();
      X.beginPath();
      X.rect(...p.rc);
      X.clip();
      hud(p);
      X.restore();
    });
    for (let i = S.bus.length; i < rs.length; i++) {
      const r = rs[i],
        s = Math.min((r[2] * 0.8) / (S.l.nx * P + 3), (r[3] * 0.72) / (S.l.ny * P + 3));
      X.fillStyle = '#2b1720';
      X.fillRect(...r);
      map(null, r[0] + r[2] / 2 - ((S.l.nx * P + 3) * s) / 2, r[1] + r[3] * 0.56 - ((S.l.ny * P + 3) * s) / 2, s, true);
    }
    if (S.bus.length > 1) {
      X.fillStyle = '#160a10';
      for (const r of rs) {
        X.fillRect(r[0] - 1.5, r[1], 3, r[3]);
        X.fillRect(r[0], r[1] - 1.5, r[2], 3);
      }
    }
    top();
    if (S.msgT > 0) txt(S.msg, W / 2, H * 0.48, Math.min(W * 0.075, 60), '#ffeecb', 'center', 1, W * 0.94);
  }
  /* ícones dos destinos */
  const GLY = {
    casa(g) {
      g.beginPath();
      g.moveTo(32, 10);
      g.lineTo(56, 31);
      g.lineTo(49, 31);
      g.lineTo(49, 53);
      g.lineTo(15, 53);
      g.lineTo(15, 31);
      g.lineTo(8, 31);
      g.fill();
      g.fillStyle = TIPO.casa.c;
      g.fillRect(27, 37, 10, 16);
    },
    escola(g) {
      g.beginPath();
      g.moveTo(32, 13);
      g.lineTo(60, 26);
      g.lineTo(32, 39);
      g.lineTo(4, 26);
      g.fill();
      g.beginPath();
      g.moveTo(17, 36);
      g.lineTo(32, 43);
      g.lineTo(47, 36);
      g.lineTo(47, 47);
      g.quadraticCurveTo(32, 57, 17, 47);
      g.fill();
      g.fillRect(53, 27, 4, 18);
    },
    mercado(g) {
      g.lineWidth = 5;
      g.lineCap = g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(7, 13);
      g.lineTo(15, 13);
      g.lineTo(22, 41);
      g.lineTo(49, 41);
      g.stroke();
      g.beginPath();
      g.moveTo(17, 19);
      g.lineTo(56, 19);
      g.lineTo(50, 36);
      g.lineTo(21, 36);
      g.fill();
      for (const x of [25, 46]) {
        g.beginPath();
        g.arc(x, 51, 5, 0, TAU);
        g.fill();
      }
    },
    hospital(g) {
      g.fillRect(25, 10, 14, 44);
      g.fillRect(10, 25, 44, 14);
    },
    parque(g) {
      g.beginPath();
      g.arc(32, 20, 13, 0, TAU);
      g.arc(21, 31, 12, 0, TAU);
      g.arc(43, 31, 12, 0, TAU);
      g.fill();
      g.fillRect(28, 34, 8, 21);
    },
    estadio(g) {
      g.beginPath();
      g.arc(32, 32, 23, 0, TAU);
      g.fill();
      g.fillStyle = TIPO.estadio.c;
      g.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = -PI / 2 + (i * TAU) / 5;
        g.lineTo(32 + Math.cos(a) * 10, 32 + Math.sin(a) * 10);
      }
      g.fill();
      g.strokeStyle = TIPO.estadio.c;
      g.lineWidth = 4;
      for (let i = 0; i < 5; i++) {
        const a = -PI / 2 + (i * TAU) / 5;
        g.beginPath();
        g.moveTo(32 + Math.cos(a) * 10, 32 + Math.sin(a) * 10);
        g.lineTo(32 + Math.cos(a) * 23, 32 + Math.sin(a) * 23);
        g.stroke();
      }
    },
    cinema(g) {
      g.fillRect(9, 28, 46, 26);
      g.save();
      g.translate(9, 26);
      g.rotate(-0.2);
      g.fillRect(0, -10, 46, 10);
      g.fillStyle = TIPO.cinema.c;
      for (const x of [7, 20, 33]) {
        g.beginPath();
        g.moveTo(x, -10);
        g.lineTo(x + 6, -10);
        g.lineTo(x + 1, 0);
        g.lineTo(x - 5, 0);
        g.fill();
      }
      g.restore();
      g.fillStyle = TIPO.cinema.c;
      g.beginPath();
      g.moveTo(27, 34);
      g.lineTo(40, 41);
      g.lineTo(27, 48);
      g.fill();
    },
    cafe(g) {
      g.beginPath();
      g.ellipse(32, 36, 25, 16, 0, 0, TAU);
      g.fill();
      g.strokeStyle = TIPO.cafe.c;
      g.lineWidth = 5;
      g.lineCap = 'round';
      for (const x of [20, 32, 44]) {
        g.beginPath();
        g.moveTo(x - 3, 29);
        g.lineTo(x + 3, 41);
        g.stroke();
      }
    },
  };
  const CHIP = {};
  for (const k in TIPO) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    g.scale(2, 2);
    g.fillStyle = D_;
    g.beginPath();
    g.roundRect(0, 0, 64, 64, 17);
    g.fill();
    g.fillStyle = TIPO[k].c;
    g.beginPath();
    g.roundRect(3.5, 3.5, 57, 57, 14);
    g.fill();
    g.fillStyle = g.strokeStyle = '#ffffff';
    g.translate(6.4, 6.4);
    g.scale(0.8, 0.8);
    GLY[k](g);
    CHIP[k] = c;
  }
  const chip = (k, x, y, z) => {
    X.imageSmoothingEnabled = true;
    X.drawImage(CHIP[k], x - z / 2, y - z / 2, z, z);
  };
  function proj(c, r, x, y, z) {
    const dx = x - c.x,
      dy = y - c.y,
      ca = Math.cos(c.a),
      sa = Math.sin(c.a),
      u = z - c.eye,
      f = dx * ca + dy * sa,
      D = f * Math.cos(c.p) - u * Math.sin(c.p);
    return [
      r[0] + (r[2] / 2) * (1 + (-dx * sa + dy * ca) / (D * c.L)),
      r[1] + (r[3] / 2) * (1 - (f * Math.sin(c.p) + u * Math.cos(c.p)) / (D * c.ty)),
      D,
    ];
  }
  /* minimapa: ruas em imagem pronta, o resto por cima */
  function map(p, x, y, s, big) {
    const l = S.l,
      o = 1.5;
    if (!S.map) {
      const c = (S.map = document.createElement('canvas')),
        k = 8;
      c.width = (l.nx * P + 3) * k;
      c.height = (l.ny * P + 3) * k;
      const g = c.getContext('2d');
      g.scale(k, k);
      g.translate(o, o);
      g.fillStyle = '#3f3a48';
      g.fillRect(-1.5, -1.5, l.nx * P + 3, l.ny * P + 3);
      g.lineCap = 'round';
      g.strokeStyle = '#8d8798';
      g.lineWidth = 1.3;
      for (let i = 0; i <= l.nx; i++) {
        g.beginPath();
        g.moveTo(i * P, 0);
        g.lineTo(i * P, l.ny * P);
        g.stroke();
      }
      for (let j = 0; j <= l.ny; j++) {
        g.beginPath();
        g.moveTo(0, j * P);
        g.lineTo(l.nx * P, j * P);
        g.stroke();
      }
      S.lines.forEach((ln, i) => {
        if (!ln.on) return;
        g.strokeStyle = ln.c;
        g.lineWidth = 0.75;
        g.lineJoin = 'round';
        g.beginPath();
        for (const e of ln.g) g.lineTo(e.a[0] * P + (i ? 0.35 : -0.1), e.a[1] * P + (i ? 0.35 : -0.1));
        g.closePath();
        g.stroke();
      });
    }
    X.globalAlpha = 0.92;
    X.imageSmoothingEnabled = true;
    X.drawImage(S.map, x, y, (l.nx * P + 3) * s, (l.ny * P + 3) * s);
    X.globalAlpha = 1;
    const q = (a, b) => [x + (a + o) * s, y + (b + o) * s],
      z = Math.max(big ? 20 : 12, s * 3);
    for (const e of S.st) {
      if (!l.free && !S.lines[e.li].on) continue;
      const c = q(e.x, e.y),
        t = p && p.tg === e;
      chip(e.k, c[0], c[1], z * (t ? 1.25 + (calm ? 0 : Math.sin(S.time * 6) * 0.12) : 1));
      if (big || l.free) txt(e.q.length, c[0] + z * 0.55, c[1] + z * 0.62, Math.max(10, z * 0.6), '#ffeecb', 'center');
    }
    for (const b of S.bus) {
      const c = q(b.x, b.y);
      X.save();
      X.translate(c[0], c[1]);
      X.rotate(b.a);
      X.fillStyle = COR[b.c];
      X.strokeStyle = '#fff';
      X.lineWidth = b === p ? 2 : 1;
      const w = Math.max(5, s * 1.6);
      X.beginPath();
      X.moveTo(w, 0);
      X.lineTo(-w * 0.8, w * 0.7);
      X.lineTo(-w * 0.8, -w * 0.7);
      X.closePath();
      X.fill();
      X.stroke();
      X.restore();
    }
  }
  function hud(p) {
    const r = p.rc,
      [x, y, w, h] = r,
      u = clamp(Math.min(w, h * 1.3) / 25, 10.5, 24),
      tc = p.h.dev[0] === 't',
      one = S.bus.length === 1,
      ty = y < 4 ? env.t + (one ? u * 3.4 : clamp(Math.min(W, H * 1.3) / 34, 11.5, 24) * 2.3 + 8) : 0,
      c = COR[p.c];
    /* ícone e fila em cima de cada ponto visível */
    for (const s of S.st) {
      if (!S.l.free && s.li !== p.li) continue;
      const a = proj(p.c3, r, s.x, s.y, 1.35);
      if (a[2] < 1 || a[2] > 17 || a[0] < x - 20 || a[0] > x + w + 20) continue;
      const z = clamp((u * 9) / a[2], u * 1.1, u * 2.3);
      chip(s.k, a[0], a[1], z);
      if (s.q.length) txt(s.q.length, a[0] + z * 0.75, a[1] + z * 0.35, z * 0.62, '#ffeecb');
    }
    /* destino */
    const k = TIPO[p.tg.k],
      bw = u * 10.4,
      bx = x + u * 0.5,
      by = y + ty + u * 0.5;
    X.fillStyle = 'rgba(22,10,16,.86)';
    X.beginPath();
    X.roundRect(bx, by, bw, u * 2.7, u * 0.4);
    X.fill();
    chip(p.tg.k, bx + u * 1.45, by + u * 1.35, u * 2.1);
    X.font = F(u * 1.05);
    X.textAlign = 'left';
    X.textBaseline = 'alphabetic';
    X.fillStyle = '#fff6e4';
    X.fillText(k.n, bx + u * 2.8, by + u * 1.15);
    X.fillStyle = '#ffd84a';
    X.font = F(u * 0.95);
    X.fillText(
      p.at === p.tg ? 'Você chegou' : Math.max(0, Math.round(((p.wd || 0) * 6) / 10) * 10) + ' m',
      bx + u * 2.8,
      by + u * 2.2,
    );
    /* direção do destino quando está atrás */
    const g = {};
    for (const e of p.on) g[e.d.k] = (g[e.d.k] || 0) + 1;
    let px = bx;
    const py = by + u * 3.1,
      ks = Object.keys(g);
    X.fillStyle = 'rgba(22,10,16,.72)';
    const pw = Math.max(u * 4.4, ks.length * u * 2.5 + u * 3.4);
    X.beginPath();
    X.roundRect(bx, py, Math.min(pw, w - u), u * 1.9, u * 0.4);
    X.fill();
    txt(
      p.on.length + '/' + p.cap,
      px + u * 0.45,
      py + u * 1.35,
      u * 1.05,
      p.on.length >= p.cap ? '#ff9a7a' : '#ffeecb',
    );
    px += u * 3.3;
    for (const d of ks) {
      chip(d, px + u * 0.7, py + u * 0.95, u * 1.4);
      txt(g[d], px + u * 1.5, py + u * 1.35, u * 0.9, '#ffeecb');
      px += u * 2.5;
    }
    /* botões do controle: ficam à esquerda, sem cobrir o mapa */
    let lg = 0;
    if (p.h.dev[0] === 'g') {
      const mw = Math.min(w, h) >= 230 ? (S.l.nx * P + 3) * clamp((Math.min(w, h) * 0.3) / (S.l.nx * P), 1.7, 5) : 0;
      lg = legend(
        S.l.free ? PAD_FREE : PAD,
        x + u * 0.5,
        y + h - 4 - (y + h > H - 4 ? env.b : 0),
        clamp(u * 0.8, 10, 20),
        w - mw - u * 1.8,
        true,
      );
    }
    /* conforto */
    const cw = u * 6.6,
      cx = tc ? bx + u * 1.9 : x + w / 2 - cw / 2 + u,
      cy = tc ? py + u * 2.9 : y + h - u * 1.5 - (y + h > H - 4 ? env.b : 0) - lg,
      m = p.cf > 65 ? 1 : p.cf > 32 ? 0 : -1;
    X.fillStyle = 'rgba(22,10,16,.85)';
    X.fillRect(cx - 3, cy - 3, cw + 6, u * 0.75 + 6);
    X.fillStyle = m > 0 ? '#35c48a' : m === 0 ? '#f2b632' : '#ff5b45';
    X.fillRect(cx, cy, (cw * p.cf) / 100, u * 0.75);
    face2(cx - u * 1.05, cy + u * 0.37, u * 0.85, m);
    if (p.wt > 0) txt(p.why, cx + cw / 2, cy + (tc ? u * 1.9 : -u * 0.6), u * 0.95, '#ff9a7a', 'center');
    if (S.vs || S.bus.length > 1)
      txt(NOME[p.c] + (S.vs ? '  ' + p.h.pts : ''), x + w - u * 0.6, by + u * 1.2, u * 1.15, c, 'right');
    if (p.at && p.door > 0.5) {
      const t =
        p.wk === 'd'
          ? 'Desembarcando…'
          : p.wk === 'e'
            ? 'Embarcando…'
            : p.on.length >= p.cap && p.at.q.length
              ? 'Lotado! Pode sair'
              : 'Tudo certo, pode sair';
      txt(t, x + w / 2, y + h * 0.36, u * 1.2, p.wk ? '#ffeecb' : '#57e0b0', 'center');
    }
    p.pop.forEach((e, i) =>
      txt(e.t, x + w / 2, y + h * 0.47 - (1.4 - e.l) * u * 1.6 - i * u * 1.2, u * 1.35, e.c, 'center'),
    );
    if (p.h.lost) txt('Controle desconectado', x + w / 2, y + h * 0.5, u * 1.2, '#ff5b45', 'center');
    if (Math.min(w, h) >= 230) {
      const s = clamp((Math.min(w, h) * 0.3) / (S.l.nx * P), 1.7, 5),
        mw = (S.l.nx * P + 3) * s,
        mh = (S.l.ny * P + 3) * s;
      map(p, x + w - mw - u * 0.6, tc ? y + ty + u * (one ? 1.2 : 4) : y + h - mh - u * 0.6, s);
    }
    if (S.ph === 'ko' && (y < 4 || S.bus.length < 3)) {
      const n = Math.ceil(S.pt - 0.6);
      if (n > 0 && n < 4 && S.pt < 3.6) txt(n, x + w / 2, y + h * 0.62, u * 4, '#ffeecb', 'center', 1);
    }
    if (tc) {
      const b = btns(p.h),
        ci = (q, a, s, k) => {
          X.beginPath();
          X.arc(q[0], q[1], q[2], 0, TAU);
          X.fillStyle = a;
          X.fill();
          X.lineWidth = 3;
          X.strokeStyle = c;
          X.stroke();
          txt(s, q[0], q[1] + q[2] * k * 0.35, q[2] * k, '#ffeecb', 'center');
        };
      ci(b.fire, 'rgba(15,111,107,.85)', 'Acelera', 0.46);
      ci(b.sw, 'rgba(200,50,36,.85)', 'Freio', 0.56);
      ci(b.chg, 'rgba(22,10,16,.8)', S.l.free ? 'Destino' : 'Pular', 0.48);
      if (x + w >= W - 1 && y < 1) ci(b.pause, 'rgba(22,10,16,.75)', 'II', 1);
      let st = b.stick,
        kx = 0;
      for (const q of touches.values())
        if (q.p === p.h && q.m === 'mv') {
          st = [q.x0, q.y0, st[2]];
          kx = clamp((q.x - q.x0) / st[2], -1, 1);
        }
      X.beginPath();
      X.arc(st[0], st[1], st[2], 0, TAU);
      X.fillStyle = 'rgba(22,10,16,.35)';
      X.fill();
      X.strokeStyle = c;
      X.lineWidth = 3;
      X.stroke();
      X.save();
      X.translate(st[0], st[1]);
      X.rotate(kx * 1.6);
      X.strokeStyle = 'rgba(255,238,203,.85)';
      X.lineWidth = st[2] * 0.14;
      X.beginPath();
      X.arc(0, 0, st[2] * 0.62, 0, TAU);
      X.moveTo(-st[2] * 0.62, 0);
      X.lineTo(st[2] * 0.62, 0);
      X.moveTo(0, 0);
      X.lineTo(0, st[2] * 0.62);
      X.stroke();
      X.restore();
    }
  }
  const pad = (y) => [
      [['LS'], 'Virar'],
      [['A', 'RT'], 'Acelera'],
      [['X'], 'Freio'],
      [['Y'], y],
      [['Start'], 'Pausa'],
    ],
    PAD = pad('Buzina'),
    PAD_FREE = pad('Buzina e destino');
  function face2(x, y, q, m) {
    X.fillStyle = m > 0 ? '#35c48a' : m === 0 ? '#f2b632' : '#ff5b45';
    X.beginPath();
    X.arc(x, y, q, 0, TAU);
    X.fill();
    X.lineWidth = 2;
    X.strokeStyle = D_;
    X.stroke();
    X.fillStyle = D_;
    for (const s of [-1, 1]) {
      X.beginPath();
      X.arc(x + s * q * 0.35, y - q * 0.2, q * 0.13, 0, TAU);
      X.fill();
    }
    X.lineWidth = q * 0.17;
    X.lineCap = 'round';
    X.beginPath();
    if (m > 0) X.arc(x, y + q * 0.05, q * 0.48, 0.15 * PI, 0.85 * PI);
    else if (m < 0) X.arc(x, y + q * 0.72, q * 0.42, 1.2 * PI, 1.8 * PI);
    else {
      X.moveTo(x - q * 0.35, y + q * 0.35);
      X.lineTo(x + q * 0.35, y + q * 0.35);
    }
    X.stroke();
  }
  /* tempo e meta do time, no alto e no meio */
  function top() {
    const u = clamp(Math.min(W, H * 1.3) / 34, 11.5, 24),
      pt = env.t,
      T = Math.max(0, Math.ceil(S.t)),
      tm = ((T / 60) | 0) + ':' + String(T % 60).padStart(2, '0'),
      bw = S.vs ? u * 5 : u * 13.4,
      tc = S.hum.some((p) => p.h.dev[0] === 't'),
      x = tc && W < 560 ? 8 : W / 2 - bw / 2,
      y = pt + 6;
    X.fillStyle = 'rgba(22,10,16,.9)';
    X.fillRect(x, y, bw, u * 2.3);
    txt(tm, x + u * 2.5, y + u * 1.65, u * 1.5, T < 11 && (S.time * 3) & 1 ? '#ff5b45' : '#ffeecb', 'center');
    if (!S.vs) {
      txt(S.pts, x + u * 8.1, y + u * 1.65, u * 1.5, '#ffd84a', 'right');
      for (let k = 0; k < 3; k++)
        star(x + u * (9.2 + k * 1.45), y + u * 1.15, u * 0.66, S.pts >= goal(k) ? '#ffd84a' : 'rgba(255,238,203,.25)');
    }
    if (S.ph === 'ko') {
      const m = Math.min(u * 2.6, W / 14),
        y0 = H * 0.3;
      X.fillStyle = 'rgba(22,10,16,.84)';
      X.fillRect(0, y0, W, m * (W < 560 ? 4.4 : 3.4));
      txt(S.l.n, W / 2, y0 + m * 1.4, m, '#ffeecb', 'center', 1, W * 0.92);
      (W < 560 ? S.l.tip.match(/.{1,40}(\s|$)/g) : [S.l.tip]).forEach((s, i) =>
        txt(s.trim(), W / 2, y0 + m * (2.35 + i * 0.65), m * 0.52, '#ffd84a', 'center', 0, W * 0.94),
      );
      txt(
        S.vs
          ? 'Disputa: quem levar mais gente ganha'
          : 'Meta: ' + goal(0) + ', ' + goal(1) + ' e ' + goal(2) + ' pontos',
        W / 2,
        y0 + m * (W < 560 ? 4.1 : 3.05),
        m * 0.5,
        '#ffeecb',
        'center',
        0,
        W * 0.94,
      );
    }
  }
  function star(x, y, r, c) {
    X.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -PI / 2 + (i * PI) / 5,
        q = i & 1 ? r * 0.45 : r;
      X.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
    }
    X.closePath();
    X.lineWidth = r * 0.4;
    X.strokeStyle = 'rgba(22,10,16,.8)';
    X.stroke();
    X.fillStyle = c;
    X.fill();
  }
  /* motor: um zumbido só, com a rotação do ônibus mais rápido */
  let mo = null;
  function engine(off) {
    if (!AC || S.demo) return;
    if (!mo) {
      const o = AC.createOscillator(),
        o2 = AC.createOscillator(),
        f = AC.createBiquadFilter(),
        g = AC.createGain();
      o.type = 'sawtooth';
      o2.type = 'square';
      f.type = 'lowpass';
      f.frequency.value = 240;
      g.gain.value = 0;
      o.connect(f);
      o2.connect(f);
      f.connect(g);
      g.connect(master);
      o.start();
      o2.start();
      mo = { o, o2, g };
    }
    const v = off ? 0 : Math.max(...S.bus.map((p) => Math.abs(p.v))),
      t = AC.currentTime,
      h = 38 + ((v * 1.35) % 1.55) * 22 + v * 5;
    mo.o.frequency.setTargetAtTime(h, t, 0.08);
    mo.o2.frequency.setTargetAtTime(h * 0.5, t, 0.08);
    mo.g.gain.setTargetAtTime(off ? 0 : 0.07 + v * 0.012, t, 0.1);
  }

  /* ---------- fluxo ---------- */
  function layout() {
    const r = rects(lobby.length);
    lobby.forEach((l, i) => {
      l.rc = r[i];
    });
  }
  addEventListener('resize', () => {
    if (MODE === 'bus') layout();
  });
  function begin(q) {
    enter(locked(q) ? 0 : q);
  }
  function enter(q) {
    vr = null;
    for (const l of lobby) {
      l.pts = 0;
      l.gotT = 0;
    }
    layout();
    touches.clear();
    setup(q, lobby, false);
    state = 'play';
    step = 0;
    show(null);
  }
  function over() {
    engine(true);
    state = 'res';
    resT = performance.now();
    const la = S.q === L.length - 1,
      R = [...S.hum].sort((a, b) => b.h.pts - a.h.pts);
    let s = [0, 1, 2].filter((k) => S.pts >= goal(k)).length;
    if (S.vs) s = Math.max(s, 1);
    best[S.q] = Math.max(best[S.q], S.vs ? 1 : s);
    save();
    S.nx = s && !la ? S.q + 1 : s ? -1 : S.q;
    if (S.vs) {
      $('rt').textContent = R[1] && R[0].h.pts === R[1].h.pts ? 'Empate' : 'Deu ' + NOME[R[0].c] + '!';
      $('rs').textContent = S.l.n + '. Passageiros entregues: ' + S.ok;
    } else {
      $('rt').textContent = ['Não bateu a meta', 'Boa, passou!', 'Motorista de primeira', 'Linha perfeita'][s];
      $('rs').textContent =
        '★★★'.slice(0, s) +
        '☆☆☆'.slice(0, 3 - s) +
        '  ' +
        S.pts +
        ' pontos' +
        (s < 3 ? ', faltaram ' + (goal(s) - S.pts) + ' para ' + (s ? s + 1 + ' estrelas' : 'a primeira estrela') : '') +
        '. Passageiros entregues: ' +
        S.ok;
    }
    /* prêmios de brincadeira */ const cf = (p) => (p.cn > 5 ? Math.round(p.cs / p.cn) : 0),
      w = new Map(),
      AW = [
        ['Pé de veludo', (p) => (cf(p) > 80 ? cf(p) : 0)],
        ['Lotação máxima', (p) => p.done],
        ['Para-choque de aço', (p) => p.col],
        ['Alérgico a sinal vermelho', (p) => p.red],
      ];
    for (const [n, f] of AW) {
      let b = null;
      for (const p of S.hum) if (!w.has(p) && f(p) > 0 && (!b || f(p) > f(b))) b = p;
      if (b) w.set(b, n);
    }
    const by = new Map(S.hum.map((p) => [p.h, p]));
    rank(
      R.map((p) => p.h),
      (h) => {
        const p = by.get(h);
        return (w.get(p) || 'Motorista do mês') + ': ' + p.done + ' levados, conforto ' + cf(p) + '%';
      },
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
    TIPO,
    best,
    locked,
    opt,
    tick,
    draw,
    begin,
    next,
    retry() {
      enter(S.q);
    },
    scene: scene2,
    view(a, b) {
      vr = a ? [a, b] : null;
    },
    demo(q) {
      setup(q, [], true);
    },
    setup,
    route,
    poly,
    get hum() {
      return S ? S.hum.map((p) => p.h) : [];
    },
    get S() {
      return S;
    },
  };
})();
