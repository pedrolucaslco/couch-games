// Sobe um servidor simples com o projeto e abre uma página de teste.
// Ganchos aceitos pelo jogo: __test (não pausa ao perder o foco), __q (resolução), __pads (controles simulados).
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const TIPO = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
};

export const servidor = () =>
  new Promise((ok) => {
    const s = http
      .createServer(async (req, res) => {
        const nome =
          normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([/\\\\])+/, '') ||
          'index.html';
        if (nome.startsWith('..')) return res.writeHead(403).end();
        try {
          res
            .writeHead(200, { 'content-type': TIPO[extname(nome)] || 'application/octet-stream' })
            .end(await readFile(join(RAIZ, nome)));
        } catch {
          if (!res.headersSent) res.writeHead(404);
          res.end();
        }
      })
      .listen(0, () => ok(s));
  });

export async function abrir({ largura = 1280, altura = 720, q = 0.3 } = {}) {
  const s = await servidor();
  const nav = await chromium.launch({
    executablePath: process.env.CHROME_PATH || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const p = await nav.newPage({ viewport: { width: largura, height: altura } });
  const erros = [];
  p.on('pageerror', (e) => erros.push(e.message));
  await p.route(/googleapis|gstatic/, (r) => r.abort());
  await p.addInitScript((q) => {
    window.__test = 1;
    window.__q = q;
    window.__pads = [];
  }, q);
  await p.goto(`http://localhost:${s.address().port}/`);
  await p.waitForFunction(() => typeof LV !== 'undefined' && state === 'hub' && CUR);
  return {
    p,
    erros,
    fechar: async () => {
      await nav.close();
      s.close();
    },
  };
}

let falhas = 0;
export const confere = (nome, passou, detalhe = '') => {
  console.log(`${passou ? 'ok   ' : 'FALHA'} ${nome}${passou ? '' : ' ' + JSON.stringify(detalhe)}`);
  if (!passou) falhas++;
};
export const fim = () => {
  console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo certo');
  process.exitCode = falhas ? 1 : 0;
};
