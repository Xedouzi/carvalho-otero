// Mostra o site no computador, no mesmo caminho em que ele fica publicado. Uso: node ferramentas/servir.mjs [porta]
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json' };

export function servir(porta = 0) {
  const base = new URL(JSON.parse(readFileSync(join(RAIZ, 'dados/empresa.json'), 'utf8')).urlBase).pathname;
  const s = createServer((pedido, r) => {
    let caminho;
    try { caminho = decodeURIComponent(new URL(pedido.url, 'http://x').pathname); } catch { return r.writeHead(400, { 'content-type': 'text/plain; charset=utf-8' }).end('Endereço inválido.'); }
    if (caminho === '/' && base !== '/') return r.writeHead(302, { location: base }).end();
    let arq = join(RAIZ, normalize(caminho.startsWith(base) ? caminho.slice(base.length) : 'nao-existe'));
    if (arq.startsWith(RAIZ) && existsSync(arq) && statSync(arq).isDirectory()) {
      if (!caminho.endsWith('/')) return r.writeHead(301, { location: `${caminho}/` }).end();
      arq = join(arq, 'index.html');
    }
    const ok = arq.startsWith(RAIZ) && existsSync(arq) && statSync(arq).isFile();
    if (!ok) arq = join(RAIZ, '404.html');
    const tipo = TIPOS[extname(arq)] || 'application/octet-stream';
    const texto = /text|json|svg/.test(tipo);
    r.writeHead(ok ? 200 : 404, { 'content-type': tipo, 'cache-control': 'max-age=600', ...(texto && { 'content-encoding': 'gzip' }) });
    r.end(texto ? gzipSync(readFileSync(arq)) : readFileSync(arq));
  });
  return new Promise((ok) => { s.listen(porta, '127.0.0.1', () => ok({ url: `http://localhost:${s.address().port}${base}`, fechar: () => s.close() })); });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(`Abra ${(await servir(Number(process.argv[2]) || 8080)).url}  (Ctrl+C para parar)`);
