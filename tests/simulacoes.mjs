// Joga partidas aceleradas com jogadores automáticos, para calibrar a dificuldade.
// Os números variam a cada execução. Só falha se houver erro ou se um jogo não produzir nada.
import { abrir, confere, fim } from './base.mjs';
const { p, erros, fechar } = await abrir({ largura: 844, altura: 390 });

console.log('\nFutebol: pessoas simuladas contra o computador');
const fut = await p.evaluate(() => {
  const o = [];
  for (const n of [1, 2])
    for (let d = 0; d < 3; d++) {
      FT.opt.dif = d;
      lobby.length = 0;
      for (let i = 0; i < n; i++) lobby.push({ dev: 'gp' + i, c: i, pts: 0, team: 0 });
      window.__pads = [];
      let r = [0, 0],
        hg = 0,
        w = 0;
      const N = 6;
      for (let k = 0; k < N; k++) {
        FT.setup(k % 3, lobby, false);
        const S = FT.S,
          m = lobby.map(() => ({ t: 0, ax: 0, ay: 0, f: 0 }));
        for (let i = 0; i < 300 * 60 && S.ph !== 'fim'; i++) {
          S.hum.forEach((p, j) => {
            const z = m[j],
              b = S.b;
            if ((z.t -= 1 / 60) < 0) {
              z.t = 0.22;
              let tx = b.x,
                ty = b.y;
              z.f = 0;
              if (b.o === p) {
                tx = 11;
                ty = p.y * 0.5;
                if (Math.hypot(11 - p.x, p.y) < 5) {
                  ty = (Math.random() < 0.5 ? -1 : 1) * 1.4;
                  z.f = 1;
                  z.t = 0.32;
                }
              } else if (b.o && b.o.t === 0) {
                tx = b.x + 3;
                ty = j ? 3 : -3;
              }
              const l = Math.hypot(tx - p.x, ty - p.y) || 1;
              z.ax = (tx - p.x) / l;
              z.ay = (ty - p.y) / l;
            }
            window.__pads[j] = { axes: [z.ax, z.ay, 0, 0], buttons: [{ pressed: !!z.f }] };
          });
          FT.tick(1 / 60);
        }
        r[0] += S.sc[0] / N;
        r[1] += S.sc[1] / N;
        w += S.sc[0] > S.sc[1];
        hg += lobby.reduce((a, l) => a + l.g, 0) / N;
      }
      o.push(
        n +
          'p ' +
          FT.DIF[d].n +
          ': ' +
          r.map((v) => v.toFixed(1)).join(' a ') +
          ', gols das pessoas ' +
          hg.toFixed(1) +
          ', vitórias ' +
          w +
          '/' +
          N,
      );
    }
  return o.join('\n');
});
console.log(fut);

console.log('\nLavanderia: pontos em 6 partidas por fase');
const lav = await p.evaluate(() => {
  window.requestAnimationFrame = () => 0;
  MODE = 'lav';
  const o = [];
  LV.L.forEach((l, q) => {
    const ws = l.m.map((r) => r.length);
    if (new Set(ws).size > 1) o.push('LARGURA ' + q + ws);
  });
  LV.L.forEach((l, q) => {
    LV.setup(q, [], true);
    const S = LV.S;
    for (const t of S.ti)
      if (t && !'C>MT'.includes(t.c) && Math.min(...t.f) > 0)
        o.push('fase ' + (q + 1) + ' sem acesso ' + t.c + t.i + ',' + t.j);
  });
  if (o.length) return o.join();
  for (const n of [2, 4, 8])
    for (let q = 0; q < 6; q++) {
      let r = [],
        bad = 0,
        ok = 0;
      for (let k = 0; k < 6; k++) {
        LV.setup(q, [], n);
        const S = LV.S;
        for (let i = 0; i < (S.l.t + 0.1) * 60; i++) LV.tick(1 / 60);
        r.push(S.pts);
        bad += S.bad;
        ok += S.ok;
        if (S.wk.some((p) => !isFinite(p.x))) o.push('NaN');
      }
      o.push(
        n +
          ' pessoas, ' +
          (q + 1) +
          ' ' +
          LV.L[q].n +
          ': ' +
          r.join(' ') +
          ' | entregues ' +
          (ok / 6).toFixed(1) +
          ' perdidos ' +
          (bad / 6).toFixed(1),
      );
    }
  return o.join('\n');
});
console.log(lav);

console.log('\nÔnibus: pontos em 4 partidas por fase');
const bus = await p.evaluate(() => {
  window.requestAnimationFrame = () => 0;
  MODE = 'bus';
  const o = [];
  for (const n of [1, 2, 4, 8])
    for (let q = 0; q < 3; q++) {
      const r = [];
      let ok = 0,
        cf = 0,
        col = 0,
        red = 0,
        cb = 0,
        t0 = performance.now();
      for (let k = 0; k < 4; k++) {
        BS.setup(q, [], n);
        const S = BS.S;
        S.demo = n;
        S.n = n;
        for (let i = 0; i < S.l.t * 60; i++) BS.tick(1 / 60);
        r.push(S.pts);
        ok += S.ok;
        for (const p of S.bus) {
          cf += p.cs / Math.max(1, p.cn) / n;
          col += p.col;
          red += p.red;
          if (!isFinite(p.x)) o.push('NaN');
        }
        cb += S.cars.filter((c) => c.v < 0.05).length / S.cars.length;
      }
      o.push(
        n +
          ' ônibus, fase ' +
          (q + 1) +
          ': ' +
          r.join(' ') +
          ' | levados ' +
          (ok / 4).toFixed(0) +
          ' conforto ' +
          (cf / 4).toFixed(0) +
          ' batidas ' +
          (col / 4).toFixed(1) +
          ' vermelhos ' +
          (red / 4).toFixed(1) +
          ' carros parados ' +
          (cb * 25).toFixed(0) +
          '% ms/quadro ' +
          ((performance.now() - t0) / (4 * BS.S.l.t * 60)).toFixed(3),
      );
    }
  return o.join('\n');
});
console.log(bus);

confere('sem erros na página', !erros.length, erros);
confere('sem posições inválidas', !/NaN/.test(lav + bus));
confere('lavanderia entrega em todas as fases', !/entregues 0\.0/.test(lav), lav);
confere('ônibus leva gente em todas as fases', !/levados 0 /.test(bus), bus);
await fechar();
fim();
