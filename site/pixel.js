// Transforma qualquer imagem em pixel art de verdade: uma grade só, poucas cores e nenhuma borda borrada.
// As imagens do GPT imitam pixel, mas com quadradinhos tortos e de tamanhos diferentes. Aqui cada célula vira uma cor única.

/** Corte mediano: escolhe as `n` cores que melhor resumem a lista [r,g,b,r,g,b...]. */
function paleta(cores, n) {
  const unicas = new Map(cores.map((c) => [c.join(), c]));
  if (unicas.size <= n) return [...unicas.values()]; // já veio com poucas cores: não mexe nelas
  let caixas = [cores];
  while (caixas.length < n) {
    let alvo = -1;
    let maior = 0;
    let canal = 0;
    caixas.forEach((cx, i) => {
      if (cx.length < 2) return;
      for (let k = 0; k < 3; k++) {
        let [a, z] = [255, 0];
        for (const c of cx) (a = Math.min(a, c[k])), (z = Math.max(z, c[k]));
        const peso = (z - a) * Math.sqrt(cx.length);
        if (peso > maior) [maior, alvo, canal] = [peso, i, k];
      }
    });
    if (alvo < 0) break;
    const cx = caixas[alvo].sort((a, b) => a[canal] - b[canal]);
    const meio = cx.length >> 1;
    caixas.splice(alvo, 1, cx.slice(0, meio), cx.slice(meio));
  }
  return caixas.map((cx) => [0, 1, 2].map((k) => Math.round(cx.reduce((s, c) => s + c[k], 0) / cx.length)));
}

/** Devolve um canvas com `larg` pixels de largura. */
export function pixeliza(img, larg, cores = 48) {
  const [W, H] = [img.width, img.height];
  const l = Math.min(larg, W);
  const a = Math.round((l * H) / W);
  const f = document.createElement('canvas');
  [f.width, f.height] = [W, H];
  const fc = f.getContext('2d', { willReadFrequently: true });
  fc.drawImage(img, 0, 0);
  const d = fc.getImageData(0, 0, W, H).data;
  const cel = new Array(l * a).fill(null);
  for (let y = 0; y < a; y++) {
    for (let x = 0; x < l; x++) {
      // A cor mais comum dentro da célula vence: o contorno continua escuro em vez de virar cinza.
      const baldes = new Map();
      const exatas = new Map();
      let vazio = 0;
      let total = 0;
      const [x1, y1] = [Math.max(Math.floor((x * W) / l) + 1, Math.floor(((x + 1) * W) / l)), Math.max(Math.floor((y * H) / a) + 1, Math.floor(((y + 1) * H) / a))];
      for (let v = Math.floor((y * H) / a); v < y1; v++) {
        for (let u = Math.floor((x * W) / l); u < x1; u++) {
          const i = (v * W + u) * 4;
          total++;
          if (d[i + 3] < 128) {
            vazio++;
            continue;
          }
          const k = ((d[i] >> 5) << 6) | ((d[i + 1] >> 5) << 3) | (d[i + 2] >> 5);
          const b = baldes.get(k) ?? [0, 0, 0, 0];
          (b[0] += d[i]), (b[1] += d[i + 1]), (b[2] += d[i + 2]), b[3]++;
          baldes.set(k, b);
          const e = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
          exatas.set(e, (exatas.get(e) ?? 0) + 1);
        }
      }
      if (vazio * 2 > total) continue;
      // Imagem que já veio em pixel limpo: a cor que é maioria entra sem mistura.
      const [e, n] = [...exatas].reduce((x, y) => (y[1] > x[1] ? y : x));
      if (n * 2 > total) {
        cel[y * l + x] = [e >> 16, (e >> 8) & 255, e & 255];
        continue;
      }
      let m = null;
      for (const b of baldes.values()) if (!m || b[3] > m[3]) m = b;
      cel[y * l + x] = [m[0] / m[3], m[1] / m[3], m[2] / m[3]];
    }
  }
  const pal = paleta(cel.filter(Boolean), cores);
  const t = document.createElement('canvas');
  [t.width, t.height] = [l, a];
  const tc = t.getContext('2d');
  const s = tc.createImageData(l, a);
  cel.forEach((c, i) => {
    if (!c) return;
    let m = pal[0];
    let menor = Infinity;
    for (const p of pal) {
      const e = (p[0] - c[0]) ** 2 * 0.3 + (p[1] - c[1]) ** 2 * 0.59 + (p[2] - c[2]) ** 2 * 0.11;
      if (e < menor) [menor, m] = [e, p];
    }
    s.data.set([...m, 255], i * 4);
  });
  tc.putImageData(s, 0, 0);
  return t;
}

/** Desenho em baixa resolução com cantos secos, devolvido como endereço de imagem. */
export function sprite(l, a, pinta) {
  const t = document.createElement('canvas');
  [t.width, t.height] = [l, a];
  const c = t.getContext('2d');
  pinta(c);
  const s = c.getImageData(0, 0, l, a);
  for (let i = 3; i < s.data.length; i += 4) s.data[i] = s.data[i] > 127 ? 255 : 0;
  c.putImageData(s, 0, 0);
  return t.toDataURL();
}
