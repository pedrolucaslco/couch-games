'use strict';
/* Lavanderia Turbulenta — cooperativo de pedidos, tela única, de 1 a 8 pessoas.
   Uma trouxa é {st, ps}: st 0 suja, 1 molhada, 2 seca, 3 dobrada, 4 encolhida; ps é uma lista de até 3 peças.
   Peças: w branca, b azul, r vermelha, p rosa (branca lavada junto com vermelha). */
const LV = (() => {
  const hyp = Math.hypot,
    PC = { w: '#f7f4ec', b: '#3f82dc', r: '#e2382d', p: '#ff8cc0' },
    PN = { w: 'branca', b: 'azul', r: 'vermelha', p: 'rosa' },
    WASH = 6,
    DRY = 5,
    FOLD = 1.05;
  /* C bancada, R chegada (o cliente põe a roupa ali), W lavadora, D secadora, F mesa de dobrar, E entrega, T caixa de doação,
   M começo da esteira, > esteira, P começo dos funcionários. R, M e E ficam na fileira de cima, onde os clientes andam. */
  const L = [
    {
      n: 'Primeira trouxa',
      gr: 0.35,
      ship: 0,
      t: 150,
      cs: 'wb',
      sz: [1, 1],
      gap: 14,
      tm: 80,
      max: 3,
      fold: false,
      tip: 'O cliente deixa a roupa no balcão. Lave, seque e devolva.',
      m: ['CCRCRCCECEC', 'C.........C', 'W.........D', 'C...P.P...C', 'C.........C', 'C.........C', 'CCCCCTCCCCC'],
      s: [90, 180, 270],
    },
    {
      n: 'Tudo dobradinho',
      ship: 0,
      t: 150,
      cs: 'wb',
      sz: [1, 2],
      gap: 16,
      tm: 90,
      max: 3,
      fold: true,
      pud: true,
      tip: 'Agora tem que dobrar: ponha na mesa roxa e segure usar.',
      m: [
        'CCRCRCCCECEC',
        'C..........C',
        'W..........D',
        'C..P.CC.P..C',
        'W....CC....D',
        'C..........C',
        'CCCFCTCFCCCC',
      ],
      s: [100, 200, 300],
    },
    {
      n: 'Cuidado com o vermelho',
      ship: 0,
      t: 180,
      cs: 'wbr',
      sz: [1, 3],
      gap: 18,
      tm: 105,
      max: 4,
      fold: true,
      pud: true,
      burn: true,
      tip: 'As trouxas vêm misturadas. Separe a vermelha da branca antes de lavar!',
      m: [
        'CCRCRCRCCECEC',
        'C...........C',
        'W..P.....P..D',
        'C....CCC....C',
        'W....CCC....D',
        'C..P.....P..C',
        'C...........C',
        'CTCFCFCCCCCCC',
      ],
      s: [110, 220, 340],
    },
    {
      n: 'Mar agitado',
      ship: 1,
      t: 180,
      cs: 'wbr',
      sz: [1, 3],
      gap: 18,
      tm: 105,
      max: 4,
      fold: true,
      pud: true,
      burn: true,
      tilt: 3.4,
      tip: 'O navio balança. Segure firme e vá contra a onda.',
      m: [
        'CCRCRCRCCECEC',
        'C...........C',
        'W..P..C..P..D',
        'C.....C.....C',
        'W.....T.....D',
        'C..P..C..P..C',
        'C...........C',
        'CCFCCCCCFCCCC',
      ],
      s: [100, 210, 330],
    },
    {
      n: 'Esteira maluca',
      gr: 0.2,
      ship: 1,
      t: 180,
      cs: 'wbr',
      sz: [1, 3],
      gap: 19,
      tm: 110,
      max: 4,
      fold: true,
      pud: true,
      burn: true,
      tilt: 2.4,
      belt: 1,
      tip: 'Os passageiros põem tudo na esteira, uma peça de cada vez.',
      m: [
        'M>>>>>>>CECEC',
        'C...........C',
        'C..P..C..P..D',
        'W.....C.....C',
        'W.....C.....D',
        'C..P..F..P..C',
        'C.....F.....C',
        'CCCTCCCCCCCCC',
      ],
      s: [90, 190, 310],
    },
    {
      n: 'Cada um de um lado',
      ship: 1,
      t: 200,
      cs: 'wbr',
      sz: [1, 3],
      gap: 20,
      tm: 120,
      max: 4,
      fold: true,
      pud: true,
      burn: true,
      tilt: 2.6,
      pink: 0.22,
      tip: 'Passe a roupa pela bancada do meio. E há quem queira a branca tingida de rosa!',
      m: [
        'CRCRCRCCECECC',
        'C.....C.....C',
        'W..P..C..P..D',
        'C.....C.....C',
        'W.....C.....D',
        'C..P..C..P..C',
        'C.....C.....C',
        'CCCCCTCCFCFTC',
      ],
      s: [120, 250, 400],
    },
  ];
  const COLS = [
    {
      fog: [70, 96, 104],
      col: pal('#ffffff', '#ffffff', '#ffffff', '#ffffff', '#f3e3c3', '#e2cda6', '#7d8a8c', '#717e80'),
    },
    {
      fog: [60, 120, 150],
      col: pal('#ffffff', '#ffffff', '#ffffff', '#ffffff', '#c98f58', '#b97f4b', '#2a7fa8', '#3792bb'),
    },
  ];
  let S = null;
  const NF = [1, 0.66, 1, 1.3, 1.55, 1.75, 1.95, 2.1, 2.25];
  const GF = [1, 0.66, 1, 1.25, 1.42, 1.55, 1.65, 1.75, 1.85];
  /* estrelas guardadas neste navegador; sem armazenamento, valem só até fechar */
  let best = [0, 0, 0, 0, 0, 0];
  try {
    const v = JSON.parse(localStorage.getItem('lavanderia-estrelas'));
    if (Array.isArray(v)) best = best.map((_, i) => clamp(v[i] | 0, 0, 3));
  } catch (e) {}
  const save = () => {
    try {
      localStorage.setItem('lavanderia-estrelas', JSON.stringify(best));
    } catch (e) {}
  };
  const locked = (i) => i > 0 && !best[i - 1];
  /* gr: quanto a meta cresce com mais gente; menor onde a chegada da roupa é o gargalo */
  const goal = (k) => {
    const g = GF[clamp(S.n, 1, 8)];
    return Math.round((S.l.s[k] * (g < 1 ? g : 1 + (g - 1) * (S.l.gr || 1))) / 10) * 10;
  };

  function setup(q, list, demo) {
    const l = L[q],
      h = l.m.length,
      w = l.m[0].length;
    S = {
      q,
      l,
      w,
      h,
      demo,
      n: demo ? (+demo > 1 ? +demo : 2) : list.length,
      ti: [],
      wk: [],
      hum: [],
      or: [],
      cu: [],
      sur: { w: 0, b: 0, r: 0 },
      org: new Set(),
      pud: [],
      pa: [],
      time: 0,
      t: l.t,
      ph: 'ko',
      pt: demo ? 0.1 : 5.2,
      pts: 0,
      ok: 0,
      bad: 0,
      combo: 0,
      gap: 0.5,
      no: 0,
      msg: '',
      msgT: 0,
      tilt: 0,
      cam: null,
      mt: 1,
    };
    const sp = [];
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const c = l.m[j][i];
        if (c === 'P') sp.push([i - w / 2 + 0.5, j - h / 2 + 0.5]);
        S.ti.push(
          c === '.' || c === 'P'
            ? null
            : { c, i, j, x: i - w / 2 + 0.5, y: j - h / 2 + 0.5, it: null, run: 0, t: 0, idle: 0, bt: 0 },
        );
      }
    /* frente de cada bancada e distância até ela, para os funcionários automáticos */
    for (const t of S.ti)
      if (t) {
        t.a = PI / 2;
        for (const [a, b] of [
          [0, 1],
          [0, -1],
          [1, 0],
          [-1, 0],
        ])
          if (isF(t.i + a, t.j + b)) {
            t.a = Math.atan2(b, a);
            break;
          }
        const f = (t.f = new Int16Array(w * h).fill(999)),
          Q = [];
        for (const [a, b] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ])
          if (isF(t.i + a, t.j + b)) {
            const k = (t.j + b) * w + t.i + a;
            f[k] = 0;
            Q.push(k);
          }
        for (let n = 0; n < Q.length; n++) {
          const k = Q[n];
          for (const d of [1, -1, w, -w])
            if (!S.ti[k + d] && f[k + d] > f[k] + 1) {
              f[k + d] = f[k] + 1;
              Q.push(k + d);
            }
        }
      }
    const N = demo ? S.n : Math.max(2, list.length);
    for (let k = 0; k < N; k++) {
      const s = sp[k % sp.length],
        p = {
          x: s[0] + (k >= sp.length ? 0.5 : 0),
          y: s[1] + (k >= sp.length * 2 ? 0.5 : 0),
          vx: 0,
          vy: 0,
          a: PI / 2,
          bob: 0,
          mv: 0,
          it: null,
          h: null,
          k,
          dash: 0,
          cd: 0,
          slip: 0,
          wait: rnd(0.5),
          g: null,
          auto: null,
          c: demo ? k % 8 : list[k] ? list[k].c : 7,
        };
      S.wk.push(p);
      if (!demo && list[k]) {
        p.h = list[k];
        list[k].st = { lav: 0, dob: 0, ent: 0, man: 0, esc: 0 };
        S.hum.push(p);
      }
    }
    GX.scene(scene);
    camera(1);
  }
  const isF = (i, j) => i >= 0 && j >= 0 && i < S.w && j < S.h && !S.ti[j * S.w + i];
  const at_ = (x, y) => S.ti[clamp((y + S.h / 2) | 0, 0, S.h - 1) * S.w + clamp((x + S.w / 2) | 0, 0, S.w - 1)];
  const cellOf = (p) => clamp((p.y + S.h / 2) | 0, 0, S.h - 1) * S.w + clamp((p.x + S.w / 2) | 0, 0, S.w - 1);
  const snd = (n, b) => {
    if (!S.demo) play(n, undefined, undefined, b);
  };
  const stain = (ps) => ps.includes('r') && ps.includes('w');
  const grp = (c) => (c === 'p' ? 'w' : c),
    wants = (c) => live().some((o) => o.ps.some((q) => !q.d && q.c === c));
  /* na lavadora entra roupa suja; encolhida e manchada voltam ao normal lavando de novo; limpa só se alguém pediu rosa */
  const accW = (I) =>
    I.st === 0 ||
    I.st === 4 ||
    (I.ps.includes('p') && !wants('p')) ||
    (wants('p') && (I.ps.includes('w') || I.ps.includes('r')));
  /* roupa sem dono: sobra quando o cliente desiste e vai embora */
  const bundles = () => {
    const a = [];
    for (const t of S.ti) if (t && t.it) a.push(t.it);
    for (const p of S.wk) if (p.it) a.push(p.it);
    return a;
  };
  function census() {
    const n = { w: 0, b: 0, r: 0 },
      a = bundles();
    for (const I of a) for (const c of I.ps) n[grp(c)]++;
    for (const u of S.cu) if (u.q) for (const c of u.q) n[c]++;
    for (const o of live()) for (const q of o.ps) if (!q.d) n[grp(q.c)]--;
    for (const c in n) n[c] = Math.max(0, n[c]);
    S.sur = n;
    const m = { ...n };
    S.org = new Set();
    const nw = new Set(S.ti.filter((t) => t && (t.c === 'R' || isBelt(t.c)) && t.it).map((t) => t.it)),
      pr = (I) => I.st + (nw.has(I) ? 9 : 0);
    for (const I of a.sort((x, y) => pr(x) - pr(y))) {
      const k = { w: 0, b: 0, r: 0 };
      for (const c of I.ps) k[grp(c)]++;
      if ('wbr'.split('').every((c) => k[c] <= m[c])) {
        for (const c in k) m[c] -= k[c];
        S.org.add(I);
      }
    }
  }
  const spare = (I) => {
    const k = { w: 0, b: 0, r: 0 };
    for (const c of I.ps) k[grp(c)]++;
    return 'wbr'.split('').every((c) => k[c] <= S.sur[c]);
  };
  /* separar: tira as vermelhas quando há branca junto; senão, tira uma peça */
  function split(I) {
    let out;
    if (stain(I.ps)) {
      out = I.ps.filter((c) => c === 'r');
      I.ps = I.ps.filter((c) => c !== 'r');
    } else out = [I.ps.pop()];
    return { st: I.st, ps: out };
  }

  /* ---------- ações ---------- */
  function target(p) {
    let best = null,
      s = 0.1;
    for (const t of S.ti) {
      if (!t) continue;
      const dx = t.x - p.x,
        dy = t.y - p.y,
        d = hyp(dx, dy);
      if (d > 1.28) continue;
      const k = (dx * Math.cos(p.a) + dy * Math.sin(p.a)) / d;
      if (k < 0.4) continue;
      const v = k * 1.2 - d * 0.6;
      if (v > s) {
        s = v;
        best = t;
      }
    }
    return best;
  }
  const isBelt = (c) => c === '>' || c === 'M';
  function join2(a, b) {
    if (a.st !== b.st || a.ps.length + b.ps.length > 3) return false;
    a.ps.push(...b.ps);
    return true;
  }
  function press(p, t) {
    const H = p.it,
      I = t && t.it,
      st = p.h && p.h.st;
    if (!t) return false;
    const c = t.c,
      done = (n) => {
        snd(n);
        return true;
      },
      no = () => {
        snd('no', 0.6);
        return false;
      };
    if (c === 'R') {
      if (!I) return H ? no() : false;
      if (!H) {
        p.it = I;
        t.it = null;
        return done('pega');
      }
      if (join2(H, I)) {
        t.it = null;
        return done('pega');
      }
      return no();
    }
    if (isBelt(c)) {
      if (!I) return false;
      if (!H) {
        p.it = I;
        t.it = null;
        return done('pega');
      }
      if (join2(H, I)) {
        t.it = null;
        return done('pega');
      }
      return no();
    }
    if (c === 'T') {
      if (!H) return false;
      if (!spare(H)) return no();
      p.it = null;
      t.pop = { v: 'Doado!', l: 1 };
      census();
      return done('get');
    }
    if (c === 'E') {
      if (!H) return false;
      return deliver(p, t) || no();
    }
    if (t.run > 0) return no();
    const fits =
      c === 'C' ||
      (c === 'W' && H && accW(H)) ||
      (c === 'D' && H && H.st === 1) ||
      (c === 'F' && H && (H.st === 2 || H.st === 3));
    if (!H) {
      if (!I) return false;
      p.it = I;
      t.it = null;
      t.t = 0;
      t.idle = 0;
      return done('pega');
    }
    if (c === 'W' && fits && (!I || I.st === 0)) H.st = 0;
    if (!I) {
      if (!fits) return no();
      t.it = H;
      p.it = null;
      t.t = 0;
      if (c === 'W' && st) st.lav += H.ps.length;
      if (c === 'W' && stain(H.ps)) warn(t);
      return done('solta');
    }
    if (fits && join2(I, H)) {
      p.it = null;
      if (c === 'W' && st) st.lav += H.ps.length;
      if (c === 'W' && stain(I.ps)) warn(t);
      return done('solta');
    }
    if (join2(H, I)) {
      t.it = null;
      t.t = 0;
      return done('pega');
    }
    if (fits && (c === 'C' || I.st === H.st || I.st > H.st)) {
      t.it = H;
      p.it = I;
      t.t = 0;
      return done('solta');
    }
    return no();
  }
  function warn(t) {
    t.w = 2.2;
    snd('bip');
  }
  function start(p, t) {
    t.run = t.c === 'W' ? WASH : DRY;
    t.idle = 0;
    snd(t.c === 'W' ? 'agua' : 'door');
  }
  function canStart(t) {
    return t && t.it && t.run <= 0 && ((t.c === 'W' && t.it.st === 0) || (t.c === 'D' && t.it.st === 1));
  }
  function work(p, t, dt) {
    t.t += dt / (FOLD * t.it.ps.length);
    p.busy = 0.12;
    if ((p.sd = (p.sd || 0) - dt) < 0) {
      p.sd = 0.28;
      snd('dobra');
    }
    if (t.t >= 1) {
      t.t = 0;
      t.it.st = 3;
      if (p.h) p.h.st.dob += t.it.ps.length;
      snd('get');
      return true;
    }
    return false;
  }
  function deliver(p, t) {
    const H = p.it,
      need = S.l.fold ? 3 : 2;
    if (H.st !== need && !(H.st === 3 && need === 2)) return false;
    let n = 0;
    const left = [];
    for (const c of H.ps) {
      const o = [...S.or].sort((a, b) => a.t - b.t).find((o) => o.ps.some((q) => !q.d && q.c === c));
      if (o) {
        o.ps.find((q) => !q.d && q.c === c).d = true;
        n++;
        o.hit = 0.4;
      } else left.push(c);
    }
    if (!n) return false;
    H.ps = left;
    if (!left.length) p.it = null;
    t.ok = 0.6;
    if (p.h) {
      p.h.st.ent += n;
      p.h.pts += n * 10;
    }
    snd('get');
    for (const o of S.or)
      if (!o.out && o.ps.every((q) => q.d)) {
        S.combo = Math.min(4, S.combo + 1);
        const v = o.ps.length * 20 + Math.round((o.t / o.T) * 8) + (S.combo - 1) * 4;
        S.pts += v;
        S.ok++;
        o.out = 0.7;
        o.win = true;
        t.pop = { v: '+' + v, l: 1.3 };
        snd('sino');
        for (let i = 0; i < 18; i++)
          S.pa.push({
            x: t.x,
            y: t.y,
            z: 1,
            vx: rnd(-2, 2),
            vy: rnd(-2, 2),
            vz: rnd(2, 4),
            l: rnd(0.5, 1),
            c: ['#ffd84a', '#57e0b0', '#ffffff'][i % 3],
            s: 0.08,
          });
      }
    return true;
  }

  /* ---------- pedidos ---------- */
  const live = () => S.or.filter((o) => !o.out);
  const HAIR = ['#2b1a14', '#5a3217', '#1a1a22', '#c98a3a', '#8c8c94', '#a83c22'],
    SKIN = ['#d99a6c', '#8a5a3c', '#f0c39a', '#b57a50'],
    SHIRT = ['#e8795a', '#5fb08a', '#8f7fd6', '#e0b040', '#5f94c8', '#d67fa8', '#7a8a4a', '#c0564a'];
  /* o cliente entra pela esquerda, deixa a roupa, espera perto da entrega e sai pela direita */
  function arrive() {
    const l = S.l,
      slot = l.belt
        ? S.cu.some((u) => u.m < 1)
          ? null
          : S.ti[0]
        : S.ti
            .filter((t) => t && t.c === 'R' && !t.it && !S.cu.some((u) => u.m < 1 && u.slot === t))
            .sort(() => Math.random() - 0.5)[0];
    if (!slot) return false;
    let n = l.sz[0] + ((Math.random() * (l.sz[1] - l.sz[0] + 1)) | 0),
      ps = [];
    if (l.pink && S.no > 1 && !S.demo && Math.random() < l.pink) {
      ps.push({ c: 'p' }, { c: 'r' });
      n = Math.max(2, n);
    }
    while (ps.length < n) ps.push({ c: l.cs[(Math.random() * l.cs.length) | 0] });
    const od = 'wpbr';
    ps.sort((a, b) => od.indexOf(a.c) - od.indexOf(b.c));
    S.cu.push({
      m: 0,
      slot,
      ps,
      it: { st: 0, ps: ps.map((q) => grp(q.c)) },
      x: -S.w / 2 - 4,
      y: -S.h / 2 - 0.95,
      a: 0,
      bob: rnd(9),
      mv: 1,
      id: S.no,
      h: S.no % 6,
      k: (S.no * 3) % 4,
      s: (S.no * 5) % 8,
      g: S.no % 2,
    });
    S.no++;
    return true;
  }
  function clients(dt) {
    const Y = -S.h / 2 - 0.72,
      es = S.ti.filter((t) => t && t.c === 'E'),
      wt = S.cu.filter((u) => u.m === 1);
    for (const u of S.cu) {
      let tx,
        ty = Y;
      if (u.m === 0) {
        tx = u.slot.x;
      } else if (u.m === 1) {
        const i = wt.indexOf(u);
        tx =
          (es[0].x + es[es.length - 1].x) / 2 +
          (i - (wt.length - 1) / 2) * Math.min(0.95, 3.4 / Math.max(1, wt.length - 1));
        ty = Y - (i % 2) * 0.25;
      } else {
        tx = S.w / 2 + 5;
        ty = Y - 0.45;
      }
      const dx = tx - u.x,
        dy = ty - u.y,
        d = hyp(dx, dy),
        v = u.m === 2 ? 3.4 : 3.1,
        k = Math.min(d, v * dt);
      if (d > 0.02) {
        u.x += (dx / d) * k;
        u.y += (dy / d) * k;
      }
      u.mv = d > 0.06 ? 1 : 0;
      u.bob += dt * 12 * u.mv;
      const ga = d > 0.12 ? Math.atan2(dy, dx) : PI / 2;
      u.a = angd(u.a + angd(ga - u.a) * Math.min(1, dt * 12));
      if (u.m === 0 && d < 0.05) {
        if (!u.o) {
          const T = (S.l.tm + (u.ps.length - 1) * 8) * (S.n === 1 ? 1.3 : 1);
          u.o = { ps: u.ps, t: T, T, id: u.id, hit: 0.5, u };
          S.or.push(u.o);
          snd('bip');
          if (S.l.belt) {
            u.q = u.it.ps;
            u.it = null;
          } else {
            u.slot.it = u.it;
            u.own = u.it;
            u.it = null;
            u.w = 0.5;
          }
        }
        if (u.q) {
          if (!u.slot.it && u.q.length) {
            u.slot.it = { st: 0, ps: [u.q.shift()] };
            u.slot.bt = 0;
          }
          if (!u.q.length) {
            u.q = null;
            u.w = 0.4;
          }
        } else if ((u.w -= dt) < 0) u.m = 1;
      }
      if (u.o && u.o.out && u.m < 2) {
        u.m = 2;
        u.happy = !!u.o.win;
        if (!u.happy) {
          if (u.own && u.slot.it === u.own) u.slot.it = null;
          u.q = null;
        }
        census();
      }
      if (u.m === 2 && u.x > S.w / 2 + 4.5) u.rm = true;
    }
    S.cu = S.cu.filter((u) => !u.rm);
  }

  /* ---------- laço ---------- */
  function tick(dt) {
    S.time += dt;
    S.msgT -= dt;
    const l = S.l;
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
      a.vz -= 8 * dt;
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.z += a.vz * dt;
    }
    S.pa = S.pa.filter((a) => a.l > 0);
    S.tilt = l.tilt ? Math.sin(S.time * 0.62) * Math.min(1, S.time / 12) : 0;
    camera(dt);
    if (S.ph === 'ko') {
      const o = S.pt;
      S.pt -= dt;
      if (!S.demo && Math.ceil(o - 1) > Math.ceil(S.pt - 1) && S.pt > 1) play('bip');
      if (S.pt <= 0) {
        S.ph = 'on';
        if (!S.demo) play('apito');
      }
      return;
    }
    if (S.ph === 'fim') {
      S.pt -= dt;
      for (const p of S.wk) {
        p.joy = true;
        p.bob += dt * 9;
        p.mv = 0;
      }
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
        S.msg = 'Fim do expediente!';
        S.msgT = 9;
        play('apito');
        play('win');
        return;
      }
    }
    /* pedidos chegam mais depressa com mais gente */
    const mx = l.max + (S.n > 3 ? 1 : 0) + (S.n > 5 ? 1 : 0),
      lv = live().length;
    const inn = lv + S.cu.filter((u) => !u.o).length;
    if ((((S.gap -= dt) < 0 && inn < mx) || (inn === 0 && S.gap > 1.5)) && arrive())
      S.gap = l.gap / NF[clamp(S.n, 1, 8)];
    clients(dt);
    if ((S.ce = (S.ce || 0) - dt) < 0) {
      S.ce = 0.25;
      census();
    }
    for (const o of S.or) {
      o.hit = Math.max(0, (o.hit || 0) - dt);
      if (o.out) {
        o.out -= dt;
        if (o.out <= 0) o.rm = true;
      } else if ((o.t -= dt) <= 0) {
        o.out = 0.7;
        S.bad++;
        S.combo = 0;
        S.pts = Math.max(0, S.pts - 10);
        snd('down', 0.6);
      }
    }
    S.or = S.or.filter((o) => !o.rm);
    for (const t of S.ti)
      if (t) {
        for (const k of ['w', 'ok']) t[k] = Math.max(0, (t[k] || 0) - dt);
        if (t.pop && (t.pop.l -= dt) < 0) t.pop = null;
        if (t.run > 0) {
          t.run -= dt;
          if (t.run <= 0) {
            t.run = 0;
            t.idle = 0;
            if (t.c === 'W') {
              t.it.st = 1;
              if (!t.it.ps.includes('r') && t.it.ps.includes('p')) {
                t.it.ps = t.it.ps.map((c) => (c === 'p' ? 'w' : c));
                t.pop = { v: 'Mancha saiu!', l: 1.5 };
                snd('get');
              } else if (stain(t.it.ps)) {
                t.it.ps = t.it.ps.map((c) => (c === 'w' ? 'p' : c));
                t.pop = { v: wants('p') ? 'Tingiu de rosa!' : 'Manchou!', l: 1.6 };
                const h = t.by && t.by.h;
                if (h && h.st) h.st.man++;
                snd('no');
              } else snd('sino', 0.5);
            } else {
              t.it.st = 2;
              snd('sino', 0.5);
            }
          }
        } else if (t.c === 'D' && t.it && t.it.st === 2 && l.burn) {
          const o = t.idle;
          t.idle += dt;
          if (t.idle > 5 && Math.floor(o * 2) < Math.floor(t.idle * 2)) snd('bip');
          if (t.idle > 10) {
            t.it.st = 4;
            t.idle = 0;
            t.pop = { v: 'Encolheu!', l: 1.6 };
            snd('no');
          }
        }
      }
    belt(dt);
    for (const d of S.pud) d.l -= dt;
    S.pud = S.pud.filter((d) => d.l > 0);
    for (const p of S.wk) {
      p.cd -= dt;
      p.busy = Math.max(0, (p.busy || 0) - dt);
      p.slip = Math.max(0, p.slip - dt);
      let wx = 0,
        wy = 0,
        v = 4.2;
      if (p.h && !S.demo) [wx, wy] = human(p, dt);
      else if (S.demo) [wx, wy] = bot(p, dt);
      else if (p.auto) {
        if (p.auto.it && p.auto.it.st === 2) {
          if (work(p, p.auto, dt)) p.auto = null;
        } else p.auto = null;
      }
      if (p.dash > 0) {
        p.dash -= dt;
        p.vx = Math.cos(p.a) * 8.5;
        p.vy = Math.sin(p.a) * 8.5;
      } else {
        const m = (p.slip > 0 ? 5 : 34) * dt,
          dx = wx * v - p.vx,
          dy = wy * v - p.vy,
          k = hyp(dx, dy);
        if (k > m) {
          p.vx += (dx / k) * m;
          p.vy += (dy / k) * m;
        } else {
          p.vx += dx;
          p.vy += dy;
        }
      }
      if (hyp(wx, wy) > 0.15) p.a = angd(p.a + angd(Math.atan2(wy, wx) - p.a) * Math.min(1, dt * 17));
      let px = p.vx * dt + S.tilt * (l.tilt || 0) * 0.42 * dt * (S.demo ? 0.3 : 1),
        py = p.vy * dt;
      const r = 0.27,
        bl = (x, y) =>
          [
            [-r, -r],
            [r, -r],
            [-r, r],
            [r, r],
          ].some(([a, b]) => at_(x + a, y + b));
      if (!bl(p.x + px, p.y)) p.x += px;
      else p.vx *= 0.3;
      if (!bl(p.x, p.y + py)) p.y += py;
      else p.vy *= 0.3;
      p.mv = clamp(hyp(p.vx, p.vy) / 4, 0, 1);
      p.bob += dt * 13 * p.mv;
      if (l.pud) {
        if (p.it && p.it.st === 1 && (p.dr = (p.dr || 0.6) - dt) < 0) {
          p.dr = 0.75;
          if (S.pud.length < 26) S.pud.push({ x: p.x, y: p.y, l: 9, s: rnd(0.22, 0.34) });
        }
        if (p.slip <= 0 && p.mv > 0.7 && !(p.it && p.it.st === 1))
          for (const d of S.pud)
            if (d.l < 8.4 && hyp(d.x - p.x, d.y - p.y) < d.s + 0.05) {
              p.slip = 0.55;
              if (p.h && p.h.st) p.h.st.esc++;
              snd('desliza', 0.6);
              break;
            }
      }
    }
    for (let i = 0; i < S.wk.length; i++)
      for (let j = i + 1; j < S.wk.length; j++) {
        const p = S.wk[i],
          q = S.wk[j],
          dx = q.x - p.x,
          dy = q.y - p.y,
          d = hyp(dx, dy) || 0.01;
        if (d < 0.5) {
          const m = (0.5 - d) / 2 / d,
            mv = (o, a, b) => {
              if (!at_(o.x + a + Math.sign(a) * 0.27, o.y)) o.x += a;
              if (!at_(o.x, o.y + b + Math.sign(b) * 0.27)) o.y += b;
            };
          mv(p, -dx * m, -dy * m);
          mv(q, dx * m, dy * m);
        }
      }
  }
  function belt(dt) {
    if (!S.l.belt) return;
    for (let i = S.w - 1; i >= 0; i--) {
      const t = S.ti[i];
      if (!t || !isBelt(t.c) || !t.it) continue;
      const n = S.ti[i + 1],
        end = !n || !isBelt(n.c);
      t.bt = Math.min(end ? 0.5 : 1, t.bt + dt / 0.95);
      if (!end && t.bt >= 1 && !n.it) {
        n.it = t.it;
        n.bt = 0;
        t.it = null;
        t.bt = 0;
      }
    }
  }

  function human(p, dt) {
    const i = p.in || {},
      e = i.e || {};
    let mx = i.mx || 0,
      my = i.my || 0;
    if (p.h.dev[0] !== 't' && Math.abs(mx) < 0.1) mx = (i.r ? 1 : 0) - (i.l ? 1 : 0);
    const q = hyp(mx, my);
    if (q > 1) {
      mx /= q;
      my /= q;
    }
    if (q < 0.15) mx = my = 0;
    const c = Math.cos(S.cam.a),
      s = Math.sin(S.cam.a);
    if (e.chg && S.n === 1) {
      const o = S.wk.find((w) => !w.h);
      if (o) {
        const t = p.busy > 0 ? p.tg : null;
        o.h = p.h;
        p.h = null;
        p.auto = t && t.c === 'F' ? t : null;
        p.in = null;
        p.vx = p.vy = 0;
        o.auto = null;
        o.nu = 0.45;
        S.hum[0] = o;
        play('join');
        return [0, 0];
      }
    }
    p.tg = target(p);
    const use = i.sw || i.hold;
    if (e.fire) press(p, p.tg);
    const t = p.tg;
    if (use && t && t.c === 'F' && t.it && t.it.st === 2) {
      work(p, t, dt);
      p.vx *= 0.6;
      p.vy *= 0.6;
      return [0, 0];
    }
    if (e.sw) {
      if (canStart(t)) {
        start(p, t);
        t.by = p;
      } else if (t && (t.c === 'C' || t.c === 'R') && t.it && t.it.ps.length > 1 && !p.it) {
        p.it = split(t.it);
        snd('pega');
      } else if (p.cd < 0 && !(t && (t.run > 0 || (t.c === 'F' && t.it)))) {
        p.dash = 0.17;
        p.cd = 0.65;
        snd('desliza', 0.5);
      }
    }
    return [c * my - s * mx, s * my + c * mx];
  }

  /* ---------- funcionários automáticos (demonstração do cartão e testes) ---------- */
  function think(p) {
    const cell = cellOf(p),
      H = p.it,
      l = S.l,
      need = l.fold ? 3 : 2,
      rch = (t) => t.f[cell] < 999,
      taken = (t) => S.wk.some((w) => w !== p && w.g && w.g.t === t),
      near = (f) => {
        let b = null,
          m = 999;
        for (const t of S.ti)
          if (t && t.f[cell] < m && f(t) && !taken(t)) {
            m = t.f[cell];
            b = t;
          }
        return b;
      },
      G = (t, a) => (t ? { t, a } : null);
    const bad = (I) => I.st === 4 || (I.ps.includes('p') && !wants('p')),
      KD = (I) => (S.org.has(I) ? 'T' : bad(I) ? 'W' : { 0: 'W', 1: 'D', 2: need === 3 ? 'F' : 'E', 3: 'E' }[I.st]),
      bridge = (t) =>
        t.c === 'C' &&
        !t.it &&
        S.wk.some((w) => {
          const c = cellOf(w);
          return w !== p && t.f[c] < 999 && S.ti.some((n) => n && n.c === KD(H) && n.f[c] < 999);
        });
    const washer = (I) => (t) =>
      t.c === 'W' &&
      t.run <= 0 &&
      (!t.it || (t.it.st === 0 && t.it.ps.length + I.ps.length <= 3 && !stain([...t.it.ps, ...I.ps])));
    const next = (I) => {
      const k = KD(I);
      if (k === 'T') return (t) => t.c === 'T';
      if (k === 'W') return washer(I);
      if (k === 'D') return (t) => t.c === 'D' && t.run <= 0 && !t.it;
      if (k === 'F') return (t) => t.c === 'F' && !t.it;
      return (t) => t.c === 'E' && I.ps.some(wants);
    };
    if (H) {
      const kind = KD(H);
      return (
        G(near(next(H)), 'p') ||
        (S.ti.some((t) => t && t.c === kind && rch(t)) ? null : G(near(bridge), 'p')) ||
        G(
          near((t) => t.c === 'C' && !t.it),
          'p',
        )
      );
    }
    const g =
      G(
        near((t) => t.c === 'F' && t.it && t.it.st === 2),
        'w',
      ) ||
      G(
        near((t) => t.c === 'F' && t.it && t.it.st === 3),
        'p',
      ) ||
      G(
        near((t) => t.c === 'D' && t.it && t.run <= 0 && t.it.st >= 2),
        'p',
      ) ||
      G(near(canStart), 'u');
    if (g) return g;
    const free = (k) => S.ti.some((t) => t && t.c === k && !t.it && t.run <= 0),
      ready = (I) => S.ti.some((n) => n && rch(n) && next(I)(n));
    return (
      G(
        near((t) => t.c === 'W' && t.it && t.it.st === 1 && t.run <= 0 && free('D')),
        'p',
      ) ||
      G(
        near(
          (t) =>
            t.c === 'C' &&
            t.it &&
            stain(t.it.ps) &&
            t.it.st === 0 &&
            free('W') &&
            S.ti.some((n) => n && n.c === 'W' && rch(n)),
        ),
        's',
      ) ||
      G(
        near((t) => t.c === 'C' && t.it && ready(t.it)),
        'p',
      ) ||
      G(
        near((t) => (t.c === 'R' || isBelt(t.c)) && t.it && stain(t.it.ps) && free('W')),
        's',
      ) ||
      G(
        near(
          (t) => (t.c === 'R' || isBelt(t.c)) && t.it && (ready(t.it) || !S.ti.some((n) => n && n.c === 'W' && rch(n))),
        ),
        'p',
      )
    );
  }
  function bot(p, dt) {
    if ((p.wait -= dt) > 0) return [0, 0];
    const cell = cellOf(p);
    if (!p.g || (p.th = (p.th || 0) - dt) < 0) {
      p.g = think(p);
      p.th = 0.5;
    }
    const g = p.g;
    /* travou por muito tempo: larga o que tem na mão e recomeça */
    if (hyp(p.x - (p.lx || 0), p.y - (p.ly || 0)) > 0.6) {
      p.lx = p.x;
      p.ly = p.y;
      p.sk = 0;
    } else if ((p.sk = (p.sk || 0) + dt) > 5 && live().length) {
      p.sk = 0;
      p.g = null;
      const f = S.ti.find((t) => t && t.c === 'C' && !t.it && Math.min(...t.f) === 0 && t.f[cell] < 999);
      if (p.it && f) {
        f.it = p.it;
        p.it = null;
      }
      p.wait = rnd(1);
    }
    if (!g) {
      p.wait = 0.2;
      return [0, 0];
    }
    const t = g.t;
    if (t.f[cell] === 0) {
      const dx = t.x - p.x,
        dy = t.y - p.y,
        i = (cell % S.w) - S.w / 2 + 0.5,
        j = ((cell / S.w) | 0) - S.h / 2 + 0.5;
      if (hyp(i - p.x, j - p.y) > 0.3) return [(i - p.x) * 2.4, (j - p.y) * 2.4];
      p.a = angd(p.a + angd(Math.atan2(dy, dx) - p.a) * Math.min(1, dt * 16));
      if (Math.abs(angd(Math.atan2(dy, dx) - p.a)) > 0.3) return [0, 0];
      if (g.a === 'w') {
        if (!t.it || t.it.st !== 2 || work(p, t, dt)) {
          p.g = null;
        } else p.th = 1;
        return [0, 0];
      }
      if (g.a === 'u') {
        if (canStart(t)) start(p, t);
      } else if (g.a === 's') {
        if (t.it && stain(t.it.ps) && !p.it) p.it = split(t.it);
      } else press(p, t);
      p.g = null;
      p.wait = rnd(0.12, 0.3);
      return [0, 0];
    }
    let b = cell,
      m = t.f[cell];
    for (const k of [1, -1, S.w, -S.w])
      if (t.f[cell + k] < m) {
        m = t.f[cell + k];
        b = cell + k;
      }
    const dx = (b % S.w) - S.w / 2 + 0.5 - p.x,
      dy = ((b / S.w) | 0) - S.h / 2 + 0.5 - p.y,
      k = hyp(dx, dy) || 1;
    return [(dx / k) * 0.92, (dy / k) * 0.92];
  }

  /* ---------- câmera ---------- */
  let vw = 0,
    vh = 0;
  const cw = () => vw || W,
    cz = () => vh || H;
  function camera() {
    const por = cz() > cw() * 1.05,
      a = por ? 0 : -PI / 2,
      P = por ? 1.12 : 1.02,
      ty = por ? 0.7 : 0.4,
      Lx = (ty * cw()) / cz(),
      tc = !S.demo && S.hum.some((p) => p.h.dev[0] === 't'),
      X0 = S.w / 2,
      Y0 = S.h / 2,
      pts = [
        [-X0, -Y0 - 1, 1.5],
        [X0, -Y0 - 1, 1.5],
        [-X0, Y0, 0.3],
        [X0, Y0, 0.3],
        [-X0, -Y0, 0],
        [X0, -Y0, 0],
      ];
    const k = S.ck;
    if (k && k.w === cw() && k.h === cz() && k.tc === tc) {
      S.cam = k.c;
    } else {
      const mk = (d, o) => ({
        x: Math.cos(a) * (o - Math.cos(P) * d),
        y: Math.sin(a) * (o - Math.cos(P) * d),
        eye: Math.sin(P) * d,
        a,
        p: P,
        L: Lx,
        ty,
        fl: 0,
        r: 0,
      });
      let bd = 60,
        bo = 0;
      const top = S.demo ? 0.03 : por ? 0.2 : 0.175,
        bot = por && tc ? 0.76 : S.demo ? 0.98 : 0.985;
      for (let o = -4; o <= 4; o += 0.25) {
        let lo = 5,
          hi = 60;
        for (let i = 0; i < 11; i++) {
          const d = (lo + hi) / 2,
            c = mk(d, o),
            ok = pts.every((q) => {
              const s = proj(c, ...q);
              return s[2] > 1 && s[0] > cw() * 0.012 && s[0] < cw() * 0.988 && s[1] > cz() * top && s[1] < cz() * bot;
            });
          if (ok) hi = d;
          else lo = d;
        }
        if (hi < bd) {
          bd = hi;
          bo = o;
        }
      }
      S.ck = { w: cw(), h: cz(), tc, c: mk(bd, bo) };
      S.cam = S.ck.c;
    }
    S.cam.r = calm ? 0 : S.tilt * 0.045;
  }
  function proj(c, x, y, z) {
    const dx = x - c.x,
      dy = y - c.y,
      ca = Math.cos(c.a),
      sa = Math.sin(c.a),
      u = z - c.eye,
      f = dx * ca + dy * sa,
      D = f * Math.cos(c.p) - u * Math.sin(c.p),
      R = -dx * sa + dy * ca,
      U = f * Math.sin(c.p) + u * Math.cos(c.p),
      cr = Math.cos(c.r),
      sr = Math.sin(c.r);
    return [(cw() / 2) * (1 + (R * cr - U * sr) / (D * c.L)), (cz() / 2) * (1 - (R * sr + U * cr) / (D * c.ty)), D];
  }

  /* ---------- cenário e objetos ---------- */
  function scene(g) {
    const { at, B, C } = g,
      D = '#241a28',
      sh = S.l.ship,
      X0 = S.w / 2,
      Y0 = S.h / 2,
      top = sh ? '#e8d2a8' : '#fff1d6',
      bd = sh ? '#8a5a34' : '#2f8f8a',
      b2 = sh ? '#6f4628' : '#23736f';
    for (const t of S.ti)
      if (t) {
        const c = t.c;
        at(t.x, 0, t.y, t.a);
        if ('CEFRT'.includes(c) || isBelt(c)) {
          B(0, 0.35, 0, 0.94, 0.7, 0.94, bd);
          B(0.474, 0.35, 0, 0.012, 0.5, 0.7, b2);
          B(0, 0.735, 0, 1, 0.07, 1, isBelt(c) ? D : top);
        }
        if (c === 'R') {
          B(0, 0.775, 0, 0.84, 0.02, 0.84, '#e8a04a', 0.2);
          B(0, 0.785, 0, 0.68, 0.02, 0.68, '#f6d08a', 0.2);
          C(-0.38, 0.83, 0.36, 0.13, 0.08, 0.13, '#f2b632', 0.3, 0.5);
        }
        if (c === 'F') {
          B(0, 0.79, 0, 0.86, 0.05, 0.9, '#a878dc');
          B(0, 0.82, 0, 0.76, 0.02, 0.8, '#cdaef0');
          B(-0.3, 0.85, 0.32, 0.16, 0.06, 0.1, '#e8412c');
        }
        if (c === 'E') {
          B(0, 0.775, 0, 0.8, 0.02, 0.8, '#22c58a', 0.6);
          B(0.08, 0.79, 0, 0.46, 0.02, 0.13, '#f3fff8', 0.6);
          for (const q of [-1, 1]) B(-0.13, 0.79, q * 0.1, 0.36, 0.02, 0.13, '#f3fff8', 0.6, 1, 2, -q * 0.8);
        }
        if (c === 'T') {
          B(0, 0.9, 0, 0.74, 0.36, 0.74, '#d8577f');
          B(0, 1.09, 0, 0.8, 0.04, 0.8, '#b83e66');
          B(0, 1.115, 0, 0.5, 0.02, 0.14, D);
          B(0, 0.9, 0.375, 0.3, 0.2, 0.01, '#fff4dc', 0.2);
        }
        if (c === 'M') {
          B(-0.1, 1.15, 0, 1, 0.85, 1, '#8a5a9a');
          B(0.42, 1, 0, 0.02, 0.4, 0.6, D);
        }
        if (c === 'W' || c === 'D') {
          B(0, 0.02, 0, 0.9, 0.04, 0.9, D);
        }
      }
    if (!sh) {
      const y = -Y0 - 1.95;
      at(0, 0, 0);
      B(0, 1.15, y, S.w + 1, 2.3, 0.2, '#f2b98a');
      B(0, 0.4, y + 0.11, S.w + 1, 0.8, 0.02, '#d9774f');
      B(0, 2.33, y, S.w + 1.1, 0.1, 0.3, '#a5503a');
      for (let i = -1; i < 2; i++) {
        B(i * 4, 1.55, y + 0.11, 1.7, 0.9, 0.03, '#fff4dc');
        B(i * 4, 1.55, y + 0.13, 1.55, 0.75, 0.02, '#8fd0e0', 0.25);
        B(i * 4, 1.55, y + 0.15, 0.06, 0.75, 0.02, '#fff4dc');
      }
      B(0, 1.98, y + 0.2, S.w * 0.86, 0.02, 0.02, '#fff4dc');
      ['w', 'r', 'b', 'w', 'p', 'b', 'r', 'w'].forEach((c, i) =>
        B((i - 3.5) * S.w * 0.1, 1.76, y + 0.2, 0.42, 0.42, 0.03, PC[c]),
      );
      for (const s of [-1, 1]) {
        B(s * (X0 + 2.4), 0.6, 1, 1.4, 1.2, 2.6, ['#e6a15a', '#7fb0a8'][s > 0 ? 1 : 0]);
        B(s * (X0 + 2.4), 1.35, 1, 1.6, 0.4, 2.8, '#a5503a', 0, 0.5);
        C(s * (X0 + 1.6), 0.35, -2, 0.6, 0.7, 0.6, '#a5503a', 0, 1.2);
        C(s * (X0 + 1.6), 1, -2, 1, 0.8, 1, '#4e9c45', 0, 0.5);
      }
    } else {
      at(0, 0, 0);
      for (const s of [-1, 1]) {
        for (let i = 0; i <= 8; i++)
          B(s * (X0 + 0.7), 0.45, -Y0 - 1.9 + (i * (S.h + 3.8)) / 8, 0.07, 0.9, 0.07, '#fff4dc');
        B(s * (X0 + 0.7), 0.9, 0, 0.09, 0.07, S.h + 3.9, '#e8412c');
        B(s * (X0 + 0.35), -0.03, 0, 0.9, 0.06, S.h + 4, '#a87038');
      }
      B(0, 0.6, -Y0 - 2.05, S.w + 1.4, 1.2, 0.25, '#f3ece0');
      B(0, 1.25, -Y0 - 2.05, S.w + 1.6, 0.12, 0.4, '#e8412c');
      for (let i = -3; i < 4; i++) {
        C(i * 1.75, 0.65, -Y0 - 1.91, 0.6, 0.06, 0.6, '#c9a04a', 0, 1, 1, PI / 2);
        C(i * 1.75, 0.65, -Y0 - 1.89, 0.44, 0.06, 0.44, '#7fd0ea', 0.3, 1, 1, PI / 2);
      }
      B(0, -0.3, Y0 + 2.1, S.w + 1.6, 0.5, 0.2, '#e8412c');
      for (const x of [-3.6, 3.6]) {
        C(x, 1.9, -Y0 - 3.2, 1, 1.6, 1, '#e8412c');
        C(x, 2.5, -Y0 - 3.2, 1.03, 0.3, 1.03, '#fff4dc');
        C(x, 2.72, -Y0 - 3.2, 0.8, 0.03, 0.8, D);
      }
    }
  }
  /* trouxa: suja tem manchas, molhada pinga, seca é fofa, dobrada vira pilha */
  function bundle(g, I, t) {
    const { B } = g;
    I.ps.forEach((c, i) => {
      const q = PC[c],
        y = i * 0.13;
      if (I.st === 3) {
        B(0, 0.05 + i * 0.095, 0, 0.34, 0.085, 0.42, q, 0.08);
        B(0.172, 0.05 + i * 0.095, 0, 0.005, 0.03, 0.4, '#241a28');
        return;
      }
      if (I.st === 4) {
        B((i - 1) * 0.1, 0.05, 0, 0.1, 0.08, 0.12, '#7a5a3a', 0, 0.7, 2, i);
        return;
      }
      const w = I.st === 1,
        f = I.st === 2 ? 1.12 : 1,
        o = [
          [0, 0],
          [0.1, 0.1],
          [-0.09, 0.08],
        ][i];
      B(o[0], 0.09 + y, o[1], 0.34 * f, 0.17, 0.3 * f, q, I.st === 2 ? 0.15 : 0, 0.72, 2, 0.4 + i);
      B(o[0] - 0.1, 0.08 + y, o[1] - 0.1, 0.22 * f, 0.13, 0.24 * f, q, I.st === 2 ? 0.15 : 0, 0.7, 2, 1.3 + i);
      if (I.st === 0) {
        B(o[0] + 0.05, 0.18 + y, o[1] + 0.03, 0.1, 0.02, 0.09, '#6b4a2a', 0, 1, 2, i);
        B(o[0] + 0.17, 0.09 + y, o[1], 0.02, 0.07, 0.09, '#6b4a2a', 0, 1, 2, 0.4 + i);
      }
      if (w) {
        const k = (t * 1.4 + i * 0.37) % 1;
        B(o[0] + 0.14, 0.12 + y * (1 - k) - k * 0.08, o[1] + 0.12, 0.04, 0.06, 0.04, '#7fe0ff', 0.6);
        B(o[0], 0.185 + y, o[1], 0.2, 0.015, 0.17, '#bff0ff', 0.35, 1, 2, 0.4 + i);
      }
    });
  }
  function worker(g, p) {
    const { at, B, C, shadow } = g,
      col = COR[p.c],
      s = Math.sin(p.bob / 2) * 0.15 * p.mv,
      SC = 1.42,
      on = p.h || S.demo,
      jy = p.joy ? Math.abs(Math.sin(p.bob * 0.7 + p.k)) * 0.25 : 0,
      hold = !!p.it,
      wk = p.busy > 0 ? Math.sin(S.time * 22) * 0.05 : 0;
    at(p.x, 0, p.y);
    shadow(0.25);
    if (p.h && !S.demo) {
      const r = 0.4 + (p.nu || 0) * 1.5;
      p.nu = Math.max(0, (p.nu || 0) - 0.016);
      for (let i = 0; i < 12; i++) {
        const a = (i * TAU) / 12;
        B(Math.cos(a) * r, 0.02, Math.sin(a) * r, 0.04, 0.025, 0.15, col, 1, 1, 2, -a);
      }
    }
    at(p.x, jy, p.y, p.a, SC, p.slip > 0 ? Math.sin(S.time * 25) * 0.22 : 0);
    for (const q of [-1, 1]) {
      B(s * q, 0.1, q * 0.065, 0.08, 0.19, 0.08, '#3f5078');
      B(s * q + 0.03, 0.025, q * 0.065, 0.15, 0.05, 0.09, '#241a28');
    }
    B(0, 0.32, 0, 0.18, 0.26, 0.27, col);
    B(0.095, 0.29, 0, 0.012, 0.22, 0.2, '#fff4dc', 0.1);
    B(0.1, 0.24, 0, 0.012, 0.06, 0.1, col);
    for (const q of [-1, 1]) {
      if (hold || p.busy > 0) B(0.13, 0.34 + wk * q, q * 0.15, 0.24, 0.065, 0.07, '#d99a6c');
      else B(-s * q * 0.8, 0.3, q * 0.17, 0.075, 0.22, 0.07, '#d99a6c', 0, 1, 3, s * q * 1.6);
    }
    B(0, 0.54, 0, 0.2, 0.18, 0.21, ['#d99a6c', '#8a5a3c', '#f0c39a', '#b57a50'][p.k % 4]);
    for (const q of [-1, 1]) B(0.102, 0.55, q * 0.045, 0.008, 0.05, 0.03, '#241a28');
    /* touca */
    B(0, 0.64, 0, 0.225, 0.05, 0.235, col);
    C(0, 0.7, 0, 0.24, 0.1, 0.24, '#fff4dc', 0.1, 0.75);
    if (p.it) {
      at(p.x + Math.cos(p.a) * 0.42, 0.42 + jy + Math.abs(s) * 0.1, p.y + Math.sin(p.a) * 0.42, p.a, 1.15);
      bundle(g, p.it, S.time + p.k);
    }
  }
  function client(g, u) {
    const { at, B, C, shadow } = g,
      s = Math.sin(u.bob / 2) * 0.15 * u.mv,
      col = SHIRT[u.s],
      hop = u.m === 2 && u.happy ? Math.abs(Math.sin(u.bob * 0.7)) * 0.12 : 0,
      imp = u.o && !u.o.out && u.o.t / u.o.T < 0.25 ? Math.abs(Math.sin(S.time * 9)) * 0.04 : 0;
    at(u.x, 0, u.y);
    shadow(0.25);
    at(u.x, hop + imp, u.y, u.a, 1.42);
    for (const q of [-1, 1]) {
      B(s * q, 0.1, q * 0.065, 0.08, 0.19, 0.08, ['#4a3a30', '#39506b', '#5a4a6b'][u.id % 3]);
      B(s * q + 0.03, 0.025, q * 0.065, 0.15, 0.05, 0.09, D_);
    }
    B(0, 0.32, 0, 0.18, 0.26, 0.27, col);
    const h = !!u.it || (u.m === 2 && u.happy);
    for (const q of [-1, 1]) {
      if (h) B(0.13, 0.34, q * 0.15, 0.24, 0.065, 0.07, SKIN[u.k]);
      else B(-s * q * 0.8, 0.3, q * 0.17, 0.075, 0.22, 0.07, col, 0, 1, 3, s * q * 1.6);
    }
    B(0, 0.54, 0, 0.2, 0.18, 0.21, SKIN[u.k]);
    for (const q of [-1, 1]) B(0.102, 0.55, q * 0.045, 0.008, 0.05, 0.03, D_);
    B(-0.01, 0.65, 0, 0.225, 0.07, 0.235, HAIR[u.h]);
    B(-0.1, 0.55, 0, 0.04, u.g ? 0.26 : 0.14, 0.23, HAIR[u.h]);
    if (u.h === 4) B(0.03, 0.69, 0, 0.26, 0.05, 0.27, '#3f82dc');
    if (u.it) {
      at(u.x + Math.cos(u.a) * 0.42, 0.42 + hop, u.y + Math.sin(u.a) * 0.42, u.a, 1.15);
      bundle(g, u.it, S.time);
    } else if (u.m === 2 && u.happy) {
      at(u.x + Math.cos(u.a) * 0.45, 0.35 + hop, u.y + Math.sin(u.a) * 0.45, u.a);
      B(0, 0.15, 0, 0.2, 0.34, 0.34, '#1fa974', 0.1);
      B(0.105, 0.17, 0, 0.01, 0.12, 0.14, '#ffffff', 0.3);
      B(0, 0.35, 0, 0.03, 0.08, 0.16, '#fff4dc');
    }
  }
  function build(g) {
    const { at, B, C, shadow } = g,
      t = S.time;
    for (const u of S.cu) client(g, u);
    for (const d of S.pud) {
      at(d.x, 0, d.y);
      C(0, 0.012, 0, d.s * 2 * Math.min(1, d.l), 0.012, d.s * 1.7 * Math.min(1, d.l), '#9fe4f7', 0.35);
    }
    for (const T of S.ti)
      if (T) {
        const c = T.c,
          run = T.run > 0;
        if (c === 'W' || c === 'D') {
          const sh = run ? Math.sin(t * 47 + T.i) * (c === 'W' ? 0.022 + (T.run < 2.2 ? 0.025 : 0) : 0.012) : 0,
            W = c === 'W',
            hot = !W && T.idle > 5;
          at(T.x + sh, Math.abs(sh) * 0.6, T.y, T.a);
          B(0, 0.5, 0, 0.88, 0.92, 0.9, W ? '#eef3f2' : '#f2b632', hot && (t * 6) & 1 ? 0.5 : 0);
          B(0.445, 0.86, 0, 0.02, 0.16, 0.82, W ? '#2b9be0' : '#e07a1e');
          B(0.46, 0.86, -0.24, 0.02, 0.07, 0.2, run ? '#ffd84a' : '#57e0b0', 1);
          C(0.465, 0.86, 0.25, 0.1, 0.03, 0.1, D_, 0, 1, 3, PI / 2);
          C(0.45, 0.42, 0, 0.66, 0.05, 0.66, '#9aa5ab', 0, 1, 3, PI / 2);
          C(
            0.468,
            0.42,
            0,
            0.5,
            0.05,
            0.5,
            W ? (run ? '#6fd0f0' : '#22343c') : run ? '#ff9a3c' : '#33241a',
            run ? 0.5 : 0,
            1,
            3,
            PI / 2,
          );
          B(0, 0.97, 0, 0.8, 0.03, 0.82, W ? '#ffffff' : '#ffd27a');
          if (T.it) {
            const a = run ? t * 9 : 0.5;
            T.it.ps.forEach((q, i) => {
              const k = a + i * 2.1;
              B(0.497, 0.42 + Math.sin(k) * 0.12, Math.cos(k) * 0.12, 0.02, 0.15, 0.15, PC[q], 0.25, 1, 1, k);
            });
            if (!run) {
              at(T.x, 0.99, T.y, T.a, 1.05);
              bundle(g, T.it, t);
            }
          }
          if (run && W && !calm)
            for (let i = 0; i < 4; i++) {
              const u = (t * 0.7 + i * 0.25) % 1;
              at(T.x + Math.sin(i * 9 + t) * 0.3, 1 + u * 0.8, T.y + Math.cos(i * 7) * 0.3);
              const s = 0.11 * (1 - u);
              B(0, 0, 0, s, s, s, '#eafcff', 0.7, 1, 2, i);
            }
          if (hot && !calm)
            for (let i = 0; i < 4; i++) {
              const u = (t * 0.8 + i * 0.25) % 1;
              at(T.x + Math.sin(i * 5) * 0.2, 1 + u * 0.9, T.y + Math.cos(i * 5) * 0.2);
              const s = 0.1 + u * 0.16;
              B(0, 0, 0, s, s, s, '#6a6068', 0.2, 1, 2, t + i);
            }
        } else if (T.it) {
          const o = isBelt(c) ? T.bt - 0.5 : 0;
          at(T.x + o, 0.78, T.y, isBelt(c) ? 0 : T.a, 1.15);
          bundle(g, T.it, t);
        }
        if (isBelt(c))
          for (let i = 0; i < 3; i++) {
            const u = ((t / 0.95 + i / 3) % 1) - 0.5;
            at(T.x + u, 0.775, T.y);
            B(0, 0, 0, 0.05, 0.012, 0.86, '#6a6076');
          }
        if (c === 'E') {
          at(T.x - Math.cos(T.a) * 0.3, 0.77, T.y - Math.sin(T.a) * 0.3, 0, 1 + (T.ok || 0) * 0.5);
          C(0, 0.06, 0, 0.2, 0.1, 0.2, MU_, 0.3, 0.5);
          C(0, 0.12, 0, 0.05, 0.04, 0.05, D_);
        }
      }
    /* destaque da bancada que cada pessoa vai usar */
    if (S.ph === 'on')
      for (const p of S.hum)
        if (p.tg) {
          const T = p.tg,
            z = T.c === 'W' || T.c === 'D' ? 1.005 : 0.775;
          at(T.x, z, T.y);
          const c = COR[p.c];
          for (const [a, b, x, y] of [
            [0.48, 0, 0.05, 1],
            [-0.48, 0, 0.05, 1],
            [0, 0.48, 1, 0.05],
            [0, -0.48, 1, 0.05],
          ])
            B(a, 0.012, b, x, 0.03, y, c, 1);
        }
    for (const p of S.wk) worker(g, p);
    if (S.l.ship && !calm)
      for (let i = 0; i < 16; i++) {
        const u = (t * 0.11 + i * 0.0625) % 1;
        at(-14 + u * 28, 0.0, (i % 2 ? 1 : -1) * (S.h / 2 + 3.6 + ((i * 37) % 30) / 10) + Math.sin(t + i) * 0.1);
        B(0, 0, 0, 0.9, 0.03, 0.12, '#d9f4ff', 0.4);
      }
    for (const a of S.pa) {
      at(a.x, a.z, a.y, a.l * 9);
      B(0, 0, 0, a.s, a.s * 0.5, a.s, a.c, 0.7);
    }
  }
  const D_ = '#241a28',
    MU_ = '#f2b632';
  function scene2(r) {
    if (!S.cam) camera();
    GX.dynamic(build);
    const c = S.cam;
    c.li = S.l.ship ? 14 : 13;
    GX.shot(c, r, COLS[S.l.ship], { fg: 0.05, fd: [S.w / 2, S.h / 2 + 2], ro: c.r, ti: S.time });
  }
  function draw() {
    if (!GX.ok) return;
    GX.begin(Q);
    scene2([0, 0, W, H]);
    X.setTransform(DPR, 0, 0, DPR, 0, 0);
    X.clearRect(0, 0, W, H);
    if (S.demo || state === 'res') return;
    hud();
  }

  /* ---------- HUD ---------- */
  /* ícones das peças: cada cor tem um formato próprio, para não depender só da cor */
  const ICO = {};
  for (const c in PC) {
    const k = document.createElement('canvas');
    k.width = k.height = 96;
    const g = k.getContext('2d');
    g.scale(1.5, 1.5);
    g.fillStyle = PC[c];
    g.strokeStyle = '#241a28';
    g.lineWidth = 3.5;
    g.lineJoin = 'round';
    g.beginPath();
    const P =
      c === 'b'
        ? [16, 8, 48, 8, 53, 57, 37, 57, 32, 26, 27, 57, 11, 57]
        : c === 'r'
          ? [23, 6, 28, 12, 36, 12, 41, 6, 45, 20, 40, 28, 54, 56, 10, 56, 24, 28, 19, 20]
          : [21, 8, 27, 14, 37, 14, 43, 8, 59, 20, 52, 32, 45, 28, 45, 57, 19, 57, 19, 28, 12, 32, 5, 20];
    for (let i = 0; i < P.length; i += 2) g.lineTo(P[i], P[i + 1]);
    g.closePath();
    g.fill();
    g.stroke();
    ICO[c] = k;
  }
  /* uma etapa, um ícone e uma cor: os mesmos na máquina, na roupa e no pedido */
  const STEP = {
    lavar: { c: '#2b9be0', n: 'Lavar' },
    secar: { c: '#f08a24', n: 'Secar' },
    dobrar: { c: '#9259d6', n: 'Dobrar' },
    entregar: { c: '#1fa974', n: 'Entregar' },
    lixo: { c: '#d8577f', n: 'Doar' },
    cesto: { c: '#c47a2c', n: 'Receber' },
  };
  const GLY = {
    lavar(g) {
      g.beginPath();
      g.moveTo(32, 9);
      g.bezierCurveTo(44, 24, 50, 31, 50, 40);
      g.arc(32, 40, 18, 0, PI);
      g.bezierCurveTo(14, 31, 20, 24, 32, 9);
      g.fill();
      g.strokeStyle = STEP.lavar.c;
      g.lineWidth = 4.5;
      g.beginPath();
      g.moveTo(20, 42);
      g.quadraticCurveTo(26, 36, 32, 42);
      g.quadraticCurveTo(38, 48, 44, 42);
      g.stroke();
    },
    secar(g) {
      g.beginPath();
      g.arc(32, 32, 11, 0, TAU);
      g.fill();
      g.lineWidth = 5.5;
      g.lineCap = 'round';
      for (let i = 0; i < 8; i++) {
        const a = (i * PI) / 4;
        g.beginPath();
        g.moveTo(32 + Math.cos(a) * 17, 32 + Math.sin(a) * 17);
        g.lineTo(32 + Math.cos(a) * 23, 32 + Math.sin(a) * 23);
        g.stroke();
      }
    },
    dobrar(g) {
      for (const [y, w] of [
        [41, 44],
        [28, 40],
        [15, 36],
      ]) {
        g.beginPath();
        g.roundRect(32 - w / 2, y, w, 10, 4);
        g.fill();
      }
      g.fillStyle = STEP.dobrar.c;
      for (const y of [41, 28, 15]) g.fillRect(40, y + 3.5, 9, 3);
    },
    entregar(g) {
      g.beginPath();
      g.roundRect(13, 23, 38, 31, 5);
      g.fill();
      g.lineWidth = 5;
      g.beginPath();
      g.arc(32, 23, 10, PI, 0);
      g.stroke();
      g.strokeStyle = STEP.entregar.c;
      g.lineWidth = 5.5;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(23, 38);
      g.lineTo(30, 45);
      g.lineTo(42, 32);
      g.stroke();
    },
    lixo(g) {
      g.beginPath();
      g.moveTo(32, 54);
      g.bezierCurveTo(4, 34, 8, 12, 21, 12);
      g.bezierCurveTo(28, 12, 32, 19, 32, 21);
      g.bezierCurveTo(32, 19, 36, 12, 43, 12);
      g.bezierCurveTo(56, 12, 60, 34, 32, 54);
      g.fill();
    },
    cesto(g) {
      g.beginPath();
      g.moveTo(10, 28);
      g.lineTo(54, 28);
      g.lineTo(48, 54);
      g.lineTo(16, 54);
      g.fill();
      g.beginPath();
      g.arc(24, 24, 8, PI, 0);
      g.arc(39, 23, 9, PI, 0);
      g.fill();
      g.fillStyle = STEP.cesto.c;
      for (const y of [35, 43]) g.fillRect(16, y, 32, 3);
    },
  };
  const CHIP = {};
  for (const k in STEP) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    g.scale(2, 2);
    g.fillStyle = '#241a28';
    g.beginPath();
    g.roundRect(0, 0, 64, 64, 17);
    g.fill();
    g.fillStyle = STEP[k].c;
    g.beginPath();
    g.roundRect(3.5, 3.5, 57, 57, 14);
    g.fill();
    g.fillStyle = g.strokeStyle = '#ffffff';
    g.translate(6.4, 6.4);
    g.scale(0.8, 0.8);
    GLY[k](g);
    CHIP[k] = c;
  }
  const chip = (k, x, y, z, a = 1) => {
    X.imageSmoothingEnabled = true;
    X.globalAlpha *= a;
    X.drawImage(CHIP[k], x - z / 2, y - z / 2, z, z);
    X.globalAlpha /= a;
  };
  /* próxima etapa de uma trouxa */
  const nextOf = (st) =>
      st === 0
        ? 'lavar'
        : st === 1
          ? 'secar'
          : st === 2
            ? S.l.fold
              ? 'dobrar'
              : 'entregar'
            : st === 3
              ? 'entregar'
              : 'lavar',
    stepOf = (I) => (S.org.has(I) ? 'lixo' : I.ps.includes('p') && !wants('p') ? 'lavar' : nextOf(I.st));
  const KIND = { W: 'lavar', D: 'secar', F: 'dobrar', E: 'entregar', T: 'lixo' },
    SN = ['suja', 'molhada', 'seca', 'dobrada', 'encolhida'],
    PLN = { w: 'branca', b: 'azul', r: 'vermelha' };
  const PAD = [
      [['LS'], 'Andar'],
      [['A'], 'Pegar e soltar'],
      [['X'], 'Ligar, dobrar, correr'],
      [['Start'], 'Pausa'],
    ],
    PAD_SOLO = [...PAD.slice(0, 3), [['Y', 'LB'], 'Mudar de funcionário'], PAD[3]];
  const TAG = { kb1: ['Espaço', 'F'], kb2: ['Enter', 'Shift'] },
    key = (p, k) => {
      const d = p.h.dev;
      return d[0] === 't' ? '' : (TAG[d] || ['A', 'X'])[k] + ': ';
    };
  /* ao chegar perto: ícone, nome da bancada e o que dá para fazer agora */
  function info(p) {
    const t = p.tg,
      I = p.it,
      T = t && t.it;
    if (!t) return null;
    const c = t.c,
      f = (a) => key(p, 0) + a,
      u = (a) => key(p, 1) + a,
      o = (k, n, a) => ({ k, n, a });
    const multi = T && T.ps.length > 1,
      sep = () => u(stain(T.ps) ? 'separar vermelha' : 'pegar uma');
    if (c === 'R')
      return o(
        'cesto',
        T ? 'Roupa do cliente' : 'Chegada',
        !T
          ? I
            ? 'Aqui é só a chegada'
            : 'Espere um cliente'
          : !I
            ? f('pegar') + (multi ? ', ' + sep() : '')
            : I.st === 0 && I.ps.length + T.ps.length <= 3
              ? f('juntar')
              : 'Largue a roupa antes',
      );
    if (isBelt(c))
      return o(
        'cesto',
        T ? 'Roupa ' + PLN[T.ps[0]] + ' na esteira' : 'Esteira dos clientes',
        T && (!I || (I.st === 0 && I.ps.length < 3)) ? f('pegar') : '',
      );
    if (c === 'T')
      return o('lixo', 'Caixa de doação', I ? (spare(I) ? f('doar') : 'Essa roupa tem dono') : 'Para roupa sem dono');
    if (c === 'E')
      return o(
        'entregar',
        'Entrega',
        !I
          ? 'Traga a roupa pronta'
          : I.st === 4
            ? 'Encolheu, lave de novo'
            : !I.ps.some(wants) && I.ps.includes('p')
              ? 'Manchada, lave de novo'
              : I.st === 0
                ? 'Falta lavar'
                : I.st === 1
                  ? 'Falta secar'
                  : S.l.fold && I.st === 2
                    ? 'Falta dobrar'
                    : live().some((q) => q.ps.some((e) => !e.d && I.ps.includes(e.c)))
                      ? f('entregar')
                      : 'Ninguém pediu essa',
      );
    const more = I && T && I.st === T.st && T.ps.length + I.ps.length <= 3;
    if (c === 'W')
      return o(
        'lavar',
        'Lavadora',
        t.run > 0
          ? 'Lavando…'
          : canStart(t)
            ? more
              ? f('juntar') + ', ' + u('ligar')
              : u('ligar')
            : T
              ? I && !(I.st === 1 && I.ps.length + T.ps.length <= 3)
                ? 'Tire a roupa lavada'
                : f('pegar')
              : !I
                ? 'Coloque roupa suja'
                : accW(I)
                  ? f(I.st === 0 ? 'colocar' : 'lavar de novo')
                  : 'Essa já está limpa',
      );
    if (c === 'D')
      return o(
        'secar',
        'Secadora',
        t.run > 0
          ? 'Secando…'
          : canStart(t)
            ? more
              ? f('juntar') + ', ' + u('ligar')
              : u('ligar')
            : T
              ? I && !(I.st === 2 && I.ps.length + T.ps.length <= 3)
                ? 'Tire a roupa seca'
                : f('pegar')
              : !I
                ? 'Coloque roupa molhada'
                : I.st === 1
                  ? f('colocar')
                  : I.st === 0 || I.st === 4
                    ? 'Lave antes'
                    : 'Só roupa molhada',
      );
    if (c === 'F')
      return o(
        'dobrar',
        'Mesa de dobrar',
        T && T.st === 2
          ? more
            ? f('colocar junto')
            : p.h.dev[0] === 't'
              ? 'Segure Dobrar'
              : 'Segure ' + key(p, 1) + 'dobrar'
          : T
            ? f('pegar')
            : !I
              ? 'Coloque roupa seca'
              : I.st === 2
                ? f('colocar')
                : I.st < 2
                  ? 'Seque antes'
                  : I.st === 3
                    ? 'Já está dobrada'
                    : 'Lave de novo',
      );
    if (T)
      return o(
        stepOf(T),
        S.org.has(T) ? 'Roupa sem dono' : 'Roupa ' + SN[T.st],
        !I
          ? f('pegar') + (multi ? ', ' + sep() : '')
          : I.st === T.st && T.ps.length + I.ps.length <= 3
            ? f('juntar')
            : f('trocar'),
      );
    return o(null, 'Bancada', I ? f('deixar aqui') : '');
  }
  /* em que etapa está cada peça pedida: usa a peça mais adiantada daquela cor, primeiro nos pedidos mais urgentes */
  function progress() {
    const pool = { w: [], b: [], r: [], p: [] },
      add = (I, run) => {
        if (I && I.st < 4) for (const c of I.ps) pool[c].push(I.st + (run ? 0.5 : 0));
      };
    for (const t of S.ti) if (t && !isBelt(t.c)) add(t.it, t.run > 0);
    for (const p of S.wk) add(p.it);
    for (const c in pool) pool[c].sort((a, b) => b - a);
    const M = new Map();
    for (const o of [...S.or].sort((a, b) => a.t - b.t))
      for (const q of o.ps) if (!q.d) M.set(q, pool[q.c].length ? pool[q.c].shift() : 0);
    return M;
  }
  /* rosto do cliente no pedido: o humor cai junto com o tempo */
  function mug(o, x, y, q) {
    const u = o.u,
      m = o.out ? (o.win ? 1 : -1) : o.t / o.T > 0.55 ? 1 : o.t / o.T > 0.25 ? 0 : -1,
      D = '#241a28';
    X.lineWidth = q * 0.14;
    X.strokeStyle = D;
    X.lineJoin = X.lineCap = 'round';
    const R = (a, b, w, h, r, c) => {
      X.fillStyle = c;
      X.beginPath();
      X.roundRect(x + a * q, y + b * q, w * q, h * q, r * q);
      X.fill();
      X.stroke();
    };
    if (u.g) R(-1, -1, 2, 2.1, 0.5, HAIR[u.h]);
    R(-1.05, 0.85, 2.1, 1.15, 0.35, SHIRT[u.s]);
    R(-0.8, -0.85, 1.6, 1.85, 0.45, SKIN[u.k]);
    R(-0.9, -1.2, 1.8, 0.62, 0.3, HAIR[u.h]);
    if (u.h === 4) R(-1, -1.35, 2, 0.5, 0.2, '#3f82dc');
    X.fillStyle = D;
    for (const s of [-1, 1]) {
      X.beginPath();
      X.arc(x + s * 0.36 * q, y + 0.02 * q, q * 0.13, 0, TAU);
      X.fill();
    }
    X.beginPath();
    if (m > 0) X.arc(x, y + 0.34 * q, q * 0.3, 0.15 * PI, 0.85 * PI);
    else if (m < 0) {
      X.arc(x, y + 0.8 * q, q * 0.28, 1.2 * PI, 1.8 * PI);
      X.moveTo(x - 0.6 * q, y - 0.36 * q);
      X.lineTo(x - 0.2 * q, y - 0.18 * q);
      X.moveTo(x + 0.6 * q, y - 0.36 * q);
      X.lineTo(x + 0.2 * q, y - 0.18 * q);
    } else {
      X.moveTo(x - 0.25 * q, y + 0.55 * q);
      X.lineTo(x + 0.25 * q, y + 0.55 * q);
    }
    X.stroke();
  }
  let PL_ = [],
    CARD = [];
  function panel(p, u) {
    u = Math.max(u, 13.5);
    const m = info(p);
    if (!m) return;
    const T = p.tg,
      s = proj(S.cam, T.x, T.y, T.c === 'W' || T.c === 'D' ? 1.75 : 1.5),
      k = u * 0.98,
      ic = m.k ? u * 2.1 : 0,
      full = S.n <= 4 && m.a;
    X.font = F(k);
    const w1 = X.measureText(m.n).width;
    X.font = F(k * 0.92);
    const w2 = full ? X.measureText(m.a).width : 0,
      w = Math.max(w1, w2) + ic + u * (m.k ? 1.1 : 0.9),
      h = u * (full ? 2.6 : m.k ? 2.4 : 1.6),
      y0 = Math.max(env.t + u * (H > W * 1.05 ? 3.4 : 4), s[1] - h);
    let x = clamp(s[0] - w / 2, 6, W - w - 6),
      y = y0;
    /* os pedidos ficam em cima: a placa desce até caber embaixo deles */
    for (const c of CARD) if (x < c[0] + c[2] && x + w > c[0] && y < c[1] + c[3] + 5) y = c[1] + c[3] + 5;
    /* não cobre a placa de outra pessoa: desliza para o lado livre mais perto */
    const hit = (x) => PL_.find((q) => x < q[0] + q[2] + 5 && x + w + 5 > q[0] && y < q[1] + q[3] && y + h > q[1]),
      b0 = hit(x);
    if (b0) {
      const c = [b0[0] - w - 6, b0[0] + b0[2] + 6]
        .filter((v) => v >= 6 && v + w <= W - 6 && !hit(v))
        .sort((a, b) => Math.abs(a - x) - Math.abs(b - x));
      if (c.length) x = c[0];
    }
    PL_.push([x, y, w, h]);
    X.fillStyle = 'rgba(22,10,16,.92)';
    X.beginPath();
    X.roundRect(x, y, w, h, u * 0.4);
    X.fill();
    X.strokeStyle = COR[p.c];
    X.lineWidth = 2.5;
    X.stroke();
    if (m.k) chip(m.k, x + u * 0.35 + ic / 2, y + h / 2, ic);
    const tx = x + (m.k ? ic + u * 0.7 : u * 0.45);
    X.textAlign = 'left';
    X.textBaseline = 'alphabetic';
    X.fillStyle = '#fff6e4';
    X.font = F(k);
    X.fillText(m.n, tx, y + (full ? u * 1.12 : h / 2 + k * 0.34));
    if (full) {
      X.fillStyle = '#ffd84a';
      X.font = F(k * 0.92);
      X.fillText(m.a, tx, y + u * 2.15);
    }
  }
  function hud() {
    const por = H > W * 1.05,
      u = clamp(Math.min(W, H * 1.25) / 34, 11, 26),
      pt = env.t,
      tc = S.hum.some((p) => p.h.dev[0] === 't'),
      bar = (x, y, w, v, c) => {
        X.fillStyle = 'rgba(22,10,16,.85)';
        X.fillRect(x - w / 2 - 2, y - 2, w + 4, u * 0.4 + 4);
        X.fillStyle = c;
        X.fillRect(x - w / 2, y, w * clamp(v, 0, 1), u * 0.4);
      },
      near = (t) => S.hum.some((p) => p.tg === t),
      gp = S.hum.some((p) => p.h.dev[0] === 'g'),
      /* rótulo da máquina, com o botão do controle que faz aquela ação */
      action = (s, x, y, c) => {
        txt(s, x, y, u, c, 'center');
        if (gp) glyph('X', x - X.measureText(s).width / 2 - u * 1.6, y - u * 0.35, u);
      };
    /* placas: cada máquina mostra o próprio ícone; roupa parada mostra a próxima etapa */
    for (const t of S.ti)
      if (t) {
        const k = KIND[t.c],
          q = k ? proj(S.cam, t.x, t.y, t.c === 'W' || t.c === 'D' ? 1.45 : 1.12) : null,
          z = u * 1.55;
        if (k && !near(t)) chip(k, q[0], q[1], z);
        if (t.run > 0)
          bar(q[0], q[1] + (near(t) ? 0 : z * 0.62), u * 2.4, 1 - t.run / (t.c === 'W' ? WASH : DRY), STEP[k].c);
        else if (t.c === 'F' && t.t > 0 && t.it) bar(q[0], q[1] + z * 0.62, u * 2.4, t.t, STEP.dobrar.c);
        else if (!near(t)) {
          if (canStart(t)) {
            if ((S.time * 2) & 1) action('Ligar', q[0], q[1] - z * 0.65, '#ffd84a');
          } else if ((t.c === 'W' || t.c === 'D') && t.it)
            txt(
              t.idle > 5 ? 'Vai encolher!' : 'Pronto',
              q[0],
              q[1] - z * 0.65,
              u,
              t.idle > 5 ? '#ff7a5c' : '#57e0b0',
              'center',
            );
          else if (t.c === 'F' && t.it)
            if (t.it.st === 2) action('Dobrar', q[0], q[1] - z * 0.65, '#e0c8ff');
            else txt('Pronto', q[0], q[1] - z * 0.65, u, '#57e0b0', 'center');
        }
        if (t.c === 'C' && t.it && !near(t)) {
          const s = proj(S.cam, t.x, t.y, 1.25);
          chip(stepOf(t.it), s[0], s[1], u * 1.15);
        }
        if (t.c === 'R' && t.it && !near(t)) {
          const s = proj(S.cam, t.x, t.y, 1.3);
          chip('cesto', s[0], s[1], u * (1.5 + (calm ? 0 : Math.sin(S.time * 6) * 0.12)));
        }
        if (t.w > 0)
          txt('Vermelha mancha branca!', clamp(q[0], u * 6, W - u * 6), q[1] - u * 2.6, u * 1.1, '#ff8cc0', 'center');
        if (t.pop) {
          const s = q || proj(S.cam, t.x, t.y, 1.2);
          txt(t.pop.v, s[0], s[1] - u * (3 - t.pop.l), u * 1.6, t.pop.v[0] === '+' ? '#ffd84a' : '#ff8cc0', 'center');
        }
      }
    for (const p of S.wk) {
      const s = proj(S.cam, p.x, p.y, 1.3),
        c = COR[p.c];
      if (p.h) {
        if (S.n > 1) txt(NOME[p.c], s[0], s[1], u * 0.8, c, 'center');
        X.fillStyle = c;
        X.beginPath();
        X.moveTo(s[0] - u * 0.32, s[1] + u * 0.2);
        X.lineTo(s[0] + u * 0.32, s[1] + u * 0.2);
        X.lineTo(s[0], s[1] + u * 0.6);
        X.fill();
        if (p.h.lost) txt('Controle desconectado', s[0], s[1] - u, u * 0.9, '#ff5b45', 'center');
      }
      if (p.it) {
        const e = proj(S.cam, p.x + Math.cos(p.a) * 0.42, p.y + Math.sin(p.a) * 0.42, 0.62 + p.it.ps.length * 0.12);
        chip(stepOf(p.it), e[0] + u * 0.9, e[1] - u * 0.3, u * 1.35);
      }
    }
    PL_ = [];
    if (S.ph === 'on') for (const p of S.hum) if (p.busy <= 0) panel(p, u);
    /* tempo, renda e estrelas */
    const R = W - (tc ? btns(S.hum.find((p) => p.h.rc[0] + p.h.rc[2] >= W - 1).h).pause[2] * 2.6 + 8 : 10),
      bw = u * (por ? 18 : 9.5),
      bh = u * (por ? 2.4 : 3.5),
      bx = por ? 8 : R - bw,
      by = pt + 8;
    X.fillStyle = 'rgba(22,10,16,.86)';
    X.fillRect(bx, by, bw, bh);
    const T = Math.max(0, Math.ceil(S.t)),
      tm = ((T / 60) | 0) + ':' + String(T % 60).padStart(2, '0'),
      nx = [0, 1, 2].find((k) => S.pts < goal(k));
    txt(tm, bx + u * 0.6, by + u * 1.65, u * 1.6, T < 11 && (S.time * 3) & 1 ? '#ff5b45' : '#ffeecb');
    txt(S.pts, bx + u * (por ? 7.2 : 9), by + u * 1.65, u * 1.6, '#ffd84a', 'right');
    const sx = por ? bx + u * 8 : bx + u * 0.6,
      sy = por ? by + u * 1.2 : by + u * 2.65;
    for (let k = 0; k < 3; k++)
      star2(sx + u * 0.6 + k * u * 1.35, sy, u * 0.62, S.pts >= goal(k) ? '#ffd84a' : 'rgba(255,238,203,.25)');
    txt(
      nx === undefined ? 'Máximo!' : 'faltam ' + (goal(nx) - S.pts),
      por ? bx + u * 17.5 : bx + u * 9,
      por ? by + u * 1.55 : sy + u * 0.35,
      u * 0.8,
      '#ffeecb',
      'right',
    );
    if (S.combo > 1 && S.ph === 'on')
      txt(
        'Sequência x' + S.combo,
        por ? bx + bw : bx + bw / 2,
        por ? by + bh + u * 1.2 : by + bh + u * 1.1,
        u * 0.95,
        '#57e0b0',
        por ? 'right' : 'center',
      );
    /* pedidos: embaixo de cada peça ficam as etapas. A grande é a próxima; as feitas viram um ponto verde */
    {
      const u0 = u,
        np = S.or.reduce((a, o) => a + o.ps.length, 0),
        um = Math.max(u0, 13),
        lw = (np * (S.l.fold ? 3.05 : 2.5) + S.or.length * 2.75) * um + S.or.length * 6,
        sp = por ? W - 16 : bx - 14;
      {
        const u = lw > sp ? um * Math.max(0.72, sp / lw) : um;
        CARD = [];
        const PR = progress(),
          ST = S.l.fold ? ['lavar', 'secar', 'dobrar'] : ['lavar', 'secar'],
          pw = u * (S.l.fold ? 3.05 : 2.5),
          z = u * 1.95,
          ch = u * 4.9,
          mw = por ? W - 8 : bx - 6;
        let x = 8,
          y = pt + (por ? u * 3.1 : 8);
        for (const o of S.or) {
          const fw = u * 2.35,
            w = o.ps.length * pw + u * 0.4 + fw,
            al = o.out ? clamp(o.out / 0.7, 0, 1) : 1;
          if (x + w > mw && x > 8) {
            x = 8;
            y += ch + 6;
          }
          CARD.push([x, y, w, ch]);
          const lo = o.t / o.T < 0.25 && !o.out,
            dy = o.hit > 0 ? -Math.sin(o.hit * 8) * 4 : 0;
          X.globalAlpha = al;
          X.fillStyle = o.out ? (o.win ? '#22c58a' : '#a82a1c') : lo && (S.time * 4) & 1 ? '#ffb3a0' : '#fff4dc';
          X.fillRect(x, y + dy, w, ch);
          X.fillStyle = 'rgba(36,26,40,.18)';
          X.fillRect(x + 4, y + dy + ch - u * 0.7, w - 8, u * 0.45);
          X.fillStyle = lo ? '#e8412c' : o.t / o.T < 0.55 ? '#f2b632' : '#22a876';
          X.fillRect(x + 4, y + dy + ch - u * 0.7, (w - 8) * clamp(o.t / o.T, 0, 1), u * 0.45);
          mug(o, x + fw / 2 + u * 0.1, y + dy + u * 2.1, u * 0.92);
          o.ps.forEach((q, i) => {
            const cx = x + fw + (i + 0.5) * pw,
              b = y + dy + u * 0.2,
              cy = y + dy + u * 3.12;
            X.imageSmoothingEnabled = true;
            X.globalAlpha = al * (q.d ? 0.35 : 1);
            X.drawImage(ICO[q.c], cx - z / 2, b, z, z);
            X.globalAlpha = al;
            {
              X.fillStyle = 'rgba(36,26,40,.15)';
              X.fillRect(cx - pw / 2 - 0.5, y + dy + u * 0.4, 1, ch - u * 1.5);
            }
            if (q.d || o.out) {
              if (o.win || q.d) {
                X.strokeStyle = '#138a58';
                X.lineWidth = u * 0.36;
                X.lineCap = 'round';
                X.lineJoin = 'round';
                X.beginPath();
                X.moveTo(cx - u * 0.6, cy);
                X.lineTo(cx - u * 0.12, cy + u * 0.5);
                X.lineTo(cx + u * 0.75, cy - u * 0.55);
                X.stroke();
              }
              return;
            }
            const st = PR.get(q) || 0,
              n = Math.floor(st),
              run = st % 1 > 0;
            if (n >= ST.length) {
              chip('entregar', cx, cy, u * (1.75 + (calm ? 0 : Math.sin(S.time * 7) * 0.12)));
              return;
            }
            const sz = ST.map((_, k) => (k < n ? 0.5 : k === n ? 1.45 : 0.95)),
              tot = sz.reduce((a, b) => a + b, 0) * u;
            let ax = cx - tot / 2;
            ST.forEach((k, j) => {
              const zz = sz[j] * u,
                mx = ax + zz / 2;
              if (j < n) {
                X.fillStyle = '#1fa974';
                X.beginPath();
                X.arc(mx, cy, u * 0.2, 0, TAU);
                X.fill();
              } else {
                chip(
                  k,
                  mx,
                  cy,
                  zz * (j === n && run && !calm ? 1 + Math.sin(S.time * 9) * 0.09 : 1),
                  j === n ? 1 : 0.75,
                );
                /* rosa nasce de branca com vermelha na mesma lavagem */
                if (j === 0 && q.c === 'p' && n === 0)
                  for (const [c, d] of [
                    ['w', -1],
                    ['r', 1],
                  ])
                    X.drawImage(ICO[c], mx + d * u * 0.42 - u * 0.4, cy + u * 0.25, u * 0.8, u * 0.8);
              }
              ax += zz;
            });
          });
          X.globalAlpha = 1;
          x += w + 6;
        }
      }
    }
    if (S.ph === 'ko') {
      const n = Math.ceil(S.pt - 1),
        m = Math.min(u * 2.6, W / 14),
        y0 = H * 0.34;
      X.fillStyle = 'rgba(22,10,16,.8)';
      X.fillRect(0, y0, W, m * 5.5);
      txt(S.l.n, W / 2, y0 + m * 1.4, m, '#ffeecb', 'center', 1, W * 0.92);
      const wr = S.l.tip.match(/.{1,46}(\s|$)/g);
      (por ? wr : [S.l.tip]).forEach((s, i) =>
        txt(s.trim(), W / 2, y0 + m * (2.25 + i * 0.58), m * 0.5, '#ffd84a', 'center', 0, W * 0.94),
      );
      const L_ = ['cesto', 'lavar', 'secar', ...(S.l.fold ? ['dobrar'] : []), 'entregar'],
        g = Math.min(m * 3.2, (W * 0.94) / L_.length);
      L_.forEach((k, i) => {
        const cx = W / 2 + (i - (L_.length - 1) / 2) * g;
        chip(k, cx, y0 + m * 4.05, m * 1.15);
        txt(STEP[k].n, cx, y0 + m * 5.2, m * 0.46, '#ffeecb', 'center');
        if (i) txt('›', cx - g / 2, y0 + m * 4.4, m * 0.95, '#ffd84a', 'center');
      });
      if (n > 0 && n < 4) txt(n, W / 2, H * 0.31, u * 3, '#ffeecb', 'center', 1);
    }
    if (S.msgT > 0) txt(S.msg, W / 2, H * 0.48, Math.min(u * 3, W * 0.075), '#ffeecb', 'center', 1, W * 0.94);
    if (gp && S.ph !== 'fim')
      legend(S.n === 1 ? PAD_SOLO : PAD, W / 2, H - env.b - 4, clamp(u * 0.85, 10, 20), W * 0.96);
    if (S.n === 1 && S.time < 14 && !tc && !gp && S.ph === 'on')
      txt(
        'Sozinho? Y ou E alterna entre os dois funcionários',
        W / 2,
        H - u * 0.8,
        u * 1.05,
        '#ffeecb',
        'center',
        0,
        W * 0.9,
      );
    for (const p of S.hum)
      if (p.h.dev[0] === 't') {
        const b = btns(p.h),
          t = p.tg,
          ci = (q, a, s, k) => {
            X.beginPath();
            X.arc(q[0], q[1], q[2], 0, TAU);
            X.fillStyle = a;
            X.fill();
            X.lineWidth = 3;
            X.strokeStyle = COR[p.c];
            X.stroke();
            txt(s, q[0], q[1] + q[2] * k * 0.35, q[2] * k, '#ffeecb', 'center');
          };
        ci(b.fire, 'rgba(200,50,36,.8)', p.it ? 'Soltar' : 'Pegar', 0.5);
        ci(
          b.sw,
          'rgba(15,111,107,.88)',
          canStart(t) ? 'Ligar' : t && t.c === 'F' && t.it && t.it.st === 2 ? 'Dobrar' : 'Correr',
          0.48,
        );
        if (S.n === 1) ci(b.chg, 'rgba(22,10,16,.8)', 'Mudar', 0.52);
        if (p.h.rc[0] + p.h.rc[2] >= W - 1 && p.h.rc[1] < 1) ci(b.pause, 'rgba(22,10,16,.75)', 'II', 1);
        let st = b.stick,
          k = [0, 0];
        for (const q of touches.values())
          if (q.p === p.h && q.m === 'mv') {
            st = [q.x0, q.y0, st[2]];
            const dx = q.x - q.x0,
              dy = q.y - q.y0,
              l = Math.max(1, hyp(dx, dy) / st[2]);
            k = [dx / l, dy / l];
          }
        X.beginPath();
        X.arc(st[0], st[1], st[2], 0, TAU);
        X.fillStyle = 'rgba(22,10,16,.35)';
        X.fill();
        X.strokeStyle = COR[p.c];
        X.lineWidth = 3;
        X.stroke();
        X.beginPath();
        X.arc(st[0] + k[0], st[1] + k[1], st[2] * 0.45, 0, TAU);
        X.fillStyle = 'rgba(255,238,203,.7)';
        X.fill();
      }
  }
  function star2(x, y, r, c) {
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

  /* ---------- fluxo ---------- */
  function begin(q) {
    if (locked(q)) q = 0;
    enter(q);
  }
  function enter(q) {
    vw = vh = 0;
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
  function layout() {
    const t = lobby.filter((l) => l.dev[0] === 't'),
      r = rects(t.length);
    t.forEach((l, i) => {
      l.rc = r[i];
    });
    for (const l of lobby) if (l.dev[0] !== 't') l.rc = [0, 0, W, H];
  }
  addEventListener('resize', () => {
    if (MODE === 'lav') layout();
  });
  function over() {
    state = 'res';
    resT = performance.now();
    const s = [0, 1, 2].filter((k) => S.pts >= goal(k)).length,
      la = S.q === 5;
    best[S.q] = Math.max(best[S.q], s);
    save();
    S.nx = s && !la ? S.q + 1 : s ? -1 : S.q;
    $('rt').textContent = ['Não deu tempo', 'Boa, passou!', 'Lavagem caprichada', 'Limpeza perfeita'][s];
    $('rs').textContent =
      '★★★'.slice(0, s) +
      '☆☆☆'.slice(0, 3 - s) +
      '  Renda ' +
      S.pts +
      (s < 3 ? ', faltaram ' + (goal(s) - S.pts) + ' para ' + (s ? s + 1 + ' estrelas' : 'a primeira estrela') : '') +
      '. Entregues ' +
      S.ok +
      ', perdidos ' +
      S.bad;
    /* prêmios de brincadeira: cada um fica com quem mais fez */
    const AW = [
        ['ent', 'Entrega turbo'],
        ['dob', 'Dobradura de ouro'],
        ['lav', 'Mestre da espuma'],
        ['man', 'Rosa-choque'],
        ['esc', 'Patinação artística'],
      ],
      w = new Map();
    for (const [k, n] of AW) {
      let b = null;
      for (const p of lobby) if (p.st[k] > 0 && !w.has(p) && (!b || p.st[k] > b.st[k])) b = p;
      if (b) w.set(b, n);
    }
    const pl = (n, a, b) => n + ' ' + (n === 1 ? a : b);
    rank(
      [...lobby],
      (p) =>
        (w.get(p) || 'Funcionário do mês') +
        ': ' +
        pl(p.st.ent, 'entrega', 'entregas') +
        ', ' +
        pl(p.st.dob, 'dobra', 'dobras'),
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
    view(a, b) {
      vw = a;
      vh = b || 0;
    },
    demo(q) {
      setup(q, [], true);
    },
    setup,
    get hum() {
      return S ? S.hum.map((p) => p.h) : [];
    },
    get S() {
      return S;
    },
  };
})();
