// Tela inicial: o anfitrião cria a sala e manda o convite.
// As sete cartas são os amigos. Abertas em leque no começo, elas se juntam e caem viradas quando a sala abre; cada uma desvira quando a pessoa entra.
import { html, useEffect, useRef, useState } from './lib/preact.js';
import { Modo } from './automatico.js';
import { chuva, estoura } from './festa.js';
import { Bt, Logo, Retrato, Som } from './pecas.js';
import { chave, rede, solta } from './rede.js';
import { toca } from './sons.js';

const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
const espera = (ms) => new Promise((ok) => setTimeout(ok, calmo ? 0 : ms));

/** O link do convite, com o botão de copiar. Também aparece na sala de espera. */
export function Convite({ s, grande, children }) {
  const [copiou, setCopiou] = useState(false);
  const { url, local } = s.convite;
  const copia = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toca('entrou');
      setCopiou(true);
      setTimeout(() => setCopiou(false), 1800);
    } catch {
      prompt('Copie o link:', url);
    }
  };
  return html`<div class="link"><code>${url}</code><${Bt} n=${copiou ? 'certo' : 'copia'} cls=${grande && !local ? 'forte enorme' : ''} onClick=${copia}>${copiou ? 'Copiado!' : local ? 'Copiar para testar' : 'Copiar convite'}<//>${children}</div>
    ${local && html`<p class="nota">${!grande ? 'Este link só abre neste PC. O dos amigos aparece aqui quando estiver pronto.' : s.linkFalhas > 1 ? 'Este link só abre neste PC. O Cloudflare, que cria o link dos amigos, está com problema; o jogo continua tentando e troca o link aqui sozinho.' : s.linkAbrindo ? 'Este link só abre neste PC. O dos amigos está sendo criado e aparece aqui em até um minuto.' : 'Este link só abre neste PC. O dos amigos aparece quando o jogo abre pelo JOGAR.bat.'}</p>`}`;
}

function Senha({ erro, ocupado, manda, fecha }) {
  const [txt, setTxt] = useState('');
  const campo = useRef();
  useEffect(() => campo.current.focus(), [erro]);
  return html`<form class="pergunta senha" role="dialog" aria-label="Senha do anfitrião" onSubmit=${(e) => (e.preventDefault(), txt && !ocupado && manda(txt))} onKeyDown=${(e) => e.key === 'Escape' && fecha()}>
    <label>Senha do anfitrião<input ref=${campo} type="password" autocomplete="current-password" value=${txt} onInput=${(e) => setTxt(e.target.value)} /></label>
    <${Bt} cls="forte" disabled=${!txt || ocupado}>Entrar<//><${Bt} type="button" onClick=${fecha}>Voltar<//>
    ${erro && html`<p role="alert">${erro}</p>`}
  </form>`;
}

export function Abertura({ s, monta }) {
  const convida = s.papel === 'host';
  const [aberto, setAberto] = useState(calmo); // o leque se abre uma vez, quando a página carrega
  const [juntando, setJuntando] = useState(false);
  const [sala, setSala] = useState(null); // o que já existe no servidor: { aberta, andando }
  const [pede, setPede] = useState(null); // 'senha' ou 'outra'
  const [erro, setErro] = useState('');
  const senha = useRef(chave);
  const anfitriao = s.perfis.anfitriao;
  const jogadores = s.todos.jogadores;
  const mesa = s.perfis.jogadores; // quem joga esta partida: seis amigos, ou quatro com o próprio anfitrião
  const chamados = mesa.filter((j) => j.id !== anfitriao.id);
  const dentro = convida ? chamados.filter((j) => s.online.includes(j.id)).length : 0;
  const faltam = chamados.length - dentro;

  useEffect(() => {
    const t = setTimeout(() => setAberto(true), 120);
    if (!convida) rede.sala(false).then((r) => !r.erro && setSala(r));
    return () => clearTimeout(t);
  }, []);
  // Alguém entrou: a carta vira com som.
  const antes = useRef(dentro);
  useEffect(() => {
    if (convida && dentro > antes.current) toca(faltam ? 'abre' : 'comeco'), !faltam && (estoura({ x: 0.5, y: 0.45, cores: ['#ffd43b', '#fff', '#ff6fa5'], n: 90 }), chuva({ cores: ['#ffd43b', '#fff', '#ff6fa5', '#6be5ff'], n: 90 }));
    antes.current = dentro;
  }, [dentro]);

  const entra = (convidando) => {
    if (convidando) solta('convida', {});
    rede.viraHost(senha.current);
  };
  /** Confere a senha, vê se já tem sala aberta e só então cria. `outra`: a pessoa já confirmou que a sala antiga acaba. */
  const cria = async (outra, nova = senha.current) => {
    if (juntando) return;
    setErro('');
    const r = await rede.sala(false, nova);
    if (r.erro === 'senha') return setErro(pede === 'senha' ? 'Senha errada.' : ''), setPede('senha');
    if (r.erro) return setErro('O servidor não respondeu. Tente de novo.');
    senha.current = nova;
    setPede(null);
    if (r.aberta && !outra) return setSala(r);
    toca('corte');
    setJuntando(true);
    const [feita] = await Promise.all([rede.sala(true, nova), espera(620)]);
    setJuntando(false);
    if (feita.erro) return setErro('O servidor não respondeu. Tente de novo.');
    toca('carta');
    entra(true);
  };

  const meio = Math.floor(jogadores.length / 2);
  const colunas = mesa.length === 4 ? 2 : 3; // no celular
  const leque = [...jogadores.slice(0, meio), anfitriao, ...jogadores.slice(meio)];
  const estado = convida ? 'convite' : juntando ? 'junto' : aberto ? 'aberto' : 'junto cima';
  return html`<main class=${`abertura ${convida ? 'convidando' : ''}`}>
    <div class="abertura-som"><${Som} /></div>
    <${Logo} s=${s} />
    ${convida && html`<div class="abertura-titulo"><h1 class="telop grande">${faltam ? 'Sala criada!' : 'Todo mundo aqui!'}</h1>
      <p class="legenda telop" role="status">${faltam ? `${faltam > 1 ? 'Faltam' : 'Falta'} ${faltam}. Cada carta vira quando a pessoa entra.` : 'Já dá para começar.'}</p></div>`}
    <ul class=${`leque ${estado}`} style=${{ '--mc': (mesa.length - 1) / 2, '--linhas': Math.ceil(mesa.length / colunas) }}>
      ${leque.map((j, i) => {
        const c = mesa.findIndex((x) => x.id === j.id);
        const on = convida && s.online.includes(j.id);
        const virada = juntando || (convida && !on);
        return html`<li key=${j.id} class=${`${convida && c < 0 ? 'sumida' : ''} ${virada ? 'virada' : ''}`} style=${{ '--k': i - meio, '--longe': Math.abs(i - meio), '--i': i, '--c': Math.max(0, c), '--cx': (Math.max(0, c) % colunas) - (colunas - 1) / 2, '--cy': Math.floor(Math.max(0, c) / colunas) }} aria-label=${convida ? `${j.nome}, ${on ? 'entrou' : 'ainda não entrou'}` : j.nome}>
          <div class="leque-giro"><${Retrato} s=${s} id=${j.id} /><span class="leque-verso" style=${s.arte.verso && { backgroundImage: `url("${s.arte.verso}")` }}></span></div>
          <strong>${j.nome}</strong></li>`;
      })}
    </ul>
    ${convida ? html`<section class="placa convite"><${Modo} s=${s} /><h2>Mande este link para ${s.auto ? chamados.map((j) => j.nome).join(', ').replace(/, ([^,]*)$/, ' e $1') : 'o pessoal'}</h2><${Convite} s=${s} grande /></section>
      <${Bt} n="seta" cls=${faltam ? '' : 'forte enorme'} onClick=${monta}>Montar a partida<//>`
      : html`<div class="abertura-acao">
        <div class="acoes">${sala?.aberta ? html`<${Bt} onClick=${() => setPede('outra')} disabled=${juntando}>Criar outra sala<//><${Bt} cls="forte enorme" onClick=${() => entra(!sala.andando)} disabled=${juntando}>Voltar para a sala<//>`
          : html`<${Bt} cls="forte enorme criar" onClick=${() => cria()} aria-busy=${juntando}>Criar sala<//>`}</div>
        <p class="legenda telop">${erro && pede !== 'senha' ? erro : sala?.andando ? 'Tem uma partida em andamento.' : sala?.aberta ? 'A sua sala já está aberta.' : chave ? 'Depois é só mandar o link no grupo.' : `Recebeu um convite? Abra o link que ${anfitriao.nome} mandou.`}</p>
      </div>`}
    ${pede === 'senha' && html`<${Senha} erro=${erro} ocupado=${juntando} manda=${(x) => cria(false, x)} fecha=${() => (setPede(null), setErro(''))} />`}
    ${pede === 'outra' && html`<div class="pergunta" role="alertdialog" aria-label="Criar outra sala">
      <p>${sala.andando ? 'A partida atual acaba, e o link antigo para de funcionar.' : 'O link antigo para de funcionar.'}</p>
      <${Bt} cls="forte" onClick=${() => cria(true)}>Criar outra sala<//><${Bt} onClick=${() => setPede(null)}>Voltar<//>
    </div>`}
  </main>`;
}

/** Convite antigo, errado ou de uma sala que o anfitrião fechou. */
export const Fechada = ({ s }) => html`<main class="abertura">
  <${Logo} s=${s} />
  <div class="abertura-titulo"><h1 class="telop grande">Este convite não vale mais</h1><p class="legenda telop">Peça o link novo para ${s.perfis.anfitriao.nome}.</p></div>
</main>`;
