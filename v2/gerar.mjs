// Gera o site a partir de dados/. Uso: node gerar.mjs
import { existsSync, mkdirSync, readdirSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ErroDeDados, lerDados } from './gerador/dados.mjs';
import { erro404 } from './gerador/erro.mjs';
import { imovel } from './gerador/imovel.mjs';
import { inicio } from './gerador/inicio.mjs';
import { mapaClaro } from './gerador/mapa.mjs';
import { codigo } from './js/regras.js';

const RAIZ = dirname(fileURLToPath(import.meta.url));

/** Devolve { 'caminho/do/arquivo': conteúdo } sem gravar nada. */
export function montarSite(d, raiz = RAIZ, avisos = []) {
  d.ano = new Date().getFullYear();
  for (const i of d.imoveis) {
    i.imagemOg = `img/og/${i.id}.jpg`;
    if (!existsSync(join(raiz, i.imagemOg))) {
      avisos.push(`"${i.id}" ainda não tem a imagem que aparece no WhatsApp. Rode: node ferramentas/previas.mjs ${i.id}`);
      i.imagemOg = 'img/og/inicio.jpg';
    }
  }
  const saida = { 'index.html': inicio(d), '404.html': erro404(d), 'img/mapa.svg': mapaClaro(d.mapa) };
  for (const i of d.imoveis) saida[`${i.caminho}index.html`] = imovel(d, i);
  return Object.fromEntries(Object.entries(saida).map(([k, v]) => [k, String(v)]));
}

export function gravar(saida, raiz = RAIZ) {
  for (const [arq, texto] of Object.entries(saida)) {
    mkdirSync(dirname(join(raiz, arq)), { recursive: true });
    writeFileSync(join(raiz, arq), texto);
  }
  // Imóvel que saiu do cadastro perde a página.
  for (const pasta of readdirSync(join(raiz, 'imoveis'))) {
    const pagina = `imoveis/${pasta}/index.html`;
    if (saida[pagina] || !existsSync(join(raiz, pagina))) continue;
    unlinkSync(join(raiz, pagina));
    try { rmdirSync(join(raiz, 'imoveis', pasta)); } catch { /* há outros arquivos na pasta */ }
    console.log(`Retirado: ${pagina}`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === '--codigo') {
    console.log(codigo(process.argv[3] || ''));
  } else {
    try {
      const avisos = [];
      const d = lerDados(RAIZ);
      gravar(montarSite(d, RAIZ, avisos));
      console.log(`Site gerado: ${d.ativos.length} anunciados, ${d.imoveis.length - d.ativos.length} encerrados.`);
      avisos.forEach((a) => console.warn(`Aviso: ${a}`));
    } catch (e) {
      if (!(e instanceof ErroDeDados)) throw e;
      console.error(`Nada foi gerado. Corrija e rode de novo:\n\n${e.message}`);
      process.exitCode = 1;
    }
  }
}
