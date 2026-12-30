// O humor de cada pessoa agora: quem acabou de acertar ou errar troca de cara em todo lugar onde o rosto aparece.
import { useEffect, useState } from './lib/preact.js';

const agora = new Map(); // id -> { tipo: 'acerto' | 'erro', k, saindo }
const relogios = new Map();
const ouvem = new Set();
let k = 0;
function poe(id, h) {
  h ? agora.set(id, h) : agora.delete(id);
  ouvem.forEach((f) => f(id));
}
/** Uma ou mais pessoas ficam com a cara de `tipo` por um tempo e depois voltam ao normal. */
export function reage(ids, tipo, ms = 3200) {
  for (const id of [ids].flat()) {
    clearTimeout(relogios.get(id));
    poe(id, { tipo, k: ++k });
    relogios.set(id, setTimeout(() => {
      poe(id, { ...agora.get(id), saindo: true });
      relogios.set(id, setTimeout(() => poe(id, null), 220));
    }, ms));
  }
}
export function useHumor(id) {
  const [, bate] = useState(0);
  useEffect(() => {
    if (!id) return;
    const f = (x) => x === id && bate((n) => n + 1);
    ouvem.add(f);
    return () => ouvem.delete(f);
  }, [id]);
  return id ? agora.get(id) : undefined;
}
