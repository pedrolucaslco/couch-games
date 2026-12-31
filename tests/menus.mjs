// Menus só com controle: todo botão alcançável em vários tamanhos de tela e o percurso completo em cada jogo.
import { abrir, confere, fim } from './base.mjs';
const Z = () => {
  window.Z = () => ({
    mapping: 'standard',
    axes: [0, 0, 0, 0],
    buttons: Array(17)
      .fill(0)
      .map(() => ({ pressed: false, value: 0 })),
  });
  window.__pads = [Z(), Z()];
};
const alcance = () => {
  /* todo botão visível precisa ser alcançável a partir do cursor inicial */
  const it = navItems(),
    st0 = CUR,
    seen = new Set(),
    Q = [];
  navSync();
  const start = navHome();
  setCur(start);
  Q.push(CUR);
  seen.add(CUR);
  const f0 = foc;
  while (Q.length) {
    const e = Q.shift();
    for (const [a, b] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      CUR.classList.remove('cur');
      CUR = e;
      navMove(a, b);
      if (!seen.has(CUR)) {
        seen.add(CUR);
        Q.push(CUR);
      }
    }
  }
  setCur(start);
  const miss = it.filter((e) => !seen.has(e)).map((e) => e.textContent.slice(0, 24));
  return it.length + ' botões' + (miss.length ? ' FALTAM: ' + miss.join(' | ') : ' ok');
};
const terminar = () => {
  if (MODE === 'fps') finish();
  else if (MODE === 'fut') {
    FT.S.sc = [2, 1];
    FT.S.ph = 'fim';
    FT.S.pt = 0;
    FT.tick(0.01);
  } else {
    const S = ext().S;
    S.pts = 9999;
    S.ph = 'fim';
    S.pt = 0;
    ext().tick(0.01);
  }
};
const liberar = () => {
  LV.best.fill(1);
  BS.best.fill(1);
  CR.best.fill(1);
  PT.best.fill(1);
  fases();
};

for (const [nome, largura, altura] of [
  ['pc', 1280, 720],
  ['celular deitado', 844, 390],
  ['celular em pé', 390, 844],
  ['ipad', 1024, 768],
  ['tv', 1920, 1080],
]) {
  const { p, erros, fechar } = await abrir({ largura, altura });
  await p.evaluate(Z);
  const ver = async (tela) => {
    const r = await p.evaluate(alcance);
    confere(`${nome}, ${tela}: ${r}`, r.endsWith('ok'), r);
  };
  await ver('hub');
  for (let i = 0; i < 4; i++) {
    await p.evaluate((i) => {
      state = 'hub';
      openGame(i);
      if (!lobby.length) join('gp0');
    }, i);
    await p.evaluate(liberar);
    const m = await p.evaluate(() => MODE);
    await ver(`${m} jogadores`);
    await p.evaluate(() => {
      begin(0);
      pause();
    });
    await ver(`${m} pausa`);
    await p.evaluate(() => resume());
    await p.evaluate(terminar);
    await ver(`${m} resultado`);
    await p.evaluate(() => hub());
  }
  confere(`${nome}: sem erros`, !erros.length, erros);
  await fechar();
}

const { p, erros, fechar } = await abrir();
await p.evaluate(Z);
const B = { A: 0, B: 1, Y: 3, LB: 4, RB: 5, START: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
const quadros = () =>
  p.evaluate(
    () =>
      new Promise((r) => {
        let n = 3;
        const f = () => (n-- ? requestAnimationFrame(f) : r());
        f();
      }),
  );
const apertar = async (b, pad = 0) => {
  for (const v of [true, false]) {
    await p.evaluate(
      ([pad, b, v]) => {
        __pads[pad].buttons[b].pressed = v;
      },
      [pad, B[b], v],
    );
    await quadros();
  }
};
const ate = async (sel) => {
  // anda com o direcional até o botão
  for (let i = 0; i < 16; i++) {
    const d = await p.evaluate((q) => {
      const e = document.querySelector(q);
      if (CUR === e) return '';
      const c = CUR.getBoundingClientRect(),
        r = e.getBoundingClientRect(),
        dx = (r.left + r.right - c.left - c.right) / 2,
        dy = (r.top + r.bottom - c.top - c.bottom) / 2;
      return Math.abs(dy) > 30 ? (dy > 0 ? 'DOWN' : 'UP') : dx > 0 ? 'RIGHT' : 'LEFT';
    }, sel);
    if (!d) return;
    await apertar(d);
  }
};
const est = () =>
  p.evaluate(() => ({
    state,
    MODE,
    n: lobby.length,
    ok: lobby.map((l) => !!l.ok),
    level,
    cur: CUR && CUR.id,
    fase: ext() ? ext().S.q : G.li,
  }));
const ck = async (nome, f) => {
  const e = await est();
  confere(nome, f(e), e);
};

for (const m of ['fps', 'lav', 'bus', 'car', 'run', 'fut']) {
  await ate(`[data-g=${m}]`);
  await apertar('A');
  await ck(`${m}: A abre e entra`, (e) => e.state === 'lobby' && e.MODE === m && e.n === 1);
  await apertar('B');
  await apertar('B');
  await ck(`${m}: B sai e volta ao hub`, (e) => e.state === 'hub' && e.n === 0);
  await ate(`[data-g=${m}]`);
  await apertar('A');
  await p.evaluate(liberar);
  await apertar('RB');
  await ck(`${m}: RB muda a fase`, (e) => e.level === 1);
  await apertar('LB');
  await apertar('A', 1);
  await ate('#go');
  await apertar('A');
  await ck(`${m}: espera o segundo jogador`, (e) => e.state === 'lobby' && e.ok[0] && !e.ok[1]);
  await apertar('A', 1);
  await quadros();
  await ck(`${m}: todos prontos começa`, (e) => e.state === 'play');
  await apertar('START');
  await ck(`${m}: Start pausa em Continuar`, (e) => e.state === 'pause' && e.cur === 'cont');
  await ate('#again');
  await apertar('A');
  await ck(`${m}: recomeça a fase`, (e) => e.state === 'play');
  await apertar('START');
  await ck(`${m}: segunda pausa abre em Continuar`, (e) => e.cur === 'cont');
  await apertar('B');
  await p.evaluate(terminar);
  await p.waitForTimeout(1000);
  await apertar('A');
  await ck(`${m}: avança para a fase 2`, (e) => e.state === 'play' && e.fase === 1);
  await apertar('START');
  await ate('#other');
  await apertar('A');
  await ck(`${m}: pausa, outro jogo`, (e) => e.state === 'hub');
  await p.evaluate(() => {
    lobby.length = 0;
  });
}
confere('percurso sem erros', !erros.length, erros);
await fechar();
fim();
