import { html } from './html.mjs';
import { mapaBairro } from './mapa.mjs';
import { botaoSalvar, cartao, foto, novaAba, OSM, pagina, selo, zap } from './pecas.mjs';
import { linkZap, msg, parcela, reais, TIPOS } from '../js/regras.js';

const raiz = '../../';
const AVISO = 'O endereço exato informamos ao agendar a visita.';

export function imovel(d, i) {
  const { empresa: e, mapa } = d;
  const alugar = i.negocio === 'alugar';
  const varias = i.fotos.length > 1;
  const ficha = Object.entries(i.ficha);
  // Os três primeiros itens da ficha sobem para junto do preço; o resto fica na tabela.
  const destaques = ficha.slice(0, 3);
  const resto = ficha.slice(3);
  const pedirFotos = !i.encerrado && i.fotos.length <= 3;
  const outros = d.ativos.filter((x) => x.id !== i.id)
    .sort((a, b) => (b.bairro === i.bairro) - (a.bairro === i.bairro) || (b.negocio === i.negocio) - (a.negocio === i.negocio))
    .slice(0, 3);

  const acao = i.encerrado
    ? { texto: msg.encerrado(i), rotulo: 'Dizer o que procuro' }
    : { texto: msg.interesse(i), rotulo: 'Tenho interesse' };

  const visita = html`<section class="visita"><h2 id="visita">Visite este imóvel</h2><p>Escolha o dia e o período de sua preferência. Confirmamos a visita pelo WhatsApp.</p><noscript>${zap(d, msg.visita(i), 'Agendar visita', 'bt sem-form')}</noscript><form class="so-js" id="fv" novalidate aria-label="Agendar visita"><div class="campo w"><label for="dia">Dia de preferência</label><input type="date" id="dia" required aria-describedby="ed"><p class="er" id="ed">Escolha uma data a partir de hoje.</p></div><fieldset class="campo w"><legend>Período</legend><div class="seg"><label><input type="radio" name="per" value="manhã" checked><span>Manhã</span></label><label><input type="radio" name="per" value="tarde"><span>Tarde</span></label></div></fieldset><button class="bt w">Agendar visita${novaAba}</button><p class="w credito">A visita só fica marcada depois da nossa confirmação.</p><p class="w credito" data-zap-falhou role="status"></p></form></section>`;

  const pedir = pedirFotos && html`<div class="pedir"><h3>Veja os outros ambientes</h3><p>Peça mais fotos pelo WhatsApp ou agende uma visita.</p>${zap(d, msg.maisFotos(i), 'Pedir mais fotos', 'bt l')}</div>`;
  const corpoImovel = resto.length
    ? html`<div class="corpo faixa"><section><h2>Características</h2><dl class="ficha"><div><dt>Bairro</dt><dd>${i.nomeBairro}</dd></div>${resto.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>${pedir}</section>${!i.encerrado && visita}</div>`
    : !i.encerrado && html`<div class="corpo curto faixa">${visita}${pedir}</div>`;

  const onde = `${i.nomeBairro}, Cravinhos.${i.encerrado ? '' : ` ${AVISO}`}`;
  const corpo = html`<p class="volta faixa"><a class="elo" href="${raiz}#imoveis" data-volta>Voltar aos imóveis</a></p>
<nav class="fio faixa" aria-label="Você está em"><ol><li><a href="${raiz}">Início</a></li><li><a href="${raiz}#imoveis" data-volta>Imóveis</a></li><li aria-current="page">${i.titulo}</li></ol></nav>
<div class="palco${varias ? ' muitas' : ''}" style="--nat:${i.fotos[0].w}px"><section class="fotos" aria-label="Fotos do imóvel"><ul class="trilho"${varias && html` tabindex="0"`}>${i.fotos.map((f, n) => html`<li${varias && html` style="--w:${f.w};--h:${f.h}"`}>${foto(f, raiz, f.w, n ? 'loading="lazy"' : 'fetchpriority="high"')}</li>`)}</ul>${varias && html`<div class="contas so-js"><p id="ct" aria-live="polite">Foto 1 de ${i.fotos.length}</p><button class="bt l" type="button" id="ant" aria-label="Foto anterior">Anterior</button><button class="bt l" type="button" id="pro" aria-label="Próxima foto">Próxima</button></div>`}</section>
<section class="dados">${selo(i)}<h1>${i.titulo}</h1>${!i.encerrado && html`<p class="valor">${i.valor}<small>${i.nota || (i.aceitaFinanciamento ? 'Aceita financiamento' : '')}</small></p>`}<p class="desc">${i.descricao}</p>
<dl class="destaques">${destaques.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>
${i.encerrado
    ? html`<div class="fim-aviso"><h2>Este imóvel já foi ${i.status}</h2><p>Diga o que você procura ou veja os outros imóveis anunciados.</p>${zap(d, acao.texto, acao.rotulo)}<a class="bt l" href="${raiz}#imoveis">Ver imóveis</a></div>`
    : html`<div class="acoes">${zap(d, acao.texto, acao.rotulo)}<a class="bt l" href="#visita">Agendar visita</a><button class="bt l so-js" type="button" id="comp">Compartilhar</button></div><div class="mais">${botaoSalvar(i)}</div><p class="so-js link" id="comp-aviso" role="status"></p>`}
<p class="so-cel">${onde}</p></section>
<section class="janela" aria-label="Localização: ${i.nomeBairro}, Cravinhos"><div class="vista">${mapaBairro(mapa, i.bairro, raiz)}<span class="placa parada">${i.nomeBairro}</span><a class="osm" href="${OSM}">© colaboradores do OpenStreetMap</a></div><p class="aviso">${onde} <span class="credito">Mapa: <a href="${OSM}">© colaboradores do OpenStreetMap</a></span></p></section></div>
${corpoImovel}
${i.temPreco && !alugar && simulador(i)}
${outros.length > 0 && html`<section class="outros faixa"><h2>${outros.every((x) => x.negocio === i.negocio) ? (alugar ? 'Outros imóveis para alugar' : 'Outros imóveis à venda') : 'Outros imóveis em Cravinhos'}</h2><ul>${outros.map((x) => cartao(x, raiz, 220, 'h3'))}</ul></section>`}`;

  return pagina(d, {
    raiz,
    caminho: i.caminho,
    titulo: i.tituloPagina,
    descricao: i.descricaoPagina,
    og: {
      titulo: i.encerrado ? `${i.titulo} (${i.fim})` : `${i.titulo}, ${i.precoTexto}`,
      descricao: i.descricao,
      imagem: i.imagemOg,
      alt: i.fotos[0].descricao,
    },
    ld: ld(e, i),
    pular: ['#conteudo', 'Pular para o conteúdo'],
    corpo,
    barra: html`<a class="bt v rapido fixo" href="${linkZap(e.whatsapp.numero, acao.texto)}" target="_blank" rel="noopener">${acao.rotulo}${novaAba}</a>`,
    barraFixa: true,
    dados: { atual: { id: i.id, titulo: i.titulo, precoTexto: i.precoTexto, conversa: i.conversa, link: i.link, preco: i.temPreco ? i.preco : 0 } },
    script: 'imovel',
  });
}

function simulador(i) {
  const p = parcela({ preco: i.preco, entrada: 20, anos: 30, juros: 11 });
  return html`<section class="simula faixa"><div><h2>Simule o financiamento</h2><p>Altere a entrada, o prazo e os juros para ter uma ideia da parcela.</p><div class="controles so-js"><div class="campo"><div class="par"><label for="ent">Entrada</label><output id="oe" for="ent">20%, ${reais(p.valorEntrada)}</output></div><input type="range" id="ent" min="0" max="80" step="5" value="20" autocomplete="off"></div><div class="campo"><div class="par"><label for="pra">Prazo</label><output id="op" for="pra">30 anos</output></div><input type="range" id="pra" min="5" max="35" step="5" value="30" autocomplete="off"></div><div class="campo" id="cj"><label for="jur">Juros ao ano (%)</label><input id="jur" inputmode="decimal" value="11" maxlength="6" autocomplete="off" aria-describedby="ej aj"><p class="er" id="ej">Informe uma taxa entre 0 e 30. Exemplo: 11,5.</p><p id="aj">11% é apenas um ponto de partida. Use a taxa informada pelo seu banco.</p></div></div></div><div class="res"><p>Parcela estimada</p><b id="par">${reais(p.valor)}</b><p id="det">por mês. Valor financiado: ${reais(p.financiado)}, em ${p.meses} parcelas.</p><p class="oculto" role="status" id="fala-parcela"></p><p class="leg">Esta é uma estimativa, não uma proposta de crédito. A conta usa parcelas fixas (tabela Price) e não inclui seguros, taxas nem correção do saldo. O valor real e a aprovação dependem do banco.</p>${!i.aceitaFinanciamento && html`<p class="leg">Consulte-nos sobre as condições de financiamento deste imóvel.</p>`}</div></section>`;
}

/** Dados estruturados. Rua, número e coordenada do imóvel nunca entram aqui. */
function ld(e, i) {
  const base = e.urlBase;
  // Terreno e lote não têm tipo próprio no schema.org: são um lugar com área.
  const terra = i.tipo === 'terreno' || i.tipo === 'lote';
  const tipo = { casa: 'House', apartamento: 'Apartment', terreno: 'Place', lote: 'Place' }[i.tipo] || 'Accommodation';
  const categoria = i.categoria || (i.tipo === 'chacara' ? TIPOS.chacara.opcao : '');
  const area = i.area && { value: i.area, unitCode: 'MTK' };
  const usados = /^(Dormitórios?|Banheiros?|Área.*|Garagem.*)$/;
  const item = (name, value) => ({ '@type': 'LocationFeatureSpecification', name, value });
  const extras = Object.entries(i.ficha).filter(([k]) => !usados.test(k)).map(([k, v]) =>
    v === 'Sim' ? item(k, true) : /^\d+$/.test(v) ? item(k, Number(v)) : item(`${k} ${v.toLowerCase()}`, true));
  const garagem = Object.entries(i.ficha).find(([k]) => k.startsWith('Garagem'));
  if (i.vagas) extras.push(item('Vagas de garagem', i.vagas));
  else if (garagem) extras.push(item(`Garagem ${garagem[1].toLowerCase()}`, true));
  const preco = i.negocio === 'comprar'
    ? { businessFunction: 'http://purl.org/goodrelations/v1#Sell', ...(i.temPreco && { price: i.preco, priceCurrency: 'BRL' }) }
    : {
      businessFunction: 'http://purl.org/goodrelations/v1#LeaseOut',
      ...(i.temPreco && { priceSpecification: {
        '@type': 'UnitPriceSpecification', price: i.preco, priceCurrency: 'BRL', unitCode: 'MON', unitText: 'mês',
        ...(i.maisIptu && { description: 'Por mês, mais IPTU' }),
      } }),
    };
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'RealEstateListing', '@id': i.link, url: i.link, name: i.titulo, description: i.descricao,
        inLanguage: 'pt-BR', datePosted: i.publicado, image: i.fotos.map((f) => base + f.src),
        mainEntity: {
          '@type': tipo,
          name: i.titulo,
          ...(categoria && !terra && { accommodationCategory: categoria }),
          address: { '@type': 'PostalAddress', streetAddress: i.nomeBairro, addressLocality: 'Cravinhos', addressRegion: 'SP', addressCountry: 'BR' },
          ...(i.andar && { floorLevel: i.andar }),
          ...(area && (terra || i.tipo === 'chacara'
            ? { additionalProperty: [{ '@type': 'PropertyValue', name: 'Área', ...area }] }
            : { floorSize: { '@type': 'QuantitativeValue', ...area } })),
          ...(i.dorm && !terra && { numberOfBedrooms: i.dorm }),
          ...(i.banheiros && !terra && { numberOfBathroomsTotal: i.banheiros }),
          ...(extras.length && { amenityFeature: extras }),
        },
        ...(!i.encerrado && {
          offers: {
            '@type': 'Offer', ...preco, availability: 'https://schema.org/InStock',
            offeredBy: { '@type': 'RealEstateAgent', '@id': `${base}#imobiliaria`, name: e.nome, url: base },
          },
        }),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Início', item: base },
          { '@type': 'ListItem', position: 2, name: 'Imóveis', item: `${base}#imoveis` },
          { '@type': 'ListItem', position: 3, name: i.titulo },
        ],
      },
    ],
  };
}
