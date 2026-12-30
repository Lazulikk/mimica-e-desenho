// A sala, vista de fora: sobe o servidor de verdade e conversa com ele por HTTP e WebSocket.
// Quem hospedar o jogo de outro jeito deve passar aqui também: TESTE_URL=https://endereco TESTE_CHAVE=senha npm run teste:sala
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';

const FORA = process.env.TESTE_URL?.replace(/\/+$/, '');
const PORTA = 8397;
const BASE = FORA ?? `http://127.0.0.1:${PORTA}`;
const chave = process.env.TESTE_CHAVE ?? 'senha-de-teste';
const dados = FORA ? null : mkdtempSync(join(tmpdir(), 'cartas-'));
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
let srv;
async function liga() {
  srv = spawn(process.execPath, ['servidor.mjs'], { cwd: fileURLToPath(new URL('../', import.meta.url)), env: { ...process.env, PORT: PORTA, CARTAS_DADOS: dados, CARTAS_CHAVE: chave, CARTAS_URL: 'https://jogo.exemplo/' }, stdio: 'ignore' });
  for (let i = 0; i < 60; i++) {
    if (await fetch(BASE + '/').then((r) => r.ok, () => false)) return;
    await espera(100);
  }
  throw new Error('o servidor não ligou');
}
const desliga = () => new Promise((ok) => (srv.once('exit', ok), srv.kill()));
before(() => FORA || liga());
after(async () => {
  if (FORA) return;
  await desliga();
  rmSync(dados, { recursive: true, force: true });
});

const sala = async (method, senha = chave) => {
  const r = await fetch(BASE + '/api/sala', { method, headers: senha ? { 'X-Chave': senha } : {} });
  return r.ok ? r.json() : r.status;
};
const codigo = (r) => r.convite.url.split('/').pop();
/** Uma conexão que guarda o que recebeu. `ate(f)` espera chegar uma mensagem que sirva. */
function entra(cod, oi) {
  const ws = new WebSocket(`${BASE.replace('http', 'ws')}/ws${cod ? `?sala=${cod}` : ''}`);
  const veio = [];
  ws.on('open', () => ws.send(JSON.stringify({ t: 'oi', ...oi })));
  ws.on('message', (d) => veio.push(JSON.parse(d)));
  const ate = async (f, ms = 3000) => {
    for (const fim = Date.now() + ms; Date.now() < fim; await espera(20)) {
      const m = veio.findLast(f);
      if (m) return m;
    }
    throw new Error('não chegou: ' + f + ' veio ' + veio.map((m) => m.t).join());
  };
  return { ws, veio, ate, manda: (m) => ws.send(JSON.stringify(m)) };
}
const de = (id) => ({ id, segredo: 'segredo-de-teste-' + id });

test('só quem tem a senha vê ou cria a sala', async () => {
  for (const senha of [null, 'errada', chave + 'x']) assert.deepEqual([await sala('GET', senha), await sala('POST', senha)], [403, 403]);
  const p = entra(null, { papel: 'host', chave: 'errada' });
  await p.ate((m) => m.t === 'recusado');
  assert.ok(!p.veio.some((m) => m.t === 'estado'));
  p.ws.close();
});

test('a tela inicial recebe só o visual, sem nada da partida nem o código', async () => {
  const { convite } = await sala('POST');
  const p = entra(null, { papel: 'inicio' });
  const m = await p.ate((x) => x.t === 'estado');
  assert.deepEqual(Object.keys(m).sort(), ['arte', 'papel', 'perfis', 'provisorio', 'site', 't']);
  assert.ok(!JSON.stringify(m).includes(convite.url.split('/').pop()));
  p.ws.close();
});

test('o convite leva para a sala, e cada pessoa entra no próprio perfil', async () => {
  const nova = await sala('POST');
  assert.deepEqual([nova.aberta, nova.andando], [true, false]);
  if (!FORA) assert.deepEqual([nova.convite.local, nova.convite.url.startsWith('https://jogo.exemplo/sala/')], [false, true]);
  const pagina = await fetch(`${BASE}/sala/${codigo(nova)}`);
  assert.match(await pagina.text(), /app\.js/);
  const host = entra(null, { papel: 'host', chave });
  assert.equal((await host.ate((m) => m.t === 'estado')).convite.url, nova.convite.url);
  const zero = entra(codigo(nova), de('zero'));
  await zero.ate((m) => m.t === 'entrou' && m.id === 'zero');
  assert.equal((await zero.ate((m) => m.t === 'estado')).convite, undefined);
  await host.ate((m) => m.online?.includes('zero'));
  // O mesmo perfil em outro aparelho: avisa antes de tomar o lugar.
  const outro = entra(codigo(nova), { id: 'zero', segredo: 'outro-aparelho-qualquer' });
  await outro.ate((m) => m.t === 'ocupado');
  for (const p of [host, zero, outro]) p.ws.close();
});

test('código errado, antigo ou ausente não entra em lugar nenhum', async () => {
  for (const cod of ['XXXXXXX', null]) for (const oi of [{}, de('shin'), { papel: 'tela' }]) {
    const p = entra(cod, oi);
    await p.ate((m) => m.t === 'fechada');
    assert.ok(!p.veio.some((m) => m.t === 'estado' || m.t === 'entrou'));
    p.ws.close();
  }
});

test('criar outra sala fecha a antiga e começa do zero', async () => {
  const velha = await sala('POST');
  const host = entra(null, { papel: 'host', chave });
  await host.ate((m) => m.t === 'estado');
  const shin = entra(codigo(velha), de('shin'));
  await shin.ate((m) => m.t === 'entrou');
  host.manda({ t: 'comecar' });
  await shin.ate((m) => m.fase === 'shuffle');
  assert.equal((await sala('GET')).andando, true);
  const nova = await sala('POST');
  assert.notEqual(codigo(nova), codigo(velha));
  await shin.ate((m) => m.t === 'fechada');
  assert.equal((await host.ate((m) => m.convite?.url === nova.convite.url)).fase, 'lobby');
  shin.manda({ t: 'sn', a: 'falar' }); // quem saiu não joga mais
  shin.manda({ t: 'oi', ...de('shin') });
  await espera(150);
  assert.ok(!(await host.ate((m) => m.t === 'estado')).online.includes('shin'));
  for (const p of [host, shin]) p.ws.close();
});

test('o servidor reiniciou: a sala, o link e a partida continuam', { skip: !!FORA }, async () => {
  const nova = await sala('POST');
  const host = entra(null, { papel: 'host', chave });
  await host.ate((m) => m.t === 'estado');
  host.manda({ t: 'comecar' });
  await host.ate((m) => m.fase === 'shuffle');
  await espera(1100); // a gravação junta mudanças por 0,8 s
  await desliga();
  await liga();
  assert.deepEqual(await sala('GET'), { aberta: true, andando: true, convite: nova.convite });
  assert.equal(existsSync(join(dados, 'chave.txt')), false, 'a senha que veio de fora não vai para o disco');
  assert.ok(!readFileSync(join(dados, 'partida.json'), 'utf8').includes(chave));
});
