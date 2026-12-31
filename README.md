# Jogos de sofá

Hub de minigames para 1 a 8 pessoas na mesma tela, direto no navegador. Sem imagens, sem dependências e sem etapa de build: são arquivos `.js` comuns carregados pelo `index.html`.

| Jogo | Como é | Fases |
|---|---|---|
| Revolta dos Eletros | Tiro em primeira pessoa, tela dividida, cooperativo | 3 |
| Lavanderia Turbulenta | Pedidos contra o relógio, tela única, cooperativo | 6 |
| Linha Doida | Ônibus arcade, tela dividida, juntos ou em disputa | 3 |
| Futebol do Barulho | 4 contra 4 mais goleiros, juntos ou em times | 3 |
| Todos no Volante | Um carro só: cada pessoa cuida de um comando | 3 |
| Pé na Tábua | Corrida arcade em tela dividida, com itens | 3 |

## Rodar

```bash
npm start        # abre em http://localhost:3000
```

Qualquer servidor de arquivos estáticos também serve, como `python3 -m http.server 3000`.

Para jogar em outro aparelho, hospede com **HTTPS** (GitHub Pages, Netlify, Cloudflare Pages). Os navegadores podem não liberar os gamepads em endereço `http://` que não seja `localhost`.

## Instalar como aplicativo

O botão **Instalar app**, na tela inicial, mostra os passos para Android e iOS. Depois da primeira visita o jogo abre também sem internet. A instalação e o modo sem internet exigem HTTPS ou `localhost`.

## Controles

Até 8 pessoas, misturando gamepads, dois jogadores no teclado e até 4 por toque no mesmo aparelho. As teclas de cada jogo aparecem na tela de jogadores.

Nos menus: direcional escolhe, A confirma, B volta, LB e RB trocam a fase, Start pausa.

## Testes

```bash
npm install
npx playwright install chromium
npm test             # regras dos jogos e menus por controle
npm run simular      # partidas aceleradas, para calibrar a dificuldade
```

Para usar um Chrome já instalado: `CHROME_PATH=/usr/bin/google-chrome npm test`.

## Continuar o desenvolvimento

A arquitetura, as convenções e os próximos passos estão em [CLAUDE.md](CLAUDE.md).
