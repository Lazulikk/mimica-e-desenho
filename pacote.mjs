// Monta cartas-anime.zip para mandar ao ChatGPT hospedar. Só entra o que está nesta lista: a senha e a partida salva ficam de fora.
import { execFileSync } from 'node:child_process';
import { existsSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('.', import.meta.url));
const VAI = ['LEIA-ME.md', 'package.json', 'package-lock.json', 'servidor.mjs', 'jogo.mjs', 'arte.mjs', 'listas.mjs', 'personagens.mjs', 'jogadores.json', 'dados/cartas.json', 'dados/personagens.json', 'site', 'testes'];
const zip = join(raiz, 'cartas-anime.zip');
if (existsSync(zip)) rmSync(zip);
const tar = process.platform === 'win32' ? join(process.env.SystemRoot, 'System32', 'tar.exe') : 'bsdtar';
execFileSync(tar, ['-a', '-c', '-f', 'cartas-anime.zip', ...VAI], { cwd: raiz });
console.log(`${zip} (${(statSync(zip).size / 1e6).toFixed(1)} MB)`);
