// Minigame 3, "Sim ou não": sem grupos. Uma pessoa vira um personagem e as outras perguntam, uma de cada vez.
import { html, useEffect, useRef, useState } from './lib/preact.js';
import { Segue } from './automatico.js';
import { Palpite } from './palpite.js';
import { Bt, Carta, Icone, nomeDe, Retrato } from './pecas.js';
import { rede } from './rede.js';
import { toca } from './sons.js';

const RESP = { sim: 'Sim', nao: 'Não' };
const clica = (f) => (e) => (e.currentTarget.blur(), f());

const ganhou = (v, id) => (v.acertos[0] === id ? v.premio : v.resto);

/** Quem pergunta, na ordem da roda, e quem já descobriu. O anfitrião clica para dar a vez a alguém. */
export function Roda({ s }) {
  const v = s.vez;
  const host = s.papel === 'host';
  const T = host ? 'button' : 'div';
  const correndo = ['pergunta', 'resposta'].includes(v.estado);
  return html`<section class="roda placa" aria-label="Quem pergunta">
    <h2>Quem pergunta</h2>
    <ol>${v.roda.map((id) => html`<li key=${id}><${T} class=${`${correndo && id === v.da ? 'vez' : ''} ${id === s.eu ? 'eu' : ''} ${v.acertos.includes(id) ? 'ganhou' : ''}`} ...${host ? { onClick: clica(() => rede.manda({ t: 'vezDe', id })), title: `Dar a vez a ${nomeDe(s, id)}` } : {}}>
      <${Retrato} s=${s} id=${id} vivo humor=${v.acertos.includes(id) && 'acerto'} /><span>${nomeDe(s, id)}</span><b>${v.acertos.includes(id) ? `+${ganhou(v, id)}` : v.perguntas.filter((p) => p.quem === id).length || ''}</b><//></li>`)}</ol>
  </section>`;
}

const Casas = ({ v }) => html`<div class="casas"><span class="telop">Pergunta ${Math.min(v.limite, v.perguntas.length + (v.estado === 'pergunta' ? 1 : 0))} de ${v.limite}</span>
  <span class="fichas" style=${{ '--c': Math.min(12, v.limite) }}>${Array.from({ length: Math.max(v.limite, v.perguntas.length) }, (_, i) => {
    const p = v.perguntas[i];
    return html`<i key=${i} class=${p ? p.r : i === v.perguntas.length && v.estado === 'pergunta' ? 'agora' : ''}>${p && html`<${Icone} n=${p.r === 'nao' ? 'erro' : 'certo'} />`}</i>`;
  })}</span></div>`;

const Barra = ({ s }) => html`<div class="barra">
  <div class="barra-quem"><strong>${nomeDe(s, s.vez.quem)}</strong><span>só responde <b>sim</b> ou <b>não</b></span></div>
  <${Casas} v=${s.vez} />
</div>`;

/** Perguntas e palpites na ordem em que aconteceram. Fica sempre rolado até o último. */
function Historico({ s }) {
  const ref = useRef();
  const { perguntas, palpites } = s.vez;
  const n = perguntas.length + palpites.length;
  useEffect(() => ref.current?.scrollTo(0, 1e4), [n]);
  const chutes = (i) => palpites.filter((p) => p.n === i).map((p) => html`<li key=${'c' + i + p.quem} class=${p.certo ? 'descobriu' : 'chute'} title=${p.txt}>
    <${Retrato} s=${s} id=${p.quem} humor=${p.certo ? 'acerto' : 'erro'} /><span>${p.certo ? 'Descobriu!' : `É ${p.anime ? 'de ' : ''}${p.txt}?`}</span><${Icone} n=${p.certo ? 'certo' : 'erro'} /></li>`);
  return n > 0 && html`<ol class="historico" ref=${ref}>${chutes(0)}${perguntas.map((p, i) => html`<li key=${i} class=${p.r} title=${p.txt}>
  <${Retrato} s=${s} id=${p.quem} /><span>${p.txt || html`<em>${nomeDe(s, p.quem)}</em>`}</span><b>${RESP[p.r]}</b></li>${chutes(i + 1)}`)}</ol>`;
}

/** Escrever é opcional: quem fala no Discord só fala. O que for escrito fica no histórico de todo mundo. */
function Escreve({ s, rotulo }) {
  const v = s.vez;
  const [txt, setTxt] = useState(v.texto);
  useEffect(() => setTxt(v.texto), [v.da, v.perguntas.length]);
  const envia = (e) => {
    e.preventDefault();
    rede.joga('escrever', { txt });
    e.currentTarget.querySelector('input').blur();
  };
  return html`<form class="escreve" onSubmit=${envia}><input value=${txt} maxlength="120" placeholder=${rotulo} aria-label=${rotulo} onInput=${(e) => setTxt(e.target.value)} /><${Bt} disabled=${txt.trim() === v.texto}>Mostrar<//></form>`;
}

function Escolha({ s }) {
  const v = s.vez;
  const host = s.papel === 'host';
  const [quer, setQuer] = useState(null);
  const c = v.mao?.find((x) => x.id === quer);
  if (!v.mao) {
    return html`<div class="palco plateia"><div class="holofote gs"><div class="cone"><${Retrato} s=${s} id=${v.quem} cls="heroi" /></div>
      <div class="leque">${[0, 1, 2, 3, 4, 5].map((i) => html`<${Carta} key=${i} s=${s} c=${null} tipo="simnao" style=${{ '--i': i }} />`)}</div></div>
      <p class="telop fala">${nomeDe(s, v.quem)} está escolhendo quem vai ser</p></div>`;
  }
  return html`<div class="palco host">
    <h1 class="telop titulo-palco">${host ? `${nomeDe(s, v.quem)} está escolhendo` : 'Escolha quem você vai ser'}</h1>
    <div class="mao" style=${{ '--m': (v.mao.length - 1) / 2 }}>${v.mao.map((x, i) => html`<div key=${x.id} class="mao-item" style=${{ '--i': i }}>
      <${Carta} s=${s} c=${x} tipo="simnao" cls=${x.id === quer ? 'primeira' : ''} aria-pressed=${x.id === quer} onClick=${() => (toca('carta'), setQuer(x.id))} />
      ${host && html`<button class="troca-uma" aria-label=${`Trocar ${x.titulo}`} title="Trocar só esta" onClick=${clica(() => rede.manda({ t: 'trocarCarta', id: x.id }))}><${Icone} n="troca" /></button>`}</div>`)}</div>
    <p class="legenda telop">${host ? 'Você também pode escolher daqui.' : s.auto ? 'Só você vê estas cartas.' : 'Só você e o anfitrião veem estas cartas.'}</p>
    <div class="acoes">
      ${host && html`<${Bt} n="troca" onClick=${clica(() => rede.manda({ t: 'trocarMao' }))}>Trocar as ${v.mao.length}<//>`}
      <${Bt} cls="forte enorme" disabled=${!c} onClick=${clica(() => rede.joga('escolher', { id: quer }))}>${c ? `${host ? 'Vai ser' : 'Vou ser'} ${c.titulo}` : 'Clique numa carta'}<//>
    </div>
  </div>`;
}

/** Botões e teclas de quem comanda as respostas: a pessoa do centro e o anfitrião. */
function useRespostas(s) {
  const v = s.vez;
  const host = s.papel === 'host';
  const pode = host || s.eu === v.quem;
  const ult = v.estado === 'resposta' ? v.perguntas.at(-1).r : null;
  const fim = v.perguntas.length >= v.limite;
  const acoes = {
    s: () => rede.joga('responder', { r: 'sim' }), n: () => rede.joga('responder', { r: 'nao' }),
    ' ': () => ult && rede.joga('seguir'),
  };
  const ref = useRef();
  ref.current = pode && acoes;
  useEffect(() => {
    const f = (e) => {
      if (!ref.current || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('button,input,a,select')) return;
      const a = ref.current[e.key.toLowerCase()];
      if (a) e.preventDefault(), a();
    };
    addEventListener('keydown', f);
    return () => removeEventListener('keydown', f);
  }, []);
  if (!pode) return {};
  return {
    botoes: html`<div class="sim-nao">
      <button class=${`resp sim ${ult === 'sim' ? 'dada' : ''}`} aria-pressed=${ult === 'sim'} onClick=${clica(acoes.s)}>Sim</button>
      <button class=${`resp nao ${ult === 'nao' ? 'dada' : ''}`} aria-pressed=${ult === 'nao'} onClick=${clica(acoes.n)}>Não</button>
    </div>`,
    acoes: html`<div class="acoes">
      <${Bt} cls="forte" n="seta" tecla=${host ? 'Espaço' : null} disabled=${!ult} onClick=${clica(acoes[' '])}>${fim ? 'Revelar' : `Passar para ${nomeDe(s, v.prox)}`}<//>
      ${host && html`${!v.acertos.includes(v.da) && html`<${Bt} n="certo" title=${`Dar o acerto a ${nomeDe(s, v.da)}, que falou em vez de escrever`} onClick=${clica(() => rede.manda({ t: 'adivinhou', quem: v.da }))}>Acertou<//>`}
        <${Bt} n="lupa" title=${v.dica ? 'Esconder a dica' : 'Mostrar a todos o ano e os gêneros do anime'} onClick=${clica(() => rede.manda({ t: 'dica' }))}>${v.dica ? 'Esconder dica' : 'Dica'}<//>
        <${Bt} cls="errado" n="erro" title="Revelar quem é e encerrar a rodada" onClick=${clica(() => rede.manda({ t: 'passar' }))}>Encerrar<//>`}
    </div>`,
  };
}

/** Embaixo da caixa de resposta: o que a pessoa pode fazer agora. */
function Situacao({ s }) {
  const v = s.vez;
  const ultimo = v.estado === 'resposta' && v.perguntas.length >= v.limite;
  return html`<p class="telop">${!v.podeTentar ? (ultimo ? 'Não é, e esse era o seu último palpite.' : 'Não é. Tente de novo depois da próxima resposta.') : ultimo ? 'Acabaram as perguntas: é o seu último palpite!' : v.acertos.length ? `Ainda dá: descobrir agora vale ${v.resto}` : `Vale o personagem ou o anime. O primeiro ganha ${v.premio}, os outros ${v.resto}`}</p>`;
}
function Pergunta({ s }) {
  const v = s.vez;
  const host = s.papel === 'host';
  const minha = s.eu === v.da;
  const ult = v.estado === 'resposta' ? v.perguntas.at(-1) : null;
  const sabe = !!v.carta;
  const achei = v.acertos.includes(s.eu);
  const fim = v.perguntas.length >= v.limite;
  const { botoes, acoes } = useRespostas(s);
  return html`<div class=${`palco plateia host ${minha ? 'meu' : ''}`}>
    <${Barra} s=${s} />
    <div class="duelo gs">
      <div class="duelo-centro">${sabe ? html`<${Carta} s=${s} c=${v.carta} tipo="simnao" />` : html`<${Retrato} s=${s} id=${v.quem} vivo cls="heroi" /><${Carta} s=${s} c=${null} tipo="simnao" />`}</div>
      <div class="conversa">
        <div class=${`balao ${minha ? 'meu' : ''}`} key=${v.da + v.perguntas.length}><${Retrato} s=${s} id=${v.da} vivo />
          <div><strong>${nomeDe(s, v.da)}</strong><p>${(ult ? ult.txt : v.texto) || (minha && !ult ? 'Sua vez! Faça uma pergunta de sim ou não.' : ult ? 'Pergunta respondida' : 'Perguntando em voz alta')}</p></div></div>
        ${ult && !botoes && html`<b class=${`placar-resp telop ${ult.r}`} key=${ult.r}>${RESP[ult.r]}</b>`}
        ${!ult && (minha || host) && html`<${Escreve} s=${s} rotulo=${host ? `Escrever a pergunta de ${nomeDe(s, v.da)} (opcional)` : 'Escrever a pergunta (opcional)'} />`}
        ${botoes}
        ${v.dica && html`<p class="dica-obra telop">Dica: ${v.dica}</p>`}
      </div>
    </div>
    ${acoes}
    ${acoes && fim && ult && v.tentam > 0 && html`<p class="legenda telop">${v.tentam > 1 ? `${v.tentam} pessoas ainda têm o último palpite` : '1 pessoa ainda tem o último palpite'}</p>`}
    ${achei ? html`<p class="telop descobri">Você descobriu! +${ganhou(v, s.eu)}</p>` : v.roda.includes(s.eu) && html`<${Palpite} s=${s} lista="tudo" n=${v.perguntas.length} pode=${v.podeTentar} convite="Quem é? Escreva o personagem ou o anime" espera=${ult && fim ? 'Esperando os outros' : 'Espere a próxima resposta'} embaixo=${html`<${Situacao} s=${s} />`} />`}
    <${Historico} s=${s} />
  </div>`;
}

export function ResumoSimNao({ s, rotulo }) {
  const v = s.vez;
  return html`<div class="palco resumo gs">
    <h1 class="telop titulo-palco">${!v.carta ? 'Rodada encerrada' : !v.acertos.length ? 'Ninguém descobriu' : v.acertos.length === v.roda.length ? 'Todo mundo descobriu!' : v.acertos.length > 1 ? `${v.acertos.length} descobriram!` : `${nomeDe(s, v.acertos[0])} descobriu!`}</h1>
    <div class="revelado">
      ${v.carta && html`<div class="aberta"><${Carta} s=${s} c=${v.carta} tipo="simnao" /></div>`}
      ${v.acertos.length ? html`<ol class="ganharam" data-n=${v.acertos.length + 1}>${[...v.acertos, v.quem].map((id, i) => html`<li key=${id}><${Retrato} s=${s} id=${id} humor="acerto" /><strong>${nomeDe(s, id)}</strong><small>${id === v.quem ? 'no centro' : `${i + 1}º a acertar`}</small><b class="telop">+${id === v.quem ? v.premio : ganhou(v, id)}</b></li>`)}</ol>` : html`<p class="telop">Ninguém ganha ponto nesta rodada</p>`}
    </div>
    <${Segue} s=${s} rotulo=${rotulo} />
    <${Historico} s=${s} />
  </div>`;
}

export const SimNao = ({ s }) => (s.vez.estado === 'escolha' ? html`<${Escolha} s=${s} />` : html`<${Pergunta} s=${s} />`);
