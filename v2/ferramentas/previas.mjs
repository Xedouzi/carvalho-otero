// Cria as imagens 1200x630 que aparecem quando o link vai no WhatsApp. Precisa do Google Chrome.
// Uso: node ferramentas/previas.mjs          (todas)
//      node ferramentas/previas.mjs id       (só um imóvel, ou "inicio")
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lerDados } from '../gerador/dados.mjs';
import { html } from '../gerador/html.mjs';
import { mapaBairro, px, py } from '../gerador/mapa.mjs';
import { gravar, montarSite } from '../gerar.mjs';
import { abrirChrome } from './chrome.mjs';
import { servir } from './servir.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const d = lerDados(RAIZ);
const so = process.argv[2];
const m = d.mapa;

const deImovel = (i, b) => {
  const f = i.fotos[0], escala = Math.min(1, 560 / f.w); // nunca aumenta a foto
  return html`<style>
.og{display:flex}.lado{width:${Math.round(f.w * escala)}px;margin-left:${f.h * escala >= 540 ? 0 : 48}px;height:630px;display:flex;flex-direction:column;justify-content:flex-end}
.lado img{width:100%;max-height:630px;object-fit:cover}.vista{margin-left:${f.h * escala >= 540 ? 8 : 48}px;height:630px}
.placa{font-size:44px;padding:20px 26px!important}.marca{position:absolute;right:0;bottom:0;background:#fff;padding:26px 36px 24px}.marca img{width:330px}.placa{max-width:none!important;white-space:nowrap}.osm-og{position:absolute;right:16px;top:14px;background:#fff;padding:5px 9px;font-size:18px;line-height:1.2;color:#4a5d6a}
</style><div class="og"><div class="lado"><img src="${b}${f.src}"></div><div class="vista">${mapaBairro(m, i.bairro, b)}<span class="placa parada">${i.nomeBairro}</span></div><div class="marca"><img src="${b}img/logo.svg"></div><span class="osm-og">© colaboradores do OpenStreetMap</span></div>`;
};

const doInicio = (b) => {
  const com = d.bairros.filter((x) => d.ativos.some((i) => i.bairro === x.id));
  return html`<style>
.cid{position:absolute;width:850px;left:395px;top:-80px}.cid svg{width:100%;overflow:visible}.cid .placa{font-size:27px;padding:12px 16px!important}
h1{position:absolute;left:56px;top:300px;font-size:74px;width:480px}.og>img{position:absolute;left:56px;top:56px;width:300px}.placa{max-width:none!important;white-space:nowrap}.osm-og{position:absolute;left:58px;bottom:24px;font-size:18px;line-height:1.2;color:#4a5d6a}
</style><div class="og"><div class="cid"><svg viewBox="${m.vb.join(' ')}"><path fill="none" stroke="#8ea2b0" stroke-width="3" d="${m.rodovia}"/><g fill="#184971">${m.aneis.map((x) => html`<path d="${x}"/>`)}</g>${com.map((x) => html`<path fill="#f28c3f" d="${m.bairros[x.id].d}"/>`)}</svg>${com.map((x) => html`<span class="placa parada" style="left:${px(m, x.placa[0])};top:${py(m, x.placa[1])}">${x.nome}</span>`)}</div><img src="${b}img/logo.svg"><h1>Imóveis em Cravinhos, bairro por bairro</h1><span class="osm-og">Mapa: © colaboradores do OpenStreetMap</span></div>`;
};

const alvos = [{ id: 'inicio' }, ...d.imoveis].filter((x) => !so || x.id === so);
if (!alvos.length) { console.error(`Não encontrei "${so}" em imoveis.json.`); process.exit(1); }
const s = await servir(), c = await abrirChrome();
try {
  const p = await c.pagina();
  await p.tela(1200, 630);
  mkdirSync(join(RAIZ, 'img/og'), { recursive: true });
  for (const x of alvos) {
    await p.ir(`${s.url}404.html`);
    const corpo = String(x.fotos ? deImovel(x, s.url) : doInicio(s.url));
    await p.js(`document.body.innerHTML=${JSON.stringify(`<style>body{overflow:hidden}.og{position:relative;width:1200px;height:630px;overflow:hidden;background:#fff}</style>${corpo}`)};document.fonts.ready.then(()=>Promise.all([...document.images].map(i=>i.decode()))).then(()=>new Promise(r=>setTimeout(r,400)))`);
    writeFileSync(join(RAIZ, `img/og/${x.id}.jpg`), await p.foto());
    console.log(`img/og/${x.id}.jpg`);
  }
} finally {
  await c.fechar();
  s.fechar();
}
gravar(montarSite(lerDados(RAIZ)));
