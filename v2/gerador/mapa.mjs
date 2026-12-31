import { cru, html } from './html.mjs';
import { nImoveis } from '../js/regras.js';

const pct = (n) => `${(n * 100).toFixed(2)}%`;
export const px = (m, x) => pct((x - m.vb[0]) / m.vb[2]);
export const py = (m, y) => pct((y - m.vb[1]) / m.vb[3]);

const quadras = (m) => m.aneis.map((d, i) => `<path style="--i:${i}" d="${d}"/>`).join('');
const estradas = (m) =>
  `<linearGradient id="est" gradientUnits="userSpaceOnUse" x1="-900" x2="-520" y1="0" y2="0"><stop stop-color="#c9d4db" stop-opacity="0"/><stop offset="1" stop-color="#c9d4db"/></linearGradient>` +
  `<g id="vias"><path fill="none" stroke="url(#est)" stroke-width="1.3" d="${m.estradas}"/><path fill="none" stroke="#8ea2b0" stroke-width="3" d="${m.rodovia}"/></g>`;

/** Mapa principal: desenha a cidade uma vez; as outras cópias da página usam <use>. */
export function mapaInicio({ mapa: m, bairros, ativos }) {
  const com = bairros.filter((b) => ativos.some((i) => i.bairro === b.id));
  const [ox, oy] = m.escritorio;
  const defs = com.map((b) => `<path id="b-${b.id}" d="${m.bairros[b.id].d}"/>`).join('');
  return html`<div class="mapa" id="mapa" role="group" aria-label="${com.length ? 'Mapa de Cravinhos com imóveis por bairro' : 'Mapa de Cravinhos'}"${com.length > 0 && html` aria-describedby="mapa-ajuda"`}>
<svg viewBox="${m.vb.join(' ')}" aria-hidden="true"><defs>${cru(defs)}</defs>${cru(estradas(m).replace(/^(<linearGradient.*?<\/linearGradient>)/, '<defs>$1</defs>'))}<g id="quadras" class="q">${cru(quadras(m))}</g>${com.map((b, n) => html`<use class="b" data-b="${b.id}" style="--n:${n}" href="#b-${b.id}"/>`)}</svg>
${com.length > 0 && html`<p class="oculto" id="mapa-ajuda">Use Tab para passar pelos bairros e Enter para escolher.</p>`}
${com.map((b, n) => {
    const total = ativos.filter((i) => i.bairro === b.id).length;
    const h = b.haste;
    return html`${h && html`<i class="haste ${h[3]}" style="--n:${n};left:${px(m, h[0])};top:${py(m, h[1])};${h[3] === 'v' ? 'height' : 'width'}:${pct(h[2] / m.vb[h[3] === 'v' ? 3 : 2])}"></i>`}<button class="placa${h ? ' desce' : ''}${h && h[3] === 'h' && com.some((x) => x.haste && x.nome.length > 16) ? ' longa' : ''}" type="button" data-b="${b.id}" aria-pressed="false" style="--n:${n};left:${px(m, b.placa[0])};top:${py(m, b.placa[1])}"><span class="nome">${b.nome}</span><span class="oculto">, </span><small>${nImoveis(total)}</small></button>
`;
  })}<i class="haste seca nosso" style="--n:3;left:${px(m, ox)};top:${py(m, oy - 130)};height:${pct(130 / m.vb[3])}"></i><span class="casa-nossa nosso" style="left:${px(m, ox)};top:${py(m, oy)}"></span><span class="rotulo nosso" style="left:${px(m, ox)};top:${py(m, oy - 130)}">Nosso escritório</span>
</div>`;
}

/** Recorte da seção "quem somos", centrado no escritório. Só CSS, sem JavaScript. */
export function recorteEscritorio({ mapa: m }) {
  const fx = (m.escritorio[0] - m.vb[0]) / m.vb[2];
  const fy = (m.escritorio[1] - m.vb[1]) / m.vb[2];
  return html`<div class="recorte" role="img" aria-label="Mapa com o nosso escritório, no Jardim Itapuã"><svg viewBox="${m.vb.join(' ')}" aria-hidden="true" style="--fx:${fx.toFixed(4)};--fy:${fy.toFixed(4)}"><use href="#vias"/><use href="#quadras"/></svg><span class="casa-nossa"></span><span class="placa parada">Nosso escritório</span></div>`;
}

export const forma = (m, id, k) => {
  const c = m.bairros[id].caixa, p = 4;
  return html`<svg class="forma" viewBox="${c[0] - p} ${c[1] - p} ${c[2] - c[0] + 2 * p} ${c[3] - c[1] + 2 * p}" style="width:${((c[2] - c[0]) * k).toFixed(0)}px" aria-hidden="true"><use href="#b-${id}"/></svg>`;
};

const FUNDO = [-1400, -960, 2070, 1700];
/** img/mapa.svg: a cidade em azul-claro, usada pelas páginas de imóvel e pela 404. */
export const mapaClaro = (m) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${FUNDO.join(' ')}"><!-- (c) colaboradores do OpenStreetMap, ODbL -->${estradas(m)}<g fill="#c8d6e1">${m.aneis.map((d) => `<path d="${d}"/>`).join('')}</g></svg>\n`;

/** O bairro do imóvel no centro da janela. O SVG se ajusta sozinho ao espaço. */
export function mapaBairro(m, id, raiz) {
  const c = m.bairros[id].caixa;
  const w = (c[2] - c[0]) / 0.62, h = (c[3] - c[1]) / 0.62;
  const vb = [(c[0] + c[2]) / 2 - w / 2, (c[1] + c[3]) / 2 - h / 2, w, h].map((n) => n.toFixed(1));
  return html`<svg class="bairro" viewBox="${vb.join(' ')}" style="--w:${w.toFixed(0)}" aria-hidden="true"><image href="${raiz}img/mapa.svg" x="${FUNDO[0]}" y="${FUNDO[1]}" width="${FUNDO[2]}" height="${FUNDO[3]}"/><path fill="#b6d433" d="${m.bairros[id].d}"/></svg>`;
}
