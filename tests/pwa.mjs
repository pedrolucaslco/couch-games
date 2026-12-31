// Aplicativo instalável: manifesto, abrir sem internet e a janela de instalação só com o controle.
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { servidor, confere, fim } from './base.mjs';

const ler = (a) => readFile(new URL('../' + a, import.meta.url), 'utf8');
const s = await servidor();
const nav = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const ctx = await nav.newContext({ viewport: { width: 844, height: 390 } });
const p = await ctx.newPage();
const erros = [];
p.on('pageerror', (e) => erros.push(e.message));
await ctx.route(/googleapis|gstatic/, (r) => r.abort());
await p.addInitScript(() => {
  window.__test = window.__sw = 1;
  window.__q = 0.3;
  window.__pads = [
    {
      index: 0,
      mapping: 'standard',
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    },
  ];
});
const pronto = () => p.waitForFunction(() => typeof state !== 'undefined' && state === 'hub' && CUR);
const apertar = async (i) => {
  for (const v of [true, false]) {
    await p.evaluate(([i, v]) => (window.__pads[0].buttons[i].pressed = v), [i, v]);
    await p.waitForTimeout(250);
  }
};
await p.goto(`http://localhost:${s.address().port}/`);
await pronto();

const manifesto = JSON.parse(await ler('manifest.webmanifest'));
const icones = await p.evaluate((l) => Promise.all(l.map((i) => fetch(i.src).then((r) => r.ok))), manifesto.icons);
confere('manifesto aponta para ícones que existem', icones.every(Boolean), icones);

const lista = (await ler('sw.js')).split('const ARQUIVOS = [')[1].split('];')[0];
const carregados = [...(await ler('index.html')).matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
const faltam = carregados.filter((a) => !lista.includes(`'${a}'`));
confere('todo script da página entra na cópia sem internet', !faltam.length, faltam);

await p.evaluate(() => navigator.serviceWorker.ready);
await ctx.setOffline(true);
await p.reload();
await pronto();
confere('abre sem internet', true);
await ctx.setOffline(false);

await p.evaluate(() => {
  padOn(true);
  setCur(document.getElementById('instalar'));
});
await apertar(0);
const aberta = await p.evaluate(() => [!document.getElementById('install').hidden, CUR && CUR.id, state]);
confere('A abre a janela de instalação', aberta[0] && aberta[1] === 'fechar' && aberta[2] === 'hub', aberta);
await apertar(1);
const fechada = await p.evaluate(() => [document.getElementById('install').hidden, state]);
confere('B fecha a janela', fechada[0] && fechada[1] === 'hub', fechada);

confere('sem erros na página', !erros.length, erros);
await nav.close();
s.close();
fim();
