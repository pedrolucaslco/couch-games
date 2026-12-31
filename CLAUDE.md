# Guia do projeto

Hub de party games de sofá, em português do Brasil. Objetivos: 1 a 8 pessoas, vários gamepads mais teclado e toque, celular, iPad e PC, leve o bastante para aparelho modesto.

## Arquivos

Scripts comuns, em escopo global e **nesta ordem** no `index.html`:

| Arquivo | Global | Papel |
|---|---|---|
| `gl.js` | `GX` | Desenho 3D em WebGL2: fase numa malha única, objetos móveis como caixas e cilindros instanciados, texturas calculadas no shader |
| `game.js` | vários | Som, entrada, menus, hub, laço principal e o jogo de tiro (`fps`) |
| `futebol.js` | `FT` | Futebol (`fut`) |
| `lavanderia.js` | `LV` | Lavanderia (`lav`) |
| `onibus.js` | `BS` | Ônibus (`bus`) |
| `volante.js` | `CR` | Todos no Volante (`car`) |
| `corrida.js` | `PT` | Pé na Tábua, corrida (`run`) |
| `stats.js` | `ST` | Painel de desempenho: desligado, só FPS, completo |
| `app.js` | nenhum | PWA: registra o `sw.js`, botão e janela "Instalar app" |

HUD em canvas 2D por cima do WebGL. Menus em HTML. O CSS fica todo no `index.html`.

## Conceitos

- **Estados** (`state`): `hub`, `lobby`, `play`, `pause`, `res`. O jogo atual é `MODE`, e as pessoas ficam em `lobby`.
- **Entrada**: `read(dev)` devolve os comandos de um dispositivo: `kb1`, `kb2`, `gp0`…, `t1` a `t4`. `padMap` trata controles fora do padrão.
- **Interface dos jogos** (`EXT`), usada por todos menos o `fps`: `tick(dt)`, `draw()`, `begin(fase)`, `retry()`, `next()`, `demo(fase)`, `scene(ret)`, `view(w,h)`, `hum`, `S` (estado). Jogos com estrelas também têm `best` e `locked(fase)`.
- **Resolução adaptativa** no `frame()`: baixa quando pesa e desfaz se duas reduções não ajudarem.
- **Salvos** no `localStorage`, sempre com `try/catch`: `lavanderia-estrelas`, `onibus-estrelas`, `volante-estrelas`, `corrida-estrelas`, `stats-nivel`.

## Adicionar um jogo

1. Criar o arquivo com a interface acima e carregá-lo no `index.html` antes de `stats.js`.
2. Em `game.js`: registrar em `GAMES` (cartão do hub), `FASES` e `EXT`, e em `prog()` se tiver estrelas.
3. Ajustar `mode()` (título e instruções) e `slots()` (opções próprias). Em `openGame()`, incluir o `view(0)` do jogo novo.
4. Conferir a entrada por toque e o ramo de fim de partida em `tests/menus.mjs`, e incluir o jogo nas listas desse teste.

## Convenções

- Sem imagens no jogo, bibliotecas ou build. As exceções são os ícones do app em `icones/` (os PNG saem de `icone.svg`). Única busca externa: fontes do Google, com alternativa do sistema.
- Arquivo novo que o jogo carrega precisa entrar em `ARQUIVOS` no `sw.js`, senão falta quando não há internet.
- Textos curtos em pt-BR. O jogador nunca deve depender só de cor: usar também ícone ou nome.
- Todo menu precisa funcionar só com o controle. `npm run test:menus` confere em 5 tamanhos de tela.
- Toda ação nova precisa mostrar o botão do controle: nos menus, `data-gp` no botão HTML; no jogo, a `legend()` de `game.js` (só para quem joga de controle).
- Nada de criar objetos à toa dentro de `tick` e `draw`.
- Formatação com Prettier (`.prettierrc`): rodar `npm run format` antes de cada commit.

## Testes

`tests/base.mjs` abre o jogo no Chromium com vídeo por software, então o FPS dali não representa aparelho real. Ganchos: `window.__test` não pausa ao perder o foco, `__q` fixa a resolução inicial e `__pads` simula controles.

Rodar `npm test` depois de qualquer mudança e `npm run simular` ao mexer em dificuldade.

## Decisões de jogo

- Futebol: só dá para trocar para bonecos livres, nunca goleiro nem o de outra pessoa. Quando um bot do time fica com a bola, a troca é automática: assume quem passou ou a pessoa mais perto.
- Lavanderia: os clientes trazem as roupas; perto de um objeto aparece o nome dele; os ícones do pedido são os mesmos das estações.
- Volante: um carro e uma tela só. Cada função tem um dono (`SPLIT`, de 1 a 8 pessoas) e elas passam para o lado a cada fase. Até 6, a ré fica no freio. Toda fase precisa ser terminável pelo piloto automático (`npm test`).
- Corrida: a pista é uma linha (distância e posição lateral); as curvas só entortam o desenho e empurram o carro. Cada pessoa pega os próprios itens.
- FPS: barra de itens no HUD e dano flutuante em cada tiro.

## Ainda não verificado

- Nenhum teste em aparelho real: iPhone, iPad, Android, controles físicos.
- TV Samsung com Tizen: depende do modelo e do ano.

## Ideias em aberto

- Celular como controle: exige hospedagem própria e um servidor de sinalização (WebRTC ou WebSocket).
- Ônibus: fases Praia, Chuva e Noite de festa.
- Lavanderia: pedidos com etapas variadas.
- Ranking geral somando os jogos, hoje cada partida tem o seu.
