import { DurableObject } from 'cloudflare:workers';
import { createGame, elenco, visual } from './generated.mjs';
import { ESTILO, pecas, promptCompleto } from '../arte.mjs';
import { Access, profileId } from './auth.mjs';
import { Store } from './storage.mjs';

const headers = {
  'X-Robots-Tag':'noindex, nofollow, noarchive', 'Referrer-Policy':'no-referrer',
  'X-Content-Type-Options':'nosniff', 'Cache-Control':'no-store', 'X-Frame-Options':'DENY'
};
const json = (body, status=200, extra={}) => Response.json(body,{ status, headers:{...headers,...extra} });
const deny = () => json({erro:'Só o anfitrião pode fazer isso.'},403);
const missing = () => json({erro:'Não existe.'},404);
const types = { 'image/png':'.png', 'image/jpeg':'.jpg', 'image/webp':'.webp' };
const pieces = pecas(elenco);
const code = () => Array.from(crypto.getRandomValues(new Uint8Array(7)), n => 'BCDFGHJKMNPQRSTVWXYZ23456789'[n % 28]).join('');
const send = (p,m) => { if (p.ws.readyState === 1) try { p.ws.send(JSON.stringify(m)); } catch {} };
const wait = ms => new Promise(resolve => setTimeout(resolve,ms));
const wsPath = '/ws';
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const origin = env.CARTAS_URL || url.origin;
    const local = ['localhost','127.0.0.1'].includes(url.hostname);
    const browser = request.headers.get('Origin');
    if (browser && browser !== origin && browser !== url.origin) return deny();
    if (path === wsPath || path.startsWith('/api/') || path === '/nomes.json' || path.startsWith('/arte/')) {
      if (!env.CARTAS_CHAVE) return json({erro:'Configuração pendente.'},503);
      const room = env.ROOM.get(env.ROOM.idFromName('unica'));
      const result = await room.fetch(request);
      if (!path.startsWith('/arte/') || result.status !== 404) return result;
    }
    if (!['GET','HEAD'].includes(request.method)) return missing();
    const page = ['/', '/host','/arte','/index.html'].includes(path) || /^\/sala\/\w+(\/tela)?\/?$/.test(path);
    if (page) url.pathname = '/';
    const asset = await env.ASSETS.fetch(new Request(url, {method: request.method}));
    const h = new Headers(asset.headers);
    for (const [k,v] of Object.entries(headers)) h.set(k,v);
    if (!page && asset.ok) h.set('Cache-Control', url.searchParams.has('v') ? 'public, max-age=86400' : 'no-cache');
    if (!page || !asset.ok || request.method === 'HEAD') return new Response(asset.body,{status:asset.status,headers:h});
    for (const k of ['content-length','content-encoding','etag']) h.delete(k);
    const img = (local ? url.origin : origin) + '/convite.png';
    const meta = [
      '<meta name="robots" content="noindex,nofollow,noarchive">',
      '<meta property="og:type" content="website">',
      '<meta property="og:title" content="Mímica &amp; Desenho">',
      '<meta property="og:description" content="Minpskk chamou você para jogar">',
      '<meta property="og:image" content="' + img + '">',
      '<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">',
      '<meta name="twitter:card" content="summary_large_image">'
    ].join('\n');
    return new Response((await asset.text()).replace('</head>',meta + '</head>'),{headers:h});
  }
};

export class Room extends DurableObject {
  constructor(ctx,env) {
    super(ctx,env);
    this.store = new Store(ctx.storage);
    const old = this.store.load();
    Object.assign(this,createGame(old?.estado ?? null));
    this.partida.ritmo = Number(env.CARTAS_RITMO) || 1; // só os testes locais encurtam as esperas do modo automático
    this.room = old?.sala ?? null;
    this.owners = new Map(old?.owners ?? []);
    this.access = new Access(env.CARTAS_CHAVE);
    this.origin = env.CARTAS_URL;
    this.clients = new Set();
    this.visual = {...visual,perfis:this.PERFIS,arte:{...visual.arte}};
    this.refreshArt();
    this.partida.aoMudar = () => { this.save(); this.broadcast(); };
    this.partida.aoEvento = e => this.all(e.e === 'papel' ? this.drawing() : {t:'ev',...e});
    this.delayed = 0;
  }
  refreshArt() {
    this.images = this.store.images();
    for (const row of this.images) this.visual.arte[row.id] = row.path + '?v=' + row.revision;
  }
  save() {
    if (!this.room) return;
    clearTimeout(this.pending);
    this.pending = null;
    const e = this.partida.e;
    this.store.save({sala:this.room,owners:[...this.owners],estado:{...e,refaz:[],vez:e.vez && {...e.vez,resta:this.partida.resta()}}});
    if (e.vez?.estado === 'valendo') this.pending = setTimeout(() => this.save(),5000);
  }
  invite() { return {url:this.origin + '/sala/' + this.room,local:false}; }
  open() {
    const before = this.room;
    do { this.room = code(); } while (before === this.room);
    this.owners.clear();
    for (const p of this.clients) if (p.role !== 'host' && p.room) this.closed(p);
    this.partida.reiniciar();
  }
  closed(p) { p.role = p.id = null; send(p,{t:'fechada',...this.visual}); }
  active(p) { return p.role === 'host' || (this.room && this.room === p.room); }
  drawing() { return {t:'desenho',a:'tudo',tracos:this.partida.e.tracos}; }
  state(p) {
    const online = [...new Set([...this.clients].filter(o => o.role && o.ws.readyState === 1)
      .map(o => o.role === 'host' ? elenco.anfitriao.id : o.id).filter(Boolean))];
    const eu = this.partida.quemE(p.role,p.id);
    return {t:'estado',...this.visual,eu,papel:p.role || 'fora',online,
      ...(p.role === 'host' ? {convite:this.invite(),linkAbrindo:false,linkFalhas:0} : {}),
      ...this.partida.visao(p.role,eu)};
  }
  broadcast() {
    // Quem o anfitrião tirou da partida volta para a escolha de perfil.
    for (const p of this.clients) if (p.id && !this.partida.ids.includes(p.id)) p.role = p.id = null;
    for (const p of this.clients) if (this.active(p) && p.joined) send(p,this.state(p));
  }
  all(m,skip) {
    for (const p of this.clients) if (p !== skip && p.role && this.active(p)) send(p,m);
  }
  async fetch(request) {
    const url = new URL(request.url), path = url.pathname;
    const ip = request.headers.get('CF-Connecting-IP') || 'local';
    const cookie = request.headers.get('Cookie');
    if (path === wsPath && request.headers.get('Upgrade')?.toLowerCase() === 'websocket') {
      const [client,ws] = Object.values(new WebSocketPair());
      ws.accept();
      this.connect({ws,room:url.searchParams.get('sala'),ip,cookie});
      return new Response(null,{status:101,webSocket:client});
    }
    if (path === '/nomes.json') return new Response(this.NOMES,{headers:{...headers,'Content-Type':'application/json; charset=utf-8'}});
    if (path.startsWith('/arte/')) {
      const row = this.images.find(r => r.path === path);
      return row ? new Response(this.store.read('art:' + row.id),{headers:{...headers,'Content-Type':row.type}}) : missing();
    }
    if (!path.startsWith('/api/')) return missing();
    const value = request.headers.get('X-Chave');
    if (!await this.access.valid(value,cookie)) {
      if (this.access.failure(ip)) {
        if (this.delayed >= 16) return json({erro:'Só o anfitrião pode fazer isso.'},403,{'Retry-After':'60'});
        this.delayed++;
        try { await wait(1500); } finally { this.delayed--; }
      }
      return deny();
    }
    if (path === '/api/sala' && ['POST','GET'].includes(request.method)) {
      const auth = value === '@session' ? {} : {'Set-Cookie':await this.access.issue()};
      if (request.method === 'POST') this.open();
      return json({aberta:!!this.room,andando:!!this.room && !['lobby','final'].includes(this.partida.e.fase),
        convite:this.room && this.invite()},200,auth);
    }
    if (path === '/api/acervo' && request.method === 'GET') return json(this.acervo());
    if (path === '/api/arte' && request.method === 'GET') return json({estilo:ESTILO,completo:promptCompleto(elenco),pecas:pieces.map(p => ({...p,url:this.visual.arte[p.id] ?? null}))});
    const piece = pieces.find(p => '/api/arte/' + p.id === path);
    if (!piece || request.method !== 'POST') return missing();
    const type = request.headers.get('Content-Type');
    if (!Object.hasOwn(types,type)) return json({erro:'Use PNG, JPG ou WebP.'},415);
    const tooBig = () => json({erro:'Imagem maior que 15 MB.'},413);
    if (+request.headers.get('Content-Length') > 15e6) return tooBig();
    const chunks = [];
    let size = 0;
    if (request.body) for await (const chunk of request.body) {
      size += chunk.length;
      if (size > 15e6) return tooBig();
      chunks.push(chunk);
    }
    if (!size) return json({erro:'Use PNG, JPG ou WebP.'},415);
    const data = new Uint8Array(size);
    let at = 0;
    for (const chunk of chunks) { data.set(chunk,at); at += chunk.length; }
    this.store.upload(piece.id,'/arte/' + piece.id + types[type],type,data);
    this.refreshArt();
    this.broadcast();
    return json({url:this.visual.arte[piece.id]});
  }
  connect(p) {
    const {ws} = p;
    this.clients.add(p);
    const ping = setInterval(() => send(p,{t:'ping',time:Date.now()}),20000);
    const remove = () => {
      clearInterval(ping);
      if (ws.readyState === 2) try { ws.close(1000); } catch {}
      if (this.clients.delete(p) && p.role) this.broadcast();
    };
    ws.addEventListener('close',remove);
    ws.addEventListener('error',remove);
    let queue = Promise.resolve();
    ws.addEventListener('message',({data}) => {
      if (typeof data !== 'string' || data.length > 65536) return ws.close(1009,'size');
      queue = queue.then(async () => {
        if (ws.readyState !== 1) return;
        let m;
        try { m = JSON.parse(data); } catch { return; }
        if (!m || typeof m !== 'object') return;
        if (m.t === 'oi') return this.hello(p,m);
        if (!p.role || !this.active(p)) return;
        if (m.t === 'sair') { p.role = p.id = null; return this.broadcast(); }
        if (m.t === 'pedeDesenho') return send(p,this.drawing());
        const eu = this.partida.quemE(p.role,p.id);
        if (m.t === 'd' && eu) {
          const move = this.partida.desenhar(eu,m);
          if (move) {
            this.all({t:'desenho',...move},p);
            if (m.a !== 'mais') this.save();
            else if (!this.stroke) this.stroke = setTimeout(() => { this.stroke = null; this.save(); },500);
          }
        } else if (m.t === 'sn' && eu) this.partida.jogada(eu,m);
        else if (m.t === 'palpite' && eu) this.partida.palpite(eu,m);
        else if (p.role === 'host' && Object.hasOwn(this.HOST,m.t) && this.partida.permite(m.t)) this.HOST[m.t](m);
      }).catch(() => { if (ws.readyState === 1) ws.close(1011,'message'); });
    });
  }
  async hello(p,m) {
    if (m.papel === 'inicio') return send(p,{t:'estado',...this.visual,papel:'inicio'});
    if (m.papel === 'host') {
      if (!await this.access.valid(m.chave,p.cookie)) {
        send(p,{t:'recusado',txt:'Este painel é do ' + elenco.anfitriao.nome + '. Se é você, abra a página inicial e crie a sala.'});
        if (this.access.failure(p.ip)) p.ws.close(1008,'auth');
        return;
      }
      p.role = 'host'; p.id = null;
      if (!this.room) this.open();
    } else {
      if (!this.room || p.room !== this.room) return this.closed(p);
      if (m.papel === 'tela') { p.role = 'tela'; p.id = null; }
      else if (this.partida.ids.includes(m.id) && m.id !== elenco.anfitriao.id && typeof m.segredo === 'string' && m.segredo.length >= 16 && m.segredo.length < 80) {
        const token = await profileId(m.segredo);
        if (p.room !== this.room) return this.closed(p);
        const others = [...this.clients].filter(o => o !== p && o.id === m.id && o.token !== token && o.ws.readyState === 1);
        if (others.length && !m.assumir) return send(p,{t:'ocupado',id:m.id});
        if (m.volta && this.owners.has(m.id) && this.owners.get(m.id) !== token) return send(p,{t:'trocado'});
        for (const o of others) { o.role = o.id = null; send(o,{t:'trocado'}); }
        if (this.owners.get(m.id) !== token) { this.owners.set(m.id,token); this.save(); }
        Object.assign(p,{role:'jogador',id:m.id,token});
        send(p,{t:'entrou',id:m.id});
      }
    }
    p.joined = true;
    this.broadcast();
  }
}
