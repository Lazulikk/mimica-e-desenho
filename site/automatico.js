// O modo em que a partida anda sozinha e quem criou a sala joga junto: a escolha do modo, a contagem de cada etapa e a pausa.
import { html, useEffect, useState } from './lib/preact.js';
import { Bt, Icone, nomeDe, Retrato } from './pecas.js';
import { rede } from './rede.js';

const clica = (f) => (e) => (e.currentTarget.blur(), f());

/** Na sala: comandar os seis, ou jogar junto com a partida andando sozinha. */
export const Modo = ({ s }) => html`<div class="modo" role="group" aria-label="Modo de jogo">
  <button aria-pressed=${!s.auto} onClick=${clica(() => s.auto && rede.manda({ t: 'modo', auto: false }))}><strong>6 jogadores</strong><small>Você comanda e julga</small></button>
  <button aria-pressed=${s.auto} onClick=${clica(() => !s.auto && rede.manda({ t: 'modo', auto: true }))}><strong>${s.auto ? s.gente.length : 4} jogadores</strong><small>Você joga também, sem ver as respostas</small></button>
</div>`;

/** Os sete perfis, para marcar quem joga hoje. Quem criou a sala está sempre dentro. */
export function QuemJoga({ s }) {
  const dono = s.todos.anfitriao.id;
  const muda = (id) => rede.manda({ t: 'modo', gente: s.gente.includes(id) ? s.gente.filter((x) => x !== id) : [...s.gente, id] });
  return html`<ul class="elenco escalando">
    ${[s.todos.anfitriao, ...s.todos.jogadores].map((j, i) => {
      const joga = s.gente.includes(j.id);
      const on = s.online.includes(j.id);
      return html`<li key=${j.id} class=${`${joga ? 'joga' : 'fora'} ${on ? 'on' : ''}`} style=${{ '--p': j.cor, '--i': i }}><button disabled=${j.id === dono} aria-pressed=${joga} title=${j.id === dono ? 'Você' : joga ? `Tirar ${j.nome} da partida` : `Pôr ${j.nome} na partida`} onClick=${clica(() => muda(j.id))}>
        <${Retrato} s=${s} id=${j.id} /><strong>${j.nome}</strong><small>${j.id === dono ? 'Você' : !joga ? 'Não joga' : on ? 'Entrou' : 'Esperando'}</small></button></li>`;
    })}
  </ul>`;
}

/** Quanto falta para a etapa andar sozinha. Quem criou a sala também pausa, adianta e encerra daqui. `curta`: só a pausa, para a tela de desenho. */
export function Contagem({ s, curta }) {
  const [, bate] = useState(0);
  const [encerra, setEncerra] = useState(false);
  const corre = !!s.piloto && !s.parado;
  useEffect(() => {
    if (!corre) return;
    const t = setInterval(() => bate((x) => x + 1), 250);
    return () => clearInterval(t);
  }, [corre]);
  if (!s.auto || !['shuffle', 'vez', 'resumo'].includes(s.fase)) return null;
  const resta = s.piloto ? Math.max(0, s.piloto.resta - (corre ? performance.now() - s.recebido : 0)) : 0;
  const n = Math.ceil(resta / 1000);
  return html`${s.piloto && html`<span class=${`contagem ${n <= 5 && corre ? 'acabando' : ''}`} role="timer" aria-label=${`Segue sozinho em ${n} segundos`} title="A partida segue sozinha quando isto acabar"><b>${n}</b><i><u style=${{ transform: `scaleX(${resta / s.piloto.total})` }}></u></i></span>`}
    ${s.dono && html`<button class="redondo" aria-label=${s.parado ? 'Continuar' : 'Pausar'} title=${s.parado ? 'Continuar' : 'Pausar para todo mundo'} onClick=${clica(() => rede.manda({ t: 'pausar' }))}><${Icone} n=${s.parado ? 'toca' : 'pausa'} /></button>`}
    ${s.dono && !curta && html`<button class="redondo" aria-label="Adiantar" title="Adiantar: passa para a próxima etapa agora" onClick=${clica(() => rede.manda({ t: 'avancar' }))}><${Icone} n="seta" /></button>
      <button class="redondo" aria-label="Encerrar a partida" title="Encerrar a partida" onClick=${clica(() => setEncerra(true))}><${Icone} n="erro" /></button>`}
    ${encerra && html`<div class="pergunta" role="alertdialog" aria-label="Encerrar a partida"><p>Encerrar agora e ir para o pódio?</p>
      <${Bt} cls="forte" onClick=${() => (setEncerra(false), rede.manda({ t: 'encerrar' }))}>Encerrar<//><${Bt} onClick=${() => setEncerra(false)}>Continuar jogando<//></div>`}`;
}

export const Parado = ({ s }) => s.parado && html`<div class="parado-geral" role="status"><b class="telop">Pausado</b>
  ${s.dono ? html`<${Bt} cls="forte enorme" n="toca" onClick=${() => rede.manda({ t: 'pausar' })}>Continuar<//>` : html`<p class="telop">Esperando ${nomeDe(s, s.perfis.anfitriao.id)} continuar</p>`}</div>`;

/** Fim de uma vez: no modo de sempre o anfitrião clica; no automático todos veem o que vem depois. */
export function Segue({ s, rotulo, tecla, faz = () => rede.manda({ t: 'proximo' }) }) {
  if (s.papel === 'host') return html`<div class="acoes"><${Bt} cls="forte enorme" tecla=${tecla} onClick=${clica(faz)}>${rotulo}<//></div>`;
  if (s.dono) return html`<div class="acoes"><${Bt} cls="forte enorme" onClick=${clica(() => rede.manda({ t: 'avancar' }))}>${rotulo}<//></div>`;
  return s.auto && html`<p class="legenda telop">Depois: ${rotulo[0].toLowerCase() + rotulo.slice(1)}</p>`;
}
