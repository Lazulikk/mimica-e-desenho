// Só efeitos curtos de programa de auditório. Nada de música.
let ctx = null;
let mudo = false;
try {
  mudo = localStorage.getItem('mudo') === '1';
} catch {}
addEventListener('pointerdown', () => {
  try {
    ctx ??= new AudioContext();
    ctx.resume();
  } catch {}
}, true);

export const estaMudo = () => mudo;
export function alternaMudo() {
  mudo = !mudo;
  try {
    localStorage.setItem('mudo', mudo ? '1' : '0');
  } catch {}
  return mudo;
}
function nota(f, ini, dur, { tipo = 'square', vol = 0.06, ate = f } = {}) {
  const t = ctx.currentTime + ini;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = tipo;
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(ate, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}
function chiado(ini, dur, vol = 0.1, freq = 2500) {
  const t = ctx.currentTime + ini;
  const b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
  const s = ctx.createBufferSource();
  const f = ctx.createBiquadFilter();
  const g = ctx.createGain();
  f.type = 'bandpass';
  f.frequency.value = freq;
  g.gain.value = vol;
  s.buffer = b;
  s.connect(f).connect(g).connect(ctx.destination);
  s.start(t);
}
const SONS = {
  entrou: () => (nota(520, 0, 0.07), nota(780, 0.07, 0.1)),
  comeco: () => [392, 523, 659, 784].forEach((f, i) => nota(f, i * 0.09, 0.16)),
  abre: () => nota(300, 0, 0.16, { ate: 900 }),
  liberou: () => nota(880, 0, 0.12),
  apertou: () => (nota(1320, 0, 0.09, { vol: 0.09 }), nota(1320, 0.12, 0.2, { vol: 0.09 })),
  valendo: () => (nota(660, 0, 0.1), nota(660, 0.16, 0.1), nota(990, 0.32, 0.26)),
  sorteado: () => (chiado(0, 0.5, 0.16, 5000), nota(784, 0, 0.12), nota(1046, 0.1, 0.3)),
  acerto: () => [784, 1046, 1318].forEach((f, i) => nota(f, i * 0.08, 0.28, { tipo: 'triangle', vol: 0.14 })),
  acerto2: () => ([784, 1046, 1318, 1568].forEach((f, i) => nota(f, i * 0.07, 0.28, { tipo: 'triangle', vol: 0.14 })), chiado(0, 0.25, 0.1, 6000)),
  acerto3: () => ([784, 1046, 1318, 1568, 2093].forEach((f, i) => nota(f, i * 0.065, 0.32, { tipo: 'triangle', vol: 0.14 })), nota(392, 0, 0.5, { vol: 0.05 }), chiado(0, 0.4, 0.14, 6000)),
  gabarito: () => ([523, 659, 784, 1046, 784, 1046, 1318, 1568, 2093].forEach((f, i) => nota(f, i * 0.075, 0.3, { tipo: 'triangle', vol: 0.14 })), chiado(0.5, 0.7, 0.16, 6500)),
  moeda: () => (nota(988, 0, 0.06, { vol: 0.05 }), nota(1319, 0.06, 0.2, { vol: 0.05 })),
  escolhido: () => (chiado(0, 0.22, 0.24, 2200), nota(523, 0, 0.08), nota(784, 0.07, 0.08), nota(1046, 0.14, 0.3)),
  erro: () => (nota(170, 0, 0.55, { tipo: 'sawtooth', vol: 0.1, ate: 120 }), nota(176, 0, 0.55, { tipo: 'sawtooth', vol: 0.08, ate: 126 })),
  graca: () => (chiado(0, 0.12, 0.3, 300), chiado(0.16, 0.12, 0.3, 240), chiado(0.36, 0.5, 0.22, 6000)),
  errou: () => (nota(233, 0, 0.1, { vol: 0.07 }), nota(156, 0.1, 0.24, { tipo: 'sawtooth', vol: 0.07, ate: 110 }), chiado(0, 0.1, 0.14, 500)),
  tempo: () => [0, 0.14, 0.28].forEach((t) => nota(440, t, 0.1)),
  votos: () => nota(500, 0, 0.12, { ate: 700 }),
  bankai: () => (nota(90, 0, 0.9, { tipo: 'sawtooth', vol: 0.12, ate: 620 }), chiado(0.7, 0.7, 0.25, 1200)),
  fim: () => [523, 523, 523, 698, 880, 1046].forEach((f, i) => nota(f, i * 0.12, 0.24, { tipo: 'triangle', vol: 0.14 })),
  carta: () => (chiado(0, 0.13, 0.22, 3200), nota(240, 0, 0.09, { tipo: 'triangle', vol: 0.05, ate: 420 })),
  corte: () => (chiado(0, 0.32, 0.26, 1800), nota(180, 0.02, 0.3, { tipo: 'sawtooth', vol: 0.06, ate: 760 })),
  tique: () => nota(1250, 0, 0.05, { tipo: 'triangle', vol: 0.09 }),
  sim: () => (nota(660, 0, 0.09), nota(990, 0.09, 0.22)),
  nao: () => (nota(330, 0, 0.12), nota(220, 0.12, 0.28)),
  clique: () => nota(1700, 0, 0.025, { vol: 0.05 }),
  // reações: risadinha e murro na mesa, soco e suspiro, brisa e silêncio, brilho e chorinho, estalo e gagueira, cabelo e bronca, acorde e rachadura
  'r-minps-acerto': () => [1046, 1318, 1046, 1318, 1568].forEach((f, i) => nota(f, i * 0.07, 0.1, { tipo: 'triangle', vol: 0.12 })),
  'r-minps-erro': () => (chiado(0.16, 0.16, 0.7, 170), chiado(0.16, 0.3, 0.3, 1600), nota(430, 0.14, 0.75, { tipo: 'sawtooth', vol: 0.12, ate: 150 }), nota(447, 0.14, 0.75, { tipo: 'square', vol: 0.05, ate: 163 })),
  'r-bolo-acerto': () => (chiado(0, 0.09, 0.8, 240), nota(170, 0, 0.18, { tipo: 'sine', vol: 0.4, ate: 52 }), nota(294, 0.3, 0.22, { tipo: 'triangle', vol: 0.1 })),
  'r-bolo-erro': () => (chiado(0.35, 0.8, 0.12, 900), nota(233, 0.35, 0.6, { tipo: 'triangle', vol: 0.09, ate: 146 })),
  'r-ryusukr-acerto': () => (chiado(0, 1.1, 0.05, 1200), nota(523, 0.05, 0.7, { tipo: 'sine', vol: 0.12 }), nota(784, 0.3, 0.9, { tipo: 'sine', vol: 0.1 })),
  'r-ryusukr-erro': () => (chiado(0, 1.2, 0.09, 420), nota(74, 0, 1.2, { tipo: 'sine', vol: 0.3, ate: 58 })),
  'r-g4ston-acerto': () => [1568, 2093, 2637, 3136, 2637, 3136].forEach((f, i) => nota(f, i * 0.06, 0.18, { tipo: 'triangle', vol: 0.08 })),
  'r-g4ston-erro': () => [0, 0.26, 0.52].forEach((t, i) => nota(880 - i * 60, t, 0.22, { tipo: 'triangle', vol: 0.11, ate: 600 - i * 50 })),
  'r-shin-acerto': () => (nota(1760, 0.1, 0.6, { tipo: 'triangle', vol: 0.12 }), nota(2637, 0.1, 0.4, { tipo: 'sine', vol: 0.07 })),
  'r-shin-erro': () => [620, 520, 640, 500, 660, 480].forEach((f, i) => nota(f, i * 0.075, 0.06, { vol: 0.055 })),
  'r-zero-acerto': () => (chiado(0, 0.3, 0.3, 3000), [784, 988, 1175, 1568].forEach((f, i) => nota(f, 0.08 + i * 0.06, 0.2, { vol: 0.05 }))),
  'r-zero-erro': () => (nota(330, 0, 0.12, { tipo: 'sawtooth', vol: 0.09, ate: 250 }), nota(330, 0.17, 0.3, { tipo: 'sawtooth', vol: 0.1, ate: 190 }), chiado(0.17, 0.2, 0.22, 700)),
  'r-adailton-acerto': () => [392, 494, 587, 784].forEach((f, i) => nota(f, i * 0.05, 0.9, { tipo: 'triangle', vol: 0.09 })),
  'r-adailton-erro': () => (nota(116, 0, 0.7, { tipo: 'sawtooth', vol: 0.08, ate: 82 }), chiado(0.5, 0.1, 0.5, 4200), nota(1500, 0.5, 0.12, { vol: 0.05, ate: 700 })),
};
export function toca(nome) {
  if (mudo || !ctx || ctx.state !== 'running') return;
  if (document.hidden && sessionStorage.getItem('teste')) return; // várias abas de teste: só a que está na frente toca
  SONS[nome]?.();
}
