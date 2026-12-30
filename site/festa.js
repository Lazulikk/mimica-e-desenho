// Faíscas e papel picado em pixel por cima de tudo. Só gasta quadro enquanto tem partícula viva.
const tela = document.getElementById('festa');
const c = tela.getContext('2d');
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
let k = 4;
let vivos = [];
let rodando = false;
let ult = 0;
let passo = 0;
function quadro(t) {
  requestAnimationFrame(vivos.length ? quadro : fecha);
  if (t - ult < 30) return;
  const dt = Math.min(0.06, (t - ult) / 1000);
  ult = t;
  passo++;
  c.clearRect(0, 0, tela.width, tela.height);
  vivos = vivos.filter((p) => (p.vida -= dt * p.gasta) > 0);
  for (const p of vivos) {
    if (p.anel) {
      // Onda de choque: um círculo de quadradinhos que cresce e afina.
      if (p.vida > 1) continue;
      const t = 1 - p.vida;
      const raio = (p.r * (1 - (1 - t) ** 3)) / k;
      const g = Math.max(1, Math.round(5 * p.vida));
      c.fillStyle = p.cor;
      const passos = Math.min(220, Math.ceil(raio * 2.4));
      for (let i = 0; i < passos; i++) {
        const a = (i / passos) * Math.PI * 2;
        c.fillRect(Math.round(p.x / k + Math.cos(a) * raio), Math.round(p.y / k + Math.sin(a) * raio), g, g);
      }
      continue;
    }
    p.vx *= 1 - dt * p.freio;
    p.vy = p.vy * (1 - dt * p.freio) + p.g * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.a += p.va * dt;
    if (p.vida < 0.3 && (passo + p.pisca) % 3 === 0) continue; // some piscando, como sprite
    const [x, y] = [Math.round(p.x / k), Math.round(p.y / k)];
    c.fillStyle = p.cor;
    if (p.caco) {
      c.fillRect(x, y, p.r, Math.max(1, Math.round(p.r * Math.abs(Math.cos(p.a)))));
    } else if (p.papel) {
      const h = Math.max(1, Math.round(Math.abs(Math.sin(p.a * 2.3)) * p.r));
      c.fillRect(x, y - (h >> 1), p.r, h);
    } else {
      // Estrela de quatro pontas, encolhendo de um em um pixel.
      const r = Math.ceil(p.r * Math.min(1, p.vida * 1.6));
      const m = r >> 1;
      c.fillRect(x - r, y, r * 2 + 1, 1);
      c.fillRect(x, y - r, 1, r * 2 + 1);
      if (m) c.fillRect(x - (m >> 1), y - (m >> 1), (m >> 1) * 2 + 1, (m >> 1) * 2 + 1);
    }
  }
}
function fecha() {
  if (vivos.length) return requestAnimationFrame(quadro);
  rodando = false;
  c.clearRect(0, 0, tela.width, tela.height);
}
function prepara() {
  if (rodando) return;
  k = innerWidth > 780 ? 4 : 3;
  [tela.width, tela.height] = [Math.ceil(innerWidth / k), Math.ceil(innerHeight / k)];
}
function comeca() {
  if (rodando) return;
  rodando = true;
  ult = performance.now();
  requestAnimationFrame(quadro);
}
/** Onda de choque a partir de um ponto (0 a 1 da tela). */
export function anel({ x = 0.5, y = 0.5, cor = '#fff', raio = 0.46, atraso = 0 } = {}) {
  if (calmo) return;
  prepara();
  vivos.push({ anel: true, x: x * innerWidth, y: y * innerHeight, r: raio * Math.max(innerWidth, innerHeight), cor, vida: 1 + atraso * 2, gasta: 2 });
  comeca();
}
/** Papel picado caindo da borda de cima, na largura toda. */
export function chuva({ cores = ['#ffd43b', '#fff'], n = 100 } = {}) {
  if (calmo) return;
  prepara();
  for (let i = 0; i < n; i++) {
    vivos.push({ x: Math.random() * innerWidth, y: -Math.random() * innerHeight * 0.7, vx: (Math.random() - 0.5) * 90, vy: 120, a: Math.random() * 6, va: (Math.random() - 0.5) * 9, pisca: i % 3, r: 2 + Math.floor(Math.random() * 3), cor: cores[i % cores.length], papel: true, vida: 1, gasta: 0.34, g: 420, freio: 1.3 });
  }
  comeca();
}
/** Lascas que se soltam e despencam. */
export function cacos({ x = 0.5, y = 0.3, cores = ['#d92347', '#fff'], n = 24 } = {}) {
  if (calmo) return;
  prepara();
  for (let i = 0; i < n; i++) {
    vivos.push({ x: x * innerWidth + (Math.random() - 0.5) * 260, y: y * innerHeight, vx: (Math.random() - 0.5) * 620, vy: -120 - Math.random() * 320, a: Math.random() * 6, va: (Math.random() - 0.5) * 16, pisca: i % 3, r: 2 + Math.floor(Math.random() * 5), cor: cores[i % cores.length], caco: true, vida: 1, gasta: 0.95, g: 1700, freio: 0.5 });
  }
  comeca();
}
/** Estoura estrelas e papel picado a partir de um ponto (0 a 1 da tela). */
export function estoura({ x = 0.5, y = 0.5, cores = ['#fff', '#ffd43b'], n = 70, forca = 1, papel = 0.4 } = {}) {
  if (calmo) return;
  prepara();
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = (220 + Math.random() * 780) * forca;
    const p = Math.random() < papel;
    vivos.push({
      x: x * innerWidth, y: y * innerHeight, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 160 * forca, a, va: (Math.random() - 0.5) * 12, pisca: i % 3,
      r: p ? 2 + Math.floor(Math.random() * 3) : 1 + Math.floor(Math.random() * 5), cor: cores[i % cores.length], papel: p, vida: 1, gasta: p ? 0.55 : 1.1, g: p ? 620 : 120, freio: 2.4,
    });
  }
  comeca();
}
