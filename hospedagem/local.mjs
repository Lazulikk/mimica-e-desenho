import { randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { unstable_dev } from 'wrangler';
const dir = fileURLToPath(new URL('.',import.meta.url));
process.chdir(dir);
const secret = randomBytes(24).toString('hex');
const port = Number(process.env.PORTA) || 8794;
const origin = 'http://127.0.0.1:' + port;
const env = {...process.env, TESTE_URL:origin, TESTE_CHAVE:secret, CARTAS_CHAVE:secret, PRESSA:process.env.PRESSA ?? '0.1'};
const start = () => unstable_dev('worker.mjs',{config:'wrangler.jsonc',ip:'127.0.0.1',port,persist:true,
  persistTo:'.wrangler/local-' + process.pid,vars:{CARTAS_CHAVE:secret,CARTAS_URL:origin,...(process.argv.includes('--quatro') && {CARTAS_RITMO:'0.03'})},
  logLevel:'error',experimental:{disableExperimentalWarning:true}});
function test(args) {
  return new Promise((ok,fail) => {
    const proc = spawn(process.platform === 'win32' ? 'cmd.exe' : 'npm',process.platform === 'win32' ?
      ['/d','/c','npm.cmd','run',...args] : ['run',...args],{cwd:'..',env,stdio:'inherit',windowsHide:true});
    proc.on('exit',code => code === 0 ? ok() : fail(Error('Falha em ' + args[0])));
    proc.on('error',fail);
  });
}
let server = await start();
try {
  if (process.argv.includes('--browser')) {
    const {check} = await import('./browser.mjs');
    const headers = {'X-Chave':secret,'Content-Type':'image/png'};
    const {readFileSync} = await import('node:fs');
    const picture = readFileSync('../site/arte/ceu-noite.png');
    const r = await fetch(origin+'/api/arte/ceu-tarde',{method:'POST',headers,body:picture});
    if (!r.ok) throw Error('Upload local falhou ' + r.status);
    const {url} = await r.json();
    await check(origin,secret,async () => {
      await server.stop();
      server = await start();
      const after = Buffer.from(await (await fetch(origin+url)).arrayBuffer());
      if (!after.equals(picture)) throw Error('Arte após reinício');
      console.log('Imagem enviada por /api/arte preservada após reinício.');
    });
    const endpoint = origin + '/api/sala';
    for (let n = 0; n < 8; n++) {
      if ((await fetch(endpoint)).status !== 403) throw Error('Esperado HTTP 403.');
    }
    const time = Date.now();
    const failed = fetch(endpoint);
    if (!(await fetch(endpoint,{headers})).ok || Date.now() - time > 1200) throw Error('Chave válida bloqueada.');
    if ((await failed).status !== 403 || Date.now() - time < 1400) throw Error('Limite de falhas.');
    console.log('Limite de falhas ativo, sem bloquear a chave correta.');
  } else if (process.argv.includes('--quatro')) {
    await test(['robos','--','--tudo','--quatro']); // o anfitrião joga e a partida anda sozinha
  } else {
    await test(['teste:sala']);
    if (!process.argv.includes('--short')) await test(['robos','--','--tudo']);
  }
} finally { await server.stop(); }
