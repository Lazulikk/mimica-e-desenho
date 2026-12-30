# Mímica & Desenho na internet

A configuração deste repositório é um exemplo. Escolha um nome próprio para o Worker em `wrangler.jsonc` e substitua `https://jogo.example.org` em `vars.CARTAS_URL` pela origem HTTPS da sua instalação. Ajuste também os endereços exibidos por `senha.cmd` e `publicar.cmd`. Para usar a ponte opcional do Sites, defina o seu projeto em `sites/.openai/hosting.json` e o endereço do Worker em `sites/worker/index.js`.

No Windows, execute `npm ci` na pasta hospedagem e use `.\node_modules\.bin\wrangler.cmd login` para conectar sua conta. A partir da raiz, execute `.\hospedagem\publicar.cmd`. O servidor precisa do segredo descrito abaixo para abrir a sala.

## Primeiro acesso e troca de senha

1. Abra `hospedagem\senha.cmd` no Windows. Escolha uma senha exclusiva e longa, de preferência 20 ou mais caracteres ASCII sem espaços. Digite no campo oculto do Wrangler e confirme. O comando envia o valor para o segredo `CARTAS_CHAVE` na Cloudflare. Se o login do Wrangler tiver expirado, na pasta hospedagem execute `.\node_modules\.bin\wrangler.cmd login`.
2. Também dá para usar as configurações do Worker. Entre em Workers & Pages, abra o seu Worker e procure **Settings → Variables and Secrets**. Substitua `CARTAS_CHAVE` como **Secret** e publique. Mantenha o tipo secreto.
3. No site, clique em **Criar sala**. Digite a mesma senha. Se uma sala anterior aparecer, escolha **Criar outra sala**. Clique em **Copiar convite**. Envie somente esse convite aos amigos. Acrescente `/tela` ao convite para assistir. O painel fica em `/host` e a troca de imagens em `/arte`.
4. A senha nova invalida as sessões antigas e provoca uma nova publicação. Entre pela página inicial. O navegador guarda a sessão por até 30 dias em cookie HttpOnly. Em computador compartilhado, limpe os dados do site ao sair.

Ao trocar apenas a senha na Cloudflare, uma sala ainda ativa pode continuar usando a configuração antiga por até cinco minutos. Para aplicar a nova configuração imediatamente, execute `publicar.cmd` com a versão atual do jogo. [Política de atualização da Cloudflare](https://developers.cloudflare.com/durable-objects/deployments/durable-objects-code-updates/).

Não divulgue o convite fora do grupo. Quem o possui pode escolher um dos perfis, inclusive assumir um já ocupado com a confirmação prevista no jogo. Não há autenticação individual. O noindex pede aos mecanismos de busca que ignorem o endereço, sem impedir acesso por link.

## Atualizar

Copie o novo pacote sobre a pasta do jogo preservando `hospedagem\`. Na pasta que contém `servidor.mjs`, rode no PowerShell

```powershell
.\hospedagem\publicar.cmd
```

O comando instala as ferramentas locais se necessário, monta apenas os arquivos públicos e o Worker, valida o pacote e publica mantendo os segredos. O endereço do ChatGPT Sites permanece o mesmo. A pasta `sites` contém a ponte já instalada no Sites e só precisa de nova publicação se o endereço do Worker mudar. Não publique `dados/chave.txt`, `partida.json`, `.wrangler`, `node_modules` ou a pasta inteira do jogo como arquivos públicos.

A sala usa um único Durable Object com SQLite. Na atualização, as conexões podem cair por alguns segundos e os clientes tentam voltar. A rodada cronometrada retorna pausada. Os comandos e o fim de um traço são gravados imediatamente. Durante um traço, os pontos são salvos em intervalos de até 0,5 s. Durante o cronômetro, o tempo restante é salvo a cada 5 s. Uma interrupção abrupta pode voltar até o último salvamento. Os históricos de desfazer e refazer não fazem parte do estado restaurado.

As imagens enviadas em `/arte` têm prioridade sobre os arquivos do pacote. Novas imagens do pacote são usadas quando não existe substituição. A capa do convite em `convite.png` é fixa. Para recompô-la com as imagens locais originais, rode `node convite.mjs` dentro de hospedagem com o Chrome instalado e publique de novo.

Mantenha compatíveis os identificadores de jogadores, cartas e o formato de partida de `jogo.mjs`. Se mudar os pontos de integração do servidor ou do cliente, revise os trechos em `build.mjs`. Ele para ao não encontrar os trechos esperados. Se o jogo novo recusar a partida salva, restaure a versão anterior em **Deployments** no painel do Worker.

## O que fica separado

- `build.mjs` extrai os comandos do anfitrião, o catálogo e perfis do servidor. Importa o próprio `jogo.mjs`. Em uma cópia de `site/rede.js` altera a persistência da senha para `chave = '@session'`, remove a leitura da senha pela URL e inclui `resume.js` para reconexão. Na cópia de `site/app.js` substitui `'/arte#' + chave` por `'/arte'`. Nenhuma tela ou regra foi reescrita. Para ver cada substituição, consulte os blocos `change(...)` do script.
- `worker.mjs` implementa as rotas, WebSocket e a entrega de cada visão com `partida.visao(p.role,p.id)`. Metadados do Discord e noindex entram na resposta HTML. Cada conexão recebe sinal a cada 20 segundos. A aba também reconecta após perda de rede ou suspensão.
- `auth.mjs` controla o cookie e as falhas da API e do WebSocket. Depois de oito erros em um minuto, o servidor atrasa respostas erradas da API e fecha tentativas erradas de painel pelo socket. Uma chave correta continua sendo aceita.
- `storage.mjs` persiste a sala, as imagens e os identificadores de reconexão. As cartas, os comandos e o estado completo ficam no servidor.
- `local.mjs` e `browser.mjs` validam a integração com credenciais descartáveis. Na pasta hospedagem, depois de instalar com `npm ci`, rode `node build.mjs`, `node local.mjs`, `node local.mjs --quatro` (modo automático de quatro, com o anfitrião jogando) e `node local.mjs --browser`. `PRESSA=0.03` acelera os robôs. Na raiz, `npm ci --omit=optional` e `npm run teste` conferem o pacote original. O teste de salas e os robôs contra uma URL real criam salas e substituem partidas, então só rode antes de jogar.

## Custo e desligamento

Cloudflare Workers Free com Durable Objects SQLite. US$ 0 dentro [das cotas gratuitas](https://developers.cloudflare.com/durable-objects/platform/pricing/). Exceder uma cota pode interromper o jogo. Nenhum plano pago foi contratado. Uma sala ativa por duas horas equivale a cerca de 900 GB-s com 128 MB, abaixo dos 13.000 GB-s diários de duração. Há também cotas de requisições e gravações.

Para encerrar a rodada, use o painel do jogo. Para invalidar um convite, crie outra sala. Para tirar o site do ar sem apagar os dados, restrinja o acesso do projeto **Mímica & Desenho** no Sites a você e desative a rota pública **workers.dev** em **Settings → Domains & Routes** do Worker. Para reabrir, reative os dois. Excluir o Worker pode apagar a partida e as artes. Guarde seus originais antes de excluir.
