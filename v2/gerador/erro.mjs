import { html } from './html.mjs';
import { novaAba, pagina, zap } from './pecas.mjs';
import { linkZap, msg } from '../js/regras.js';

/** A 404 é servida em qualquer profundidade: os caminhos partem da raiz do site, nunca da página. */
export function erro404(d) {
  const { empresa: e } = d;
  const raiz = new URL(e.urlBase).pathname;
  return pagina(d, {
    raiz,
    caminho: '404.html',
    titulo: `Página não encontrada | ${e.nome}`,
    descricao: 'O imóvel pode ter saído do site ou o link pode estar incompleto.',
    pular: ['#conteudo', 'Pular para o conteúdo'],
    corpo: html`<section class="perdida faixa"><div><h1>Esta página não existe mais</h1><p>O imóvel pode ter saído do site ou o link pode estar incompleto.</p><div class="bts"><a class="bt" href="${raiz}#imoveis">Ver imóveis</a>${zap(d, msg.geral(), 'Falar no WhatsApp', 'bt l')}</div></div><img src="${raiz}img/mapa.svg" width="2070" height="1700" alt=""></section>`,
    barra: html`<a class="bt v rapido" href="${linkZap(e.whatsapp.numero, msg.geral())}" target="_blank" rel="noopener">Falar no WhatsApp${novaAba}</a>`,
    script: 'comum',
  });
}
