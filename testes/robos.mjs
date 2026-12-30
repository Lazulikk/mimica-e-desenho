// Robôs para testar sem chamar ninguém. Com o jogo aberto neste PC:
//   npm run robos              seis jogadores de mentira; você é o anfitrião
//   npm run robos -- --tudo    o anfitrião também é robô e a partida anda sozinha
//   npm run robos -- --quatro  três amigos de mentira para o modo de 4, com você jogando (junte com --tudo para o anfitrião ser robô também)
// PRESSA=0.05 deixa tudo vinte vezes mais rápido. TESTE_URL=https://endereco e CARTAS_CHAVE=senha jogam no site hospedado.
import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import WebSocket from 'ws';

const raiz = new URL('../', import.meta.url);
const HTTP = process.env.TESTE_URL?.replace(/\/+$/, '') ?? `http://127.0.0.1:${process.env.PORT ?? 8340}`;
const PRESSA = Number(process.env.PRESSA ?? 1);
const quatro = process.argv.includes('--quatro');
const tudo = process.argv.includes('--tudo');
const elenco = JSON.parse(readFileSync(new URL('jogadores.json', raiz)));
const jogadores = elenco.jogadores.filter((j) => !quatro || elenco.quarteto.includes(j.id));
const fora = new Set((process.env.FORA ?? '').split(',').filter(Boolean)); // perfis que ficam para gente de verdade
const espera = (ms) => new Promise((r) => setTimeout(r, ms * PRESSA));
const entre = (a, b) => a + Math.random() * (b - a);
let erros = 0;

const chave = process.env.CARTAS_CHAVE ?? readFileSync(process.env.CARTAS_DADOS ? `${process.env.CARTAS_DADOS}/chave.txt` : new URL('dados/chave.txt', raiz), 'utf8').trim();
const pedeSala = (method) => fetch(HTTP + '/api/sala', { method, headers: { 'X-Chave': chave } }).then((r) => r.json());
const codigoDa = (r) => r.convite.url.split('/').pop();
let sala = await pedeSala('GET');
if (!sala.aberta && !tudo) console.log('Robôs esperando você criar a sala.');
while (!sala.aberta) sala = tudo ? await pedeSala('POST') : (await new Promise((r) => setTimeout(r, 700)), await pedeSala('GET'));

function liga(oi, aoReceber, codigo) {
  return new Promise((ok, erro) => {
    const ws = new WebSocket(`${HTTP.replace('http', 'ws')}/ws${codigo ? `?sala=${codigo}` : ''}`);
    ws.manda = (m) => ws.readyState === 1 && ws.send(JSON.stringify(m));
    ws.on('open', () => (ws.manda({ t: 'oi', ...oi }), ok(ws)));
    ws.on('message', (d) => aoReceber(JSON.parse(d), ws));
    ws.on('error', erro);
    ws.on('close', () => ws.troca || process.exit(erros ? 1 : 0));
  });
}
async function rabisca(ws, cartaDe) {
  let k = 0;
  const cores = ['#17204d', '#e8231f', '#1fa84a', '#1b2be0', '#ff7a00'];
  const minha = cartaDe();
  while (cartaDe() === minha && minha && k < 9) {
    const [x, y, r] = [entre(250, 950), entre(200, 600), entre(50, 190)];
    ws.manda({ t: 'd', a: 'ini', k: ++k, f: 'pincel', c: cores[k % 5], e: Math.round(entre(6, 22)), o: 100, p: [Math.round(x + r), Math.round(y)] });
    for (let i = 1; i <= 24; i++) {
      ws.manda({ t: 'd', a: 'mais', k, p: [Math.round(x + Math.cos(i / 3.8) * r * (1 - i / 60)), Math.round(y + Math.sin(i / 3.8) * r)] });
      await espera(25);
    }
    ws.manda({ t: 'd', a: 'fim', k });
    await espera(300);
  }
}
// Os robôs só acertam porque espiam a carta pelo painel do anfitrião. É só para teste: gente de verdade nunca recebe isso.
let espia = null;
let impostor = null;
let obraDe = null; // o anime do personagem, no sim ou não
const { animes, personagens } = await (await fetch(HTTP + '/nomes.json')).json();
const qualquer = (l) => l[Math.floor(Math.random() ** 2 * Math.min(120, l.length))][0];
const PERGUNTAS = ['É homem?', 'Usa espada?', 'Tem cabelo colorido?', 'É protagonista?', 'Tem algum poder?', 'Vai à escola?', 'É vilão?', 'Morre na história?', 'É de anime de luta?', 'Usa uniforme?', 'É humano?', 'O anime é antigo?', 'Tem irmãos?', 'Usa óculos?', 'É engraçado?'];
/** Sim ou não: no centro o robô escolhe, responde e passa; na roda ele escreve uma pergunta. */
function simOuNao(ws, eu, v, vivo) {
  const joga = (a, m = {}, ms = 0) => espera(ms).then(() => vivo() && ws.manda({ t: 'sn', a, ...m }));
  if (v.quem === eu) {
    if (v.estado === 'escolha') joga('escolher', { id: v.mao[Math.floor(Math.random() * v.mao.length)].id }, entre(5000, 7000));
    else if (v.estado === 'pergunta') joga('responder', { r: Math.random() < 0.45 ? 'sim' : 'nao' }, entre(5000, 7500));
    else if (v.estado === 'resposta') joga('seguir', {}, entre(3500, 4500));
    return;
  }
  if (v.da === eu && v.estado === 'pergunta' && !v.texto) joga('escrever', { txt: PERGUNTAS[Math.floor(Math.random() * PERGUNTAS.length)] }, entre(1200, 2600));
  // Quanto mais respostas, maior a chance de arriscar e de acertar.
  if (v.podeTentar && v.estado === 'resposta' && Math.random() < 0.1 + v.n * 0.035) {
    const anime = Math.random() < 0.5;
    const [certo, errado] = anime ? [obraDe, qualquer(animes)] : [espia, qualquer(personagens)];
    espera(entre(600, 3000)).then(() => vivo() && ws.manda({ t: 'palpite', [anime ? 'obra' : 'id']: Math.random() < v.n / 14 ? certo : errado }));
  }
}
const PALAVRAS = ['forte', 'calmo', 'engraçado', 'cabelo', 'uniforme', 'teimoso', 'protagonista', 'espada', 'triste', 'comida', 'escola', 'família', 'poder', 'fofo', 'misterioso', ''];
/** Impostor: cada robô fala na própria vez e vota em alguém. O impostor pego às vezes acerta o anime. */
function noImpostor(ws, eu, v, vivo) {
  const joga = (a, m, ms) => espera(ms).then(() => vivo() && ws.manda({ t: 'sn', a, ...m }));
  if (v.estado === 'fala' && v.da === eu) joga('falar', { txt: PALAVRAS[Math.floor(Math.random() * PALAVRAS.length)], n: v.n }, entre(3000, 6000));
  else if (v.estado === 'voto' && !v.meuVoto) {
    const outros = v.roda.filter((id) => id !== eu);
    joga('votar', { em: v.sou === 'inocente' && Math.random() < 0.45 ? impostor : outros[Math.floor(Math.random() * outros.length)] }, entre(3000, 9000));
  } else if (v.estado === 'chute' && v.sou === 'impostor') espera(entre(5000, 9000)).then(() => vivo() && ws.manda({ t: 'palpite', id: Math.random() < 0.5 ? espia : qualquer(animes) }));
}
/** Desenho: a dupla arrisca uns nomes e uma hora acerta. */
async function adivinha(ws, vivo, n) {
  for (let k = Math.floor(entre(1, 5)); ; k--) {
    await espera(entre(3500, 7000));
    if (!vivo()) return;
    ws.manda({ t: 'palpite', n, id: k > 0 ? qualquer(animes) : espia });
  }
}
const obraDaCarta = (v) => (v?.jogo === 'simnao' && v.carta ? animes.find((a) => a[1] === v.carta.romaji)?.[0] ?? null : null);
let s = null;
/** Um jogador de mentira. Devolve o que ele faz a cada mensagem do servidor. */
function robo(j, oi) {
  let carta = null;
  let fora = false; // alguém de verdade entrou neste perfil
  let volta = null;
  let passo = null;
  let tentando = null;
  let pegando = null;
  let pronto = null;
  const recebe = async (m, ws) => {
    if (m.t === 'fechada') {
      // O anfitrião criou outra sala: o robô entra nela depois de um tempo, um de cada vez.
      ws.troca = true;
      ws.close();
      await espera(1500 + jogadores.indexOf(j) * 1200 + entre(0, 800));
      return void (await liga({ ...oi, assumir: true }, recebe, codigoDa(await pedeSala('GET'))));
    }
    if (m.t === 'trocado' || m.t === 'ocupado') return void (fora = true);
    if (m.t === 'entrou') return void (fora = false);
    if (m.t !== 'estado') return;
    if (fora) {
      // Perfil livre de novo: o robô volta depois de um tempo, sem tomar o lugar de ninguém.
      clearTimeout(volta);
      if (!m.online.includes(j.id)) volta = setTimeout(() => ws.manda({ t: 'oi', ...oi }), 4000);
      return;
    }
    const v = m.vez;
    if (m.auto && v) {
      // No automático não há painel para espiar: quem sabe a carta (ou é o impostor) conta para os outros robôs.
      if (v.sou === 'impostor') impostor = j.id;
      if (v.carta) [espia, obraDe] = [v.carta.id, obraDaCarta(v)];
    }
    // Vazamento: só quem está no centro pode receber a carta aberta. A mão é só do anfitrião, e de quem está no centro enquanto escolhe dela.
    const solo = v?.jogo === 'simnao';
    const achou = solo && v.acertos.includes(j.id); // quem descobriu passa a ver a carta
    if (v?.jogo === 'impostor') {
      // Ninguém pode saber quem é o impostor antes da votação abrir, nem o impostor pode ver o anime antes do fim da rodada.
      const cedo = !v.aberto && v.estado !== 'fim';
      if (m.plano || (cedo && (v.impostor || v.votos)) || (v.estado !== 'fim' && v.carta && v.sou !== 'inocente') || (v.sou === 'inocente' && v.genero)) {
        erros++;
        console.error('VAZOU o impostor ou o anime para', j.nome, v.estado);
      }
      const p = [m.bloco, m.partida, v.estado, v.n].join();
      if (p !== passo) noImpostor(ws, j.id, v, () => passo === p);
      passo = p;
      return;
    }
    if (m.plano || (v?.mao && !((solo || v.escolhe) && v.quem === j.id)) || (v?.carta && v.quem !== j.id && !achou && !(solo && v.estado === 'fim'))) {
      erros++;
      console.error('VAZOU a carta para', j.nome);
    }
    if (solo) {
      const p = [m.partida, v.estado, v.n, v.da, v.quem].join();
      if (p !== passo) simOuNao(ws, j.id, v, () => passo === p);
      passo = p;
    }
    // Desenho: escolhe os animes, um de cada vez.
    const pega = v?.escolhe && v.quem === j.id && v.escolhe.ja < v.escolhe.n ? [m.bloco, m.partida, m.grupo, v.mao.map((c) => c.id), v.escolhe.ja].join() : null;
    if (pega && pega !== pegando) {
      const livres = v.mao.filter((c) => !c.ordem);
      espera(entre(v.escolhe.ja ? 1200 : 5000, v.escolhe.ja ? 2500 : 7000)).then(() => pegando === pega && ws.manda({ t: 'sn', a: 'pegar', id: livres[Math.floor(Math.random() * livres.length)].id }));
    }
    pegando = pega;
    // No automático quem está no centro começa a própria vez.
    const comeca = m.auto && m.fase === 'vez' && !solo && v.quem === j.id && v.estado === 'mao' && !pega ? [m.bloco, m.partida, m.grupo].join() : null;
    if (comeca && comeca !== pronto) espera(entre(3000, 6000)).then(() => pronto === comeca && ws.manda({ t: 'sn', a: 'valendo' }));
    pronto = comeca;
    const nova = m.fase === 'vez' && !solo && v.quem === j.id && v.estado === 'valendo' ? v.carta.id : null;
    if (nova !== carta) {
      carta = nova;
      if (nova && m.tipo === 'desenho') rabisca(ws, () => carta);
      // Mímica sem juiz: às vezes quem está no centro confirma o que ouviu, ou pula.
      if (nova && m.auto && m.tipo === 'mimica' && Math.random() < 0.4) espera(entre(6000, 14000)).then(() => carta === nova && ws.manda({ t: 'sn', a: Math.random() < 0.7 ? 'acertou' : 'pular', carta: nova }));
    }
    const alvo = m.fase === 'vez' && (m.tipo === 'desenho' || (m.auto && m.tipo === 'mimica')) && v.dupla === j.id && v.estado === 'valendo' ? [m.bloco, m.partida, m.grupo, v.n].join() : null;
    if (alvo !== tentando) {
      tentando = alvo;
      if (alvo) adivinha(ws, () => tentando === alvo && !fora, v.n);
    }
  };
  return recebe;
}
const anfitriao = quatro && tudo ? robo(elenco.anfitriao, null) : null; // no modo de 4 o anfitrião joga pelo próprio painel
const host = await liga({ papel: 'host', chave }, (m, ws) => {
  if (m.t !== 'estado') return;
  s = m;
  if (m.auto) return void anfitriao?.(m, ws);
  espia = m.vez?.carta?.id ?? null;
  impostor = m.vez?.impostor ?? null;
  obraDe = obraDaCarta(m.vez);
});
if (tudo) {
  while (!s) await new Promise((r) => setTimeout(r, 20));
  if (s.fase !== 'lobby') host.manda({ t: 'reiniciar' });
  while (s.fase !== 'lobby') await new Promise((r) => setTimeout(r, 20));
  host.manda({ t: 'modo', auto: quatro });
  while (s.auto !== quatro) await new Promise((r) => setTimeout(r, 20));
}
for (const j of jogadores.filter((x) => !fora.has(x.id))) {
  const oi = { id: j.id, segredo: randomBytes(16).toString('hex') };
  await liga({ ...oi, assumir: true }, robo(j, oi), codigoDa(sala));
  if (!tudo) await espera(entre(500, 1400)); // um de cada vez, como gente
}
console.log('Robôs dentro.');
if (tudo) {
  for (let n = 0; n < 4000; n++) {
    await espera(s.vez?.jogo === 'simnao' && s.fase === 'vez' ? 4000 : s.fase === 'shuffle' ? 5500 : s.fase === 'vez' && s.vez.estado === 'valendo' ? entre(3000, 8000) : 2200);
    if (s.fase === 'final') break;
    if (s.fase === 'lobby') host.manda({ t: 'comecar' });
    else if (s.auto) Math.random() < 0.02 && host.manda({ t: 'avancar' }); // o resto anda sozinho
    else if (s.fase === 'shuffle') host.manda({ t: 'bora' });
    else if (s.fase === 'resumo') host.manda({ t: 'proximo' });
    else if (s.vez.jogo === 'simnao') {
      if (s.vez.estado === 'pergunta' && Math.random() < 0.03) host.manda({ t: 'adivinhou', quem: s.vez.da });
    } else if (s.vez.jogo === 'impostor') {
      if (s.vez.estado === 'pronto') host.manda({ t: Math.random() < 0.15 ? 'resortear' : 'distribuir' });
      else if (s.vez.estado === 'fala') Math.random() < 0.1 && host.manda({ t: 'falar', n: s.vez.n });
      else if (s.vez.estado === 'voto') (s.vez.votaram.length === s.vez.roda.length || Math.random() < 0.02) && host.manda({ t: 'desmascarar' });
      else if (Math.random() < 0.1) host.manda({ t: 'marcaChute', certo: Math.random() < 0.5 });
    } else if (s.vez.estado === 'mao') s.vez.escolhe?.ja < s.vez.escolhe?.n || host.manda({ t: 'valendo' });
    else if (s.vez.n >= 5) host.manda({ t: 'passar' });
    else if (s.tipo === 'mimica' && Math.random() < 0.3) host.manda({ t: 'recusar' });
    else if (s.tipo === 'mimica') host.manda({ t: Math.random() < 0.75 ? 'acertou' : 'pular', carta: s.vez.carta?.id });
    else if (s.vez.estado === 'tempo' || Math.random() < 0.06) host.manda({ t: s.vez.estado === 'tempo' ? 'passar' : 'pular', carta: s.vez.carta?.id }); // no desenho o jogo confere sozinho
  }
  console.log(`Fim: ${s.fase}. ${s.ranking?.map((r) => `${r.pos}º ${r.id} ${r.total}`).join(', ')}. Erros: ${erros}`);
  process.exit(erros || s.fase !== 'final' ? 1 : 0);
}
