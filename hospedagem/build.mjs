import { readFileSync, writeFileSync, readdirSync, mkdirSync, copyFileSync, rmSync } from 'node:fs';
import { extname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const read = path => readFileSync(path, 'utf8').replaceAll('\r\n','\n');
const source = read('../servidor.mjs');
function extract(from, until) {
  const i = source.indexOf(from), j = source.indexOf(until, i + 1);
  if (i < 0 || j < 0) throw Error('Revisar integração de servidor.mjs em ' + from);
  return source.slice(i, j);
}
const hash = createHash('sha256');
const visual = { arte:{}, provisorio:{} };
rmSync('public', {recursive:true,force:true});
mkdirSync('public');
for (const path of readdirSync('../site', {recursive:true})) {
  const file = path.replaceAll('\\','/');
  if (!/^[\w./-]+\.(html|js|css|png|webp|jpe?g|svg|woff2)$/i.test(file)) continue;
  const input = '../site/' + file;
  const bytes = readFileSync(input);
  hash.update(file).update(bytes);
  const [type] = file.split('/');
  if (Object.hasOwn(visual,type)) visual[type][basename(file,extname(file))] = '/' + file + '?v=' + createHash('sha256').update(bytes).digest('hex').slice(0,12);
  mkdirSync('public/' + file.split('/').slice(0,-1).join('/'), {recursive:true});
  copyFileSync(input,'public/' + file);
}
function change(file, steps) {
  let text = read('../site/' + file);
  for (const [from,to] of steps) {
    if (!text.includes(from)) throw Error('Revisar integração de ' + file + ' em ' + from);
    text = text.replace(from, () => to);
  }
  writeFileSync('public/' + file, text);
  hash.update(text);
}
// A primeira autenticação pode usar o socket que já estava aberto antes do cookie.
// Depois, o navegador só guarda um marcador. O cookie é HttpOnly.
change('rede.js', [
  ["guarda.poe('chave', decodeURIComponent(location.hash.slice(1)));", ""],
  ["chave = senha;", "chave = '@session';"],
  ["guarda.poe('chave', senha);", "guarda.poe('chave', chave);"],
  ["rede.manda({ t: 'oi', papel, chave });", "rede.manda({ t: 'oi', papel, chave: senha });"],
  ["export function conecta() {", read('./resume.js') + '\nexport function conecta() {'],
  ["ws.onmessage = (e) => {", "ws.onmessage = (e) => {\n    lastSignal = Date.now();"],
  ["tentativa = 0;\n    const [de, id]", "tentativa = 0; lastSignal = Date.now();\n    const [de, id]"],
  ["solta(m.t, m);", "solta(m.t, m);\n    if (syncBoard && m.t === 'estado') { syncBoard = false; rede.manda({ t: 'pedeDesenho' }); }"],
  ["ws.onclose = () => {", "ws.onclose = () => {\n    syncBoard = true;"]
]);
change('app.js', [["'/arte#' + chave", "'/arte'"]]);
copyFileSync('convite.png', 'public/convite.png');
writeFileSync('public/robots.txt','User-agent: *\nDisallow:\n');
const version = hash.digest('hex').slice(0,16);
// Reutiliza o catálogo, os perfis e a lista de comandos originais sem manter cópias manuais.
writeFileSync('generated.mjs', [
  "import elenco from '../jogadores.json';", "import cartas from '../dados/cartas.json';",
  "import personagens from '../dados/personagens.json';", "import { Partida } from '../jogo.mjs';",
  "export const visual = " + JSON.stringify({...visual,site:version}) + ";",
  "export { elenco };",
  "export function createGame(salvo) {",
  extract('const partida = new Partida(', 'let linkPublico'),
  "if (salvo && !partida.serve(salvo)) throw Error('Versão de partida incompatível. Restaure o pacote anterior.');",
  extract('const perfil = ', '// Imagens do GPT'),
  extract('const viram = ', 'let filaDeGravar'),
  extract('const HOST = {', "wss.on('connection'"),
  "return { partida, acervo, PERFIS, NOMES, HOST }; }"
].join('\n'));
console.log('Site ' + version + ' pronto.');
