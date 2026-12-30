// Pedaços que aparecem em várias telas: carta, retrato, relógio, ícones.
import { html, useEffect, useRef, useState } from './lib/preact.js';
import { useHumor } from './humor.js';
import { ICONES } from './icones.js';
import { sprite } from './pixel.js';
import { alternaMudo, estaMudo, toca } from './sons.js';

export const LETRAS = ['A', 'B', 'C'];
export const TIPO = { mimica: 'Mímica', desenho: 'Desenho', impostor: 'Impostor', simnao: 'Sim ou não' };
export const deDupla = (tipo) => tipo === 'mimica' || tipo === 'desenho';
export const GRUPO = ['ga', 'gb', 'gc'];
export const COR_GRUPO = ['#ff3d5e', '#ffc02e', '#12b98a'];
export const NIVEL = { 1: 'Fácil', 2: 'Média', 3: 'Difícil' };

export const Icone = ({ n }) => html`<svg class="icone" viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true"><path d=${ICONES[n]} fill="currentColor" /></svg>`;

/** Procura entre os sete, mesmo quando a partida é só com quatro. */
const pessoa = (s, id) => {
  const { anfitriao, jogadores } = s.todos ?? s.perfis;
  return anfitriao.id === id ? anfitriao : jogadores.find((j) => j.id === id);
};
export const nomeDe = (s, id) => pessoa(s, id)?.nome ?? '?';
export const corDe = (s, id) => pessoa(s, id)?.cor ?? '#fff';
export const Bt = ({ cls = '', tecla, n, children, ...p }) => html`<button class=${'bt ' + cls} ...${p}><span>${n && html`<${Icone} n=${n} />`}${children}${tecla && html`<kbd>${tecla}</kbd>`}</span></button>`;

export const Logo = ({ s, cls = '' }) => (s?.arte.logo
  ? html`<img class=${'logo ' + cls} src=${s.arte.logo} alt="Mímica & Desenho" />`
  : html`<span class=${'logo telop ' + cls}><span>Mímica</span><span>& Desenho</span></span>`);

export function Som() {
  const [m, setM] = useState(estaMudo());
  return html`<button class="redondo" aria-label=${m ? 'Ligar o som' : 'Desligar o som'} title=${m ? 'Ligar o som' : 'Desligar o som'} onClick=${() => setM(alternaMudo())}><${Icone} n=${m ? 'mudo' : 'som'} /></button>`;
}

/** Inclina a peça na direção do ponteiro e move o brilho junto. */
export const inclina = {
  onPointerMove: (e) => {
    if (e.pointerType === 'touch') return;
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    const [x, y] = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
    el.style.setProperty('--ry', (x - 0.5) * 24 + 'deg');
    el.style.setProperty('--rx', (0.5 - y) * 20 + 'deg');
    el.style.setProperty('--mx', x * 100 + '%');
    el.style.setProperty('--my', y * 100 + '%');
  },
  onPointerLeave: (e) => ['--rx', '--ry', '--mx', '--my'].forEach((k) => e.currentTarget.style.removeProperty(k)),
};

/** O rosto de alguém. `vivo`: troca de expressão quando a pessoa acerta ou erra. `humor`: já fica com aquela cara. */
export function Retrato({ s, id, cls = '', vivo, humor }) {
  const p = pessoa(s, id);
  const sente = useHumor(vivo ? id : null);
  const h = humor ? { tipo: humor, k: 0 } : sente;
  const cara = h && s.arte[`r-${id}-${h.tipo}`];
  const final = s.arte['p-' + id];
  const url = final ?? s.provisorio[id];
  return html`<span class=${`retrato ${final ? '' : 'prov'} ${cara ? `cara h-${h.tipo} ${h.saindo ? 'saindo' : ''}` : ''} ${cls}`} style=${{ '--p': p.cor }}>
    ${url ? html`<img src=${url} alt="" draggable=${false} />` : html`<b aria-hidden="true">${p.nome[0]}</b>`}
    ${cara && html`<img key=${h.k} class="cara-img" src=${cara} alt="" draggable=${false} />`}
  </span>`;
}

// Baralho: a letra e os naipes embaixo dela dizem quanto a carta vale. Vermelhas são mímica, pretas são desenho, e o Ás roxo é o sim ou não e o impostor.
export const LETRA = { 1: 'J', 2: 'Q', 3: 'K' };
const NAIPES = { mimica: ['copas', 'ouros'], desenho: ['espadas', 'paus'], simnao: ['estrela'] };
const N = {
  estrela: 'M12 1.500l3.200 6.900 7.500.9-5.500 5.200 1.400 7.400L12 18.200l-6.600 3.700 1.400-7.400L1.300 9.300l7.500-.9z',
  copas: 'M12 21C5 15 2 11.500 2 7.500 2 4.500 4.300 2.500 7 2.500c2 0 3.900 1.100 5 3 1.100-1.900 3-3 5-3 2.700 0 5 2 5 5 0 4-3 7.500-10 13.500z',
  ouros: 'M12 1.500 20 12l-8 10.500L4 12z',
  espadas: 'M12 2c4 5 9 7.500 9 12 0 2.700-2 4.500-4.300 4.500-1.500 0-2.800-.7-3.700-1.900.2 2.300.9 4 2.500 5.400h-7c1.600-1.400 2.300-3.100 2.500-5.400-.9 1.200-2.200 1.900-3.700 1.900C5 18.500 3 16.700 3 14 3 9.500 8 7 12 2z',
  paus: 'M12 2a4.600 4.600 0 0 1 3.600 7.500 4.600 4.600 0 1 1-2.400 7.200c.2 2.200.9 3.900 2.500 5.300H8.300c1.600-1.400 2.300-3.100 2.500-5.300a4.600 4.600 0 1 1-2.400-7.200A4.600 4.600 0 0 1 12 2z',
};
const Naipe = ({ n }) => html`<svg class="naipe" viewBox="0 0 24 24" aria-hidden="true"><path d=${N[n]} fill="currentColor" /></svg>`;
const Indice = ({ pts, naipe, cls = '' }) => (pts > 0 || naipe === 'estrela') && html`<span class=${'indice ' + cls} aria-hidden="true"><b>${naipe === 'estrela' ? 'A' : LETRA[Math.min(3, Math.max(1, pts))]}</b>${Array.from({ length: naipe === 'estrela' ? 1 : Math.min(3, pts) }, (_, i) => html`<${Naipe} key=${i} n=${naipe} />`)}</span>`;

/** Carta em 3D. Sem `c` ela fica de costas. */
export function Carta({ s, c, tipo, cls = '', ...resto }) {
  const T = resto.onClick ? 'button' : 'div';
  const moldura = s.arte['frente-' + tipo] ?? s.provisorio['frente-' + tipo];
  const verso = s.arte.verso;
  const naipe = NAIPES[tipo][(c?.id ?? 0) % NAIPES[tipo].length];
  return html`<${T} class=${`carta ${c ? '' : 'fechada'} n${c?.pts ?? 0} ${cls}`} ...${inclina} ...${resto}>
    <span class="giro">
      <span class=${`verso ${verso ? 'pronta' : ''}`} style=${verso && { backgroundImage: `url("${verso}")` }}>${!verso && html`<i>${['copas', 'espadas', 'paus', 'ouros'].map((n) => html`<${Naipe} key=${n} n=${n} />`)}</i>`}</span>
      <span class=${`frente f-${tipo} ${moldura ? 'pronta' : ''}`} style=${moldura && { backgroundImage: `url("${moldura}")` }}>
        ${c && html`
          <${Indice} pts=${c.pts} naipe=${naipe} /><${Indice} pts=${c.pts} naipe=${naipe} cls="baixo" />
          <span class="capa"><img src=${c.capa} alt="" loading="eager" draggable=${false} /></span>
          <span class="texto">
            <strong class=${c.titulo.length > 42 ? 'longo' : c.titulo.length > 22 ? 'medio' : ''}>${c.titulo}</strong>
            ${c.romaji !== c.titulo && html`<small>${c.romaji}</small>`}
          </span>`}
        <span class="brilho"></span>
      </span>
    </span>
  <//>`;
}

/** A carta de quem é o impostor: o Coringa do baralho. A dica vai escrita do lado, em letra grande. */
export function Coringa({ s }) {
  const arte = s.arte['frente-impostor'];
  const canto = (cls) => html`<span class=${'indice coringa ' + cls} aria-hidden="true">${[...'CORINGA'].map((l, i) => html`<b key=${i}>${l}</b>`)}</span>`;
  return html`<div class="carta n3" ...${inclina}><span class="giro">
    <span class=${`frente f-coringa ${arte ? 'pronta' : ''}`} style=${arte && { backgroundImage: `url("${arte}")` }}>
      ${canto('')}${canto('baixo')}
      ${!arte && html`<svg class="bufao" viewBox="0 0 120 150" aria-hidden="true">
        <path fill="#17181f" d="M60 60 20 66C8 44 14 24 4 14c22-4 36 10 42 26C48 24 52 12 60 6z" /><path fill="#c4122f" d="M60 60l40 6c12-22 6-42 16-52-22-4-36 10-42 26C72 24 68 12 60 6z" />
        <path fill="#fffdf6" stroke="#17181f" stroke-width="2.500" d="M21 64c26-8 52-8 78 0 0 36-13 66-39 78-26-12-39-42-39-78z" /><path fill="#f3d9cf" d="M60 58.500c13 0 26 1.900 37.800 5.600C97.600 99 85 128 60 140.500z" />
        <path fill="#17181f" d="M31 88c6-13 17-13 23-1-8 7-16 7-23 1zM89 88c-6-13-17-13-23-1 8 7 16 7 23 1zM36 107c16 7 32 7 48 0-6 16-15 22-24 22s-18-6-24-22z" /><path fill="#c4122f" d="M43 97l3.500 8 3.500-8-3.500-5z" />
        <g fill="#c9a24a"><circle cx="5" cy="14" r="5.500" /><circle cx="60" cy="7" r="5.500" /><circle cx="115" cy="14" r="5.500" /><path d="M17 62c28-9 58-9 86 0l-1 7c-27-8-57-8-84 0z" /></g>
      </svg>`}
      <span class="texto"><strong>Impostor</strong></span><span class="brilho"></span>
    </span></span></div>`;
}

export function Relogio({ v, recebido, total, som }) {
  const [, bate] = useState(0);
  const ult = useRef(99);
  const corre = v.estado === 'valendo';
  useEffect(() => {
    if (!corre) return;
    const i = setInterval(() => bate((x) => x + 1), 100);
    return () => clearInterval(i);
  }, [corre]);
  const s = Math.max(0, (v.resta - (corre ? performance.now() - recebido : 0)) / 1000);
  const n = Math.ceil(s);
  useEffect(() => {
    if (corre && som && n <= 10 && n > 0 && n < ult.current) toca('tique');
    ult.current = n;
  }, [n]);
  return html`<span class=${`relogio ${corre && s <= 10 ? 'acabando' : ''} ${v.estado === 'pausa' ? 'pausado' : ''}`} role="timer" aria-label=${`${n} segundos`} >
    <b key=${corre && s <= 10 ? n : 0} class=${n > 99 ? 'cem' : ''}>${n}</b>
    <i class="carga" aria-hidden="true">${Array.from({ length: 8 }, (_, i) => html`<u key=${i} class=${i < Math.ceil((s / total) * 8) ? 'on' : ''}></u>`)}</i>
  </span>`;
}

/** As cartas da vez: o que já foi, a de agora e o que falta. Cada casa mostra quanto vale o próximo acerto. */
export const Fichas = ({ v, certos = v.usadas.filter((u) => u.r === 'acerto').length }) => html`<span class="fichas" aria-label=${`${certos} acertos em ${v.n} cartas`}>
  ${v.usadas.map((u, i) => html`<i key=${i} class=${u.r}><${Icone} n=${u.r === 'acerto' ? 'certo' : 'erro'} /></i>`)}
  ${v.vale != null && html`<i key="a" class="agora"><b>${v.vale}</b></i>`}
  ${Array.from({ length: v.faltam }, (_, i) => html`<i key=${'f' + i}><b>${Math.min(3, certos + (v.vale != null ? 1 : 0) + i + 1)}</b></i>`)}
</span>`;

/** Raios de mangá em poucos pixels. Dois ou três desenhos que se alternam, como quadros de sprite. */
const cache = {};
export function raios({ cor, l, a, n, dentro, fora, gira, grosso, chave }) {
  return (cache[chave + cor] ??= sprite(l, a, (c) => {
    c.fillStyle = cor;
    for (let i = 0; i < n; i++) {
      const treme = grosso ? 1 : 0.35 + ((i * 7919 + gira * 6151) % 97) / 70;
      const g = ((i + gira) / n) * Math.PI * 2 + (grosso ? 0 : ((i * 104729 + gira * 31) % 53) / 400);
      const m = (Math.PI / n) * (grosso ? 0.5 : 0.42 * treme);
      const r0 = dentro * (grosso ? 1 : 0.85 + treme * 0.3);
      c.beginPath();
      c.moveTo(l / 2 + Math.cos(g) * r0 * (grosso ? 1 : l / a), a / 2 + Math.sin(g) * r0);
      c.lineTo(l / 2 + Math.cos(g - m) * fora, a / 2 + Math.sin(g - m) * fora);
      c.lineTo(l / 2 + Math.cos(g + m) * fora, a / 2 + Math.sin(g + m) * fora);
      c.fill();
    }
  }));
}
