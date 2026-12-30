import {mkdirSync,copyFileSync} from 'node:fs';
for (const dir of ['server','.openai']) mkdirSync('dist/' + dir,{recursive:true});
copyFileSync('worker/index.js','dist/server/index.js');
copyFileSync('.openai/hosting.json','dist/.openai/hosting.json');
