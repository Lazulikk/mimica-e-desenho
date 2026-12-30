// O céu do jogo: nuvens de anime, fios de poste e partículas. Cada bloco da partida é uma hora do dia.
// É desenhado pequeno, com paleta curta e pontilhado, e só depois ampliado: pixel art de verdade, não um filtro.
const HORAS = {
  manha: { ceu: ['#0f62d6', '#3f9bf3', '#a9e0ff'], luz: '#ffffff', meio: '#dff1ff', sombra: '#9cc8f2', morro: ['#5fb0c9', '#2f7f93'], poste: '#1d4f73', astro: [0.6, 0.11, '#fffbe0', 1], estrelas: 0, part: 'petala' },
  tarde: { ceu: ['#2f7bd0', '#ffc46b', '#ffe9ad'], luz: '#fff6dc', meio: '#ffd99a', sombra: '#e79a5c', morro: ['#d58a52', '#9c5638'], poste: '#5f3226', astro: [0.2, 0.42, '#fff3b8', 1.3], estrelas: 0, part: 'poeira' },
  crepusculo: { ceu: ['#33227d', '#d4488d', '#ffad73'], luz: '#ffc9b0', meio: '#ef7f9f', sombra: '#8d469c', morro: ['#7a3a86', '#3f2264'], poste: '#24123f', astro: [0.5, 0.74, '#ffd9a0', 1.5], estrelas: 0.35, part: 'vaga' },
  noite: { ceu: ['#070d33', '#16287a', '#4c62cf'], luz: '#8fa3f0', meio: '#5468c4', sombra: '#2c3a8c', morro: ['#1d2a70', '#0f1646'], poste: '#070b28', astro: [0.78, 0.2, '#f4f6ff', 0.8], estrelas: 1, part: 'cadente' },
  misterio: { ceu: ['#1a0838', '#4a1a86', '#a24ad0'], luz: '#c79bf5', meio: '#8a55cc', sombra: '#4b2791', morro: ['#371a70', '#1e0d47'], poste: '#0f0628', astro: [0.86, 0.13, '#fbeaff', 0.9], estrelas: 0.8, part: 'duvida' },
  lua: { ceu: ['#16040f', '#5c0f27', '#c23a3c'], luz: '#e88a7a', meio: '#a83a48', sombra: '#54142a', morro: ['#42101f', '#230812'], poste: '#120409', astro: [0.8, 0.2, '#ff6a4d', 1.7], estrelas: 0.5, part: 'olhos' },
  final: { ceu: ['#0b0b34', '#3a1f7a', '#b14b9c'], luz: '#b79bf0', meio: '#7b58c4', sombra: '#472d8a', morro: ['#38206f', '#1c1046'], poste: '#0e0828', astro: [0.5, -0.3, '#ffffff', 0.1], estrelas: 0.9, part: 'fogos' },
};
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mistura = (a, b, t) => {
  const [x, y] = [hex(a), hex(b)];
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join()})`;
};
const lerp = (a, b, t) => a + (b - a) * t;
function dado(semente) {
  let s = semente;
  return () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)), ((s ^= s >>> 16) >>> 0) / 4294967296);
}

/** Uma nuvem recortada em três tons chapados, como em cel. */
function nuvem(semente, h) {
  const r = dado(semente);
  const [L, A] = [560, 300];
  const bolas = [];
  const topo = 0.35 + r() * 0.2;
  for (let i = 0; i < 46; i++) {
    const x = 0.1 + r() * 0.8;
    const centro = Math.exp(-(((x - topo) / 0.24) ** 2));
    const alto = 0.16 + centro * 0.6;
    bolas.push([x * L, A * 0.9 - r() * alto * A * 0.86, 20 + r() * 26 + centro * 26]);
  }
  bolas.sort((a, b) => a[1] - b[1]);
  const c = document.createElement('canvas');
  [c.width, c.height] = [L, A];
  const g = c.getContext('2d');
  const pinta = (cor, dx, dy, k) => {
    g.fillStyle = cor;
    for (const [x, y, z] of bolas) {
      g.beginPath();
      g.arc(x + z * dx, y + z * dy, z * k, 0, 7);
      g.fill();
    }
  };
  pinta(h.sombra, 0, 0, 1);
  g.globalCompositeOperation = 'source-atop';
  pinta(h.meio, 0.12, -0.2, 0.86);
  pinta(h.luz, 0.2, -0.36, 0.7);
  g.globalCompositeOperation = 'destination-out';
  const f = g.createLinearGradient(0, A * 0.6, 0, A * 0.96);
  f.addColorStop(0, 'rgba(0,0,0,0)');
  f.addColorStop(1, 'rgba(0,0,0,1)');
  g.fillStyle = f;
  g.fillRect(0, 0, L, A);
  return c;
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v - 7.5) * 1.35);
const lim = (v) => (v < 0 ? 0 : v > 255 ? 31 : v >> 3);
// Interrogações de fliperama que sobem devagar no céu do sim ou não.
const DUVIDA = ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'].flatMap((l, y) => [...l].flatMap((p, x) => (p === '#' ? [[x, y]] : [])));
// Um par de olhos de fera, aberto e quase fechado. O direito é o esquerdo espelhado.
const OLHO = [['#......', '###....', '##.##..', '.#.####', '..####.'], ['#......', '.##....', '...##..', '.....##']].map((g) => g.flatMap((l, y) => [...l].flatMap((p, x) => (p === '#' ? [[x, y], [17 - x, y]] : []))));
const PARTES = { olhos: ['#ffe066', '#ff8f6b'], duvida: ['#e2b8ff', '#ffd43b'], petala: ['#ffc7dc', '#ff9cc0'], poeira: ['#fff6cf'], vaga: ['#ffe27a'], cadente: ['#ffffff'], fogos: ['#ff5f7e', '#ffd166', '#6be5ff', '#b78bff', '#7dffa8'] };
/** Para cada cor possível, qual é a mais próxima na paleta da hora. */
function tabela(de, pa, t, parte) {
  const lista = [];
  const poe = (x, y) => lista.push(mistura(x, y, t).match(/\d+/g).map(Number));
  for (let i = 0; i < 3; i++) poe(de.ceu[i], pa.ceu[i]);
  for (const n of ['luz', 'meio', 'sombra']) poe(de[n], pa[n]);
  poe(de.astro[2], pa.astro[2]);
  const meio = (a, b, f) => lista.push(a.map((v, i) => Math.round(v + (b[i] - v) * f)));
  for (const f of [0.33, 0.66]) meio(lista[0], lista[1], f), meio(lista[1], lista[2], f);
  if (parte === 'tudo') {
    poe(de.poste, pa.poste);
    for (let i = 0; i < 2; i++) poe(de.morro[i], pa.morro[i]);
    for (const h of PARTES[pa.part]) lista.push(hex(h));
  }
  if (pa.estrelas) lista.push([255, 255, 255]);
  const cor = new Uint8Array(32768);
  for (let i = 0; i < 32768; i++) {
    const [r, g, b] = [((i >> 10) & 31) * 8.2, ((i >> 5) & 31) * 8.2, (i & 31) * 8.2];
    let menor = Infinity;
    for (let k = 0; k < lista.length; k++) {
      const p = lista[k];
      const e = (p[0] - r) ** 2 * 0.3 + (p[1] - g) ** 2 * 0.55 + (p[2] - b) ** 2 * 0.15;
      if (e < menor) (menor = e), (cor[i] = k);
    }
  }
  return { cor, r: lista.map((p) => p[0]), g: lista.map((p) => p[1]), b: lista.map((p) => p[2]) };
}

export class Ceu {
  constructor(tela) {
    this.t = tela;
    this.c = tela.getContext('2d', { willReadFrequently: true });
    this.hora = this.antes = 'manha';
    this.passo = 1;
    this.arte = false; // com imagem do GPT atrás, aqui ficam só as partículas
    this.mx = this.px = 0;
    this.parado = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.sprites = {};
    const r = dado(77);
    this.nuvens = Array.from({ length: 9 }, (_, i) => {
      const z = i < 4 ? 0.35 : i < 7 ? 0.62 : 1;
      return { s: i % 4, x: r(), y: (i < 4 ? 0.62 : i < 7 ? 0.46 : 0.2) + r() * 0.16 - 0.08, z, k: 0.45 + z * 0.95 + r() * 0.3 };
    });
    this.estrelas = Array.from({ length: 150 }, () => [r(), r() ** 1.4 * 0.75, r() * 1.4 + 0.4, r() * 7]);
    this.part = [];
    addEventListener('resize', () => this.mede());
    addEventListener('pointermove', (e) => (this.mx = e.clientX / innerWidth - 0.5), { passive: true });
    this.mede();
    let ult = 0;
    const anda = (agora) => {
      requestAnimationFrame(anda);
      if (document.hidden || this.dorme || agora - ult < 66) return;
      const dt = Math.min(0.1, (agora - ult) / 1000);
      ult = agora;
      if (!this.parado || this.passo < 1) this.quadro(dt, agora / 1000);
    };
    this.quadro(0, 0);
    requestAnimationFrame(anda);
  }
  mede() {
    this.k = innerWidth > 780 ? 4 : 3; // tamanho do pixel na tela
    [this.t.width, this.t.height] = [Math.ceil(innerWidth / this.k), Math.ceil(innerHeight / this.k)];
    [this.L, this.A] = [this.t.width * this.k, this.t.height * this.k];
    this.c.setTransform(1 / this.k, 0, 0, 1 / this.k, 0, 0);
    this.lut = null;
    this.quadro(0, performance.now() / 1000);
  }
  muda(hora) {
    if (hora === this.hora) return;
    this.antes = this.hora;
    this.hora = hora;
    this.passo = 0;
    this.part = [];
  }
  sprite(hora, i) {
    return ((this.sprites[hora] ??= [])[i] ??= nuvem(1234 + i * 97, HORAS[hora]));
  }
  quadro(dt, seg) {
    const { c, L, A } = this;
    if (!c || !L) return;
    this.passo = this.parado ? 1 : Math.min(1, this.passo + dt / 2.6);
    const t = this.passo * this.passo * (3 - 2 * this.passo);
    const [de, pa] = [HORAS[this.antes], HORAS[this.hora]];
    this.px += (this.mx - this.px) * Math.min(1, dt * 4);
    c.clearRect(0, 0, L, A);
    if (!this.arte) {
      const g = c.createLinearGradient(0, 0, 0, A);
      [0, 0.52, 0.95].forEach((p, i) => g.addColorStop(p, mistura(de.ceu[i], pa.ceu[i], t)));
      c.fillStyle = g;
      c.fillRect(0, 0, L, A);
      const est = lerp(de.estrelas, pa.estrelas, t);
      if (est > 0.02) {
        c.fillStyle = '#fff';
        for (const [x, y, z, f] of this.estrelas) {
          c.globalAlpha = est * (0.55 + 0.45 * Math.sin(seg * 1.6 + f));
          c.fillRect(Math.floor((x * L) / this.k) * this.k, Math.floor((y * A) / this.k) * this.k, this.k * (z > 1.6 ? 2 : 1), this.k);
        }
        c.globalAlpha = 1;
      }
      const [ax, ay, ar] = [lerp(de.astro[0], pa.astro[0], t) * L, lerp(de.astro[1], pa.astro[1], t) * A, lerp(de.astro[3], pa.astro[3], t) * Math.min(L, A) * 0.07];
      const cor = mistura(de.astro[2], pa.astro[2], t);
      const brilho = c.createRadialGradient(ax, ay, 0, ax, ay, ar * 6);
      brilho.addColorStop(0, cor.replace('rgb', 'rgba').replace(')', ',.75)'));
      brilho.addColorStop(1, cor.replace('rgb', 'rgba').replace(')', ',0)'));
      c.fillStyle = brilho;
      c.fillRect(0, 0, L, A);
      c.fillStyle = cor;
      c.beginPath();
      c.arc(ax, ay, ar, 0, 7);
      c.fill();
      const base = Math.max(L, 900) / 1300;
      for (const n of this.nuvens) {
        n.x -= dt * 0.0045 * n.z;
        const [w, h] = [560 * n.k * base, 300 * n.k * base];
        const faixa = L + w * 2;
        const x = ((((n.x * faixa) % faixa) + faixa) % faixa) - w - this.px * 46 * n.z;
        const y = n.y * A - h * 0.5;
        if (t < 1) c.drawImage(this.sprite(this.antes, n.s), x, y, w, h);
        c.globalAlpha = t;
        c.drawImage(this.sprite(this.hora, n.s), x, y, w, h);
        c.globalAlpha = 1;
      }
      this.seca(de, pa, t, 'ceu');
      this.chao(de, pa, t);
    }
    this.particulas(dt, seg);
    this.seca(de, pa, t, 'tudo');
  }
  /** Reduz à paleta da hora. O céu ganha pontilhado 4x4 nas passagens de cor; o resto fica chapado. */
  seca(de, pa, t, parte) {
    const { c } = this;
    const [l, a] = [this.t.width, this.t.height];
    const img = c.getImageData(0, 0, l, a);
    const d = img.data;
    if (this.arte) {
      for (let i = 3; i < d.length; i += 4) d[i] = d[i] > 90 ? 255 : 0;
      return c.putImageData(img, 0, 0);
    }
    const marca = t < 1 ? null : this.hora;
    this.lut ??= {};
    if (!marca || this.lut[parte]?.de !== marca) this.lut[parte] = Object.assign(tabela(de, pa, t, parte), { de: marca });
    const { cor, r, g, b } = this.lut[parte];
    const ponto = parte === 'ceu' ? 1 : 0;
    for (let y = 0, i = 0; y < a; y++) {
      for (let x = 0; x < l; x++, i += 4) {
        const m = BAYER[(y & 3) * 4 + (x & 3)] * ponto;
        const k = cor[(lim(d[i] + m) << 10) | (lim(d[i + 1] + m) << 5) | lim(d[i + 2] + m)];
        d[i] = r[k];
        d[i + 1] = g[k];
        d[i + 2] = b[k];
        d[i + 3] = 255;
      }
    }
    c.putImageData(img, 0, 0);
  }
  chao(de, pa, t) {
    const { c, L, A } = this;
    [[0.13, 0.05, 0.0021, 18], [0.075, 0.035, 0.0037, 40]].forEach(([alt, var_, f, par], i) => {
      c.fillStyle = mistura(de.morro[i], pa.morro[i], t);
      c.beginPath();
      c.moveTo(0, A);
      for (let x = 0; x <= L + 20; x += 20) {
        const u = x + this.px * par + i * 900;
        c.lineTo(x, A - A * (alt + var_ * Math.sin(u * f) + var_ * 0.5 * Math.sin(u * f * 2.7 + 1)));
      }
      c.lineTo(L, A);
      c.fill();
    });
    // Postes e fios: o fundo de todo anime de cidade pequena.
    c.strokeStyle = c.fillStyle = mistura(de.poste, pa.poste, t);
    const dist = Math.max(300, L / 3.4);
    const desl = -this.px * 70;
    const topo = (i) => A * (0.7 + (i % 2) * 0.03);
    c.lineCap = 'round';
    for (let i = -1; i < 5; i++) {
      const x = i * dist + dist * 0.4 + desl;
      const y = topo(i + 2);
      c.lineWidth = 8;
      c.beginPath();
      c.moveTo(x, y - 26);
      c.lineTo(x, A);
      c.stroke();
      c.lineWidth = 4;
      for (const [dy, w] of [[0, 34], [18, 24]]) {
        c.beginPath();
        c.moveTo(x - w, y + dy);
        c.lineTo(x + w, y + dy);
        c.stroke();
      }
      c.fillRect(x + 8, y + 30, 13, 22);
      c.lineWidth = this.k * 1.3;
      const y2 = topo(i + 3);
      for (const [dx, dy] of [[-32, 0], [32, 0], [-22, 18], [22, 18]]) {
        c.beginPath();
        c.moveTo(x + dx, y + dy);
        c.quadraticCurveTo(x + dx + dist / 2, Math.max(y, y2) + dy + 46, x + dx + dist, y2 + dy);
        c.stroke();
      }
    }
  }
  particulas(dt, seg) {
    if (this.parado) return;
    const { c, L, A, part } = this;
    const tipo = HORAS[this.hora].part;
    const cheio = Math.round(Math.min(34, L / 34));
    if (tipo === 'petala' && part.length < cheio) part.push({ x: Math.random() * L * 1.2, y: -20 - Math.random() * A, v: 26 + Math.random() * 34, r: 7 + Math.random() * 7, f: Math.random() * 7 });
    if ((tipo === 'poeira' || tipo === 'vaga') && part.length < cheio) part.push({ x: Math.random() * L, y: Math.random() * A, v: 5 + Math.random() * 12, r: 2 + Math.random() * 3, f: Math.random() * 7 });
    if (tipo === 'duvida' && part.length < cheio / 2) part.push({ x: Math.random() * L, y: Math.random() * A, v: 9 + Math.random() * 16, f: Math.random() * 7, cor: PARTES.duvida[part.length % 4 ? 0 : 1], r: part.length % 3 ? 1 : 2 });
    if (tipo === 'olhos' && part.length < Math.max(3, cheio / 5) && Math.random() < dt * 1.2) part.push({ x: L * (Math.random() < 0.5 ? Math.random() * 0.2 : 0.8 + Math.random() * 0.18), y: A * (0.12 + Math.random() * 0.8), vida: 0, dura: 3 + Math.random() * 5, pisca: 1.4 + Math.random() * 2, cor: PARTES.olhos[Math.random() < 0.75 ? 0 : 1], r: Math.random() < 0.7 ? 1 : 2 });
    if (tipo === 'cadente' && Math.random() < dt * 0.22) part.push({ x: L * (0.2 + Math.random() * 0.8), y: A * Math.random() * 0.3, vida: 1 });
    if (tipo === 'fogos' && part.length < 420 && Math.random() < dt * 1.5) {
      const [x, y, cor] = [L * (0.08 + Math.random() * 0.84), A * (0.1 + Math.random() * 0.34), ['#ff5f7e', '#ffd166', '#6be5ff', '#b78bff', '#7dffa8'][Math.floor(Math.random() * 5)]];
      for (let i = 0; i < 64; i++) {
        const a = (i / 64) * Math.PI * 2;
        const v = (i % 2 ? 210 : 130) * (0.9 + Math.random() * 0.2);
        part.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vida: 1, cor });
      }
    }
    for (let i = part.length - 1; i >= 0; i--) {
      const p = part[i];
      if (tipo === 'petala') {
        p.y += p.v * dt;
        p.x -= (p.v * 0.7 + Math.sin(seg + p.f) * 18) * dt;
        c.save();
        c.translate(p.x, p.y);
        c.rotate(seg * 0.9 + p.f);
        c.scale(1, 0.35 + 0.6 * Math.abs(Math.sin(seg * 1.3 + p.f)));
        c.fillStyle = '#ffc7dc';
        c.beginPath();
        c.moveTo(0, -p.r);
        c.quadraticCurveTo(p.r * 1.1, -p.r * 0.2, 0, p.r);
        c.quadraticCurveTo(-p.r * 1.1, -p.r * 0.2, 0, -p.r);
        c.fill();
        c.restore();
        if (p.y > A + 20) Object.assign(p, { x: Math.random() * L * 1.2, y: -20 });
      } else if (tipo === 'poeira' || tipo === 'vaga') {
        p.y -= p.v * dt;
        p.x += Math.sin(seg * 0.7 + p.f) * 9 * dt;
        if (p.y < -10) p.y = A + 10;
        c.globalAlpha = 0.45 + 0.55 * Math.abs(Math.sin(seg * 1.1 + p.f));
        c.fillStyle = tipo === 'vaga' ? '#ffe27a' : '#fff6cf';
        c.beginPath();
        c.arc(p.x, p.y, p.r, 0, 7);
        c.fill();
        c.globalAlpha *= 0.25;
        c.beginPath();
        c.arc(p.x, p.y, p.r * 3.4, 0, 7);
        c.fill();
        c.globalAlpha = 1;
      } else if (tipo === 'duvida') {
        p.y -= p.v * dt;
        if (p.y < -60) Object.assign(p, { y: A + 20, x: Math.random() * L });
        const z = this.k * p.r;
        const [x, y] = [p.x + Math.sin(seg * 0.6 + p.f) * 14, p.y].map((n) => Math.round(n / this.k) * this.k);
        c.fillStyle = p.cor;
        for (const [i, j] of DUVIDA) c.fillRect(x + i * z, y + j * z, z, z);
      } else if (tipo === 'olhos') {
        p.vida += dt;
        const z = this.k * p.r;
        const [x, y] = [p.x, p.y].map((n) => Math.round(n / this.k) * this.k);
        const quase = p.vida < 0.14 || p.vida > p.dura - 0.14 || p.vida % p.pisca > p.pisca - 0.16;
        c.fillStyle = p.cor;
        for (const [ox, oy] of OLHO[quase ? 1 : 0]) c.fillRect(x + ox * z, y + oy * z, z, z);
        if (p.vida > p.dura) part.splice(i, 1);
      } else if (tipo === 'cadente') {
        p.x -= 760 * dt;
        p.y += 330 * dt;
        p.vida -= dt * 1.3;
        const g = c.createLinearGradient(p.x, p.y, p.x + 170, p.y - 74);
        g.addColorStop(0, `rgba(255,255,255,${Math.max(0, p.vida)})`);
        g.addColorStop(1, 'rgba(160,190,255,0)');
        c.strokeStyle = g;
        c.lineWidth = this.k * 1.2;
        c.beginPath();
        c.moveTo(p.x, p.y);
        c.lineTo(p.x + 170, p.y - 74);
        c.stroke();
        if (p.vida <= 0) part.splice(i, 1);
      } else {
        p.vx *= 1 - dt * 1.7;
        p.vy = p.vy * (1 - dt * 1.7) + 46 * dt;
        const [ax, ay] = [p.x, p.y];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vida -= dt * 0.62;
        c.globalAlpha = Math.max(0, p.vida);
        c.strokeStyle = p.cor;
        c.lineWidth = this.k * 1.1;
        c.beginPath();
        c.moveTo(ax - p.vx * 0.035, ay - p.vy * 0.035);
        c.lineTo(p.x, p.y);
        c.stroke();
        c.globalAlpha = 1;
        if (p.vida <= 0) part.splice(i, 1);
      }
    }
  }
}
