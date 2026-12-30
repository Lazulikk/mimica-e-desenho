// Regras da partida. Aqui não tem rede nem tela: só estado, sorteio e pontos.
export const LETRAS = ['A', 'B', 'C'];
export const TIPOS = ['mimica', 'desenho', 'impostor', 'simnao'];
export const CFG = {
  roteiro: ['mimica', 'desenho', 'mimica', 'desenho', 'impostor', 'simnao'],
  partidas: 2, // por bloco de dupla: cada grupo joga uma vez por partida, e cada um da dupla vai ao centro uma vez
  mimica: 90, desenho: 120, // segundos por vez
  cartasMimica: 3, cartasDesenho: 6, desenhos: 2, // no desenho, quem está no centro escolhe 2 entre 6
  impRodadas: 4, impVoltas: 2, impVoto: 2, impFuga: 3, impChute: 2, // impostor: pontos de quem vota certo, do impostor que escapa e do que é pego mas diz o anime
  impDica: 1, // quantos gêneros do anime o impostor recebe
  perguntas: 12, premio: 3, premioResto: 1, // sim ou não: o primeiro a descobrir (e quem está no centro) e os outros
};
const LIMITES = { partidas: [1, 6], mimica: [15, 600], desenho: [15, 600], cartasMimica: [1, 8], cartasDesenho: [1, 8], desenhos: [1, 8], impRodadas: [1, 12], impVoltas: [1, 4], impVoto: [0, 20], impFuga: [0, 20], impChute: [0, 20], impDica: [0, 3], perguntas: [1, 40], premio: [1, 20], premioResto: [0, 20] };
const VERSAO = 5; // muda quando a partida salva deixa de servir
const MAX_BLOCOS = 12;
const LARGURA = 1200;
const ALTURA = 800;
const MAX_TRACOS = 1500;
const MAX_PONTOS = 6000;
/** No automático o anfitrião também joga: só estes comandos dele valem no meio da partida, porque não mostram nem mudam carta nenhuma. */
const SEGUROS = new Set(['pausar', 'avancar', 'encerrar', 'reiniciar', 'ajustar', 'pontuar']);
/** No automático, quantos segundos cada etapa espera antes de andar sozinha. */
const PASSO = {
  duplas: 14, regras: 20, resumoDupla: 9, resumoImpostor: 14, resumoSimNao: 12,
  pronto: 30, escolheDesenho: 50, escolhido: 6, // antes do valendo
  distribui: 5, fala: 45, voto: 60, votaram: 4, chute: 45,
  escolhe: 50, pergunta: 90, resposta: 8, ultima: 30,
};
const FERRAMENTAS = new Set(['pincel', 'borracha', 'balde', 'linha', 'retangulo', 'elipse', 'limpar']);

const inteiro = (v, a, b) => Math.round(Math.min(b, Math.max(a, Number(v) || 0)));
const cor = (v) => (/^#[0-9a-f]{6}$/i.test(v ?? '') ? v : '#17103d');
const frase = (v) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, 120);
export const nivel = (c) => (c.popularidade >= 400000 ? 1 : c.popularidade >= 150000 ? 2 : 3);
const deDupla = (tipo) => tipo === 'mimica' || tipo === 'desenho';
/** Do gênero que diz menos ao que diz mais. A dica do impostor usa os primeiros. */
const AMPLOS = ['Action', 'Comedy', 'Drama', 'Romance', 'Adventure', 'Fantasy', 'Slice of Life'];
const GENERO = {
  Action: 'ação', Adventure: 'aventura', Comedy: 'comédia', Drama: 'drama', Ecchi: 'ecchi', Fantasy: 'fantasia', Horror: 'terror', 'Mahou Shoujo': 'garota mágica', Mecha: 'mecha', Music: 'música', Mystery: 'mistério',
  Psychological: 'psicológico', Romance: 'romance', 'Sci-Fi': 'ficção científica', 'Slice of Life': 'cotidiano', Sports: 'esportes', Supernatural: 'sobrenatural', Thriller: 'suspense',
};

export function acertaCfg(novo, base = CFG) {
  const cfg = { ...base };
  for (const [k, [a, b]] of Object.entries(LIMITES)) if (Number.isFinite(Number(novo?.[k])) && novo[k] !== null && novo[k] !== '') cfg[k] = inteiro(novo[k], a, b);
  const r = Array.isArray(novo?.roteiro) ? novo.roteiro.filter((t) => TIPOS.includes(t)).slice(0, MAX_BLOCOS) : [];
  if (r.length) cfg.roteiro = r;
  return cfg;
}
export function embaralha(l, sorte = Math.random) {
  const a = [...l];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(sorte() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
/** Quem vai ao centro em cada partida: ordem sorteada, com `a` indo uma vez a mais se o número for ímpar. */
const ordemDe = (a, o, partidas, sorte) => embaralha(Array.from({ length: partidas }, (_, i) => (i % 2 ? o : a)), sorte);

/** Um bloco para cada item do roteiro. Dupla só repete depois de saírem todas as combinações, e no total cada pessoa vai ao centro o mesmo tanto. */
export function sorteiaPlano(ids, sorte = Math.random, roteiro = CFG.roteiro, partidas = CFG.partidas, impRodadas = CFG.impRodadas) {
  const p = embaralha(ids, sorte);
  // Rodízio clássico: com 6 pessoas, 5 rodadas cobrem todas as duplas possíveis sem repetir; com 4, bastam 3.
  const n = p.length - 1;
  const rodadas = Array.from({ length: n }, (_, r) => {
    const g = p.slice(0, n).map((_, i) => p[(i + r) % n]);
    return [[p[n], g[0]], ...Array.from({ length: (n - 1) / 2 }, (_, k) => [g[k + 1], g[n - 1 - k]])];
  });
  const fila = embaralha(rodadas, sorte);
  const plano = roteiro.map((tipo) => ({ tipo }));
  const dupla = (m, x) => m.find((d) => d.includes(x)).find((y) => y !== x);
  let usadas = 0;
  for (const b of plano) {
    if (deDupla(b.tipo)) b.duplas = fila[usadas++ % n];
    else if (b.tipo === 'simnao') b.ordem = embaralha(ids, sorte);
    else Object.assign(b, { rodadas: impRodadas, animes: [] }); // impostor: cada rodada sorteia na hora, e `animes` guarda os que já saíram
  }
  for (const tipo of TIPOS.filter(deDupla)) {
    const blocos = plano.filter((b) => b.tipo === tipo);
    for (let n = 0; n < blocos.length; n += 2) {
      // Quem vai ao centro uma vez a mais neste bloco vai uma a menos no próximo do mesmo jogo.
      const [i, k = i] = blocos.slice(n, n + 2);
      const mais = new Map();
      for (const x of embaralha(ids, sorte)) {
        for (let y = x, v = true, m = 0; !mais.has(y); m ^= 1) {
          mais.set(y, v);
          y = dupla((m ? k : i).duplas, y);
          v = !v;
        }
      }
      for (const [b, inverte] of i === k ? [[i, false]] : [[i, false], [k, true]]) {
        b.grupos = embaralha(b.duplas, sorte).map((d, g) => {
          const a = d.find((x) => mais.get(x) !== inverte);
          const o = d.find((x) => x !== a);
          return { letra: LETRAS[g], quem: [a, o], ordem: ordemDe(a, o, partidas, sorte), pts: 0 };
        });
      }
    }
  }
  for (const b of plano) delete b.duplas;
  return plano;
}

export class Partida {
  constructor({ jogadores, anfitriao = null, quarteto = [], cartas, personagens = [], salvo = null, sorte = Math.random, agora = Date.now }) {
    const perfis = anfitriao ? [...jogadores, anfitriao] : jogadores;
    this.todos = perfis.map((j) => j.id);
    this.padrao = jogadores.map((j) => j.id);
    this.dono = anfitriao?.id ?? null;
    this.quarteto = quarteto; // os três amigos que já vêm marcados no modo de quatro
    this.cartas = cartas;
    this.porId = new Map(cartas.map((c) => [c.id, c]));
    this.personagens = personagens.filter((p) => this.porId.has(p.obra));
    this.persPorId = new Map(this.personagens.map((p) => [p.id, p]));
    this.como = Object.fromEntries(perfis.filter((j) => j.lista?.como).map((j) => [j.id, j.lista.como])); // sem lista própria: usa a de um amigo de gosto parecido
    this.semLista = new Set(perfis.filter((j) => !j.lista).map((j) => j.id));
    this.conhece = Object.fromEntries(this.todos.map((id) => [id, cartas.filter((c) => this.viu(c, id)).length]));
    this.sorte = sorte;
    this.agora = agora;
    this.volta = []; // fotos para o Desfazer
    this.relogio = null;
    this.alarme = null; // no automático, o que faz a etapa andar sozinha
    this.ritmo = 1; // os testes encurtam as esperas do automático
    this.aoMudar = this.aoEvento = () => {};
    this.e = this.novo();
    this.atualiza(salvo);
    if (this.serve(salvo)) this.e = this.congela(salvo);
    if (this.e.parado) this.pilota();
  }
  /** Quem joga esta partida. */
  get ids() {
    return this.e?.gente ?? this.padrao;
  }
  /** Partida salva por uma versão mais antiga do jogo: completa o que falta. */
  atualiza(s) {
    if (s?.v !== VERSAO) return;
    // O impostor já foi sobre um personagem: a rodada aberta passa a ser sobre o anime dele.
    if (s.vez?.jogo === 'impostor' && s.cfg.impDica == null) s.vez.carta = this.persPorId.get(s.vez.carta)?.obra;
    for (const b of s.plano ?? []) if (b.rodadas) b.animes ??= [];
    s.cfg = { ...CFG, ...s.cfg, ...(s.cfg.impRodadas ? {} : { roteiro: CFG.roteiro }) };
    for (const p of Object.values(s.pontos)) p.impostor ??= 0;
    if (!s.gente) Object.assign(s, { gente: this.padrao, auto: false, parado: false, piloto: null });
  }
  serve(s) {
    if (s?.v !== VERSAO) return false;
    const gente = (s.plano ?? []).flatMap((b) => b.ordem ?? b.grupos?.flatMap((g) => g.quem) ?? []);
    const fichas = s.vez?.jogo === 'simnao' ? this.persPorId : this.porId;
    const jogam = s.gente ?? this.padrao;
    return jogam.every((x) => this.todos.includes(x)) && gente.every((x) => jogam.includes(x)) && [...(s.vez?.mao ?? []), s.vez?.carta, ...(s.vez?.escolhidas ?? []), ...(s.vez?.palpites ?? []).map((p) => p.id)].every((id) => id == null || fichas.has(id));
  }
  novo(cfg = CFG, { auto = false, gente = this.padrao } = {}) {
    return {
      v: VERSAO, fase: 'lobby', auto, gente, parado: false, piloto: null, cfg, plano: null, bloco: 0, partida: 0, grupo: 0, vez: null, tracos: [], refaz: [], queimadas: [], vistos: [], rapido: null,
      pontos: Object.fromEntries(gente.map((id) => [id, { total: 0, mimica: 0, desenho: 0, adivinha: 0, impostor: 0, simnao: 0, acertos: 0 }])),
    };
  }

  // ---------- cartas ----------
  nota(c, id) {
    return c.visto[this.como[id] ?? id]; // undefined = não viu
  }
  viu(c, id) {
    if (this.nota(c, id) !== undefined) return true;
    // Sem lista ainda: vale o que é famoso e alguém do grupo também viu.
    return this.semLista.has(id) && (c.popularidade >= 300000 || (c.popularidade >= 150000 && Object.keys(c.visto).length >= 3));
  }
  /** Sorteia `n` da lista, com mais chance para quem tem mais peso. */
  tira(l, n, peso = () => 1) {
    const saiu = [];
    const p = [...l];
    while (saiu.length < n && p.length) {
      let r = this.sorte() * p.reduce((s, c) => s + peso(c), 0);
      let i = p.findIndex((c) => (r -= peso(c)) <= 0);
      if (i < 0) i = p.length - 1;
      saiu.push(...p.splice(i, 1));
    }
    return saiu;
  }
  /** Quanto vale um acerto na mímica e no desenho: o primeiro da vez 1, o segundo 2, do terceiro em diante 3. Pular ou errar não muda o próximo. */
  valor(acertos) {
    return Math.min(3, acertos + 1);
  }
  acertosDaVez(v = this.e.vez) {
    return v.usadas.filter((u) => u.r === 'acerto').length;
  }
  /** Cartas que os dois da dupla viram, das fáceis para as difíceis. */
  compra(tipo, quem, dupla, fora = [], n = this.e.cfg[tipo === 'mimica' ? 'cartasMimica' : 'cartasDesenho']) {
    const nao = new Set([...this.e.queimadas, ...fora]);
    const livres = this.cartas.filter((c) => !nao.has(c.id) && this.viu(c, quem));
    const dosDois = livres.filter((c) => this.viu(c, dupla));
    // Quem tem lista curta depende das próprias obras: as outras duplas gastam menos dessas.
    const curto = this.ids.filter((id) => id !== quem && id !== dupla).sort((a, b) => this.conhece[a] - this.conhece[b])[0];
    const peso = (c) => (1 + (this.nota(c, quem) >= 8 ? 1.5 : 0) + (this.nota(c, dupla) >= 8 ? 1 : 0)) * (this.conhece[curto] < 120 && this.viu(c, curto) ? 0.15 : 1);
    const cota = tipo === 'mimica' ? [Math.ceil(n / 3), Math.ceil((n - 1) / 3), Math.floor(n / 3)] : [Math.ceil(n / 2), Math.floor(n / 3), n - Math.ceil(n / 2) - Math.floor(n / 3)];
    const mao = cota.flatMap((q, i) => this.tira(dosDois.filter((c) => nivel(c) === i + 1), q, peso));
    const completa = (l) => mao.push(...this.tira(l.filter((c) => !mao.includes(c)), n - mao.length, peso));
    completa(dosDois.filter((c) => nivel(c) < 3));
    completa(dosDois);
    completa(livres.filter((c) => nivel(c) === 1));
    completa(livres.filter((c) => nivel(c) === 2));
    // Último recurso, se a lista em comum acabou: volta a carta que saiu há mais tempo.
    for (const id of this.e.queimadas) {
      const c = this.porId.get(id);
      if (mao.length >= n) break;
      if (!fora.includes(id) && !mao.includes(c) && this.viu(c, quem) && this.viu(c, dupla)) mao.push(c);
    }
    return mao.sort((a, b) => nivel(a) - nivel(b)).map((c) => c.id);
  }
  /** Seis personagens de seis animes diferentes que a pessoa do centro viu, de preferência conhecidos por todos. */
  elenco(quem, fora = [], n = 6) {
    const nao = new Set([...this.e.vistos, ...fora]);
    const obrasFora = new Set([...[...this.e.vistos.slice(-18), ...fora].map((id) => this.persPorId.get(id)?.obra), ...this.segredos()]);
    const conhecem = new Map(this.cartas.filter((c) => this.viu(c, quem)).map((c) => [c.id, this.ids.filter((id) => id !== quem && this.viu(c, id)).length]));
    // Conta mais o que quem viu menos animes conhece: sem isso, a lista mais curta só reconhecia metade dos personagens.
    const chance = new Map([...conhecem.keys()].map((o) => [o, this.ids.reduce((s, id) => s + (id !== quem && this.viu(this.porId.get(o), id) ? 100 / this.conhece[id] : 0), 0) ** 5]));
    const peso = (p) => chance.get(p.obra) * Math.min(3, Math.sqrt(p.fas / 1000)) * (p.principal ? 1.5 : 1);
    const mao = [];
    for (const minimo of [Math.ceil((this.ids.length - 1) / 2), 2, 0]) {
      while (mao.length < n) {
        const obras = new Set(mao.map((p) => p.obra));
        const l = this.personagens.filter((p) => conhecem.get(p.obra) >= minimo && !nao.has(p.id) && !obras.has(p.obra) && (minimo < 2 || !obrasFora.has(p.obra)));
        if (!l.length) break;
        mao.push(...this.tira(l, 1, minimo ? peso : () => 1));
      }
    }
    return mao.map((p) => p.id);
  }

  // ---------- andamento ----------
  get bloco() {
    return this.e.plano?.[this.e.bloco];
  }
  /** Quantas partidas o bloco tem. */
  tamanho(b = this.bloco) {
    return b.rodadas ?? (b.ordem ?? b.grupos[0].ordem).length;
  }
  mudou() {
    this.pilota();
    this.aoMudar();
  }

  // ---------- modo automático ----------
  /** Na sala de espera: quem joga, e se a partida anda sozinha. No automático o anfitrião joga também e não vê nada a mais que os outros. */
  modo({ auto = this.e.auto, gente } = {}) {
    const { e } = this;
    if (e.fase !== 'lobby') return;
    auto = !!auto && !!this.dono;
    const quer = Array.isArray(gente) ? gente : auto && e.auto ? e.gente : this.quarteto;
    this.e = this.novo(e.cfg, { auto, gente: auto ? this.todos.filter((id) => id === this.dono || quer.includes(id)) : this.padrao });
    this.mudou();
  }
  /** Duplas pedem um número par, e com menos de quatro não há contra quem jogar. */
  podeComecar() {
    return this.ids.length >= 4 && this.ids.length % 2 === 0;
  }
  /** O perfil de quem está numa página. No automático, o painel do anfitrião joga como o perfil dele. */
  quemE(papel, id) {
    return papel !== 'host' ? id ?? null : this.e.auto ? this.dono : null;
  }
  permite(comando) {
    return !this.e.auto || this.e.fase === 'lobby' || SEGUROS.has(comando);
  }
  /** A etapa atual do automático: quanto espera e o que faz quando o tempo acaba. Enquanto `k` não muda, a contagem é a mesma. */
  etapa() {
    const { e } = this;
    const v = e.vez;
    const passo = (n, faz, ...k) => ({ k: [e.sorteio, e.fase, e.bloco, e.partida, e.grupo, v?.estado, n, ...k].join(), ms: PASSO[n] * 1000 * this.ritmo, faz });
    if (e.fase === 'shuffle') return passo(this.bloco.grupos ? 'duplas' : 'regras', () => this.bora());
    if (e.fase === 'resumo') return passo({ impostor: 'resumoImpostor', simnao: 'resumoSimNao' }[v.jogo] ?? 'resumoDupla', () => this.proximo());
    if (e.fase !== 'vez') return null;
    if (deDupla(v.jogo)) {
      if (v.estado !== 'mao') return null; // valendo tem o próprio relógio
      if (v.jogo === 'mimica') return passo('pronto', () => this.valendo());
      return v.escolhidas.length < this.quantos(v) ? passo('escolheDesenho', () => this.escolheSozinho()) : passo('escolhido', () => this.valendo());
    }
    if (v.jogo === 'impostor') {
      if (v.estado === 'pronto') return passo('distribui', () => this.distribuir());
      if (v.estado === 'fala') return passo('fala', () => this.falar(''), v.palavras.length);
      if (v.estado === 'voto') return passo(v.roda.every((id) => v.votos[id]) ? 'votaram' : 'voto', () => this.desmascarar());
      return passo('chute', () => this.marcaChute({ certo: false }));
    }
    if (v.estado === 'escolha') return passo('escolhe', () => this.escolher(this.tira(v.mao, 1)[0]));
    if (v.estado === 'pergunta') return passo('pergunta', () => this.pulaPergunta(), v.perguntas.length, v.da, v.puladas ?? 0);
    return passo(v.perguntas.length >= e.cfg.perguntas ? 'ultima' : 'resposta', () => this.seguir(), v.perguntas.length);
  }
  /** Mantém a contagem da etapa atual, ou começa outra se a etapa mudou. */
  pilota() {
    const { e } = this;
    clearTimeout(this.alarme);
    const p = e.auto ? this.etapa() : null;
    if (!p) return void (e.piloto = null);
    if (e.piloto?.k !== p.k) e.piloto = { k: p.k, total: p.ms, resta: p.ms, fim: e.parado ? null : this.agora() + p.ms };
    if (e.parado) return;
    this.alarme = setTimeout(() => this.avancar(), Math.max(0, e.piloto.fim - this.agora()));
    this.alarme.unref?.();
  }
  /** Faz já o que a etapa atual faria no fim da contagem. Com o relógio da vez correndo, encerra a vez. */
  avancar() {
    const { e } = this;
    if (!e.auto) return;
    e.parado = false;
    if (['valendo', 'pausa'].includes(e.vez?.estado) && e.fase === 'vez') return this.passar();
    const p = this.etapa();
    if (!p) return;
    e.piloto = null;
    p.faz();
    if (this.e === e && !e.piloto && this.etapa()) this.mudou(); // não andou: conta de novo em vez de travar
  }
  /** O tempo de escolher acabou: completa com o que faltou, ao acaso, e começa. */
  escolheSozinho() {
    const v = this.e.vez;
    v.escolhidas.push(...this.tira(v.mao.filter((id) => !v.escolhidas.includes(id)), this.quantos(v) - v.escolhidas.length));
    this.valendo();
  }
  /** Ninguém respondeu a pergunta a tempo: a vez passa sem gastar pergunta. Uma volta inteira assim encerra a rodada. */
  pulaPergunta() {
    const v = this.sn('pergunta');
    v.puladas = (v.puladas ?? 0) + 1;
    if (v.puladas > v.roda.length - v.acertos.length) return this.revela();
    Object.assign(v, { da: this.depoisDe(v), texto: '' });
    this.aoEvento({ e: 'pergunta', quem: v.da });
    this.mudou();
  }

  foto() {
    const { tracos, refaz, ...resto } = this.e;
    this.volta.push(JSON.stringify({ ...resto, vez: resto.vez && { ...resto.vez, resta: this.resta() } }));
    if (this.volta.length > 60) this.volta.shift();
  }
  congela(s) {
    const e = { ...s, tracos: s.tracos ?? [], refaz: [] };
    if (e.vez?.estado === 'valendo') e.vez = { ...e.vez, estado: 'pausa', fimEm: null };
    Object.assign(e, { piloto: null, parado: !!e.auto && ['shuffle', 'vez', 'resumo'].includes(e.fase) && e.vez?.estado !== 'pausa' });
    return e;
  }
  desfazer() {
    const s = this.volta.pop();
    if (!s) return;
    const era = this.e;
    this.e = this.congela(JSON.parse(s));
    // O desenho só continua na tela se a carta for a mesma.
    if (era.vez?.carta && era.vez.carta === this.e.vez?.carta) Object.assign(this.e, { tracos: era.tracos, refaz: era.refaz });
    this.acertaRelogio();
    this.aoEvento({ e: 'papel' });
    this.mudou();
  }
  comecar(cfg) {
    if (this.e.fase !== 'lobby' || !this.podeComecar()) return;
    this.e = this.novo(acertaCfg(cfg, this.e.cfg), this.e);
    this.volta = [];
    this.e.plano = sorteiaPlano(this.ids, this.sorte, this.e.cfg.roteiro, this.e.cfg.partidas, this.e.cfg.impRodadas);
    this.e.fase = 'shuffle';
    this.embaralhou();
    this.mudou();
  }
  /** Sorteia de novo do bloco atual em diante, fugindo das duplas que já jogaram. */
  sortear() {
    const { e } = this;
    if (e.fase !== 'shuffle') return;
    this.foto();
    e.plano.splice(e.bloco, Infinity, ...this.sorteiaResto(e.plano.slice(0, e.bloco), e.plano.slice(e.bloco).map((b) => b.tipo)));
    this.embaralhou();
    this.mudou();
  }
  sorteiaResto(antes, roteiro) {
    const chave = (g) => [...g.quem].sort().join();
    const ja = new Set(antes.flatMap((b) => b.grupos?.map(chave) ?? []));
    let melhor = null;
    for (let n = 0; n < 60 && melhor?.erros !== 0; n++) {
      const plano = sorteiaPlano(this.ids, this.sorte, roteiro, this.e.cfg.partidas, this.e.cfg.impRodadas);
      // Repetir logo no próximo bloco é o que mais incomoda.
      const erros = plano.reduce((s, b, i) => s + (b.grupos?.filter((g) => ja.has(chave(g))).length ?? 0) * (roteiro.length - i), 0);
      if (!melhor || erros < melhor.erros) melhor = { plano, erros };
    }
    return melhor.plano;
  }
  /** `sorteio` diz às telas que a animação de embaralhar começa de novo. */
  embaralhou() {
    this.e.sorteio = (this.e.sorteio ?? 0) + 1;
    this.aoEvento({ e: 'shuffle' });
  }
  /** Avisa quem vai ao centro. `entre` são os que podiam sair, sempre na mesma ordem, para a roleta das telas não entregar o resultado. Se só falta uma pessoa, não tem roleta. */
  chama(deNovo = false) {
    const { e } = this;
    const grupo = this.bloco.grupos?.[e.grupo];
    const podiam = grupo ? (deNovo ? grupo.quem : grupo.ordem.slice(e.partida)) : this.bloco.ordem.slice(e.partida);
    const entre = this.ids.filter((id) => podiam.includes(id));
    this.aoEvento({ e: 'vez', quem: e.vez.quem, entre, grupo: this.bloco.grupos ? e.grupo : null });
  }
  bora() {
    if (this.e.fase !== 'shuffle') return;
    this.foto();
    this.abreVez();
    this.mudou();
  }
  abreVez() {
    const { e } = this;
    e.fase = 'vez';
    e.tracos = [];
    e.refaz = [];
    if (this.bloco.tipo === 'impostor') {
      e.vez = this.vezImpostor();
      return this.aoEvento({ e: 'rodada', n: e.partida + 1 });
    }
    if (this.bloco.tipo === 'simnao') e.vez = this.vezSimNao(this.bloco.ordem[e.partida]);
    else {
      const g = this.bloco.grupos[e.grupo];
      const quem = g.ordem[e.partida];
      e.vez = this.vezDupla(quem, g.quem.find((x) => x !== quem));
    }
    this.acertaRelogio();
    this.chama();
  }
  vezDupla(quem, dupla) {
    const { tipo } = this.bloco;
    return { jogo: tipo, quem, dupla, mao: this.compra(tipo, quem, dupla), escolhidas: [], usadas: [], palpites: [], carta: null, vale: null, estado: 'mao', resta: this.e.cfg[tipo] * 1000, fimEm: null, desde: null };
  }
  /** A roda começa na pessoa seguinte à do centro, na ordem dos perfis: a cada rodada outra pessoa pergunta primeiro. */
  vezSimNao(quem) {
    const i = this.ids.indexOf(quem);
    const roda = [...this.ids.slice(i + 1), ...this.ids.slice(0, i)];
    return { jogo: 'simnao', quem, roda, da: roda[0], mao: this.elenco(quem), carta: null, estado: 'escolha', perguntas: [], palpites: [], acertos: [], texto: '', dica: false, resta: 0, usadas: [] };
  }
  /** Sorteia de novo quem vai ao centro nesta vez. */
  resortear() {
    const { e } = this;
    if (this.imp('pronto')) return this.trocarImpostor();
    if (e.fase !== 'vez' || !['mao', 'escolha'].includes(e.vez.estado)) return;
    this.foto();
    if (e.vez.jogo === 'simnao') {
      const o = this.bloco.ordem;
      const k = e.partida + Math.floor(this.sorte() * (o.length - e.partida));
      [o[e.partida], o[k]] = [o[k], o[e.partida]];
      e.vez = this.vezSimNao(o[e.partida]);
    } else if (this.sorte() < 0.5) this.poeNoCentro(e.vez.dupla, e.vez.quem);
    this.chama(true);
    this.mudou();
  }
  /** O anfitrião põe quem quiser no centro (e, nas duplas, quem quiser adivinhando). */
  centro({ quem, dupla } = {}) {
    const { e } = this;
    if (e.fase !== 'vez' || e.vez.jogo === 'impostor' || !this.ids.includes(quem ?? e.vez.quem)) return;
    quem ??= e.vez.quem;
    if (e.vez.jogo === 'simnao') {
      if (quem === e.vez.quem) return;
      this.foto();
      this.mudaAcertos(e.vez, []); // a rodada recomeça: devolve o que já tinha sido ganho
      const o = this.bloco.ordem;
      const k = o.indexOf(quem);
      if (k > e.partida) [o[e.partida], o[k]] = [o[k], o[e.partida]];
      else o[e.partida] = quem;
      e.vez = this.vezSimNao(quem);
    } else {
      dupla = this.ids.includes(dupla) ? dupla : quem === e.vez.dupla ? e.vez.quem : e.vez.dupla;
      if (quem === dupla) return;
      this.foto();
      this.poeNoCentro(quem, dupla);
    }
    this.aoEvento({ e: 'centro' });
    this.mudou();
  }
  poeNoCentro(quem, dupla) {
    const { e } = this;
    const g = this.bloco.grupos[e.grupo];
    if (g.quem.includes(quem) && g.ordem[e.partida] !== quem) {
      // Quem entra agora troca de vez com quem sai: os dois continuam indo ao centro o mesmo tanto.
      const k = g.ordem.indexOf(quem, e.partida + 1);
      if (k > 0) g.ordem[k] = g.ordem[e.partida];
      g.ordem[e.partida] = quem;
    }
    // No desenho, quem estava no centro já viu as opções: elas não servem mais para essa pessoa adivinhar.
    const outra = e.vez.jogo === 'desenho' || [quem, dupla].some((x) => ![e.vez.quem, e.vez.dupla].includes(x));
    Object.assign(e.vez, { quem, dupla });
    if (outra && e.vez.estado === 'mao') this.novaMao();
  }
  novaMao(fora = this.e.vez.jogo === 'desenho' ? this.e.vez.mao : []) {
    const v = this.e.vez;
    const nova = this.compra(v.jogo, v.quem, v.dupla, fora);
    v.mao = nova.length >= v.mao.length ? nova : this.compra(v.jogo, v.quem, v.dupla);
    v.escolhidas = [];
  }
  trocarMao() {
    const { e } = this;
    const v = e.vez;
    if (e.fase !== 'vez' || !['mao', 'escolha'].includes(v.estado)) return;
    this.foto();
    if (v.jogo === 'simnao') v.mao = this.elenco(v.quem, v.mao);
    else this.novaMao(v.mao);
    this.aoEvento({ e: 'cartas' });
    this.mudou();
  }
  /** Quantos animes quem desenha ainda escolhe da mão. Fora da escolha do desenho, nenhum. */
  quantos(v = this.e.vez) {
    return v.jogo === 'desenho' && v.estado === 'mao' ? Math.min(this.e.cfg.desenhos, v.mao.length) : 0;
  }
  /** Desenho: marca ou desmarca um anime. A ordem dos cliques é a ordem dos desenhos. */
  pegar(id) {
    const v = this.e.vez;
    if (this.e.fase !== 'vez' || !this.quantos(v) || !v.mao.includes(id)) return;
    const tem = v.escolhidas.includes(id);
    if (!tem && v.escolhidas.length >= this.quantos(v)) return;
    this.foto();
    v.escolhidas = tem ? v.escolhidas.filter((x) => x !== id) : [...v.escolhidas, id];
    this.aoEvento({ e: 'cartas' });
    this.mudou();
  }
  /** Clicar numa carta da mão faz dela a próxima. */
  naFrente(id) {
    const v = this.e.vez;
    if (this.e.fase !== 'vez' || !deDupla(v.jogo) || !v.mao.includes(id)) return;
    v.mao = [id, ...v.mao.filter((x) => x !== id)];
    this.mudou();
  }
  /** Troca uma carta (da mão ou a que está aberta) por outra sorteada, ou pela que o anfitrião escolheu em `por`. */
  trocarCarta({ id, por } = {}) {
    const { e } = this;
    const v = e.vez;
    if (v?.jogo === 'impostor') return this.trocarSegredo(por);
    const aberta = v?.carta === id;
    if (e.fase !== 'vez' || id == null || (!aberta && !v.mao.includes(id)) || v.mao.includes(por) || por === v.carta) return;
    const simnao = v.jogo === 'simnao';
    if (por == null) {
      const usadas = [id, v.carta, ...v.mao, ...v.usadas.map((u) => u.id)];
      if (simnao) [por] = this.elenco(v.quem, usadas, 1);
      else {
        const n = nivel(this.porId.get(id));
        const l = this.cartas.filter((c) => !usadas.includes(c.id) && !e.queimadas.includes(c.id) && this.viu(c, v.quem) && this.viu(c, v.dupla));
        const iguais = l.filter((c) => nivel(c) === n);
        por = this.tira(iguais.length ? iguais : l, 1)[0]?.id;
      }
    }
    if (!(simnao ? this.persPorId : this.porId).has(por)) return;
    this.foto();
    if (aberta) {
      v.carta = por;
      if (simnao) {
        e.vistos.push(por);
        this.mudaAcertos(v, []);
      } else {
        e.queimadas.push(por);
        this.limpaPapel();
      }
      v.palpites = [];
    } else {
      v.mao = v.mao.map((x) => (x === id ? por : x));
      if (v.escolhidas) v.escolhidas = v.escolhidas.filter((x) => x !== id);
    }
    this.aoEvento({ e: 'cartas' });
    this.mudou();
  }
  maisCarta({ id } = {}) {
    const { e } = this;
    const v = e.vez;
    if (e.fase !== 'vez' || !deDupla(v.jogo) || v.mao.length >= 12) return;
    const nova = this.porId.has(id) ? id : this.compra(v.jogo, v.quem, v.dupla, [v.carta, ...v.mao], 1)[0];
    if (nova == null || nova === v.carta || v.mao.includes(nova)) return;
    this.foto();
    v.mao.push(nova);
    this.aoEvento({ e: 'cartas' });
    this.mudou();
  }
  tirarCarta({ id } = {}) {
    const v = this.e.vez;
    if (this.e.fase !== 'vez' || !deDupla(v.jogo) || !v.mao.includes(id)) return;
    this.foto();
    v.mao = v.mao.filter((x) => x !== id);
    v.escolhidas = v.escolhidas.filter((x) => x !== id);
    this.mudou();
  }
  /** Muda quanto vale a carta aberta. Vazio volta ao normal. */
  valer({ v: n } = {}) {
    const v = this.e.vez;
    if (this.e.fase !== 'vez' || !v.carta || !deDupla(v.jogo)) return;
    this.foto();
    v.vale = n == null ? null : inteiro(n, 0, 20);
    this.mudou();
  }
  valendo() {
    const v = this.e.vez;
    if (this.e.fase !== 'vez' || v.estado !== 'mao' || !v.mao.length || v.escolhidas.length < this.quantos(v)) return;
    this.foto();
    if (v.jogo === 'desenho') Object.assign(v, { mao: v.escolhidas, escolhidas: [] });
    v.estado = 'valendo';
    v.fimEm = this.agora() + v.resta;
    this.proxima();
    this.acertaRelogio();
    this.aoEvento({ e: 'valendo' });
    this.mudou();
  }
  proxima() {
    const { e } = this;
    e.vez.carta = e.vez.mao.shift() ?? null;
    e.vez.vale = null;
    e.vez.palpites = [];
    e.vez.desde = this.resta();
    if (e.vez.carta) e.queimadas.push(e.vez.carta);
    this.limpaPapel();
  }
  limpaPapel() {
    this.e.tracos = [];
    this.e.refaz = [];
    this.aoEvento({ e: 'papel' });
  }
  resta() {
    const v = this.e.vez;
    return !v ? 0 : v.estado === 'valendo' ? Math.max(0, v.fimEm - this.agora()) : v.resta;
  }
  pausar() {
    const { e } = this;
    const v = e.vez;
    if (e.piloto) {
      // No automático, fora do relógio da vez, o que para é a contagem da etapa.
      e.parado = !e.parado;
      if (e.parado) Object.assign(e.piloto, { resta: Math.max(0, e.piloto.fim - this.agora()), fim: null });
      else e.piloto.fim = this.agora() + e.piloto.resta;
      return this.mudou();
    }
    if (e.fase !== 'vez') return;
    if (v.estado === 'valendo') Object.assign(v, { resta: this.resta(), estado: 'pausa', fimEm: null });
    else if (v.estado === 'pausa') Object.assign(v, { estado: 'valendo', fimEm: this.agora() + v.resta });
    else return;
    this.acertaRelogio();
    this.mudou();
  }
  /** Dá, tira ou define o tempo da vez, em segundos. Tempo novo depois do fim reabre a vez em pausa. */
  tempo({ d, para } = {}) {
    const v = this.e.vez;
    if (this.e.fase !== 'vez' || !deDupla(v.jogo)) return;
    this.foto();
    const novo = inteiro(para ?? this.resta() / 1000 + (Number(d) || 0), 0, 900) * 1000;
    if (v.estado === 'valendo') v.fimEm = this.agora() + novo;
    else v.resta = novo;
    if (v.estado === 'tempo' && novo > 0) v.estado = 'pausa';
    this.acertaRelogio();
    this.mudou();
  }
  acertaRelogio() {
    clearTimeout(this.relogio);
    if (this.e.vez?.estado !== 'valendo') return;
    this.relogio = setTimeout(() => this.acabou(), this.resta());
    this.relogio.unref?.();
  }
  acabou() {
    const v = this.e.vez;
    if (this.e.fase !== 'vez' || v.estado !== 'valendo') return;
    Object.assign(v, { resta: 0, estado: 'tempo', fimEm: null });
    this.aoEvento({ e: 'tempo' });
    if (this.e.auto) {
      if (v.carta) this.descarta();
      this.fechaVez();
    }
    this.mudou();
  }
  valeAgora() {
    const v = this.e.vez;
    return v?.carta && deDupla(v.jogo) ? v.vale ?? this.valor(this.acertosDaVez(v)) : null;
  }
  /** Soma (ou tira, se negativo) pontos e acertos dos dois que jogaram a carta `u`. */
  credita(u, pts, acertos) {
    const { e } = this;
    const { tipo, grupos } = this.bloco;
    const mais = (o, k, n) => (o[k] = Math.max(0, o[k] + n));
    for (const [id, k] of [[u.quem, tipo], [u.dupla, 'adivinha']]) {
      mais(e.pontos[id], 'total', pts);
      mais(e.pontos[id], k, pts);
      mais(e.pontos[id], 'acertos', acertos);
    }
    mais(grupos[e.grupo], 'pts', pts);
  }
  /** Resposta escrita, dada pelo nome escolhido na caixa. No desenho (e na mímica automática, que não tem juiz) só a dupla responde; no sim ou não, cada um tem um palpite por resposta, e serve o personagem (`id`) ou o anime dele (`obra`). */
  palpite(quem, { id, obra, n } = {}) {
    const { e } = this;
    const v = e.vez;
    if (e.fase !== 'vez') return;
    if (v.jogo === 'desenho' || (v.jogo === 'mimica' && e.auto)) {
      // `n` é a carta que a pessoa estava vendo: palpite atrasado não conta para a seguinte.
      if (quem !== v.dupla || v.estado !== 'valendo' || n !== v.usadas.length || !this.porId.has(id)) return;
      if (id === v.carta) return this.acertou(id);
      v.palpites.push({ quem, id });
      this.aoEvento({ e: 'errou', quem, txt: this.porId.get(id).titulo });
    } else if (v.jogo === 'simnao') {
      const [p, o] = [this.persPorId.get(id), this.porId.get(obra)];
      if (!this.podeTentar(v, quem) || (!p && !o)) return;
      if (p ? id === v.carta : obra === this.persPorId.get(v.carta).obra) return this.adivinhou(quem);
      const txt = p ? p.nome : o.titulo;
      v.palpites.push({ quem, txt, anime: !p, n: v.perguntas.length });
      this.aoEvento({ e: 'errou', quem, txt });
      if (this.rodadaAcabou(v)) {
        this.foto();
        return this.revela();
      }
    } else if (v.jogo === 'impostor') {
      if (quem !== v.impostor || v.estado !== 'chute' || !this.porId.has(id)) return;
      return this.marcaChute({ certo: id === v.carta, txt: this.porId.get(id).titulo });
    } else return;
    this.mudou();
  }
  /** Mímica: o anfitrião ouviu a resposta e não é essa. Só avisa todo mundo; o tempo e a carta seguem. */
  recusar() {
    const v = this.e.vez;
    if (this.e.fase === 'vez' && v.jogo === 'mimica' && v.carta) this.aoEvento({ e: 'errou', quem: v.dupla });
  }
  /** O anfitrião confirma o acerto. `carta` evita contar duas vezes num clique duplo. */
  acertou(carta) {
    const { e } = this;
    const v = e.vez;
    if (e.fase !== 'vez' || !deDupla(v.jogo) || !v.carta || v.carta !== carta) return;
    this.foto();
    const pts = this.valeAgora();
    const seg = Math.max(0, Math.round((v.desde - this.resta()) / 100) / 10);
    const u = { id: v.carta, r: 'acerto', pts, vale: pts, fixo: v.vale != null, seg, quem: v.quem, dupla: v.dupla };
    v.usadas.push(u);
    this.credita(u, pts, 1);
    if (!e.rapido || seg < e.rapido.seg) e.rapido = { seg, quem: v.quem, dupla: v.dupla, id: u.id };
    this.aoEvento({ e: 'acerto', pts, seg, quem: v.quem, dupla: v.dupla, grupo: e.grupo, carta: this.resumo(u.id, pts) });
    this.segue();
  }
  pular(carta) {
    const { e } = this;
    const v = e.vez;
    if (e.fase !== 'vez' || !deDupla(v.jogo) || !v.carta || v.carta !== carta) return;
    this.foto();
    this.descarta();
    this.aoEvento({ e: 'pulo', carta: this.resumo(v.carta, v.usadas.at(-1).vale) });
    this.segue();
  }
  descarta() {
    const v = this.e.vez;
    v.usadas.push({ id: v.carta, r: 'pulo', pts: 0, vale: this.valeAgora(), fixo: v.vale != null, quem: v.quem, dupla: v.dupla });
  }
  segue() {
    const v = this.e.vez;
    if (v.estado === 'tempo' || !v.mao.length) this.fechaVez();
    else this.proxima();
    this.mudou();
  }
  /** Fecha a vez sem dar ponto para a carta aberta. */
  passar() {
    const { e } = this;
    const v = e.vez;
    if (e.fase !== 'vez') return;
    this.foto();
    if (v.jogo === 'simnao') return this.revela();
    if (v.carta && deDupla(v.jogo)) this.descarta();
    this.aoEvento({ e: 'passou' });
    this.fechaVez();
    this.mudou();
  }
  fechaVez() {
    const v = this.e.vez;
    Object.assign(v, { resta: this.resta(), estado: 'fim', fimEm: null });
    if (deDupla(v.jogo)) v.carta = null;
    this.e.fase = 'resumo';
    this.acertaRelogio();
  }
  /** Corrige uma carta que já saiu: acerto vira erro, erro vira acerto, ou muda os pontos. Os outros acertos da vez se ajustam, menos os que têm valor posto pelo anfitrião (`fixo`). */
  corrigir({ i, r, pts } = {}) {
    const v = this.e.vez;
    const u = v?.usadas[i];
    if (!u || !['vez', 'resumo'].includes(this.e.fase)) return;
    this.foto();
    const eraAcerto = u.r === 'acerto';
    if (['acerto', 'pulo'].includes(r)) u.r = r;
    if (pts != null) Object.assign(u, { vale: inteiro(pts, 0, 20), fixo: true });
    let certos = 0;
    for (const x of v.usadas) {
      const [era, acertou] = [x.pts, x === u ? eraAcerto : x.r === 'acerto'];
      if (x.r === 'acerto') {
        if (!x.fixo) x.vale = this.valor(certos);
        certos++;
      }
      x.pts = x.r === 'acerto' ? x.vale : 0;
      if (x.pts !== era || acertou !== (x.r === 'acerto')) this.credita(x, x.pts - era, (x.r === 'acerto') - acertou);
    }
    if (u.r === 'pulo' && this.e.rapido?.id === u.id) this.e.rapido = null;
    this.mudou();
  }
  proximo() {
    const { e } = this;
    if (e.fase !== 'resumo') return;
    this.foto();
    e.vez = null;
    if (++e.grupo >= (this.bloco.grupos?.length ?? 1)) {
      e.grupo = 0;
      if (++e.partida >= this.tamanho()) {
        if (e.bloco + 1 >= e.plano.length) {
          e.partida = this.tamanho() - 1;
          return this.vaiFinal();
        }
        e.partida = 0;
        e.bloco++;
        e.fase = 'shuffle';
        this.embaralhou();
        return this.mudou();
      }
    }
    this.abreVez();
    this.mudou();
  }
  vaiFinal() {
    this.e.vez = null;
    this.e.fase = 'final';
    this.acertaRelogio();
    this.aoEvento({ e: 'final' });
    this.mudou();
  }
  reiniciar() {
    clearTimeout(this.relogio);
    this.volta = [];
    this.e = this.novo(this.e.cfg, this.e);
    this.mudou();
  }

  // ---------- sim ou não ----------
  sn(...estados) {
    const { e } = this;
    return e.fase === 'vez' && e.vez.jogo === 'simnao' && estados.includes(e.vez.estado) ? e.vez : null;
  }
  escolher(id) {
    const v = this.sn('escolha');
    if (!v || !v.mao.includes(id)) return;
    this.foto();
    this.e.vistos.push(...v.mao);
    Object.assign(v, { carta: id, estado: 'pergunta' });
    this.aoEvento({ e: 'escolheu' });
    this.mudou();
  }
  escrever(txt) {
    const v = this.sn('pergunta');
    if (!v) return;
    v.texto = frase(txt);
    this.mudou();
  }
  /** Responde à pergunta da vez. Na mesma pergunta, responder de novo corrige. */
  responder(r) {
    const v = this.sn('pergunta', 'resposta');
    if (!v || !['sim', 'nao'].includes(r)) return;
    if (v.estado === 'resposta') {
      if (v.perguntas.at(-1).r === r) return;
      this.foto();
      v.perguntas.at(-1).r = r;
    } else {
      this.foto();
      v.perguntas.push({ quem: v.da, txt: v.texto, r });
      Object.assign(v, { estado: 'resposta', texto: '', puladas: 0 });
    }
    this.aoEvento({ e: 'resposta', r, quem: v.quem, n: v.perguntas.length, txt: v.perguntas.at(-1).txt });
    this.mudou();
  }
  /** Passa para a próxima pessoa perguntar. Depois da última pergunta, revela quem era. */
  seguir() {
    const v = this.sn('resposta');
    if (!v) return;
    this.foto();
    if (v.perguntas.length >= this.e.cfg.perguntas) return this.revela();
    v.da = this.depoisDe(v);
    v.estado = 'pergunta';
    this.aoEvento({ e: 'pergunta', quem: v.da });
    this.mudou();
  }
  /** Quem pergunta depois: a próxima pessoa da roda que ainda não descobriu. */
  depoisDe(v) {
    const i = v.roda.indexOf(v.da);
    return [...v.roda.slice(i + 1), ...v.roda.slice(0, i + 1)].find((id) => !v.acertos.includes(id)) ?? v.da;
  }
  /** Um palpite por resposta: errou, tenta de novo depois da próxima. */
  podeTentar(v, id) {
    return ['pergunta', 'resposta'].includes(v.estado) && v.roda.includes(id) && !v.acertos.includes(id) && !v.palpites.some((p) => p.quem === id && p.n === v.perguntas.length);
  }
  /** Todos descobriram, ou já houve a última pergunta (que ainda dá um palpite a cada um) e ninguém mais pode tentar. */
  rodadaAcabou(v) {
    return v.acertos.length === v.roda.length || (v.estado === 'resposta' && v.perguntas.length >= this.e.cfg.perguntas && !v.roda.some((id) => this.podeTentar(v, id)));
  }
  /** Alguém descobriu, pela caixa de resposta ou pela mão do anfitrião. A rodada continua para os outros. */
  adivinhou(quem) {
    const v = this.sn('pergunta', 'resposta');
    if (!v || !v.roda.includes(quem) || v.acertos.includes(quem)) return;
    this.foto();
    v.palpites.push({ quem, certo: true, n: v.perguntas.length }); // não diz qual é: todo mundo vê esta lista
    this.mudaAcertos(v, [...v.acertos, quem]);
    const lugar = v.acertos.length;
    this.aoEvento({ e: 'descobriu', quem, lugar, pts: lugar > 1 ? v.resto : v.premio, resto: v.resto, faltam: v.roda.length - lugar });
    this.depoisDoAcerto(v);
    this.mudou();
  }
  /** O anfitrião corrige quem descobriu: 0 não descobriu, 1 foi o primeiro, 2 veio depois. */
  marcaAcerto({ quem, lugar } = {}) {
    const { e } = this;
    const v = e.vez;
    if (v?.jogo !== 'simnao' || !v.carta || !v.roda.includes(quem)) return;
    this.foto();
    const l = v.acertos.filter((id) => id !== quem);
    if (lugar) l.splice(lugar === 1 ? 0 : l.length, 0, quem);
    this.mudaAcertos(v, l);
    if (e.fase === 'vez') this.depoisDoAcerto(v);
    this.mudou();
  }
  depoisDoAcerto(v) {
    if (this.rodadaAcabou(v)) return this.revela();
    if (v.estado === 'pergunta' && v.acertos.includes(v.da)) Object.assign(v, { da: this.depoisDe(v), texto: '' });
  }
  /** Troca a lista de quem descobriu e acerta os pontos: o primeiro e o centro ganham o prêmio, os outros o resto. */
  mudaAcertos(v, novos) {
    v.premio ??= this.e.cfg.premio;
    v.resto ??= this.e.cfg.premioResto;
    const ganha = (l) => new Map([...l.map((id, i) => [id, i ? v.resto : v.premio]), ...(l.length ? [[v.quem, v.premio]] : [])]);
    const [antes, depois] = [ganha(v.acertos), ganha(novos)];
    for (const id of new Set([...antes.keys(), ...depois.keys()])) {
      const p = this.e.pontos[id];
      const n = (depois.get(id) ?? 0) - (antes.get(id) ?? 0);
      for (const [k, x] of [['total', n], ['simnao', n], ['acertos', depois.has(id) - antes.has(id)]]) p[k] = Math.max(0, p[k] + x);
    }
    v.palpites = v.palpites.filter((p) => !p.certo || novos.includes(p.quem));
    v.acertos = novos;
  }
  /** Fim da rodada: todo mundo vê quem era. */
  revela() {
    const v = this.e.vez;
    this.aoEvento(v.carta ? { e: 'revela', carta: this.ficha(v.carta), acertos: v.acertos.length } : { e: 'passou' });
    this.fechaVez();
    this.mudou();
  }
  vezDe({ id } = {}) {
    const i = this.imp('fala');
    if (i?.roda.includes(id)) {
      this.foto();
      i.da = id;
      this.aoEvento({ e: 'pergunta', quem: id });
      return this.mudou();
    }
    const v = this.sn('pergunta', 'resposta');
    if (!v || !v.roda.includes(id) || v.acertos.includes(id)) return;
    this.foto();
    Object.assign(v, { da: id, estado: 'pergunta', texto: '' });
    this.aoEvento({ e: 'pergunta', quem: id });
    this.mudou();
  }
  /** Conserta o histórico: troca a resposta, o texto, ou apaga a pergunta. */
  corrigePergunta({ i, r, txt, tira } = {}) {
    const v = this.sn('pergunta', 'resposta');
    const p = v?.perguntas[i];
    if (!p) return;
    this.foto();
    if (tira) {
      v.perguntas.splice(i, 1);
      if (v.estado === 'resposta' && i === v.perguntas.length) v.estado = 'pergunta';
    } else {
      if (['sim', 'nao'].includes(r)) p.r = r;
      if (txt !== undefined) p.txt = frase(txt);
    }
    this.mudou();
  }
  /** Mostra (ou esconde) a dica: o ano e os gêneros. O nome do anime já seria a resposta. */
  dica() {
    const v = this.sn('pergunta', 'resposta');
    if (!v) return;
    this.foto();
    v.dica = !v.dica;
    if (v.dica) this.aoEvento({ e: 'dica', txt: this.pista(v.carta) });
    this.mudou();
  }
  /** Gêneros de um anime em português, dos mais amplos para os mais específicos: "ação, comédia e aventura". */
  generos(obra, n = 3) {
    const lugar = (g) => (AMPLOS.indexOf(g) + 1 || 99);
    return [...this.porId.get(obra).generos].sort((a, b) => lugar(a) - lugar(b)).slice(0, n).map((x) => GENERO[x] ?? x).join(', ').replace(/, ([^,]*)$/, ' e $1');
  }
  pista(id) {
    const { obra } = this.persPorId.get(id);
    const { ano } = this.porId.get(obra);
    const g = this.generos(obra);
    return `${ano ? `anime de ${ano}` : 'anime'}${g ? ` com ${g}` : ''}`;
  }
  /** O que cada jogador pode fazer pelo próprio aparelho: escolher o que desenha e jogar o sim ou não. */
  jogada(id, m) {
    if (m.a === 'pegar') return void (id === this.e.vez?.quem && this.pegar(m.id));
    if (m.a === 'falar') return void (id === this.imp('fala')?.da && this.falar(m.txt, m.n));
    if (m.a === 'votar') return void (this.imp('voto') && this.votar({ quem: id, em: m.em }));
    if (this.e.auto && this.e.fase === 'vez' && deDupla(this.e.vez.jogo)) {
      // Sem anfitrião de fora, quem está no centro começa a própria vez, pula a carta e, na mímica, confirma o que ouviu.
      if (id !== this.e.vez.quem) return;
      if (m.a === 'valendo') this.valendo();
      else if (m.a === 'pular') this.pular(m.carta);
      else if (m.a === 'acertou' && this.e.vez.jogo === 'mimica') this.acertou(m.carta);
      return;
    }
    const v = this.sn('escolha', 'pergunta', 'resposta');
    if (!v) return;
    if (id === v.quem) {
      if (m.a === 'escolher') this.escolher(m.id);
      else if (m.a === 'responder') this.responder(m.r);
      else if (m.a === 'seguir') this.seguir();
    } else if (id === v.da && m.a === 'escrever') this.escrever(m.txt);
  }

  // ---------- impostor ----------
  imp(...estados) {
    const { e } = this;
    return e.fase === 'vez' && e.vez.jogo === 'impostor' && estados.includes(e.vez.estado) ? e.vez : null;
  }
  /** Uma rodada nova, ainda sem distribuir as cartas. A ordem de falar é sorteada a cada rodada. */
  vezImpostor({ impostor = this.sorteiaImpostor(), carta = this.sorteiaSegredo() } = {}) {
    return { jogo: 'impostor', impostor, carta, estado: 'pronto', roda: embaralha(this.ids, this.sorte), da: null, palavras: [], votos: {}, aberto: false, chute: null, pagos: {}, usadas: [], resta: 0 };
  }
  /** Sorteio puro: os seis têm sempre a mesma chance, e a mesma pessoa pode sair de novo na rodada seguinte. */
  sorteiaImpostor() {
    return this.tira(this.ids, 1)[0];
  }
  /** Os animes que já saíram no impostor. */
  segredos() {
    return this.e.plano?.flatMap((b) => b.animes ?? []) ?? [];
  }
  /** Um anime que os seis conhecem. De preferência um que ainda não apareceu na partida, mas conhecer vale mais: quem não conhece pareceria o impostor. */
  sorteiaSegredo(fora = []) {
    const nao = new Set([...this.segredos(), ...fora]);
    const saiu = new Set([...this.e.queimadas, ...this.e.vistos.map((id) => this.persPorId.get(id)?.obra)]);
    const viram = new Map(this.cartas.map((c) => [c.id, this.ids.filter((id) => this.viu(c, id)).length]));
    for (let minimo = this.ids.length; minimo >= 0; minimo--) {
      const l = this.cartas.filter((c) => viram.get(c.id) >= minimo && !nao.has(c.id));
      const novos = l.filter((c) => !saiu.has(c.id));
      if (l.length) return this.tira(novos.length ? novos : l, 1)[0].id;
    }
    return this.cartas[0].id;
  }
  distribuir() {
    const v = this.imp('pronto');
    if (!v) return;
    this.foto();
    this.bloco.animes.push(v.carta);
    Object.assign(v, { estado: 'fala', da: v.roda[0] });
    this.aoEvento({ e: 'distribuiu' });
    this.mudou();
  }
  /** Trocar o anime ou o impostor começa a rodada de novo: alguém já viu a carta. */
  trocarSegredo(por) {
    const v = this.imp('pronto', 'fala', 'voto');
    if (!v || (por != null && !this.porId.has(por)) || por === v.carta) return;
    this.foto();
    this.e.vez = this.vezImpostor({ impostor: v.impostor, carta: por ?? this.sorteiaSegredo([v.carta]) });
    this.aoEvento({ e: 'cartas' });
    this.mudou();
  }
  trocarImpostor({ quem } = {}) {
    const v = this.imp('pronto', 'fala', 'voto');
    if (!v || quem === v.impostor || (quem != null && !this.ids.includes(quem))) return;
    this.foto();
    this.e.vez = this.vezImpostor({ impostor: quem ?? this.sorteiaImpostor(), carta: v.estado === 'pronto' ? v.carta : this.sorteiaSegredo([v.carta]) });
    this.aoEvento({ e: 'cartas' });
    this.mudou();
  }
  /** A pessoa da vez disse a palavra. Escrever é opcional. Quando todos falaram em todas as voltas, abre a votação. */
  falar(txt, n) {
    const v = this.imp('fala');
    if (!v || (n != null && n !== v.palavras.length)) return; // `n`: clique duplo não passa a vez de duas pessoas
    this.foto();
    v.palavras.push({ quem: v.da, txt: frase(txt).slice(0, 40).trim() });
    const falou = (id) => v.palavras.filter((p) => p.quem === id).length;
    const menos = Math.min(...v.roda.map(falou));
    if (menos >= this.e.cfg.impVoltas) this.abreVoto(v);
    else {
      // O próximo da roda entre quem falou menos: se o anfitrião mudou a ordem, ninguém fica sem falar.
      const i = v.roda.indexOf(v.da) + 1;
      v.da = [...v.roda.slice(i), ...v.roda.slice(0, i)].find((id) => falou(id) === menos);
      this.aoEvento({ e: 'pergunta', quem: v.da });
    }
    this.mudou();
  }
  abreVoto(v) {
    Object.assign(v, { estado: 'voto', da: null });
    this.aoEvento({ e: 'votacao' });
  }
  /** O anfitrião encurta as palavras e vai direto para a votação. */
  votacao() {
    const v = this.imp('fala');
    if (!v) return;
    this.foto();
    this.abreVoto(v);
    this.mudou();
  }
  /** Um voto por pessoa, que dá para mudar até o anfitrião revelar. O anfitrião corrige depois também. */
  votar({ quem, em } = {}) {
    const v = this.e.vez;
    if (v?.jogo !== 'impostor' || !['voto', 'chute', 'fim'].includes(v.estado) || !v.roda.includes(quem) || quem === em || (em != null && !v.roda.includes(em)) || v.votos[quem] === em) return;
    if (v.aberto) this.foto();
    const novo = !v.votos[quem];
    if (em == null) delete v.votos[quem];
    else v.votos[quem] = em;
    if (v.aberto) {
      this.pagaImpostor(v);
      if (v.estado === 'chute' && !this.pego(v)) this.fechaVez(); // a correção salvou o impostor: não tem mais o que adivinhar
    } else if (novo) this.aoEvento({ e: 'votou' }); // não diz quem votou em quem
    this.mudou();
  }
  /** Pego é quem recebeu mais votos do que qualquer outra pessoa. Empate salva. */
  pego(v) {
    const n = (id) => Object.values(v.votos).filter((x) => x === id).length;
    return v.roda.every((id) => id === v.impostor || n(id) < n(v.impostor));
  }
  desmascarar() {
    const v = this.imp('voto');
    if (!v) return;
    this.foto();
    const { impVoto: voto, impFuga: fuga, impChute: chute } = this.e.cfg;
    Object.assign(v, { aberto: true, premios: { voto, fuga, chute } });
    this.pagaImpostor(v);
    const pego = this.pego(v);
    this.aoEvento({ e: 'desmascara', quem: v.impostor, pego });
    if (pego && chute) v.estado = 'chute';
    else this.fechaVez();
    this.mudou();
  }
  /** O impostor pego disse qual é o anime, pela caixa ou em voz alta com o anfitrião julgando. */
  marcaChute({ certo, txt = '' } = {}) {
    const v = this.e.vez;
    if (v?.jogo !== 'impostor' || !v.aberto || (certo == null && v.estado === 'chute')) return;
    this.foto();
    v.chute = certo == null ? null : { certo: !!certo, txt };
    this.pagaImpostor(v);
    if (this.imp('chute')) {
      this.aoEvento({ e: 'chutou', quem: v.impostor, certo: !!certo, txt, pts: v.pagos[v.impostor] });
      this.fechaVez();
    }
    this.mudou();
  }
  /** Refaz os pontos da rodada e soma só a diferença do que já tinha sido pago. */
  pagaImpostor(v) {
    const { voto, fuga, chute } = v.premios;
    for (const id of v.roda) {
      const pts = id !== v.impostor ? (v.votos[id] === v.impostor ? voto : 0) : !this.pego(v) ? fuga : v.chute?.certo ? chute : 0;
      const era = v.pagos[id] ?? 0;
      const p = this.e.pontos[id];
      for (const [k, n] of [['total', pts - era], ['impostor', pts - era], ['acertos', (pts > 0) - (era > 0)]]) p[k] = Math.max(0, p[k] + n);
      v.pagos[id] = pts;
    }
  }
  corrigePalavra({ i, txt, tira } = {}) {
    const v = this.imp('fala', 'voto');
    if (!v?.palavras[i]) return;
    this.foto();
    if (tira) v.palavras.splice(i, 1);
    else v.palavras[i].txt = frase(txt).slice(0, 40).trim();
    this.mudou();
  }

  // ---------- o anfitrião muda o que quiser ----------
  ajustar(id, v) {
    if (!this.e.pontos[id]) return;
    this.pontuar({ id, v: this.e.pontos[id].total + inteiro(v, -50, 50) });
  }
  pontuar({ id, v } = {}) {
    if (!this.e.pontos[id]) return;
    this.foto();
    this.e.pontos[id].total = inteiro(v, 0, 9999);
    this.mudou();
  }
  placarGrupo({ n, v } = {}) {
    const g = this.bloco?.grupos?.[n];
    if (!g) return;
    this.foto();
    g.pts = inteiro(v, 0, 9999);
    this.mudou();
  }
  /** Troca duas pessoas de lugar entre os grupos do bloco atual. */
  trocarLugar({ a, b } = {}) {
    const { e } = this;
    const gs = this.bloco?.grupos;
    const [ga, gb] = [a, b].map((x) => gs?.find((g) => g.quem.includes(x)));
    if (!ga || !gb || ga === gb || e.fase === 'final') return;
    this.foto();
    const troca = (x) => (x === a ? b : x === b ? a : x);
    for (const g of [ga, gb]) Object.assign(g, { quem: g.quem.map(troca), ordem: g.ordem.map(troca) });
    const v = e.vez;
    if (e.fase === 'vez' && [ga, gb].includes(gs[e.grupo])) {
      Object.assign(v, { quem: troca(v.quem), dupla: troca(v.dupla) });
      if (v.estado === 'mao') this.novaMao();
    }
    this.aoEvento({ e: 'centro' });
    this.mudou();
  }
  /** Pula para qualquer ponto da partida, para a frente ou para trás. Os pontos ficam como estão. */
  irPara({ bloco, partida = 0, grupo = 0 } = {}) {
    const { e } = this;
    const b = e.plano?.[bloco];
    if (!b || e.fase === 'lobby' || !(partida >= 0 && partida < this.tamanho(b)) || !(grupo >= 0 && grupo < (b.grupos?.length ?? 1))) return;
    this.foto();
    Object.assign(e, { bloco, partida, grupo, vez: null });
    if (partida || grupo) this.abreVez();
    else {
      e.fase = 'shuffle';
      this.acertaRelogio();
      this.embaralhou();
    }
    this.mudou();
  }
  encerrar() {
    if (['lobby', 'final'].includes(this.e.fase)) return;
    this.foto();
    this.vaiFinal();
  }
  /** Blocos que ainda não começaram podem entrar, sair ou mudar de ordem. Na sala de espera, todos. */
  roteiro({ poe, tira, move, d } = {}) {
    const { e } = this;
    const lobby = e.fase === 'lobby';
    const l = lobby ? [...e.cfg.roteiro] : e.plano;
    const livre = lobby ? 0 : e.bloco + 1;
    if (!lobby) this.foto();
    if (TIPOS.includes(poe) && l.length < MAX_BLOCOS) l.push(lobby ? poe : this.sorteiaResto(e.plano.slice(-3), [poe])[0]);
    else if (tira >= livre && tira < l.length && l.length > 1) l.splice(tira, 1);
    else if (move >= livre && move + d >= livre && move + d < l.length) [l[move], l[move + d]] = [l[move + d], l[move]];
    if (lobby) e.cfg = acertaCfg({ roteiro: l }, e.cfg);
    this.mudou();
  }
  regras(cfg) {
    const { e } = this;
    const { roteiro, ...resto } = cfg ?? {};
    if (e.fase !== 'lobby') this.foto();
    const era = e.cfg;
    e.cfg = acertaCfg(resto, era);
    const v = e.vez;
    if (v?.estado === 'mao' && e.cfg[v.jogo] !== era[v.jogo]) v.resta = e.cfg[v.jogo] * 1000;
    v?.escolhidas?.splice(this.quantos(v));
    if (e.cfg.impRodadas !== era.impRodadas) e.plano?.forEach((b, i) => b.rodadas && i >= e.bloco && (b.rodadas = Math.max(e.cfg.impRodadas, i === e.bloco && e.fase !== 'shuffle' ? e.partida + 1 : 1)));
    if (e.cfg.partidas !== era.partidas) {
      e.plano?.forEach((b, i) => {
        if (!b.grupos || i < e.bloco) return;
        const feitas = i === e.bloco && e.fase !== 'shuffle' ? e.partida + 1 : 0;
        const n = Math.max(e.cfg.partidas, feitas);
        for (const g of b.grupos) {
          // Sai a vez de quem ainda iria mais ao centro, para os dois da dupla ficarem iguais.
          const vezes = (x) => g.ordem.filter((o) => o === x).length;
          while (g.ordem.length > n) g.ordem.splice(g.ordem.lastIndexOf(g.ordem.slice(feitas).sort((x, y) => vezes(y) - vezes(x))[0]), 1);
          while (g.ordem.length < n) g.ordem.push([...g.quem].sort((x, y) => vezes(x) - vezes(y))[0]);
        }
      });
    }
    this.mudou();
  }

  // ---------- desenho ----------
  desenhar(id, m) {
    const { e } = this;
    if (e.fase !== 'vez' || e.vez.jogo !== 'desenho' || e.vez.quem !== id || e.vez.estado !== 'valendo') return null;
    const T = e.tracos;
    const pts = (v) => (Array.isArray(v) ? v.slice(0, 400).map((n, i) => inteiro(n, -200, (i % 2 ? ALTURA : LARGURA) + 200)) : []);
    if (m.a === 'ini') {
      if (T.length >= MAX_TRACOS || !FERRAMENTAS.has(m.f)) return null;
      const p = pts(m.p);
      if (m.f !== 'limpar' && p.length < 2) return null;
      const o = { k: inteiro(m.k, 0, 1e9), f: m.f, c: cor(m.c), e: inteiro(m.e, 1, 160), o: inteiro(m.o ?? 100, 5, 100), x: m.x ? 1 : 0, p };
      T.push(o);
      e.refaz = [];
      return { a: 'ini', ...o };
    }
    if (m.a === 'mais') {
      const o = T[T.length - 1];
      const p = pts(m.p);
      if (!o || o.k !== m.k || p.length % 2 || o.p.length + p.length > MAX_PONTOS * 2) return null;
      if (o.f === 'pincel' || o.f === 'borracha') o.p.push(...p);
      else if (['linha', 'retangulo', 'elipse'].includes(o.f) && p.length === 2) o.p = [o.p[0], o.p[1], ...p];
      else return null;
      return { a: 'mais', k: o.k, p };
    }
    if (m.a === 'fim') return { a: 'fim', k: inteiro(m.k, 0, 1e9) };
    if (m.a === 'desfaz' || m.a === 'refaz') {
      const [de, para] = m.a === 'desfaz' ? [T, e.refaz] : [e.refaz, T];
      const o = de.pop();
      if (!o) return null;
      para.push(o);
      return { a: m.a };
    }
    return null;
  }

  // ---------- o que cada um enxerga ----------
  resumo(id, pts) {
    const c = this.porId.get(id);
    return { id, titulo: c.titulo, romaji: c.romaji, ano: c.ano, capa: c.capa, cor: c.cor, personagens: c.personagens ?? [], pts: pts ?? nivel(c) };
  }
  ficha(id) {
    const p = this.persPorId.get(id);
    return { id, titulo: p.nome, romaji: this.porId.get(p.obra).titulo, capa: p.foto, personagens: [], pts: this.e.cfg.premio };
  }
  ranking() {
    const p = this.e.pontos;
    const ord = [...this.ids].sort((a, b) => p[b].total - p[a].total || p[b].acertos - p[a].acertos);
    const igual = (a, b) => p[a].total === p[b].total && p[a].acertos === p[b].acertos;
    let pos = 0;
    return ord.map((id, i) => {
      if (!i || !igual(id, ord[i - 1])) pos = i + 1;
      return { id, pos, ...p[id] };
    });
  }
  premios() {
    const { e } = this;
    const melhor = (k) => {
      const max = Math.max(...this.ids.map((id) => e.pontos[id][k]));
      return { pts: max, quem: max ? this.ids.filter((id) => e.pontos[id][k] === max) : [] };
    };
    const duplas = e.plano.flatMap((b) => b.grupos?.map((g) => ({ quem: g.quem, tipo: b.tipo, pts: g.pts })) ?? []);
    return {
      mimica: melhor('mimica'), desenho: melhor('desenho'), adivinha: melhor('adivinha'), impostor: melhor('impostor'), simnao: melhor('simnao'),
      dupla: duplas.reduce((a, b) => (b.pts > a.pts ? b : a), { quem: [], tipo: 'mimica', pts: 0 }), rapido: e.rapido && { ...e.rapido, carta: this.resumo(e.rapido.id) },
    };
  }
  visao(papel, eu) {
    const { e } = this;
    const host = papel === 'host' && !e.auto; // quem joga não vê carta, plano nem impostor, mesmo sendo o anfitrião
    const b = this.bloco;
    return {
      agora: this.agora(), fase: e.fase, auto: e.auto, gente: e.gente, podeComecar: this.podeComecar(), cfg: e.cfg,
      parado: e.auto && (e.parado || (e.fase === 'vez' && e.vez.estado === 'pausa')), piloto: e.piloto && { total: e.piloto.total, resta: e.parado ? e.piloto.resta : Math.max(0, e.piloto.fim - this.agora()) }, bloco: e.bloco, partida: e.partida, grupo: e.grupo, tipo: b?.tipo ?? null,
      roteiro: e.plano?.map((x) => ({ tipo: x.tipo, partidas: this.tamanho(x) })) ?? null,
      grupos: b?.grupos?.map((g) => ({ letra: g.letra, quem: g.quem, pts: g.pts })) ?? null,
      antes: b && !b.grupos ? e.plano[e.bloco - 1]?.grupos?.map((g) => g.quem) ?? null : undefined, // grupos que se desfazem quando começa um jogo sem duplas
      faltaCentro: b?.ordem && ['vez', 'resumo'].includes(e.fase) ? this.ids.filter((id) => b.ordem.slice(e.partida + 1).includes(id)) : undefined, // na ordem dos perfis: não conta quem é o próximo
      sorteio: e.sorteio ?? 0, ranking: this.ranking(),
      vez: e.vez && this[{ simnao: 'visaoSimNao', impostor: 'visaoImpostor' }[e.vez.jogo] ?? 'visaoDupla'](host, eu),
      premios: e.fase === 'final' ? this.premios() : undefined,
      podeDesfazer: host ? this.volta.length > 0 : undefined,
      plano: host ? e.plano : undefined,
    };
  }
  visaoDupla(host, eu) {
    const v = this.e.vez;
    const sabe = host || (eu === v.quem && v.estado !== 'mao');
    const n = v.usadas.length;
    const certos = this.acertosDaVez(v);
    const escolhe = this.quantos(v);
    const naMao = (id, i) => {
      if (!escolhe) return this.resumo(id, this.valor(certos + (v.carta ? 1 : 0) + i));
      const ordem = v.escolhidas.indexOf(id) + 1; // 0: ainda não escolhida, então ainda não vale nada
      return { ...this.resumo(id, ordem && this.valor(ordem - 1)), ordem };
    };
    return {
      jogo: v.jogo, quem: v.quem, dupla: v.dupla, estado: v.estado, resta: this.resta(), n, faltam: escolhe || v.mao.length, escolhe: escolhe ? { n: escolhe, ja: v.escolhidas.length } : null, palpites: v.palpites.map((p, k) => ({ k, quem: p.quem, txt: this.porId.get(p.id).titulo })).slice(-6), vale: this.valeAgora(),
      usadas: v.usadas.map((u) => ({ ...this.resumo(u.id, u.pts || u.vale), pts: u.pts, vale: u.vale, r: u.r, seg: u.seg })),
      carta: sabe && v.carta ? this.resumo(v.carta, this.valeAgora()) : undefined,
      mao: host || (escolhe && eu === v.quem) ? v.mao.map(naMao) : undefined,
    };
  }
  /** Quem é o impostor só aparece para o anfitrião e, depois da votação, para todos. Cada jogador sabe só de si. */
  visaoImpostor(host, eu) {
    const v = this.e.vez;
    const fim = v.estado === 'fim';
    const aberto = host || v.aberto || fim;
    const meu = v.roda.includes(eu) && v.estado !== 'pronto';
    const sou = eu === v.impostor;
    const { impVoto: voto, impFuga: fuga, impChute: chute, impVoltas: voltas } = this.e.cfg;
    return {
      jogo: v.jogo, estado: v.estado, roda: v.roda, da: v.da, palavras: v.palavras, voltas, n: v.palavras.length, usadas: [], premios: v.premios ?? { voto, fuga, chute },
      votaram: Object.keys(v.votos), meuVoto: v.votos[eu] ?? null,
      sou: meu ? (sou ? 'impostor' : 'inocente') : undefined,
      genero: host || (meu && sou) ? this.generos(v.carta, this.e.cfg.impDica) : undefined,
      carta: host || fim || (meu && !sou) ? this.resumo(v.carta) : undefined,
      ...(aberto && { impostor: v.impostor, votos: v.votos }),
      ...((v.aberto || fim) && { aberto: v.aberto, pego: v.aberto && this.pego(v), chute: v.chute, pagos: v.pagos }),
    };
  }
  visaoSimNao(host, eu) {
    const v = this.e.vez;
    const sabe = host || eu === v.quem || v.estado === 'fim' || v.acertos.includes(eu);
    return {
      jogo: v.jogo, quem: v.quem, estado: v.estado, roda: v.roda, da: v.da, perguntas: v.perguntas, texto: v.texto, limite: this.e.cfg.perguntas, prox: this.depoisDe(v),
      acertos: v.acertos, premio: v.premio ?? this.e.cfg.premio, resto: v.resto ?? this.e.cfg.premioResto, podeTentar: this.podeTentar(v, eu), tentam: v.roda.filter((id) => this.podeTentar(v, id)).length,
      palpites: v.palpites, dica: v.dica && v.carta ? this.pista(v.carta) : null, usadas: [], n: v.perguntas.length,
      carta: sabe && v.carta ? this.ficha(v.carta) : undefined,
      mao: v.estado === 'escolha' && (host || eu === v.quem) ? v.mao.map((id) => this.ficha(id)) : undefined,
    };
  }
}
