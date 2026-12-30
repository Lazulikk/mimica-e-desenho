// Cartas de reação. A personagem entra normal, a câmera dá um zoom no rosto, a tela pisca e ela vira a expressão.
// Cada uma tem movimento (estilo.css, bloco "reações"), partículas, som (sons.js) e fala só dela.
import { html, useEffect, useMemo, useState } from './lib/preact.js';
import { corDe, nomeDe } from './pecas.js';
import { sprite } from './pixel.js';
import { toca } from './sons.js';

const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;

const FALAS = {
  minps: { acerto: ['Olha pra mim! Só pra mim!', 'Me elogia, vai!', 'Você viu? Você viu?!'], erro: ['NÃÃÃÃO!!!', 'QUE ÓDIO!!!', 'EU VOU QUEBRAR TUDO!'] },
  bolo: { acerto: ['Encaixou.', 'Esse eu senti.', 'Nada mal.'], erro: ['...', 'E o aluguel vence hoje.', 'Tanto faz.'] },
  ryusukr: { acerto: ['...que bom.', 'Deu certo.', '...obrigada.'], erro: ['...', 'De novo.', 'Não vai se repetir.'] },
  g4ston: { acerto: ['Me elogia mais!', 'Eu sou demais, né?', 'Rumo a Dubai!'], erro: ['Só mais uma chance, vai?', 'Por favorzinho?', 'Você não ia brigar comigo, né?'] },
  shin: { acerto: ['Óbvio.', 'Era só pensar.', 'Como eu calculei.'], erro: ['N-não foi isso que eu quis dizer!', 'E-eu estava testando você!', 'Isso não conta!'] },
  zero: { acerto: ['Viu? Eu te falei!', 'Aprende comigo!', 'Fácil demais!'], erro: ['A culpa é sua!', 'Não olha pra mim!', 'Eu NÃO estou chorando!'] },
  adailton: { acerto: ['Como esperado.', 'Xeque-mate.', 'Muito bem, meu time.'], erro: ['Quero revanche.', 'Isso não vai ficar assim.', 'Eu odeio perder.'] },
};

// ---------- partículas ----------
const COR = { k: '#17204d', w: '#ffffff', a: '#1b5fe0', b: '#6be5ff', r: '#ff3d5e', R: '#a3122f', g: '#7ed957', G: '#2f8f3f', d: '#1c5a2c', y: '#ffd43b', Y: '#fff3bf', o: '#ff9a3c', O: '#a84a1e', p: '#ff9ac6', P: '#c2387a', v: '#b9a4ff', V: '#6a5acd', m: '#d9a066', M: '#8a5a2b', c: '#c9d3ea', x: '#12331d', z: '#6b2347' };
const DESENHO = {
  borboleta: ['aa.....aa', 'abb.k.bba', 'abbbkbbba', '.abbkbba.', '..bbkbb..', '.abb.bba.', '.aa...aa.'],
  coracao: ['.rr.rr.', 'rwrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'],
  lasca: ['mmmm..', '.mMMmm', '..mm..'],
  pena: ['....ww', '...wwv', '..wwvv', '..wvw.', '.wwvv.', '.wvw..', '.wvv..', '..V...', '.V....'],
  nuvem: ['...www....', '.wwwwwww..', 'wwwwwwwww.', 'wwwwwwwwww', '.wwwwwwww.', '..cccccc..'],
  folha: ['....ggg', '..ggGgg', '.gGggg.', 'gggGgG.', 'ggggG..', 'GgG....', 'G......'],
  folhaEscura: ['....ddd', '..ddxdd', '.dxddd.', 'dddxdx.', 'ddddx..', 'xdx....', 'x......'],
  estrela: ['...y...', '...y...', '..yYy..', 'yyYwYyy', '..yYy..', '...y...', '...y...'],
  gota: ['..b..', '..b..', '.bwb.', 'bwbbb', 'bbbbb', 'bbbba', '.baa.'],
  engrenagem: ['....ooo....', '.oo.ooo.oo.', '.ooooooooO.', '..ooOOOoo..', 'ooo.....ooO', 'ooo.....ooO', 'ooo.....ooO', '..ooo.ooo..', '.ooooooooO.', '.oO.ooO.oO.', '....oOO....'],
  petala: ['.ppp.', 'ppwpp', 'pppPp', '.pPP.'],
  petalaEscura: ['.PPP.', 'PPpPP', 'PPPzP', '.Pzz.'],
  veia: ['..rr.rr..', '..rr.rr..', 'rrrr.rrrr', 'rrr...rrr', '.........', 'rrr...rrr', 'rrrr.rrrr', '..rr.rr..', '..rr.rr..'],
  brasa: ['.r.', 'ryr', '.r.'],
  brasaEscura: ['.R.', 'RrR', '.R.'],
  caco: ['r....', 'rwr..', '.rrRr', '..RR.'],
  soco: ['.....y.....', '.y...y...y.', '..y.yYy.y..', '...yYwYy...', '..yYwwwYy..', 'yyYwwwwwYyy', '..yYwwwYy..', '...yYwYy...', '..y.yYy.y..', '.y...y...y.', '.....y.....'],
};
const pronto = {};
function figura(nome) {
  const m = DESENHO[nome];
  return (pronto[nome] ??= { l: m[0].length, a: m.length, url: sprite(m[0].length, m.length, (c) => m.forEach((linha, y) => [...linha].forEach((q, x) => COR[q] && ((c.fillStyle = COR[q]), c.fillRect(x, y, 1, 1))))) });
}
const r = (a, b) => a + Math.random() * (b - a);
const varios = (n, f) => Array.from({ length: n }, (_, i) => f(i, i / n));
/** Sai de um ponto para todos os lados. A carta tem 100 de largura por 150 de altura. */
const estouro = (fig, n, x0, y0, longe, mais = {}) => varios(n, (i, k) => {
  const g = k * Math.PI * 2 + r(-0.2, 0.2);
  const d = longe * r(0.75, 1.15);
  return { fig, k: 'vai', x0, y0, x1: x0 + Math.cos(g) * d, y1: y0 + Math.sin(g) * d, r: r(-260, 260), d: r(0.7, 1.1), a: r(0, 0.06), ...mais };
});
const sobe = (fig, n, mais = {}) => varios(n, (i, k) => ({ fig, k: 'sobe', x0: k * 104 - 2, y0: r(110, 150), x1: k * 104 + r(-14, 10), y1: r(-26, 24), r: r(-30, 30), d: r(1.1, 1.8), a: r(0, 0.7), ...mais }));
const cai = (fig, n, mais = {}) => varios(n, (i, k) => ({ fig, k: 'sobe', x0: k * 112 - 6, y0: r(-34, -8), x1: k * 112 + r(-10, 10), y1: r(120, 168), r: r(-160, 160), d: r(1.2, 1.9), a: r(0, 0.5), ...mais }));
const vento = (fig, n, mais = {}) => varios(n, (i, k) => ({ fig, k: 'vai', x0: r(-46, -14), y0: k * 140 - 6, x1: r(124, 160), y1: k * 140 + r(6, 40), r: r(120, 460), d: r(1.1, 1.9), a: r(0, 0.8), ...mais }));

const BICHOS = {
  minps: {
    acerto: () => [...varios(6, (i, k) => ({ fig: 'borboleta', k: 'orbita', x0: 50, y0: 66, raio: 63, r: k * 360, d: 3.4, bate: true })), ...sobe('coracao', 8, { y0: 120 })],
    erro: () => [...estouro('borboleta', 8, 50, 50, 120, { bate: true, r: 0, a: 0.17 }), ...varios(18, (i) => ({ fig: 'lasca', k: 'salta', x0: i % 2 ? r(58, 90) : r(10, 42), y0: 117, x1: i % 2 ? r(96, 146) : r(-46, 4), y1: 176, alto: r(72, 104), r: r(-500, 500), d: r(0.7, 1), a: 0.17 }))],
  },
  bolo: {
    acerto: () => [{ fig: 'soco', k: 'bum', x0: 20, y0: 52, z: 3.6, d: 0.42 }, ...cai('pena', 8, { d: r(1.7, 2.2) })],
    erro: () => [{ fig: 'nuvem', k: 'vai', x0: 78, y0: 92, x1: 118, y1: 70, r: 0, d: 1.5, a: 0.5 }, { fig: 'nuvem', k: 'vai', x0: 80, y0: 94, x1: 106, y1: 84, r: 0, d: 1.3, a: 0.85, z: 0.7 }],
  },
  ryusukr: { acerto: () => vento('folha', 10, { d: r(1.8, 2.4) }), erro: () => vento('folhaEscura', 12, { d: r(0.7, 1.1) }) },
  g4ston: {
    acerto: () => [...estouro('estrela', 12, 50, 62, 92, { r: 0 }), ...varios(9, (i, k) => ({ fig: 'estrela', k: 'pisca', x0: i % 2 ? r(-10, 12) : r(88, 110), y0: k * 140 + 4, d: r(0.5, 0.8), a: r(0.1, 0.9), z: r(0.8, 1.8) }))],
    erro: () => varios(8, (i) => ({ fig: 'gota', k: 'salta', x0: i % 2 ? 68 : 32, y0: 72, x1: i % 2 ? r(84, 122) : r(-22, 16), y1: r(130, 166), alto: r(54, 66), r: 0, d: r(0.8, 1.1), a: 0.15 + i * 0.16 })),
  },
  shin: {
    acerto: () => [{ fig: 'engrenagem', k: 'gira', x0: 0, y0: 16, z: 3.2, d: 3, atras: true }, { fig: 'engrenagem', k: 'gira', x0: 104, y0: 48, z: 2.4, d: 2.2, atras: true }, { fig: 'engrenagem', k: 'gira', x0: 2, y0: 128, z: 2.6, d: 2.6, atras: true }, { fig: 'estrela', k: 'bum', x0: 26, y0: 57, z: 3, d: 0.5, a: 0.12 }],
    erro: () => [...varios(8, (i) => ({ fig: 'nuvem', k: 'vai', x0: i % 2 ? r(74, 92) : r(22, 40), y0: r(24, 34), x1: i % 2 ? r(100, 128) : r(-26, 4), y1: r(-14, 12), r: 0, d: r(0.8, 1.2), a: i * 0.16, z: r(0.6, 1.1) })), { fig: 'gota', k: 'vai', x0: 36, y0: 50, x1: 30, y1: 84, r: 0, d: 1, a: 0.3, z: 1.3 }],
  },
  zero: {
    acerto: () => [...estouro('petala', 20, 38, 54, 112), ...vento('petala', 6)],
    erro: () => [...cai('petalaEscura', 11, { d: r(1.2, 1.7) }), { fig: 'veia', k: 'pulsa', x0: 78, y0: 34, z: 1.7, d: 0.4 }],
  },
  adailton: {
    acerto: () => sobe('brasa', 18, { z: r(1.2, 1.8) }),
    erro: () => [...sobe('brasaEscura', 10, { z: 1.6 }), ...estouro('caco', 12, 20, 76, 58, { a: 0.5, d: 0.8 })],
  },
};

const Bicho = ({ b }) => {
  const f = figura(b.fig);
  const l = f.l * 1.55 * (b.z ?? 1);
  return html`<i class=${`bicho b-${b.k}`} style=${{ '--x0': b.x0 - l / 2, '--y0': b.y0 - (l * f.a) / f.l / 2, '--x1': (b.x1 ?? b.x0) - l / 2, '--y1': (b.y1 ?? b.y0) - (l * f.a) / f.l / 2, '--alto': b.alto ?? 0, '--raio': b.raio ?? 0, '--r': `${b.r ?? 0}deg`, '--d': `${b.d}s`, '--a': `${b.a ?? 0}s`, width: `${l}cqw`, aspectRatio: `${f.l}/${f.a}` }}><u class=${b.bate ? 'bate' : ''} style=${{ backgroundImage: `url(${f.url})` }}></u></i>`;
};

/** Uma carta de reação. `ja`: a cara já está virada (erros em sequência), então pula o zoom. `muda`: sem som. */
export function Reacao({ s, id, tipo, vez = 0, ja, muda }) {
  const cara = s.arte[`r-${id}-${tipo}`];
  const antes = s.arte['p-' + id] ?? s.provisorio[id];
  const bichos = useMemo(() => (calmo ? [] : BICHOS[id]?.[tipo]?.() ?? []), []);
  const falas = FALAS[id]?.[tipo];
  useEffect(() => {
    if (muda) return;
    const t = setTimeout(() => toca(`r-${id}-${tipo}`), ja ? 0 : 320);
    return () => clearTimeout(t);
  }, []);
  return html`<div data-quem=${id} class=${`reacao j-${id} h-${tipo} ${ja ? 'ja' : ''}`} style=${{ '--p': corDe(s, id) }} aria-hidden="true">
    <div class="reacao-ar">${bichos.filter((b) => b.atras).map((b, i) => html`<${Bicho} key=${i} b=${b} />`)}</div>
    <div class="reacao-corpo"><div class="reacao-quadro">
      ${antes && html`<img class="reacao-antes" src=${antes} alt="" />`}
      ${cara && html`<img class="reacao-cara" src=${cara} alt="" />`}
      <i class="reacao-luz"></i><i class="reacao-flash"></i>
      <b class="reacao-nome"><span>${nomeDe(s, id)}</span></b>
    </div>${falas && html`<span class="reacao-fala"><span>${falas[Math.abs(vez) % falas.length]}</span></span>`}</div>
    <div class="reacao-ar">${bichos.filter((b) => !b.atras).map((b, i) => html`<${Bicho} key=${i} b=${b} />`)}</div>
  </div>`;
}

// ---------- quem espia pelo canto ----------
// Aparece sem parar o jogo: sobe pela borda de baixo, reage e some. Um lugar de cada lado.
let fila = [];
const ouvem = new Set();
const relogios = {};
let k = 0;
const poe = (f) => ((fila = f), ouvem.forEach((o) => o(f)));
/** [{ id, tipo, lado: 'esq' | 'dir', vez, grande }] */
export function espia(quem) {
  for (const q of quem) {
    const la = fila.find((x) => x.lado === q.lado);
    const ja = !!la && !la.saindo && la.id === q.id && la.tipo === q.tipo;
    poe([...fila.filter((x) => x.lado !== q.lado), { ...q, ja, k: ++k }]);
    clearTimeout(relogios[q.lado]);
    relogios[q.lado] = setTimeout(() => {
      poe(fila.map((x) => (x.lado === q.lado ? { ...x, saindo: true } : x)));
      relogios[q.lado] = setTimeout(() => poe(fila.filter((x) => x.lado !== q.lado)), 260);
    }, ja ? 1700 : q.grande ? 2700 : 2200);
  }
}
export function Espia({ s }) {
  const [l, setL] = useState(fila);
  useEffect(() => (ouvem.add(setL), () => ouvem.delete(setL)), []);
  return l.map((q) => html`<div key=${q.lado + q.k} class=${`espia ${q.lado} ${q.grande ? 'grande' : ''} ${q.ja ? 'ja' : ''} ${q.saindo ? 'saindo' : ''}`}><${Reacao} s=${s} ...${q} /></div>`);
}

/** Baixa as caras de quem joga antes da primeira reação, para nenhuma aparecer atrasada. */
const guardadas = new Map();
export function useCaras(s) {
  const urls = s ? Object.keys(s.arte).filter((x) => x.startsWith('r-')).map((x) => s.arte[x]) : [];
  useEffect(() => {
    const t = setTimeout(() => urls.forEach((u) => {
      if (guardadas.has(u)) return;
      const i = new Image();
      i.src = u;
      guardadas.set(u, i);
    }), 600);
    return () => clearTimeout(t);
  }, [urls.join()]);
}
