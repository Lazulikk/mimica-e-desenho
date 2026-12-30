// Procura nomes do jeito que cada um escreve: inglês, japonês, sem acento, vogal longa dobrada ou não, apelido e com erro de digitação.
export const limpa = (t) => t.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
  .replace(/\bwo\b/g, 'o').replace(/ou|oo/g, 'o').replace(/uu/g, 'u');

/** Quanto menor, mais parecido. Infinity = não serve. */
function nota(q, junto, k) {
  if (k === q) return 0;
  if (k.startsWith(q)) return 1;
  const comeco = ' ' + k;
  if (comeco.includes(' ' + q)) return 2;
  if (q.includes(' ') && q.split(' ').every((p) => comeco.includes(' ' + p))) return 3;
  if (junto.length > 2 && k.replaceAll(' ', '').includes(junto)) return 4;
  return q.split(' ').some((p) => p.length > 3 && comeco.includes(' ' + p)) ? 5 : Infinity;
}
const pares = (t) => [...new Set(Array.from({ length: t.length - 1 }, (_, i) => t.slice(i, i + 2)))];

/** Cada linha é [id, nome, o outro nome, apelidos]. A ordem da lista, do mais famoso para o menos, desempata. */
export function indice(linhas, outroConta) {
  return linhas.map(([id, nome, sub, mais]) => ({ id, nome, sub: limpa(sub) === limpa(nome) ? '' : sub, chaves: [nome, ...(outroConta ? [sub] : []), ...mais].map(limpa).filter(Boolean), mais: [nome, ...(outroConta ? [sub] : []), ...mais].filter((n) => limpa(n)) }));
}
/** Junta duas listas numa só, intercaladas pela fama. O id ganha o tipo na frente, porque anime e personagem podem ter o mesmo número. */
export function mistura(personagens, animes) {
  const poe = (l, tipo) => l.map((x, i) => [i / l.length, { ...x, chave: tipo + x.id, tipo }]);
  return [...poe(personagens, 'id'), ...poe(animes, 'obra')].sort((a, b) => a[0] - b[0]).map(([, x]) => x);
}
export function procura(l, texto) {
  const q = limpa(texto);
  if (!q) return [];
  const junto = q.replaceAll(' ', '');
  const achou = [];
  l.forEach((x, i) => {
    let melhor = Infinity;
    let qual = 0;
    x.chaves.forEach((k, j) => {
      const n = nota(q, junto, k) + (j > 1 ? 0.5 : 0); // o nome da carta vem antes dos apelidos
      if (n < melhor) [melhor, qual] = [n, j];
    });
    if (melhor < Infinity) achou.push([melhor, i, x, qual]);
  });
  // Nada bate: tenta de novo aceitando letra trocada.
  const p = achou.length ? [] : pares(q);
  if (p.length > 2) {
    l.forEach((x, i) => {
      const n = Math.max(...x.chaves.map((k) => p.filter((y) => k.includes(y)).length / p.length - Math.abs(k.length - q.length) / 400));
      if (n >= 0.6) achou.push([1 - n, i, x, 0]);
    });
  }
  return achou.sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, 40).map(([, , x, j]) => ({ ...x, por: j > 1 ? x.mais[j] : '' }));
}
