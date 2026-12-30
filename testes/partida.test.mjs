import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CFG, Partida, sorteiaPlano, nivel } from '../jogo.mjs';
import { indice, mistura, procura } from '../site/busca.js';

const le = (f) => JSON.parse(readFileSync(new URL('../' + f, import.meta.url)));
const { jogadores } = le('jogadores.json');
const cartas = le('dados/cartas.json');
const personagens = le('dados/personagens.json');
const ids = jogadores.map((j) => j.id);
const nova = (o = {}) => new Partida({ jogadores, cartas, personagens, ...o });
const so = (...roteiro) => ({ ...CFG, roteiro });
/** Começa já dentro de uma vez do jogo pedido. */
const dentro = (tipo, o) => {
  const p = nova(o);
  p.comecar(so(tipo));
  p.bora();
  return p;
};
/** No desenho, escolhe os primeiros da mão antes do valendo. */
const vai = (p) => {
  const v = p.e.vez;
  for (const id of v.mao.slice(0, p.quantos())) p.pegar(id);
  p.valendo();
};
const total = (p) => ids.reduce((s, id) => s + p.e.pontos[id].total, 0);

for (const [partidas, cada] of [[CFG.partidas, 2], [3, 3]]) test(`duplas: com ${partidas} partidas nunca repetem, e todos vão ao centro ${cada} vezes na mímica, ${cada} no desenho e 1 no sim ou não`, () => {
  assert.equal(CFG.partidas, 2);
  for (let n = 0; n < 2000; n++) {
    const plano = sorteiaPlano(ids, Math.random, CFG.roteiro, partidas);
    const impostor = plano.splice(4, 1)[0];
    assert.deepEqual(impostor, { tipo: 'impostor', rodadas: 4, animes: [] });
    const duplas = new Set();
    const vezes = {};
    assert.deepEqual(plano.map((b) => b.tipo), ['mimica', 'desenho', 'mimica', 'desenho', 'simnao']);
    for (const b of plano.slice(0, 4)) {
      assert.deepEqual(b.grupos.map((g) => g.letra), ['A', 'B', 'C']);
      assert.equal(new Set(b.grupos.flatMap((g) => g.quem)).size, 6);
      for (const g of b.grupos) {
        duplas.add([...g.quem].sort().join());
        assert.ok(g.ordem.every((q) => g.quem.includes(q)));
        if (partidas === 2) assert.equal(new Set(g.ordem).size, 2, 'cada um da dupla vai uma vez por bloco');
        for (const q of g.ordem) vezes[q + b.tipo] = (vezes[q + b.tipo] ?? 0) + 1;
      }
    }
    assert.equal(duplas.size, 12);
    for (const id of ids) assert.deepEqual([vezes[id + 'mimica'], vezes[id + 'desenho']], [cada, cada]);
    assert.deepEqual([...plano[4].ordem].sort(), [...ids].sort());
  }
});

test('duplas: o sorteio usa todas as combinações', () => {
  const c = {};
  for (let n = 0; n < 3000; n++) for (const g of sorteiaPlano(ids)[0].grupos) c[[...g.quem].sort().join()] = (c[[...g.quem].sort().join()] ?? 0) + 1;
  assert.equal(Object.keys(c).length, 15);
  for (const v of Object.values(c)) assert.ok(v > 450 && v < 750, String(v));
});

test('centro: em cada partida, qualquer um dos dois pode ser sorteado', () => {
  const c = [0, 0, 0];
  for (let n = 0; n < 4000; n++) sorteiaPlano(ids, Math.random, CFG.roteiro, 3)[0].grupos[0].ordem.forEach((q, i, o) => (c[i] += q === [...o].sort()[0]));
  for (const v of c) assert.ok(v > 1500 && v < 2900, String(c));
});

test('roteiro livre: qualquer sequência e número de partidas monta', () => {
  for (const [r, partidas] of [[['simnao'], 1], [['mimica'], 2], [['desenho', 'desenho', 'desenho'], 5], [Array(12).fill('mimica'), 3], [['simnao', 'mimica', 'simnao'], 4], [['impostor'], 2], [['impostor', 'impostor', 'mimica'], 1]]) {
    const plano = sorteiaPlano(ids, Math.random, r, partidas);
    assert.deepEqual(plano.map((b) => b.tipo), r);
    for (const b of plano) if (b.grupos) for (const g of b.grupos) assert.equal(g.ordem.length, partidas);
  }
});

// `usa` diz quantas cartas cada dupla consegue mostrar numa vez.
function joga(usa, vezesQueJoga) {
  const m = { menor: { mimica: 9, desenho: 9, simnao: 9 }, forcadas: 0, repetidas: 0, total: 0, obras: 0 };
  for (let n = 0; n < vezesQueJoga; n++) {
    const p = nova();
    const vistas = new Set();
    p.comecar();
    let vezes = 0;
    while (p.e.fase !== 'final') {
      if (p.e.fase === 'shuffle') p.bora();
      const v = p.e.vez;
      vezes++;
      if (v.jogo === 'impostor') {
        assert.ok(ids.every((x) => p.viu(p.porId.get(v.carta), x)), 'todos conhecem o anime');
        assert.ok(!vistas.has('o' + v.carta), 'anime repetido no impostor');
        vistas.add('o' + v.carta);
        p.distribuir();
        while (v.estado === 'fala') p.falar('');
        for (const id of ids) if (id !== v.impostor && n % 2) p.votar({ quem: id, em: v.impostor });
        p.desmascarar();
        if (n % 2) p.palpite(v.impostor, { id: v.carta });
        assert.equal(p.e.fase, 'resumo');
        p.proximo();
        continue;
      }
      m.menor[v.jogo] = Math.min(m.menor[v.jogo], v.mao.length);
      if (v.jogo === 'simnao') {
        assert.equal(new Set(v.mao.map((id) => p.persPorId.get(id).obra)).size, 6);
        for (const id of v.mao) {
          assert.ok(!vistas.has('p' + id));
          vistas.add('p' + id);
          const c = p.porId.get(p.persPorId.get(id).obra);
          assert.ok(p.viu(c, v.quem));
          m.obras += ids.filter((x) => p.viu(c, x)).length / 6;
        }
        p.escolher(v.mao[2]);
        if (n % 2) p.adivinhou(v.roda[n % 5]), p.passar();
        else while (p.e.fase === 'vez') p.responder('nao'), p.seguir();
      } else {
        vai(p);
        assert.equal(v.mao.length + 1, v.jogo === 'desenho' ? 2 : 3);
        for (let k = usa(); p.e.fase === 'vez'; k--) {
          const c = p.porId.get(v.carta);
          m.total++;
          if (vistas.has(c.id)) m.repetidas++;
          vistas.add(c.id);
          assert.ok(p.viu(c, v.quem));
          if (!p.viu(c, v.dupla)) m.forcadas++;
          k > 1 ? p.acertou(c.id) : p.passar();
        }
      }
      assert.equal(p.e.fase, 'resumo');
      p.proximo();
    }
    assert.equal(vezes, 4 * 2 * 3 + 4 + 6);
    const soma = Object.values(p.e.pontos);
    for (const s of soma) assert.equal(s.total, s.mimica + s.desenho + s.adivinha + s.impostor + s.simnao);
    const grupos = p.e.plano.flatMap((b) => b.grupos ?? []).reduce((a, g) => a + g.pts, 0);
    assert.equal(total(p), 2 * grupos + (n % 2 ? 6 * 6 + 4 * (5 * 2 + 2) : 4 * 3));
    assert.equal(p.visao('tela').ranking[0].pos, 1);
    assert.equal(p.visao('tela').premios.dupla.quem.length, 2);
  }
  const pc = (x) => ((x / m.total) * 100).toFixed(1) + '%';
  console.log(`menor mão ${JSON.stringify(m.menor)}, a dupla não viu ${pc(m.forcadas)}, repetidas ${pc(m.repetidas)}, ${(m.total / vezesQueJoga).toFixed(0)} cartas por jogo, cada personagem é conhecido por ${((m.obras / vezesQueJoga / 36) * 6).toFixed(1)} de 6`);
  return m;
}
test('partida inteira no ritmo normal: mão cheia, sem repetir, tudo visto pelos dois', () => {
  const m = joga(() => 2 + Math.floor(Math.random() * 4), 40);
  assert.deepEqual(m.menor, { mimica: 3, desenho: 6, simnao: 6 });
  assert.ok(m.repetidas / m.total < 0.005);
  assert.ok(m.forcadas / m.total < 0.03);
});
test('pior caso: todas as cartas em todas as vezes ainda dá mão cheia', () => {
  const m = joga(() => 99, 30);
  assert.deepEqual(m.menor, { mimica: 3, desenho: 6, simnao: 6 });
  assert.ok(m.repetidas / m.total < 0.12);
});

test('a carta só aparece para o anfitrião e para quem está no centro', () => {
  const p = dentro('mimica');
  const v = p.e.vez;
  assert.equal(p.visao('host').vez.mao.length, 3);
  for (const id of ids) assert.equal(p.visao('jogador', id).vez.mao, undefined);
  assert.equal(p.visao('jogador', v.quem).vez.carta, undefined);
  p.valendo();
  const titulo = p.porId.get(v.carta).titulo;
  assert.equal(p.visao('host').vez.carta.titulo, titulo);
  assert.equal(p.visao('jogador', v.quem).vez.carta.titulo, titulo);
  for (const id of ids.filter((x) => x !== v.quem)) assert.ok(!JSON.stringify(p.visao('jogador', id)).includes(`"id":${v.carta},`));
  assert.ok(!JSON.stringify(p.visao('tela')).includes(`"id":${v.carta},`));
  p.reiniciar();
});

test('mímica: 90 segundos, três animes valendo 1, 2 e 3, e a ordem das cartas não muda os pontos', () => {
  const p = dentro('mimica');
  const v = p.e.vez;
  assert.equal(v.resta, 90000);
  assert.deepEqual(p.visao('host').vez.mao.map((c) => c.pts), [1, 2, 3]);
  p.naFrente(v.mao[2]);
  assert.deepEqual(p.visao('host').vez.mao.map((c) => c.pts), [1, 2, 3]);
  p.valendo();
  for (const [vale, soma] of [[1, 1], [2, 3], [3, 6]]) {
    assert.equal(p.visao('tela').vez.vale, vale);
    p.acertou(v.carta);
    assert.equal(p.e.pontos[v.quem].mimica, soma);
    assert.equal(p.e.pontos[v.dupla].adivinha, soma);
  }
  assert.equal(p.e.fase, 'resumo');
  assert.equal(p.bloco.grupos[0].pts, 6);
  p.reiniciar();
});

test('pontos pelo número de acertos: dois acertos valem 3, seja qual for a carta que faltou', () => {
  for (const falta of [0, 1, 2]) {
    const p = dentro('mimica');
    p.valendo();
    const v = p.e.vez;
    for (let k = 0; k < 3; k++) {
      assert.equal(p.visao('tela').vez.vale, 1 + v.usadas.filter((u) => u.r === 'acerto').length);
      k === falta ? p.pular(v.carta) : p.acertou(v.carta);
    }
    assert.deepEqual([p.e.pontos[v.quem].mimica, p.e.pontos[v.dupla].adivinha, p.bloco.grupos[0].pts], [3, 3, 3]);
  }
  const p = dentro('desenho');
  vai(p);
  p.pular(p.e.vez.carta);
  p.acertou(p.e.vez.carta);
  assert.equal(p.e.pontos[p.e.vez.quem].desenho, 1);
});

test('corrigir um acerto ajusta os outros da mesma vez, menos o que o anfitrião valorizou à mão', () => {
  const p = dentro('mimica');
  p.valendo();
  const v = p.e.vez;
  const pts = () => [p.e.pontos[v.quem].total, p.e.pontos[v.quem].acertos, p.bloco.grupos[0].pts, ...v.usadas.map((u) => u.pts)];
  p.pular(v.carta);
  p.acertou(v.carta);
  p.acertou(v.carta);
  assert.deepEqual(pts(), [3, 2, 3, 0, 1, 2]);
  p.corrigir({ i: 0, r: 'acerto' }); // a primeira tinha sido pulada por engano
  assert.deepEqual(pts(), [6, 3, 6, 1, 2, 3]);
  p.corrigir({ i: 1, r: 'pulo' });
  assert.deepEqual(pts(), [3, 2, 3, 1, 0, 2]);
  p.corrigir({ i: 2, pts: 9 });
  p.corrigir({ i: 1, r: 'acerto' });
  assert.deepEqual(pts(), [12, 3, 12, 1, 2, 9]);
  p.pontuar({ id: v.quem, v: 50 }); // total posto à mão só recebe a diferença
  p.corrigir({ i: 0, r: 'pulo' });
  assert.deepEqual(pts(), [48, 2, 10, 0, 1, 9]);
  p.desfazer();
  assert.equal(p.e.pontos[v.quem].total, 50);
});

test('roleta: sorteia na primeira partida do bloco; na segunda só avisa quem ainda não foi', () => {
  const p = nova();
  const chamados = [];
  p.aoEvento = (e) => e.e === 'vez' && chamados.push(e);
  p.comecar(so('mimica'));
  p.bora();
  assert.deepEqual([...chamados.at(-1).entre].sort(), [...p.bloco.grupos[0].quem].sort());
  const foi = p.e.vez.quem;
  for (let k = 0; k < 3; k++) p.passar(), p.proximo();
  assert.deepEqual([p.e.partida, p.e.grupo, chamados.at(-1).entre], [1, 0, [p.e.vez.quem]]);
  assert.notEqual(p.e.vez.quem, foi);
  // sortear de novo ou trocar à mão na primeira partida: na segunda vai o outro
  for (let n = 0; n < 20; n++) {
    p.irPara({ bloco: 0 });
    p.bora();
    n % 2 ? p.resortear() : p.centro({ quem: p.e.vez.dupla });
    assert.equal(chamados.at(-1).entre.length, 2);
    assert.deepEqual([p.bloco.grupos[0].ordem[0], new Set(p.bloco.grupos[0].ordem).size], [p.e.vez.quem, 2]);
  }
  p.reiniciar();
});

test('mudar de 3 para 2 partidas no meio deixa os dois da dupla iguais no centro', () => {
  for (let n = 0; n < 100; n++) {
    const p = nova();
    p.comecar({ ...CFG, partidas: 3 });
    p.irPara({ bloco: 0, partida: 1 });
    const antes = p.bloco.grupos.map((g) => g.ordem.slice(0, 2));
    p.regras({ partidas: 2 });
    assert.deepEqual(p.bloco.grupos.map((g) => g.ordem), antes, 'o que já saiu não muda');
    for (const b of p.e.plano.slice(1, 4)) for (const g of b.grupos) assert.deepEqual([...g.ordem].sort(), [...g.quem].sort());
  }
});

test('desenho: o centro escolhe 2 entre 6, na ordem que quiser, e eles valem 1 e 2', () => {
  const p = dentro('desenho');
  const v = p.e.vez;
  const ve = (id) => p.visao('jogador', id).vez;
  assert.equal(ve(v.quem).mao.length, 6);
  for (const quem of [...ids.filter((id) => id !== v.quem).map((id) => ['jogador', id]), ['tela']]) assert.equal(p.visao(...quem).vez.mao, undefined);
  assert.deepEqual([ve(v.dupla).escolhe, ve(v.dupla).faltam], [{ n: 2, ja: 0 }, 2]);
  const [a, b, c] = [v.mao[4], v.mao[1], v.mao[0]];
  p.jogada(v.dupla, { a: 'pegar', id: a }); // só o centro (ou o anfitrião) escolhe
  p.pegar(999999999);
  assert.deepEqual(v.escolhidas, []);
  p.jogada(v.quem, { a: 'pegar', id: a });
  p.valendo(); // falta uma
  assert.equal(v.estado, 'mao');
  p.jogada(v.quem, { a: 'pegar', id: c });
  p.jogada(v.quem, { a: 'pegar', id: b }); // já tem duas
  assert.deepEqual(v.escolhidas, [a, c]);
  p.jogada(v.quem, { a: 'pegar', id: c }); // desiste e troca
  p.pegar(b); // o anfitrião também pode
  assert.deepEqual(p.visao('host').vez.mao.filter((x) => x.ordem).map((x) => [x.id, x.ordem, x.pts]).sort((x, y) => x[1] - y[1]), [[a, 1, 1], [b, 2, 2]]);
  assert.ok(!JSON.stringify(ve(v.dupla)).includes(`"id":${a},`));
  p.valendo();
  assert.deepEqual([v.carta, v.mao, ve(v.quem).mao, ve(v.quem).escolhe], [a, [b], undefined, null]);
  p.palpite(v.dupla, { id: a, n: 0 });
  assert.deepEqual([v.carta, p.visao('tela').vez.vale, p.e.pontos[v.quem].desenho], [b, 2, 1]);
  p.palpite(v.dupla, { id: b, n: 1 });
  assert.deepEqual([p.e.fase, p.e.pontos[v.quem].desenho, p.e.pontos[v.dupla].adivinha], ['resumo', 3, 3]);
  p.reiniciar();
});

test('desenho: trocar quem está no centro dá cartas novas, e trocar ou tirar uma carta desfaz a escolha dela', () => {
  const p = dentro('desenho');
  const era = [...p.e.vez.mao];
  p.pegar(era[0]);
  p.centro({ quem: p.e.vez.dupla });
  let v = p.e.vez;
  assert.deepEqual([v.escolhidas.length, v.mao.length], [0, 6]);
  assert.ok(!v.mao.some((id) => era.includes(id)), 'quem saiu do centro já tinha visto as cartas');
  p.pegar(v.mao[0]);
  p.pegar(v.mao[1]);
  p.trocarCarta({ id: v.mao[0] });
  assert.deepEqual(v.escolhidas, [v.mao[1]]);
  p.tirarCarta({ id: v.mao[1] });
  assert.deepEqual([v.escolhidas, v.mao.length], [[], 5]);
  p.pegar(v.mao[0]);
  p.trocarMao();
  assert.deepEqual(p.e.vez.escolhidas, []);
  p.pegar(p.e.vez.mao[0]);
  p.pegar(p.e.vez.mao[1]);
  p.regras({ desenhos: 1 });
  assert.equal(p.e.vez.escolhidas.length, 1);
  p.valendo();
  assert.deepEqual([p.e.vez.estado, p.e.vez.mao], ['valendo', []]);
  p.desfazer();
  v = p.e.vez;
  assert.deepEqual([v.estado, v.escolhidas.length, v.mao.length], ['mao', 1, 6]);
  p.reiniciar();
});

test('acerto pontua os dois, clique duplo não conta duas vezes e desfazer volta', () => {
  const p = dentro('mimica');
  p.valendo();
  const { quem, dupla, carta } = p.e.vez;
  p.acertou(carta);
  p.acertou(carta);
  assert.equal(p.e.pontos[quem].total, 1);
  assert.equal(p.e.pontos[dupla].adivinha, 1);
  p.desfazer();
  assert.equal(p.e.pontos[quem].total, 0);
  assert.equal(p.e.vez.carta, carta);
  assert.equal(p.e.vez.estado, 'pausa');
  p.pausar();
  assert.equal(p.e.vez.estado, 'valendo');
  p.passar();
  assert.equal(p.e.fase, 'resumo');
  assert.equal(p.e.vez.usadas.at(-1).r, 'pulo');
  p.reiniciar();
});

test('tempo: acaba, ainda aceita o último acerto e fecha a vez', () => {
  let t = 1000;
  const p = dentro('mimica', { agora: () => t });
  p.valendo();
  t += 90000;
  p.acabou();
  assert.equal(p.e.vez.estado, 'tempo');
  const { carta, quem } = p.e.vez;
  p.acertou(carta);
  assert.equal(p.e.fase, 'resumo');
  assert.ok(p.e.pontos[quem].total > 0);
});

test('desenho: só quem está no centro risca, e só com o tempo correndo', () => {
  const p = dentro('desenho');
  const { quem, dupla } = p.e.vez;
  const ini = { a: 'ini', k: 1, f: 'pincel', c: '#ff0000', e: 8, p: [10, 10] };
  assert.equal(p.desenhar(quem, ini), null);
  vai(p);
  assert.equal(p.desenhar(dupla, ini), null);
  assert.ok(p.desenhar(quem, ini));
  assert.equal(p.e.tracos.length, 1);
  p.pular(p.e.vez.carta);
  assert.equal(p.e.tracos.length, 0);
  p.reiniciar();
});

test('sim ou não: só o centro escolhe e responde, e só o centro e o anfitrião sabem quem é', () => {
  const p = dentro('simnao');
  const v = p.e.vez;
  const outro = v.roda[0];
  assert.equal(v.mao.length, 6);
  assert.equal(p.visao('jogador', v.quem).vez.mao.length, 6);
  assert.equal(p.visao('jogador', outro).vez.mao, undefined);
  assert.equal(p.visao('tela').vez.mao, undefined);
  p.jogada(outro, { a: 'escolher', id: v.mao[0] });
  assert.equal(v.carta, null);
  p.jogada(v.quem, { a: 'escolher', id: v.mao[0] });
  assert.equal(v.estado, 'pergunta');
  const nome = p.persPorId.get(v.carta).nome;
  assert.equal(p.visao('jogador', v.quem).vez.carta.titulo, nome);
  assert.equal(p.visao('host').vez.carta.titulo, nome);
  for (const quem of [...v.roda.map((id) => ['jogador', id]), ['tela']]) assert.ok(!JSON.stringify(p.visao(...quem).vez).includes(nome));
  p.jogada(v.roda[1], { a: 'escrever', txt: 'não é a vez' });
  assert.equal(v.texto, '');
  p.jogada(outro, { a: 'escrever', txt: '  É   mulher?  ' });
  p.jogada(outro, { a: 'responder', r: 'sim' });
  assert.equal(v.perguntas.length, 0);
  p.jogada(v.quem, { a: 'responder', r: 'nao' });
  assert.deepEqual(v.perguntas, [{ quem: outro, txt: 'É mulher?', r: 'nao' }]);
  p.jogada(v.quem, { a: 'responder', r: 'sim' });
  assert.deepEqual([v.perguntas.length, v.perguntas[0].r], [1, 'sim']);
  p.jogada(outro, { a: 'seguir' });
  assert.equal(v.da, outro);
  p.jogada(v.quem, { a: 'seguir' });
  assert.equal(v.da, v.roda[1]);
});

test('desenho: só a dupla responde, errar não custa nada e acertar já abre a próxima carta', () => {
  const p = dentro('desenho');
  const v = p.e.vez;
  const eventos = [];
  p.aoEvento = (e) => eventos.push(e);
  p.palpite(v.dupla, { id: v.mao[0], n: 0 });
  assert.equal(v.usadas.length, 0);
  vai(p);
  const certa = v.carta;
  const errada = cartas.find((c) => c.id !== certa).id;
  for (const id of ids.filter((x) => x !== v.dupla)) p.palpite(id, { id: certa, n: 0 });
  p.palpite(v.dupla, { id: 'naruto', n: 0 });
  assert.deepEqual([v.usadas.length, v.palpites.length], [0, 0]);
  p.palpite(v.dupla, { id: errada, n: 0 });
  p.palpite(v.dupla, { id: errada, n: 0 });
  assert.equal(p.visao('tela').vez.palpites.length, 2);
  assert.ok(eventos.every((e) => !JSON.stringify(e).includes(`"${p.porId.get(certa).titulo}"`)));
  p.palpite(v.dupla, { id: certa, n: 0 });
  assert.deepEqual([p.e.pontos[v.quem].desenho, p.e.pontos[v.dupla].adivinha, v.usadas[0].r, v.palpites.length], [1, 1, 'acerto', 0]);
  p.palpite(v.dupla, { id: v.carta, n: 0 }); // chegou atrasado, ainda da carta anterior
  assert.equal(v.usadas.length, 1);
  p.pausar();
  p.palpite(v.dupla, { id: v.carta, n: 1 });
  assert.equal(v.usadas.length, 1);
  p.desfazer();
  p.reiniciar();
});

test('mímica: resposta escrita não existe, e o "não é essa" só avisa', () => {
  const p = dentro('mimica');
  const eventos = [];
  p.aoEvento = (e) => eventos.push(e.e);
  p.recusar();
  assert.deepEqual(eventos, []);
  p.valendo();
  const v = p.e.vez;
  const antes = JSON.stringify([v.carta, v.mao, p.e.pontos]);
  p.palpite(v.dupla, { id: v.carta, n: 0 });
  p.recusar();
  assert.equal(eventos.at(-1), 'errou');
  assert.equal(JSON.stringify([v.carta, v.mao, p.e.pontos]), antes);
  p.reiniciar();
});

test('sim ou não: o primeiro ganha 3, os outros 1, o centro 3, e quem descobriu sai da roda das perguntas', () => {
  const p = dentro('simnao');
  const v = p.e.vez;
  const [a, b, c, d, f] = v.roda;
  const pts = () => [v.quem, a, b, c, d, f].map((id) => p.e.pontos[id].simnao);
  p.escolher(v.mao[3]);
  const nome = p.persPorId.get(v.carta).nome;
  const errado = v.mao[0];
  const eventos = [];
  p.aoEvento = (e) => eventos.push(e);
  // um palpite por resposta
  p.palpite(b, { id: errado });
  p.palpite(b, { id: v.carta });
  assert.deepEqual([v.acertos.length, p.visao('jogador', b).vez.podeTentar, p.visao('jogador', c).vez.podeTentar], [0, false, true]);
  p.palpite(v.quem, { id: v.carta }); // quem está no centro não responde
  assert.equal(v.acertos.length, 0);
  p.responder('sim');
  p.palpite(b, { id: v.carta });
  assert.deepEqual(pts(), [3, 0, 3, 0, 0, 0]);
  // só quem descobriu fica sabendo
  assert.equal(p.visao('jogador', b).vez.carta.titulo, nome);
  for (const quem of [['jogador', a], ['jogador', c], ['tela']]) assert.ok(!JSON.stringify(p.visao(...quem).vez).includes(nome));
  assert.ok(!JSON.stringify(eventos).includes(nome));
  p.seguir();
  assert.equal(v.da, c, 'b já descobriu: a vez pula para c');
  p.palpite(c, { id: v.carta });
  assert.deepEqual([pts(), v.da, v.estado], [[3, 0, 3, 1, 0, 0], d, 'pergunta']);
  p.adivinhou(a);
  p.palpite(d, { id: v.carta });
  assert.equal(p.e.fase, 'vez');
  p.palpite(f, { id: v.carta });
  assert.deepEqual([p.e.fase, pts()], ['resumo', [3, 1, 3, 1, 1, 1]]);
  assert.equal(p.visao('tela').vez.carta.titulo, nome);
  // o anfitrião corrige a ordem
  p.marcaAcerto({ quem: a, lugar: 1 });
  assert.deepEqual(pts(), [3, 3, 1, 1, 1, 1]);
  p.marcaAcerto({ quem: f, lugar: 0 });
  assert.deepEqual(pts(), [3, 3, 1, 1, 1, 0]);
  p.desfazer();
  p.desfazer();
  assert.deepEqual([v.quem, a, b, c, d, f].map((id) => p.e.pontos[id].simnao), [3, 1, 3, 1, 1, 1]);
});

test('sim ou não: acertar o anime vale igual a acertar o personagem, e a dica não diz o nome de nenhum dos dois', () => {
  const p = dentro('simnao');
  const v = p.e.vez;
  const [a, b, c, d] = v.roda;
  p.escolher(v.mao[2]);
  const { obra, nome } = p.persPorId.get(v.carta);
  const { titulo, romaji } = p.porId.get(obra);
  const outra = cartas.find((x) => x.id !== obra);
  p.palpite(a, { obra: outra.id });
  assert.deepEqual(p.visao('tela').vez.palpites, [{ quem: a, txt: outra.titulo, anime: true, n: 0 }]);
  p.palpite(b, { obra });
  p.palpite(c, { id: v.carta });
  assert.deepEqual([b, c, v.quem, a].map((id) => p.e.pontos[id].simnao), [3, 1, 3, 0]);
  p.dica();
  const visto = JSON.stringify(p.visao('jogador', a).vez);
  assert.match(p.visao('tela').vez.dica, /^anime de \d{4} com /);
  for (const x of [nome, titulo, romaji]) assert.ok(!visto.includes(x), x);
  p.palpite(d, { obra: v.carta }); // número de personagem não passa por anime
  p.palpite(d, { id: obra });
  assert.ok(!v.acertos.includes(d));
  p.marcaAcerto({ quem: b, lugar: 0 });
  assert.ok(!v.palpites.some((x) => x.quem === b) && v.palpites.some((x) => x.quem === c && x.certo));
  assert.deepEqual([v.acertos, p.e.pontos[c].simnao, p.e.pontos[b].simnao], [[c], 3, 0]);
  p.reiniciar();
});

test('sim ou não: quem tem lista curta também conhece a maior parte dos personagens sorteados', () => {
  const sabe = Object.fromEntries(ids.map((id) => [id, 0]));
  const N = 60;
  for (let n = 0; n < N; n++) {
    const p = nova();
    for (const c of ids) {
      const mao = p.elenco(c);
      p.e.vistos.push(...mao);
      for (const id of ids) if (id !== c) sabe[id] += mao.filter((x) => p.viu(p.porId.get(p.persPorId.get(x).obra), id)).length / (N * 30);
    }
  }
  for (const id of ids) assert.ok(sabe[id] > 0.65, `${id} ${sabe[id]}`);
});

test('sim ou não: toda dica sai em português, com ano e gênero', () => {
  const p = nova();
  for (const x of p.personagens) assert.match(p.pista(x.id), /^anime de \d{4} com [a-zà-ú, ]+$/);
});

test('sim ou não: depois de 12 perguntas cada um tem um último palpite; sem acerto ninguém ganha', () => {
  const p = dentro('simnao');
  let v = p.e.vez;
  p.escolher(v.mao[0]);
  for (let n = 0; n < 12; n++) {
    assert.deepEqual([p.e.fase, v.da], ['vez', v.roda[n % 5]]);
    p.responder(n % 2 ? 'sim' : 'nao');
    if (n < 11) p.seguir();
  }
  for (const id of v.roda.slice(0, 4)) p.palpite(id, { id: v.mao[1] });
  assert.equal(p.e.fase, 'vez');
  p.palpite(v.roda[4], { id: v.mao[1] });
  assert.deepEqual([p.e.fase, total(p)], ['resumo', 0]);
  p.marcaAcerto({ quem: v.roda[2], lugar: 1 });
  assert.equal(total(p), 6);
  p.marcaAcerto({ quem: v.roda[2], lugar: 0 });
  assert.equal(total(p), 0);
  p.proximo();
  assert.notEqual(p.e.vez.quem, v.quem);
  // último palpite: uns erram, o resto acerta, e a rodada fecha sozinha
  v = p.e.vez;
  p.escolher(v.mao[0]);
  for (let n = 0; n < 12; n++) p.responder('sim'), n < 11 && p.seguir();
  p.palpite(v.roda[0], { id: v.mao[1] });
  for (const id of v.roda.slice(1)) assert.equal(p.e.fase, 'vez'), p.palpite(id, { id: v.carta });
  assert.deepEqual([p.e.fase, total(p)], ['resumo', 3 + 3 + 3]);
  p.passar();
  p.irPara({ bloco: 0, partida: 2 });
  for (const id of ids) p.pontuar({ id, v: 0 });
  // trocar o centro ou o personagem no meio devolve os pontos
  v = p.e.vez;
  p.escolher(v.mao[0]);
  p.adivinhou(v.roda[0]);
  p.trocarCarta({ id: v.carta });
  assert.deepEqual([total(p), v.acertos.length], [0, 0]);
  p.adivinhou(v.roda[0]);
  p.centro({ quem: v.roda[1] });
  assert.deepEqual([total(p), p.e.vez.estado], [0, 'escolha']);
  p.escolher(p.e.vez.mao[0]);
  p.responder('sim');
  p.adivinhou(p.e.vez.roda[3]);
  p.passar();
  assert.deepEqual([p.e.fase, total(p)], ['resumo', 6]);
});

// ---------- impostor ----------
/** Uma rodada de impostor já distribuída, com o impostor escolhido. */
const roda = (o) => {
  const p = dentro('impostor', o);
  p.trocarImpostor({ quem: 'bolo' });
  p.distribuir();
  return p;
};
const inocentes = ids.filter((id) => id !== 'bolo');
const vota = (p, votos) => Object.entries(votos).forEach(([quem, em]) => p.jogada(quem, { a: 'votar', em }));
const falaTudo = (p) => {
  while (p.e.vez.estado === 'fala') p.jogada(p.e.vez.da, { a: 'falar', txt: 'oi' });
};

test('impostor: cada um só sabe de si, e ninguém descobre quem é antes da hora', () => {
  const p = dentro('impostor');
  const eventos = [];
  p.aoEvento = (e) => eventos.push(e);
  const v = () => p.e.vez;
  p.trocarImpostor({ quem: 'bolo' });
  const { titulo: anime, romaji } = p.porId.get(v().carta);
  const segredo = (quem, papel = 'jogador') => {
    const s = JSON.stringify({ ...p.visao(papel, quem), ranking: null });
    return { s, sabeCarta: s.includes(JSON.stringify(romaji)) || s.includes(JSON.stringify(anime)) || s.includes('"id":' + v().carta), sabeQuem: s.includes('"impostor":"') };
  };
  // Antes de distribuir, só o anfitrião sabe.
  for (const id of ids) assert.deepEqual([segredo(id).sabeCarta, segredo(id).sabeQuem, p.visao('jogador', id).vez.sou], [false, false, undefined]);
  assert.equal(p.visao('host').vez.impostor, 'bolo');
  p.distribuir();
  const confere = () => {
    for (const id of inocentes) assert.deepEqual([segredo(id).sabeCarta, segredo(id).sabeQuem, p.visao('jogador', id).vez.sou, p.visao('jogador', id).vez.genero], [true, false, 'inocente', undefined]);
    const eu = p.visao('jogador', 'bolo');
    assert.deepEqual([segredo('bolo').sabeCarta, segredo('bolo').sabeQuem, eu.vez.sou, eu.plano, eu.vez.votos], [false, false, 'impostor', undefined, undefined]);
    assert.match(eu.vez.genero, /^(ação|comédia|drama)$/); // a dica é um gênero só, e dos mais amplos
    const tela = segredo(undefined, 'tela');
    assert.deepEqual([tela.sabeCarta, tela.sabeQuem, p.visao('tela').vez.sou, p.visao('tela').vez.votos], [false, false, undefined, undefined]);
  };
  confere();
  falaTudo(p);
  assert.equal(v().estado, 'voto');
  vota(p, { bolo: 'shin', shin: 'bolo', zero: 'bolo' });
  confere();
  assert.deepEqual([p.visao('jogador', 'shin').vez.meuVoto, p.visao('jogador', 'zero').vez.votaram], ['bolo', ['bolo', 'shin', 'zero']]);
  // Nenhum aviso para as telas entrega o impostor nem o voto de ninguém.
  assert.ok(eventos.every((e) => e.e === 'pergunta' ? v().roda.includes(e.quem) : !/bolo|shin/.test(JSON.stringify(e))), JSON.stringify(eventos));
  p.desmascarar();
  // Pego: todos sabem quem é, mas o anime continua escondido até o chute.
  assert.deepEqual([v().estado, p.visao('jogador', 'shin').vez.impostor, segredo('bolo').sabeCarta, segredo(undefined, 'tela').sabeCarta], ['chute', 'bolo', false, false]);
  p.jogada('bolo', { a: 'nada' });
  p.palpite('bolo', { id: cartas.find((x) => x.titulo !== anime).id });
  assert.deepEqual([p.e.fase, segredo('bolo').sabeCarta, segredo(undefined, 'tela').sabeCarta], ['resumo', true, true]);
});

test('impostor: todos falam uma vez por volta, só na própria vez, e depois votam', () => {
  const p = roda();
  const v = p.e.vez;
  assert.deepEqual([...v.roda].sort(), [...ids].sort());
  p.jogada(v.roda[3], { a: 'falar', txt: 'furei a fila' });
  assert.equal(v.palavras.length, 0);
  p.jogada(v.roda[0], { a: 'falar', txt: 'x'.repeat(90) });
  assert.equal(v.palavras[0].txt.length, 40);
  p.falar('', 0); // clique duplo do anfitrião: a tela ainda mostrava a fala anterior
  assert.equal(v.palavras.length, 1);
  assert.equal(v.da, v.roda[1]);
  // O anfitrião chama outra pessoa antes: quem ficou para trás fala no fim da mesma volta.
  p.vezDe({ id: v.roda[3] });
  const ordem = [];
  while (v.estado === 'fala') {
    ordem.push(v.roda.indexOf(v.da));
    p.falar('');
  }
  assert.deepEqual(ordem.slice(0, 5), [3, 4, 5, 1, 2]);
  for (const id of ids) assert.equal(v.palavras.filter((x) => x.quem === id).length, 2);
  assert.equal(v.estado, 'voto');
  p.jogada('shin', { a: 'votar', em: 'shin' });
  p.jogada('shin', { a: 'votar', em: 'ninguem' });
  assert.deepEqual(v.votos, {});
  p.jogada('shin', { a: 'votar', em: 'zero' });
  p.jogada('shin', { a: 'votar', em: 'bolo' });
  assert.deepEqual(v.votos, { shin: 'bolo' });
});

test('impostor: voto certo vale 2, escapar vale 3, e pego que acerta o anime ganha 2', () => {
  const pontos = (p) => Object.fromEntries(ids.map((id) => [id, p.e.pontos[id].total]).filter(([, n]) => n));
  const [a, b, c, d, e] = inocentes;
  // Mais votado: pego, e adivinha.
  let p = roda();
  falaTudo(p);
  vota(p, { [a]: 'bolo', [b]: 'bolo', [c]: a, bolo: a, [d]: 'bolo' });
  p.desmascarar();
  assert.deepEqual([p.e.vez.estado, pontos(p)], ['chute', { [a]: 2, [b]: 2, [d]: 2 }]);
  p.palpite(a, { id: p.e.vez.carta }); // só o impostor responde
  assert.equal(p.e.vez.estado, 'chute');
  p.palpite('bolo', { id: p.e.vez.carta });
  assert.deepEqual([p.e.fase, pontos(p)], ['resumo', { [a]: 2, [b]: 2, [d]: 2, bolo: 2 }]);
  // O anfitrião corrige depois: o chute não valeu, e um voto muda. O impostor passa a escapar por empate.
  p.marcaChute({ certo: false });
  assert.deepEqual(pontos(p), { [a]: 2, [b]: 2, [d]: 2 });
  p.votar({ quem: b, em: a });
  assert.deepEqual(pontos(p), { [a]: 2, [d]: 2, bolo: 3 });
  p.desfazer();
  p.desfazer();
  assert.deepEqual(pontos(p), { [a]: 2, [b]: 2, [d]: 2, bolo: 2 });
  assert.equal(p.e.pontos.bolo.acertos, 1);
  // Empate: escapa, e quem votou certo ganha mesmo assim.
  p = roda();
  falaTudo(p);
  vota(p, { [a]: 'bolo', [b]: 'bolo', [c]: e, [d]: e });
  p.desmascarar();
  assert.deepEqual([p.e.fase, p.visao('tela').vez.pego, pontos(p)], ['resumo', false, { [a]: 2, [b]: 2, bolo: 3 }]);
  // Ninguém votou: escapa.
  p = roda();
  p.votacao();
  p.desmascarar();
  assert.deepEqual(pontos(p), { bolo: 3 });
  // Pego e errou: nada para o impostor. O clique duplo em revelar não paga duas vezes.
  p = roda();
  p.votacao();
  vota(p, { [a]: 'bolo' });
  p.desmascarar();
  p.desmascarar();
  p.marcaChute({ certo: false });
  assert.deepEqual(pontos(p), { [a]: 2 });
  // Corrigir o voto durante o chute pode salvar o impostor na hora.
  p = roda();
  p.votacao();
  vota(p, { [a]: 'bolo' });
  p.desmascarar();
  p.votar({ quem: a, em: null });
  assert.deepEqual([p.e.fase, pontos(p)], ['resumo', { bolo: 3 }]);
});

test('impostor: o anfitrião troca o impostor, o anime e as palavras, e pode passar a rodada', () => {
  const p = roda();
  const v = () => p.e.vez;
  const era = v().carta;
  p.falar('pirata');
  p.corrigePalavra({ i: 0, txt: 'cozinheiro' });
  assert.equal(v().palavras[0].txt, 'cozinheiro');
  p.corrigePalavra({ i: 0, tira: true });
  assert.equal(v().palavras.length, 0);
  // Trocar depois de distribuir recomeça a rodada, com outro anime.
  p.trocarImpostor({ quem: 'zero' });
  assert.deepEqual([v().impostor, v().estado, v().carta !== era], ['zero', 'pronto', true]);
  const outro = cartas.find((c) => c.titulo.startsWith('Hunter x Hunter')) ?? cartas[5];
  p.trocarCarta({ por: outro.id });
  assert.deepEqual([v().carta, v().impostor], [outro.id, 'zero']);
  p.resortear();
  assert.deepEqual([ids.includes(v().impostor), v().carta], [true, outro.id]); // sorteio puro: pode sair a mesma pessoa
  // O que é das duplas não faz nada aqui.
  for (const f of ['trocarMao', 'maisCarta', 'valendo', 'recusar']) p[f]({});
  p.centro({ quem: 'shin' });
  p.tempo({ d: 10 });
  p.pular(outro.id);
  p.acertou(outro.id);
  assert.deepEqual([v().estado, v().carta, total(p)], ['pronto', outro.id, 0]);
  p.distribuir();
  p.passar();
  assert.deepEqual([p.e.fase, total(p), p.visao('tela').vez.aberto], ['resumo', 0, false]);
  p.proximo();
  assert.deepEqual([p.e.fase, p.e.partida, v().estado], ['vez', 1, 'pronto']);
});

test('impostor: o sorteio é puro, com a mesma chance para os seis em toda rodada', () => {
  const N = 1500;
  const vezes = Object.fromEntries(ids.map((id) => [id, 0]));
  const animes = new Set();
  let [repetiu, quartaRepete] = [0, 0];
  for (let n = 0; n < N; n++) {
    const p = dentro('impostor');
    const foram = [];
    const saiu = [];
    while (p.e.fase !== 'final') {
      foram.push(p.e.vez.impostor);
      saiu.push(p.e.vez.carta);
      vezes[p.e.vez.impostor]++;
      p.distribuir();
      p.passar();
      p.proximo();
    }
    assert.equal(new Set(saiu).size, 4, 'anime repetido');
    for (const id of saiu) assert.ok(ids.every((q) => p.viu(p.porId.get(id), q)), 'anime que alguém não conhece');
    saiu.forEach((id) => animes.add(id));
    for (let i = 1; i < 4; i++) repetiu += foram[i] === foram[i - 1];
    quartaRepete += foram.slice(0, 3).includes(foram[3]);
  }
  // Sem memória: repete em 1 de cada 6 rodadas, e quem já foi nas três primeiras sai na quarta tanto quanto o acaso manda (1 - (5/6)³ = 42%).
  const pct = (x, de) => (100 * x) / de;
  console.log(`impostor: repete logo em seguida ${pct(repetiu, 3 * N).toFixed(1)}% (acaso 16.7%), a 4ª rodada cai em quem já foi ${pct(quartaRepete, N).toFixed(1)}% (acaso 42.1%), ${animes.size} animes`);
  assert.ok(Math.abs(pct(repetiu, 3 * N) - 16.7) < 3);
  assert.ok(Math.abs(pct(quartaRepete, N) - 42.1) < 6);
  for (const n of Object.values(vezes)) assert.ok(Math.abs(pct(n, 4 * N) - 16.7) < 2.5, JSON.stringify(vezes));
});

test('impostor: a rodada salva quando o jogo ainda era sobre personagens continua, agora sobre o anime', () => {
  const p = roda();
  const s = JSON.parse(JSON.stringify(p.e));
  const x = personagens.find((q) => p.porId.has(q.obra));
  s.vez.carta = x.id;
  delete s.cfg.impDica;
  delete s.plano[0].animes;
  s.plano[0].foram = ['bolo'];
  const q = nova({ salvo: s });
  assert.deepEqual([q.e.vez.estado, q.e.vez.carta, q.e.vez.impostor, q.e.cfg.impDica], ['fala', x.obra, 'bolo', 1]);
  assert.equal(q.visao('jogador', 'shin').vez.carta.titulo, q.porId.get(x.obra).titulo);
  // Sem dica nenhuma, o impostor não recebe gênero; com três, recebe os três.
  q.regras({ impDica: 0 });
  assert.equal(q.visao('jogador', 'bolo').vez.genero, '');
  q.regras({ impDica: 3 });
  assert.match(q.visao('jogador', 'bolo').vez.genero, / e /);
});

test('impostor: regras mudam no meio, e a partida salva antes dele existir continua', () => {
  const p = dentro('impostor');
  p.regras({ impRodadas: 2, impVoltas: 1 });
  assert.equal(p.tamanho(), 2);
  p.distribuir();
  for (let i = 0; i < 6; i++) p.falar('');
  assert.equal(p.e.vez.estado, 'voto');
  const salvo = JSON.parse(JSON.stringify(p.e));
  assert.equal(nova({ salvo }).e.vez.estado, 'voto');
  p.irPara({ bloco: 0, partida: 1 });
  assert.equal(nova({ salvo: JSON.parse(JSON.stringify(p.e)) }).e.partida, 1);
  // Como era antes: sem o tipo, sem as regras e sem a coluna de pontos.
  const velha = nova();
  velha.comecar(so('mimica', 'simnao'));
  velha.bora();
  const s = JSON.parse(JSON.stringify(velha.e));
  for (const k of Object.keys(s.cfg)) if (k.startsWith('imp')) delete s.cfg[k];
  for (const x of Object.values(s.pontos)) delete x.impostor;
  const q = nova({ salvo: s });
  assert.deepEqual([q.e.fase, q.e.vez.jogo, q.e.plano.length, q.e.cfg.impRodadas, q.e.pontos.shin.impostor, q.e.cfg.roteiro], ['vez', 'mimica', 2, 4, 0, CFG.roteiro]);
  q.roteiro({ poe: 'impostor' });
  q.roteiro({ move: 2, d: -1 });
  assert.deepEqual(q.e.plano.map((b) => b.tipo), ['mimica', 'impostor', 'simnao']);
  q.irPara({ bloco: 1 });
  q.bora();
  q.distribuir();
  q.votacao();
  q.votar({ quem: 'shin', em: q.e.vez.impostor === 'zero' ? 'bolo' : 'zero' });
  q.desmascarar();
  assert.ok(ids.some((id) => q.e.pontos[id].impostor > 0));
});

test('caixa de resposta: acha todo anime pelo nome em inglês e em japonês, e entende apelido e erro', () => {
  const A = indice(cartas.map((c) => [c.id, c.titulo, c.romaji, c.nomes ?? []]), true);
  const P = indice(personagens.map((x) => [x.id, x.nome, '', x.nomes ?? []]), false);
  for (const c of cartas) for (const q of [c.titulo, c.romaji, c.titulo.toUpperCase()]) assert.equal(procura(A, q)[0]?.id, c.id, q);
  for (const x of personagens.filter((_, i) => i % 6 === 0)) assert.ok(procura(P, x.nome).some((y) => y.id === x.id), x.nome);
  for (const [q, certo] of [['aot', 'Shingeki no Kyojin'], ['進撃の巨人', 'Shingeki no Kyojin'], ['kimetso no yaiba', 'Kimetsu no Yaiba'], ['rezero', 'Re:Zero kara Hajimeru Isekai Seikatsu'], ['5toubun', 'Go-toubun no Hanayome']]) assert.equal(cartas.find((c) => c.id === procura(A, q)[0].id).romaji, certo, q);
  assert.deepEqual([procura(A, '  '), procura(A, 'xxxxx')], [[], []]);
  // no sim ou não a mesma caixa tem personagens e animes
  const T = mistura(P, A);
  assert.equal(T.length, P.length + A.length);
  assert.equal(new Set(T.map((x) => x.chave)).size, T.length);
  for (const c of cartas.filter((_, i) => i % 4 === 0)) assert.ok(procura(T, c.titulo).slice(0, 8).some((y) => y.tipo === 'obra' && y.id === c.id), c.titulo);
  for (const x of personagens.filter((_, i) => i % 6 === 0)) assert.ok(procura(T, x.nome).some((y) => y.tipo === 'id' && y.id === x.id), x.nome);
});

test('anfitrião muda tudo na vez: tempo, centro, cartas, valor e resultado', () => {
  let t = 0;
  const p = dentro('mimica', { agora: () => t });
  let v = p.e.vez;
  const [a, b] = [v.quem, v.dupla];
  p.centro({ quem: b });
  assert.deepEqual([p.e.vez.quem, p.e.vez.dupla], [b, a]);
  const fora = ids.find((x) => x !== a && x !== b);
  p.centro({ quem: fora });
  assert.deepEqual([p.e.vez.quem, p.e.vez.dupla], [fora, a]);
  p.desfazer();
  v = p.e.vez;
  const era = v.mao[1];
  p.trocarCarta({ id: era });
  assert.ok(!v.mao.includes(era) && v.mao.length === 3 && nivel(p.porId.get(v.mao[1])) === nivel(p.porId.get(era)));
  const escolhida = cartas.find((c) => !v.mao.includes(c.id)).id;
  p.trocarCarta({ id: v.mao[0], por: escolhida });
  assert.equal(v.mao[0], escolhida);
  p.maisCarta();
  assert.equal(v.mao.length, 4);
  p.tirarCarta({ id: v.mao[3] });
  p.tempo({ para: 40 });
  assert.equal(p.resta(), 40000);
  p.valendo();
  t += 10000;
  p.tempo({ d: 15 });
  assert.equal(p.resta(), 45000);
  p.valer({ v: 5 });
  assert.equal(p.visao('tela').vez.vale, 5);
  p.trocarCarta({ id: v.carta });
  assert.equal(p.valeAgora(), 5);
  p.acertou(v.carta);
  assert.equal(p.e.pontos[v.quem].total, 5);
  p.corrigir({ i: 0, r: 'pulo' });
  assert.equal(total(p), 0);
  p.corrigir({ i: 0, r: 'acerto', pts: 2 });
  assert.equal(p.e.pontos[v.dupla].adivinha, 2);
  t += 99999;
  p.acabou();
  p.tempo({ d: 20 });
  assert.deepEqual([v.estado, p.resta()], ['pausa', 20000]);
  p.reiniciar();
});

test('anfitrião muda tudo na partida: grupos, pontos, ir e voltar, roteiro e regras', () => {
  const p = nova();
  p.comecar();
  const [ga, gb] = p.bloco.grupos;
  const [x, y] = [ga.quem[0], gb.quem[1]];
  p.trocarLugar({ a: x, b: y });
  assert.ok(p.bloco.grupos[0].quem.includes(y) && p.bloco.grupos[1].quem.includes(x) && p.bloco.grupos[0].ordem.every((q) => p.bloco.grupos[0].quem.includes(q)));
  p.pontuar({ id: x, v: 17 });
  p.ajustar(x, -2);
  p.placarGrupo({ n: 1, v: 8 });
  assert.deepEqual([p.e.pontos[x].total, p.bloco.grupos[1].pts], [15, 8]);
  p.irPara({ bloco: 3, partida: 1, grupo: 1 });
  assert.deepEqual([p.e.fase, p.e.bloco, p.e.partida, p.e.vez.jogo], ['vez', 3, 1, 'desenho']);
  p.irPara({ bloco: 99 });
  p.irPara({ bloco: 4 });
  assert.deepEqual([p.e.fase, p.bloco.tipo], ['shuffle', 'impostor']);
  p.irPara({ bloco: 0, partida: 1 });
  p.roteiro({ poe: 'mimica' });
  p.roteiro({ move: 6, d: -1 });
  assert.deepEqual(p.e.plano.map((b) => b.tipo), ['mimica', 'desenho', 'mimica', 'desenho', 'impostor', 'mimica', 'simnao']);
  p.roteiro({ tira: 0 });
  p.roteiro({ tira: 1 });
  assert.deepEqual(p.e.plano.map((b) => b.tipo), ['mimica', 'mimica', 'desenho', 'impostor', 'mimica', 'simnao']);
  p.regras({ mimica: 60, partidas: 4, cartasMimica: 5, premio: 4, perguntas: 'abc' });
  assert.deepEqual([p.e.vez.resta, p.tamanho(), p.e.cfg.premio, p.e.cfg.perguntas], [60000, 4, 4, 12]);
  p.encerrar();
  assert.equal(p.visao('tela').fase, 'final');
  p.desfazer();
  assert.equal(p.e.fase, 'vez');
  p.reiniciar();
  assert.deepEqual([p.e.fase, p.e.cfg.mimica], ['lobby', 60]);
});

test('sortear de novo no meio não repete as duplas que já jogaram', () => {
  for (let n = 0; n < 40; n++) {
    const p = nova();
    p.comecar();
    const ja = new Set(p.bloco.grupos.map((g) => [...g.quem].sort().join()));
    p.irPara({ bloco: 1 });
    p.sortear();
    for (const g of p.bloco.grupos) assert.ok(!ja.has([...g.quem].sort().join()));
    assert.equal(p.e.plano.length, 6);
  }
});

test('estado salvo volta pausado, e o de uma versão antiga é ignorado', () => {
  const p = dentro('mimica');
  p.valendo();
  const salvo = JSON.parse(JSON.stringify(p.e));
  const q = nova({ salvo });
  assert.equal(q.e.vez.estado, 'pausa');
  assert.equal(q.e.vez.carta, p.e.vez.carta);
  assert.equal(nova({ salvo: { ...salvo, v: undefined } }).e.fase, 'lobby');
  p.reiniciar();
});
