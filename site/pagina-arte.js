// Página do anfitrião: copia os prompts do GPT e encaixa cada imagem no lugar.
import { html, useEffect, useState } from './lib/preact.js';
import { Icone } from './pecas.js';
import { pixeliza } from './pixel.js';

/** Peça em pixel entra na grade certa (PNG). Carta só diminui para o tamanho dela (WebP) e continua lisa. */
async function prepara(arq, { w, grade }) {
  const img = await createImageBitmap(arq);
  if (grade) return new Promise((ok) => pixeliza(img, grade).toBlob(ok, 'image/png'));
  const k = Math.min(1, w / img.width);
  const c = document.createElement('canvas');
  [c.width, c.height] = [Math.round(img.width * k), Math.round(img.height * k)];
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return new Promise((ok) => c.toBlob(ok, 'image/webp', 0.88));
}
export function PaginaArte({ chave }) {
  const [d, setD] = useState(null);
  const [erro, setErro] = useState('');
  const [copiou, setCopiou] = useState(null);
  const [sobre, setSobre] = useState(null);
  const carrega = async () => {
    const r = await fetch('/api/arte', { headers: { 'X-Chave': chave ?? '' } });
    const j = await r.json();
    r.ok ? setD(j) : setErro('Abra esta página pelo ícone de imagem no painel do anfitrião.');
  };
  useEffect(() => void carrega().catch(() => setErro('O jogo está fechado. Abra o JOGAR.bat e recarregue.')), []);
  const copia = async (id, txt) => {
    try {
      await navigator.clipboard.writeText(txt);
      setCopiou(id);
      setTimeout(() => setCopiou(null), 1600);
    } catch {
      prompt('Copie daqui:', txt);
    }
  };
  const envia = async (p, arq) => {
    setSobre(null);
    if (!arq?.type.startsWith('image/')) return setErro('Solte um arquivo de imagem (PNG, JPG ou WebP).');
    try {
      const img = await prepara(arq, p);
      const r = await fetch('/api/arte/' + p.id, { method: 'POST', headers: { 'X-Chave': chave, 'Content-Type': img.type }, body: img });
      if (!r.ok) throw new Error((await r.json()).erro);
      setErro('');
      await carrega();
    } catch (e) {
      setErro('Não deu para guardar a imagem: ' + e.message);
    }
  };
  if (!d) return html`<p class="carregando telop">${erro || 'Abrindo as peças...'}</p>`;
  const prontas = d.pecas.filter((p) => p.url).length;
  return html`<main class="galeria">
    <header class="placa"><div><h1>Imagens do GPT</h1><p>Copie o pedido completo e cole no ChatGPT. Ele faz uma imagem por vez. Quando ela ficar pronta, arraste para o lugar com o mesmo nome: o site acerta os pixels e ela entra no jogo na hora. As cartas ficam lisas.</p></div>
      <button class="bt forte" onClick=${() => copia('tudo', d.completo)}><span><${Icone} n="copia" />${copiou === 'tudo' ? 'Copiado' : 'Copiar o pedido completo'}</span></button>
      <p class="conta">${prontas} de ${d.pecas.length} prontas</p></header>
    ${erro && html`<p class="faixa-aviso" role="alert">${erro}</p>`}
    ${[...new Set(d.pecas.map((p) => p.grupo))].map((g) => html`<section key=${g}><h2 class="telop">${g}</h2><div class="pecas">
      ${d.pecas.filter((p) => p.grupo === g).map((p) => html`<article key=${p.id} class=${`peca placa ${sobre === p.id ? 'sobre' : ''}`}>
        <label class=${'lugar' + (p.grade ? ' pixel' : '')} style=${{ aspectRatio: `${p.w}/${p.h}` }} onDragOver=${(e) => (e.preventDefault(), setSobre(p.id))} onDragLeave=${() => setSobre(null)} onDrop=${(e) => (e.preventDefault(), envia(p, e.dataTransfer.files[0]))}>
          ${p.url ? html`<img src=${p.url} alt=${p.nome} />` : html`<span><${Icone} n="imagem" />Solte a imagem aqui</span>`}
          <input type="file" accept="image/png,image/jpeg,image/webp" aria-label=${`Escolher imagem para ${p.nome}`} onChange=${(e) => (envia(p, e.target.files[0]), (e.target.value = ''))} />
        </label>
        <h3>${p.nome}</h3><p>${p.onde}</p><p><code>${p.id}</code>, ${p.w} x ${p.h}</p>
        ${p.prompt ? html`<button class="bt" onClick=${() => copia(p.id, `${p.estilo ?? d.estilo}\n\n${p.prompt}`)}><span><${Icone} n="copia" />${copiou === p.id ? 'Copiado' : 'Copiar só este'}</span></button>` : html`<p class="nota">Falta escolher a personagem.</p>`}
      </article>`)}</div></section>`)}
  </main>`;
}
