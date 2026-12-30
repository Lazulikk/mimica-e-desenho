// Escolha de perfil, como a seleção de personagem de um jogo: os amigos em quadros embaixo e a pessoa da vez enorme no palco.
// Tudo que se mexe aqui é só posição e opacidade: o navegador anima isso sem redesenhar a página, e a troca não engasga.
import { html, useEffect, useRef, useState } from './lib/preact.js';
import { estoura, anel } from './festa.js';
import { reage } from './humor.js';
import { Bt, Icone, Logo, nomeDe, raios, Retrato, Som } from './pecas.js';
import { rede, sala, solta, ultimoPerfil } from './rede.js';
import { toca } from './sons.js';

const toque = matchMedia('(hover:none)').matches;

export function Entrada({ s, aviso }) {
  const { anfitriao } = s.perfis;
  const amigos = s.perfis.jogadores.filter((j) => j.id !== anfitriao.id);
  const livre = (j) => !s.online.includes(j.id);
  // Já vem parado em quem a pessoa foi da última vez; senão, no primeiro que ainda não entrou.
  const [quer, setQuer] = useState(() => (amigos.find((j) => j.id === ultimoPerfil()) ?? amigos.find(livre) ?? amigos[0]).id);
  const [indo, setIndo] = useState(null);
  const [ocupado, setOcupado] = useState(null);
  const quadros = useRef();
  const j = amigos.find((x) => x.id === quer) ?? amigos[0];
  const antes = useRef(j.cor); // a cor que fica por baixo enquanto a nova passa por cima
  const cor = useRef(j.cor);
  if (cor.current !== j.cor) [antes.current, cor.current] = [cor.current, j.cor];

  useEffect(() => rede.ouvir('ocupado', (m) => (setIndo(null), setOcupado(m.id))), []);
  useEffect(() => {
    if (!indo) return;
    const t = setTimeout(() => setIndo(null), 4000); // o servidor não respondeu: solta a tela
    return () => clearTimeout(t);
  }, [indo]);

  const olha = (id) => {
    if (indo || id === j.id) return;
    toca('tique');
    setQuer(id);
  };
  const entra = (id = j.id, assumir = s.online.includes(id)) => {
    if (indo) return;
    setOcupado(null);
    setQuer(id);
    setIndo(id);
    toca('escolhido');
    reage(id, 'acerto', 2400);
    setTimeout(() => toca(`r-${id}-acerto`), 160);
    const p = amigos.find((x) => x.id === id);
    anel({ x: innerWidth > 780 ? 0.72 : 0.5, y: innerWidth > 780 ? 0.45 : 0.3, cor: '#ffffff' });
    estoura({ x: innerWidth > 780 ? 0.72 : 0.5, y: innerWidth > 780 ? 0.45 : 0.3, cores: [p.cor, '#fff', '#ffd43b'], n: 70, forca: 0.9 });
    setTimeout(() => rede.entra(id, assumir), 420);
  };
  const tecla = (e) => {
    const anda = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!anda) return;
    e.preventDefault();
    const i = (amigos.indexOf(j) + anda + amigos.length) % amigos.length;
    olha(amigos[i].id);
    quadros.current?.children[i]?.firstElementChild.focus();
  };
  const fora = !livre(j);

  return html`<main class=${`selecao ${indo ? 'indo' : ''}`} style=${{ '--p': j.cor, '--n': amigos.length }}>
    <div class="selecao-cor" aria-hidden="true" style=${{ '--p': antes.current }}></div>
    <div class="selecao-cor passa" key=${j.id} aria-hidden="true"></div>
    <header class="selecao-topo"><${Logo} s=${s} cls="mini" />
      <p class="chamou"><${Retrato} s=${s} id=${anfitriao.id} /><span><b>${anfitriao.nome}</b> chamou você</span></p>
      <${Som} /></header>
    <section class="palco-perfil">
      <div class="palco-arte">
        <i class="palco-raios" aria-hidden="true" style=${{ backgroundImage: `url(${raios({ cor: '#ffffff', l: 120, a: 120, n: 16, dentro: 8, fora: 84, gira: 0.25, grosso: true, chave: 'selecao' })})` }}></i>
        ${amigos.map((x) => html`<div key=${x.id} class=${`palco-retrato ${x.id === j.id ? 'aqui' : ''}`}><${Retrato} s=${s} id=${x.id} vivo /></div>`)}
      </div>
      <div class="palco-ficha">
        <h1 class="telop">Quem é você?</h1>
        <div class="palco-nome" key=${j.id} role="status"><strong class="telop">${j.nome}</strong><p>${j.personagem}<small>${j.obra}</small></p></div>
        <div class="palco-acao"><${Bt} cls="forte enorme" disabled=${!!indo} onClick=${() => entra()}>${indo ? 'Entrando...' : fora ? 'Entrar neste aparelho' : 'Sou eu, entrar!'}<//>
          ${fora && !indo && html`<p class="telop">Já está aberto em outro aparelho</p>`}</div>
      </div>
    </section>
    <ul class="quadros" ref=${quadros} onKeyDown=${tecla} aria-label="Perfis">
      ${amigos.map((x, i) => html`<li key=${x.id} style=${{ '--p': x.cor, '--i': i }}><button class=${`quadro ${x.id === j.id ? 'aqui' : ''} ${livre(x) ? '' : 'on'}`} aria-pressed=${x.id === j.id}
        onPointerEnter=${(e) => e.pointerType === 'mouse' && olha(x.id)} onFocus=${() => olha(x.id)}
        onClick=${() => (toque || !livre(x) ? olha(x.id) : entra(x.id))}>
        <${Retrato} s=${s} id=${x.id} vivo /><strong>${x.nome}</strong>${!livre(x) && html`<i class="quadro-on" title="Já entrou"><${Icone} n="certo" /></i>`}</button></li>`)}
    </ul>
    <p class="selecao-pe"><a href=${`/sala/${sala}/tela`}>Só quero assistir</a></p>
    ${(ocupado || aviso) && html`<div class="pergunta" role="alertdialog" aria-label="Aviso">
      <p>${ocupado ? `${nomeDe(s, ocupado)} já está aberto em outro aparelho.` : aviso}</p>
      ${ocupado && html`<${Bt} cls="forte" onClick=${() => entra(ocupado, true)}>Entrar neste aparelho<//>`}
      <${Bt} onClick=${() => (setOcupado(null), solta('limpaAviso', {}))}>${ocupado ? 'Escolher outro' : 'Entendi'}<//>
    </div>`}
  </main>`;
}
