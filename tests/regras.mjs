// Regras dos jogos, conferidas apertando botões de um controle simulado.
import { abrir, confere, fim } from './base.mjs';
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const rodar = async (fn) => {
  const t = await abrir({ largura: 844, altura: 390 });
  const r = JSON.parse(await t.p.evaluate(fn));
  confere('sem erros na página', !t.erros.length, t.erros);
  await t.fechar();
  return r;
};

console.log('\nFutebol: troca de jogador');
const f = await rodar(() => {
  const RAF = requestAnimationFrame;
  MODE = 'fut';
  const out = {};
  const P = () => ({
    axes: [0, 0, 0, 0],
    buttons: Array(16)
      .fill(0)
      .map(() => ({ pressed: false, value: 0 })),
  });
  const go = (n, vs) => {
    FT.opt.vs = vs;
    lobby.length = 0;
    for (let i = 0; i < n; i++) lobby.push({ dev: 'gp' + i, c: i, pts: 0 });
    FT.teams();
    window.__pads = lobby.map(P);
    FT.setup(0, lobby, false);
    const S = FT.S;
    S.ph = 'on';
    state = 'play';
    return S;
  };
  const press = (S, j, bt) => {
    window.__pads[j].buttons[bt].pressed = true;
    FT.tick(1 / 60);
    window.__pads[j].buttons[bt].pressed = false;
    FT.tick(1 / 60);
  };
  let bad = 0;
  for (const [n, vs] of [
    [1, 0],
    [2, 0],
    [2, 1],
    [3, 1],
    [5, 0],
    [8, 0],
  ]) {
    const S = go(n, !!vs);
    const used = lobby.map(() => new Set());
    for (let k = 0; k < 240; k++) {
      const j = k % n;
      press(S, j, 3);
      for (let i = 0; i < 8; i++) FT.tick(1 / 60);
      if (S.ph !== 'on') {
        S.ph = 'on';
      }
      const hs = S.hum.map((p) => p.h);
      if (
        new Set(S.hum).size !== n ||
        new Set(hs).size !== n ||
        S.hum.some((p) => p.k || !p.h || p.t !== p.h.team) ||
        S.pl.filter((p) => p.h).length !== n
      )
        bad++;
      used[j].add(S.hum[j].r);
    }
    out[n + (vs ? ' vs' : '')] = used.map((u) => u.size).join();
  }
  out.erradas = bad;
  /* com a bola não troca; crédito do gol após trocar */
  let S = go(1, false),
    p = S.hum[0];
  S.b.o = p;
  press(S, 0, 3);
  out.comBola = S.hum[0] === p;
  S = go(1, false);
  p = S.hum[0];
  S.pl.forEach((q) => {
    if (q !== p) {
      q.x = -9;
      q.y = 5;
    }
  });
  p.x = 6;
  p.y = 0.5;
  p.a = 0;
  S.b.o = p;
  S.b.x = 6.4;
  S.b.y = 0.5;
  p.own = 1;
  window.__pads[0].axes[0] = 1;
  window.__pads[0].buttons[0].pressed = true;
  for (let i = 0; i < 18; i++) FT.tick(1 / 60);
  window.__pads[0].buttons[0].pressed = false;
  FT.tick(1 / 60);
  press(S, 0, 3);
  out.trocouNoChute = S.hum[0] !== p;
  for (let i = 0; i < 60 && S.ph === 'on'; i++) FT.tick(1 / 60);
  out.gol = [S.sc.join('x'), lobby[0].g, lobby[0].pts, S.sub];
  /* passa ao bot e assume quem recebe */
  S = go(1, false);
  p = S.hum[0];
  S.b.o = p;
  p.own = 1;
  press(S, 0, 2);
  const to = S.b.to || S.b.o;
  press(S, 0, 3);
  out.recebedor = S.hum[0] === to;
  /* bola sobra para um boneco do time: assume sozinho, menos o goleiro */
  const sobra = (goleiro) => {
    S = go(1, false);
    p = S.hum[0];
    const q = S.pl.find((q) => q.t === p.t && q !== p && q.k === goleiro);
    S.pl.forEach((o, i) => {
      o.x = -6 + i;
      o.y = 5;
    });
    q.x = goleiro ? -9 : 2;
    q.y = 0;
    Object.assign(S.b, { o: null, to: null, x: q.x, y: q.y, z: 0.17, vx: 0, vy: 0, vz: 0 });
    FT.tick(1 / 60);
    return [S.b.o === q, S.hum[0] === q];
  };
  out.sobra = sobra(false);
  out.goleiro = sobra(true);
  return JSON.stringify(out);
});
confere('ninguém assume goleiro nem boneco ocupado', f.erradas === 0, f);
confere('com a bola não troca', f.comBola, f);
confere('depois do passe assume quem recebe', f.recebedor, f);
confere('boneco do time com a bola passa a ser controlado', igual(f.sobra, [true, true]), f);
confere('goleiro com a bola não é assumido', igual(f.goleiro, [true, false]), f);

console.log('\nLavanderia');
const l = await rodar(() => {
  const o = {};
  const Z = () => ({
    axes: [0, 0, 0, 0],
    buttons: Array(16)
      .fill(0)
      .map(() => ({ pressed: false, value: 0 })),
  });
  window.__pads = [Z(), Z()];
  lobby.length = 0;
  lobby.push({ dev: 'gp0', c: 0, pts: 0 }, { dev: 'gp1', c: 1, pts: 0 });
  LV.view(0);
  LV.setup(2, lobby, false);
  state = 'x';
  const S = LV.S;
  S.ph = 'on';
  S.gap = 99;
  const R = Math.random;
  Math.random = () => 0.4;
  const p = S.hum[0];
  const run = (s) => {
    for (let i = 0; i < s * 60; i++) LV.tick(1 / 60);
  };
  run(4.5);
  const u = S.cu[0];
  o.cliente = [S.cu.length, u.m, JSON.stringify(u.o && u.o.ps.map((q) => q.c).join(''))];
  S.gap = 99;
  const rt = u.slot;
  rt.it.ps = ['w', 'r'];
  u.o.ps = [{ c: 'w' }, { c: 'r' }];
  const st = (c, n = 0) => S.ti.filter((t) => t && t.c === c)[n];
  const go = (t) => {
    p.x = t.x + Math.cos(t.a) * 0.8;
    p.y = t.y + Math.sin(t.a) * 0.8;
    p.a = t.a + Math.PI;
    p.vx = p.vy = 0;
  };
  const hit = (t, bt, sec = 0.05) => {
    go(t);
    __pads[0].buttons[bt].pressed = true;
    for (let i = 0; i < Math.max(1, sec * 60); i++) LV.tick(1 / 60);
    __pads[0].buttons[bt].pressed = false;
    LV.tick(1 / 60);
  };
  const J = (x) => (x ? x.st + ':' + x.ps.join('') : null);
  const w = st('W'),
    w2 = st('W', 1),
    d = st('D'),
    f = st('F');
  hit(rt, 2);
  o.separou = [J(p.it), J(rt.it)];
  hit(w, 0);
  hit(w, 2);
  hit(rt, 0);
  hit(w2, 0);
  hit(w2, 2);
  run(6.2);
  o.lavadas = [J(w.it), J(w2.it)];
  hit(w, 0);
  hit(w2, 0);
  o.juntou = J(p.it);
  hit(st('T'), 0);
  o.doarComDono = J(p.it);
  hit(d, 0);
  hit(d, 2);
  run(16);
  o.encolheu = J(d.it);
  hit(d, 0);
  hit(w, 0);
  o.relavar = J(w.it);
  hit(w, 2);
  run(6.2);
  o.manchou = J(w.it);
  hit(w, 0);
  const C = S.ti.find((t) => t && t.c === 'C' && !t.it && Math.min(...t.f) === 0);
  hit(C, 0);
  hit(C, 2);
  o.separaRosa = [J(p.it), J(C.it)];
  hit(w, 0);
  hit(w, 2);
  hit(C, 0);
  hit(w2, 0);
  hit(w2, 2);
  run(6.2);
  o.manchaSaiu = [J(w.it), J(w2.it)];
  hit(w, 0);
  hit(w2, 0);
  hit(d, 0);
  hit(d, 2);
  run(5.2);
  hit(d, 0);
  hit(f, 0);
  hit(f, 2, 2.4);
  hit(f, 0);
  hit(st('E'), 0);
  o.entregou = [S.ok, J(p.it), u.m, u.happy];
  /* cliente desiste */ S.gap = 0;
  run(5);
  S.gap = 99;
  const v = S.cu.find((c) => c.m < 2);
  const n0 = v.slot.it ? v.slot.it.ps.length : 0;
  hit(v.slot, 0);
  v.o.t = 0.01;
  run(0.6);
  o.desistiu = [v.happy, J(p.it), S.org.has(p.it)];
  hit(st('T'), 0);
  o.doou = J(p.it);
  S.gap = 0;
  run(5);
  S.gap = 99;
  const z = S.cu.find((c) => c.m < 2);
  z.o.t = 0.01;
  run(0.5);
  o.levouDeVolta = [J(z.slot.it), S.sur.w + S.sur.b + S.sur.r];
  Math.random = R;
  /* nenhuma peça some: roupa existente + a chegar nunca é menor que a pedida */
  let falta = 0,
    mx = 0;
  for (let q = 0; q < 6; q++)
    for (let k = 0; k < 3; k++) {
      LV.setup(q, [], k ? 4 : 2);
      const T = LV.S;
      for (let i = 0; i < T.l.t * 60; i++) {
        LV.tick(1 / 60);
        if (i % 30) continue;
        const h = { w: 0, b: 0, r: 0 },
          g = (c) => (c === 'p' ? 'w' : c);
        for (const t of T.ti) if (t && t.it) for (const c of t.it.ps) h[g(c)]++;
        for (const a of T.wk) if (a.it) for (const c of a.it.ps) h[g(c)]++;
        for (const a of T.cu) if (a.q) for (const c of a.q) h[c]++;
        for (const a of T.or) if (!a.out) for (const e of a.ps) if (!e.d) h[g(e.c)]--;
        for (const c in h) {
          if (h[c] < 0) falta++;
          mx = Math.max(mx, h[c]);
        }
      }
    }
  o.pecasFaltando = falta;
  return JSON.stringify(o, null, 1);
});
confere('separa a vermelha da branca', igual(l.separou, ['0:r', '0:w']), l.separou);
confere('vermelha mancha branca', l.manchou === '1:rp', l.manchou);
confere('lavar de novo tira a mancha', l.manchaSaiu[0] === '1:w', l.manchaSaiu);
confere('esquecer na secadora encolhe, e relavar resolve', l.encolheu === '4:rw' && l.relavar === '0:rw', [
  l.encolheu,
  l.relavar,
]);
confere('caixa de doação recusa roupa com dono', l.doarComDono === '1:rw', l.doarComDono);
confere('entrega fecha o pedido', l.entregou[0] === 1 && l.entregou[3], l.entregou);
confere('nenhuma peça some', l.pecasFaltando === 0, l.pecasFaltando);

console.log('\nÔnibus');
const b = await rodar(() => {
  window.requestAnimationFrame = () => 0;
  MODE = 'bus';
  const o = {};
  const Z = () => ({
    axes: [0, 0, 0, 0],
    buttons: Array(16)
      .fill(0)
      .map(() => ({ pressed: false, value: 0 })),
  });
  window.__pads = [Z(), Z()];
  lobby.length = 0;
  lobby.push({ dev: 'gp0', c: 0, pts: 0 }, { dev: 'gp1', c: 1, pts: 0 });
  /* pessoa dirigindo por botões: acelera até a baia, freia, embarca e sai */
  BS.opt.vs = false;
  BS.setup(0, lobby, false);
  state = 'x';
  const S = BS.S;
  S.ph = 'on';
  S.cars.length = 0;
  const p = S.bus[0],
    B = window.__pads[0].buttons,
    A = window.__pads[0].axes,
    run = (s, f) => {
      for (let i = 0; i < s * 60; i++) {
        f && f();
        BS.tick(1 / 60);
      }
    };
  const s = p.tg;
  run(0.9, () => {
    B[0].pressed = true;
  });
  B[0].pressed = false;
  let k = 0;
  run(6, () => {
    const dx = s.x - p.x;
    A[0] = p.y < 0.85 && p.v > 0.3 ? 0.5 : Math.abs(p.a) > 0.06 && p.v > 0.3 ? -Math.sign(p.a) * 0.5 : 0;
    B[2].pressed = dx < 0.9 && p.v > 0.15;
    B[0].pressed = dx > 1 && p.v < 1.2;
  });
  o.parou = [p.at && p.at.k, p.on.length, +p.y.toFixed(2)];
  B[2].pressed = false;
  run(1, () => {
    B[0].pressed = true;
    A[0] = 0;
  });
  o.saiuPara = p.tg.k;
  /* freada brusca com gente a bordo */ p.v = 3.9;
  p.cf = 100;
  run(0.9, () => {
    B[0].pressed = false;
    B[2].pressed = true;
  });
  o.freadaBrusca = Math.round(p.cf);
  p.v = 3.9;
  p.cf = 100;
  B[2].pressed = false;
  run(3);
  o.semFreio = Math.round(p.cf);
  B[2].pressed = true;
  run(3);
  o.re = p.v < 0;
  B[2].pressed = false;
  /* batida na parede */ p.x = 17.5;
  p.y = 0.4;
  p.a = 1.57;
  p.v = 3;
  p.hit = 0;
  run(0.8);
  o.batida = [p.col, p.y < 1.5];
  B[3].pressed = true;
  const t0 = p.tg.k;
  run(0.05);
  B[3].pressed = false;
  o.pulou = t0 + '>' + p.tg.k;
  /* sinal */ BS.setup(1, lobby, false);
  const T = BS.S;
  T.ph = 'on';
  T.cars.length = 0;
  const q = T.bus[0];
  const go = () => {
    q.x = 7 - 3.4;
    q.y = 0.42;
    q.a = 0;
    q.v = 2;
    q.node = null;
    for (let i = 0; i < 60; i++) {
      q.v = 2;
      BS.tick(1 / 60);
    }
  };
  T.time = 0;
  while (1) {
    T.time += 0.1;
    const f = Math.floor(T.time);
    if (f > 200) break;
    const m = (T.time + 7) % 14;
    if (m < 1) break;
  }
  go();
  o.verde = q.red;
  T.time += 6;
  go();
  o.vermelho = q.red;
  /* disputa */ BS.opt.vs = true;
  BS.setup(0, lobby, false);
  o.disputa = BS.S.vs;
  lobby[0].pts = 50;
  lobby[1].pts = 20;
  BS.S.ph = 'on';
  state = 'play';
  BS.S.t = 0.001;
  for (let i = 0; i < 170 && state === 'play'; i++) BS.tick(1 / 60);
  o.fim = [state, $('rt').textContent, BS.best[0]];
  BS.opt.vs = false;
  return JSON.stringify(o, null, 1);
});
confere('para na baia e embarca', b.parou[0] === 'casa' && b.parou[1] > 0, b.parou);
confere('segue para o próximo ponto', b.saiuPara === 'escola', b.saiuPara);
confere('freada brusca tira conforto', b.freadaBrusca < 95, b.freadaBrusca);
confere('só o vermelho pune', b.verde === 0 && b.vermelho === 1, [b.verde, b.vermelho]);
confere('disputa termina com vencedor', b.fim[0] === 'res' && b.fim[1] === 'Deu Tomate!', b.fim);
console.log('\nTodos no Volante');
const v = await rodar(() => {
  MODE = 'car';
  const o = { divisao: [], fases: [] };
  for (let n = 1; n <= 8; n++) {
    const r = CR.roles(n, 0);
    const todas = new Set(r.flat());
    /* cada função tem um dono só e ninguém fica sem nada */
    o.divisao.push(
      r.every((s) => s.length) && todas.size === r.flat().length && 'EDFBHT'.split('').every((k) => todas.has(k)),
    );
  }
  o.gira = CR.roles(2, 0)[0].join() === CR.roles(2, 1)[1].join();
  /* o piloto automático precisa conseguir terminar as três fases */
  for (let q = 0; q < 3; q++) {
    CR.setup(q, [], true);
    const S = CR.S;
    let max = 0,
      t = 0;
    for (; t < 60 * 240 && max < S.len - 3; t++) {
      CR.tick(1 / 60);
      max = Math.max(max, S.car.s);
    }
    o.fases.push([Math.round(max), Math.round(S.len), Math.round(t / 60), S.hits]);
  }
  /* uma função em cada controle: os dois precisam agir para o carro acelerar e virar */
  const P = () => ({ axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) });
  window.__pads = [P(), P()];
  lobby.length = 0;
  lobby.push({ dev: 'gp0', c: 0, pts: 0 }, { dev: 'gp1', c: 1, pts: 0 });
  CR.setup(0, lobby, false);
  const S = CR.S;
  S.ph = 'on';
  const [a, b] = S.hum;
  o.funcoes = [a.set.join(''), b.set.join('')];
  window.__pads[1].buttons[0].pressed = true; /* A da segunda pessoa: acelerador */
  window.__pads[0].buttons[0].pressed = true; /* A da primeira: não é dela */
  for (let i = 0; i < 30; i++) CR.tick(1 / 60);
  o.anda = S.car.v > 1 && !a.on.F && b.on.F;
  window.__pads[0].axes[0] = -1;
  const antes = S.car.a;
  for (let i = 0; i < 20; i++) CR.tick(1 / 60);
  o.vira = S.car.a < antes;
  return JSON.stringify(o);
});
confere('cada função tem um dono, de 1 a 8 pessoas', v.divisao.every(Boolean), v);
confere('as funções giram entre as pessoas', v.gira, v);
confere(
  'as três fases dão para terminar',
  v.fases.every(([m, l]) => m >= l - 3),
  v.fases,
);
confere('cada botão só vale para quem tem a função', v.anda && v.vira, v);
console.log('     [alcançado, total, segundos, batidas]', JSON.stringify(v.fases));

console.log('\nPé na Tábua');
const c = await rodar(() => {
  MODE = 'run';
  const P = () => ({ axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) });
  const o = { pistas: [] };
  for (let q = 0; q < 3; q++) {
    window.__pads = [P()];
    lobby.length = 0;
    lobby.push({ dev: 'gp0', c: 0, pts: 0 });
    PT.setup(q, lobby, false);
    state = 'play';
    const S = PT.S,
      p = S.hum[0],
      pad = window.__pads[0];
    S.ph = 'on';
    let t = 0;
    /* piloto de teste: acelera e vai atrás do próximo item */
    for (; t < 60 * 200 && !p.end && S.ph === 'on'; t++) {
      const n = S.items.findIndex((i, k) => i.s > p.s + 1 && !p.got.has(k)),
        alvo = n < 0 ? 0 : S.items[n].x;
      pad.buttons[0].pressed = true;
      pad.axes[0] = clamp((alvo - p.x) * 0.9, -1, 1);
      pad.buttons[1].pressed = p.turbo > 0 && p.tb <= 0 && t % 90 === 0;
      PT.tick(1 / 60);
    }
    o.pistas.push({
      chegou: !!p.end,
      lugar: p.place,
      seg: Math.round(t / 60),
      moedas: p.coins,
      gas: Math.round(p.fuel),
    });
  }
  /* turbo gasta uma carga e passa da velocidade normal */
  PT.setup(0, lobby, false);
  const S = PT.S,
    p = S.hum[0],
    pad = window.__pads[0];
  S.ph = 'on';
  S.cars.filter((o) => o !== p).forEach((o) => (o.s += 500));
  pad.axes[0] = 0;
  pad.buttons[0].pressed = true;
  pad.buttons[1].pressed = true;
  for (let i = 0; i < 110; i++) PT.tick(1 / 60);
  o.turbo = [p.turbo, Math.round(p.v)];
  return JSON.stringify(o);
});
confere(
  'as três pistas dão para terminar',
  c.pistas.every((p) => p.chegou),
  c.pistas,
);
confere(
  'itens são recolhidos no caminho',
  c.pistas.every((p) => p.moedas > 10),
  c.pistas,
);
confere('turbo gasta a carga e acelera mais', c.turbo[0] === 0 && c.turbo[1] > 33, c.turbo);
console.log('    ', JSON.stringify(c.pistas));

fim();
