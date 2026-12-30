// Conversa com o servidor. Cada mensagem que chega é entregue a quem se inscreveu com `rede.ouvir`.
// O endereço diz quem é a página: / é a tela inicial, /host o painel, /sala/CODIGO o convite, /sala/CODIGO/tela a tela para transmitir.
const [, codigo = null, tela] = location.pathname.match(/^\/sala\/(\w+)(\/tela)?/) ?? [];
export const sala = codigo?.toUpperCase() ?? null;
export let papel = { '/': 'inicio', '/host': 'host', '/arte': 'arte' }[location.pathname] ?? (tela ? 'tela' : 'jogador');
const guarda = {
  le: (k) => { try { return sessionStorage.getItem(k) ?? localStorage.getItem(k); } catch { return null; } },
  poe: (k, v) => {
    try {
      for (const g of [sessionStorage, localStorage]) v == null ? g.removeItem(k) : g.setItem(k, v);
    } catch {}
  },
};
// A senha chega uma vez no endereço (#senha), fica guardada neste navegador e sai da barra, para não aparecer numa tela compartilhada.
if (location.hash.length > 1 && papel !== 'jogador') {
  guarda.poe('chave', decodeURIComponent(location.hash.slice(1)));
  history.replaceState(null, '', location.pathname);
}
export let chave = ['inicio', 'host', 'arte'].includes(papel) ? guarda.le('chave') : null;
const segredo = guarda.le('segredo') ?? [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
guarda.poe('segredo', segredo);

// /sala/CODIGO?eu=zero abre a aba direto nesse perfil. Serve para testar vários jogadores no mesmo navegador: cada aba guarda o seu.
let direto = papel === 'jogador' && new URLSearchParams(location.search).get('eu');
if (direto) {
  try { sessionStorage.setItem('teste', '1'); } catch {}
  history.replaceState(null, '', location.pathname);
}

/** O perfil que este navegador usou por último, em qualquer sala. */
export const ultimoPerfil = () => guarda.le('perfil')?.split('/')[1] ?? null;

/** `todos` guarda os sete perfis; `perfis.jogadores` fica só com quem joga esta partida.
    No automático quem criou a sala joga junto: as telas o tratam como jogador, e `dono` libera só pausar, adiantar e encerrar. */
function arruma(m) {
  m.todos = m.perfis;
  if (!m.gente) return;
  m.perfis = { ...m.perfis, jogadores: [...m.perfis.jogadores, m.perfis.anfitriao].filter((j) => m.gente.includes(j.id)) };
  rede.auto = m.auto;
  if (m.auto && m.papel === 'host' && ['shuffle', 'vez', 'resumo'].includes(m.fase)) Object.assign(m, { papel: 'jogador', dono: true });
}

const ouvintes = {};
let ws = null;
let tentativa = 0;
let site = null; // versão do site que esta página está usando
export const solta = (t, m) => ouvintes[t]?.forEach((f) => f(m));
export const rede = {
  auto: false,
  manda: (m) => ws?.readyState === 1 && ws.send(JSON.stringify(m)),
  /** Jogada de quem está jogando: o anfitrião manda como anfitrião, o jogador pelo próprio perfil. No automático, todos são jogadores. */
  joga: (a, m = {}) => rede.manda(papel === 'host' && !rede.auto ? { t: a, ...m } : { t: 'sn', a, ...m }),
  ouvir(t, f) {
    (ouvintes[t] ??= new Set()).add(f);
    return () => ouvintes[t].delete(f);
  },
  entra: (id, assumir) => rede.manda({ t: 'oi', id, segredo, assumir }),
  sai() {
    guarda.poe('perfil', null);
    rede.manda({ t: 'sair' });
  },
  /** Pergunta ao servidor se já tem sala aberta, ou abre uma nova. Senha errada devolve { erro: 'senha' }. */
  async sala(abrir, senha = chave) {
    if (!senha) return { erro: 'senha' };
    try {
      const r = await fetch('/api/sala', { method: abrir ? 'POST' : 'GET', headers: { 'X-Chave': senha } });
      if (r.status === 403) return { erro: 'senha' };
      return r.ok ? await r.json() : { erro: 'servidor' };
    } catch {
      return { erro: 'servidor' };
    }
  },
  /** Da tela inicial para o painel sem recarregar a página: o céu e as cartas continuam na tela. */
  viraHost(senha) {
    papel = 'host';
    chave = senha;
    guarda.poe('chave', senha);
    history.pushState(null, '', '/host');
    addEventListener('popstate', () => location.reload());
    rede.manda({ t: 'oi', papel, chave });
  },
};
export function conecta() {
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws${sala ? `?sala=${sala}` : ''}`);
  ws.onopen = () => {
    tentativa = 0;
    const [de, id] = guarda.le('perfil')?.split('/') ?? []; // o perfil vale para uma sala: convite novo, escolha nova
    if (direto) return rede.entra(direto, true), void (direto = null);
    rede.manda(papel === 'host' ? { t: 'oi', papel, chave } : papel !== 'jogador' ? { t: 'oi', papel } : id && de === sala ? { t: 'oi', id, segredo, volta: true } : { t: 'oi' });
  };
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.t === 'estado' || m.t === 'fechada') {
      if (site && m.site !== site) return location.reload();
      site = m.site;
      m.recebido = performance.now();
      arruma(m);
    }
    if (m.t === 'entrou') guarda.poe('perfil', `${sala}/${m.id}`);
    if (m.t === 'trocado') guarda.poe('perfil', null), rede.manda({ t: 'oi' });
    solta(m.t, m);
  };
  ws.onclose = () => {
    solta('caiu', {});
    setTimeout(conecta, Math.min(4000, 400 * 2 ** tentativa++));
  };
}
