import { cru, html, json } from './html.mjs';
import { mapaInicio, recorteEscritorio, textura } from './mapa.mjs';
import { cartao, novaAba, OSM, pagina, zap } from './pecas.mjs';
import { codigo, linkZap, msg, nImoveis, ORDENS, TIPOS } from '../js/regras.js';

// Desenhos dos serviços, com as mesmas formas chapadas do mapa.
const desenho = (x, partes) => html`<svg viewBox="${x} 0 132 96" width="132" height="96" aria-hidden="true">${cru(partes)}</svg>`;
const CASA = '<path class="a" d="M8 44 48 12l40 32v44H8z"/><path class="p" d="M22 54h16v14H22zM54 54h18v34H54z"/>';
const DESENHOS = {
  venda: desenho(8, `${CASA}<path class="t" d="M102 40h5v48h-5z"/><path class="o" d="M92 22h38v28H92z"/>`),
  valor: desenho(8, `${CASA}<path class="o" d="M102 12h22v4h-9v68h9v4h-22v-4h9V16h-9z"/>`),
  papel: desenho(20, '<path class="a" d="M20 6h50l20 20v64H20z"/><path class="c" d="M70 6v20h20z"/><path class="p" d="M32 38h44v5H32zM32 50h44v5H32zM32 62h26v5H32z"/><circle class="o" cx="92" cy="70" r="20"/><path class="r" d="m83 70 7 7 12-14"/>'),
  chave: desenho(6, '<path class="a" d="M36 20a28 28 0 1 0 26.500 37H76v14h14V57h8v18h14V57h12V43H62.500A28 28 0 0 0 36 20z"/><circle class="o" cx="35" cy="47" r="18"/><circle class="p" cx="35" cy="47" r="8"/>'),
};

// Roda antes de desenhar: leva links antigos (#id) à página nova e decide se a abertura anima.
const antes = (d) => html`<script>(function(){var ids=${json(d.imoveis.map((i) => i.id))},antigos=${json(d.antigos)};${cru(codigo.toString())}
function leva(){var h=location.hash.slice(1);if(!h)return;var id=ids.indexOf(h)>-1?h:antigos[codigo(h)];if(id)location.replace('imoveis/'+id+'/')}
leva();addEventListener('hashchange',leva);
try{if(!location.search&&!location.hash&&!sessionStorage.coAbertura){sessionStorage.coAbertura=1;document.documentElement.className='abre-cidade'}}catch(e){}})()</script>
`;

export function inicio(d) {
  const { empresa: e, ativos, imoveis } = d;
  const { endereco: end } = e;
  const n = ativos.length;
  const encerrados = imoveis.filter((i) => i.encerrado);
  const lista = [...ativos].sort(ORDENS.recentes);

  const corpo = html`<section class="hero faixa" id="topo">${mapaInicio(d)}
<div class="fala"><h1>Imóveis em Cravinhos, <span>bairro por bairro</span></h1>${n ? html`<p class="sub">Toque em um bairro do mapa para ver o que está para alugar ou à venda.</p>
<noscript><p class="sub">Para usar o mapa e a busca, ative o JavaScript. Os imóveis estão na lista abaixo.</p></noscript>
${busca(d)}` : html`<p class="sub">Diga o que você procura e continuamos a conversa pelo WhatsApp.</p><div class="busca">${zap(d, msg.geral(), 'Dizer o que procuro')}</div>`}
<p class="quer">Quer vender ou alugar o seu imóvel? <a href="#avaliacao">Pedir avaliação</a></p><div class="bandeja" id="bandeja"></div></div>
<p class="credito m">${n > 0 && 'O mapa mostra o bairro. O endereço exato informamos ao agendar a visita. '}Mapa: <a href="${OSM}">© colaboradores do OpenStreetMap</a></p></section>
<section class="carmelo faixa" id="jardim-carmelo"><figure><img src="img/jardim-carmelo.webp" width="604" height="330" decoding="async" alt="Arte do Jardim Carmelo, bairro planejado: logotipo com uma árvore sobre fundo de céu e vegetação"><figcaption>Imagem de divulgação do empreendimento</figcaption></figure><div><h2>Lotes no Jardim Carmelo</h2><p>Um bairro planejado em Cravinhos, com a nossa participação na comercialização.</p><ul><li>Lotes residenciais</li><li>Área comercial integrada</li><li>Ao lado do Jardim das Acácias</li></ul>${zap(d, msg.lotes(), 'Consultar lotes', 'bt b')}</div></section>
<section class="cat faixa" id="imoveis"><div class="cab"><h2 tabindex="-1" id="t-imoveis">Imóveis anunciados</h2>${n > 0 && html`<p id="conta">${nImoveis(n)}</p>`}<button class="elo" type="button" id="limpa" hidden>Limpar busca</button>${n > 12 && html`<div class="ordem so-js"><label for="ordem">Ordenar por</label><select id="ordem" autocomplete="off"><option value="recentes">Mais recentes</option><option value="menor">Menor preço</option><option value="maior">Maior preço</option></select></div>`}</div><p class="oculto" role="status" id="achados"></p><div id="grupos">${n > 0 && html`<ul class="rua" id="rua">${lista.map((i) => cartao(d, i, '', 361))}<li class="anuncie">${textura(d)}<div><h3>Quer vender ou alugar o seu imóvel?</h3><p>Avaliamos e indicamos o valor.</p></div><a class="bt v" href="#avaliacao">Pedir avaliação</a></li></ul>`}
${n
    ? html`<div class="nada" id="nada" hidden><h3>Não há imóvel anunciado com estas características</h3><p>Diga o que você procura e continuamos a conversa pelo WhatsApp.</p><div>${zap(d, msg.procura({}), 'Dizer o que procuro', 'bt', ' id="procuro"')}<button class="bt l" type="button" data-limpa>Limpar busca</button></div></div>`
    : html`<div class="nada"><h3>Nenhum imóvel anunciado no momento</h3><p>Diga o que você procura e continuamos a conversa pelo WhatsApp.</p><div>${zap(d, msg.geral(), 'Dizer o que procuro')}</div></div>`}${encerrados.length > 0 && html`
<section class="passado" id="passado" aria-labelledby="t-passado"><h3 id="t-passado">Já alugados ou vendidos</h3><ul>${encerrados.map((i) => cartao(d, i, '', 178, 'h4'))}</ul></section>`}
</div></section>
<section class="serv sec faixa"><h2>O que fazemos</h2><dl><div>${DESENHOS.venda}<dt>Venda e locação</dt><dd>Casas, apartamentos, imóveis comerciais e lotes, para quem compra, vende ou aluga.</dd></div><div>${DESENHOS.valor}<dt>Avaliação de imóveis</dt><dd>Indicamos o valor do imóvel para venda, para locação ou para atualização.</dd></div><div>${DESENHOS.papel}<dt>Regularização de documentos</dt><dd>Cuidamos de certidões, impostos e pendências do imóvel.</dd></div><div>${DESENHOS.chave}<dt>Administração de imóveis</dt><dd>Cuidamos da locação para o proprietário que prefere não fazer isso sozinho.</dd></div></dl></section>
<section class="aval sec faixa" id="avaliacao">${textura(d)}<div class="t"><h2>Quanto vale o seu imóvel?</h2><p>Avaliamos para venda, para locação ou para atualizar o valor de mercado.</p><p>A responsável técnica é Renata de Carvalho Otero, avaliadora credenciada no CRECI-SP.</p><div class="bolha so-js" id="bolha" aria-hidden="true"></div></div>
<noscript>${zap(d, msg.avaliacaoCurta(), 'Pedir avaliação', 'bt v')}</noscript>
<form class="so-js" id="fa" novalidate aria-label="Pedir avaliação">
<fieldset class="campo w"><legend>Para que você precisa da avaliação?</legend><div class="seg"><label><input type="radio" name="fim" value="Quero vender." checked><span>Vender</span></label><label><input type="radio" name="fim" value="Quero alugar."><span>Alugar</span></label><label><input type="radio" name="fim" value="Quero saber o valor de mercado."><span>Saber o valor de mercado</span></label></div></fieldset>
<div class="campo"><label for="at">Tipo de imóvel</label><select id="at"><option>Casa</option><option>Apartamento</option><option>Terreno</option><option>Sala ou salão comercial</option><option>Chácara ou sítio</option></select></div>
<div class="campo"><label for="ab">Bairro</label><input id="ab" placeholder="Ex.: Jardim Alvorada" autocomplete="off" maxlength="80" required aria-describedby="eb"><p class="er" id="eb">Informe o bairro do imóvel.</p></div>
<div class="campo w"><label for="aa">Área aproximada (opcional)</label><input id="aa" placeholder="Ex.: 250 m² de terreno" autocomplete="off" maxlength="80"></div>
<div class="campo w"><label for="an">Seu nome</label><input id="an" autocomplete="name" maxlength="80" required aria-describedby="en"><p class="er" id="en">Informe o seu nome.</p></div>
<p class="w resumo" id="fa-resumo" role="alert"></p><div class="w"><button class="bt v">Pedir avaliação${novaAba}</button></div><p class="w nota">O WhatsApp abre com a mensagem pronta. Você confere e envia. Este site não guarda os dados do formulário. Eles vão apenas na mensagem que você enviar.</p><p class="w nota" data-zap-falhou role="status"></p></form></section>
<section class="sobre" id="sobre">${recorteEscritorio(d)}<div class="faixa"><div class="tx"><h2>Estamos na Praça do Itamarati, em Cravinhos</h2><p>A Carvalho e Otero Imóveis foi inaugurada em setembro de 2022.</p><p>Os sócios são Renata de Carvalho Otero, responsável técnica, e Carlos Donizeti Joanon Otero, o Ponta.</p><p>CRECI-SP ${e.creci}</p><a class="bt l" href="https://www.google.com/maps/dir/?api=1&destination=${end.latitude},${end.longitude}" target="_blank" rel="noopener">Como chegar${novaAba}</a></div></div></section>
<section class="contato sec faixa" id="contato"><h2>Fale conosco</h2><div class="num zapao"><p>WhatsApp</p>${zap(d, msg.geral(), e.whatsapp.texto, 'n')}${zap(d, msg.geral(), 'Falar no WhatsApp', 'bt b')}</div><div class="num"><p>Telefone</p><a class="n" href="tel:${e.telefone.numero}">${e.telefone.texto}</a><a class="bt l" href="tel:${e.telefone.numero}">Ligar<span class="oculto"> para ${e.telefone.texto}</span></a></div>
<div class="ende"><div><p class="rot">Escritório</p><address>${end.rua}. ${end.referencia}, ${end.bairro}, ${end.cidade}, ${end.uf}</address></div><div><p class="rot">Instagram</p><a class="elo" href="https://www.instagram.com/${e.instagram}/" target="_blank" rel="noopener">@${e.instagram}${novaAba}</a></div></div></section>`;

  return pagina(d, {
    raiz: '',
    caminho: '',
    titulo: 'Imóveis para alugar e comprar em Cravinhos | Carvalho e Otero',
    descricao: `Casas, apartamentos e imóveis comerciais para alugar e comprar em Cravinhos, SP. Veja por bairro e fale conosco pelo WhatsApp. CRECI-SP ${e.creci}.`,
    og: {
      titulo: 'Imóveis em Cravinhos, bairro por bairro',
      descricao: n ? 'Veja no mapa o que está para alugar ou à venda.' : `Venda, locação, avaliação e administração de imóveis em ${end.cidade}, ${end.uf}.`,
      imagem: 'img/og/inicio.jpg',
      alt: n ? 'Mapa de Cravinhos com os bairros onde há imóveis anunciados' : 'Mapa de Cravinhos',
    },
    ld: ldInicio(e),
    pular: ['#imoveis', 'Pular para os imóveis'],
    antes: antes(d),
    corpo,
    barra: html`<a class="bt v rapido" href="${linkZap(e.whatsapp.numero, msg.geral())}" target="_blank" rel="noopener">Falar no WhatsApp${novaAba}</a>`,
    script: 'inicio',
  });
}

/** A busca só oferece tipos que existem no cadastro. */
function busca({ ativos }) {
  const tipos = Object.entries(TIPOS).filter(([t]) => ativos.some((i) => i.tipo === t));
  return html`<form class="busca so-js" id="busca" aria-label="Buscar imóveis" autocomplete="off"><fieldset class="campo w"><legend class="oculto">Finalidade</legend><div class="seg"><label><input type="radio" name="quero" value="" checked><span>Todos</span></label><label><input type="radio" name="quero" value="alugar"><span>Alugar</span></label><label><input type="radio" name="quero" value="comprar"><span>Comprar</span></label></div></fieldset>
<div class="campo"><label for="tipo">Tipo de imóvel</label><select id="tipo" name="tipo"><option value="">Todos os tipos</option>${tipos.map(([v, t]) => html`<option value="${v}">${t.opcao}</option>`)}</select></div>
<div class="campo"><label for="dorm">Dormitórios</label><select id="dorm" name="dorm"><option value="0">Todos</option><option value="1">1 ou mais</option><option value="2">2 ou mais</option><option value="3">3 ou mais</option></select><p class="sem-dorm" id="sem-dorm" hidden></p></div>
<button class="bt" id="ver">Ver ${nImoveis(ativos.length)}</button></form>`;
}

function ldInicio(e) {
  const b = e.urlBase, end = e.endereco;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'RealEstateAgent', '@id': `${b}#imobiliaria`, name: e.nome, legalName: e.razaoSocial, url: b,
        telephone: [`+55 ${e.telefone.texto.replace(/[()]/g, '')}`, `+55 ${e.whatsapp.texto.replace(/[()]/g, '')}`],
        taxID: e.cnpj,
        identifier: { '@type': 'PropertyValue', propertyID: 'CRECI-SP', value: e.creci },
        foundingDate: '2022',
        address: { '@type': 'PostalAddress', streetAddress: `${end.rua}, ${end.bairro}`, addressLocality: end.cidade, addressRegion: end.uf, postalCode: end.cep, addressCountry: 'BR' },
        geo: { '@type': 'GeoCoordinates', latitude: end.latitude, longitude: end.longitude },
        areaServed: { '@type': 'City', name: end.cidade },
        sameAs: [`https://www.instagram.com/${e.instagram}/`],
      },
      { '@type': 'WebSite', '@id': `${b}#site`, url: b, name: e.nome, inLanguage: 'pt-BR', publisher: { '@id': `${b}#imobiliaria` } },
    ],
  };
}
