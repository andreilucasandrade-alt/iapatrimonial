const fs = require('node:fs');
const path = require('node:path');
const arquivos = require('./lib/arquivos.cjs');

const saida = path.join(__dirname, 'publicacao');
fs.mkdirSync(saida, { recursive: true });
for (const antigo of ['acesso.js', 'gestao.html', 'gestao.js']) {
  fs.rmSync(path.join(saida, antigo), { force: true });
}
for (const nome of arquivos) fs.copyFileSync(path.join(__dirname, nome), path.join(saida, nome));
