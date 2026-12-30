# Mímica & Desenho

Jogo de anime em tempo real com mímica, desenho, impostor e perguntas de sim ou não. Dá para jogar com seis participantes e um anfitrião ou com quatro pessoas, incluindo quem abriu a sala.

![Mímica e Desenho](hospedagem/convite.png)

## Jogar no computador

Use Node.js 24 e npm. Na raiz do projeto, execute

```sh
npm ci --omit=optional
npm run local
```

Abra [localhost na porta 8340](http://localhost:8340) e clique em **Criar sala**. A primeira execução local gera uma senha em `dados/chave.txt`. Guarde esse arquivo em sigilo. Para jogar pela internet com um endereço fixo, veja o [guia de hospedagem](hospedagem/LEIA-ME.md).

No Windows, o modo com link temporário usa `npm ci` com as dependências opcionais e o arquivo `JOGAR.bat`.

## Cartas e regras

Esta edição inclui os retratos e as 14 cartas de reação. As listas de obras e as notas de cada participante foram substituídas por uma seleção de demonstração com pesos iguais. O [manual](LEIA-ME.md) explica como usar listas próprias, ajustar a partida e controlar o painel.

## Materiais do jogo

- [Vídeo das reações e da partida](video-reacoes.mp4)
- [Reações originais](reacoes/), [versões reduzidas](reacoes-40/) e [pacote com as 14 imagens](cartas-reacoes-14.zip)
- [Coletânea interativa](coletanea.html) e [catálogo de 154 animes](animes.json)

Abra `coletanea.html` no navegador para filtrar os títulos e copiar os cortes. Os cinco perfis da coletânea têm históricos fictícios. As escolhas ficam no navegador e não alteram o baralho do jogo.

## Testar

Rode `npm run teste` para conferir as regras, o modo automático, os convites e a recuperação da sala no servidor local. Deixe `TESTE_URL` sem valor para manter os testes isolados. Os testes remotos criam salas novas.

- [jogo.mjs](jogo.mjs) contém as regras e as informações que cada jogador pode ver.
- [servidor.mjs](servidor.mjs) serve o jogo em Node.js e gerencia os WebSockets.
- [site/](site/) reúne a interface, o quadro de desenho e as artes.
- [hospedagem/](hospedagem/) contém a adaptação para Cloudflare Workers e Durable Objects com configuração de exemplo.

Não publique senhas, convites de salas ativas, partidas salvas ou dados pessoais de listas.
