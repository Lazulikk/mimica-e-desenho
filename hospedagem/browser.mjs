import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const {jogadores} = JSON.parse(readFileSync(new URL('../jogadores.json',import.meta.url)));
const until = async (page,fn,arg) => page.waitForFunction(fn,arg,{timeout:25000});
const command = (page,m) => page.evaluate(async m => (await import('/rede.js')).rede.manda(m),m);
export async function check(origin,secret,restart) {
  const browser = await chromium.launch({channel:'chrome',headless:true});
  try {
    const open = async () => {
      const page = await browser.newPage({viewport:{width:1152,height:720},reducedMotion:'reduce'});
      page.setDefaultTimeout(22000);
      await page.context().grantPermissions(['clipboard-read','clipboard-write'],{origin});
      await page.route('https://s4.anilist.co/**',route => route.abort());
      await page.addInitScript(() => {
        const Base = WebSocket;
        window.WebSocket = class extends Base {
          constructor(...args) {
            super(...args);
            window.socket = this;
            this.addEventListener('message',e => {
              const m = JSON.parse(e.data);
              if (m.t === 'estado') window.view = m;
              if (m.t === 'desenho' && m.a === 'mais') window.strokeAt = Date.now();
              if (m.t === 'desenho' && m.a === 'tudo') window.points = m.tracos.at(-1)?.p?.length;
              if (m.t === 'ping') window.pings = (window.pings || 0) + 1;
            });
          }
        };
      });
      page.on('pageerror',e => console.warn(e.name,e.message.slice(0,100)));
      return page;
    };
    const host = await open();
    await host.goto(origin);
    await host.getByRole('button',{name:'Criar sala',exact:true}).click();
    await host.locator('input[type=password]').fill(secret);
    await host.getByRole('button',{name:'Entrar',exact:true}).click();
    const again = host.getByRole('button',{name:'Criar outra sala',exact:true});
    await until(host,() => window.view?.papel === 'host' || document.body.innerText.toLowerCase().includes('criar outra sala'));
    if (await again.isVisible()) {
      await again.click();
      await host.getByRole('alertdialog').getByRole('button',{name:'Criar outra sala'}).click();
    }
    await host.getByRole('button',{name:'Copiar convite'}).first().click();
    const invite = await host.evaluate(() => navigator.clipboard.readText());
    assert.ok(invite.startsWith(origin + '/sala/'));
    assert.ok(await host.evaluate(() => localStorage.chave === '@session' && !document.cookie.includes('cartas')));
    console.log('Convite copiado. Sessão sem senha no armazenamento da página.');
    const users = await Promise.all(jogadores.map(async j => {
      const page = await open();
      await page.goto(invite);
      await page.locator('.quadro').filter({hasText:j.nome}).click();
      await until(page,id => window.view?.eu === id,j.id);
      return page;
    }));
    await until(host,() => window.view?.online?.length === 7);
    console.log('Sete abas conectadas.');
    await command(host,{t:'comecar',cfg:{roteiro:['mimica','desenho','mimica','desenho','impostor','simnao']}});
    await until(host,() => window.view?.fase === 'shuffle');
    await command(host,{t:'irPara',bloco:1});
    await until(host,() => window.view?.tipo === 'desenho');
    await command(host,{t:'bora'});
    await until(host,() => window.view?.vez?.mao?.length);
    const turn = await host.evaluate(() => window.view.vez);
    const drawer = users[jogadores.findIndex(j => j.id === turn.quem)];
    const other = users.find(p => p !== drawer);
    for (const card of turn.mao.slice(0,turn.escolhe.n)) await command(host,{t:'pegar',id:card.id});
    await command(host,{t:'valendo'});
    await until(other,() => window.view?.vez?.estado === 'valendo');
    assert.ok(!await other.evaluate(() => window.view.vez.carta?.id));
    const canvas = drawer.locator('#folha-desenho');
    await canvas.waitFor();
    await drawer.bringToFront();
    const box = await canvas.boundingBox();
    await drawer.mouse.move(box.x+box.width*0.3,box.y+box.height*0.4);
    await drawer.mouse.down();
    const start = Date.now();
    await drawer.mouse.move(box.x+box.width*0.7,box.y+box.height*0.6,{steps:10});
    await drawer.mouse.up();
    await until(other,() => !!window.strokeAt);
    console.log('Primeiro traço recebido em',await other.evaluate(() => window.strokeAt) - start,'ms.');
    const id = await other.evaluate(() => window.view.eu);
    await other.reload();
    await until(other,id => window.view?.eu === id && window.points > 2,id);
    await other.evaluate(() => { window.oldSocket = window.socket; window.socket.close(); });
    await until(other,() => window.socket !== window.oldSocket && window.socket.readyState === 1 && window.view?.papel === 'jogador');
    await host.reload();
    await until(host,() => window.view?.papel === 'host' && window.view?.online?.length === 7);
    console.log('Recarga, reconexão, desenho e painel restaurados.');
    if (restart) {
      await restart();
      const started = Date.now();
      const observe = setInterval(async () => {
        const status = await Promise.all([host,other].map(p => p.evaluate(() => [window.socket?.readyState,window.view?.papel,window.view?.online?.length,window.view?.vez?.estado,window.pings]).catch(()=>null)));
        console.log('Aguardando',Math.round((Date.now()-started)/1000),'s',status);
      },10000);
      try {
        await host.waitForFunction(() => window.view?.vez?.estado === 'pausa' && window.view.online.length === 7,null,{timeout:105000});
      } finally { clearInterval(observe); }
      assert.ok(await host.evaluate(url => window.view.convite.url === url, invite));
      await command(other,{t:'pedeDesenho'});
      await until(other,id => window.view?.eu === id && window.view.vez.estado === 'pausa' && window.points > 2,id);
      console.log('Reinício verificado. Mesmo link, 7 perfis, partida pausada e desenho preservado.');
    }
    await until(host,() => window.pings > 0);
    console.log('Sinal de 20 segundos recebido.');
    await command(host,{t:'reiniciar'});
    await until(host,() => window.view?.fase === 'lobby' && window.view?.cfg?.roteiro?.length === 6);
    // Modo de quatro: o anfitrião vira jogador e não recebe carta, plano nem comando de juiz.
    await host.getByRole('button',{name:/4 jogadores/}).click();
    await until(host,() => window.view?.auto && window.view.gente.length === 4);
    const left = users[jogadores.findIndex(j => j.id === 'zero')];
    await until(left,() => window.view?.papel === 'fora');
    await command(host,{t:'comecar',cfg:{roteiro:['mimica','desenho']}});
    await until(host,() => window.view?.fase === 'shuffle' && window.view.grupos.length === 2);
    await command(host,{t:'avancar'});
    await until(host,() => window.view?.vez?.estado === 'mao');
    const seen = await host.evaluate(() => window.view);
    assert.equal(seen.eu,'minps');
    assert.ok(!seen.plano && !seen.vez.mao && !seen.vez.carta && seen.piloto?.resta > 0);
    await command(host,{t:'trocarMao'});
    await command(host,{t:'encerrar'});
    await until(host,() => window.view?.fase === 'final');
    console.log('Modo de quatro: anfitrião joga sem ver as respostas.');
    await command(host,{t:'reiniciar'});
    await until(host,() => window.view?.fase === 'lobby');
  } finally { await browser.close(); }
}
