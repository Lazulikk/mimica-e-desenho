// Impostor: todos recebem o mesmo anime, menos uma pessoa. Cada um diz uma palavra por volta, todos votam juntos e o impostor aparece.
import { html, useEffect, useRef, useState } from './lib/preact.js';
import { Segue } from './automatico.js';
import { anel, estoura } from './festa.js';
import { clarao, treme } from './golpes.js';
import { Palpite } from './palpite.js';
import { Bt, Carta, Coringa, Icone, nomeDe, Retrato } from './pecas.js';
import { rede } from './rede.js';
import { toca } from './sons.js';

const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clica = (f) => (e) => (e.currentTarget.blur(), f());
const manda = (t, m = {}) => rede.manda({ t, ...m });
const votosEm = (v, id) => v.roda.filter((q) => v.votos?.[q] === id);
const pessoas = (n) => `${n} ${n > 1 ? 'pessoas' : 'pessoa'}`;

/** Espaço faz o passo seguinte no painel do anfitrião. */
function useEspaco(f) {
  const ref = useRef();
  ref.current = f;
  useEffect(() => {
    const t = (e) => {
      if (e.key !== ' ' || !ref.current || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('button,input,a,select')) return;
      e.preventDefault();
      ref.current();
    };
    addEventListener('keydown', t);
    return () => removeEventListener('keydown', t);
  }, []);
}

/** Coluna da esquerda: o que a pessoa recebeu. O anfitrião vê o anime e quem é o impostor. */
export function SuaCarta({ s }) {
  const v = s.vez;
  const host = s.papel === 'host';
  const fim = v.estado === 'fim';
  const impostor = v.sou === 'impostor' && !fim;
  return html`<section class="sua-carta placa">
    <h2>${fim ? 'O anime' : host ? 'Anime' : v.sou ? 'Sua carta' : 'A carta'}</h2>
    ${impostor ? html`<${Coringa} s=${s} />` : html`<${Carta} s=${s} c=${v.carta ?? null} tipo="simnao" />`}
    <div>${host && !fim ? html`<p>Impostor<b>${nomeDe(s, v.impostor)}</b></p>${v.genero && html`<p>Dica: ${v.genero}</p>`}`
      : impostor ? v.genero ? html`<p>Sua única dica<b>${v.genero}</b></p>` : html`<p>Sem dica nenhuma: escute os outros e disfarce.</p>`
      : fim ? html`<p>Impostor<b>${nomeDe(s, v.impostor)}</b></p>`
      : v.sou ? html`<p>Todos têm este anime, menos uma pessoa. Não entregue demais!</p>`
      : html`<p>${v.estado === 'pronto' ? 'Já vai ser distribuída' : 'Só os jogadores sabem qual é'}</p>`}</div>
  </section>`;
}

/** Os seis na ordem de falar, com as palavras de cada um. Na votação, clicar numa pessoa é votar nela. */
function Suspeitos({ s, vota }) {
  const v = s.vez;
  const revelado = v.aberto || v.estado === 'fim';
  const falando = v.estado === 'fala' ? v.da : null;
  return html`<ol class="suspeitos" data-n=${v.roda.length}>${v.roda.map((id, i) => {
    const eu = id === s.eu;
    const T = vota ? 'button' : 'div';
    const palavras = v.palavras.filter((p) => p.quem === id);
    const contra = votosEm(v, id);
    const pts = revelado ? v.pagos[id] : 0;
    const cls = [falando === id && 'vez', eu && 'eu', v.meuVoto === id && !revelado && 'meu-voto', revelado && v.impostor === id && 'impostor'].filter(Boolean).join(' ');
    return html`<li key=${id} style=${{ '--i': i }}><${T} class=${`suspeito ${cls}`} ...${vota ? { disabled: eu, 'aria-pressed': v.meuVoto === id, onClick: clica(() => (toca('carta'), rede.joga('votar', { em: id }))), title: eu ? 'Você não vota em você' : `Votar em ${nomeDe(s, id)}` } : {}}>
      <${Retrato} s=${s} id=${id} vivo humor=${revelado && v.impostor === id && (v.pego && !v.chute?.certo ? 'erro' : 'acerto')} />
      <span class="suspeito-txt"><strong>${nomeDe(s, id)}</strong>
        ${palavras.map((p, k) => html`<q key=${k} class=${p.txt ? '' : 'muda'} title=${p.txt || null}>${p.txt || 'falou'}</q>`)}
        ${falando === id && html`<em>${eu ? 'sua vez' : 'falando'}</em>`}
        ${['pronto', 'fala'].includes(v.estado) && Array.from({ length: Math.max(0, v.voltas - palavras.length - (falando === id)) }, (_, k) => html`<i key=${'v' + k} class="vaga"></i>`)}</span>
      ${contra.length > 0 && html`<span class="contra" aria-label=${`${contra.length} votos`}>${contra.map((q) => html`<${Retrato} key=${q} s=${s} id=${q} />`)}</span>`}
      ${v.estado === 'voto' && v.votaram.includes(id) && html`<i class="votou" title="Já votou"><${Icone} n="certo" /></i>`}
      ${pts > 0 && html`<b class="ganho telop">+${pts}</b>`}
    <//></li>`;
  })}</ol>`;
}

const Titulo = ({ children, sub }) => html`<div class="titulo-imp"><h1 class="telop titulo-palco">${children}</h1>${sub && html`<p class="legenda telop">${sub}</p>`}</div>`;
const Encerrar = () => html`<${Bt} cls="errado" n="erro" title="Mostrar tudo e encerrar a rodada sem ponto" onClick=${clica(() => manda('passar'))}>Encerrar<//>`;

function Pronto({ s }) {
  const v = s.vez;
  const host = s.papel === 'host';
  const distribui = () => manda('distribuir');
  useEspaco(host && distribui);
  return html`<div class="palco host">
    <${Titulo} sub=${host ? `${nomeDe(s, v.impostor)} é o impostor desta rodada. Só você sabe.` : `Rodada ${s.partida + 1} de ${s.roteiro[s.bloco].partidas}`}>${host ? 'Tudo pronto para distribuir' : 'Quem vai ser o impostor?'}<//>
    <${Suspeitos} s=${s} />
    ${host && html`<div class="acoes">
      <${Bt} n="troca" onClick=${clica(() => manda('trocarCarta'))}>Outro anime<//>
      <${Bt} n="troca" onClick=${clica(() => manda('resortear'))}>Sortear outra vez<//>
      <${Bt} cls="forte enorme" tecla="Espaço" onClick=${clica(distribui)}>Distribuir as cartas<//>
    </div>`}
  </div>`;
}

/** Escrever é opcional: quem fala no Discord só avisa que já falou. */
function Diz({ s }) {
  const v = s.vez;
  const host = s.papel === 'host';
  const [txt, setTxt] = useState('');
  useEffect(() => setTxt(''), [v.n]);
  const falou = () => rede.joga('falar', { txt, n: v.n });
  useEspaco(host && falou);
  const rotulo = host ? `Escrever o que ${nomeDe(s, v.da)} falou (opcional)` : 'Escreva a palavra (opcional)';
  return html`<form class="escreve diz" onSubmit=${(e) => (e.preventDefault(), falou())}>
    <input value=${txt} maxlength="40" autocomplete="off" placeholder=${rotulo} aria-label=${rotulo} onInput=${(e) => setTxt(e.target.value)} />
    <${Bt} cls="forte" tecla=${host ? 'Espaço' : null}>${host ? 'Já falou' : 'Já falei'}<//></form>`;
}
function Fala({ s }) {
  const v = s.vez;
  const host = s.papel === 'host';
  const minha = s.eu === v.da;
  const volta = v.palavras.filter((p) => p.quem === v.da).length + 1;
  return html`<div class=${`palco host ${minha ? 'meu' : ''}`}>
    <${Titulo} sub=${`Volta ${Math.min(volta, v.voltas)} de ${v.voltas}. ${minha ? (v.sou === 'impostor' ? 'Disfarce: diga algo que combine com o que já falaram.' : 'Mostre que você sabe, sem dizer qual é.') : 'Uma palavra sobre o anime.'}`}>${minha ? 'Sua vez de falar!' : `Vez de ${nomeDe(s, v.da)}`}<//>
    <${Suspeitos} s=${s} />
    ${(host || minha) && html`<${Diz} s=${s} />`}
    ${host && html`<div class="acoes"><${Bt} n="seta" onClick=${clica(() => manda('votacao'))}>Ir para a votação<//><${Encerrar} /></div>`}
  </div>`;
}

function Voto({ s }) {
  const v = s.vez;
  const host = s.papel === 'host';
  const faltam = v.roda.length - v.votaram.length;
  const revela = () => manda('desmascarar');
  useEspaco(host && !faltam && revela);
  const joga = v.roda.includes(s.eu);
  return html`<div class="palco host">
    <${Titulo} sub=${host ? 'Você vê os votos ao vivo. Os jogadores só veem quem já votou.' : !joga ? (faltam ? `${faltam > 1 ? 'Faltam' : 'Falta'} ${pessoas(faltam)}` : 'Todos votaram') : v.meuVoto ? (faltam ? `${faltam > 1 ? 'Faltam' : 'Falta'} ${pessoas(faltam)}. Dá para mudar o voto até ${s.auto ? 'todo mundo votar' : `o ${s.perfis.anfitriao.nome} revelar`}.` : s.auto ? 'Todos votaram. Vai revelar!' : `Todos votaram. O ${s.perfis.anfitriao.nome} vai revelar.`) : `Clique em quem você acha. Voto certo vale ${v.premios.voto}, e ninguém vê o seu.`}>${v.meuVoto ? `Seu voto: ${nomeDe(s, v.meuVoto)}` : 'Quem é o impostor?'}<//>
    <${Suspeitos} s=${s} vota=${joga} />
    ${host && html`<div class="acoes"><${Bt} cls=${faltam ? '' : 'forte enorme'} tecla=${faltam ? null : 'Espaço'} onClick=${clica(revela)}>${faltam ? `Revelar mesmo assim (${faltam > 1 ? 'faltam' : 'falta'} ${faltam})` : 'Revelar o impostor'}<//><${Encerrar} /></div>`}
  </div>`;
}

function Chute({ s }) {
  const v = s.vez;
  const host = s.papel === 'host';
  const sou = s.eu === v.impostor;
  const nome = nomeDe(s, v.impostor);
  return html`<div class=${`palco host ${sou ? 'meu' : ''}`}>
    <${Titulo} sub=${sou ? `Última chance: diga qual é o anime e ganhe ${v.premios.chute}. Só vale uma resposta!` : `${nome} ainda ganha ${v.premios.chute} se disser qual é o anime.`}>${sou ? 'Pegaram você!' : `Pegaram ${nome}!`}<//>
    <${Suspeitos} s=${s} />
    ${sou && html`<${Palpite} s=${s} lista="animes" foco convite="Nome do anime" embaixo=${v.genero && html`<p class="telop">Dica: ${v.genero}</p>`} />`}
    ${host && html`<div class="acoes">
      <${Bt} cls="certo" n="certo" title=${`${nome} falou o nome certo em voz alta`} onClick=${clica(() => manda('marcaChute', { certo: true }))}>Acertou, +${v.premios.chute}<//>
      <${Bt} cls="errado" n="erro" title=${`${nome} errou ou desistiu`} onClick=${clica(() => manda('marcaChute', { certo: false }))}>Errou<//></div>
      <p class="legenda telop">Se ${nome} escrever o nome, o jogo confere sozinho.</p>`}
  </div>`;
}

export function ResumoImpostor({ s, rotulo }) {
  const v = s.vez;
  const host = s.papel === 'host';
  const nome = nomeDe(s, v.impostor);
  const proximo = () => manda('proximo');
  useEspaco(host && proximo);
  const n = votosEm(v, v.impostor).length;
  const chute = !v.chute ? '' : v.chute.certo ? 'O último chute foi certo!' : v.chute.txt ? `O último chute foi ${v.chute.txt}, e não era.` : 'O último chute não valeu.';
  return html`<div class="palco resumo host gi">
    <${Titulo} sub=${!v.aberto ? `${nome} era o impostor. Ninguém ganha ponto nesta rodada.` : v.pego ? `${n} ${n > 1 ? 'votos' : 'voto'} em ${nome}. ${chute}` : n ? `Só ${n} ${n > 1 ? 'votos' : 'voto'} em ${nome}: não bastou.` : `Ninguém votou em ${nome}.`}>${!v.aberto ? 'Rodada encerrada' : v.pego ? `Pegaram ${nome}!` : `${nome} escapou!`}<//>
    <${Suspeitos} s=${s} />
    <${Segue} s=${s} rotulo=${rotulo} tecla="Espaço" faz=${proximo} />
  </div>`;
}

const TELA = { pronto: Pronto, fala: Fala, voto: Voto, chute: Chute };
export const Impostor = ({ s }) => html`<${TELA[s.vez.estado]} s=${s} />`;

// ---------- cenas por cima de tudo ----------
/** A carta vira na tela de cada um. Som, tempo e tamanho iguais para todos: quem ouve o microfone do outro não descobre nada. */
export function SeuPapel({ s }) {
  const v = s.vez;
  const [virou, setVirou] = useState(calmo);
  useEffect(() => {
    const t = setTimeout(() => (setVirou(true), toca('abre')), 700);
    return () => clearTimeout(t);
  }, []);
  const sou = virou && v?.jogo === 'impostor' ? v.sou : null;
  return html`<div class="seu-papel">
    <div class=${sou ? 'aberta' : ''} key=${sou}>${sou === 'impostor' ? html`<${Coringa} s=${s} />` : html`<${Carta} s=${s} c=${sou ? v.carta : null} tipo="simnao" />`}</div>
    <div><b class="telop">${sou === 'impostor' ? 'Você é o impostor!' : sou ? 'Você não é o impostor' : s.eu ? 'Sua carta é...' : 'Cartas na mão!'}</b>
      <span class="telop">${sou === 'impostor' ? v.genero ? `Sua única dica: ${v.genero}` : 'Escute os outros e disfarce' : sou ? `O anime é ${v.carta.titulo}. Uma pessoa não sabe.` : s.eu ? 'Não mostre a tela para ninguém' : 'Uma delas é o Coringa'}</span></div>
  </div>`;
}

/** Suspense e revelação. Cobre a tela até abrir, porque o placar atrás já mudou. */
export function Desmascara({ s, quem, pego }) {
  const [abriu, setAbriu] = useState(calmo);
  useEffect(() => {
    if (abriu) return void toca('sorteado');
    toca('bankai');
    const t = setTimeout(() => {
      setAbriu(true);
      toca(pego ? 'acerto' : 'graca');
      setTimeout(() => toca(`r-${quem}-${pego ? 'erro' : 'acerto'}`), 260);
      clarao('luz', 420);
      treme(14, 480);
      anel({ x: 0.5, y: 0.45, cor: '#ff3d5e' });
      anel({ x: 0.5, y: 0.45, cor: '#ffffff', atraso: 0.12 });
      estoura({ x: 0.5, y: 0.45, cores: ['#ff3d5e', '#fff', '#ffe066'], n: 130 });
    }, 1900);
    return () => clearTimeout(t);
  }, []);
  const roda = s.vez?.roda ?? s.perfis.jogadores.map((j) => j.id);
  return html`<div class=${`roleta desmascara ${abriu ? 'parou' : ''}`} style=${{ '--n': roda.length }}>
    <b class="telop">${!abriu ? 'O impostor era...' : quem === s.eu ? (pego ? 'Pegaram você!' : 'Você escapou!') : pego ? `Pegaram ${nomeDe(s, quem)}!` : `${nomeDe(s, quem)} escapou!`}</b>
    <div class="roleta-fila">${roda.map((id) => html`<div key=${id} class=${abriu && id === quem ? 'luz' : ''}><${Retrato} s=${s} id=${id} humor=${abriu && ((id === quem) === pego ? 'erro' : 'acerto')} /><strong>${nomeDe(s, id)}</strong></div>`)}</div>
  </div>`;
}
