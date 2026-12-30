Você vai pôr no ar um jogo que já está pronto. O arquivo cartas-anime.zip, em anexo, tem o código inteiro. Eu quero abrir um endereço fixo, clicar em "Criar sala", mandar o link para 6 amigos e jogar pelo Discord, sem deixar nada aberto no meu PC.

É um site particular, só para 7 pessoas: eu (o anfitrião) e 6 jogadores. A gente joga uma sala por vez, por umas 2 horas.

As telas, as regras e os desenhos estão prontos e aprovados. Não redesenhe, não reescreva e não troque textos. O seu trabalho é a hospedagem e fazer o convite funcionar pela internet.

## O que tem no pacote

- Servidor Node 24 em ES modules, sem etapa de build: `npm ci --omit=optional` e depois `npm start`.
- `servidor.mjs`: entrega o site, guarda a partida e conversa com cada navegador por WebSocket.
- `jogo.mjs`: as regras. Não usa rede, disco nem nada do Node. O estado inteiro da partida é um objeto JSON (`partida.e`), e `new Partida({ ..., salvo })` continua de onde parou.
- `site/`: páginas em Preact, já prontas para o navegador. As capas dos animes vêm de `s4.anilist.co`.
- `testes/`: os testes das regras e da sala, e robôs que jogam uma partida inteira.
- `LEIA-ME.md`: como o jogo funciona.

Variáveis de ambiente que o servidor já entende:

- `PORT`: a porta.
- `CARTAS_URL`: o endereço público (`https://...`), usado para montar o link do convite.
- `CARTAS_CHAVE`: a senha do anfitrião.
- `CARTAS_DADOS`: a pasta onde a partida é salva (`partida.json`).
- `CARTAS_ARTE`: a pasta das imagens. O anfitrião troca imagens pela página `/arte`, então ela também precisa sobreviver a uma nova publicação.

## Como o convite funciona hoje

Já funciona no meu PC. Mantenha este contrato, porque as telas dependem dele:

- `/` é a tela inicial. "Criar sala" pede a senha do anfitrião na primeira vez e guarda no navegador.
- `GET /api/sala` e `POST /api/sala`, com a senha no cabeçalho `X-Chave`: o GET diz se já tem sala, o POST cria uma nova. Os dois respondem `{ aberta, andando, convite: { url, local } }`. Senha errada: 403.
- `/sala/CODIGO` é o link do convite. A pessoa escolhe o perfil e entra. `/sala/CODIGO/tela` é só para assistir. `/host` é o meu painel.
- WebSocket em `/ws?sala=CODIGO`. A primeira mensagem é `{ t: "oi", ... }`. Código errado ou antigo recebe `{ t: "fechada" }`, e a página mostra "Este convite não vale mais".
- Criar outra sala muda o código, zera a partida e tira quem estava na antiga.

## O que você precisa fazer

1. **Escolher a hospedagem.** As condições: HTTPS, WebSocket, todas as pessoas da sala falando com o mesmo processo (a partida fica na memória) e um lugar para salvar a partida. Não pode dormir no meio do jogo. Função que liga e desliga a cada pedido não serve, e trocar o WebSocket por consultas repetidas também não, porque o desenho aparece ao vivo.
   - Se for usar o ChatGPT Sites, confirme antes que ele mantém as 7 conexões da mesma sala juntas e o estado vivo por 2 horas. Se não garantir, diga isso com clareza e use uma hospedagem de Node comum, com uma única instância.
   - Se a plataforma não rodar Node, use `jogo.mjs` como está e adapte só o que o `servidor.mjs` faz, com um objeto único por sala guardando o estado.
   - Antes de criar conta ou serviço pago, me diga o custo por mês e espere o meu OK.
2. **Fazer a adaptação em arquivos separados.** Eu continuo mudando o jogo aqui, com outra IA. Versões novas de `site/`, `jogo.mjs`, `servidor.mjs` e `dados/` precisam entrar só copiando por cima. Se precisar mudar um desses arquivos, mude o mínimo e me mostre o trecho.
3. **Cuidar da senha.** Ela fica só na configuração secreta da hospedagem, nunca no código. Limite as tentativas erradas, tanto em `/api/` quanto no WebSocket, sem travar quem acerta. Me peça para escolher a senha e gravar eu mesmo; não quero ela escrita na conversa.
4. **Guardar a partida.** Se o servidor reiniciar ou eu publicar uma versão nova no meio do jogo, a sala, o link e a partida continuam (o jogo volta pausado).
5. **Aguentar a volta das pessoas.** Celular que apaga a tela, troca de Wi-Fi para 4G e página recarregada voltam sozinhos para o mesmo perfil. A página já tenta reconectar: confira se a hospedagem não derruba conexão parada (o servidor manda um sinal a cada 20 segundos).
6. **Deixar o convite bonito no Discord.** O link precisa mostrar o nome "Mímica & Desenho", a frase "Minpskk chamou você para jogar" e uma imagem feita com as que já estão em `site/arte/`. Use endereço completo na imagem. Não mostre nada da partida ali.
7. **Manter particular.** Fora do Google (`noindex`) e sem lista de salas. Abre sem login para quem tem o convite.

## O que não pode mudar

Só o servidor sabe as cartas. Cada navegador recebe apenas o que aquela pessoa pode ver: ninguém recebe a carta de outro, nem quem é o impostor antes da hora. Não mande o estado inteiro para os navegadores nem guarde segredo no lado do cliente.

O `cloudflared` e a opção `--link` só servem para jogar pelo meu PC. Na hospedagem eles não são usados.

## Como provar que ficou pronto

1. `npm run teste` passa inteiro na sua cópia.
2. `TESTE_URL=https://endereco TESTE_CHAVE=senha npm run teste:sala` passa contra o site no ar. Ele cria salas novas, então rode antes de a gente jogar.
3. `TESTE_URL=https://endereco CARTAS_CHAVE=senha PRESSA=0.1 npm run robos -- --tudo` joga uma partida inteira no site no ar e termina com "Erros: 0".
4. No site no ar, com 7 abas ou aparelhos: criar a sala, copiar o convite, entrar nos 6 perfis, desenhar (o traço aparece quase na hora para os outros), recarregar uma página no meio e reiniciar o servidor no meio.
5. Se não conseguir fazer algum desses testes, diga qual. Não marque como feito.

## O que eu quero receber no fim

- O endereço do site.
- Onde eu gravo e troco a senha.
- O passo a passo para publicar uma versão nova, de preferência um comando só.
- Quanto custa por mês e como desligar.
- A lista do que você mudou no código.

Comece lendo o `LEIA-ME.md` e o `servidor.mjs`. Depois me diga qual hospedagem você escolheu, por quê e quanto custa, antes de publicar.
