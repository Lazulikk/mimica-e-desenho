// Caixa de resposta: a pessoa escreve o nome, o jogo completa, e Enter manda. Quem confere é o servidor.
import { html, useEffect, useMemo, useRef, useState } from './lib/preact.js';
import { indice, mistura, procura } from './busca.js';
import { Bt, Icone, Retrato } from './pecas.js';
import { rede } from './rede.js';
import { toca } from './sons.js';

const POR_VEZ = 4;
let nomes = null;
export function abreNomes() {
  nomes ??= fetch('/nomes.json').then((r) => (r.ok ? r.json() : Promise.reject())).then((n) => {
    const animes = indice(n.animes, true);
    const personagens = indice(n.personagens, false);
    return { animes, personagens, tudo: mistura(personagens, animes) };
  });
  nomes.catch(() => (nomes = null));
  return nomes;
}

/** `lista`: "animes", "personagens", ou "tudo" para personagens e animes juntos. `n` diz ao servidor qual carta a pessoa estava vendo. `embaixo` aparece enquanto a caixa está vazia. */
export function Palpite({ s, lista, n, pode = true, foco, convite, espera, embaixo }) {
  const [tudo, setTudo] = useState(null);
  const [txt, setTxt] = useState('');
  const [i, setI] = useState(0);
  const campo = useRef();
  const treme = () => campo.current?.form.animate([0, -7, 7, -7, 7, 0].map((x) => ({ translate: `${x}px 0` })), 260);
  useEffect(() => {
    let vivo = true;
    const abre = () => abreNomes().then((t) => vivo && setTudo(t[lista])).catch(() => vivo && setTimeout(abre, 2000));
    abre();
    return () => (vivo = false);
  }, [lista]);
  // Carta nova limpa a caixa e já deixa pronto para escrever.
  useEffect(() => {
    setTxt('');
    if (foco && pode && matchMedia('(hover:hover)').matches) campo.current?.focus();
  }, [n, pode]);
  useEffect(() => rede.ouvir('ev', (m) => m.e === 'errou' && m.quem === s.eu && treme()), []);
  const achou = useMemo(() => (tudo && txt.trim() ? procura(tudo, txt) : []), [tudo, txt]);
  const k = Math.min(i, achou.length - 1);
  const pagina = Math.floor(k / POR_VEZ) * POR_VEZ;
  const manda = (x) => {
    if (!pode) return;
    if (!x) return txt.trim() && (toca('clique'), treme());
    rede.manda({ t: 'palpite', [x.tipo ?? 'id']: x.id, n });
    setTxt('');
    setI(0);
    campo.current?.focus();
  };
  const tecla = (e) => {
    if (e.isComposing) return;
    const anda = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (anda && achou.length) e.preventDefault(), setI((k + anda + achou.length) % achou.length);
    else if (e.key === 'Enter') e.preventDefault(), manda(achou[k]);
    else if (e.key === 'Escape') setTxt('');
  };
  return html`<div class=${`palpite ${pode ? '' : 'parado'}`}>
    <div class="opcoes" id="opcoes" role="listbox" aria-label="Nomes parecidos">
      ${!txt.trim() ? embaixo : !achou.length ? html`<p class="telop">${tudo ? 'Não achei esse nome' : 'Abrindo a lista de nomes...'}</p>`
        : achou.slice(pagina, pagina + POR_VEZ).map((x, j) => html`<button key=${x.chave ?? x.id} id=${'op' + (x.chave ?? x.id)} class=${x.tipo === 'obra' ? 'obra' : ''} role="option" tabindex="-1" aria-selected=${pagina + j === k} title=${[x.nome, x.sub, x.por].filter(Boolean).join(' / ')} onPointerDown=${(e) => e.preventDefault()} onClick=${() => manda(x)}>
          <strong>${x.nome}</strong><small>${x.tipo === 'obra' && html`<b>Anime</b>`}${x.por || x.sub}</small></button>`)}
    </div>
    <form onSubmit=${(e) => (e.preventDefault(), manda(achou[k]))}>
      <input ref=${campo} value=${txt} disabled=${!pode} maxlength="80" autocomplete="off" autocapitalize="off" spellcheck=${false} enterkeyhint="send" placeholder=${pode ? convite : espera} aria-label=${convite} role="combobox" aria-expanded=${achou.length > 0} aria-controls="opcoes" aria-activedescendant=${achou.length ? 'op' + (achou[k].chave ?? achou[k].id) : undefined}
        onInput=${(e) => (setTxt(e.target.value), setI(0))} onKeyDown=${tecla} />
      ${achou.length > POR_VEZ && html`<span class="quantos">${k + 1} de ${achou.length}</span>`}
      <${Bt} cls="certo" disabled=${!pode || !achou.length} onPointerDown=${(e) => e.preventDefault()}>Responder<kbd>Enter</kbd><//>
    </form>
  </div>`;
}

/** Os últimos palpites errados, para todo mundo acompanhar (e rir). */
export const Chutes = ({ s, vazio, max = 3 }) => html`<ul class="chutes" aria-label="Palpites errados">
  ${s.vez.palpites.length ? s.vez.palpites.slice(-max).map((p) => html`<li key=${p.k}><${Retrato} s=${s} id=${p.quem} humor="erro" /><span>${p.txt}</span><i class="xis"><${Icone} n="erro" /></i></li>`) : vazio && html`<li class="vazio">${vazio}</li>`}
</ul>`;
