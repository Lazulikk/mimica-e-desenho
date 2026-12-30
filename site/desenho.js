// Quadro de desenho. O desenho é uma lista de traços: todo mundo desenha a mesma lista, na mesma ordem.
import { html, useEffect, useRef, useState } from './lib/preact.js';
import { Icone } from './pecas.js';

export const L = 1200;
export const A = 800;
const E = 4; // cada pixel do desenho cobre 4x4 da folha
const [LP, AP] = [L / E, A / E];
const FORMAS = ['linha', 'retangulo', 'elipse'];

export class Quadro {
  constructor(base, cima) {
    this.base = base.getContext('2d', { willReadFrequently: true });
    this.cima = cima.getContext('2d');
    this.telaCima = cima;
    this.tracos = [];
    this.refeitos = [];
    this.atual = null;
    this.limpaTudo();
  }
  limpaTudo() {
    this.base.globalAlpha = 1;
    this.base.fillStyle = '#ffffff';
    this.base.fillRect(0, 0, LP, AP);
    this.cima.clearRect(0, 0, LP, AP);
  }
  recebe(m) {
    if (m.a === 'tudo') {
      this.tracos = m.tracos;
      this.refeitos = [];
      this.redesenha();
    } else if (m.a === 'ini') this.ini(m);
    else if (m.a === 'mais') this.mais(m.k, m.p);
    else if (m.a === 'fim') this.fim();
    else if (m.a === 'desfaz') this.desfaz();
    else if (m.a === 'refaz') this.refaz();
  }
  ini(o) {
    this.fim();
    this.refeitos = [];
    o.p = [...(o.p ?? [])];
    this.tracos.push(o);
    if (o.f === 'limpar' || o.f === 'balde') return this.pinta(o);
    this.atual = o;
    this.telaCima.style.opacity = o.o / 100;
    this.trecho(o, 0);
  }
  mais(k, p) {
    const o = this.atual;
    if (!o || o.k !== k) return;
    if (FORMAS.includes(o.f)) {
      o.p = [o.p[0], o.p[1], ...p];
      this.cima.clearRect(0, 0, LP, AP);
      this.trecho(o, 0);
    } else {
      const de = o.p.length / 2;
      o.p.push(...p);
      this.trecho(o, de);
    }
  }
  fim() {
    const o = this.atual;
    if (!o) return;
    this.atual = null;
    this.ponta(o);
    this.assenta(o);
  }
  assenta(o) {
    this.base.globalAlpha = o.o / 100;
    this.base.drawImage(this.cima.canvas, 0, 0);
    this.base.globalAlpha = 1;
    this.cima.clearRect(0, 0, LP, AP);
  }
  desfaz() {
    this.fim();
    const o = this.tracos.pop();
    if (o) this.refeitos.push(o);
    this.redesenha();
  }
  refaz() {
    this.fim();
    const o = this.refeitos.pop();
    if (!o) return;
    this.tracos.push(o);
    this.pinta(o);
  }
  redesenha() {
    this.atual = null;
    this.limpaTudo();
    const ultimo = this.tracos.findLastIndex((o) => o.f === 'limpar');
    for (const o of this.tracos.slice(ultimo + 1)) this.pinta(o);
  }
  pinta(o) {
    if (o.f === 'limpar') return this.limpaTudo();
    if (o.f === 'balde') return this.balde(o);
    this.trecho(o, 0);
    this.ponta(o);
    this.assenta(o);
  }
  /** Pincel redondo em degraus, centrado num ponto da folha. */
  carimba(x, y, e) {
    const d = Math.max(1, Math.round(e / E));
    const r = d / 2;
    const [x0, y0] = [Math.round(x / E - r), Math.round(y / E - r)];
    for (let j = 0; j < d; j++) {
      const corte = Math.round(r - Math.sqrt(r * r - (j + 0.5 - r) ** 2));
      this.cima.fillRect(x0 + corte, y0 + j, d - corte * 2, 1);
    }
  }
  reta(x1, y1, x2, y2, e) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1)) / E));
    for (let i = 0; i <= n; i++) this.carimba(x1 + ((x2 - x1) * i) / n, y1 + ((y2 - y1) * i) / n, e);
  }
  trecho(o, de) {
    const c = this.cima;
    const p = o.p;
    c.fillStyle = o.f === 'borracha' ? '#ffffff' : o.c;
    if (FORMAS.includes(o.f)) {
      if (p.length < 4) return;
      const [x1, y1, x2, y2] = p;
      if (o.f === 'linha') return this.reta(x1, y1, x2, y2, o.e);
      const [xa, xb, ya, yb] = [Math.min(x1, x2), Math.max(x1, x2), Math.min(y1, y2), Math.max(y1, y2)];
      if (o.f === 'retangulo') {
        if (o.x) c.fillRect(Math.floor(xa / E), Math.floor(ya / E), Math.ceil((xb - xa) / E), Math.ceil((yb - ya) / E));
        this.reta(xa, ya, xb, ya, o.e);
        this.reta(xb, ya, xb, yb, o.e);
        this.reta(xb, yb, xa, yb, o.e);
        this.reta(xa, yb, xa, ya, o.e);
        return;
      }
      const [mx, my, rx, ry] = [(xa + xb) / 2, (ya + yb) / 2, (xb - xa) / 2, (yb - ya) / 2];
      if (o.x) {
        for (let y = Math.floor(ya / E); y <= yb / E; y++) {
          const k = 1 - (((y + 0.5) * E - my) / Math.max(1, ry)) ** 2;
          if (k <= 0) continue;
          const m = rx * Math.sqrt(k);
          c.fillRect(Math.floor((mx - m) / E), y, Math.ceil((2 * m) / E), 1);
        }
      }
      const n = Math.max(12, Math.ceil(((rx + ry) * Math.PI) / E));
      for (let i = 0; i < n; i++) this.carimba(mx + Math.cos(((i + 0.5) / n) * Math.PI * 2) * rx, my + Math.sin(((i + 0.5) / n) * Math.PI * 2) * ry, o.e);
      return;
    }
    const n = p.length / 2;
    if (de === 0) {
      this.carimba(p[0], p[1], o.e);
      de = 1;
    }
    // Curva pelo meio de cada par de pontos: o traço sai igual, ao vivo ou refeito.
    for (let i = de; i < n; i++) {
      const [ax, ay, bx, by] = [p[i * 2 - 2], p[i * 2 - 1], p[i * 2], p[i * 2 + 1]];
      const sx = i === 1 ? ax : (p[i * 2 - 4] + ax) / 2;
      const sy = i === 1 ? ay : (p[i * 2 - 3] + ay) / 2;
      const [fx, fy] = [(ax + bx) / 2, (ay + by) / 2];
      const k = Math.max(1, Math.ceil((Math.hypot(ax - sx, ay - sy) + Math.hypot(fx - ax, fy - ay)) / E));
      for (let j = 1; j <= k; j++) {
        const t = j / k;
        const u = 1 - t;
        this.carimba(u * u * sx + 2 * u * t * ax + t * t * fx, u * u * sy + 2 * u * t * ay + t * t * fy, o.e);
      }
    }
  }
  ponta(o) {
    const p = o.p;
    if (FORMAS.includes(o.f) || p.length < 4) return;
    const n = p.length;
    this.cima.fillStyle = o.f === 'borracha' ? '#ffffff' : o.c;
    this.reta((p[n - 4] + p[n - 2]) / 2, (p[n - 3] + p[n - 1]) / 2, p[n - 2], p[n - 1], o.e);
  }
  balde(o) {
    const x0 = Math.floor(o.p[0] / E);
    const y0 = Math.floor(o.p[1] / E);
    if (x0 < 0 || y0 < 0 || x0 >= LP || y0 >= AP) return;
    const img = this.base.getImageData(0, 0, LP, AP);
    const d = img.data;
    const i0 = (y0 * LP + x0) * 4;
    const [r, g, b] = [d[i0], d[i0 + 1], d[i0 + 2]];
    const n = parseInt(o.c.slice(1), 16);
    const al = o.o / 100;
    const [R, G, B] = [n >> 16, (n >> 8) & 255, n & 255];
    const igual = (i) => Math.abs(d[i * 4] - r) + Math.abs(d[i * 4 + 1] - g) + Math.abs(d[i * 4 + 2] - b) < 90;
    const visto = new Uint8Array(LP * AP);
    const pilha = [y0 * LP + x0];
    while (pilha.length) {
      const i = pilha.pop();
      if (visto[i]) continue;
      const y = (i / LP) | 0;
      const ini = y * LP;
      let a = i;
      let z = i;
      while (a > ini && !visto[a - 1] && igual(a - 1)) a--;
      while (z < ini + LP - 1 && !visto[z + 1] && igual(z + 1)) z++;
      let cima = false;
      let baixo = false;
      for (let k = a; k <= z; k++) {
        visto[k] = 1;
        if (y > 0) {
          const v = !visto[k - LP] && igual(k - LP);
          if (v && !cima) pilha.push(k - LP);
          cima = v;
        }
        if (y < AP - 1) {
          const v = !visto[k + LP] && igual(k + LP);
          if (v && !baixo) pilha.push(k + LP);
          baixo = v;
        }
      }
    }
    for (let i = 0; i < visto.length; i++) {
      if (!visto[i]) continue;
      const k = i * 4;
      d[k] += (R - d[k]) * al;
      d[k + 1] += (G - d[k + 1]) * al;
      d[k + 2] += (B - d[k + 2]) * al;
    }
    this.base.putImageData(img, 0, 0);
  }
  corEm(x, y) {
    const d = this.base.getImageData(Math.max(0, Math.min(LP - 1, Math.floor(x / E))), Math.max(0, Math.min(AP - 1, Math.floor(y / E))), 1, 1).data;
    return '#' + [d[0], d[1], d[2]].map((v) => v.toString(16).padStart(2, '0')).join('');
  }
}

/** Quadro de quem assiste. */
export function QuadroAoVivo({ rede }) {
  const base = useRef();
  const cima = useRef();
  useEffect(() => {
    const q = new Quadro(base.current, cima.current);
    const sai = rede.ouvir('desenho', (m) => q.recebe(m));
    rede.manda({ t: 'pedeDesenho' });
    return sai;
  }, []);
  return html`<div class="papel" role="img" aria-label="Desenho ao vivo">
    <canvas ref=${base} width=${LP} height=${AP}></canvas><canvas ref=${cima} width=${LP} height=${AP}></canvas>
  </div>`;
}

const CORES = [
  '#17204d', '#ffffff', '#8b8b99', '#5a3a22', '#e8231f', '#ff7a00', '#ffd60a', '#ffd2ad', '#a8752a', '#1fa84a',
  '#8be04e', '#12b5ea', '#1b2be0', '#8b3dff', '#ff2d78', '#ff9ec4',
];
const FERRAMENTAS = [
  ['pincel', 'Pincel', 'B', 'desenho'], ['borracha', 'Borracha', 'E', 'borracha'], ['balde', 'Balde de tinta', 'G', 'balde'], ['contagotas', 'Pegar cor do desenho', 'I', 'contagotas'],
  ['linha', 'Linha reta', 'L', 'linha'], ['retangulo', 'Retângulo', 'R', 'retangulo'], ['elipse', 'Círculo', 'O', 'elipse'],
];

/** Tela completa de quem está desenhando. */
export function Atelie({ rede, topo, palpites }) {
  const base = useRef();
  const cima = useRef();
  const mira = useRef();
  const q = useRef();
  const [f, setF] = useState('pincel');
  const [c, setC] = useState(CORES[0]);
  const [e, setE] = useState(12);
  const [o, setO] = useState(100);
  const [x, setX] = useState(false);
  const cfg = useRef();
  cfg.current = { f, c, e, o, x };
  const vivo = useRef({ k: 0, fila: [], ini: null });

  const manda = (m) => rede.manda({ t: 'd', ...m });
  const escoa = () => {
    const v = vivo.current;
    if (!v.fila.length) return;
    // Um traço rápido pode juntar muitos pontos: vai em partes de até 200 pontos.
    for (let i = 0; i < v.fila.length; i += 400) manda({ a: 'mais', k: v.k, p: v.fila.slice(i, i + 400) });
    v.fila = [];
  };
  const acao = {
    desfaz: () => (termina(), q.current.desfaz(), manda({ a: 'desfaz' })),
    refaz: () => (termina(), q.current.refaz(), manda({ a: 'refaz' })),
    limpa: () => {
      termina();
      const m = { a: 'ini', k: ++vivo.current.k, f: 'limpar', c: '#ffffff', e: 1, o: 100, p: [] };
      q.current.ini({ ...m });
      manda(m);
    },
  };
  const termina = () => {
    const v = vivo.current;
    if (!v.ini) return;
    escoa();
    v.ini = null;
    q.current.fim();
    manda({ a: 'fim', k: v.k });
  };

  useEffect(() => {
    q.current = new Quadro(base.current, cima.current);
    // Se a página recarregar no meio, o desenho volta do servidor.
    const sai = rede.ouvir('desenho', (m) => {
      if (m.a !== 'tudo') return;
      q.current.recebe(m);
      vivo.current.k = Math.max(0, ...m.tracos.map((t) => t.k));
    });
    rede.manda({ t: 'pedeDesenho' });
    const r = setInterval(escoa, 33);
    const tecla = (ev) => {
      if (ev.target.matches?.('input[type=text]')) return;
      const k = ev.key.toLowerCase();
      if ((ev.ctrlKey || ev.metaKey) && k === 'z') return ev.preventDefault(), ev.shiftKey ? acao.refaz() : acao.desfaz();
      if ((ev.ctrlKey || ev.metaKey) && k === 'y') return ev.preventDefault(), acao.refaz();
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const t = FERRAMENTAS.find((z) => z[2].toLowerCase() === k);
      if (t) setF(t[0]);
      if (k === '[') setE((v) => Math.max(4, v - 4));
      if (k === ']') setE((v) => Math.min(120, v + 4));
    };
    addEventListener('keydown', tecla);
    return () => (sai(), clearInterval(r), removeEventListener('keydown', tecla));
  }, []);

  const ponto = (ev) => {
    const r = cima.current.getBoundingClientRect();
    return [Math.round(((ev.clientX - r.left) / r.width) * L), Math.round(((ev.clientY - r.top) / r.height) * A)];
  };
  const desce = (ev) => {
    if (ev.button > 0 || vivo.current.ini) return;
    ev.preventDefault();
    const { f, c, e, o, x } = cfg.current;
    const [px, py] = ponto(ev);
    if (f === 'contagotas') return setC(q.current.corEm(px, py)), setF('pincel');
    ev.currentTarget.setPointerCapture(ev.pointerId);
    const v = vivo.current;
    const m = { a: 'ini', k: ++v.k, f, c, e, o: f === 'borracha' ? 100 : o, x: x ? 1 : 0, p: [px, py] };
    q.current.ini({ ...m });
    manda(m);
    if (f !== 'balde') Object.assign(v, { ini: [px, py], ult: [px, py], dedo: ev.pointerId, forma: FORMAS.includes(f) });
  };
  const move = (ev) => {
    const [mx, my] = ponto(ev);
    const s = mira.current;
    if (s) {
      s.style.left = (mx / L) * 100 + '%';
      s.style.top = (my / A) * 100 + '%';
    }
    const v = vivo.current;
    if (!v.ini || ev.pointerId !== v.dedo) return;
    if (v.forma) {
      let [px, py] = [mx, my];
      if (ev.shiftKey) {
        const dx = px - v.ini[0];
        const dy = py - v.ini[1];
        if (cfg.current.f === 'linha') {
          const ang = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
          const t = Math.hypot(dx, dy);
          [px, py] = [Math.round(v.ini[0] + Math.cos(ang) * t), Math.round(v.ini[1] + Math.sin(ang) * t)];
        } else {
          const t = Math.max(Math.abs(dx), Math.abs(dy));
          [px, py] = [v.ini[0] + Math.sign(dx || 1) * t, v.ini[1] + Math.sign(dy || 1) * t];
        }
      }
      q.current.mais(v.k, [px, py]);
      v.fila = [px, py];
      return;
    }
    const novos = [];
    const lista = ev.getCoalescedEvents?.() ?? [];
    for (const z of lista.length ? lista : [ev]) {
      const [px, py] = ponto(z);
      if (Math.hypot(px - v.ult[0], py - v.ult[1]) < 2.500) continue;
      v.ult = [px, py];
      novos.push(px, py);
    }
    if (!novos.length) return;
    q.current.mais(v.k, novos);
    v.fila.push(...novos);
  };
  const sobe = (ev) => ev.pointerId === vivo.current.dedo && termina();

  const temMira = f !== 'balde' && f !== 'contagotas';
  return html`<div class="atelie">
    <div class="atelie-topo">${topo}</div>
    <div class="ferramentas" role="toolbar" aria-label="Ferramentas de desenho">
      ${FERRAMENTAS.map(([id, nome, k, n]) => html`<button key=${id} class="fer" aria-pressed=${f === id} aria-label=${nome} title=${`${nome} (${k})`} onClick=${() => setF(id)}><${Icone} n=${n} /></button>`)}
      <span class="risco"></span>
      <button class="fer" aria-label="Desfazer" title="Desfazer (Ctrl+Z)" onClick=${acao.desfaz}><${Icone} n="volta" /></button>
      <button class="fer" aria-label="Refazer" title="Refazer (Ctrl+Y)" onClick=${acao.refaz}><${Icone} n="refaz" /></button>
      <button class="fer" aria-label="Apagar tudo" title="Apagar tudo (dá para desfazer)" onClick=${acao.limpa}><${Icone} n="lixo" /></button>
    </div>
    <div class="folha">
      <div class="papel" style=${{ cursor: temMira ? 'none' : 'crosshair' }}>
        <canvas ref=${base} width=${LP} height=${AP}></canvas>
        <canvas id="folha-desenho" ref=${cima} width=${LP} height=${AP} onPointerDown=${desce} onPointerMove=${move} onPointerUp=${sobe} onPointerCancel=${sobe} onContextMenu=${(ev) => ev.preventDefault()}></canvas>
        ${temMira && html`<i ref=${mira} class="mira" style=${{ width: (e / L) * 100 + '%', background: f === 'borracha' ? '#fff' : c, opacity: 0.55 }}></i>`}
      </div>
      <div class="atelie-palpites">${palpites}</div>
    </div>
    <div class="ajustes">
      <div class="paleta" role="group" aria-label="Cores">
        ${CORES.map((k) => html`<button key=${k} class="tinta" aria-pressed=${c === k} aria-label=${'Cor ' + k} style=${{ background: k }} onClick=${() => (setC(k), f === 'borracha' && setF('pincel'))}></button>`)}
        <label class="tinta livre" title="Escolher qualquer cor" style=${{ '--c': c }}><input id="cor-livre" type="color" value=${c} aria-label="Escolher qualquer cor" onInput=${(ev) => setC(ev.target.value)} /></label>
      </div>
      <label class="regua">Grossura <input id="grossura" type="range" min="4" max="120" step="4" value=${e} onInput=${(ev) => setE(+ev.target.value)} /><b>${e}</b></label>
      <label class="regua">Força <input id="forca" type="range" min="10" max="100" step="5" value=${o} onInput=${(ev) => setO(+ev.target.value)} /><b>${o}%</b></label>
      <label class="caixa"><input id="preenchida" type="checkbox" checked=${x} onChange=${(ev) => setX(ev.target.checked)} /> Forma cheia</label>
    </div>
  </div>`;
}
