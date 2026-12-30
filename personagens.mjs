// Monta dados/personagens.json: os personagens do "Sim ou não", tirados dos animes que já estão em dados/cartas.json.
//   npm run personagens      (o `npm run listas` já chama este no fim)
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = dirname(fileURLToPath(import.meta.url));
const POR_OBRA = 10;
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

export async function anilist(query, variables) {
  for (let n = 0; n < 4; n++) {
    const r = await fetch('https://graphql.anilist.co', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query, variables }), signal: AbortSignal.timeout(30000),
    });
    if (r.status === 429) {
      await espera((Number(r.headers.get('retry-after')) || 30) * 1000);
      continue;
    }
    const j = await r.json();
    if (j.errors) throw new Error(j.errors[0].message);
    return j.data;
  }
  throw new Error('O AniList pediu para esperar. Tente de novo em um minuto.');
}

/** Escrita japonesa e apelidos ("AoT", "KonoSuba"): a caixa de resposta aceita qualquer um. */
export function outrosNomes(lista, jaTem) {
  const chave = (t) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
  const ja = new Set(jaTem.map(chave));
  return lista.filter((n) => n && /^[\p{Script=Latin}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{N}\p{P}\p{S}\p{M}\sー]+$/u.test(n) && n.length < 90 && !ja.has(chave(n)) && ja.add(chave(n))).slice(0, 10);
}

export async function baixaPersonagens(cartas) {
  const todos = new Map();
  const ids = cartas.map((c) => c.id);
  for (let i = 0; i < ids.length; i += 50) {
    const d = await anilist(`query($i:[Int]){Page(perPage:50){media(id_in:$i){id characters(sort:[FAVOURITES_DESC],perPage:${POR_OBRA + 2}){edges{role node{id name{full native alternative} image{large} favourites}}}}}}`, { i: ids.slice(i, i + 50) });
    for (const m of d.Page.media) {
      const bons = m.characters.edges.filter(({ node: n }) => n.name.full && !/narrator/i.test(n.name.full) && n.image.large && !n.image.large.includes('default'));
      bons.slice(0, POR_OBRA).forEach(({ role, node: n }, k) => {
        // Fica quem é lembrado: os três mais queridos da obra ou quem tem fãs de verdade.
        if (n.favourites < (k < 3 ? 40 : 500) || todos.has(n.id)) return;
        todos.set(n.id, { id: n.id, nome: n.name.full.trim(), nomes: outrosNomes([n.name.native, ...n.name.alternative], [n.name.full]), obra: m.id, foto: n.image.large, fas: n.favourites, principal: role === 'MAIN' });
      });
    }
    await espera(1500);
  }
  const l = [...todos.values()].sort((a, b) => b.fas - a.fas);
  await writeFile(join(RAIZ, 'dados', 'personagens.json'), JSON.stringify(l, null, 1));
  return l;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const cartas = JSON.parse(await readFile(join(RAIZ, 'dados', 'cartas.json'), 'utf8'));
  const l = await baixaPersonagens(cartas);
  console.log(`${l.length} personagens de ${new Set(l.map((p) => p.obra)).size} obras em dados/personagens.json`);
}
