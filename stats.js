'use strict';
/* Painel de desempenho. Nível 0 desligado, 1 só FPS, 2 completo.
   Mede sempre o mínimo (um número por quadro) e só consulta o resto no nível 2, duas vezes por segundo.
   O que o navegador não informa aparece como "não informado"; nada é estimado sem o "~" na frente. */
const ST = (() => {
  const NI = 'não informado',
    N = 600,
    ft = new Float32Array(N),
    js = new Float32Array(N);
  let ls = '',
    lv = 0,
    i = 0,
    n = 0,
    t0 = 0,
    last = 0,
    due = 0,
    gpu = null,
    cpu = '',
    bat = '',
    ua = null,
    obs = null,
    info = {};
  try {
    lv = clamp(localStorage.getItem('stats-nivel') | 0, 0, 2);
  } catch (e) {}
  const el = document.createElement('div');
  el.id = 'stats';
  el.innerHTML = '<canvas width="240" height="44"></canvas><dl></dl><button type="button">Copiar dados</button>';
  document.body.append(el);
  const cv = el.querySelector('canvas'),
    dl = el.querySelector('dl'),
    cp = el.querySelector('button'),
    g = cv.getContext('2d');
  const mb = (b) => (b / 1048576).toFixed(b < 10485760 ? 1 : 0).replace('.', ',') + ' MB',
    num = (v, d = 1) => v.toFixed(d).replace('.', ','),
    mil = (v) => (v >= 1e6 ? num(v / 1e6, 2) + ' mi' : v >= 1e4 ? Math.round(v / 1e3) + ' mil' : String(Math.round(v)));
  /* nome da placa sem o texto técnico em volta */
  function card() {
    const r = GX.gpuName;
    if (!r) return NI;
    const m = /^ANGLE \(([^,]+), (.*), [^,]*\)$/.exec(r);
    let s = m ? m[2] : r;
    s = s
      .replace(/^ANGLE Metal Renderer: /, '')
      .replace(/ \(0x[0-9a-f]+\)/gi, '')
      .replace(/ Direct3D.*$| OpenGL.*$/i, '')
      .replace(/\((R|TM|C)\)/gi, '')
      .replace(/, or similar/i, ' ou parecida')
      .replace(/\s+/g, ' ')
      .trim();
    return s || NI;
  }
  const soft = () => /swiftshader|llvmpipe|softpipe|software|basic render/i.test(GX.gpuName || '');
  function sys() {
    const u = navigator.userAgent,
      d = navigator.userAgentData;
    let b, o;
    const br =
      (d &&
        d.brands &&
        d.brands.find((e) => !/not.?a.?brand|^chromium$/i.test(e.brand.replace(/[^a-z ]/gi, ' ').trim()))) ||
      (d && d.brands && d.brands.find((e) => /chromium/i.test(e.brand)));
    if (br) b = br.brand.replace('Google ', '') + ' ' + br.version;
    else {
      const m = /(Firefox|FxiOS|CriOS|EdgiOS|SamsungBrowser|Version)\/(\d+)/.exec(u);
      b = m
        ? ({ FxiOS: 'Firefox', CriOS: 'Chrome', EdgiOS: 'Edge', SamsungBrowser: 'Samsung Internet', Version: 'Safari' }[
            m[1]
          ] || m[1]) +
          ' ' +
          m[2]
        : /AppleWebKit/.test(u)
          ? 'WebKit'
          : NI;
    }
    const t = /Tizen ([\d.]+)/.exec(u),
      a = /Android ([\d.]+)/.exec(u),
      p = /OS (\d+)[_\d]* like Mac/.exec(u);
    o = t
      ? 'Tizen ' + t[1]
      : d && d.platform
        ? d.platform + (a ? ' ' + a[1] : '')
        : a
          ? 'Android ' + a[1]
          : p
            ? (/iPad/.test(u) ? 'iPadOS ' : 'iOS ') + p[1]
            : /Mac/.test(u)
              ? navigator.maxTouchPoints > 1
                ? 'iPadOS'
                : 'macOS'
              : /Windows/.test(u)
                ? 'Windows'
                : /Linux/.test(u)
                  ? 'Linux'
                  : NI;
    return { b, o: o + (ua && ua.model ? ', ' + ua.model : '') };
  }
  /* consultas que só valem a pena com o painel completo */
  function deep() {
    if (deep.on) return;
    deep.on = true;
    const d = navigator.userAgentData;
    if (d && d.getHighEntropyValues)
      d.getHighEntropyValues(['model']).then(
        (v) => {
          ua = v;
        },
        () => {},
      );
    try {
      if (navigator.getBattery)
        navigator.getBattery().then(
          (b) => {
            const f = () => {
              bat = Math.round(b.level * 100) + '%' + (b.charging ? ', carregando' : '');
            };
            f();
            b.addEventListener('levelchange', f);
            b.addEventListener('chargingchange', f);
          },
          () => {},
        );
    } catch (e) {}
    if ('PressureObserver' in window) {
      cpu = 'aguardando';
      try {
        obs = new PressureObserver((r) => {
          const s = r[r.length - 1].state;
          cpu = { nominal: 'folgada', fair: 'normal', serious: 'alta', critical: 'no limite' }[s] || s;
        });
        Promise.resolve(obs.observe('cpu', { sampleInterval: 1000 })).catch(() => {
          cpu = 'bloqueada nesta página';
        });
      } catch (e) {
        cpu = 'bloqueada nesta página';
      }
    }
  }
  const HZ = [30, 48, 60, 72, 75, 90, 100, 120, 144, 165, 180, 240, 360];
  function calc() {
    const a = [...ft.subarray(0, n)].filter((v) => v > 0).sort((x, y) => x - y),
      m = a.length;
    if (m < 10) return null;
    const s = a.reduce((x, y) => x + y, 0),
      w = a.slice(-Math.max(1, Math.round(m * 0.01))),
      k = Math.min(n, 30);
    let r = 0,
      j = 0,
      jm = 0;
    for (let q = 0; q < k; q++) r += ft[(i - 1 - q + N) % N];
    const c = Math.min(n, 120);
    for (let q = 0; q < c; q++) {
      const v = js[(i - 1 - q + N) % N];
      j += v;
      jm = Math.max(jm, v);
    }
    const p = 1000 / a[Math.floor(m * 0.25)],
      h0 = HZ.reduce((x, y) => (Math.abs(y - p) < Math.abs(x - p) ? y : x));
    const h = Math.max(60, h0);
    if (!info.hz || h > info.hz) info.hz = h;
    return {
      now: (1000 * k) / r,
      avg: (1000 * m) / s,
      low: 1000 / (w.reduce((x, y) => x + y, 0) / w.length),
      js: j / c,
      jm,
      ms: s / m,
    };
  }
  /* o que está segurando o jogo, quando ele está abaixo da taxa da tela */
  function limit(c, gm) {
    if (soft()) return 'sem placa de vídeo ativa';
    if (c.avg > info.hz * 0.92) return 'nada, está fluido';
    /* 30 cravados com pouco trabalho é trava do aparelho, como o modo de pouca energia do iPhone */
    if (c.avg > 27 && c.avg < 32 && c.js < 8 && !(gm > 14))
      return gm ? 'trava de 30 FPS do aparelho' : 'placa de vídeo ou trava de 30 FPS';
    return c.js > (1000 / info.hz) * 0.7
      ? 'processador'
      : gm && gm < (1000 / info.hz) * 0.6
        ? 'navegador ou sistema'
        : 'placa de vídeo';
  }
  function rows() {
    const c = calc(),
      x = GX.stat(),
      m = performance.memory,
      s = sys(),
      gm = x.gpuMs,
      pd = pads().filter(Boolean),
      o = [];
    if (!c) return [['FPS', 'medindo…']];
    o.push(
      ['FPS', Math.round(c.now) + '  (média ' + Math.round(c.avg) + ')'],
      ['Piores quedas', Math.round(c.low) + ' FPS'],
      ['Tela', '~' + info.hz + ' Hz'],
      ['Limitado por', limit(c, gm)],
      ['Processador', num(c.js, 2) + ' ms por quadro, pico ' + num(c.jm)],
      ['Placa de vídeo', gm ? num(gm, 2) + ' ms por quadro' : x.gpuT ? 'medindo…' : 'tempo ' + NI],
      ['Modelo', card()],
    );
    o.push(
      ['Memória do jogo', m ? mb(m.usedJSHeapSize) + ' de ' + mb(m.totalJSHeapSize) : NI],
      ['Memória de vídeo', '~' + mb(x.vram) + ' reservados'],
      [
        'RAM do aparelho',
        navigator.deviceMemory
          ? '~' +
            navigator.deviceMemory +
            ' GB' +
            (navigator.deviceMemory >= 32 || (/Android/.test(navigator.userAgent) && navigator.deviceMemory >= 8)
              ? ' ou mais'
              : '')
          : NI,
      ],
      ['Núcleos', navigator.hardwareConcurrency || NI],
      ['Carga do processador', cpu || NI],
    );
    if (bat) o.push(['Bateria', bat]);
    o.push(
      ['Resolução 3D', x.w + ' × ' + x.h + ' (' + Math.round(qk * 100) + '%)'],
      ['Janela', W + ' × ' + H + ', densidade ' + num(devicePixelRatio || 1, 2)],
      ['Desenho', mil(x.tri) + ' triângulos, ' + x.dc + ' chamadas'],
      ['Objetos', mil(x.obj)],
      [
        'Controles',
        pd.length ? pd.length + (pd.some((p) => p.mapping !== 'standard') ? ' (algum sem mapa)' : '') : 'nenhum',
      ],
      ['Navegador', s.b],
      ['Sistema', s.o],
    );
    return o;
  }
  function spark() {
    const w = 240,
      h = 44,
      k = Math.min(n, 120),
      tg = 1000 / (info.hz || 60);
    g.clearRect(0, 0, w, h);
    const Y = (v) => h - 2 - Math.min(1, v / (tg * 3)) * (h - 4);
    g.fillStyle = 'rgba(255,238,203,.35)';
    g.fillRect(0, Y(tg), w, 1);
    for (let q = 0; q < k; q++) {
      const v = ft[(i - 1 - q + N) % N];
      g.fillStyle = v < tg * 1.25 ? '#57e0b0' : v < tg * 2.1 ? '#ffd84a' : '#ff7a5c';
      const y = Y(v);
      g.fillRect(w - 2 - q * 2, y, 1.6, h - y);
    }
  }
  /* jogando: caixa pequena num canto livre de cada jogo. Menus: uma linha embaixo. Pausa: lista completa, acoplada embaixo. */
  function spot() {
    const tc = lobby.some((p) => p.dev[0] === 't'),
      por = H > W;
    let s = 'line';
    if (state === 'play')
      s = tc
        ? por || MODE === 'lav'
          ? 'lm'
          : MODE === 'fut'
            ? 'tl'
            : 'tm'
        : { fps: 'tl', fut: 'tl', lav: 'bl', bus: 'bl' }[MODE];
    else if (state === 'pause' && lv === 2) s = 'dock';
    if (el.dataset.p !== s) {
      el.dataset.p = s;
      dl.innerHTML = '';
    }
    return s;
  }
  let sb = -1;
  const room = (v) => {
    if (v !== sb) {
      sb = v;
      document.documentElement.style.setProperty('--sb', v + 'px');
    }
  };
  function render() {
    const s = spot(),
      c = calc(),
      x = GX.stat(),
      m = performance.memory;
    let r;
    if (!c) r = [['FPS', 'medindo…']];
    else if (s === 'dock') r = rows();
    else {
      r = [['FPS', Math.round(c.now) + (lv === 2 ? ' (quedas ' + Math.round(c.low) + ')' : '')]];
      if (lv === 2) {
        r.push(['Processador', num(c.js) + ' ms'], ['Placa', x.gpuMs ? num(x.gpuMs) + ' ms' : NI]);
        if (s === 'line') r.push(['Modelo', card()]);
        else
          r.push(
            ['3D', x.w + ' × ' + x.h],
            ['Memória', m ? mb(m.usedJSHeapSize) : NI],
            ['Limite', limit(c, x.gpuMs).replace('nada, está ', '').replace('navegador ou ', '')],
          );
      }
    }
    if (dl.childElementCount !== r.length) {
      dl.innerHTML = '';
      for (const _ of r) {
        const d = document.createElement('div');
        d.append(document.createElement('dt'), document.createElement('dd'));
        dl.append(d);
      }
    }
    r.forEach(([a, b], k) => {
      const d = dl.children[k],
        p = d.firstChild,
        q = d.lastChild;
      b = String(b);
      if (p.textContent !== a) p.textContent = a;
      if (q.textContent !== b) q.textContent = b;
    });
    if (c) dl.firstChild.lastChild.className = c.now < info.hz * 0.6 ? 'bad' : 'good';
    if (lv === 2 && s !== 'line') spark();
    room(s === 'line' || s === 'dock' ? el.offsetHeight : 0);
  }
  function set(v) {
    lv = v;
    try {
      localStorage.setItem('stats-nivel', v);
    } catch (e) {}
    el.className = 'n' + lv;
    dl.innerHTML = '';
    if (lv === 2) deep();
    GX.timer(lv === 2);
    label();
    due = 0;
    el.dataset.p = '';
    if (lv) render();
    else room(0);
  }
  const label = () =>
    document
      .querySelectorAll('[data-stats]')
      .forEach((b) => (b.textContent = 'Stats: ' + ['desligado', 'só FPS', 'completo'][lv]));
  document.querySelectorAll('[data-stats]').forEach((b) => (b.onclick = () => set((lv + 1) % 3)));
  function report() {
    return (
      'Jogos de sofá, ' +
      (state === 'pause' ? 'pausado em ' : '') +
      MODE +
      ', ' +
      lobby.length +
      ' jogador(es)\n' +
      rows()
        .map((r) => r.join(': '))
        .join('\n') +
      '\nPlaca (texto bruto): ' +
      (GX.gpuName || NI) +
      '\nControles: ' +
      (pads()
        .filter(Boolean)
        .map((p) => p.id + ' [' + (p.mapping || 'sem mapa') + ']')
        .join(' | ') || 'nenhum')
    );
  }
  cp.onclick = async () => {
    const t = report(),
      ok = (v) => {
        cp.textContent = v;
        setTimeout(() => (cp.textContent = 'Copiar dados'), 1800);
      };
    try {
      await navigator.clipboard.writeText(t);
      ok('Copiado');
    } catch (e) {
      const a = document.createElement('textarea');
      a.value = t;
      a.style.cssText = 'position:fixed;opacity:0';
      document.body.append(a);
      a.select();
      let d = false;
      try {
        d = document.execCommand('copy');
      } catch (_) {}
      a.remove();
      ok(d ? 'Copiado' : 'Não deu para copiar');
    }
  };
  return {
    set,
    report,
    rows,
    get level() {
      return lv;
    },
    boot() {
      set(lv);
    },
    start() {
      t0 = performance.now();
    },
    end(now) {
      const d = now - last;
      last = now;
      if (d > 0 && d < 400) {
        ft[i] = d;
        js[i] = performance.now() - t0;
        i = (i + 1) % N;
        n = Math.min(N, n + 1);
      }
      if (lv && (now >= due || state !== ls)) {
        due = now + 500;
        ls = state;
        render();
      }
    },
  };
})();
