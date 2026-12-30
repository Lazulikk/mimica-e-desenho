// O modo em que a partida anda sozinha e o anfitrião joga junto, com quatro pessoas (ou seis).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CFG, Partida, sorteiaPlano } from '../jogo.mjs';

const le = (f) => JSON.parse(readFileSync(new URL('../' + f, import.meta.url)));
const elenco = le('jogadores.json');
const [cartas, personagens] = [le('dados/cartas.json'), le('dados/personagens.json')];
const QUATRO = ['bolo', 'ryusukr', 'g4ston', 'minps'];
const nova = (o = {}) => new Partida({ jogadores: elenco.jogadores, anfitriao: elenco.anfitriao, quarteto: elenco.quarteto, cartas, personagens, ...o });
/** Uma partida automática já começada, com relógio de mentira. */
function auto({ roteiro = CFG.roteiro, gente, ...o } = {}) {
  let t = 1000;
  const p = nova({ agora: () => t, ...o });
  p.passa = (ms) => (t += ms);
  p.modo({ auto: true, gente });
  p.comecar({ roteiro });
  return p;
}
const visoes = (p) => Object.fromEntries([...p.ids.map((id) => [id, p.visao(id === 'minps' ? 'host' : 'jogador', id)]), ['tela', p.visao('tela', null)]]);

test('modo de quatro: já vem com os três amigos marcados e o anfitrião dentro', () => {
  const p = nova();
  assert.equal(p.ids.length, 6);
  p.modo({ auto: true });
  assert.deepEqual([...p.ids].sort(), [...QUATRO].sort());
  assert.deepEqual(Object.keys(p.e.pontos).sort(), [...QUATRO].sort());
  p.modo({ gente: ['shin', 'zero'] }); // o anfitrião não sai, e com três não começa
  assert.deepEqual(p.ids, ['shin', 'zero', 'minps']);
  p.comecar();
  assert.equal(p.e.fase, 'lobby');
  p.modo({ gente: ['shin', 'zero', 'adailton', 'ninguem'] });
  assert.equal(p.ids.length, 4);
  p.modo({ auto: false });
  assert.deepEqual([p.ids.length, p.ids.includes('minps'), p.e.auto], [6, false, false]);
  p.modo({ auto: true });
  p.comecar();
  assert.equal(p.e.fase, 'shuffle');
  p.modo({ auto: false }); // no meio da partida não muda
  assert.equal(p.e.auto, true);
  p.reiniciar();
  assert.deepEqual([p.e.auto, p.ids.length, p.e.fase], [true, 4, 'lobby']);
});

test('quatro pessoas: as três duplas possíveis saem antes de repetir, e todos vão ao centro o mesmo tanto', () => {
  for (let n = 0; n < 1500; n++) {
    const plano = sorteiaPlano(QUATRO);
    const vezes = {};
    const blocos = plano.filter((b) => b.grupos);
    for (const b of blocos) {
      assert.deepEqual(b.grupos.map((g) => g.letra), ['A', 'B']);
      assert.equal(new Set(b.grupos.flatMap((g) => g.quem)).size, 4);
      for (const g of b.grupos) for (const q of g.ordem) vezes[q + b.tipo] = (vezes[q + b.tipo] ?? 0) + 1;
    }
    assert.equal(new Set(blocos.slice(0, 3).map((b) => b.grupos.map((g) => [...g.quem].sort().join()).sort().join('/'))).size, 3);
    for (const id of QUATRO) assert.deepEqual([vezes[id + 'mimica'], vezes[id + 'desenho']], [2, 2]);
    assert.deepEqual([...plano.at(-1).ordem].sort(), [...QUATRO].sort());
  }
});

test('partida automática inteira: ninguém clica em nada e ela chega ao fim', () => {
  for (const gente of [undefined, ['shin', 'zero', 'bolo', 'ryusukr', 'g4ston']]) {
    const p = auto({ gente });
    let passos = 0;
    while (p.e.fase !== 'final') {
      assert.ok(++passos < 900, 'travou em ' + JSON.stringify([p.e.fase, p.e.vez?.jogo, p.e.vez?.estado]));
      if (p.e.vez?.estado === 'valendo' && p.e.fase === 'vez') {
        assert.equal(p.e.piloto, null);
        p.passa(p.resta());
        p.acabou();
      } else {
        assert.ok(p.e.piloto?.fim > 0, 'toda etapa tem hora para acabar');
        p.passa(p.e.piloto.total);
        p.avancar();
      }
    }
    assert.equal(p.visao('tela').ranking.length, gente ? 6 : 4);
    p.reiniciar();
  }
});

test('o anfitrião que joga recebe exatamente o que um jogador receberia: nada de carta, impostor ou plano antes da hora', () => {
  for (let n = 0; n < 25; n++) {
    const p = auto();
    for (let passos = 0; p.e.fase !== 'final' && passos < 900; passos++) {
      const v = p.e.vez;
      const todas = visoes(p);
      for (const [id, x] of Object.entries(todas)) {
        assert.deepEqual([x.plano, x.podeDesfazer], [undefined, undefined]);
        if (id === 'minps') assert.deepEqual(x, p.visao('jogador', 'minps'));
        if (p.e.fase !== 'vez') continue;
        const y = x.vez;
        if (v.jogo === 'mimica') assert.deepEqual([!!y.carta, !!y.mao], [id === v.quem && v.estado !== 'mao', false]);
        if (v.jogo === 'desenho') assert.deepEqual([!!y.carta, !!y.mao], [id === v.quem && v.estado !== 'mao', id === v.quem && v.estado === 'mao']);
        if (v.jogo === 'simnao') assert.deepEqual([!!y.carta, !!y.mao], [!!v.carta && (id === v.quem || v.acertos.includes(id)), id === v.quem && v.estado === 'escolha']);
        if (v.jogo === 'impostor') {
          assert.equal(!!y.impostor, v.aberto);
          assert.equal(!!y.carta, v.estado !== 'pronto' && id !== 'tela' && id !== v.impostor);
          assert.equal(!!y.genero, v.estado !== 'pronto' && id === v.impostor);
        }
      }
      if (v?.estado === 'valendo') Math.random() < 0.6 ? p.palpite(v.dupla, { id: v.carta, n: v.usadas.length }) : p.acabou();
      else if (v?.jogo === 'simnao' && v.estado === 'pergunta') Math.random() < 0.2 ? p.palpite(v.roda[1], { id: v.carta }) : p.jogada(v.quem, { a: 'responder', r: 'sim' });
      else if (v?.estado === 'voto') p.ids.forEach((id, i, l) => p.jogada(id, { a: 'votar', em: Math.random() < 0.5 && id !== v.impostor ? v.impostor : l[(i + 1) % l.length] })), p.avancar();
      else p.avancar();
    }
    assert.equal(p.e.fase, 'final');
  }
});

test('no meio da partida automática, os comandos que mostram ou mudam carta não valem para o anfitrião', () => {
  const p = auto();
  for (const t of ['pausar', 'avancar', 'encerrar', 'reiniciar', 'ajustar', 'pontuar']) assert.ok(p.permite(t), t);
  for (const t of ['desfazer', 'acertou', 'pular', 'trocarCarta', 'trocarMao', 'centro', 'irPara', 'trocarImpostor', 'votar', 'desmascarar', 'marcaChute', 'adivinhou', 'dica', 'modo', 'regras', 'roteiro', 'valendo']) assert.ok(!p.permite(t), t);
  p.reiniciar();
  assert.ok(p.permite('regras') && p.permite('modo') && p.permite('comecar'));
  const m = nova();
  m.comecar();
  assert.ok(m.permite('desfazer') && m.permite('acertou'), 'no modo de sempre, o anfitrião comanda tudo');
});

test('mímica automática: a dupla escreve e o jogo confere, e quem faz a mímica também confirma ou pula', () => {
  const p = auto({ roteiro: ['mimica'] });
  p.avancar();
  const v = p.e.vez;
  p.jogada(v.dupla, { a: 'valendo' });
  assert.equal(v.estado, 'mao', 'só quem está no centro começa');
  p.jogada(v.quem, { a: 'valendo' });
  assert.deepEqual([v.estado, p.e.piloto], ['valendo', null]);
  const fora = p.ids.find((id) => ![v.quem, v.dupla].includes(id));
  p.palpite(fora, { id: v.carta, n: 0 });
  p.palpite(v.quem, { id: v.carta, n: 0 });
  p.jogada(v.dupla, { a: 'acertou', carta: v.carta });
  assert.equal(v.usadas.length, 0);
  p.palpite(v.dupla, { id: v.mao[0], n: 0 });
  assert.equal(p.visao('jogador', fora).vez.palpites.length, 1);
  p.palpite(v.dupla, { id: v.carta, n: 0 });
  assert.deepEqual([p.e.pontos[v.quem].total, p.e.pontos[v.dupla].total], [1, 1]);
  p.jogada(v.quem, { a: 'acertou', carta: v.carta });
  assert.deepEqual([p.e.pontos[v.quem].total, p.e.pontos[v.dupla].total], [3, 3]);
  p.jogada(v.quem, { a: 'pular', carta: v.carta });
  assert.deepEqual([p.e.fase, p.e.pontos[v.quem].total], ['resumo', 3]);
});

test('mímica do modo de sempre continua sem resposta escrita e sem botão para quem está no centro', () => {
  const p = nova();
  p.comecar({ roteiro: ['mimica'] });
  p.bora();
  const v = p.e.vez;
  p.jogada(v.quem, { a: 'valendo' });
  assert.equal(v.estado, 'mao');
  p.valendo();
  p.palpite(v.dupla, { id: v.carta, n: 0 });
  p.jogada(v.quem, { a: 'acertou', carta: v.carta });
  assert.equal(v.usadas.length, 0);
});

test('desenho automático: quem não escolhe a tempo recebe os animes que faltam, e o tempo fecha a vez sozinho', () => {
  const p = auto({ roteiro: ['desenho'] });
  p.avancar();
  let v = p.e.vez;
  p.jogada(v.quem, { a: 'pegar', id: v.mao[3] });
  const primeira = v.mao[3];
  p.avancar();
  assert.deepEqual([v.estado, v.carta, v.mao.length], ['valendo', primeira, 1]);
  p.acabou();
  assert.deepEqual([p.e.fase, v.usadas.length, v.usadas[0].r], ['resumo', 1, 'pulo']);
  p.avancar();
  v = p.e.vez;
  p.jogada(v.quem, { a: 'pegar', id: v.mao[0] });
  const longa = p.e.piloto.total;
  p.jogada(v.quem, { a: 'pegar', id: v.mao[1] });
  assert.ok(p.e.piloto.total < longa, 'escolheu tudo: começa logo');
  p.jogada(v.quem, { a: 'pegar', id: v.mao[1] });
  assert.equal(p.e.piloto.total, longa, 'desistiu de uma: ganha tempo de novo');
});

test('impostor automático: todos votaram, revela; a contagem de falar recomeça a cada pessoa', () => {
  const p = auto({ roteiro: ['impostor'] });
  p.avancar();
  p.avancar();
  const v = p.e.vez;
  assert.equal(v.roda.length, 4);
  p.passa(20000);
  assert.equal(p.visao('tela').piloto.resta, 25000);
  p.jogada(v.da, { a: 'falar', txt: 'forte', n: 0 });
  assert.equal(p.visao('tela').piloto.resta, 45000);
  for (let n = 1; n < 8; n++) p.jogada(v.da, { a: 'falar', txt: '', n });
  assert.equal(v.estado, 'voto');
  const [a, b, c] = v.roda.filter((id) => id !== v.impostor);
  for (const id of [a, b, c]) p.jogada(id, { a: 'votar', em: v.impostor });
  assert.equal(p.e.piloto.total, 60000);
  p.jogada(v.impostor, { a: 'votar', em: a });
  assert.equal(p.e.piloto.total, 4000);
  p.avancar();
  assert.equal(v.estado, 'chute');
  p.palpite(v.impostor, { id: v.carta });
  assert.deepEqual([p.e.fase, p.e.pontos[a].total, p.e.pontos[v.impostor].total], ['resumo', 2, 2]);
});

test('sim ou não automático: quem não pergunta passa a vez, e uma volta inteira parada encerra a rodada', () => {
  const p = auto({ roteiro: ['simnao'] });
  p.avancar();
  p.avancar();
  const v = p.e.vez;
  assert.deepEqual([v.estado, v.roda.length, !!v.carta], ['pergunta', 3, true]);
  const primeiro = v.da;
  p.avancar();
  assert.notEqual(v.da, primeiro);
  assert.equal(v.perguntas.length, 0);
  p.jogada(v.quem, { a: 'responder', r: 'nao' });
  assert.equal(v.puladas, 0);
  p.avancar();
  for (let k = 0; k < 4; k++) assert.equal(p.e.fase, 'vez'), p.avancar();
  assert.equal(p.e.fase, 'resumo');
});

test('pausa: segura a contagem de qualquer etapa e devolve o que faltava', () => {
  const p = auto({ roteiro: ['mimica'] });
  p.passa(4000);
  p.pausar();
  assert.deepEqual([p.visao('tela').parado, p.visao('tela').piloto.resta], [true, 10000]);
  p.passa(60000);
  assert.equal(p.visao('tela').piloto.resta, 10000);
  p.pausar();
  p.passa(3000);
  assert.deepEqual([p.visao('tela').parado, p.visao('tela').piloto.resta], [false, 7000]);
  p.avancar();
  p.jogada(p.e.vez.quem, { a: 'valendo' });
  p.passa(5000);
  p.pausar();
  assert.deepEqual([p.e.vez.estado, p.resta(), p.visao('tela').parado], ['pausa', 85000, true]);
  p.pausar();
  assert.deepEqual([p.e.vez.estado, p.visao('tela').parado], ['valendo', false]);
});

test('o servidor reiniciou no meio: a partida automática volta parada, no mesmo ponto, e segue quando o anfitrião continua', () => {
  const p = auto({ roteiro: ['impostor'] });
  p.avancar();
  p.avancar();
  const volta = nova({ salvo: JSON.parse(JSON.stringify(p.e)) });
  assert.deepEqual([volta.e.auto, volta.ids.length, volta.e.vez.estado, volta.e.parado, volta.e.piloto.fim], [true, 4, 'fala', true, null]);
  assert.equal(volta.visao('host', 'minps').parado, true);
  volta.pausar();
  assert.ok(volta.e.piloto.fim > 0 && !volta.e.parado);
  clearTimeout(volta.alarme);
});

test('partida salva antes deste modo existir continua servindo, com seis jogadores e o anfitrião no comando', () => {
  const p = nova();
  p.comecar();
  p.bora();
  const s = JSON.parse(JSON.stringify(p.e));
  for (const k of ['auto', 'gente', 'parado', 'piloto']) delete s[k];
  const q = nova({ salvo: s });
  assert.deepEqual([q.e.fase, q.e.auto, q.ids.length, q.e.parado], ['vez', false, 6, false]);
  assert.equal(q.visao('host', null).plano.length, 6);
});

test('as etapas andam sozinhas pelo relógio de verdade', async () => {
  const p = nova();
  p.ritmo = 0.002;
  p.modo({ auto: true });
  p.comecar({ roteiro: ['impostor', 'simnao'] });
  for (const fim = Date.now() + 8000; p.e.fase !== 'final' && Date.now() < fim; ) await new Promise((ok) => setTimeout(ok, 20));
  assert.equal(p.e.fase, 'final');
});
