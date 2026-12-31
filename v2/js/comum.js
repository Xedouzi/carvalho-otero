// Menu, imóveis salvos e barra de contato. Vale para todas as páginas.
import { lerSalvos, linkZap, msg } from './regras.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const D = JSON.parse($('#dados').textContent);
const CHAVE = 'co-salvos';
const porId = new Map(D.imoveis.map((i) => [i.id, i]));

// Toque duplo: o segundo clique, no mesmo ponto ou no mesmo botão, não conta.
const UMA_VEZ = '.placa, .b, .salvar, .abre, [data-remover], [data-abre-salvos], a[href*="wa.me"], form .bt, #comp';
let ultimo = { t: -1e9 };
addEventListener('click', (e) => {
  const alvo = e.target.closest(UMA_VEZ);
  const igual = e.detail ? Math.hypot(e.clientX - ultimo.x, e.clientY - ultimo.y) < 14 : alvo && alvo === ultimo.alvo;
  if (e.timeStamp - ultimo.t < 450 && igual) { e.preventDefault(); e.stopImmediatePropagation(); return; }
  if (alvo) ultimo = { t: e.timeStamp, x: e.clientX, y: e.clientY, alvo };
}, true);

export const suave = () => (matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth');
export const dizer = (texto) => { $('#aviso').textContent = texto; };

/** Cria elemento com texto seguro: el('a', { href }, 'texto', filho). */
export function el(tag, atributos = {}, ...filhos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(atributos)) e.setAttribute(k, v);
  e.append(...filhos);
  return e;
}

export const mini = (i) =>
  el('a', { class: 'mini', href: D.raiz + i.caminho },
    el('img', { src: D.raiz + i.foto, alt: '', width: 76, height: 76 }),
    el('span', {}, el('b', {}, i.valor), el('span', {}, i.titulo)));

/** Abre o WhatsApp e deixa a saída à vista, caso o navegador bloqueie. */
export function abrirZap(texto, form) {
  open(linkZap(D.zap, texto), '_blank', 'noopener');
  $('[data-zap-falhou]', form).textContent = D.semZap;
}

/** Marca o campo com erro ou limpa. Devolve true se há erro. */
export function marcar(campo, ruim) {
  campo.closest('.campo').classList.toggle('ruim', ruim);
  campo.setAttribute('aria-invalid', ruim);
  return ruim;
}

// ---- Salvos ----
let salvos = [], guarda = true, retirados = 0;
function lerGuardados() {
  let cru = null;
  try { cru = localStorage.getItem(CHAVE); } catch { guarda = false; }
  const r = lerSalvos(cru, [...porId.keys()], D.antigos);
  salvos = r.ids;
  if (r.retirados) { retirados = r.retirados; gravar(); }
}
function gravar() {
  try { localStorage.setItem(CHAVE, JSON.stringify(salvos)); guarda = true; } catch { guarda = false; }
}
function alternar(id) {
  const tinha = salvos.includes(id);
  salvos = tinha ? salvos.filter((x) => x !== id) : [...salvos, id];
  gravar();
  return tinha;
}

const barra = $('#barra'), dialogo = $('#salvos'), avisoLista = $('#salvos-aviso');
function pintar() {
  const lista = salvos.map((id) => porId.get(id)), n = lista.length;
  $$('.salvar').forEach((b) => {
    const s = salvos.includes(b.dataset.salvar);
    b.setAttribute('aria-pressed', s);
    $('span', b).textContent = s ? 'Salvo' : 'Salvar';
  });
  $$('[data-n]').forEach((e) => { e.textContent = n ? ` (${n})` : ''; });
  $('p', barra).textContent = n ? (n === 1 ? '1 imóvel salvo' : `${n} imóveis salvos`) : '';
  barra.classList.toggle('tem', n > 0);
  $('#lista').replaceChildren(...(n
    ? lista.map((i) => el('li', {}, mini(i), el('button', { class: 'elo', type: 'button', 'data-remover': i.id, 'aria-label': `Remover dos salvos: ${i.titulo}` }, 'Remover')))
    : [el('li', {}, 'Você ainda não salvou nenhum imóvel. Toque em Salvar nos que chamarem sua atenção e envie todos de uma vez.')]));
  $('#envia').hidden = !n;
  $('#sem-salvos').hidden = !!n;
  if (n) $('#envia').href = linkZap(D.zap, msg.lista(lista));
  $('#salvos-nota').textContent = guarda
    ? 'A lista fica guardada apenas neste aparelho.'
    : 'Seu navegador não permitiu guardar a lista. Ela vale até você fechar esta página.';
  mostrarBarra();
}

function mostrarBarra() {
  const celular = innerWidth <= 1020, tem = barra.classList.contains('tem');
  barra.classList.toggle('on', (celular || tem) && scrollY > innerHeight * 0.75);
  document.body.classList.toggle('com-barra', celular || tem);
  $('.topo').classList.toggle('rola', scrollY > 4);
}

document.addEventListener('click', (e) => {
  const alvo = e.target;
  const s = alvo.closest('[data-salvar]');
  if (s) {
    const tinha = alternar(s.dataset.salvar);
    pintar();
    dizer(tinha ? 'Imóvel removido dos salvos.' : guarda ? 'Imóvel salvo.' : 'Imóvel salvo. Seu navegador não permitiu guardar a lista. Ela vale até você fechar esta página.');
  }
  const r = alvo.closest('[data-remover]');
  if (r) {
    const id = r.dataset.remover, antes = [...salvos];
    alternar(id);
    pintar();
    const desfaz = el('button', { class: 'elo', type: 'button' }, 'Desfazer');
    desfaz.onclick = () => { salvos = antes; gravar(); pintar(); avisoLista.textContent = 'Imóvel salvo.'; $(`[data-remover="${id}"]`)?.focus(); };
    avisoLista.replaceChildren('Imóvel removido dos salvos. ', desfaz);
    desfaz.focus();
  }
  if (alvo.closest('[data-abre-salvos]')) {
    e.preventDefault();
    fecharMenu();
    avisoLista.textContent = !retirados ? '' : retirados === 1
      ? 'Um imóvel da sua lista não está mais disponível e foi retirado.'
      : `${retirados} imóveis da sua lista não estão mais disponíveis e foram retirados.`;
    retirados = 0;
    dialogo.showModal();
  }
  if (alvo.closest('[data-fecha], #sem-salvos, .mini') || alvo === dialogo) dialogo.close();
  if (alvo.closest('.menu a')) fecharMenu();
});

// Aberta pelo menu, que já fechou: o foco volta para o botão do menu.
dialogo.addEventListener('close', () => {
  if (document.activeElement === document.body || !document.activeElement.checkVisibility()) (abre.checkVisibility() ? abre : $('.logo')).focus({ preventScroll: true });
});

// ---- Menu do celular ----
const menu = $('#menu'), abre = $('.abre');
const atras = () => [$('main'), $('.rodape'), barra];
function fecharMenu(foco) {
  if (!menu.classList.contains('on')) return;
  menu.classList.remove('on');
  document.documentElement.classList.remove('travada');
  atras().forEach((x) => { x.inert = false; });
  abre.setAttribute('aria-expanded', false);
  abre.setAttribute('aria-label', 'Abrir menu');
  abre.textContent = 'Menu';
  if (foco) abre.focus();
}
abre.onclick = () => {
  if (menu.classList.contains('on')) return fecharMenu(true);
  menu.classList.add('on');
  document.documentElement.classList.add('travada');
  atras().forEach((x) => { x.inert = true; });
  abre.setAttribute('aria-expanded', true);
  abre.setAttribute('aria-label', 'Fechar menu');
  abre.textContent = 'Fechar';
};
addEventListener('keydown', (e) => { if (e.key === 'Escape') fecharMenu(true); });

// ---- Foto que não carregou ----
function fotoFalhou(img) {
  if (!img.closest('.foto, .trilho li') || img.dataset.falhou) return;
  img.dataset.falhou = 1;
  img.after(el('span', { class: 'sem-foto', style: `aspect-ratio:${img.getAttribute('width')}/${img.getAttribute('height')}` }, 'A foto não carregou.'));
  img.hidden = true;
}
addEventListener('error', (e) => { if (e.target instanceof HTMLImageElement) fotoFalhou(e.target); }, true);
$$('main img').forEach((i) => { if (i.complete && !i.naturalWidth && i.currentSrc) fotoFalhou(i); });

// ---- Selo "Novo": só nos primeiros 21 dias ----
$$('[data-publicado]').forEach((c) => {
  if ((Date.now() - new Date(`${c.dataset.publicado}T12:00:00`)) / 864e5 <= 21) $('.selos', c).append(' ', el('span', { class: 'selo novo' }, 'Novo'));
});

addEventListener('scroll', mostrarBarra, { passive: true });
addEventListener('resize', () => { if (innerWidth > 1020) fecharMenu(); mostrarBarra(); });
addEventListener('storage', (e) => { if (e.key === CHAVE) { lerGuardados(); pintar(); } });
addEventListener('pageshow', (e) => { if (e.persisted && guarda) { lerGuardados(); pintar(); } });
lerGuardados();
pintar();
