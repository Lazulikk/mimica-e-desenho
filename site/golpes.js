// O que acontece na tela quando alguém acerta ou erra: tremor, clarão, pontos voando até o placar.
import { anel, cacos, chuva, estoura } from './festa.js';
import { toca } from './sons.js';

const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mira = (el) => {
  const r = el?.getBoundingClientRect();
  return r && r.width && r.bottom > 0 && r.top < innerHeight && { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};

/** Sacode a mesa, não o que está fixo por cima dela. */
export function treme(forca = 8, ms = 320) {
  if (calmo) return;
  const el = document.querySelector('#app > .atelie, #app > main');
  const n = 9;
  el?.animate(Array.from({ length: n + 1 }, (_, i) => {
    const f = i === n ? 0 : forca * (1 - i / n);
    return { translate: `${(i % 2 ? -f : f).toFixed(1)}px ${((i % 3) - 1) * f * 0.6}px` };
  }), { duration: ms, easing: 'linear' });
}

/** Um clarão que cobre a tela e some: branco no acerto, vermelho nas bordas no erro. */
export function clarao(tipo, ms = 380) {
  if (calmo) return;
  const el = document.createElement('div');
  el.className = `clarao ${tipo}`;
  document.body.append(el);
  el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: 'ease-out' }).onfinish = () => el.remove();
}

/** "+2" sai da carta de reação de cada pessoa (ou do meio da tela, sem carta) e pousa na linha dela no ranking. */
export function voa(quem, pts, { y = 0.42, espera = 250 } = {}) {
  if (calmo || !pts) return;
  quem.forEach((id, i) => setTimeout(() => {
    const linha = document.querySelector(`.ranking [data-quem="${id}"]`);
    const alvo = mira(linha);
    if (!alvo) return;
    const el = document.createElement('b');
    el.className = 'voa telop';
    el.textContent = '+' + pts;
    document.body.append(el);
    const carta = mira(document.querySelector(`.reacao[data-quem="${id}"]`));
    const [x0, y0] = carta ? [carta.x, carta.y + innerHeight * 0.12] : [innerWidth / 2 + (i ? 70 : -70), innerHeight * y];
    const ponto = (x, y2, s) => `translate(${x}px,${y2}px) translate(-50%,-50%) scale(${s})`;
    el.animate([
      { transform: ponto(x0, y0, 0.3), opacity: 0 }, { transform: ponto(x0, y0 - 46, 1.35), opacity: 1, offset: 0.28 }, { transform: ponto(x0, y0 - 40, 1.2), opacity: 1, offset: 0.42 },
      { transform: ponto(alvo.x, alvo.y, 0.55), opacity: 1 },
    ], { duration: 1000, easing: 'cubic-bezier(.5,0,.3,1)' }).onfinish = () => {
      el.remove();
      toca('moeda');
      linha.animate([{ backgroundColor: '#ffd43b', scale: 1.1 }, { scale: 1 }], { duration: 420, easing: 'ease-out' });
      estoura({ x: alvo.x / innerWidth, y: alvo.y / innerHeight, cores: ['#ffd43b', '#fff'], n: 14, forca: 0.35, papel: 0 });
    };
  }, espera + i * 130));
}

/** Acerto. `perto` é quem está jogando: comemora sem tampar a carta nova. */
export function acertou({ cor, pts, perto, gabarito }) {
  toca(gabarito ? 'gabarito' : pts > 2 ? 'acerto3' : pts > 1 ? 'acerto2' : 'acerto');
  clarao('luz', perto ? 200 : 340);
  const cores = [cor, '#fff', '#ffe066'];
  if (perto) {
    estoura({ x: 0.08, y: 0.2, cores, n: 26, forca: 0.8 });
    estoura({ x: 0.92, y: 0.2, cores, n: 26, forca: 0.8 });
  } else {
    treme(5 + pts * 2, 260);
    anel({ x: 0.5, y: 0.45, cor: '#ffffff' });
    anel({ x: 0.5, y: 0.45, cor, atraso: 0.12 });
    estoura({ x: 0.5, y: 0.45, cores, n: 70 + pts * 20 });
  }
  if (gabarito) chuva({ cores: [...cores, '#6be5ff', '#ff6fa5'], n: 130 });
}

/** Erro. `meu`: quem errou sente mais. `leve`: para quem está desenhando, sem nada voando sobre a folha. */
export function errou({ meu, forte, leve, y = 0.24 }) {
  toca(forte ? 'erro' : 'errou');
  clarao('perigo', meu || forte ? 700 : 420);
  if (meu || forte) treme(forte ? 14 : 9, forte ? 420 : 300);
  if (!leve) cacos({ x: 0.5, y, cores: ['#d92347', '#ff8fa4', '#fff', '#17204d'], n: forte ? 46 : 22 });
}
