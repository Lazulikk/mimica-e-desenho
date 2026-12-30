// Servidor do jogo: entrega o site, guarda a partida e conversa com cada jogador por WebSocket.
//   node servidor.mjs          só neste PC (http://localhost:8340)
//   node servidor.mjs --link   também abre um link público temporário para os amigos
//   node servidor.mjs --rede   aceita aparelhos da mesma rede Wi-Fi
//   node servidor.mjs --robos  enche os seis perfis com robôs, para testar sozinho (TESTAR.bat)
import { createServer } from 'node:http';
import { request as pedir } from 'node:https';
import { lookup } from 'node:dns/promises';
import { readFile, writeFile, mkdir, rename, readdir, stat, unlink } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { dirname, extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { networkInterfaces } from 'node:os';
import { spawn } from 'node:child_process';
import { WebSocketServer } from 'ws';
import { Partida } from './jogo.mjs';
import { ESTILO, pecas, promptCompleto } from './arte.mjs';

const RAIZ = dirname(fileURLToPath(import.meta.url));
const DADOS = resolve(process.env.CARTAS_DADOS ?? join(RAIZ, 'dados'));
const ARTE = resolve(process.env.CARTAS_ARTE ?? join(RAIZ, 'site', 'arte'));
const PORTA = Number(process.env.PORT ?? 8340);
const args = new Set(process.argv.slice(2));
const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2',
};
const IMAGENS = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp' };

await Promise.all([mkdir(DADOS, { recursive: true }), mkdir(ARTE, { recursive: true })]);
const elenco = JSON.parse(await readFile(join(RAIZ, 'jogadores.json'), 'utf8'));
const cartas = JSON.parse(await readFile(join(RAIZ, 'dados', 'cartas.json'), 'utf8'));
const personagens = JSON.parse(await readFile(join(RAIZ, 'dados', 'personagens.json'), 'utf8'));
const arqPartida = join(DADOS, 'partida.json');
const arqChave = join(DADOS, 'chave.txt');
// A senha do anfitrião. Hospedado, ela vem de fora (CARTAS_CHAVE); neste PC, é sorteada e fica em dados/chave.txt.
const chave = process.env.CARTAS_CHAVE || (existsSync(arqChave) ? readFileSync(arqChave, 'utf8').trim() : randomBytes(12).toString('hex'));
if (!process.env.CARTAS_CHAVE) await writeFile(arqChave, chave);

// A sala: uma por vez. O código vai no link do convite, e criar outra sala faz o link antigo parar de valer.
const LETRAS_SALA = 'BCDFGHJKMNPQRSTVWXYZ23456789'; // sem vogais e sem letras parecidas: não forma palavra nem confunde
const novoCodigo = () => Array.from(randomBytes(7), (b) => LETRAS_SALA[b % LETRAS_SALA.length]).join('');
let sala = null;

let salvo = null;
try {
  const s = JSON.parse(await readFile(arqPartida, 'utf8'));
  if (Date.now() - s.quando < 6 * 3600e3) [salvo, sala] = [s.estado, s.sala ?? novoCodigo()];
} catch {}
const partida = new Partida({ jogadores: elenco.jogadores, anfitriao: elenco.anfitriao, quarteto: elenco.quarteto, cartas, personagens, salvo });
let linkPublico = null;
partida.ritmo = Number(process.env.CARTAS_RITMO) || 1; // os testes aceleram as esperas do modo automático
let linkAbrindo = false;
let linkFalhas = 0;
/** Endereço que os amigos abrem. Hospedado, é o do site (CARTAS_URL); neste PC, o do túnel. Sem nenhum dos dois, o convite só abre aqui. */
const endereco = () => process.env.CARTAS_URL?.replace(/\/+$/, '') || linkPublico;
const convite = () => ({ url: `${endereco() ?? `http://localhost:${PORTA}`}/sala/${sala}`, local: !endereco() });

// Quem é quem: cada aparelho guarda um segredo; o perfil fica com o último aparelho que entrou nele.
const dono = new Map(); // id do jogador -> segredo
const perfil = (j) => ({ id: j.id, nome: j.nome, personagem: j.personagem, obra: j.obra, cor: j.cor });
const PERFIS = { anfitriao: perfil(elenco.anfitriao), jogadores: elenco.jogadores.map((j) => ({ ...perfil(j), semLista: !j.lista, como: j.lista?.como })) };

// Imagens do GPT: o arquivo precisa ter o nome da peça (ex.: verso.webp). O que não existe fica com o visual provisório.
const PECAS = pecas(elenco);
const versao = async (pasta, f) => `?v=${Math.round((await stat(join(pasta, f))).mtimeMs)}`; // imagem trocada não fica presa no navegador
let arte = {};
async function leArte() {
  const nova = {};
  for (const f of await readdir(ARTE)) {
    const ext = extname(f).toLowerCase();
    const id = f.slice(0, -ext.length);
    if (!TIPOS[ext]?.startsWith('image/') || !PECAS.some((p) => p.id === id)) continue;
    nova[id] = `/arte/${f}${await versao(ARTE, f)}`;
  }
  arte = nova;
}
await leArte();
/** Muda quando o site muda: página aberta de antes se atualiza sozinha quando o jogo reabre. */
const SITE = Math.max(...await Promise.all((await readdir(join(RAIZ, 'site'))).filter((f) => /\.(js|css|html)$/.test(f)).map(async (f) => Math.round((await stat(join(RAIZ, 'site', f))).mtimeMs))));
const PROVISORIO = join(RAIZ, 'site', 'provisorio');
const provisorio = Object.fromEntries(await Promise.all((await readdir(PROVISORIO)).map(async (f) => [f.slice(0, -extname(f).length), `/provisorio/${f}${await versao(PROVISORIO, f)}`])));

/** Tudo que o anfitrião pode pôr na mesa pela busca. */
const viram = (c) => partida.ids.filter((id) => partida.viu(c, id));
const acervo = () => ({
  cartas: cartas.map((c) => ({ id: c.id, titulo: c.titulo, romaji: c.romaji, capa: c.capa, viram: viram(c) })),
  personagens: partida.personagens.map((p) => ({ ...partida.ficha(p.id), viram: viram(partida.porId.get(p.obra)) })),
});

/** Todos os nomes, para a caixa de resposta completar enquanto a pessoa escreve. Não diz nada sobre a carta da vez. */
const NOMES = JSON.stringify({
  animes: cartas.map((c) => [c.id, c.titulo, c.romaji, c.nomes ?? []]),
  personagens: partida.personagens.map((p) => [p.id, p.nome, partida.porId.get(p.obra).titulo, p.nomes ?? []]),
});

let filaDeGravar = Promise.resolve();
let gravando = null;
function guardarPartida() {
  gravando ??= setTimeout(() => {
    gravando = null;
    const txt = JSON.stringify({ quando: Date.now(), sala, estado: { ...partida.e, vez: partida.e.vez && { ...partida.e.vez, resta: partida.resta() } } });
    filaDeGravar = filaDeGravar.then(async () => {
      await writeFile(arqPartida + '.novo', txt);
      await rename(arqPartida + '.novo', arqPartida);
    }).catch((e) => console.error('Não consegui salvar a partida:', e.message));
  }, 800);
}

// ---------- HTTP ----------
const resumo = (x) => createHash('sha256').update(x).digest();
const chaveCerta = (c) => typeof c === 'string' && timingSafeEqual(resumo(c), resumo(chave));
const resumoDaSala = () => ({ aberta: !!sala, andando: !!sala && !['lobby', 'final'].includes(partida.e.fase), convite: sala && convite() });
/** Sala nova: partida zerada (as regras escolhidas ficam), link novo, e quem estava na antiga sai. */
function abreSala() {
  sala = novoCodigo();
  dono.clear();
  for (const ws of wss.clients) if (ws.papel !== 'host' && ws.sala) fechada(ws);
  partida.reiniciar();
}
const responde = (res, cod, corpo, tipo = 'application/json; charset=utf-8', cache = 'no-cache') => {
  res.writeHead(cod, { 'Content-Type': tipo, 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' });
  res.end(typeof corpo === 'string' || Buffer.isBuffer(corpo) ? corpo : JSON.stringify(corpo));
};
function corpo(req, limite) {
  return new Promise((ok, erro) => {
    const partes = [];
    let n = 0;
    req.on('data', (b) => {
      n += b.length;
      if (n > limite) {
        erro(new Error('grande'));
        req.destroy();
      } else partes.push(b);
    });
    req.on('end', () => ok(Buffer.concat(partes)));
    req.on('error', erro);
  });
}
const http = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    const p = decodeURIComponent(url.pathname);
    if (p.startsWith('/api/')) {
      if (!chaveCerta(req.headers['x-chave'])) return responde(res, 403, { erro: 'Só o anfitrião pode fazer isso.' });
      if (p === '/api/sala' && ['GET', 'POST'].includes(req.method)) {
        if (req.method === 'POST') abreSala();
        return responde(res, 200, resumoDaSala());
      }
      if (p === '/api/arte' && req.method === 'GET') {
        await leArte();
        transmitir();
        return responde(res, 200, { estilo: ESTILO, completo: promptCompleto(elenco), pecas: PECAS.map((x) => ({ ...x, url: arte[x.id] ?? null })) });
      }
      if (p === '/api/acervo' && req.method === 'GET') return responde(res, 200, acervo());
      const alvo = PECAS.find((x) => p === '/api/arte/' + x.id);
      if (alvo && req.method === 'POST') {
        const ext = IMAGENS[req.headers['content-type']];
        if (!ext) return responde(res, 415, { erro: 'Use PNG, JPG ou WebP.' });
        const b = await corpo(req, 15e6);
        await writeFile(join(ARTE, alvo.id + ext), b);
        // Um arquivo por peça: a versão nova substitui a antiga de outro formato.
        for (const e of ['.png', '.jpg', '.jpeg', '.webp']) if (e !== ext) await unlink(join(ARTE, alvo.id + e)).catch(() => {});
        await leArte();
        transmitir();
        return responde(res, 200, { url: arte[alvo.id] });
      }
      return responde(res, 404, { erro: 'Não existe.' });
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return responde(res, 405, 'Método não aceito', 'text/plain');
    if (p === '/nomes.json') return responde(res, 200, NOMES);
    let base = join(RAIZ, 'site');
    let rel = ['/', '/host', '/arte'].includes(p) || /^\/sala\/\w+(\/tela)?\/?$/.test(p) ? 'index.html' : p.slice(1);
    if (p.startsWith('/arte/')) [base, rel] = [ARTE, p.slice(6)];
    const arq = normalize(join(base, rel));
    const tipo = TIPOS[extname(arq).toLowerCase()];
    if (!arq.startsWith(base + sep) || !tipo || !existsSync(arq)) return responde(res, 404, 'Não encontrado', 'text/plain; charset=utf-8');
    responde(res, 200, await readFile(arq), tipo, /^\/(arte|fontes|provisorio)\//.test(p) ? 'public, max-age=86400' : 'no-cache');
  } catch (e) {
    if (!res.headersSent) responde(res, e.message === 'grande' ? 413 : 500, { erro: e.message === 'grande' ? 'Imagem maior que 15 MB.' : 'O servidor não conseguiu responder.' });
  }
});

// ---------- WebSocket ----------
const wss = new WebSocketServer({ server: http, maxPayload: 64 * 1024 });
const manda = (ws, m) => ws.readyState === 1 && ws.send(JSON.stringify(m));
const todos = (m, menos) => {
  const s = JSON.stringify(m);
  for (const ws of wss.clients) if (ws !== menos && ws.papel && ws.readyState === 1) ws.send(s);
};
const online = () => [...new Set([...wss.clients].filter((w) => w.readyState === 1 && w.papel).map((w) => (w.papel === 'host' ? elenco.anfitriao.id : w.jogador)).filter(Boolean))];
const visual = () => ({ site: SITE, arte, provisorio, perfis: PERFIS });
/** O convite não vale (mais): a página mostra o aviso no lugar do jogo. */
function fechada(ws) {
  ws.papel = ws.jogador = undefined;
  manda(ws, { t: 'fechada', ...visual() });
}
const naSala = (ws) => ws.papel === 'host' || (!!sala && ws.sala === sala);
const estadoPara = (ws) => ({
  t: 'estado', ...visual(), eu: partida.quemE(ws.papel, ws.jogador), papel: ws.papel ?? 'fora', convite: ws.papel === 'host' ? convite() : undefined, linkAbrindo: ws.papel === 'host' ? linkAbrindo : undefined, linkFalhas: ws.papel === 'host' ? linkFalhas : undefined, online: online(), ...partida.visao(ws.papel, partida.quemE(ws.papel, ws.jogador)),
});
let agendado = false;
function transmitir() {
  // Várias mudanças seguidas viram um envio só.
  if (agendado) return;
  agendado = true;
  queueMicrotask(() => {
    agendado = false;
    for (const ws of wss.clients) {
      if (ws.jogador && !partida.ids.includes(ws.jogador)) ws.papel = ws.jogador = undefined; // o anfitrião tirou esta pessoa da partida
      if (naSala(ws)) manda(ws, estadoPara(ws));
    }
    guardarPartida();
  });
}
partida.aoMudar = transmitir;
partida.aoEvento = (e) => (e.e === 'papel' ? todos({ t: 'desenho', a: 'tudo', tracos: partida.e.tracos }) : todos({ t: 'ev', ...e }));

const HOST = {
  modo: (m) => partida.modo(m),
  avancar: () => partida.avancar(),
  comecar: (m) => partida.comecar(m.cfg),
  sortear: () => partida.sortear(),
  bora: () => partida.bora(),
  trocarMao: () => partida.trocarMao(),
  naFrente: (m) => partida.naFrente(m.id),
  pegar: (m) => partida.pegar(m.id),
  valendo: () => partida.valendo(),
  acertou: (m) => partida.acertou(m.carta),
  recusar: () => partida.recusar(),
  pular: (m) => partida.pular(m.carta),
  passar: () => partida.passar(),
  pausar: () => partida.pausar(),
  desfazer: () => partida.desfazer(),
  proximo: () => partida.proximo(),
  ajustar: (m) => partida.ajustar(m.id, m.v),
  reiniciar: () => partida.reiniciar(),
  // sim ou não
  escolher: (m) => partida.escolher(m.id),
  escrever: (m) => partida.escrever(m.txt),
  responder: (m) => partida.responder(m.r),
  seguir: () => partida.seguir(),
  adivinhou: (m) => partida.adivinhou(m.quem),
  marcaAcerto: (m) => partida.marcaAcerto(m),
  vezDe: (m) => partida.vezDe(m),
  dica: () => partida.dica(),
  corrigePergunta: (m) => partida.corrigePergunta(m),
  // impostor
  distribuir: () => partida.distribuir(),
  falar: (m) => partida.falar(m.txt, m.n),
  votacao: () => partida.votacao(),
  votar: (m) => partida.votar(m),
  desmascarar: () => partida.desmascarar(),
  marcaChute: (m) => partida.marcaChute(m),
  trocarImpostor: (m) => partida.trocarImpostor(m),
  corrigePalavra: (m) => partida.corrigePalavra(m),
  // mesa do anfitrião
  resortear: () => partida.resortear(),
  centro: (m) => partida.centro(m),
  trocarCarta: (m) => partida.trocarCarta(m),
  maisCarta: (m) => partida.maisCarta(m),
  tirarCarta: (m) => partida.tirarCarta(m),
  valer: (m) => partida.valer(m),
  tempo: (m) => partida.tempo(m),
  corrigir: (m) => partida.corrigir(m),
  pontuar: (m) => partida.pontuar(m),
  placarGrupo: (m) => partida.placarGrupo(m),
  trocarLugar: (m) => partida.trocarLugar(m),
  irPara: (m) => partida.irPara(m),
  encerrar: () => partida.encerrar(),
  roteiro: (m) => partida.roteiro(m),
  regras: (m) => partida.regras(m.cfg),
};

wss.on('connection', (ws, req) => {
  ws.vivo = true;
  ws.sala = new URL(req.url, 'http://x').searchParams.get('sala');
  ws.on('pong', () => (ws.vivo = true));
  ws.on('error', () => {});
  ws.on('message', (dado) => {
    let m;
    try {
      m = JSON.parse(dado);
    } catch {
      return;
    }
    if (!m || typeof m !== 'object') return;
    if (m.t === 'oi') {
      if (m.papel === 'inicio') return manda(ws, { t: 'estado', ...visual(), papel: 'inicio' });
      if (m.papel === 'host') {
        if (!chaveCerta(m.chave)) return manda(ws, { t: 'recusado', txt: `Este painel é do ${elenco.anfitriao.nome}. Se é você, abra a página inicial e crie a sala.` });
        ws.papel = 'host';
        if (!sala) abreSala();
      } else if (!naSala(ws)) return fechada(ws);
      else if (m.papel === 'tela') ws.papel = 'tela';
      else if (partida.ids.includes(m.id) && m.id !== elenco.anfitriao.id && typeof m.segredo === 'string' && m.segredo.length >= 16 && m.segredo.length < 80) {
        const outros = [...wss.clients].filter((o) => o !== ws && o.jogador === m.id && o.segredo !== m.segredo && o.readyState === 1);
        if (outros.length && !m.assumir) return manda(ws, { t: 'ocupado', id: m.id });
        // Página que volta sozinha não rouba o perfil de quem entrou depois dela.
        if (m.volta && dono.has(m.id) && dono.get(m.id) !== m.segredo) return manda(ws, { t: 'trocado' });
        for (const o of outros) {
          manda(o, { t: 'trocado' });
          o.papel = o.jogador = undefined;
        }
        dono.set(m.id, m.segredo);
        Object.assign(ws, { papel: 'jogador', jogador: m.id, segredo: m.segredo });
        manda(ws, { t: 'entrou', id: m.id });
      } else return manda(ws, estadoPara(ws));
      return transmitir();
    }
    if (m.t === 'sair') {
      if (!naSala(ws)) return;
      ws.papel = ws.jogador = undefined;
      return transmitir();
    }
    if (!ws.papel) return;
    if (m.t === 'pedeDesenho') return manda(ws, { t: 'desenho', a: 'tudo', tracos: partida.e.tracos });
    const eu = partida.quemE(ws.papel, ws.jogador);
    if (m.t === 'd') {
      const limpo = eu && partida.desenhar(eu, m);
      if (limpo) todos({ t: 'desenho', ...limpo }, ws);
      return;
    }
    if (m.t === 'sn' && eu) return partida.jogada(eu, m);
    if (m.t === 'palpite' && eu) return partida.palpite(eu, m);
    if (ws.papel === 'host' && Object.hasOwn(HOST, m.t) && partida.permite(m.t)) HOST[m.t](m);
  });
  ws.on('close', () => ws.papel && transmitir());
});
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.vivo) ws.terminate();
    ws.vivo = false;
    if (ws.readyState === 1) ws.ping();
  }
}, 20000).unref();

// ---------- ligar ----------
http.on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? `\n  O jogo já está aberto em outra janela (porta ${PORTA}).\n` : e);
  process.exit(1);
});
http.listen(PORTA, args.has('--rede') ? '0.0.0.0' : '127.0.0.1', async () => {
  const painel = `http://localhost:${PORTA}/#${chave}`;
  console.log(`\n  Mímica & Desenho\n\n  Criar a sala (não mande para ninguém): ${painel}\n  Imagens do GPT:                        http://localhost:${PORTA}/arte#${chave}`);
  if (args.has('--rede')) {
    for (const r of Object.values(networkInterfaces()).flat()) if (r.family === 'IPv4' && !r.internal) console.log(`  Mesma rede Wi-Fi:                    http://${r.address}:${PORTA}`);
  }
  if (args.has('--abrir')) spawn('cmd', ['/c', 'start', '', painel], { detached: true, stdio: 'ignore' }).unref();
  if (args.has('--robos')) spawn(process.execPath, [join(RAIZ, 'testes', 'robos.mjs')], { stdio: 'inherit', env: { ...process.env, PORT: String(PORTA) } });
  if (args.has('--link')) await abrirLink();
});

/** O link já abre para quem está fora? Pergunta direto ao Cloudflare, sem usar o DNS daqui: consultar cedo demais deixaria "não existe" guardado neste PC. */
async function linkNoAr(url) {
  const host = new URL(url).hostname;
  const { address } = await lookup('trycloudflare.com', { family: 4 });
  const abre = await new Promise((ok) => {
    const r = pedir({ host: address, servername: host, path: '/', headers: { Host: host }, timeout: 6000 }, (res) => (res.resume(), ok(res.statusCode === 200)));
    r.on('timeout', () => r.destroy());
    r.on('error', () => ok(false));
    r.end();
  });
  if (!abre) return false;
  const dns = await fetch(`https://cloudflare-dns.com/dns-query?name=${host}&type=A`, { headers: { accept: 'application/dns-json' }, signal: AbortSignal.timeout(6000) }).then((r) => r.json());
  return dns.Status === 0 && dns.Answer?.length > 0;
}

const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
let tunel = null;
async function abrirLink() {
  console.log('\n  Criando o link dos amigos (pode levar um minuto)...');
  linkAbrindo = true;
  const parar = () => {
    tunel?.stop();
    process.exit(0);
  };
  for (const sinal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sinal, parar);
  try {
    const { Tunnel, bin, install } = await import('cloudflared');
    if (!existsSync(bin)) await install(bin);
    // Às vezes o Cloudflare entrega um endereço que nunca entra no ar: só mostra o link depois de conferir, e troca o que falhar.
    while (!linkPublico) {
      const t = (tunel = Tunnel.quick(`http://localhost:${PORTA}`));
      let [url, ligado, caiu] = [null, false, false];
      t.once('url', (u) => (url = u));
      t.once('connected', () => (ligado = true));
      t.on('error', (e) => console.error('  O link falhou:', e.message));
      t.once('exit', () => {
        caiu = true;
        if (linkPublico !== url || !url) return;
        linkPublico = null;
        console.error('  O link caiu. Feche esta janela e abra o JOGAR.bat de novo: a partida volta de onde parou.');
        transmitir();
      });
      // O primeiro troca logo; os seguintes esperam mais, porque criar endereços demais faz o Cloudflare recusar todos por um tempo.
      const limite = Date.now() + (linkFalhas ? 180000 : 45000);
      while (!caiu && Date.now() < limite && !linkPublico) {
        await espera(2000);
        if (url && ligado && (await linkNoAr(url).catch(() => false))) linkPublico = url;
      }
      if (linkPublico) break;
      console.log(`  O endereço ${++linkFalhas} não entrou no ar. ${linkFalhas < 3 ? 'Criando outro...' : 'O Cloudflare parece estar com problema. Continuo tentando sozinho.'}`);
      transmitir();
      t.stop();
      // Sem endereço nenhum é o Cloudflare recusando pedidos demais: insistir logo só prolonga a recusa.
      await espera(!url ? 120000 : linkFalhas < 2 ? 5000 : 60000);
    }
    linkFalhas = 0;
    console.log(`\n  O link dos amigos está no ar. O convite aparece no painel.\n\n  Feche esta janela para encerrar o jogo e o link.\n`);
  } catch (e) {
    console.error('  Não consegui criar o link:', e.message);
  }
  linkAbrindo = false;
  transmitir();
}
