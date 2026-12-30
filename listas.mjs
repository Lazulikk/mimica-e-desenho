// Baixa as listas do MAL e do AniList de quem está em jogadores.json e monta dados/cartas.json.
//   npm run listas      (rode de novo quando alguém mudar a lista ou entrar gente nova)
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { anilist, baixaPersonagens, outrosNomes } from './personagens.mjs';

const RAIZ = dirname(fileURLToPath(import.meta.url));
const { anfitriao, jogadores, cortes = [] } = JSON.parse(await readFile(join(RAIZ, 'jogadores.json'), 'utf8'));
const gente = [anfitriao, ...jogadores].filter((j) => j.lista?.site); // quem usa a lista de um amigo ("como") não baixa nada
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const CAMPOS = `id idMal format episodes seasonYear popularity genres isAdult title{romaji english native} synonyms
  coverImage{extraLarge large color} studios(isMain:true){nodes{name}}
  relations{edges{relationType node{id type format}}}`;

const media = new Map(); // por idMal
const viu = {}; // idMal -> { jogador: { nota, st, ep } }
const marca = (id, quem, o) => ((viu[id] ??= {})[quem] = o);

async function doMal(j) {
  for (let off = 0; ; ) {
    const r = await fetch(`https://myanimelist.net/animelist/${encodeURIComponent(j.lista.usuario)}/load.json?status=7&offset=${off}`, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error(`Não consegui ler a lista de ${j.lista.usuario} no MAL (${r.status}). Ela é pública?`);
    const p = await r.json();
    for (const a of p) marca(a.anime_id, j.id, { nota: a.score, st: { 1: 'W', 2: 'C', 3: 'H', 4: 'D', 6: 'P' }[a.status], ep: a.num_watched_episodes });
    off += p.length;
    if (p.length < 300) return off;
    await espera(400);
  }
}
async function doAnilist(j) {
  const d = await anilist(`query($n:String){MediaListCollection(userName:$n,type:ANIME){lists{entries{status score(format:POINT_10) progress media{${CAMPOS}}}}}}`, { n: j.lista.usuario });
  let n = 0;
  for (const l of d.MediaListCollection.lists) {
    for (const e of l.entries) {
      if (!e.media.idMal) continue;
      n++;
      media.set(e.media.idMal, e.media);
      marca(e.media.idMal, j.id, { nota: e.score, st: { CURRENT: 'W', REPEATING: 'C', COMPLETED: 'C', PAUSED: 'H', DROPPED: 'D', PLANNING: 'P' }[e.status], ep: e.progress });
    }
  }
  return n;
}
await Promise.all(gente.map(async (j) => console.log(`${j.nome}: ${await (j.lista.site === 'anilist' ? doAnilist : doMal)(j)} entradas`)));

// Visto = completo, ou em andamento/pausado com pelo menos 3 episódios.
const conta = (o) => o && (o.st === 'C' || ((o.st === 'W' || o.st === 'H') && o.ep >= 3));
const vistos = Object.keys(viu).map(Number).filter((id) => gente.some((j) => conta(viu[id][j.id])));
const falta = vistos.filter((id) => !media.has(id));
for (let i = 0; i < falta.length; i += 50) {
  const d = await anilist(`query($i:[Int]){Page(perPage:50){media(idMal_in:$i,type:ANIME){${CAMPOS}}}}`, { i: falta.slice(i, i + 50) });
  for (const m of d.Page.media) media.set(m.idMal, m);
  await espera(1200);
}

// Temporadas, filmes e recontagens da mesma obra viram uma carta só.
const pai = {};
const raiz = (x) => {
  pai[x] ??= x;
  while (pai[x] !== x) x = pai[x] = pai[pai[x]];
  return x;
};
const LIGA = new Set(['SEQUEL', 'PREQUEL', 'PARENT', 'SIDE_STORY', 'SUMMARY', 'ALTERNATIVE']);
for (const m of media.values()) for (const e of m.relations.edges) if (LIGA.has(e.relationType) && e.node.type === 'ANIME' && e.node.format !== 'MUSIC') pai[raiz(m.id)] = raiz(e.node.id);
// Pares que o AniList não liga: [BanG Dream!, YUME∞MITA] e [Edgerunners, Edgerunners 2], achados pelo título.
for (const inicio of ['BanG Dream!', 'Cyberpunk: Edgerunners']) {
  const ms = [...media.values()].filter((m) => (m.title.english ?? m.title.romaji).startsWith(inicio));
  for (const m of ms) pai[raiz(m.id)] = raiz(ms[0].id);
}
const obras = {};
for (const id of vistos) {
  const m = media.get(id);
  if (m && !m.isAdult && m.format !== 'MUSIC') (obras[raiz(m.id)] ??= []).push(m);
}
let cartas = Object.values(obras).map((ms) => {
  const visto = {};
  for (const j of gente) {
    const es = ms.map((m) => viu[m.idMal][j.id]).filter(conta);
    if (es.length) visto[j.id] = Math.max(...es.map((e) => e.nota || 0));
  }
  const m = ms.reduce((a, b) => (b.popularity > a.popularity ? b : a));
  return {
    id: m.id, idMal: m.idMal, titulo: m.title.english || m.title.romaji, romaji: m.title.romaji, nomes: outrosNomes([m.title.native, ...m.synonyms], [m.title.english ?? '', m.title.romaji]), ano: m.seasonYear, generos: m.genres.slice(0, 3),
    estudio: m.studios.nodes[0]?.name ?? null, popularidade: m.popularity, capa: m.coverImage.extraLarge, cor: m.coverImage.color, visto,
  };
}).filter((c) => (Object.keys(c.visto).length >= 2 || c.popularidade >= 400000) && !cortes.includes(c.idMal));

// Personagens principais: a dica de quem vai fazer a mímica ou desenhar.
const porId = new Map(cartas.map((c) => [c.id, c]));
const ids = [...porId.keys()];
for (let i = 0; i < ids.length; i += 50) {
  const d = await anilist('query($i:[Int]){Page(perPage:50){media(id_in:$i){id characters(role:MAIN,sort:[RELEVANCE,FAVOURITES_DESC],perPage:3){nodes{name{full}}}}}}', { i: ids.slice(i, i + 50) });
  for (const m of d.Page.media) porId.get(m.id).personagens = m.characters.nodes.map((n) => n.name.full);
  await espera(1200);
}
cartas.sort((a, b) => b.popularidade - a.popularidade);
await mkdir(join(RAIZ, 'dados'), { recursive: true });
await writeFile(join(RAIZ, 'dados', 'cartas.json'), JSON.stringify(cartas, null, 1));
console.log(`\n${cartas.length} cartas em dados/cartas.json`);
console.log(`${(await baixaPersonagens(cartas)).length} personagens em dados/personagens.json`);
for (const j of gente) console.log(`  ${j.nome}: conhece ${cartas.filter((c) => j.id in c.visto).length}`);
for (const j of jogadores.filter((x) => x.lista?.como)) console.log(`  ${j.nome}: usa a lista de ${jogadores.find((x) => x.id === j.lista.como).nome}`);
const sem = jogadores.filter((j) => !j.lista);
if (sem.length) console.log(`\nSem lista ainda: ${sem.map((j) => j.nome).join(', ')}. Para eles o jogo usa só obras muito conhecidas.`);
