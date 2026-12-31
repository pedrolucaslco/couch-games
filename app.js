'use strict';
/* Aplicativo instalável: registra o sw.js e cuida do botão e da janela "Instalar app". */
(() => {
  const ios =
      /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
    android = /Android/.test(navigator.userAgent),
    instalado =
      matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone === true;
  let convite = null; /* o Chrome entrega o pedido de instalação; o Safari não */

  if ('serviceWorker' in navigator && (!window.__test || window.__sw))
    navigator.serviceWorker.register('sw.js').catch(() => {});

  const abrir = () => {
    /* o aparelho da pessoa aparece primeiro */
    if (ios) $('passos').prepend($('p-ios'));
    else if (android) $('passos').prepend($('p-android'));
    $('agora').hidden = !convite;
    $('aviso').textContent = '';
    $('install').hidden = false;
    $('install').scrollTop = 0;
  };
  const fechar = () => {
    $('install').hidden = true;
  };

  $('instalar').hidden = instalado;
  $('instalar').onclick = abrir;
  $('fechar').onclick = fechar;
  $('agora').onclick = async () => {
    /* o navegador só aceita depois de um toque, clique ou tecla: o botão do controle não vale */
    if (navigator.userActivation && !navigator.userActivation.isActive) {
      $('aviso').textContent = 'Toque ou clique em "Instalar agora": o navegador não aceita o controle aqui.';
      return;
    }
    const c = convite;
    if (!c) return;
    convite = null;
    $('agora').hidden = true;
    try {
      await c.prompt();
    } catch (e) {
      $('aviso').textContent = 'Não deu para abrir a instalação. Siga os passos abaixo.';
    }
  };
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    convite = e;
    $('agora').hidden = false;
  });
  addEventListener('appinstalled', () => {
    convite = null;
    fechar();
    $('instalar').hidden = true;
  });
})();
