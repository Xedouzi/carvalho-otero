// Partes que aparecem em todas as páginas.
import { readFileSync } from 'node:fs';
import { cru, html, json } from './html.mjs';
import { linkZap, msg } from '../js/regras.js';
import { mapaBairro } from './mapa.mjs';

export const OSM = 'https://www.openstreetmap.org/copyright';
const COR = cru('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.3S3.5 15.2 3.5 9.1A4.6 4.6 0 0 1 12 6.6a4.6 4.6 0 0 1 8.5 2.5c0 6.1-8.5 11.2-8.5 11.2z"/></svg>');
// O logo vai dentro do HTML, na cor do texto: como imagem, ele sumiria no escuro automático do navegador.
const LOGO = readFileSync(new URL('../img/logo.svg', import.meta.url), 'utf8').replace(/^<svg[^>]*>|<\/svg>\s*$/g, '').replaceAll('fill="#111"', 'fill="currentColor"');
export const novaAba = html`<span class="oculto"> (abre em nova aba)</span>`;

export const zap = (d, texto, rotulo, classe = 'bt', extra = '') =>
  html`<a class="${classe}" href="${linkZap(d.empresa.whatsapp.numero, texto)}" target="_blank" rel="noopener"${cru(extra)}>${rotulo}${novaAba}</a>`;

export const selo = (i) =>
  html`<span class="selo ${i.encerrado ? 'fim' : i.negocio}">${i.encerrado ? (i.status === 'vendido' ? 'Vendido' : 'Alugado') : i.negocio === 'alugar' ? 'Para alugar' : 'À venda'}</span>`;

export const botaoSalvar = (i) =>
  html`<button class="salvar so-js" type="button" data-salvar="${i.id}" aria-label="Salvar: ${i.titulo}" aria-pressed="false">${COR}<span>Salvar</span></button>`;

export const foto = (f, raiz, largura, extra = 'loading="lazy"') =>
  html`<img src="${raiz}${f.src}" width="${largura}" height="${Math.round((largura * f.h) / f.w)}" alt="${f.descricao}" decoding="async" ${cru(extra)}>`;

export function cartao(d, i, raiz, largura, nivel = 'h3') {
  const f = i.fotos[0], estreita = f.w < 300; // foto pequena divide o quadro com o mapa do bairro
  const t = html`<a href="${raiz}${i.caminho}">${i.titulo}</a>`;
  return html`<li class="im" data-id="${i.id}"${!i.encerrado && html` data-publicado="${i.publicado}"`}><div class="foto${estreita && !i.encerrado ? ' estreita' : ''}">${foto(f, raiz, Math.min(largura, f.w))}${estreita && !i.encerrado && mapaBairro(d.mapa, i.bairro, raiz)}</div><div class="tx"><p class="selos">${selo(i)}</p>${!i.encerrado && html`<p class="preco">${i.valor}${i.nota && html` <small>${i.nota}</small>`}</p>`}${nivel === 'h3' ? html`<h3 class="nome">${t}</h3>` : html`<h4 class="nome">${t}</h4>`}<p class="res">${i.resumo}</p>${!i.encerrado && botaoSalvar(i)}</div></li>`;
}

export function pagina(d, p) {
  const { empresa: e } = d;
  const { raiz } = p;
  const url = e.urlBase + p.caminho;
  const dados = {
    raiz,
    zap: e.whatsapp.numero,
    semZap: `O WhatsApp não abriu? Escreva para ${e.whatsapp.texto} ou ligue para ${e.telefone.texto}.`,
    bairros: Object.fromEntries(d.bairros.map((b) => [b.id, b.nome])),
    antigos: d.antigos,
    imoveis: d.ativos.map((i) => ({
      id: i.id, titulo: i.titulo, precoTexto: i.precoTexto, conversa: i.conversa, link: i.link, caminho: i.caminho,
      foto: i.fotos[0].src, valor: `${i.valor} ${i.nota}`.trim(), preco: i.preco, publicado: i.publicado, negocio: i.negocio, tipo: i.tipo, dorm: i.dorm, bairro: i.bairro,
    })),
    ...p.dados,
  };
  return html`<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${p.titulo}</title>
<meta name="description" content="${p.descricao}">
${!e.aparecerNoGoogle && html`<meta name="robots" content="noindex, nofollow">
`}<meta name="theme-color" content="#ffffff">
<meta name="format-detection" content="telephone=no">
${p.og && html`<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:locale" content="pt_BR">
<meta property="og:site_name" content="${e.nome}">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${p.og.titulo}">
<meta property="og:description" content="${p.og.descricao}">
<meta property="og:image" content="${e.urlBase}${p.og.imagem}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${p.og.alt}">
<meta name="twitter:card" content="summary_large_image">
`}<link rel="icon" href="${raiz}img/icone.svg" type="image/svg+xml">
<link rel="preload" href="${raiz}fontes/sofia-sans-semicondensed.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${raiz}fontes/sofia-sans.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${raiz}css/site.css">
${p.antes}<noscript><style>.so-js,.abre{display:none!important}.menu{display:flex!important;position:static!important;flex-flow:row wrap!important;font-size:17px!important;padding:0!important;gap:0 22px!important}.menu a:not(.bt){border:0!important;padding:12px 0!important}.menu .bt{margin:0!important}.hero noscript{order:2}.topo{height:auto!important;flex-wrap:wrap;padding-block:12px}</style></noscript>
${p.ld && html`<script type="application/ld+json">${json(p.ld)}</script>
`}</head>
<body>
<a class="pular" href="${p.pular[0]}">${p.pular[1]}</a>
<header class="topo"><a class="logo" href="${raiz || './'}" aria-label="${e.nome}, início"><svg viewBox="0 0 456 68" width="456" height="68" aria-hidden="true"><g id="logo">${cru(LOGO)}</g></svg></a><button class="abre" type="button" aria-expanded="false" aria-controls="menu" aria-label="Abrir menu">Menu</button><nav class="menu" id="menu" aria-label="Principal"><a href="${raiz}#imoveis">Imóveis</a><a href="${raiz}#sobre">Quem somos</a><a href="${raiz}#contato">Contato</a><a class="so-js" href="#salvos" data-abre-salvos>Imóveis salvos<span data-n></span></a><a href="tel:${e.telefone.numero}"><span class="oculto">Ligar para </span><b>${e.telefone.texto}</b></a><a class="bt" href="${raiz}#avaliacao">Pedir avaliação</a></nav></header>
<main id="conteudo">
${p.corpo}
</main>
<footer class="rodape faixa"><div class="cols"><div><svg class="logo" viewBox="0 0 456 68" width="456" height="68" role="img" aria-label="${e.nome}"><use href="#logo"/></svg><p>Venda, locação, avaliação e administração de imóveis em ${e.endereco.cidade}, ${e.endereco.uf}.</p></div>
<nav aria-label="Rodapé"><h2>Navegação</h2><ul><li><a href="${raiz}#imoveis">Imóveis</a></li><li class="so-js"><a href="#salvos" data-abre-salvos>Imóveis salvos</a></li><li><a href="${raiz}#avaliacao">Pedir avaliação</a></li><li><a href="${raiz}#sobre">Quem somos</a></li><li><a href="${raiz}#contato">Contato</a></li></ul></nav>
<div><h2>Atendimento</h2><ul><li>${zap(d, msg.geral(), `WhatsApp ${e.whatsapp.texto}`, 'li')}</li><li><a href="tel:${e.telefone.numero}">Telefone ${e.telefone.texto}</a></li><li><a href="https://www.instagram.com/${e.instagram}/" target="_blank" rel="noopener">@${e.instagram}${novaAba}</a></li></ul></div>
<div><h2>Endereço</h2><address>${e.endereco.rua}<br>${e.endereco.referencia}, ${e.endereco.bairro}<br>${e.endereco.cidade}, ${e.endereco.uf}</address></div></div>
<div class="fim"><p>Valores e disponibilidade podem mudar. Confirme conosco antes de decidir.</p><p>© ${d.ano} ${e.razaoSocial}. CNPJ ${e.cnpj}. CRECI-SP ${e.creci}. Mapa: <a href="${OSM}">© colaboradores do OpenStreetMap</a></p></div></footer>
<div class="barra so-js" id="barra" role="region" aria-label="Contato rápido"><p></p>${p.barra}<a class="bt rapido liga" href="tel:${e.telefone.numero}">Ligar</a><button class="bt guarda" type="button" data-abre-salvos>Imóveis salvos<span data-n></span></button></div>
<dialog id="salvos" aria-labelledby="ts"><div class="dt"><div class="cab"><h2 id="ts">Imóveis salvos</h2><button class="elo" type="button" data-fecha>Fechar</button></div><p id="salvos-aviso" role="status"></p><ul id="lista"></ul><p class="credito" id="salvos-nota">A lista fica guardada apenas neste aparelho.</p><div class="pe"><a class="bt" id="envia" target="_blank" rel="noopener">Enviar lista${novaAba}</a><a class="bt" id="sem-salvos" href="${raiz}#imoveis" hidden>Ver imóveis</a></div></div></dialog>
<p class="oculto" role="status" id="aviso"></p>
<script type="application/json" id="dados">${json(dados)}</script>
<link rel="modulepreload" href="${raiz}js/regras.js">
<link rel="modulepreload" href="${raiz}js/comum.js">
<script type="module" src="${raiz}js/${p.script}.js"></script>
</body>
</html>
`;
}
