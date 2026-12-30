# Mímica & Desenho

Jogo de anime para 6 pessoas e um anfitrião, ou para 4 com o anfitrião jogando: mímica e desenho em duplas, e no fim o "Impostor" e o "Sim ou não", cada um por si. Cada amigo entra no próprio perfil pelo link.

## Jogar

1. Abra o `JOGAR.bat`. A tela inicial abre sozinha no navegador. Clique em "Criar sala".
2. Copie o convite e mande para os amigos. O link vale enquanto a janela preta estiver aberta, ou até você criar outra sala.
3. Cada um abre o link e clica no próprio perfil: a carta da pessoa vira na sua tela. Quem só vai olhar usa "Só quero assistir".
4. Escolha "6 jogadores" (você comanda e julga) ou "4 jogadores" (você joga também). Clique em "Montar a partida", ajuste o tempo e a ordem dos jogos se quiser e clique em "Sortear as duplas".

Só o anfitrião cria a sala: o `JOGAR.bat` já entra com a sua senha, que fica guardada neste navegador. Em outro navegador ela é pedida; está em `dados/chave.txt`. Se já houver uma partida, a tela inicial oferece "Voltar para a sala".

Se a janela fechar no meio, abra de novo: a partida volta pausada de onde parou (até 6 horas depois).

## Modo de 4 jogadores

O Minpskk joga pelo próprio painel, como qualquer um: não vê carta, dupla futura nem quem é o impostor. A partida anda sozinha.

- Começa com Bolo, Ryusukr e G4StoN marcados. Na sala de espera, clicar num perfil põe ou tira a pessoa. A partida abre com 4 ou 6 pessoas, contando o anfitrião.
- São 2 duplas, e em três sorteios ninguém repete dupla. O impostor continua com 4 rodadas, e no sim ou não cada um vai ao centro uma vez.
- Cada etapa tem uma contagem no topo e segue sozinha quando ela acaba. Quem está no centro começa a própria vez em "Estou pronto, valendo!" ou "Começar a desenhar".
- Na mímica a dupla fala e também escreve o anime na caixa: o jogo confere. Se a pessoa falou certo e não escreveu, quem faz a mímica clica em "Falou certo". "Pular" também fica com quem está no centro.
- O anfitrião tem três botões no topo: pausar para todo mundo, adiantar a etapa e encerrar a partida. No ranking dá para acertar 1 ponto para mais ou para menos. A Mesa do anfitrião e o Desfazer ficam só no modo de 6, porque mostram as respostas.
- Se a pessoa não escolher os animes do desenho ou o personagem a tempo, o jogo escolhe. Pergunta que ninguém responde passa a vez sem gastar pergunta.

Os tempos de cada etapa ficam em `PASSO`, no começo de `jogo.mjs`, e os três amigos que já vêm marcados em `quarteto`, no `jogadores.json`.

## Como funciona

A partida tem seis blocos: mímica, desenho, mímica, desenho, impostor e sim ou não. Nos blocos de dupla são duas partidas, uma com cada um da dupla no centro, e as duplas são sorteadas de novo antes de cada um. Em quatro sorteios ninguém repete dupla.

### Mímica

- A cada vez, uma roleta sorteia quem da dupla vai ao centro. Na segunda partida do bloco vai quem ainda não foi.
- São 90 segundos para 3 animes. O primeiro acerto vale 1 ponto, o segundo 2 e o terceiro 3. Conta o número de acertos: pular uma carta não faz a próxima valer mais.
- Só o anfitrião e quem está no centro veem a carta. A dupla responde falando, e o anfitrião julga: "Acertou" dá os pontos, "Não é essa" avisa todo mundo e o tempo continua.

### Desenho

- Quem está no centro vê 6 animes e escolhe 2, na ordem que quiser: o primeiro acerto vale 1 ponto e o segundo vale 2. O anfitrião vê a mesma mão e também pode escolher. O "Valendo!" só libera com os dois escolhidos.
- Um desenha e o outro escreve a resposta numa caixa. Ela completa o nome de todos os animes do jogo, em inglês e em japonês, e também entende apelido ("AoT"), escrita japonesa e erro de digitação. Enter manda.
- O jogo confere sozinho: acertou, os dois ganham e a próxima carta abre. Errar não custa nada, e todo mundo vê os palpites.
- São 120 segundos para os dois desenhos. Se o anfitrião trocar quem está no centro antes do valendo, saem 6 cartas novas, porque a pessoa anterior já tinha visto aquelas.

Nos dois jogos as cartas são obras que as duas pessoas da dupla viram, e as duas ganham os pontos. Empate no ranking se decide por número de acertos.

### Impostor

- Os grupos se desfazem. São 4 rodadas, e em cada uma o jogo sorteia um impostor e um anime que os seis conhecem.
- Cinco pessoas recebem a carta do anime. O impostor recebe o Coringa, com uma dica só: um gênero bem amplo, como "ação". Em Regras dá para tirar a dica ou mostrar até três gêneros.
- Cada um diz uma palavra sobre o anime, em duas voltas, numa ordem sorteada. A pessoa fala no Discord e clica em "Já falei"; escrever a palavra é opcional e deixa ela na tela de todos. O anfitrião também pode passar a vez.
- Depois todos votam ao mesmo tempo, cada um na própria tela. Aparece quem já votou, mas não em quem. Dá para mudar o voto até o anfitrião revelar.
- Voto certo ganha 2 pontos, mesmo se o impostor escapar. O impostor é pego se tiver mais votos do que qualquer outra pessoa; empate salva. Escapando, ganha 3.
- O impostor pego tem uma última chance: escrever (ou falar) o nome do anime para ganhar 2.
- O sorteio do impostor é puro: os seis têm a mesma chance em toda rodada, e a mesma pessoa pode sair duas vezes seguidas.

### Sim ou não

- A roleta sorteia uma pessoa por rodada, e cada um vai ao centro uma vez.
- Quem está no centro escolhe 1 entre 6 personagens, de 6 animes diferentes que essa pessoa viu. A escolha fica entre ela e o anfitrião.
- Os outros perguntam, um de cada vez. A pessoa do centro responde Sim ou Não e passa para a próxima. Escrever a pergunta é opcional.
- O sorteio dá preferência a personagens que todos conhecem, e conta mais o que quem tem lista curta já viu.
- Quem acha que sabe escreve o nome do personagem ou o do anime na caixa e dá Enter, na vez de qualquer pessoa. Cada um tem um palpite por resposta: errou, tenta de novo depois da próxima.
- O primeiro a acertar ganha 3 pontos e quem está no centro ganha 3. A rodada continua, sem mostrar quem é, e cada um dos outros que acertar ganha 1. Quem já descobriu não pergunta mais.
- São no máximo 12 perguntas. Depois da última, cada um ainda tem um palpite, e o personagem aparece. Se ninguém descobriu, ninguém pontua.

O baralho mostra o jogo: cartas vermelhas são mímica, pretas são desenho, o ás roxo é o personagem do sim ou não e o anime do impostor, e o Coringa é o impostor.

## Botões do anfitrião

| Botão do anfitrião | Tecla | O que faz |
|---|---|---|
| Acertou (mímica) | Enter | Dá os pontos e manda a próxima carta |
| Não é essa (mímica) | N | Avisa todo mundo que a resposta está errada. A carta e o tempo continuam |
| Dar o acerto (desenho), Acertou (sim ou não) | | Para quando a pessoa falou em vez de escrever. O normal é o jogo conferir |
| Pular | P | Descarta a carta e manda a próxima |
| Passar a vez | | Encerra a vez do grupo |
| Sim e Não | S e N | Responde no lugar de quem está no centro. Clicar no outro corrige |
| Passar para o próximo | Espaço | No sim ou não, chama a próxima pergunta |
| Outro anime, Sortear outra vez | | Sorteia de novo antes de distribuir as cartas do impostor |
| Distribuir as cartas, Já falou, Revelar | Espaço | Faz a rodada do impostor andar. Com voto faltando, o Espaço não revela: só o clique |
| Ir para a votação | | Encurta as palavras e abre os votos |
| Acertou e Errou (impostor) | | Para quando o impostor pego fala o nome em voz alta |
| Dica | | Mostra a todos o ano e os gêneros do anime |
| Pausar | Espaço | Para o relógio |
| Desfazer | | Volta a última ação, até 60 vezes |
| Mesa do anfitrião | M | Abre a gaveta que muda qualquer coisa |

### Mesa do anfitrião

| Aba | O que muda |
|---|---|
| Agora | Quem está no centro e quem adivinha, o tempo, as cartas (sorteia outra ou busca pelo nome), quanto a carta vale, acertos que já saíram, as perguntas do sim ou não, quem descobriu e em que ordem. No impostor: quem é, o anime, a vez de falar, as palavras, o voto de cada um e o último chute |
| Pontos | O total de cada pessoa e de cada grupo, e quem está em qual grupo |
| Roteiro | Pula para qualquer vez da partida, põe, tira e muda a ordem dos jogos, termina ou zera |
| Regras | Tempos, animes por vez, quantos o centro escolhe no desenho, partidas por bloco, rodadas, voltas e dica do impostor, limite de perguntas e prêmios |

Na tela das duplas, clicar em duas pessoas de grupos diferentes troca as duas de lugar.

## Visual

Tudo é pixel art, menos as cartas dos animes, que são lisas e em alta definição. O tamanho do pixel é o `--px` no começo de `site/estilo.css`. O quadro de desenho tem 300x200 pixels (constante `E` em `site/desenho.js`).

## Imagens do GPT

O pedido pronto está em `PROMPT_GPT.md`. No painel do anfitrião, o ícone de imagem abre a página onde cada peça tem um lugar: arraste a imagem e ela entra no jogo na hora. A página acerta a grade de pixels de cada uma (as do GPT costumam vir tortas) e deixa as cartas lisas. Dá para salvar o arquivo direto em `site/arte/` com o nome da peça (`verso.png`, `p-zero.png`...), mas aí a grade não é acertada. Peça sem imagem usa o visual provisório.

O impostor também tem duas peças opcionais: `ceu-lua` (hoje é o céu da noite recolorido) e `frente-impostor` (o Coringa, hoje desenhado pelo próprio site). O pedido está em `PROMPT_GPT_IMPOSTOR.md`.

O sim ou não usa duas peças novas, `ceu-misterio` e `frente-simnao`. As que estão no jogo são versões recoloridas do céu da noite e da carta de mímica. Para trocar por imagens feitas para ele, o pedido está em `PROMPT_GPT_SIM_OU_NAO.md`.

### Reações

Cada pessoa tem duas cartas de reação, `r-<id>-acerto.png` e `r-<id>-erro.png`. Quando alguém acerta ou erra, o rosto dela muda em toda a tela por alguns segundos, e a carta aparece no meio ou pelo canto (pelo canto para quem está jogando, para não tampar nada). Para trocar uma imagem, use a página de imagens, grupo "Reações". O pedido está em `PROMPT_GPT_REACOES.md`.

As falas ficam em `FALAS` e o que voa em volta da carta em `BICHOS`, os dois em `site/reacoes.js`. O movimento de cada carta está no bloco "reações" de `site/estilo.css`, e os sons, em `site/sons.js` (`r-<id>-acerto`, `r-<id>-erro`).

## Mudar jogadores e listas

Os perfis ficam em `jogadores.json`. Para ligar a lista de alguém, troque `"lista": null` por:

    "lista": { "site": "mal", "usuario": "NomeNoMAL" }

Use `"anilist"` para quem usa o AniList, e troque também o `nome` para o nome do perfil. Quem não tem lista pode usar a de um amigo de gosto parecido: `"lista": { "como": "ryusukr" }`. Depois rode `npm run listas`, que baixa tudo e refaz as cartas e os personagens. Para tirar um anime do jogo, ponha o número dele no MAL em `cortes`.

## Testar sozinho

Abra o `TESTAR.bat` e crie a sala: os seis perfis se enchem de robôs, um por um, que desenham, falam, votam, perguntam e escrevem palpites. Eles acertam porque espiam a carta pelo painel; gente de verdade não recebe isso. Entre no perfil que quiser, inclusive pelo celular ("Entrar neste aparelho"): o robô dali sai e volta quando você sair. O teste usa a porta 8341 e a pasta `dados/teste`, então não mexe na partida de verdade.

Para fazer você mesmo o papel de vários jogadores, abra o convite uma vez para cada, com `?eu=` no fim: `http://localhost:8341/sala/CODIGO?eu=zero` entra direto no perfil (os nomes são os `id` de `jogadores.json`).

Pelo terminal, com o jogo aberto, `npm run robos` põe seis jogadores de mentira. `npm run robos -- --quatro` põe os três do modo de 4, para você jogar com eles. Com `--tudo` no fim, a partida inteira roda sem ninguém. `npm run teste` confere as regras e a sala.

## Hospedar

O jogo é um servidor Node só, com a partida na memória e uma sala por vez. `npm ci --omit=optional` e `npm start` ligam ele aceitando conexões de fora.

| Variável | Para quê |
|---|---|
| `PORT` | Porta (8340 se não vier nada) |
| `CARTAS_URL` | Endereço público do site, usado no convite: `https://...` |
| `CARTAS_CHAVE` | Senha do anfitrião. Sem ela, o servidor sorteia uma e guarda em `dados/chave.txt` |
| `CARTAS_DADOS` | Pasta onde a partida é salva |
| `CARTAS_ARTE` | Pasta das imagens do GPT |

O comando `npm run pacote` monta um ZIP com o jogo. Para testar uma instância remota, configure `TESTE_URL` e `TESTE_CHAVE` no ambiente e rode `npm run teste:sala`. Esse teste substitui a sala ativa.

## Arquivos

| Arquivo | Para quê |
|---|---|
| `jogo.mjs` | Regras, sorteio das duplas e das cartas, pontos |
| `servidor.mjs` | Site, conexão dos jogadores, salvamento, link público |
| `listas.mjs` | Baixa as listas e monta `dados/cartas.json` |
| `personagens.mjs` | Baixa os personagens do impostor e do sim ou não para `dados/personagens.json` (`npm run personagens`) |
| `arte.mjs` | Peças do GPT e os textos dos prompts |
| `site/` | Telas, céu animado, efeitos e sons. `abertura.js` é a tela inicial e o convite, `escolha.js` a escolha de perfil, `automatico.js` o modo de 4 (contagem, pausa, quem joga), `golpes.js` e `festa.js` os efeitos de acerto e erro, `reacoes.js` as cartas de reação, `humor.js` a troca de rosto nos retratos, `impostor.js` o impostor, `simnao.js` o sim ou não, `mesa.js` a mesa do anfitrião, `palpite.js` a caixa de resposta e `busca.js` como ela acha os nomes |
