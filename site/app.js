import { html, render, useEffect, useLayoutEffect, useRef, useState } from './lib/preact.js';
import { Atelie, QuadroAoVivo } from './desenho.js';
import { Bt, Carta, COR_GRUPO, deDupla, Fichas, GRUPO, Icone, LETRAS, Logo, nomeDe, raios, Relogio, Retrato, Som, TIPO } from './pecas.js';
import { chave, conecta, papel, rede, solta } from './rede.js';
import { Abertura, Convite, Fechada } from './abertura.js';
import { Entrada } from './escolha.js';
import { Contagem, Modo, Parado, QuemJoga, Segue } from './automatico.js';
import { acertou, clarao, errou, treme, voa } from './golpes.js';
import { reage } from './humor.js';
import { espia, Espia, Reacao, useCaras } from './reacoes.js';
import { Mesa, minutos } from './mesa.js';
import { abreNomes, Chutes, Palpite } from './palpite.js';
import { Desmascara, Impostor, ResumoImpostor, SeuPapel, SuaCarta } from './impostor.js';
import { ResumoSimNao, Roda, SimNao } from './simnao.js';
import { toca } from './sons.js';
import { Ceu } from './ceu.js';
import { anel, cacos, chuva, estoura } from './festa.js';
import { PaginaArte } from './pagina-arte.js';

// ---------- céu ----------
const ceu = new Ceu(document.getElementById('ceu'));
const HORA = ['manha', 'tarde', 'crepusculo', 'noite'];
/** Os blocos de dupla atravessam o dia, da manhã à noite. O impostor e o sim ou não têm um céu só deles. */
function horaDe(s) {
  if (s?.fase === 'final') return 'final';
  if (!s?.roteiro || s.fase === 'lobby' || s.papel === 'fora') return 'manha';
  if (!deDupla(s.tipo)) return s.tipo === 'impostor' ? 'lua' : 'misterio';
  const duplas = s.roteiro.map((b, i) => (deDupla(b.tipo) ? i : -1)).filter((i) => i >= 0);
  return HORA[Math.floor((duplas.indexOf(s.bloco) * 4) / Math.max(4, duplas.length))];
}
/** Tem os botões de comando. No automático, só na sala de espera: depois a partida anda sozinha. */
const comanda = (s) => s?.papel === 'host' && (!s.auto || s.fase === 'lobby');
const corDoGrupo = (n) => GRUPO[n] ?? 'gs';
function Fundo({ s }) {
  const hora = horaDe(s);
  const url = s?.arte['ceu-' + hora] ?? s?.provisorio['ceu-' + hora];
  const fundo = useRef();
  useEffect(() => {
    ceu.muda(hora);
    ceu.arte = !!url;
    document.documentElement.dataset.hora = hora;
  }, [hora, url]);
  useEffect(() => {
    const f = (e) => fundo.current?.style.setProperty('--px-mouse', (e.clientX / innerWidth - 0.5).toFixed(3));
    addEventListener('pointermove', f, { passive: true });
    return () => removeEventListener('pointermove', f);
  }, []);
  return html`<div class="fundo" ref=${fundo} aria-hidden="true">${url && html`<div key=${url} style=${{ backgroundImage: `url("${url}")` }}></div>`}</div>`;
}

// ---------- pedaços ----------
function Topo({ s, mesa }) {
  const jogo = !['lobby', 'final'].includes(s.fase);
  return html`<header class="topo">
    <${Logo} s=${s} cls="mini" />
    ${jogo && html`<ol class="trilha" style=${{ '--n': s.roteiro.length }} data-cheia=${s.roteiro.length > 6 || null} aria-label=${`Bloco ${s.bloco + 1} de ${s.roteiro.length}, ${TIPO[s.tipo]}, partida ${s.partida + 1} de ${s.roteiro[s.bloco].partidas}`}>
      ${s.roteiro.map(({ tipo: t, partidas }, b) => html`<li key=${b} class=${`${b === s.bloco ? 'aqui' : ''} ${b < s.bloco ? 'foi' : ''}`}>
        <${Icone} n=${t} /><span>${b === s.bloco ? TIPO[t] : ''}</span>
        ${Array.from({ length: partidas }, (_, p) => html`<i key=${p} class=${b < s.bloco || (b === s.bloco && p < s.partida) ? 'foi' : b === s.bloco && p === s.partida ? 'aqui' : ''}></i>`)}
      </li>`)}
    </ol>`}
    <div class="topo-fim">
      <${Contagem} s=${s} />
      ${comanda(s) && html`<button class="redondo" aria-pressed=${mesa} aria-label="Mesa do anfitrião" title="Mesa do anfitrião: mudar qualquer coisa (M)" onClick=${(e) => (e.currentTarget.blur(), solta('mesa', {}))}><${Icone} n="mesa" /></button><a class="redondo" href=${'/arte#' + chave} target="_blank" aria-label="Imagens do GPT" title="Imagens do GPT"><${Icone} n="imagem" /></a>`}
      <${Som} />
      ${s.papel === 'jogador' && !s.dono && s.fase !== 'vez' && html`<button class="redondo" aria-label="Trocar de perfil" title="Trocar de perfil" onClick=${rede.sai}><${Icone} n="sair" /></button>`}
    </div>
  </header>`;
}

// ---------- sala de espera ----------
function Lobby({ s }) {
  const host = s.papel === 'host';
  const dono = s.perfis.anfitriao.id;
  const faltam = s.perfis.jogadores.filter((j) => j.id !== dono && !s.online.includes(j.id));
  const passo = (k, nome) => html`<div class="passo"><span>${nome}</span>
    <button aria-label=${`Menos tempo de ${nome}`} onClick=${() => rede.manda({ t: 'regras', cfg: { [k]: s.cfg[k] - 15 } })}>−</button><b>${minutos(s.cfg[k])}</b>
    <button aria-label=${`Mais tempo de ${nome}`} onClick=${() => rede.manda({ t: 'regras', cfg: { [k]: s.cfg[k] + 15 } })}>+</button></div>`;
  return html`<main class="lobby">
    <h1 class="telop grande">${host ? (faltam.length ? `${faltam.length > 1 ? 'Faltam' : 'Falta'} ${faltam.length}` : 'Todo mundo aqui!') : s.papel === 'tela' ? 'Já vai começar' : 'Você está dentro!'}</h1>
    ${host && s.auto ? html`<${QuemJoga} s=${s} />` : html`<ul class="elenco">
      ${s.perfis.jogadores.map((j, i) => html`<li key=${j.id} class=${s.online.includes(j.id) || j.id === dono ? 'on' : ''} style=${{ '--p': j.cor, '--i': i }}>
        <${Retrato} s=${s} id=${j.id} /><strong>${j.nome}</strong></li>`)}
    </ul>`}
    ${host ? html`<section class="placa painel-lobby">
      <${Modo} s=${s} />
      <${Convite} s=${s}><a href=${`${new URL(s.convite.url).pathname}/tela`} target="_blank">Abrir a tela para transmitir</a><//>
      <ol class="programa" aria-label="Ordem dos jogos">${s.cfg.roteiro.map((t, i) => html`<li key=${i + t}><${Icone} n=${t} />${TIPO[t]}${s.cfg.roteiro.length > 1 && html`<button aria-label=${`Tirar ${TIPO[t]}`} title="Tirar" onClick=${() => rede.manda({ t: 'roteiro', tira: i })}><${Icone} n="erro" /></button>`}</li>`)}
        <li class="mais">${Object.keys(TIPO).map((t) => html`<button key=${t} aria-label=${`Pôr mais ${TIPO[t]}`} title=${`Pôr mais ${TIPO[t]}`} onClick=${() => rede.manda({ t: 'roteiro', poe: t })}><${Icone} n="mais" /><${Icone} n=${t} /></button>`)}</li></ol>
      <div class="passos">${passo('mimica', 'Mímica')}${passo('desenho', 'Desenho')}</div>
      <div class="acoes"><${Bt} n="mesa" onClick=${() => solta('mesa', { aba: 'regras' })}>Todas as regras<//><${Bt} cls="forte enorme" disabled=${!s.podeComecar} onClick=${() => rede.manda({ t: 'comecar' })}>${!s.podeComecar ? 'Escolha 4 ou 6 pessoas' : deDupla(s.cfg.roteiro[0]) ? 'Sortear as duplas' : 'Começar'}<//></div>
    </section>` : html`<p class="telop">Esperando ${s.perfis.anfitriao.nome} ${deDupla(s.cfg.roteiro[0]) ? 'sortear as duplas' : 'começar'}</p>`}
  </main>`;
}

const PONTOS = ['1 ponto no primeiro acerto', '2 no segundo', '3 no terceiro'];
/** "1 ponto no primeiro acerto, 2 no segundo", conforme quantas cartas a vez tem. */
const valem = (n) => PONTOS.slice(0, n).join(', ');

// ---------- sorteio das duplas ----------
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
function Shuffle({ s }) {
  const certo = s.grupos.flatMap((g) => g.quem);
  const agora = useRef(certo);
  agora.current = certo;
  const [ordem, setOrdem] = useState(certo);
  const [pronto, setPronto] = useState(calmo);
  const [pego, setPego] = useState(null);
  const host = s.papel === 'host';
  useEffect(() => {
    if (calmo) return;
    let n = 0;
    const mistura = () => {
      toca('carta');
      setOrdem((o) => {
        const a = [...o];
        for (let k = 0; k < 2; k++) {
          const [i, j] = [0, 0].map(() => Math.floor(Math.random() * a.length));
          [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
      });
      if (++n < 11) return void (t = setTimeout(mistura, 170 + n * 14));
      t = setTimeout(() => {
        setPronto(true);
        toca('sorteado');
        clarao('luz', 260);
        treme(7, 260);
        s.grupos.forEach((_, i) => estoura({ x: (i + 0.5) / s.grupos.length, y: 0.5, cores: [COR_GRUPO[i], '#fff'], n: 40, forca: 0.8 }));
      }, 420);
    };
    let t = setTimeout(mistura, 350);
    return () => clearTimeout(t);
  }, []);
  // O anfitrião clica em duas pessoas de grupos diferentes e elas trocam de lugar.
  const pega = (id) => {
    toca('carta');
    if (!pego || Math.floor(certo.indexOf(id) / 2) === Math.floor(certo.indexOf(pego) / 2)) return setPego(id === pego ? null : id);
    rede.manda({ t: 'trocarLugar', a: pego, b: id });
    setPego(null);
  };
  return html`<main class=${'shuffle' + (pronto ? ' pronto' : '')}>
    <h1 class="telop grande"><span class="kanji" aria-hidden="true">${pronto ? '始' : '組替'}</span>${pronto ? `${TIPO[s.tipo]}, valendo!` : 'Sorteando as duplas'}</h1>
    <div class="baralho" style=${{ '--np': certo.length, '--ng': s.grupos.length }}>
      ${s.grupos.map((g, i) => html`<div key=${g.letra} class=${`berco ${GRUPO[i]}`} style=${{ '--n': i }}><b>${g.letra}</b></div>`)}
      ${s.perfis.jogadores.map(({ id }) => {
        const i = (pronto ? certo : ordem).indexOf(id);
        const T = host && pronto ? 'button' : 'div';
        return html`<${T} key=${id} class=${`ficha ${pego === id ? 'pega' : ''}`} style=${{ '--i': i, '--par': Math.floor(i / 2), '--lado': i % 2, zIndex: 5 + (i % 3) }} ...${T === 'button' ? { onClick: () => pega(id), 'aria-pressed': pego === id } : {}}><div class="ficha-corpo"><${Retrato} s=${s} id=${id} /></div><strong>${nomeDe(s, id)}</strong><//>`;
      })}
    </div>
    <div class="acoes">${host ? pronto && html`
        <${Bt} n="troca" onClick=${() => rede.manda({ t: 'sortear' })}>Sortear de novo<//>
        <${Bt} cls="forte enorme" onClick=${() => rede.manda({ t: 'bora' })}>Começar ${s.tipo === 'mimica' ? 'a mímica' : 'o desenho'}<//>` : pronto && html`<p class="telop">${s.tipo === 'mimica' ? `${minutos(s.cfg.mimica)} para ${s.cfg.cartasMimica} ${s.cfg.cartasMimica > 1 ? 'animes' : 'anime'}: ${valem(s.cfg.cartasMimica)}` : `Quem desenha escolhe ${s.cfg.desenhos} de ${s.cfg.cartasDesenho} animes, e o outro escreve o nome: ${valem(s.cfg.desenhos)}`}</p>${s.dono && html`<${Bt} cls="forte" onClick=${() => rede.manda({ t: 'avancar' })}>Começar ${s.tipo === 'mimica' ? 'a mímica' : 'o desenho'}<//>`}`}</div>
    ${host && html`<p class="legenda telop">${!pronto ? '' : pego ? `Agora clique em quem troca de lugar com ${nomeDe(s, pego)}` : 'Clique em duas pessoas para trocá-las de grupo'}</p>`}
  </main>`;
}

/** Antes do impostor e do sim ou não: se vinha de um jogo de duplas, elas se desfazem na tela, e aparecem as regras. */
function CadaUmPorSi({ s }) {
  const ids = s.perfis.jogadores.map((j) => j.id);
  const antes = s.antes?.flat() ?? ids;
  const [solto, setSolto] = useState(calmo || !s.antes);
  useEffect(() => {
    if (solto) return;
    const t = setTimeout(() => {
      setSolto(true);
      toca('corte');
      estoura({ x: 0.5, y: 0.4, cores: [...COR_GRUPO, '#fff'], n: 90 });
    }, 1500);
    return () => clearTimeout(t);
  }, []);
  const { perguntas, premio, premioResto, impVoltas, impVoto, impFuga, impChute, impDica } = s.cfg;
  const impostor = s.tipo === 'impostor';
  return html`<main class=${'shuffle separa' + (solto ? ' solto' : ' pronto')}>
    <h1 class="telop grande"><span class="kanji" aria-hidden="true">${!solto ? '解散' : impostor ? '人狼' : '個人戦'}</span>${!solto ? 'Os grupos se desfazem' : impostor ? 'Tem um impostor entre vocês!' : 'Agora é cada um por si!'}</h1>
    <div class="baralho" style=${{ '--np': ids.length, '--ng': s.antes?.length ?? 3 }}>
      ${s.antes && LETRAS.slice(0, s.antes.length).map((l, i) => html`<div key=${l} class=${`berco ${GRUPO[i]}`} style=${{ '--n': i }}><b>${l}</b></div>`)}
      ${ids.map((id) => {
        const i = antes.indexOf(id);
        return html`<div key=${id} class="ficha" style=${{ '--i': i, '--par': Math.floor(i / 2), '--lado': i % 2, zIndex: 5 }}><div class="ficha-corpo"><${Retrato} s=${s} id=${id} /></div><strong>${nomeDe(s, id)}</strong></div>`;
      })}
    </div>
    ${solto && impostor && html`<ul class="placa regras-sn">
      <li><${Icone} n="impostor" />Todos recebem o mesmo anime, menos o impostor${impDica ? `, que só vê ${impDica > 1 ? 'os gêneros' : 'um gênero'}` : ''}. O sorteio é novo a cada rodada, e a mesma pessoa pode sair de novo.</li>
      <li><${Icone} n="som" />${impVoltas > 1 ? `Em ${impVoltas} voltas, cada um diz` : 'Cada um diz'} uma palavra sobre o anime. O impostor disfarça com o que ouviu.</li>
      <li><${Icone} n="certo" />Depois todos votam juntos. Voto certo ganha ${impVoto}. O impostor ganha ${impFuga} se escapar${impChute ? ` ou, se for pego, ${impChute} se disser qual é o anime` : ''}.</li>
    </ul>`}
    ${solto && !impostor && html`<ul class="placa regras-sn">
      <li><${Icone} n="simnao" />Uma pessoa vai ao centro e escolhe em segredo 1 entre 6 personagens.</li>
      <li><${Icone} n="lupa" />Os outros fazem até ${perguntas} perguntas, um de cada vez. A resposta é só sim ou não.</li>
      <li><${Icone} n="certo" />Sabe quem é? Escreva o personagem ou o anime: o primeiro ganha ${premio}, os outros ${premioResto}, e quem está no centro ${premio}.</li>
    </ul>`}
    <div class="acoes">${solto && (s.papel === 'host' || s.dono) && html`<${Bt} cls="forte enorme" onClick=${() => rede.manda({ t: s.dono ? 'avancar' : 'bora' })}>${impostor ? 'Sortear o impostor' : 'Sortear quem vai ao centro'}<//>`}</div>
  </main>`;
}

// ---------- laterais ----------
const Grupos = ({ s }) => html`<ul class="grupos">
  ${s.grupos.map((g, i) => html`<li key=${g.letra} class=${`cutin ${GRUPO[i]} ${i === s.grupo && ['vez', 'resumo'].includes(s.fase) ? 'atual' : ''} ${g.quem.includes(s.eu) ? 'meu' : ''}`}>
    <span class="cutin-fotos">${g.quem.map((id) => html`<${Retrato} key=${id} s=${s} id=${id} vivo cls=${s.vez?.quem === id ? 'centro' : ''} />`)}</span>
    <span class="cutin-faixa">${s.arte['emblema-' + g.letra.toLowerCase()] ? html`<img src=${s.arte['emblema-' + g.letra.toLowerCase()]} alt=${'Grupo ' + g.letra} />` : html`<b>${g.letra}</b>`}<span>${g.quem.map((id) => html`<em key=${id}>${nomeDe(s, id)}</em>`)}</span><strong key=${g.pts}>${g.pts}</strong></span>
  </li>`)}
</ul>`;

const Ranking = ({ s }) => html`<section class="ranking placa" aria-label="Ranking">
  <h2>Ranking</h2>
  <ol style=${{ '--n': s.ranking.length }}>${[...s.ranking].sort((a, b) => a.id.localeCompare(b.id)).map((r) => html`<li key=${r.id} data-quem=${r.id} class=${r.id === s.eu ? 'eu' : ''} style=${{ '--l': s.ranking.findIndex((x) => x.id === r.id) }}>
    <span class="pos">${r.pos}</span><${Retrato} s=${s} id=${r.id} vivo /><span class="quem">${nomeDe(s, r.id)}</span><b key=${r.total}>${r.total}</b>
    ${(s.papel === 'host' || s.dono) && html`<span class="ajuste"><button aria-label=${`Tirar 1 ponto de ${nomeDe(s, r.id)}`} onClick=${() => rede.manda({ t: 'ajustar', id: r.id, v: -1 })}>−</button><button aria-label=${`Dar 1 ponto a ${nomeDe(s, r.id)}`} onClick=${() => rede.manda({ t: 'ajustar', id: r.id, v: 1 })}>+</button></span>`}
  </li>`)}</ol>
</section>`;

// ---------- a vez de um grupo ----------
/** Tira o foco depois do clique: o Enter seguinte vale para a carta nova, não para o botão velho. */
const clica = (f) => (e) => (e.currentTarget.blur(), f());

function Barra({ s, som }) {
  const v = s.vez;
  return html`<div class="barra">
    <div class="barra-quem"><strong>${nomeDe(s, v.quem)}</strong><span>${s.tipo === 'mimica' ? 'faz a mímica' : 'desenha'} e <b>${nomeDe(s, v.dupla)}</b> adivinha</span></div>
    <${Fichas} v=${v} />
    <span class="tempo"><${Relogio} v=${v} recebido=${s.recebido} total=${s.cfg[s.tipo]} som=${som} />
      ${s.papel === 'host' && ['valendo', 'pausa'].includes(v.estado) && html`<button class="redondo" aria-label=${v.estado === 'pausa' ? 'Continuar' : 'Pausar'} title=${`${v.estado === 'pausa' ? 'Continuar' : 'Pausar'} (Espaço)`} onClick=${(e) => (e.currentTarget.blur(), rede.manda({ t: 'pausar' }))}><${Icone} n=${v.estado === 'pausa' ? 'toca' : 'pausa'} /></button>`}</span>
  </div>`;
}

function Controles({ s }) {
  const v = s.vez;
  const c = v.carta;
  const pode = c && ['valendo', 'pausa', 'tempo'].includes(v.estado);
  const mimica = s.tipo === 'mimica';
  const acoes = {
    acertou: () => pode && rede.manda({ t: 'acertou', carta: c.id }),
    pular: () => pode && v.estado !== 'tempo' && rede.manda({ t: 'pular', carta: c.id }),
    recusar: () => mimica && pode && rede.manda({ t: 'recusar' }),
    pausar: () => rede.manda({ t: 'pausar' }),
  };
  const ref = useRef();
  ref.current = acoes;
  useEffect(() => {
    const f = (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('button,input,a')) return;
      if (e.key === 'Enter') mimica && ref.current.acertou();
      else if (e.key.toLowerCase() === 'n') ref.current.recusar();
      else if (e.key.toLowerCase() === 'p') ref.current.pular();
      else if (e.key === ' ') e.preventDefault(), ref.current.pausar();
    };
    addEventListener('keydown', f);
    return () => removeEventListener('keydown', f);
  }, [mimica]);
  if (v.estado === 'mao') {
    return html`<div class="acoes">
      ${s.partida + 1 < s.roteiro[s.bloco].partidas && html`<${Bt} n="troca" onClick=${clica(() => rede.manda({ t: 'resortear' }))}>Sortear outra vez quem vai<//>`}
      <${Bt} n="troca" onClick=${clica(() => rede.manda({ t: 'trocarMao' }))}>Trocar as cartas<//>
      <${Bt} cls="forte enorme" disabled=${!v.mao.length || (v.escolhe && v.escolhe.ja < v.escolhe.n)} onClick=${clica(() => rede.manda({ t: 'valendo' }))}>Valendo!<//>
    </div>`;
  }
  return html`<div class="acoes">
    ${mimica ? html`<${Bt} cls="certo enorme" n="certo" tecla="Enter" onClick=${clica(acoes.acertou)}>Acertou, +${v.vale}<//>
      ${v.estado !== 'tempo' && html`<${Bt} cls="errado enorme" n="erro" tecla="N" title="A resposta falada não é essa: avisa todo mundo e o tempo continua" onClick=${clica(acoes.recusar)}>Não é essa<//>`}`
      : html`<${Bt} n="certo" title="O jogo confere sozinho o que ${nomeDe(s, v.dupla)} escreve. Use só se precisar." onClick=${clica(acoes.acertou)}>Dar o acerto, +${v.vale}<//>`}
    ${v.estado !== 'tempo' && html`<${Bt} tecla="P" onClick=${clica(acoes.pular)} title="Trocar por outra carta sem dar ponto">Pular<//>`}
    <${Bt} cls=${v.estado === 'tempo' ? 'forte enorme' : ''} onClick=${clica(() => rede.manda({ t: 'passar' }))}>${v.estado === 'tempo' ? 'Não acertou, fechar a vez' : 'Passar a vez'}<//>
  </div>`;
}

const Dica = ({ c }) => c.personagens.length > 0 && html`<p class="dica"><span>Personagens</span>${c.personagens.join(', ')}</p>`;

/** Desenho: quem está no centro escolhe o que vai desenhar. O anfitrião vê a mesma mão e também pode clicar. */
function EscolheDesenhos({ s }) {
  const v = s.vez;
  const host = s.papel === 'host';
  const { n, ja } = v.escolhe;
  const pronto = ja >= n;
  return html`<div class=${'mao escolhendo' + (ja >= n ? ' cheia' : '')} data-n=${v.mao.length} style=${{ '--m': (v.mao.length - 1) / 2 }}>
      ${v.mao.map((c, i) => html`<div key=${c.id} class="mao-item" style=${{ '--i': i }}><${Carta} s=${s} c=${c} tipo="desenho" cls=${c.ordem ? 'primeira' : ''} aria-pressed=${c.ordem > 0} disabled=${!c.ordem && ja >= n} onClick=${() => (toca('carta'), rede.joga('pegar', { id: c.id }))} title=${c.ordem ? 'Clique para desistir desta' : c.titulo} />
        ${c.ordem > 0 && html`<b class="selo telop">${c.ordem}<i class="ord">º</i> desenho</b>`}
        ${host && html`<button class="troca-uma" aria-label=${`Trocar ${c.titulo}`} title="Trocar só esta" onClick=${(e) => (e.currentTarget.blur(), rede.manda({ t: 'trocarCarta', id: c.id }))}><${Icone} n="troca" /></button>`}</div>`)}
    </div>
    ${s.auto && html`<div class="acoes"><${Bt} cls="forte enorme" disabled=${!pronto} onClick=${() => rede.joga('valendo')}>${pronto ? 'Começar a desenhar' : `Escolha ${n - ja > 1 ? `${n - ja} animes` : 'mais um'}`}<//></div>`}
    <p class="legenda telop">${pronto && s.auto ? 'Para trocar, clique numa das escolhidas.' : pronto ? (host ? 'Tudo escolhido. Pode dar o valendo!' : `Pronto! Espere o valendo do ${s.perfis.anfitriao.nome}. Para trocar, clique numa das escolhidas.`)
      : host ? `${nomeDe(s, v.quem)} está escolhendo: ${ja} de ${n}. Você também pode clicar.` : `${valem(n).replace(/^1/, 'Vale 1')}. ${nomeDe(s, v.dupla)} não vê estas cartas.`}</p>`;
}

function PalcoHost({ s }) {
  const v = s.vez;
  const desenho = s.tipo === 'desenho';
  return html`<div class="palco host">
    <${Barra} s=${s} som=${true} />
    ${v.escolhe ? html`<${EscolheDesenhos} s=${s} />` : v.estado === 'mao' ? html`<div class="mao" data-n=${v.mao.length} style=${{ '--m': (v.mao.length - 1) / 2 }}>
        ${v.mao.map((c, i) => html`<div key=${c.id} class="mao-item" style=${{ '--i': i }}><${Carta} s=${s} c=${c} tipo=${s.tipo} cls=${i ? '' : 'primeira'} onClick=${() => (toca('carta'), rede.manda({ t: 'naFrente', id: c.id }))} title="Clique para esta carta sair primeiro" />
          <button class="troca-uma" aria-label=${`Trocar ${c.titulo}`} title="Trocar só esta" onClick=${(e) => (e.currentTarget.blur(), rede.manda({ t: 'trocarCarta', id: c.id }))}><${Icone} n="troca" /></button></div>`)}
      </div>
      <p class="legenda telop">O primeiro acerto vale 1, o segundo 2, o terceiro 3. Clique numa carta para ela sair primeiro.</p>`
    : html`<div class=${'mesa' + (desenho ? ' com-desenho' : '')}>
        <div class="aberta" key=${v.carta.id}><${Carta} s=${s} c=${v.carta} tipo=${s.tipo} /></div>
        ${desenho ? html`<${QuadroAoVivo} rede=${rede} />` : html`<div class="placa ficha-tecnica"><h2>${v.carta.titulo}</h2>${v.carta.romaji !== v.carta.titulo && html`<p>${v.carta.romaji}</p>`}<${Dica} c=${v.carta} /></div>`}
        ${v.mao.length > 0 && html`<div class="proximas"><span class="telop">Próximas</span>${v.mao.map((c) => html`<${Carta} key=${c.id} s=${s} c=${c} tipo=${s.tipo} onClick=${() => rede.manda({ t: 'naFrente', id: c.id })} title=${`${c.titulo}: clique para ser a próxima`} />`)}</div>`}
      </div>
      ${desenho && html`<${Chutes} s=${s} vazio=${v.estado === 'tempo' ? 'Nenhum palpite nesta carta' : `Esperando ${nomeDe(s, v.dupla)} escrever`} />`}`}
    <${Controles} s=${s} />
  </div>`;
}

function PalcoCentro({ s }) {
  const v = s.vez;
  if (v.escolhe) {
    return html`<div class="palco host"><h1 class="telop titulo-palco">${v.escolhe.n > 1 ? `Escolha ${v.escolhe.n} animes` : 'Escolha o anime'} para desenhar</h1><${EscolheDesenhos} s=${s} /></div>`;
  }
  if (v.estado === 'mao') {
    return html`<div class="palco"><div class="chamada"><${Retrato} s=${s} id=${v.quem} cls="heroi" />
      <div><h1 class="telop grande">Sua vez no centro!</h1><p class="telop">Ligue a câmera e se prepare. Vale o corpo todo, não vale falar.</p>
        ${s.auto && html`<${Bt} cls="forte enorme" onClick=${() => rede.joga('valendo')}>Estou pronto, valendo!<//>`}</div></div></div>`;
  }
  return html`<div class=${`palco ${s.auto ? 'sem-juiz' : ''}`}>
    <${Barra} s=${s} som=${true} />
    <div class="mesa"><div class="aberta grande" key=${v.carta.id}><${Carta} s=${s} c=${v.carta} tipo=${s.tipo} /></div>
      <div class="placa ficha-tecnica"><h2>${v.carta.titulo}</h2>${v.carta.romaji !== v.carta.titulo && html`<p>${v.carta.romaji}</p>`}<${Dica} c=${v.carta} /><p class="regra">Só com o corpo, sem falar.</p></div></div>
    ${s.auto && html`<div class="acoes"><${Bt} cls="certo enorme" n="certo" title=${`${nomeDe(s, v.dupla)} falou o nome certo em voz alta`} onClick=${clica(() => rede.joga('acertou', { carta: v.carta.id }))}>Falou certo, +${v.vale}<//>
        <${Bt} onClick=${clica(() => rede.joga('pular', { carta: v.carta.id }))}>Pular<//></div>
      <${Chutes} s=${s} vazio=${`O que ${nomeDe(s, v.dupla)} escrever errado aparece aqui`} />`}
  </div>`;
}

function PalcoPlateia({ s }) {
  const v = s.vez;
  const minha = s.eu === v.dupla;
  const meu = s.grupos[s.grupo].quem.includes(s.eu);
  const texto = v.escolhe ? (v.escolhe.ja < v.escolhe.n ? `${nomeDe(s, v.quem)} está escolhendo o que vai desenhar: ${v.escolhe.ja} de ${v.escolhe.n}` : `${nomeDe(s, v.quem)} já escolheu. ${minha ? 'Prepare-se para adivinhar!' : 'Já vai começar!'}`) : v.estado === 'mao' ? (minha ? 'Prepare-se para adivinhar!' : `Agora é o grupo ${LETRAS[s.grupo]}`) : v.estado === 'pausa' ? 'Pausado' : v.estado === 'tempo' ? 'Acabou o tempo!' : minha ? 'Adivinhe em voz alta!' : 'De olho!';
  const desenho = s.tipo === 'desenho' && v.estado !== 'mao';
  const escreve = desenho || (s.auto && v.estado !== 'mao'); // sem anfitrião de fora, a mímica também é conferida pelo que a dupla escreve
  return html`<div class=${`palco plateia ${meu ? 'meu' : ''} ${escreve ? 'escrevendo' : ''}`}>
    <${Barra} s=${s} som=${minha} />
    ${desenho ? html`<div class="folha-viva"><${QuadroAoVivo} rede=${rede} /></div>` : html`<div class=${`holofote ${GRUPO[s.grupo]} ${v.estado === 'valendo' ? 'valendo' : ''}`}>
      <div class="cone">${[0, 0.5].map((g) => html`<i key=${g} class="raio" aria-hidden="true" style=${{ backgroundImage: `url(${raios({ cor: COR_GRUPO[s.grupo], l: 96, a: 96, n: 14, dentro: 10, fora: 47, gira: g, grosso: true, chave: 'cone' + g })})` }}></i>`)}<${Retrato} s=${s} id=${v.quem} vivo cls="heroi" /></div>
      <div class="segredo" key=${v.n}><${Carta} s=${s} c=${null} tipo=${s.tipo} />${v.vale != null && html`<b class="telop">Vale ${v.vale}</b>`}</div>
    </div>`}
    ${!escreve ? html`<p class="telop fala">${texto}</p>` : minha ? html`<${Palpite} s=${s} lista="animes" n=${v.n} foco pode=${v.estado === 'valendo'} convite=${desenho ? 'Nome do anime, em inglês ou japonês' : 'Que anime é? Escreva o nome'} espera=${texto} embaixo=${html`<${Chutes} s=${s} vazio=${desenho ? 'Escreva e aperte Enter. Pode errar à vontade!' : 'Pode falar em voz alta também, mas escreva para valer'} />`} />`
      : html`<${Chutes} s=${s} vazio=${v.estado === 'valendo' ? `${nomeDe(s, v.dupla)} está tentando descobrir` : texto} />`}
  </div>`;
}

/** O que o botão grande do resumo faz agora. */
function proximoPasso(s) {
  if (s.grupos && s.grupo + 1 < s.grupos.length) return `Vez do grupo ${LETRAS[s.grupo + 1]}`;
  if (s.partida + 1 < s.roteiro[s.bloco].partidas) return s.grupos ? `Partida ${s.partida + 2}` : s.tipo === 'impostor' ? `Rodada ${s.partida + 2}` : 'Sortear quem vai ao centro';
  const depois = s.roteiro[s.bloco + 1];
  return !depois ? 'Ver quem ganhou' : deDupla(depois.tipo) ? 'Sortear novas duplas' : `Ir para o ${TIPO[depois.tipo].toLowerCase()}`;
}
function Resumo({ s }) {
  const v = s.vez;
  const pts = v.usadas.reduce((a, u) => a + (u.r === 'acerto' ? u.pts : 0), 0);
  return html`<div class=${`palco resumo ${GRUPO[s.grupo]}`}>
    <div class="resumo-dupla"><${Retrato} s=${s} id=${v.quem} humor=${pts ? 'acerto' : 'erro'} /><h1 class="telop grande">${pts ? `+${pts} para o grupo ${LETRAS[s.grupo]}` : 'Nenhum acerto dessa vez'}</h1><${Retrato} s=${s} id=${v.dupla} humor=${pts ? 'acerto' : 'erro'} /></div>
    <div class="usadas">${v.usadas.map((u, i) => html`<div key=${u.id} class=${`usada ${u.r}`} style=${{ '--i': i }}><${Carta} s=${s} c=${{ ...u, pts: u.pts || u.vale }} tipo=${s.tipo} /><b class="carimbo"><${Icone} n=${u.r === 'acerto' ? 'certo' : 'erro'} />${u.r === 'acerto' ? `${String(u.seg).replace('.', ',')}s` : ''}</b></div>`)}</div>
    <${Segue} s=${s} rotulo=${proximoPasso(s)} />
  </div>`;
}

function Jogo({ s }) {
  const v = s.vez;
  const desenhando = s.fase === 'vez' && s.tipo === 'desenho' && s.eu === v.quem && v.estado !== 'mao';
  useEffect(() => {
    ceu.dorme = desenhando;
  }, [desenhando]);
  if (desenhando) {
    return html`<${Atelie} rede=${rede} topo=${html`<div class="tema"><img src=${v.carta.capa} alt="" /><div><strong>${v.carta.titulo}</strong><small>${[v.carta.romaji !== v.carta.titulo && v.carta.romaji, v.carta.personagens.join(', ')].filter(Boolean).join(' / ')}</small></div></div>
      <${Fichas} v=${v} /><${Relogio} v=${v} recebido=${s.recebido} total=${s.cfg.desenho} som=${true} />${s.auto && html`<${Bt} title="Trocar por outro anime, sem ponto" onClick=${clica(() => rede.joga('pular', { carta: v.carta.id }))}>Pular<//>`}<${Contagem} s=${s} curta />${v.estado !== 'valendo' && !s.parado && html`<div class="parada telop">${v.estado === 'pausa' ? 'Pausado' : 'Acabou o tempo!'}</div>`}`} palpites=${html`<${Chutes} s=${s} max=${5} vazio=${`O que ${nomeDe(s, v.dupla)} escrever aparece aqui`} />`} />`;
  }
  if (v.jogo === 'simnao') {
    return html`<main class="jogo solo"><${Roda} s=${s} />
      ${s.fase === 'resumo' ? html`<${ResumoSimNao} s=${s} rotulo=${proximoPasso(s)} />` : html`<${SimNao} s=${s} />`}
      <${Ranking} s=${s} /></main>`;
  }
  if (v.jogo === 'impostor') {
    return html`<main class="jogo solo"><${SuaCarta} s=${s} />
      ${s.fase === 'resumo' ? html`<${ResumoImpostor} s=${s} rotulo=${proximoPasso(s)} />` : html`<${Impostor} s=${s} />`}
      <${Ranking} s=${s} /></main>`;
  }
  return html`<main class="jogo">
    <${Grupos} s=${s} />
    ${s.fase === 'resumo' ? html`<${Resumo} s=${s} />` : s.papel === 'host' ? html`<${PalcoHost} s=${s} />` : s.eu === v.quem ? html`<${PalcoCentro} s=${s} />` : html`<${PalcoPlateia} s=${s} />`}
    <${Ranking} s=${s} />
  </main>`;
}

// ---------- fim ----------
function Final({ s }) {
  const p = s.premios;
  const nomes = (l) => l.map((id) => nomeDe(s, id)).join(', ').replace(/, ([^,]*)$/, ' e $1');
  useEffect(() => {
    let n = 0;
    chuva({ cores: ['#ffd43b', '#ff5f7e', '#6be5ff', '#fff'], n: 160 });
    const t = setInterval(() => {
      if (n % 3 === 1) chuva({ cores: ['#ffd43b', '#ff5f7e', '#6be5ff', '#fff'], n: 90 });
      estoura({ x: 0.15 + Math.random() * 0.7, y: 0.2 + Math.random() * 0.3, cores: ['#ffd43b', '#ff5f7e', '#6be5ff', '#fff'], n: 60, papel: 0.7 });
      if (++n > 8) clearInterval(t);
    }, 700);
    return () => clearInterval(t);
  }, []);
  const podio = [1, 0, 2].map((i) => s.ranking[i]);
  const premios = [
    ['Craque da mímica', p.mimica.quem, `${p.mimica.pts} pontos no centro`], ['Melhor artista', p.desenho.quem, `${p.desenho.pts} pontos desenhando`],
    ['Lê pensamentos', p.adivinha.quem, `${p.adivinha.pts} pontos adivinhando`], ['Mestre do impostor', p.impostor.quem, `${p.impostor.pts} pontos no impostor`], ['Detetive', p.simnao.quem, `${p.simnao.pts} pontos no sim ou não`], ['Melhor dupla', p.dupla.pts ? p.dupla.quem : [], `${p.dupla.pts} pontos em ${TIPO[p.dupla.tipo].toLowerCase()}`],
    p.rapido && ['Acerto relâmpago', [p.rapido.quem, p.rapido.dupla], `${p.rapido.carta.titulo} em ${String(p.rapido.seg).replace('.', ',')}s`],
  ].filter((x) => x && x[1].length);
  const colunas = [['mimica', 'Mímica'], ['desenho', 'Desenho'], ['adivinha', 'Adivinhou'], ['impostor', 'Impostor'], ['simnao', 'Sim ou não']].filter(([k]) => s.ranking.some((r) => r[k]));
  const campeoes = s.ranking.filter((r) => r.pos === 1).map((r) => r.id);
  return html`<main class="final">
    <h1 class="telop grande"><span class="kanji" aria-hidden="true">優勝</span>${campeoes.length > 3 ? 'Empate geral!' : `${nomes(campeoes)} ${campeoes.length > 1 ? 'venceram!' : 'venceu!'}`}</h1>
    <div class="podio">${podio.map((r, i) => html`<div key=${r.id} class=${`degrau d${[2, 1, 3][i]}`}><${Retrato} s=${s} id=${r.id} humor=${r.pos === 1 && 'acerto'} /><div><b>${r.pos}<i class="ord">º</i></b><strong>${nomeDe(s, r.id)}</strong><span>${r.total} pontos</span></div></div>`)}</div>
    <div class="final-baixo">
      <section class="placa tabela"><h2>Ranking final</h2><table><thead><tr><th></th><th>Jogador</th>${colunas.map(([k, n]) => html`<th key=${k}>${n}</th>`)}<th>Total</th></tr></thead>
        <tbody>${s.ranking.map((r) => html`<tr key=${r.id} class=${r.id === s.eu ? 'eu' : ''}><td>${r.pos}<i class="ord">º</i></td><td>${nomeDe(s, r.id)}</td>${colunas.map(([k]) => html`<td key=${k}>${r[k]}</td>`)}<td><b>${r.total}</b></td></tr>`)}</tbody></table></section>
      <ul class="premios">${premios.map(([t, q, d]) => html`<li key=${t} class="placa"><span class="premio-fotos">${q.slice(0, 2).map((id) => html`<${Retrato} key=${id} s=${s} id=${id} humor="acerto" />`)}</span><div><h3>${t}</h3><strong>${nomes(q)}</strong><small>${d}</small></div></li>`)}</ul>
    </div>
    ${s.papel === 'host' && html`<div class="acoes"><${Bt} cls="forte enorme" onClick=${() => rede.manda({ t: 'reiniciar' })}>Jogar de novo<//></div>`}
  </main>`;
}

// ---------- cenas rápidas por cima de tudo ----------
// Linhas de concentração de mangá, em três quadros que se alternam.
const Linhas = () => html`<div class="linhas" aria-hidden="true">${[1, 2, 3].map((g) => html`<i key=${g} style=${{ backgroundImage: `url(${raios({ cor: '#ffffff', l: 240, a: 135, n: 84, dentro: 46, fora: 190, gira: g * 0.37, chave: 'linhas' + g })})` }}></i>`)}</div>`;

/** Roleta de quem vai ao centro. Cobre a tela inteira para ninguém ver o resultado antes. */
function Roleta({ s, quem, entre, grupo }) {
  const fila = entre.includes(quem) ? entre : [...entre, quem];
  const alvo = fila.indexOf(quem);
  const [i, setI] = useState(calmo || fila.length < 2 ? alvo : 0);
  const [parou, setParou] = useState(calmo || fila.length < 2);
  useEffect(() => {
    if (parou) return void toca('sorteado');
    let n = 0;
    let total = fila.length === 2 ? 8 : 11; // passos até parar exatamente em quem saiu
    while (total % fila.length !== alvo) total++;
    const anda = () => {
      n++;
      setI(n % fila.length);
      toca('tique');
      t = n < total ? setTimeout(anda, 60 + 250 * (n / total) ** 2.4) : setTimeout(() => {
        setParou(true);
        toca('sorteado');
        estoura({ x: 0.5, y: 0.45, cores: [COR_GRUPO[grupo] ?? '#b06bff', '#fff', '#ffe066'], n: 80 });
      }, 260);
    };
    let t = setTimeout(anda, 420);
    return () => clearTimeout(t);
  }, []);
  return html`<div class=${`roleta ${parou ? 'parou' : ''}`} style=${{ '--n': fila.length }}>
    <b class="telop">${parou ? `${nomeDe(s, quem)} vai ao centro!` : grupo == null ? 'Quem vai ao centro?' : `Grupo ${LETRAS[grupo]}: quem vai ao centro?`}</b>
    <div class="roleta-fila">${fila.map((id, k) => html`<div key=${id} class=${k === i ? 'luz' : ''}><${Retrato} s=${s} id=${id} /><strong>${nomeDe(s, id)}</strong></div>`)}</div>
  </div>`;
}

/** Quem está com a folha aberta não pode ter nada grande na frente. */
const noAtelie = (s) => s.tipo === 'desenho' && !!s.eu && s.eu === s.vez?.quem;
/** A dupla reagindo, uma pessoa de cada lado da tela. */
const Golpe = ({ s, quem, tipo, vez, muda }) => quem.map((id, i) => html`<div key=${id} class=${`golpe ${i ? 'dir' : 'esq'}`}><${Reacao} s=${s} id=${id} tipo=${tipo} vez=${vez} muda=${muda} /></div>`);

const CenaAcerto = ({ s, f }) => html`<${Linhas} />
  <${Golpe} s=${s} quem=${[f.quem, f.dupla]} tipo="acerto" vez=${f.carta.id} muda=${f.muda} />
  <div class="impacto"><span class="kanji" aria-hidden="true">正解</span><div class="impacto-carta"><${Carta} s=${s} c=${f.carta} tipo=${f.jogo} /><b class="telop mais-pts">+${f.pts}</b></div>
  <div class="impacto-txt"><b class="telop">${f.serie || 'Acertou!'}</b><span class="telop">${f.carta.titulo}</span></div></div>`;

/** Ensaio invisível, uma vez por página: o navegador prepara as letras gigantes e as caras antes da hora, e o primeiro acerto não engasga. */
let ensaiou = false;
function Ensaio({ s }) {
  const [passo, setPasso] = useState(0);
  useEffect(() => {
    if (ensaiou || calmo) return;
    ensaiou = true;
    const t = [setTimeout(() => setPasso(1), 1200), setTimeout(() => setPasso(0), 2300)];
    return () => t.forEach(clearTimeout);
  }, []);
  if (!passo) return null;
  const gente = [...new Set([...s.perfis.jogadores.map((j) => j.id)])];
  return html`<div class="ensaio" aria-hidden="true"><div class="efeito e-acerto ga"><${CenaAcerto} s=${s} f=${{ muda: true, quem: gente[0], dupla: gente[1], pts: 1, jogo: 'mimica', carta: { id: 0, pts: 1, titulo: 'Ensaio', romaji: 'Ensaio', capa: s.arte.verso } }} /></div>
    <div class="ensaio-caras">${gente.flatMap((id) => ['acerto', 'erro'].map((t) => html`<${Reacao} key=${id + t} s=${s} id=${id} tipo=${t} muda />`))}</div></div>`;
}

function Efeito({ s }) {
  const [f, setF] = useState(null);
  const ref = useRef(s);
  ref.current = s;
  const erros = useRef(0); // quantos palpites errados seguidos
  useEffect(() => {
    let t;
    const mostra = (x, ms) => (clearTimeout(t), setF({ ...x, k: Math.random() }), (t = setTimeout(() => setF(null), ms)));
    const sai = rede.ouvir('ev', (m) => {
      const st = ref.current;
      const ocupado = st.papel === 'host' || st.eu === m.quem; // quem está jogando recebe a versão que não tampa a tela
      if (m.e === 'acerto') {
        // O estado ainda é o de antes do acerto: as cartas já usadas dizem quantos vieram em seguida.
        const antes = st.vez?.usadas ?? [];
        const seguidos = antes.length - antes.findLastIndex((u) => u.r !== 'acerto');
        const gabarito = seguidos > 1 && seguidos > antes.length && !st.vez.faltam;
        erros.current = 0;
        acertou({ cor: COR_GRUPO[m.grupo], pts: m.pts, perto: ocupado, gabarito });
        voa([m.quem, m.dupla], m.pts, { y: ocupado ? 0.3 : 0.42, espera: ocupado ? 200 : 1650 });
        reage([m.quem, m.dupla], 'acerto', ocupado ? 2600 : 4200);
        // Quem joga vê a reação pelo canto; quem desenha, só a de quem adivinhou.
        if (ocupado) espia([{ id: m.quem, tipo: 'acerto', lado: 'esq', vez: m.carta.id }, { id: m.dupla, tipo: 'acerto', lado: 'dir', vez: m.carta.id }].filter((x) => !noAtelie(st) || x.id === m.dupla));
        mostra({ tipo: 'acerto', mini: ocupado, ...m, jogo: st.tipo, serie: gabarito ? 'Gabaritou!' : seguidos > 1 ? `${seguidos} seguidos!` : '' }, ocupado ? 1300 : 2300);
      } else if (m.e === 'descobriu') {
        erros.current = 0;
        acertou({ cor: '#b06bff', pts: m.pts });
        voa([m.quem], m.pts, { y: 0.24, espera: 700 });
        reage(m.quem, 'acerto', 3800);
        espia([{ id: m.quem, tipo: 'acerto', lado: 'esq', vez: m.lugar + (st.vez?.carta?.id ?? st.bloco), grande: true }]);
        mostra({ tipo: 'descobriu', ...m }, 2000);
      } else if (m.e === 'errou') {
        const meu = st.eu === m.quem;
        const centro = st.papel === 'host' || st.eu === st.vez?.quem; // desenhando ou respondendo: vê na lista, sem nada na frente
        erros.current++;
        errou({ meu, leve: centro, y: 0.24 });
        reage(m.quem, 'erro', 2600);
        if (!noAtelie(st)) espia([{ id: m.quem, tipo: 'erro', lado: 'esq', vez: erros.current + (m.txt?.length ?? 0) }]);
        if (!m.txt) mostra({ tipo: 'naoE' }, 900); // mímica: o anfitrião disse que não é essa
        else if (!centro && !(meu && deDupla(st.tipo))) mostra({ tipo: 'errado', quem: m.quem, txt: m.txt, serie: erros.current }, 1500);
      } else if (m.e === 'resposta') {
        toca(m.r);
        clarao(m.r === 'sim' ? 'verde' : 'perigo', 420);
        treme(m.r === 'sim' ? 5 : 8, 240);
        if (!ocupado) mostra({ tipo: 'resposta', r: m.r }, 900);
      } else if (m.e === 'rodada') {
        toca('corte');
        mostra({ tipo: 'aviso', txt: `Rodada ${m.n}` }, 1400);
      } else if (m.e === 'distribuiu') {
        toca('comeco');
        if (st.papel === 'host') mostra({ tipo: 'aviso', txt: 'Cartas distribuídas!' }, 1400);
        else mostra({ tipo: 'papel' }, 4600);
      } else if (m.e === 'votacao') {
        toca('valendo');
        mostra({ tipo: 'aviso', txt: 'Hora de votar!' }, 1400);
      } else if (m.e === 'votou') toca('votos');
      else if (m.e === 'desmascara') mostra({ tipo: 'desmascara', quem: m.quem, pego: m.pego }, calmo ? 2600 : 5200);
      else if (m.e === 'chutou') {
        if (m.certo) acertou({ cor: '#ff3d5e', pts: m.pts }), voa([m.quem], m.pts, { y: 0.24, espera: 900 });
        else errou({ forte: true, meu: st.eu === m.quem });
        reage(m.quem, m.certo ? 'acerto' : 'erro', 4600);
        mostra({ tipo: 'chutou', ...m }, 2900);
      } else if (m.e === 'pergunta') toca(st.eu === m.quem ? 'liberou' : 'clique');
      else if (m.e === 'escolheu') {
        toca('comeco');
        mostra({ tipo: 'aviso', txt: 'Personagem escolhido!' }, 1400);
      } else if (m.e === 'revela') {
        toca(m.acertos ? 'sorteado' : 'erro');
        // Quem ficou sem descobrir sente; se ninguém descobriu, quem estava no centro é que comemora.
        const { quem, roda = [], acertos = [] } = st.vez ?? {};
        reage(roda.filter((id) => !acertos.includes(id)), 'erro', 4200);
        if (!m.acertos && quem) reage(quem, 'acerto', 4200), espia([{ id: quem, tipo: 'acerto', lado: 'esq', vez: m.carta.id, grande: true }]);
        mostra({ tipo: 'aviso', txt: `Era ${m.carta.titulo}` }, 1500);
      } else if (m.e === 'dica') {
        toca('liberou');
        mostra({ tipo: 'aviso', txt: `Dica: ${m.txt}` }, 2600);
      } else if (m.e === 'pulo') {
        erros.current = 0;
        toca('erro');
        clarao('perigo', 260);
        mostra({ tipo: 'aviso', txt: `Era ${m.carta.titulo}` }, 1500);
      } else if (m.e === 'tempo') {
        toca('tempo');
        clarao('perigo', 900);
        treme(12, 520);
        cacos({ x: 0.25, y: 0.42, cores: ['#d92347', '#fff', '#17204d'], n: 34 });
        cacos({ x: 0.75, y: 0.42, cores: ['#d92347', '#fff', '#17204d'], n: 34 });
        const zerou = deDupla(st.tipo) && st.vez && !st.vez.usadas.some((u) => u.r === 'acerto'); // a vez acabou sem nenhum acerto
        if (zerou) reage([st.vez.quem, st.vez.dupla], 'erro', 4200);
        mostra({ tipo: 'tempo', caras: zerou && [st.vez.quem, st.vez.dupla], vez: st.vez?.quem.length + st.bloco }, zerou ? 2600 : 1300);
      } else if (m.e === 'valendo') {
        erros.current = 0;
        toca('valendo');
        anel({ x: 0.5, y: 0.5, cor: '#ffd43b' });
        mostra({ tipo: 'valendo' }, 750);
      } else if (m.e === 'vez') {
        toca('corte');
        mostra({ tipo: 'vez', quem: m.quem, entre: m.entre, grupo: m.grupo }, calmo ? 1500 : m.entre.length < 2 ? 1700 : m.entre.length === 2 ? 3700 : 4300);
      } else if (m.e === 'final') toca('fim');
      else if (m.e === 'shuffle') toca('comeco');
      else if (m.e === 'cartas' || m.e === 'centro') toca('carta');
      else if (m.e === 'passou') toca('abre');
    });
    return () => (sai(), clearTimeout(t));
  }, []);
  if (!f) return html`<div aria-live="polite" class="so-leitor"></div>`;
  let dentro;
  if (f.tipo === 'acerto') {
    dentro = f.mini ? html`<div class="tarja certa"><b class="telop">Acertou! +${f.pts}</b>${f.serie && html`<span class="telop serie">${f.serie}</span>`}</div>` : html`<${CenaAcerto} s=${s} f=${f} />`;
  } else if (f.tipo === 'descobriu') {
    dentro = html`<div class="tarja certa longa"><b class="telop">${f.quem === s.eu ? 'Você' : nomeDe(s, f.quem)} descobriu! +${f.pts}</b>${f.lugar === 1 && f.faltam > 0 && f.resto > 0 && html`<span class="telop">Quem descobrir agora ganha ${f.resto}</span>`}</div>`;
  } else if (f.tipo === 'errado') {
    dentro = html`<div class="errado-papel"><${Retrato} s=${s} id=${f.quem} humor="erro" /><span>${f.txt}</span><i class="xis"><${Icone} n="erro" /></i>${f.serie > 2 && html`<b class="telop">${f.serie} erros seguidos!</b>`}</div>`;
  } else if (f.tipo === 'naoE') dentro = html`<div class="tarja errada curta"><b class="telop">Não é essa!</b></div>`;
  else if (f.tipo === 'papel') dentro = html`<${SeuPapel} s=${s} />`;
  else if (f.tipo === 'desmascara') dentro = html`<${Desmascara} s=${s} ...${f} />`;
  else if (f.tipo === 'chutou') dentro = html`<div class="golpe meio"><${Reacao} s=${s} id=${f.quem} tipo=${f.certo ? 'acerto' : 'erro'} vez=${s.bloco + s.partida} /></div><div class=${`tarja longa ${f.certo ? 'certa' : 'errada chute'}`}><b class="telop">${f.certo ? `${f.txt ? `É ${f.txt}!` : 'Acertou!'} +${f.pts}` : f.txt ? `Não é ${f.txt}` : 'Errou!'}</b><span class="telop">${f.certo ? `${nomeDe(s, f.quem)} adivinhou` : `${nomeDe(s, f.quem)} fica sem ponto`}</span></div>`;
  else if (f.tipo === 'aviso') dentro = html`<div class="tarja"><span class="telop">${f.txt}</span></div>`;
  else if (f.tipo === 'tempo') dentro = html`${f.caras && html`<${Golpe} s=${s} quem=${f.caras} tipo="erro" vez=${f.vez} />`}<div class="tarja errada"><b class="telop"><span class="kanji" aria-hidden="true">時間切れ</span>Tempo!</b></div>`;
  else if (f.tipo === 'valendo') dentro = html`<${Linhas} /><b class="telop grito">Valendo!</b>`;
  else if (f.tipo === 'resposta') dentro = html`<${Linhas} /><b class=${`telop grito ${f.r}`}>${f.r === 'sim' ? 'Sim!' : 'Não!'}</b>`;
  else dentro = html`<${Roleta} s=${s} ...${f} />`;
  return html`<div key=${f.k} class=${`efeito e-${f.tipo} ${f.caras ? 'com-caras' : ''} ${s.tipo === 'impostor' ? 'gi' : corDoGrupo(f.grupo !== undefined ? f.grupo : s.grupos && s.grupo)}`} aria-live="polite" onClick=${['vez', 'papel', 'desmascara'].includes(f.tipo) ? () => setF(null) : undefined}>${dentro}</div>`;
}

// ---------- app ----------
function App() {
  const [s, setS] = useState(null);
  const [caiu, setCaiu] = useState(false);
  const [aviso, setAviso] = useState('');
  const [mesa, setMesa] = useState(null); // aba aberta da mesa do anfitrião
  const [convidando, setConvidando] = useState(false); // o anfitrião acabou de criar a sala e está chamando o pessoal
  const host = comanda(s);
  useCaras(s);
  useEffect(() => {
    if (!host) return setMesa(null); // sem os botões de comando, a mesa não pode ficar aberta
    const abre = (aba) => setMesa((m) => (aba ? aba : m ? null : 'agora'));
    const tecla = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input,select')) return;
      if (e.key.toLowerCase() === 'm') abre();
      if (e.key === 'Escape') setMesa(null);
    };
    addEventListener('keydown', tecla);
    const sai = rede.ouvir('mesa', (m) => abre(m.aba));
    return () => (removeEventListener('keydown', tecla), sai());
  }, [host]);
  useEffect(() => {
    if (s?.fase && s.fase !== 'lobby') setConvidando(false);
  }, [s?.fase]);
  useLayoutEffect(() => {
    document.documentElement.toggleAttribute('data-mesa', !!mesa);
  }, [mesa]);
  useEffect(() => {
    const sais = [
      rede.ouvir('estado', (m) => (setCaiu(false), setS(m))), rede.ouvir('fechada', (m) => (setCaiu(false), setS({ ...m, papel: 'fechada' }))), rede.ouvir('convida', () => setConvidando(true)), rede.ouvir('caiu', () => setCaiu(true)), rede.ouvir('limpaAviso', () => setAviso('')),
      rede.ouvir('trocado', () => setAviso('Seu perfil foi aberto em outro aparelho.')), rede.ouvir('recusado', (m) => setAviso(m.txt)),
      rede.ouvir('entrou', () => (setAviso(''), toca('entrou'))),
    ];
    conecta();
    if (papel === 'jogador') abreNomes().catch(() => {});
    return () => sais.forEach((f) => f());
  }, []);
  const cena = !s ? 'abrindo' : ['inicio', 'fechada'].includes(s.papel) ? s.papel : s.papel === 'fora' ? 'entrada' : host && convidando && s.fase === 'lobby' ? 'convite' : s.fase;
  const noJogo = !['inicio', 'fechada', 'convite', 'entrada'].includes(cena);
  useLayoutEffect(() => {
    document.documentElement.dataset.cena = cena;
    scrollTo(0, 0);
  }, [cena]);
  const nome = s?.eu ? nomeDe(s, s.eu) : s?.papel === 'host' ? 'Anfitrião' : '';
  useEffect(() => {
    document.title = nome ? `${nome} | Mímica & Desenho` : 'Mímica & Desenho';
  }, [nome]);
  if (!s) return html`<p class="carregando telop">${aviso ? html`${aviso} <a href="/">Ir para a página inicial</a>` : caiu ? 'O jogo está fechado. Tentando de novo...' : 'Abrindo o céu...'}</p>`;
  if (aviso && papel === 'host') return html`<p class="carregando telop">${aviso} <a href="/">Ir para a página inicial</a></p>`;
  return html`<${Fundo} s=${s} />
    ${noJogo && html`<${Topo} s=${s} mesa=${!!mesa} />`}
    ${cena === 'inicio' || cena === 'convite' ? html`<${Abertura} key="abertura" s=${s} monta=${() => (toca('clique'), setConvidando(false))} />`
      : cena === 'fechada' ? html`<${Fechada} s=${s} />`
      : cena === 'entrada' ? html`<${Entrada} s=${s} aviso=${aviso} />`
      : s.fase === 'lobby' ? html`<${Lobby} s=${s} />`
      : s.fase === 'shuffle' ? html`<${s.grupos ? Shuffle : CadaUmPorSi} key=${`${s.bloco}:${s.sorteio}`} s=${s} />`
      : s.fase === 'final' ? html`<${Final} s=${s} />` : html`<${Jogo} s=${s} />`}
    ${s.papel === 'host' && s.podeDesfazer && html`<button class="desfazer" onClick=${(e) => (e.currentTarget.blur(), rede.manda({ t: 'desfazer' }))}><${Icone} n="volta" />Desfazer</button>`}
    ${host && mesa && html`<${Mesa} s=${s} aba=${mesa} abre=${setMesa} />`}
    ${noJogo && html`<${Ensaio} s=${s} /><${Espia} s=${s} /><${Efeito} s=${s} /><${Parado} s=${s} />`}
    ${caiu && html`<p class="faixa-aviso" role="status">A conexão caiu. Reconectando...</p>`}`;
}
const raiz = document.getElementById('app');
raiz.textContent = '';
render(papel === 'arte' ? html`<${PaginaArte} chave=${chave} />` : html`<${App} />`, raiz);
