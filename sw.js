'use strict';
/* Deixa o jogo abrir sem internet. Arquivos do projeto: rede primeiro, para cada publicação chegar logo,
   e a cópia guardada quando não há conexão. Fontes do Google: a cópia primeiro. */
const CACHE = 'sofa-v1';
const ARQUIVOS = [
  './',
  'index.html',
  'gl.js',
  'game.js',
  'futebol.js',
  'lavanderia.js',
  'onibus.js',
  'volante.js',
  'corrida.js',
  'stats.js',
  'app.js',
  'manifest.webmanifest',
  'icones/icone-192.png',
  'icones/icone-512.png',
  'icones/apple-touch-icon.png',
];
const FONTES = 'https://fonts.googleapis.com/css2?family=Bungee&family=Barlow+Condensed:wght@500;700&display=swap';
const ehFonte = (url) => url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';

/* as fontes são carregadas antes de este arquivo assumir a página: guarda já na instalação */
async function guardarFontes(c) {
  const r = await fetch(FONTES);
  if (!r.ok) return;
  const css = await r.clone().text();
  await c.put(FONTES, r);
  await c.addAll([...css.matchAll(/url\((https:[^)]+)\)/g)].map((m) => m[1]));
}

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then(async (c) => {
      await c.addAll(ARQUIVOS.map((a) => new Request(a, { cache: 'reload' })));
      await guardarFontes(c).catch(() => {}); /* sem as fontes, o jogo usa as do sistema */
      await self.skipWaiting();
    }),
  );
});

self.addEventListener('activate', (e) => {
  /* só apaga os próprios caches: o endereço pode ser dividido com outros projetos */
  e.waitUntil(
    caches
      .keys()
      .then((ks) => Promise.all(ks.filter((k) => k.startsWith('sofa-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function responder(req) {
  const url = new URL(req.url),
    c = await caches.open(CACHE);
  if (ehFonte(url)) {
    const salvo = await c.match(req, { ignoreVary: true });
    if (salvo) return salvo;
    const r = await fetch(req);
    if (r.ok || r.type === 'opaque') c.put(req, r.clone());
    return r;
  }
  try {
    const r = await fetch(req, { cache: 'no-cache' });
    if (r.ok) c.put(req, r.clone());
    return r;
  } catch (erro) {
    const salvo = await c.match(req, { ignoreSearch: true });
    if (salvo) return salvo;
    throw erro;
  }
}

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method === 'GET' && (url.origin === self.location.origin || ehFonte(url)))
    e.respondWith(responder(e.request));
});
