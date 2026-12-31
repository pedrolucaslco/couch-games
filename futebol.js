'use strict';
/* Futebol do Barulho — 4 contra 4 mais goleiros, tela única, de 1 a 8 pessoas.
   Usa de game.js: entrada (read, btns), som, texto (txt), telas. Usa de gl.js: as peças 3D.
   Campo centrado em 0: x é o comprimento, y a largura, z a altura. Time 0 ataca para +x. */
const FT = (() => {
  const A = 11,
    W0 = 6.5,
    GW = 1.65,
    GH = 1.55,
    NET = 1.15,
    DUR = 180;
  const TEAM = [
    { n: 'Vermelho', c: '#e8412c', d: '#a82a1c' },
    { n: 'Azul', c: '#2f7fe0', d: '#1c4f94' },
  ];
  const QUAD = ['Rua', 'Sabão', 'Quintal'],
    LONGO = ['Rua do bairro', 'Quadra de sabão', 'Quintal'];
  /* jogador: aceleração; bola: atrito */
  const CH = [
    { ac: 30, fr: 0.95 },
    { ac: 8.5, fr: 0.5 },
    { ac: 26, fr: 1.15 },
  ];
  const COL = [
    {
      fog: [134, 176, 196],
      col: pal('#ffffff', '#ffffff', '#ffffff', '#f4ead2', '#57535c', '#504c55', '#a89a8b', '#988a7c'),
    },
    {
      fog: [150, 205, 225],
      col: pal('#ffffff', '#ffffff', '#ffffff', '#ffffff', '#2f9fd8', '#48b4e6', '#79b34a', '#6ea844'),
    },
    {
      fog: [150, 196, 170],
      col: pal('#ffffff', '#ffffff', '#ffffff', '#f6f3e4', '#5fa83f', '#549a38', '#8a6a48', '#7f6142'),
    },
  ];
  const DIF = [
    { n: 'fácil', sp: 0.78, st: 0.6, err: 0.32, gk: 1.7, rt: 0.34, shot: 4.6, th: 0.36 },
    { n: 'normal', sp: 0.9, st: 1.15, err: 0.2, gk: 2.4, rt: 0.24, shot: 5.8, th: 0.22 },
    { n: 'difícil', sp: 1.02, st: 2, err: 0.12, gk: 3.3, rt: 0.14, shot: 7, th: 0.13 },
  ];
  const ALLY = { sp: 0.95, st: 1.3, err: 0.18, gk: 2.6, rt: 0.22, shot: 5, th: 0.18 };
  let S = null;
  const opt = { vs: false, dif: 0 };
  const hyp = Math.hypot,
    dst = (a, b) => hyp(a.x - b.x, a.y - b.y);

  /* ---------- partida ---------- */
  function setup(q, list, demo) {
    S = {
      q,
      demo,
      pl: [],
      hum: [],
      bot: [],
      pa: [],
      b: { x: 0, y: 0, z: 0.17, vx: 0, vy: 0, vz: 0, o: null, to: null, last: null, prev: null, rot: 0, ra: 0, tr: 0 },
      sc: [0, 0],
      t: DUR,
      time: 0,
      ph: 'ko',
      pt: demo ? 0.1 : 3.4,
      ko: 0,
      msg: '',
      msgT: 0,
      sub: '',
      gold: false,
      cam: null,
      cheer: 0,
      shk: 0,
      obs: [],
      w: 0,
    };
    for (let t = 0; t < 2; t++) {
      const hs = list.filter((l) => l.team === t),
        rl = [3, 1, 2, 0];
      for (let i = 0; i < 4; i++) {
        const h = hs[i] || null;
        add(t, rl[i], h);
      }
      add(t, 4, null);
    }
    if (q === 2)
      S.obs = [
        { x: -3.5, y: -2, a: 0.7 },
        { x: 3.5, y: 2, a: 3.8 },
      ].map((o) => ({ ...o, vx: Math.cos(o.a) * 1.9, vy: Math.sin(o.a) * 1.9, an: 0, aw: true, at: 0 }));
    GX.scene(scene);
    place(0);
    camera(1);
  }
  function add(t, r, h) {
    const p = {
      t,
      r,
      k: r === 4,
      h,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      a: t ? PI : 0,
      bob: 0,
      mv: 0,
      stun: 0,
      sl: 0,
      cd: 0,
      lock: 0,
      ch: -1,
      kt: 0,
      en: 1,
      buf: 0,
      st: 0,
      hold: 0,
      th: rnd(0.3),
      tx: 0,
      ty: 0,
      skin: ['#d99a6c', '#8a5a3c', '#f0c39a', '#b57a50'][(r + t * 2) % 4],
      hair: ['#2b1a14', '#5a3217', '#1a1a22', '#8a5a20'][(r * 3 + t) % 4],
    };
    p.ai = S.demo ? DIF[1] : t === 0 || versus() ? ALLY : DIF[opt.dif];
    S.pl.push(p);
    if (h) {
      S.hum.push(p);
      h.g = 0;
      h.as = 0;
      h.ds = 0;
      h.fp = p;
    }
  }
  const HOME = [
    [-7, 0],
    [-3.6, -3.1],
    [-3.6, 3.1],
    [-1.4, 0],
    [-A + 0.45, 0],
  ];
  function place(ko) {
    S.ko = ko;
    const b = S.b;
    Object.assign(b, {
      x: 0,
      y: 0,
      z: 0.17,
      vx: 0,
      vy: 0,
      vz: 0,
      o: null,
      to: null,
      last: null,
      prev: null,
      lastH: null,
      prevH: null,
      shot: null,
    });
    for (const p of S.pl) {
      const d = p.t ? -1 : 1,
        h = HOME[p.r];
      p.x = h[0] * d;
      p.y = h[1] * d;
      if (p.r === 3) {
        p.x = (p.t === ko ? -0.55 : -2.4) * d;
      }
      p.a = p.t ? PI : 0;
      p.vx = p.vy = p.stun = p.sl = p.st = p.lock = 0;
      p.ch = -1;
      p.buf = 0;
    }
  }

  function gain(p) {
    const b = S.b,
      o = b.last;
    if (b.shot != null && b.shot !== p.t && p.h && !p.k) {
      pts(p, 30, 'Bloqueio: +30');
      p.h.ds++;
    }
    if (o !== p) {
      b.prev = o;
      b.prevH = b.lastH;
      b.prevT = S.time;
      b.last = p;
    }
    b.lastH = p.h;
    b.o = p;
    b.to = null;
    b.shot = null;
    b.vz = 0;
    p.st = 0;
    p.own = 0;
    p.ch = -1;
    p.arm = false;
    p.hold = 0;
    if (p.buf > 0) {
      const k = p.want || p.a;
      p.buf = 0;
      p.a = k;
      shoot(p, 0.55, k);
    }
    if (!S.demo && !p.h && !p.k && b.o === p) takeBall(p, o);
  }
  function rel(p, a, v, vz) {
    const b = S.b;
    b.o = null;
    b.vx = Math.cos(a) * v;
    b.vy = Math.sin(a) * v;
    b.vz = vz;
    b.z = Math.max(b.z, 0.17);
    b.last = p;
    b.lastH = p.h;
    p.lock = 0.32;
    p.kt = 0.22;
    p.ch = -1;
    b.to = null;
  }
  function shoot(p, k, a) {
    const d = p.t ? -1 : 1,
      gx = d * A;
    let g = Math.atan2(
      clamp(
        p.y + Math.tan(clamp(angd(a - (d > 0 ? 0 : PI)) * d, -1.2, 1.2)) * Math.abs(gx - p.x),
        -GW + 0.32,
        GW - 0.32,
      ) - p.y,
      gx - p.x,
    );
    if (Math.abs(angd(a - g)) < 0.75) a = g;
    if (!p.h) a += rnd(-1, 1) * p.ai.err;
    const v = 9.5 + 7.5 * k;
    rel(p, a, v, 1.4 + 2.9 * k);
    S.b.shot = p.t;
    for (const q of S.pl) if (q.k && q.t !== p.t) q.rt = q.ai.rt * rnd(0.7, 1.3);
    S.b.tr = 0.6;
    if (!S.demo) play(k > 0.6 ? 'chute2' : 'chute');
  }
  /* passe: escolhe o companheiro na direção pedida, com preferência por pessoas */
  function mates(p, a, wide) {
    let best = null,
      bs = -99;
    for (const q of S.pl) {
      if (q.t !== p.t || q === p || q.k || q.stun > 0) continue;
      const dx = q.x - p.x,
        dy = q.y - p.y,
        l = hyp(dx, dy);
      if (l < 1.2 || l > 14) continue;
      const da = a == null ? 0 : Math.abs(angd(Math.atan2(dy, dx) - a));
      if (a != null && da > wide) continue;
      let op = 9;
      for (const e of S.pl)
        if (e.t !== p.t) {
          const t = clamp(((e.x - p.x) * dx + (e.y - p.y) * dy) / (l * l), 0, 1);
          op = Math.min(op, hyp(p.x + dx * t - e.x, p.y + dy * t - e.y));
        }
      const s =
        (a != null ? -da * 3.2 : dx * (p.t ? -1 : 1) * 0.16) + Math.min(op, 1.6) * 1.3 - l * 0.07 + (q.h ? 1.1 : 0);
      if (s > bs) {
        bs = s;
        best = q;
        p.pq = op;
      }
    }
    return best;
  }
  function pass(p, a) {
    const q = mates(p, a, 1.15) || (p.h && mates(p, a, 1.9));
    if (!q) {
      rel(p, a == null ? p.a : a, 8, 0.6);
      if (!S.demo) play('chute');
      return;
    }
    const l = dst(p, q),
      t = l / 9,
      tx = clamp(q.x + q.vx * t * 0.7, -A + 0.5, A - 0.5),
      ty = clamp(q.y + q.vy * t * 0.7, -W0 + 0.5, W0 - 0.5),
      L = hyp(tx - p.x, ty - p.y);
    rel(
      p,
      Math.atan2(ty - p.y, tx - p.x) + (p.h ? 0 : rnd(-0.5, 0.5) * p.ai.err * 0.5),
      CH[S.q].fr * L + 5,
      L > 7 ? 2 : 0.4,
    );
    S.b.to = q;
    S.b.toT = 1.8;
    if (!S.demo) play('passe');
  }
  function pts(p, n, s) {
    if (p.h) ptsH(p.h, n, s);
  }
  function ptsH(h, n, s) {
    if (!S.demo) {
      h.pts += n;
      h.got = s;
      h.gotT = 1.8;
    }
  }
  /* troca de boneco: só bots livres do time, nunca goleiro nem boneco de outra pessoa.
   Prefere quem está com a bola ou vai recebê-la; depois, os mais próximos dela. Apertar de novo passa ao seguinte. */
  function free(p, seen) {
    const b = S.b;
    let best = null,
      m = 99;
    for (const q of S.pl) {
      if (q.t !== p.t || q.k || q.h || (seen && seen.includes(q))) continue;
      const l = q === b.o || q === b.to ? -1 : dst(q, b) + (q.stun > 0 ? 4 : 0);
      if (l < m) {
        m = l;
        best = q;
      }
    }
    return best;
  }
  /* passa a pessoa de S.hum[i] para o boneco q */
  function take(i, q) {
    const p = S.hum[i],
      h = p.h;
    p.h = null;
    p.ch = -1;
    p.buf = 0;
    p.th = 0;
    p.tx = p.x;
    p.ty = p.y;
    p.hold = 0;
    q.h = h;
    q.ch = -1;
    q.buf = 0;
    q.st = 0;
    q.arm = false;
    q.nu = 0.45;
    q.in = p.in;
    p.in = null;
    h.fp = q;
    S.hum[i] = q;
  }
  /* bot ficou com a bola: assume quem passou ou, se não for o caso, a pessoa do time mais perto */
  function takeBall(q, from) {
    let i = from && from.t === q.t ? S.hum.indexOf(from) : -1;
    if (i < 0) {
      let m = 99;
      S.hum.forEach((p, k) => {
        const l = dst(p, q);
        if (p.t === q.t && !p.h.lost && l < m) {
          m = l;
          i = k;
        }
      });
    }
    if (i < 0) return;
    take(i, q);
    /* o botão apertado neste quadro era para o boneco anterior */
    if (q.in) q.in = { ...q.in, e: {} };
    S.b.lastH = q.h;
  }
  function change(i) {
    const p = S.hum[i],
      h = p.h;
    if (S.b.o === p) return;
    const on = S.time - (h.chT || -9) < 1.3,
      seen = on ? h.seen : [];
    if (!seen.includes(p)) seen.push(p);
    let q = free(p, seen);
    if (!q) {
      seen.length = 0;
      seen.push(p);
      q = free(p, seen);
    }
    if (!q) {
      h.got = 'Sem bots livres';
      h.gotT = 1.2;
      play('no');
      return;
    }
    h.seen = seen;
    h.chT = S.time;
    seen.push(q);
    take(i, q);
    play('join');
  }
  function slide(p) {
    if (p.cd > 0 || p.sl > 0 || p.stun > 0) return;
    p.sl = 0.42;
    p.cd = 1.15;
    const v = S.q === 1 ? 7.4 : 7.8;
    p.vx = Math.cos(p.a) * v;
    p.vy = Math.sin(p.a) * v;
    if (!S.demo) play('desliza');
  }
  function knock(p, t) {
    p.stun = t;
    p.ch = -1;
    if (S.b.o === p) {
      S.b.o = null;
      S.b.vx = p.vx * 0.6 + rnd(-2, 2);
      S.b.vy = p.vy * 0.6 + rnd(-2, 2);
      S.b.vz = 1.5;
      p.lock = t;
    }
  }

  function tick(dt) {
    S.time += dt;
    S.msgT -= dt;
    S.cheer = Math.max(0, S.cheer - dt * 0.4);
    S.shk = Math.max(0, S.shk - dt * 3);
    const b = S.b;
    /* entrada lida sempre, para não perder o soltar do botão */
    if (!S.demo)
      for (let k = 0; k < S.hum.length; k++) {
        const p = S.hum[k],
          h = p.h,
          i = read(h.dev);
        h.lost = i.lost;
        if (i.e && i.e.start) {
          pause();
          return;
        }
        p.in = i;
        h.gotT = (h.gotT || 0) - dt;
        if (i.e && i.e.chg && S.ph === 'on') change(k);
      }
    for (const a of S.pa) {
      a.l -= dt;
      a.vz -= a.g * dt;
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.z += a.vz * dt;
      if (a.z < 0.02) {
        a.z = 0.02;
        a.vx *= 0.7;
        a.vy *= 0.7;
      }
    }
    S.pa = S.pa.filter((a) => a.l > 0);
    if (S.ph === 'ko') {
      const o = S.pt;
      S.pt -= dt;
      if (!S.demo && Math.ceil(o - 0.4) > Math.ceil(S.pt - 0.4) && S.pt > 0.4) play('bip');
      for (const p of S.pl) {
        p.vx = p.vy = p.mv = 0;
      }
      if (S.pt <= 0) {
        S.ph = 'on';
        if (!S.demo) play('apito');
      }
      camera(dt);
      return;
    }
    if (S.ph === 'gol' || S.ph === 'fim') {
      S.pt -= dt;
      ballFree(dt);
      for (const p of S.pl) {
        p.vx *= 0.93;
        p.vy *= 0.93;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        clampP(p);
        p.mv = 0;
        p.joy = S.ph === 'gol' ? p.t === S.who : S.sc[p.t] > S.sc[1 - p.t];
        p.bob += dt * 9;
        p.stun = 0;
        p.sl = 0;
      }
      if (S.pt <= 0) {
        if (S.ph === 'fim') {
          over();
          return;
        }
        if (S.gold) {
          end();
          return;
        }
        place(1 - S.who);
        S.ph = 'ko';
        S.pt = S.demo ? 0.6 : 2.2;
        for (const p of S.pl) p.joy = false;
      }
      camera(dt);
      return;
    }
    if (!S.demo) {
      S.t -= dt;
      if (S.t <= 10 && S.t > 0 && Math.ceil(S.t + dt) > Math.ceil(S.t)) play('bip');
      if (S.t <= 0) {
        if (S.sc[0] !== S.sc[1] || S.gold) {
          end();
          return;
        }
        S.gold = true;
        S.t = 90;
        S.msg = 'Gol de ouro!';
        S.sub = 'Quem marcar ganha';
        S.msgT = 2.5;
        play('apito');
      }
    }
    brain(dt);
    for (const p of S.pl) {
      for (const k of ['stun', 'cd', 'lock', 'kt', 'buf']) p[k] = Math.max(0, p[k] - dt);
      p.nu = Math.max(0, (p.nu || 0) - dt);
      if (!p.h) p.en = Math.min(1, p.en + dt / 3);
      const C = CH[S.q],
        own = b.o === p;
      let wx = 0,
        wy = 0,
        v = 4.5;
      if (p.stun > 0) {
        p.vx *= 1 - 4 * dt;
        p.vy *= 1 - 4 * dt;
      } else if (p.sl > 0) {
        p.sl -= dt;
        if (p.sl <= 0) {
          p.vx *= 0.3;
          p.vy *= 0.3;
          p.stun = Math.max(p.stun, p.hitS ? 0 : 0.28);
          p.hitS = false;
        }
      } else {
        if (p.h && !S.demo) [wx, wy, v] = human(p, dt, own);
        else {
          const dx = p.tx - p.x,
            dy = p.ty - p.y,
            l = hyp(dx, dy);
          v = 4.5 * p.ai.sp;
          if (p.k) v = p.ai.gk * (b.shot === 1 - p.t ? 1.45 : 1);
          if (own) v *= 0.9;
          const k = clamp(l * 2.2, 0, 1);
          if (l > 0.08) {
            wx = (dx / l) * k;
            wy = (dy / l) * k;
          }
        }
        const m = C.ac * (p.k ? 1.5 : 1) * dt,
          dx = wx * v - p.vx,
          dy = wy * v - p.vy,
          l = hyp(dx, dy);
        if (l > m) {
          p.vx += (dx / l) * m;
          p.vy += (dy / l) * m;
        } else {
          p.vx += dx;
          p.vy += dy;
        }
        if (hyp(wx, wy) > 0.12) {
          const g = Math.atan2(wy, wx);
          p.a = angd(p.a + angd(g - p.a) * Math.min(1, dt * (own ? 11 : 15)));
        } else if (!own && !p.h) p.a = angd(p.a + angd(Math.atan2(b.y - p.y, b.x - p.x) - p.a) * Math.min(1, dt * 7));
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      clampP(p);
      p.mv = clamp(hyp(p.vx, p.vy) / 4, 0, 1);
      p.bob += dt * 13 * p.mv;
    }
    /* corpos se empurram; carrinho derruba quem está com a bola */
    for (let i = 0; i < S.pl.length; i++)
      for (let j = i + 1; j < S.pl.length; j++) {
        const p = S.pl[i],
          q = S.pl[j],
          dx = q.x - p.x,
          dy = q.y - p.y,
          l = hyp(dx, dy) || 0.01;
        if (l < 0.56) {
          const m = (0.56 - l) / 2 / l;
          p.x -= dx * m;
          p.y -= dy * m;
          q.x += dx * m;
          q.y += dy * m;
        }
        if (p.t !== q.t && l < 0.85)
          for (const [s, o] of [
            [p, q],
            [q, p],
          ])
            if (s.sl > 0 && b.o === o && !o.k && !s.hitS) {
              s.hitS = true;
              knock(o, 0.75);
              b.vx = Math.cos(s.a) * 4.5;
              b.vy = Math.sin(s.a) * 4.5;
              b.last = s;
              b.lastH = s.h;
              s.lock = 0;
              if (s.h) {
                s.h.ds++;
                pts(s, 20, 'Desarme: +20');
              }
              if (!S.demo) play('passe');
            }
      }
    for (const o of S.obs) {
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      o.an += dt;
      o.at -= dt;
      if (Math.abs(o.x) > A - 2.6) o.vx = -Math.sign(o.x) * Math.abs(o.vx);
      if (Math.abs(o.y) > W0 - 0.5) o.vy = -Math.sign(o.y) * Math.abs(o.vy);
      o.fa = Math.atan2(o.vy, o.vx);
      for (const p of S.pl)
        if (!p.k && p.stun <= 0 && dst(p, o) < 0.62) {
          o.at = 0.3;
          const a = Math.atan2(p.y - o.y, p.x - o.x);
          p.vx = Math.cos(a) * 4;
          p.vy = Math.sin(a) * 4;
          knock(p, 0.7);
          if (p.h && !S.demo) play('bzz');
        }
      if (!b.o && b.z < 0.4 && dst(b, o) < 0.52) {
        const a = Math.atan2(b.y - o.y, b.x - o.x),
          v = Math.max(5, hyp(b.vx, b.vy) * 0.8);
        b.vx = Math.cos(a) * v;
        b.vy = Math.sin(a) * v;
      }
    }
    /* bola */
    if ((b.toT = (b.toT || 0) - dt) < 0) b.to = null;
    if (b.o) {
      const p = b.o;
      p.own += dt;
      const r = 0.4 + p.mv * 0.1,
        tx = p.x + Math.cos(p.a) * r,
        ty = p.y + Math.sin(p.a) * r,
        k = Math.min(1, dt * 20),
        ox = b.x,
        oy = b.y;
      b.x += (tx - b.x) * k;
      b.y += (ty - b.y) * k;
      b.z = p.k ? 0.5 : 0.17 + Math.abs(Math.sin(p.bob * 0.5)) * 0.04;
      b.vx = p.vx;
      b.vy = p.vy;
      if (Math.abs(b.y) > GW - 0.15) b.x = clamp(b.x, -A + 0.17, A - 0.17);
      b.y = clamp(b.y, -W0 + 0.17, W0 - 0.17);
      b.rot += hyp(b.x - ox, b.y - oy) / 0.17;
      if (p.mv > 0.1) b.ra = p.a;
      if (!p.k) {
        let near = null,
          d = 0.62;
        for (const q of S.pl)
          if (q.t !== p.t && !q.k && q.stun <= 0 && q.sl <= 0 && q.lock <= 0) {
            const l = Math.min(dst(q, b), dst(q, p) - 0.1);
            if (l < d) {
              d = l;
              near = q;
            }
          }
        if (near) {
          p.st += dt * (near.h && !S.demo ? 2.6 : near.ai.st);
          if (p.st >= 1) {
            p.lock = 0.55;
            gain(near);
            if (near.h) {
              near.h.ds++;
              pts(near, 20, 'Desarme: +20');
            }
            if (!S.demo) play('passe');
          }
        } else p.st = Math.max(0, p.st - dt * 1.5);
      }
      if (Math.abs(b.x) > A && Math.abs(b.y) < GW) {
        goal(b.x > 0 ? 0 : 1);
        return;
      }
    } else {
      if (ballFree(dt)) return;
      let n = null,
        d = 9;
      const sp = hyp(b.vx, b.vy);
      for (const p of S.pl) {
        if (p.lock > 0 || p.stun > 0) continue;
        const l = dst(p, b),
          r = p.k ? 0.46 + p.ai.gk * 0.03 : p.sl > 0 ? 0.72 : 0.5,
          h = p.k ? 1.45 : 0.8;
        if (l < r && b.z < h && l < d) {
          d = l;
          n = p;
        }
      }
      if (n) {
        if (n.k && sp > 9 && b.shot === 1 - n.t) {
          if (Math.random() < clamp((sp - 9) * 0.075, 0, 0.5)) {
            n.lock = 0.4;
            b.vx *= -0.35;
            b.vy += rnd(-4, 4);
            b.vz = 2;
            b.shot = null;
            n.kt = 0.2;
            if (!S.demo) play('trave');
          } else {
            gain(n);
            S.cheer = Math.max(S.cheer, 0.4);
          }
        } else if (!n.k && sp > 11.5 && b.to !== n) {
          if (n.h && b.shot === 1 - n.t) {
            pts(n, 30, 'Bloqueio: +30');
            n.h.ds++;
          }
          n.lock = 0.25;
          b.vx *= -0.3;
          b.vy = b.vy * 0.4 + rnd(-3, 3);
          b.shot = null;
          b.prev = b.last;
          b.prevH = b.lastH;
          b.last = n;
          b.lastH = n.h;
        } else gain(n);
      }
    }
    camera(dt);
  }
  function clampP(p) {
    if (p.k) {
      const d = p.t ? -1 : 1;
      p.x = clamp(p.x * d, -A + 0.2, -A + 2.4) * d;
      p.y = clamp(p.y, -2.4, 2.4);
    } else {
      p.x = clamp(p.x, -A + 0.28, A - 0.28);
      p.y = clamp(p.y, -W0 + 0.28, W0 - 0.28);
    }
  }
  function ballFree(dt) {
    const b = S.b,
      f = Math.exp(-CH[S.q].fr * dt);
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    b.vz -= 13 * dt;
    if (b.z < 0.17) {
      b.z = 0.17;
      b.vz = b.vz < -1.2 ? -b.vz * 0.55 : 0;
    }
    if (b.z < 0.2) {
      b.vx *= f;
      b.vy *= f;
    }
    const sp = hyp(b.vx, b.vy);
    if (sp > 0.2) b.ra = Math.atan2(b.vy, b.vx);
    b.rot += (sp * dt) / 0.17;
    b.tr -= dt;
    if (b.tr > 0 && sp > 8 && S.pa.length < 200)
      S.pa.push({ x: b.x, y: b.y, z: b.z, vx: 0, vy: 0, vz: 0, g: 0, l: 0.25, c: '#ffffff', s: 0.09 });
    const hit = () => {
      if (!S.demo && sp > 4) play('parede');
    };
    if (Math.abs(b.y) > W0 - 0.17) {
      b.y = Math.sign(b.y) * (W0 - 0.17);
      b.vy *= -0.78;
      hit();
    }
    const sx = Math.sign(b.x),
      ax = Math.abs(b.x);
    if (ax > A - 0.17) {
      const inN = ax > A + 0.12;
      if (inN) {
        if (ax > A + NET - 0.17) {
          b.x = sx * (A + NET - 0.17);
          b.vx *= -0.15;
        }
        if (Math.abs(b.y) > GW - 0.17) {
          b.y = Math.sign(b.y) * (GW - 0.17);
          b.vy *= -0.2;
        }
      } else if (Math.abs(b.y) > GW - 0.1 || b.z > GH - 0.08) {
        const post = (Math.abs(Math.abs(b.y) - GW) < 0.14 && b.z < GH) || (Math.abs(b.y) < GW && b.z < GH + 0.14);
        b.x = sx * (A - 0.17);
        b.vx *= -0.78;
        if (post && sp > 5) {
          if (!S.demo) play('trave');
          S.shk = 0.5;
        } else hit();
        b.shot = null;
      }
    }
    if (ax > A + 0.2 && Math.abs(b.y) < GW && S.ph === 'on') {
      goal(sx > 0 ? 0 : 1);
      return true;
    }
    return false;
  }
  function goal(t) {
    const b = S.b,
      l = b.o || b.last,
      lh = b.o ? b.o.h : b.lastH;
    S.sc[t]++;
    S.who = t;
    S.ph = 'gol';
    S.pt = S.demo ? 1.6 : 3;
    S.cheer = 1;
    S.shk = 1;
    b.o = null;
    let s = null;
    if (l && l.t === t) s = l;
    else if (b.prev && b.prev.t === t && S.time - b.prevT < 3) s = b.prev;
    const sh = s && (s === l ? lh : b.prevH),
      a = s && s === l && b.prev && b.prev !== s && b.prev.t === t && S.time - (b.prevT || 0) < 7 ? b.prevH : null,
      as = a && a !== sh ? a : null;
    if (sh) {
      sh.g++;
      ptsH(sh, 100, 'Gol: +100');
    }
    if (as) {
      as.as++;
      ptsH(as, 60, 'Assistência: +60');
    }
    S.msg = 'Gol!';
    S.sub = s
      ? sh
        ? NOME[sh.c] + (as ? ', passe de ' + NOME[as.c] : '')
        : 'Time ' + TEAM[t].n.toLowerCase()
      : 'Contra do time ' + TEAM[1 - t].n.toLowerCase();
    S.msgT = 2.6;
    if (!S.demo) play('gol');
    for (let i = 0; i < 70; i++)
      S.pa.push({
        x: b.x * 0.93 + rnd(-1.5, 1.5),
        y: b.y + rnd(-2, 2),
        z: rnd(0.5, 2),
        vx: rnd(-3, 3),
        vy: rnd(-3, 3),
        vz: rnd(3, 8),
        g: 7,
        l: rnd(1, 2.4),
        c: [TEAM[t].c, '#ffd84a', '#ffffff'][i % 3],
        s: rnd(0.06, 0.12),
      });
  }
  function end() {
    if (S.demo) {
      setup(S.q, [], true);
      return;
    }
    S.ph = 'fim';
    S.pt = 2.6;
    const w = S.sc[0] === S.sc[1] ? -1 : S.sc[0] > S.sc[1] ? 0 : 1;
    S.msg = w < 0 ? 'Empate!' : 'Deu ' + TEAM[w].n.toLowerCase() + '!';
    S.sub = S.sc.join(' a ');
    S.msgT = 9;
    S.cheer = 1;
    play('apito');
    play('win');
  }

  /* ---------- pessoas ---------- */
  function human(p, dt, own) {
    const i = p.in || {};
    let mx = i.mx || 0,
      my = i.my || 0;
    if (p.h.dev[0] !== 't' && Math.abs(mx) < 0.1) mx = (i.r ? 1 : 0) - (i.l ? 1 : 0);
    const l = hyp(mx, my);
    if (l > 1) {
      mx /= l;
      my /= l;
    }
    if (l < 0.15) mx = my = 0;
    const c = Math.cos(S.cam.a),
      s = Math.sin(S.cam.a),
      wx = c * my - s * mx,
      wy = s * my + c * mx,
      b = S.b,
      e = i.e || {},
      g = l > 0.15 ? Math.atan2(wy, wx) : p.a,
      run = i.sw || i.hold;
    p.want = g;
    let v = 4.6;
    if (own) {
      if (!i.fire) p.arm = true;
      if (e.sw) {
        pass(p, l > 0.15 ? g : null);
      } else if (e.fire && p.own > 0.03) {
        p.ch = 0;
      } else if (p.ch >= 0) {
        if (i.fire) p.ch = Math.min(1, p.ch + dt / 0.65);
        else shoot(p, p.ch, g);
      }
      v = p.ch >= 0 ? 3.6 : 4.35;
    } else {
      p.ch = -1;
      if (e.fire) {
        if (!b.o && ((b.to === p && dst(b, p) < 5) || dst(b, p) < 1.1)) p.buf = 0.7;
        else {
          if (l > 0.15) p.a = g;
          slide(p);
          return [0, 0, 0];
        }
      }
      if (run && p.en > 0.02 && l > 0.15) {
        v = 6;
        p.en = Math.max(0, p.en - dt / 2.4);
        if (p.en <= 0.02) p.en = -0.25;
      } else p.en = Math.min(1, p.en + dt / 3);
    }
    return [wx, wy, v];
  }

  /* ---------- computador ---------- */
  function brain(dt) {
    const b = S.b,
      o = b.o;
    for (let t = 0; t < 2; t++) {
      const d = t ? -1 : 1,
        me = S.pl.filter((p) => p.t === t),
        op = S.pl.filter((p) => p.t !== t),
        bots = me.filter((p) => !p.k && (!p.h || S.demo) && p.stun <= 0),
        att = o ? o.t === t : b.to ? b.to.t === t : false;
      const px = clamp(b.x + (o ? 0 : b.vx * 0.35), -A + 0.4, A - 0.4),
        py = clamp(b.y + (o ? 0 : b.vy * 0.35), -W0 + 0.4, W0 - 0.4);
      let ch = null;
      if (!(o && o.t === t)) {
        if (b.to && b.to.t === t) ch = bots.includes(b.to) ? b.to : null;
        else {
          let m = 99;
          for (const p of bots) {
            const l = hyp(p.x - px, p.y - py) + (p.cr === 1 ? -0.4 : 0);
            if (l < m) {
              m = l;
              ch = p;
            }
          }
        }
      }
      for (const p of bots) {
        p.cr = p === ch ? 1 : 0;
        p.th -= dt;
        if (o === p) {
          own(p, d, op, dt);
          continue;
        }
        if (p === ch) {
          p.tx = px;
          p.ty = py;
          if (o && !o.k && p.th < 0) {
            p.th = p.ai.th + rnd(0.3);
            if (
              dst(p, o) < 1.25 &&
              Math.random() < p.ai.st * 0.09 &&
              Math.abs(angd(Math.atan2(o.y - p.y, o.x - p.x) - p.a)) < 0.5
            )
              slide(p);
          }
          if (o && o.k) {
            p.tx = clamp(o.x - (o.t ? -1 : 1) * -3.4, -A, A);
            p.ty = o.y * 0.5;
          }
          continue;
        }
        if (p.th > 0) continue;
        p.th = p.ai.th + rnd(0.15);
        if (att) {
          const L = [
            [-4.5, b.y * 0.3],
            [1.4, -4.1],
            [2.4, 4.1],
            [4.6, -b.y * 0.45],
          ][p.r];
          p.tx = clamp(b.x + d * L[0] + rnd(-0.5, 0.5), -A + 1.6, A - 1.6);
          p.ty = clamp(L[1] + rnd(-0.6, 0.6), -W0 + 0.8, W0 - 0.8);
          /* abre espaço de quem marca e não tromba com as pessoas do time */
          for (const q of me)
            if (q !== p && !q.k) {
              const l = dst({ x: p.tx, y: p.ty }, q);
              if (l < 1.9) {
                p.ty += (p.ty >= q.y ? 1 : -1) * (1.9 - l);
              }
            }
          p.ty = clamp(p.ty, -W0 + 0.6, W0 - 0.6);
        } else {
          const gx = -d * A;
          if (p.r === 0) {
            p.tx = b.x + (gx - b.x) * 0.5;
            p.ty = b.y * 0.55;
          } else {
            const m = op.find((q) => q.r === [3, 2, 1, 0][p.r]) || op[0];
            p.tx = m.x + (gx - m.x) * 0.14 + (b.x - m.x) * 0.15;
            p.ty = m.y + (0 - m.y) * 0.14 + (b.y - m.y) * 0.15;
          }
        }
      }
      const k = me.find((p) => p.k);
      if (o === k) {
        k.hold += dt;
        k.tx = -d * (A - 1.3);
        k.ty = k.y * 0.9;
        k.a = angd(k.a + angd((t ? PI : 0) - k.a) * Math.min(1, dt * 8));
        if (k.hold > 0.9) {
          k.hold = 0;
          pass(k, null);
        }
      } else if ((k.rt = (k.rt || 0) - dt) > 0);
      else {
        let y = b.y * 0.42;
        if (!o && b.vx * d < -3) {
          const tt = (-d * (A - 0.4) - b.x) / b.vx;
          if (tt > 0 && tt < 1.6) y = b.y + b.vy * tt;
        } else if (!o && dst(b, k) < 2 && hyp(b.vx, b.vy) < 5) {
          k.tx = b.x;
          k.ty = b.y;
          continue;
        }
        k.tx = -d * (A - 0.42);
        k.ty = clamp(y, -GW + 0.15, GW - 0.15);
      }
    }
  }
  function own(p, d, op, dt) {
    const gx = d * A,
      gd = hyp(gx - p.x, p.y);
    let pr = 9,
      near = null;
    for (const q of op)
      if (!q.k && q.stun <= 0) {
        const l = dst(q, p);
        if (l < pr) {
          pr = l;
          near = q;
        }
      }
    p.hold += dt;
    let tx = gx,
      ty = p.y * 0.55;
    if (near && pr < 2.2 && (near.x - p.x) * d > -0.3) {
      ty = p.y + (p.y > near.y ? 1 : -1) * 2;
      tx = p.x + d * 1.6;
    }
    p.tx = clamp(tx, -A + 0.3, A - 0.3);
    p.ty = clamp(ty, -W0 + 0.5, W0 - 0.5);
    if (p.hold < 0.25 || p.th > 0) return;
    p.th = p.ai.th;
    const hs = S.pl.some((q) => q.h && q.t === p.t && !S.demo);
    if (gd < (hs ? 3.6 : p.ai.shot) && Math.abs(p.y) < 4.4 && Math.random() < 0.6) {
      p.hold = 0;
      shoot(p, rnd(0.25, 0.7), Math.atan2(rnd(-1, 1) * (GW - 0.4) - p.y, gx - p.x));
      return;
    }
    const q = mates(p, null);
    if (
      q &&
      ((pr < 1.5 && p.pq > 0.55) ||
        (hs && q.h && p.pq > 0.8 && p.hold > 0.55) ||
        (p.hold > 1.8 && p.pq > 0.5 && Math.random() < 0.4))
    ) {
      p.hold = 0;
      pass(p, Math.atan2(q.y - p.y, q.x - p.x));
      return;
    }
    if (p.hold > 4) {
      p.hold = 0;
      shoot(p, 0.5, Math.atan2(-p.y, gx - p.x));
    }
  }

  /* ---------- câmera: enquadra a bola e todas as pessoas ---------- */
  let TY = 0.42,
    PIT = 0.86,
    vw = 0,
    vh = 0;
  const cw = () => vw || W,
    cz = () => vh || H;
  function proj(c, x, y, z) {
    const dx = x - c.x,
      dy = y - c.y,
      ca = Math.cos(c.a),
      sa = Math.sin(c.a),
      u = z - c.eye,
      f = dx * ca + dy * sa,
      F_ = f * Math.cos(c.p) - u * Math.sin(c.p);
    return [
      (cw() / 2) * (1 + (-dx * sa + dy * ca) / (F_ * c.L)),
      (cz() / 2) * (1 - (f * Math.sin(c.p) + u * Math.cos(c.p)) / (F_ * c.ty)),
      F_,
    ];
  }
  function mk(tx, ty, d, a) {
    const h = Math.cos(PIT) * d;
    return {
      x: tx - Math.cos(a) * h,
      y: ty - Math.sin(a) * h,
      eye: Math.sin(PIT) * d,
      a,
      p: PIT,
      L: (TY * cw()) / cz(),
      ty: TY,
      fl: 0,
    };
  }
  function fit(P, tx, ty, a) {
    let lo = 6,
      hi = 70;
    for (let i = 0; i < 12; i++) {
      const d = (lo + hi) / 2,
        c = mk(tx, ty, d, a);
      let ok = true;
      for (const q of P) {
        const s = proj(c, q[0], q[1], q[2] || 0);
        if (s[2] < 1 || s[0] < cw() * 0.03 || s[0] > cw() * 0.97 || s[1] < cz() * 0.1 || s[1] > cz() * 0.97) {
          ok = false;
          break;
        }
      }
      if (ok) hi = d;
      else lo = d;
    }
    return hi;
  }
  function camera(dt) {
    const por = cz() > cw() * 1.05;
    TY = por ? 0.85 : 0.42;
    PIT = por ? 1.08 : 0.86;
    const a = por ? 0 : -PI / 2,
      b = S.b,
      full = [
        [-A - 0.9, -W0 - 0.6],
        [A + 0.9, -W0 - 0.6],
        [-A - 0.9, W0 + 0.4],
        [A + 0.9, W0 + 0.4],
      ],
      D = fit(full, 0, 0, a);
    let tx = 0,
      ty = 0,
      d = D;
    if (!S.demo && S.ph !== 'ko') {
      const m = por ? 2.6 : 3.6,
        P = [
          [b.x - m, b.y - m * 0.6],
          [b.x + m, b.y + m * 0.6],
        ];
      for (const p of S.hum) P.push([p.x - 1.3, p.y - 1.3], [p.x + 1.3, p.y + 1.3]);
      let x0 = 99,
        x1 = -99,
        y0 = 99,
        y1 = -99;
      for (const q of P) {
        x0 = Math.min(x0, q[0]);
        x1 = Math.max(x1, q[0]);
        y0 = Math.min(y0, q[1]);
        y1 = Math.max(y1, q[1]);
      }
      tx = ((x0 + x1) / 2) * 0.8;
      ty = ((y0 + y1) / 2) * 0.6;
      d = clamp(fit(P, tx, ty, a), D * 0.62, D);
      const k = clamp((D - d) / (D * 0.38), 0, 1);
      tx *= k;
      ty *= k;
    }
    if (S.demo && vw) {
      d = D * 0.5;
      tx = clamp(b.x * 0.8, -A * 0.5, A * 0.5);
      ty = clamp(b.y * 0.5, -1.8, 1.8);
    }
    const c = S.cv || (S.cv = { tx, ty, d });
    const k = 1 - Math.exp(-dt * 2.2);
    c.tx += (tx - c.tx) * k;
    c.ty += (ty - c.ty) * k;
    c.d += (d - c.d) * k;
    if (c.w !== cw() || c.h !== cz()) {
      c.w = cw();
      c.h = cz();
      c.d = d;
    }
    const s = calm ? 0 : S.shk * 0.12;
    S.cam = mk(c.tx + Math.sin(S.time * 50) * s, c.ty + Math.cos(S.time * 43) * s, c.d, a);
  }

  /* ---------- cenário ---------- */
  function scene(g) {
    const { at, B, C } = g,
      D = '#241a28',
      q = S.q,
      H_ = PI / 2;
    at(0, 0, 0);
    const AD = [
      ['#e8412c', '#ffeecb'],
      ['#f2b632', '#241a28'],
      ['#0f6f6b', '#ffeecb'],
      ['#ffeecb', '#e8412c'],
    ];
    const board = (x, y, l, ns, i) => {
      const c = AD[(i + 40) % 4];
      if (q === 1) {
        C(
          x,
          0.26,
          y,
          0.52,
          l,
          0.52,
          ['#ff5b8a', '#ffd84a', '#5fd06a', '#ff9a3c'][(i + 40) % 4],
          0.08,
          1,
          ns ? 1 : 3,
          H_,
        );
        return;
      }
      if (q === 2) {
        for (let k = 0; k < 5; k++) {
          const o = ((k - 2) * l) / 5;
          B(
            ns ? x : x + o,
            0.33,
            ns ? y + o : y,
            ns ? 0.07 : l / 5 - 0.04,
            0.6 + ((k * 7 + i) % 3) * 0.04,
            ns ? l / 5 - 0.04 : 0.07,
            (k + i) % 2 ? '#b98350' : '#a87443',
          );
        }
        B(x, 0.42, y, ns ? 0.1 : l, 0.06, ns ? l : 0.1, '#8a5a34');
        return;
      }
      B(x, 0.29, y, ns ? 0.12 : l - 0.03, 0.58, ns ? l - 0.03 : 0.12, c[0]);
      for (let k = -1; k < 2; k++)
        B(
          ns ? x - Math.sign(x) * 0.065 : x + k * l * 0.24,
          0.3,
          ns ? y + k * l * 0.24 : y - Math.sign(y) * 0.065,
          ns ? 0.01 : l * 0.15,
          0.16 + (k & 1) * 0.08,
          ns ? l * 0.15 : 0.01,
          c[1],
        );
    };
    for (let i = -6; i < 5; i++)
      for (const s of [-1, 1]) board((i + 0.5) * 2 + 1, s * (W0 + 0.1), 2, false, i + (s > 0 ? 2 : 0));
    for (const s of [-1, 1])
      for (const k of [-1, 1])
        for (let j = 0; j < 2; j++) {
          const l = (W0 + 0.1 - GW) / 2;
          board(s * (A + 0.1), k * (GW + l * (j + 0.5)), l, true, j + k + s);
        }
    for (const s of [-1, 1]) {
      const w = '#fbf7ee';
      for (const k of [-1, 1]) {
        C(s * A, GH / 2, k * GW, 0.11, GH, 0.11, w, 0.35);
        C(s * (A + NET), GH * 0.4, k * GW, 0.06, GH * 0.8, 0.06, w);
      }
      C(s * A, GH, 0, 0.11, GW * 2 + 0.1, 0.11, w, 0.35, 1, 1, H_);
      for (let i = 0; i <= 11; i++) {
        const y = -GW + (i * GW * 2) / 11;
        B(s * (A + NET), GH * 0.4, y, 0.015, GH * 0.8, 0.018, w, 0.2);
        B(s * (A + NET / 2), GH * 0.9, y, NET, 0.015, 0.018, w, 0.2, 1, 3, -s * 0.27);
      }
      for (let i = 0; i < 5; i++) B(s * (A + NET), i * 0.3 + 0.05, 0, 0.015, 0.018, GW * 2, w, 0.2);
      for (const k of [-1, 1])
        for (let i = 0; i < 5; i++) B(s * (A + NET / 2), i * 0.27 + 0.05, k * GW, NET, 0.018, 0.015, w, 0.2);
    }
    const back = -(W0 + 3.6);
    if (q === 0) {
      for (let i = -3; i <= 3; i++) {
        const x = i * 4.6,
          c = ['#e6a15a', '#7fb0a8', '#d9796a', '#e8d29a', '#8fa3c9', '#c98fa3', '#a9bf7a'][i + 3],
          h = 2.6 + (i & 1) * 0.5,
          Y = back - 1.6;
        B(x, h / 2, Y, 4.3, h, 2.6, c);
        B(x, h + 0.25, Y, 4.5, 0.5, 2.9, '#a5503a', 0, 0.6);
        B(x - 1.2, 0.75, Y + 1.32, 0.8, 1.5, 0.05, '#6b4028');
        B(x + 0.7, 1.35, Y + 1.32, 1.3, 0.8, 0.05, '#4a6b7a', 0.1);
        B(x + 0.7, 1.35, Y + 1.35, 0.05, 0.8, 0.04, '#fff4dc');
        B(x + 0.7, 0.9, Y + 1.38, 1.5, 0.1, 0.12, '#fff4dc');
      }
      for (const x of [-8, 0, 8]) {
        C(x + 2.2, 1.7, back + 1.2, 0.09, 3.4, 0.09, D);
        B(x + 2.2, 3.4, back + 1.6, 0.12, 0.08, 0.9, D);
        B(x + 2.2, 3.34, back + 2, 0.2, 0.06, 0.3, '#fff4c0', 1);
      }
      for (const [x, y, c] of [
        [-A - 3.6, -2, '#35c4b5'],
        [A + 3.6, 2.2, '#f2b632'],
      ]) {
        B(x, 0.45, y, 1.5, 0.5, 3.1, c);
        B(x, 0.85, y, 1.3, 0.4, 1.7, '#22303a', 0, 0.85);
        for (const a of [-1, 1]) for (const b of [-1, 1]) C(x + a * 0.7, 0.24, y + b, 0.46, 0.16, 0.46, D, 0, 1, 3, H_);
      }
    } else if (q === 1) {
      for (let i = -3; i <= 3; i++) {
        const x = i * 4.4 + 1,
          Y = back - 1.4;
        C(x, 0.9, Y, 0.07, 1.8, 0.07, '#fff4dc');
        C(x, 1.85, Y, 2.2, 0.5, 2.2, ['#ff5b8a', '#ffd84a', '#48b4e6'][(i + 6) % 3], 0, 0.1);
        B(x + 0.1, 0.2, Y + 0.9, 0.7, 0.12, 1.3, '#fff4dc');
      }
      for (const s of [-1, 1]) {
        C(s * (A + 3.4), 1.6, -1, 0.5, 3.2, 0.5, '#ffd84a');
        B(s * (A + 3.4), 3.1, -1, 1.4, 0.2, 0.3, '#ff9a3c');
        C(s * (A + 3.4), 0.35, 3, 2.6, 0.7, 2.6, '#ff5b8a');
        C(s * (A + 3.4), 0.71, 3, 2.1, 0.02, 2.1, '#7fd8f5', 0.2);
      }
    } else {
      for (let i = 0; i < 34; i++)
        B(-16.5 + i, 0.8, back - 1.8, 0.9, 1.6 + (i % 3) * 0.08, 0.1, i % 2 ? '#b98350' : '#a87443');
      for (const [x, y] of [
        [-13.5, back - 0.4],
        [13.8, back - 0.2],
        [-14.6, 3.4],
      ]) {
        C(x, 0.9, y, 0.4, 1.8, 0.4, '#7a4e2e');
        C(x, 2.4, y, 2.6, 1.6, 2.6, '#3f8a3a', 0, 0.55);
        C(x, 3.4, y, 1.7, 1.1, 1.7, '#4e9c45', 0, 0.35);
      }
      for (const x of [-5.5, 3.5]) C(x, 0.95, back - 0.6, 0.09, 1.9, 0.09, '#6b4a35');
      B(-1, 1.8, back - 0.6, 9, 0.025, 0.025, '#fff4dc');
      [
        ['#e8412c', -4.4],
        ['#ffeecb', -2.9],
        ['#35c4b5', -1.4],
        ['#f2b632', 0.1],
        ['#8fb4ff', 1.7],
      ].forEach(([c, x]) => B(x, 1.42, back - 0.6, 0.85, 0.75, 0.04, c));
      B(A + 3.6, 0.55, -1.4, 1.7, 1.1, 1.5, '#d9796a');
      B(A + 3.6, 1.25, -1.4, 1.9, 0.5, 1.8, '#a5503a', 0, 0.2);
      B(A + 2.74, 0.4, -1.4, 0.03, 0.65, 0.6, D);
    }
  }
  /* boneco do futebol */
  function guy(g, p) {
    const { at, B, C, shadow, pid } = g,
      T = TEAM[p.t],
      shirt = p.k ? ['#f2b632', '#5fd06a'][p.t] : T.c,
      sh = p.k ? '#2b2430' : T.d,
      s = Math.sin(p.bob / 2) * 0.16 * p.mv,
      k = p.kt > 0 ? p.kt / 0.22 : 0,
      jy = p.joy ? Math.abs(Math.sin(p.bob * 0.7 + p.r)) * 0.3 : 0,
      dn = p.stun > 0.3,
      SC = 1.6;
    at(p.x, 0, p.y, 0, 1);
    shadow(0.27);
    if (p.h && !S.demo) {
      const c = COR[p.h.c],
        rr = 0.44 + (p.nu || 0) * 1.5;
      for (let i = 0; i < 12; i++) {
        const a = (i * TAU) / 12;
        B(Math.cos(a) * rr, 0.02, Math.sin(a) * rr, 0.045, 0.025, 0.17, c, 1, 1, 2, -a);
      }
      B(Math.cos(p.a) * 0.62, 0.025, Math.sin(p.a) * 0.62, 0.2, 0.03, 0.2, c, 1, 1, 2, -p.a + PI / 4);
    }
    at(p.x, (dn ? 0.16 : p.sl > 0 ? 0.1 : 0) + jy, p.y, p.a, SC, dn ? 1.45 : p.sl > 0 ? 0.95 : 0);
    for (const q of [-1, 1]) {
      const o = q > 0 && k ? k * 0.24 : s * q,
        ly = q > 0 && k ? k * 0.1 : 0;
      B(o, 0.1 + ly, q * 0.065, 0.075, 0.18, 0.075, p.skin);
      B(o, 0.055 + ly, q * 0.065, 0.085, 0.09, 0.085, '#fff4dc');
      B(o + 0.03, 0.02 + ly, q * 0.065, 0.15, 0.045, 0.085, '#241a28');
    }
    B(0, 0.21, 0, 0.15, 0.09, 0.25, sh);
    B(0, 0.35, 0, 0.17, 0.21, 0.27, shirt);
    B(-0.087, 0.36, 0, 0.006, 0.1, 0.09, '#fff4dc', 0.2);
    const up = p.joy ? 0.18 : 0;
    for (const q of [-1, 1]) {
      B(-s * q * 0.7, 0.37 + up, q * 0.17, 0.08, 0.17, 0.07, shirt, 0, 1, 3, up ? 0 : s * q * 1.5);
      B(-s * q * 1.1, 0.27 + up * 2, q * 0.175, 0.06, 0.1, 0.06, p.k ? '#fff4dc' : p.skin);
    }
    B(0, 0.55, 0, 0.2, 0.18, 0.2, p.skin);
    for (const q of [-1, 1]) B(0.102, 0.555, q * 0.045, 0.008, 0.05, 0.03, '#241a28');
    B(-0.01, 0.655, 0, 0.215, 0.05, 0.215, p.hair);
    B(-0.095, 0.57, 0, 0.03, 0.14, 0.21, p.hair);
    if (p.h && !S.demo) B(0, 0.61, 0, 0.216, 0.035, 0.216, COR[p.h.c], 0.6);
  }
  function build(g) {
    const { at, B, C, shadow } = g,
      b = S.b,
      t = S.time;
    for (const p of S.pl) guy(g, p);
    for (const o of S.obs) {
      at(o.x, 0, o.y, o.fa || 0, 1.25);
      g.MOD.asp(o, 0, o.an);
    }
    /* torcida pula quando sai gol */
    for (let i = 0; i < 30; i++) {
      const x = -13 + i * 0.9 + (i % 3) * 0.12,
        y = -(W0 + 1.5 + (i % 2) * 0.75),
        j =
          S.cheer > 0
            ? Math.abs(Math.sin(t * 9 + i * 1.7)) * 0.32 * S.cheer
            : Math.max(0, Math.sin(t * 2 + i * 2.3)) * 0.03,
        c = COR[(i * 5) % 8];
      at(x, j, y, PI / 2, 1.15);
      B(0, 0.12, 0, 0.12, 0.24, 0.2, '#3f4a63');
      B(0, 0.36, 0, 0.17, 0.25, 0.27, c);
      B(0, 0.57, 0, 0.18, 0.17, 0.18, ['#d99a6c', '#8a5a3c', '#f0c39a'][i % 3]);
      B(-0.01, 0.67, 0, 0.2, 0.05, 0.2, ['#2b1a14', '#5a3217', '#e8412c'][i % 3]);
      if (S.cheer > 0.1) for (const q of [-1, 1]) B(0, 0.6, q * 0.18, 0.06, 0.25, 0.06, c);
    }
    at(b.x, 0, b.y);
    shadow(0.17 * clamp(1.2 - b.z * 0.35, 0.5, 1));
    at(b.x, b.z, b.y, b.ra + PI / 2, 1, b.rot);
    B(0, 0, 0, 0.25, 0.25, 0.25, '#ffffff', 0.25);
    C(0, 0, 0, 0.3, 0.2, 0.3, '#ffffff', 0.25);
    C(0, 0, 0, 0.3, 0.2, 0.3, '#ffffff', 0.25, 1, 1, PI / 2);
    C(0, 0, 0, 0.3, 0.2, 0.3, '#ffffff', 0.25, 1, 3, PI / 2);
    for (const s of [-1, 1]) {
      B(0, s * 0.115, 0, 0.12, 0.03, 0.12, '#241a28');
      B(0, 0, s * 0.115, 0.12, 0.12, 0.03, '#241a28');
      B(s * 0.115, 0, 0, 0.03, 0.12, 0.12, '#241a28');
    }
    if (S.q === 1 && !calm)
      for (let i = 0; i < 14; i++) {
        const u = (t * 0.12 + i * 0.137) % 1;
        at(Math.sin(i * 5.3) * A, 0.2 + u * 2.6, Math.cos(i * 3.1) * W0);
        const s = 0.14 * (1 - u * 0.5);
        B(0, 0, 0, s, s, s, '#e8fbff', 0.8, 1, 2, t + i);
      }
    for (const a of S.pa) {
      at(a.x, a.z, a.y, a.l * 9);
      B(0, 0, 0, a.s, a.s * 0.4, a.s, a.c, 0.7);
    }
  }

  function scene2(r) {
    if (!S.cam) camera(1);
    GX.dynamic(build);
    const c = S.cam;
    c.li = 10 + S.q;
    GX.shot(c, r, COL[S.q], { fg: 0.05, fd: [A, W0] });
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
  function hud() {
    const u = clamp(Math.min(W, H * 1.2) / 32, 13, 30),
      b = S.b,
      pt = env.t;
    /* nome, força do chute e fôlego em cima de cada pessoa */
    for (const p of S.hum) {
      const s = proj(S.cam, p.x, p.y, 1.3);
      const c = COR[p.h.c];
      txt(NOME[p.h.c], s[0], s[1], u * 0.85, c, 'center');
      X.fillStyle = c;
      X.beginPath();
      X.moveTo(s[0] - u * 0.3, s[1] + u * 0.2);
      X.lineTo(s[0] + u * 0.3, s[1] + u * 0.2);
      X.lineTo(s[0], s[1] + u * 0.55);
      X.fill();
      const f = proj(S.cam, p.x, p.y, 0),
        w = u * 2.4,
        bar = (v, cc, y) => {
          X.fillStyle = 'rgba(22,10,16,.8)';
          X.fillRect(f[0] - w / 2 - 2, f[1] + y - 2, w + 4, u * 0.32 + 4);
          X.fillStyle = cc;
          X.fillRect(f[0] - w / 2, f[1] + y, w * clamp(v, 0, 1), u * 0.32);
        };
      if (p.ch >= 0) bar(p.ch, p.ch > 0.85 ? '#ff5b45' : '#ffd84a', u * 0.9);
      else if (p.en < 0.98) bar(p.en, '#57e0b0', u * 0.9);
      if (p.h.gotT > 0) txt(p.h.got, s[0], s[1] - u * 1.1, u * 0.85, '#ffeecb', 'center');
      if (p.h.lost) txt('Controle desconectado', s[0], s[1] - u * 1.1, u * 0.85, '#ff5b45', 'center');
    }
    if (S.ph === 'on')
      for (const p of S.hum) {
        if (b.o === p) continue;
        const q = free(p, S.time - (p.h.chT || -9) < 1.3 ? p.h.seen : null);
        if (!q) continue;
        const s = proj(S.cam, q.x, q.y, 1.3),
          z = u * 0.42;
        X.beginPath();
        X.moveTo(s[0] - z, s[1] - z * 0.3);
        X.lineTo(s[0] + z, s[1] - z * 0.3);
        X.lineTo(s[0], s[1] + z * 0.9);
        X.closePath();
        X.lineWidth = u * 0.3;
        X.strokeStyle = 'rgba(22,10,16,.75)';
        X.stroke();
        X.lineWidth = u * 0.14;
        X.strokeStyle = COR[p.h.c];
        X.stroke();
      }
    /* placar */
    const y = pt + u * 0.5,
      h = u * 2,
      bw = u * 2.3,
      tw = u * 3.8,
      x = W / 2;
    X.fillStyle = 'rgba(22,10,16,.88)';
    X.fillRect(x - tw / 2, y, tw, h);
    const T = Math.max(0, Math.ceil(S.t)),
      tm = ((T / 60) | 0) + ':' + String(T % 60).padStart(2, '0');
    txt(tm, x, y + h * 0.72, u * 1.35, S.t < 11 && (S.time * 3) & 1 ? '#ff5b45' : '#ffeecb', 'center');
    [
      [0, x - tw / 2 - bw],
      [1, x + tw / 2],
    ].forEach(([t, a]) => {
      X.fillStyle = TEAM[t].c;
      X.fillRect(a, y, bw, h);
      txt(S.sc[t], a + bw / 2, y + h * 0.78, u * 1.6, '#fff', 'center', 1);
    });
    if (S.gold) txt('Gol de ouro', x, y + h + u * 1.1, u * 0.95, '#ffd84a', 'center');
    if (S.ph === 'ko') {
      const n = Math.ceil(S.pt - 0.4);
      if (n > 0 && n < 4) txt(n, W / 2, H * 0.5, u * 5, '#ffeecb', 'center', 1);
      if (S.time < 4)
        txt(
          versus()
            ? 'Setas no chão mostram quem é você'
            : 'Vocês são o time vermelho e atacam para ' + (H > W * 1.05 ? 'cima' : 'a direita'),
          W / 2,
          H * 0.5 + u * 3.6,
          u * 1.15,
          '#ffeecb',
          'center',
          0,
          W * 0.92,
        );
    }
    if (S.msgT > 0) {
      const z = Math.min(u * 4, W * 0.13);
      txt(S.msg, W / 2, H * 0.42, z, '#ffeecb', 'center', 1, W * 0.94);
      txt(S.sub, W / 2, H * 0.42 + z * 0.75, u * 1.4, '#ffd84a', 'center', 0, W * 0.92);
    }
    /* com uma pessoa só no controle, a legenda acompanha quem está com a bola */
    let gp = 0,
      own = false;
    for (const p of S.hum)
      if (p.h.dev[0] === 'g') {
        gp++;
        own = b.o === p;
      }
    if (gp) legend(gp > 1 ? PAD : own ? PAD_BALL : PAD_FREE, W / 2, H - env.b - 4, clamp(u * 0.75, 10, 20), W * 0.96);
    for (const p of S.hum)
      if (p.h.dev[0] === 't') {
        const B_ = btns(p.h),
          own = b.o === p,
          ci = (q, a, s, k) => {
            X.beginPath();
            X.arc(q[0], q[1], q[2], 0, TAU);
            X.fillStyle = a;
            X.fill();
            X.lineWidth = 3;
            X.strokeStyle = COR[p.h.c];
            X.stroke();
            txt(s, q[0], q[1] + q[2] * k * 0.35, q[2] * k, '#ffeecb', 'center');
          };
        ci(B_.fire, 'rgba(200,50,36,.8)', own ? 'Chute' : 'Carrinho', own ? 0.52 : 0.42);
        ci(B_.sw, 'rgba(15,111,107,.85)', own ? 'Passe' : 'Correr', 0.5);
        if (!own && free(p)) ci(B_.chg, 'rgba(22,10,16,.8)', 'Mudar', 0.52);
        if (p.h.rc[0] + p.h.rc[2] >= W - 1 && p.h.rc[1] < 1) ci(B_.pause, 'rgba(22,10,16,.7)', 'II', 1);
        let st = B_.stick,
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
        X.strokeStyle = COR[p.h.c];
        X.stroke();
        X.beginPath();
        X.arc(st[0] + k[0], st[1] + k[1], st[2] * 0.45, 0, TAU);
        X.fillStyle = 'rgba(255,238,203,.7)';
        X.fill();
      }
  }

  const pad = (a, x) => [
      [['LS'], 'Andar'],
      [['A'], a],
      [['X'], x],
      [['Y', 'LB'], 'Mudar de jogador'],
      [['Start'], 'Pausa'],
    ],
    PAD = pad('Chute ou carrinho', 'Passe ou correr'),
    PAD_BALL = pad('Chute (segure: forte)', 'Passe'),
    PAD_FREE = pad('Carrinho', 'Correr');
  /* ---------- fluxo ---------- */
  function teams() {
    const n = lobby.length;
    if (!opt.vs && n <= 4) {
      for (const l of lobby) l.team = 0;
      return;
    }
    lobby.forEach((l, i) => {
      if (l.side == null) l.side = i % 2;
      l.team = l.side;
    });
    for (let t = 0; t < 2; t++) {
      const m = lobby.filter((l) => l.team === t);
      while (m.length > 4) m.pop().team = 1 - t;
    }
  }
  function begin(q) {
    teams();
    for (const p of lobby) p.pts = 0;
    enter(q);
  }
  function enter(q) {
    vw = vh = 0;
    teams();
    for (const l of lobby) {
      l.lv0f = l.pts;
      l.gotT = 0;
    }
    layout();
    touches.clear();
    setup(q, lobby, false);
    S.msgT = 0;
    state = 'play';
    step = 0;
    show(null);
    if (!opt.vs && lobby.length > 4) opt.forced = true;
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
    if (MODE === 'fut') layout();
  });
  function retry() {
    for (const l of lobby) l.pts = l.lv0f || 0;
    enter(S.q);
  }
  function over() {
    state = 'res';
    resT = performance.now();
    const co = lobby.every((l) => l.team === 0),
      win = S.sc[0] > S.sc[1],
      lost = co && !win,
      lastQ = S.q === 2;
    S.nx = lost ? S.q : lastQ ? -1 : S.q + 1;
    $('rt').textContent = co
      ? win
        ? lastQ
          ? 'Campeões do bairro'
          : 'Vitória!'
        : S.sc[0] === S.sc[1]
          ? 'Empate'
          : 'Não foi dessa vez'
      : S.sc[0] === S.sc[1]
        ? 'Empate'
        : 'Deu ' + TEAM[S.sc[0] > S.sc[1] ? 0 : 1].n.toLowerCase();
    $('rs').textContent = LONGO[S.q] + ', ' + S.sc.join(' a ');
    const pl = (n, a, b) => n + ' ' + (n === 1 ? a : b);
    rank(
      [...lobby].sort((a, b) => b.pts - a.pts),
      (l) =>
        pl(l.g, 'gol', 'gols') +
        ', ' +
        pl(l.as, 'assistência', 'assistências') +
        ', ' +
        pl(l.ds, 'desarme', 'desarmes'),
    );
    $('redo').hidden = lost;
    $('next').textContent = lost ? 'Jogar de novo' : lastQ ? 'Voltar ao início' : 'Próxima: ' + LONGO[S.q + 1];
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
    scene: scene2,
    view(a, b) {
      vw = a;
      vh = b || 0;
    },
    opt,
    DIF,
    QUAD,
    TEAM,
    tick,
    draw,
    begin,
    retry,
    next,
    layout,
    teams,
    demo(q) {
      setup(q, [], true);
    },
    get hum() {
      return S ? S.hum.map((p) => p.h) : [];
    },
    get S() {
      return S;
    },
    hud,
    setup,
  };
})();
