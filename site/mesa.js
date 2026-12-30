// Mesa do anfitrião: uma gaveta para mudar qualquer coisa da partida sem sair do jogo. Abre com o botão do topo ou a tecla M.
import { html, useEffect, useMemo, useRef, useState } from './lib/preact.js';
import { Bt, deDupla, GRUPO, Icone, LETRAS, nomeDe, Retrato, TIPO } from './pecas.js';
import { chave, rede } from './rede.js';

export const minutos = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const manda = (t, m = {}) => rede.manda({ t, ...m });
const RESP = { sim: 'Sim', nao: 'Não' };

/** Número com − e +, que também aceita digitar o valor exato. */
function Numero({ nome, v, muda, min = 0, max = 9999, passo = 1, mostra }) {
  const [txt, setTxt] = useState(null);
  const poe = (n) => Number.isFinite(n) && muda(Math.min(max, Math.max(min, Math.round(n))));
  const fecha = () => {
    if (txt !== null && txt.trim() !== '' && Number(txt) !== v) poe(Number(txt));
    setTxt(null);
  };
  return html`<span class="numero"><button aria-label=${`Diminuir: ${nome}`} onClick=${() => poe(v - passo)}>−</button>
    <input inputmode="numeric" aria-label=${nome} value=${txt ?? (mostra ? mostra(v) : v)} onFocus=${(e) => (setTxt(String(v)), requestAnimationFrame(() => e.target.select()))} onInput=${(e) => setTxt(e.target.value)} onBlur=${fecha} onKeyDown=${(e) => e.key === 'Enter' && e.currentTarget.blur()} />
    <button aria-label=${`Aumentar: ${nome}`} onClick=${() => poe(v + passo)}>+</button></span>`;
}
const Linha = ({ nome, children }) => html`<div class="linha"><span>${nome}</span>${children}</div>`;
const Escolhe = ({ s, nome, ids, v, vazio, muda }) => html`<select aria-label=${nome} value=${v ?? ''} onChange=${(e) => muda(e.target.value || null)}>
  ${vazio && html`<option value="">${vazio}</option>`}${ids.map((id) => html`<option key=${id} value=${id}>${nomeDe(s, id)}</option>`)}</select>`;
const Mini = ({ n, nome, ...p }) => html`<button class="mini" aria-label=${nome} title=${nome} ...${p}><${Icone} n=${n} /></button>`;
/** Ação sem volta fácil pede um segundo clique. */
function Certeza({ faz, children }) {
  const [certo, setCerto] = useState(false);
  useEffect(() => {
    if (!certo) return;
    const t = setTimeout(() => setCerto(false), 3500);
    return () => clearTimeout(t);
  }, [certo]);
  return html`<${Bt} cls=${certo ? 'errado' : ''} onClick=${() => (certo ? (setCerto(false), faz()) : setCerto(true))}>${certo ? 'Clique de novo para confirmar' : children}<//>`;
}

// ---------- busca de carta ----------
let acervo = null;
const limpo = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function Busca({ s, tipo, quem, fecha, escolhe }) {
  const [tudo, setTudo] = useState(null);
  const [q, setQ] = useState('');
  const campo = useRef();
  useEffect(() => {
    campo.current?.focus();
    acervo ??= fetch('/api/acervo', { headers: { 'X-Chave': chave } }).then((r) => (r.ok ? r.json() : Promise.reject()));
    acervo.then(setTudo).catch(() => ((acervo = null), setTudo({ erro: true })));
  }, []);
  const lista = useMemo(() => {
    const l = tudo?.[tipo === 'simnao' ? 'personagens' : 'cartas'] ?? [];
    const alvo = limpo(q).trim();
    const viu = (c) => quem.filter((id) => c.viram.includes(id)).length;
    return l.filter((c) => !alvo || limpo(`${c.titulo} ${c.romaji}`).includes(alvo)).sort((a, b) => viu(b) - viu(a) || a.titulo.localeCompare(b.titulo)).slice(0, 40);
  }, [tudo, q]);
  return html`<div class="busca"><div class="linha"><input ref=${campo} placeholder=${tipo === 'simnao' ? 'Personagem ou anime' : 'Nome do anime'} aria-label="Buscar" value=${q} onInput=${(e) => setQ(e.target.value)} /><${Mini} n="erro" nome="Fechar a busca" onClick=${fecha} /></div>
    ${tudo?.erro ? html`<p>Não consegui abrir as cartas. Feche a busca e tente de novo.</p>` : !tudo ? html`<p>Abrindo as cartas...</p>` : !lista.length ? html`<p>Nada com esse nome.</p>` : html`<ul>${lista.map((c) => html`<li key=${c.id}><button onClick=${() => (escolhe(c.id), fecha())}><img src=${c.capa} alt="" loading="lazy" /><span><strong>${c.titulo}</strong><small>${tipo === 'simnao' ? c.romaji : ''}</small></span>
      <small>${quem.length > 2 ? `${quem.filter((id) => c.viram.includes(id)).length} de ${quem.length} viram` : quem.every((id) => c.viram.includes(id)) ? (quem.length > 1 ? 'os dois viram' : 'viu') : quem.length > 1 ? (quem.some((id) => c.viram.includes(id)) ? 'só um viu' : 'nenhum viu') : 'não viu'}</small></button></li>`)}</ul>`}
  </div>`;
}

// ---------- abas ----------
function CartaLinha({ s, c, aberta, pos, abreBusca }) {
  const v = s.vez;
  return html`<li class=${aberta ? 'aberta-linha' : ''}><img src=${c.capa} alt="" /><span><strong>${c.titulo}</strong><small>${aberta ? 'Na mesa agora' : v.jogo === 'simnao' ? c.romaji : v.escolhe ? (c.ordem ? `${c.ordem}º desenho` : 'Não escolhida') : `Vale ${c.pts}`}</small></span>
    ${v.escolhe ? html`<${Mini} n=${c.ordem ? 'volta' : 'certo'} nome=${c.ordem ? 'Tirar da escolha' : 'Escolher para desenhar'} disabled=${!c.ordem && v.escolhe.ja >= v.escolhe.n} onClick=${() => manda('pegar', { id: c.id })} />` : pos > 0 && v.jogo !== 'simnao' && html`<${Mini} n="sobe" nome="Sair primeiro" onClick=${() => manda('naFrente', { id: c.id })} />`}
    <${Mini} n="troca" nome="Trocar por outra sorteada" onClick=${() => manda('trocarCarta', { id: c.id })} /><${Mini} n="lupa" nome="Trocar por uma que eu escolher" onClick=${() => abreBusca((por) => manda('trocarCarta', { id: c.id, por }))} />
    ${!aberta && v.jogo !== 'simnao' && html`<${Mini} n="erro" nome="Tirar da mão" onClick=${() => manda('tirarCarta', { id: c.id })} />`}</li>`;
}

function Dupla({ s, abreBusca }) {
  const v = s.vez;
  const todos = s.perfis.jogadores.map((j) => j.id);
  const seg = Math.ceil(v.resta / 1000);
  return html`
    <h3>Quem joga</h3>
    <${Linha} nome="No centro"><${Escolhe} s=${s} nome="No centro" ids=${todos} v=${v.quem} muda=${(quem) => manda('centro', { quem })} /><//>
    <${Linha} nome="Adivinha"><${Escolhe} s=${s} nome="Adivinha" ids=${todos.filter((id) => id !== v.quem)} v=${v.dupla} muda=${(dupla) => manda('centro', { quem: v.quem, dupla })} /><//>
    ${s.fase === 'vez' && html`<h3>Tempo</h3>
      <div class="grade-bt">${[-30, -10, 10, 30].map((d) => html`<${Bt} key=${d} onClick=${() => manda('tempo', { d })}>${d > 0 ? '+' : '−'}${Math.abs(d)}s<//>`)}</div>
      <${Linha} nome="Deixar com (segundos)"><${Numero} nome="Segundos" v=${seg} passo=${5} max=${900} muda=${(para) => manda('tempo', { para })} /><//>
      <h3>Cartas</h3>
      ${v.carta && html`<${Linha} nome="A carta aberta vale"><${Numero} nome="Valor da carta" v=${v.vale} max=${20} muda=${(n) => manda('valer', { v: n })} /><//>`}
      <ul class="cartas-lista">${v.carta && html`<${CartaLinha} key=${v.carta.id} s=${s} c=${v.carta} aberta=${true} abreBusca=${abreBusca} />`}${v.mao.map((c, i) => html`<${CartaLinha} key=${c.id} s=${s} c=${c} pos=${i} abreBusca=${abreBusca} />`)}</ul>
      <div class="grade-bt"><${Bt} n="mais" onClick=${() => manda('maisCarta')}>Mais uma carta<//><${Bt} n="lupa" onClick=${() => abreBusca((id) => manda('maisCarta', { id }))}>Pôr uma que eu escolher<//></div>`}
    ${v.usadas.length > 0 && html`<h3>Já saíram</h3><ul class="cartas-lista">${v.usadas.map((u, i) => html`<li key=${i}><img src=${u.capa} alt="" /><span><strong>${u.titulo}</strong></span>
      <button class=${`chave ${u.r}`} onClick=${() => manda('corrigir', { i, r: u.r === 'acerto' ? 'pulo' : 'acerto' })} title="Clique para mudar">${u.r === 'acerto' ? 'Acertou' : 'Errou'}</button>
      ${u.r === 'acerto' && html`<${Numero} nome=${`Pontos de ${u.titulo}`} v=${u.pts} max=${20} muda=${(pts) => manda('corrigir', { i, pts })} />`}</li>`)}</ul>`}`;
}

function Solo({ s, abreBusca }) {
  const v = s.vez;
  const todos = s.perfis.jogadores.map((j) => j.id);
  const aberto = ['pergunta', 'resposta'].includes(v.estado);
  return html`
    ${s.fase === 'vez' && html`<h3>Quem joga</h3><${Linha} nome="No centro"><${Escolhe} s=${s} nome="No centro" ids=${todos} v=${v.quem} muda=${(quem) => manda('centro', { quem })} /><//>
      <p class="nota">Trocar quem está no centro começa a rodada de novo.</p>`}
    ${aberto && html`<${Linha} nome="Vez de perguntar"><${Escolhe} s=${s} nome="Vez de perguntar" ids=${v.roda} v=${v.da} muda=${(id) => manda('vezDe', { id })} /><//>`}
    ${v.carta && html`<h3>Quem descobriu</h3>
      ${v.roda.map((id) => html`<div class="linha" key=${id}><${Retrato} s=${s} id=${id} /><span>${nomeDe(s, id)}</span><select aria-label=${`${nomeDe(s, id)} descobriu?`} value=${v.acertos.indexOf(id) < 0 ? 0 : v.acertos[0] === id ? 1 : 2} onChange=${(e) => manda('marcaAcerto', { quem: id, lugar: Number(e.target.value) })}>
        <option value="0">Não</option><option value="1">Primeiro, +${v.premio}</option><option value="2">Depois, +${v.resto}</option></select></div>`)}
      <p class="nota">Os pontos se acertam sozinhos, também os de quem está no centro.</p>`}
    ${s.fase === 'vez' && html`<h3>${v.carta ? 'Personagem' : 'Personagens'}</h3><ul class="cartas-lista">${(v.carta ? [v.carta] : v.mao).map((c) => html`<${CartaLinha} key=${c.id} s=${s} c=${c} aberta=${!!v.carta} abreBusca=${abreBusca} />`)}</ul>`}
    ${v.perguntas.length > 0 && html`<h3>Perguntas</h3><ol class="cartas-lista">${v.perguntas.map((p, i) => html`<li key=${i}><${Retrato} s=${s} id=${p.quem} /><input aria-label=${`Pergunta ${i + 1}`} placeholder=${`${nomeDe(s, p.quem)} perguntou`} value=${p.txt} disabled=${!aberto} onChange=${(e) => manda('corrigePergunta', { i, txt: e.target.value })} />
      <button class=${`chave ${p.r}`} disabled=${!aberto} title="Clique para mudar" onClick=${() => manda('corrigePergunta', { i, r: p.r === 'sim' ? 'nao' : 'sim' })}>${RESP[p.r]}</button>${aberto && html`<${Mini} n="erro" nome="Apagar esta pergunta" onClick=${() => manda('corrigePergunta', { i, tira: true })} />`}</li>`)}</ol>`}`;
}

function DoImpostor({ s, abreBusca }) {
  const v = s.vez;
  const antes = ['pronto', 'fala', 'voto'].includes(v.estado);
  return html`
    ${antes && html`<h3>Rodada</h3>
      <${Linha} nome="Impostor"><${Escolhe} s=${s} nome="Impostor" ids=${v.roda} v=${v.impostor} muda=${(quem) => manda('trocarImpostor', { quem })} /><//>
      <ul class="cartas-lista"><${CartaLinha} s=${s} c=${v.carta} aberta=${true} abreBusca=${abreBusca} /></ul>
      ${v.estado !== 'pronto' && html`<p class="nota">Trocar o impostor ou o anime recomeça a rodada, porque alguém já viu a carta.</p>`}`}
    ${v.estado === 'fala' && html`<${Linha} nome="Vez de falar"><${Escolhe} s=${s} nome="Vez de falar" ids=${v.roda} v=${v.da} muda=${(id) => manda('vezDe', { id })} /><//>`}
    ${['voto', 'chute', 'fim'].includes(v.estado) && (v.aberto || antes) && html`<h3>Votos</h3>
      ${v.roda.map((id) => html`<div class="linha" key=${id}><${Retrato} s=${s} id=${id} /><span>${nomeDe(s, id)}</span><${Escolhe} s=${s} nome=${`Voto de ${nomeDe(s, id)}`} ids=${v.roda.filter((x) => x !== id)} v=${v.votos[id]} vazio="Não votou" muda=${(em) => manda('votar', { quem: id, em })} /></div>`)}
      ${v.aberto && v.pego && v.premios.chute > 0 && html`<${Linha} nome="Último chute"><select aria-label="Último chute" value=${v.chute ? (v.chute.certo ? 's' : 'n') : ''} onChange=${(e) => manda('marcaChute', { certo: { s: true, n: false }[e.target.value] ?? null })}>
        <option value="">Sem resposta</option><option value="s">Acertou, +${v.premios.chute}</option><option value="n">Errou</option></select><//>`}
      ${v.aberto && html`<p class="nota">Os pontos se acertam sozinhos.</p>`}`}
    ${v.palavras.length > 0 && html`<h3>Palavras</h3><ol class="cartas-lista">${v.palavras.map((p, i) => html`<li key=${i}><${Retrato} s=${s} id=${p.quem} /><input aria-label=${`Palavra de ${nomeDe(s, p.quem)}`} placeholder=${`${nomeDe(s, p.quem)} falou`} value=${p.txt} disabled=${!antes} onChange=${(e) => manda('corrigePalavra', { i, txt: e.target.value })} />
      ${antes && html`<${Mini} n="erro" nome="Apagar: a pessoa fala de novo" onClick=${() => manda('corrigePalavra', { i, tira: true })} />`}</li>`)}</ol>`}`;
}

function Agora({ s, abreBusca }) {
  if (s.fase === 'lobby') return html`<p>A partida ainda não começou. Mude a ordem dos jogos em Roteiro e os tempos em Regras.</p>`;
  if (s.fase === 'final') return html`<p>A partida terminou. Dá para corrigir os pontos em Pontos ou voltar para qualquer jogo em Roteiro.</p>`;
  if (!s.vez) return html`<p>${s.grupos ? 'As duplas deste bloco estão em Pontos: clique em duas pessoas para trocá-las de grupo.' : s.tipo === 'impostor' ? 'Quando a rodada começar, dá para mudar aqui o impostor, o anime, as palavras e os votos.' : 'Quando a rodada começar, dá para mudar aqui quem vai ao centro, o personagem e as perguntas.'}</p>`;
  return html`<${{ simnao: Solo, impostor: DoImpostor }[s.vez.jogo] ?? Dupla} s=${s} abreBusca=${abreBusca} />`;
}

function Pontos({ s }) {
  const [pego, setPego] = useState(null);
  const grupoDe = (id) => s.grupos.findIndex((g) => g.quem.includes(id));
  const pega = (id) => {
    if (!pego || grupoDe(pego) === grupoDe(id)) return setPego(pego === id ? null : id);
    manda('trocarLugar', { a: pego, b: id });
    setPego(null);
  };
  return html`<h3>Pontos de cada um</h3>
    ${s.ranking.map((r) => html`<div class="linha" key=${r.id}><${Retrato} s=${s} id=${r.id} /><span>${nomeDe(s, r.id)}</span><${Numero} nome=${`Pontos de ${nomeDe(s, r.id)}`} v=${r.total} muda=${(v) => manda('pontuar', { id: r.id, v })} /></div>`)}
    ${s.grupos && s.fase !== 'final' && html`<h3>Grupos deste bloco</h3>
      <p class="nota">${pego ? `Agora clique em quem troca de lugar com ${nomeDe(s, pego)}.` : 'Clique em duas pessoas para trocá-las de grupo.'}</p>
      ${s.grupos.map((g, n) => html`<div key=${n} class=${`linha grupo-linha ${GRUPO[n]}`}><b>${g.letra}</b><span>${g.quem.map((id) => html`<button key=${id} class="nome" aria-pressed=${pego === id} onClick=${() => pega(id)}>${nomeDe(s, id)}</button>`)}</span><${Numero} nome=${`Pontos do grupo ${g.letra}`} v=${g.pts} muda=${(v) => manda('placarGrupo', { n, v })} /></div>`)}`}`;
}

function Roteiro({ s }) {
  const lobby = !s.plano;
  const l = s.plano ?? s.cfg.roteiro.map((tipo) => ({ tipo }));
  const livre = lobby ? 0 : s.bloco + 1;
  const aqui = (b, p, g) => b === s.bloco && p === s.partida && g === s.grupo && ['vez', 'resumo'].includes(s.fase);
  const passou = (b, p, g) => s.fase === 'final' || b < s.bloco || (b === s.bloco && (p < s.partida || (p === s.partida && g < s.grupo)));
  return html`<h3>Ordem dos jogos</h3>
    <ol class="blocos">${l.map((b, i) => html`<li key=${i} class=${!lobby && i === s.bloco ? 'aqui' : ''}>
      <div class="linha"><${Icone} n=${b.tipo} /><span><strong>${TIPO[b.tipo]}</strong></span>
        ${i >= livre && html`${i > livre && html`<${Mini} n="sobe" nome="Subir" onClick=${() => manda('roteiro', { move: i, d: -1 })} />`}${i < l.length - 1 && html`<${Mini} n="desce" nome="Descer" onClick=${() => manda('roteiro', { move: i, d: 1 })} />`}${l.length > 1 && html`<${Mini} n="erro" nome="Tirar do jogo" onClick=${() => manda('roteiro', { tira: i })} />`}`}
        ${!lobby && html`<button class="chave" onClick=${() => manda('irPara', { bloco: i })}>Começar aqui</button>`}</div>
      ${b.grupos && html`<p class="duplas">${b.grupos.map((g, n) => html`<span key=${n} class=${GRUPO[n]}>${g.quem.map((id) => nomeDe(s, id)).join(' e ')}</span>`)}</p>`}
      ${!lobby && html`<div class="casas-ir">${b.grupos ? b.grupos[0].ordem.map((_, p) => html`<span key=${p}>${LETRAS.map((x, g) => html`<button key=${g} class=${`${GRUPO[g]} ${aqui(i, p, g) ? 'aqui' : passou(i, p, g) ? 'foi' : ''}`} title=${`Ir para a partida ${p + 1}, grupo ${x}: ${nomeDe(s, b.grupos[g].ordem[p])} no centro`} onClick=${() => manda('irPara', { bloco: i, partida: p, grupo: g })}>${p + 1}${x}</button>`)}</span>`)
        : html`<span>${(b.ordem ?? Array(b.rodadas).fill()).map((id, p) => html`<button key=${p} class=${`${id ? 'gs' : 'gi'} ${aqui(i, p, 0) ? 'aqui' : passou(i, p, 0) ? 'foi' : ''}`} title=${id ? `Ir para a rodada de ${nomeDe(s, id)}` : `Ir para a rodada ${p + 1}`} onClick=${() => manda('irPara', { bloco: i, partida: p })}>${p + 1}</button>`)}</span>`}</div>`}
    </li>`)}</ol>
    ${!lobby && html`<p class="nota">Clique numa casa para pular direto para ela. Os pontos não mudam.</p>`}
    <div class="grade-bt">${Object.keys(TIPO).map((t) => html`<${Bt} key=${t} n="mais" onClick=${() => manda('roteiro', { poe: t })}>${TIPO[t]}<//>`)}</div>
    ${!lobby && html`<h3>Partida</h3><div class="grade-bt">${s.fase !== 'final' && html`<${Certeza} faz=${() => manda('encerrar')}>Terminar e ver o ranking<//>`}<${Certeza} faz=${() => manda('reiniciar')}>Zerar e voltar para a sala<//></div>`}`;
}

function Regras({ s }) {
  const regra = (k, nome, o = {}) => html`<${Linha} nome=${nome}><${Numero} nome=${nome} v=${s.cfg[k]} min=${1} ...${o} muda=${(v) => manda('regras', { cfg: { [k]: v } })} /><//>`;
  const semLista = s.perfis.jogadores.filter((j) => j.semLista);
  return html`<h3>Mímica</h3>
    ${regra('mimica', 'Tempo de cada vez (segundos)', { passo: 15, min: 15, max: 600 })}${regra('cartasMimica', 'Animes por vez', { max: 8 })}
    <h3>Desenho</h3>
    ${regra('desenho', 'Tempo de cada vez (segundos)', { passo: 15, min: 15, max: 600 })}${regra('cartasDesenho', 'Animes para escolher', { max: 8 })}${regra('desenhos', 'Desenhos por vez', { max: 8 })}
    <h3>Duplas</h3>${regra('partidas', 'Partidas em cada bloco', { max: 6 })}
    <h3>Impostor</h3>
    ${regra('impRodadas', 'Rodadas', { max: 12 })}${regra('impVoltas', 'Voltas de palavras', { max: 4 })}${regra('impDica', 'Gêneros que o impostor vê (0 = nenhuma dica)', { min: 0, max: 3 })}${regra('impVoto', 'Pontos do voto certo', { min: 0, max: 20 })}${regra('impFuga', 'Pontos do impostor que escapa', { min: 0, max: 20 })}${regra('impChute', 'Pontos do impostor pego que acerta o anime', { min: 0, max: 20 })}
    <h3>Sim ou não</h3>
    ${regra('perguntas', 'Limite de perguntas', { max: 40 })}${regra('premio', 'Pontos do primeiro a descobrir e do centro', { max: 20 })}${regra('premioResto', 'Pontos de quem descobrir depois', { min: 0, max: 20 })}
    <h3>Listas de anime</h3>
    ${s.perfis.jogadores.filter((j) => j.como).map((j) => html`<p key=${j.id} class="nota">${j.nome} usa a lista de ${nomeDe(s, j.como)}.</p>`)}
    ${semLista.length > 0 && html`<p class="nota">${semLista.map((j) => j.nome).join(' e ')} ${semLista.length > 1 ? 'estão' : 'está'} sem lista: só obras famosas.</p>`}`;
}

const ABAS = [['agora', 'Agora', Agora], ['pontos', 'Pontos', Pontos], ['roteiro', 'Roteiro', Roteiro], ['regras', 'Regras', Regras]];
export function Mesa({ s, aba, abre }) {
  const [busca, setBusca] = useState(null);
  const Aba = ABAS.find(([k]) => k === aba)[2];
  const v = s.vez;
  const tipo = v?.jogo;
  useEffect(() => setBusca(null), [aba, s.fase, s.bloco, s.partida, s.grupo]);
  return html`<aside class="gaveta" aria-label="Mesa do anfitrião">
    <header><h2>Mesa do anfitrião</h2><button class="redondo" aria-label="Fechar a mesa" title="Fechar (Esc)" onClick=${() => abre(null)}><${Icone} n="erro" /></button></header>
    <nav role="tablist">${ABAS.map(([k, n]) => html`<button key=${k} role="tab" aria-selected=${k === aba} onClick=${() => abre(k)}>${n}</button>`)}</nav>
    <div class="gaveta-corpo" key=${aba}>${busca && v ? html`<${Busca} s=${s} tipo=${tipo} quem=${tipo === 'impostor' ? v.roda : tipo === 'simnao' ? [v.quem] : [v.quem, v.dupla]} fecha=${() => setBusca(null)} escolhe=${busca} />` : html`<${Aba} s=${s} abreBusca=${(f) => setBusca(() => f)} />`}</div>
  </aside>`;
}
