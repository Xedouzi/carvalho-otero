// Fotos, visita, compartilhar e simulador da página do imóvel.
import { $, $$, D, abrirZap, dizer, marcar, suave } from './comum.js';
import { DIAS_VISITA, erroDia, hojeLocal, lerJuros, msg, parcela, reais, somarDias } from './regras.js';

const I = D.atual;

// Quem veio da lista filtrada volta para ela do jeito que deixou.
const lista = new URL(D.raiz || './', location.href);
if (document.referrer) {
  const de = new URL(document.referrer);
  if (de.origin === lista.origin && de.pathname === lista.pathname) $$('[data-volta]').forEach((a) => { a.href = `${D.raiz}${de.search}#imoveis`; });
}

// ---- Visita ----
const fv = $('#fv');
if (fv) {
  const dia = $('#dia');
  dia.min = hojeLocal();
  dia.max = somarDias(dia.min, DIAS_VISITA);
  dia.addEventListener('input', () => { if (!erroDia(dia.value)) marcar(dia, false); });
  fv.addEventListener('submit', (e) => {
    e.preventDefault();
    const erro = erroDia(dia.value);
    if (erro) $('#ed').textContent = erro;
    if (marcar(dia, !!erro)) return dia.focus();
    abrirZap(msg.visita(I, dia.value, fv.per.value), fv);
  });
}

// ---- Compartilhar ----
const comp = $('#comp');
if (comp) comp.onclick = async () => {
  if (navigator.share) {
    try { await navigator.share({ title: I.titulo, text: `${I.titulo}, ${I.precoTexto}`, url: I.link }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  try {
    await navigator.clipboard.writeText(msg.compartilhar(I));
    comp.textContent = 'Link copiado';
    dizer('Link copiado.');
    setTimeout(() => { comp.textContent = 'Compartilhar'; }, 2400);
  } catch {
    $('#comp-aviso').textContent = `Não foi possível copiar. Selecione o link: ${I.link}`;
  }
};

// ---- Fotos ----
const trilho = $('.trilho'), fotos = $$('li', trilho), ant = $('#ant'), pro = $('#pro');
if (pro) {
  const sobra = () => trilho.scrollWidth - trilho.clientWidth;
  const atual = () => {
    if (trilho.scrollLeft < 4) return 0;
    if (trilho.scrollLeft >= sobra() - 4) return fotos.length - 1;
    const dist = fotos.map((f) => Math.abs(f.getBoundingClientRect().left - trilho.getBoundingClientRect().left));
    return dist.indexOf(Math.min(...dist));
  };
  const contar = () => {
    $('.contas').hidden = sobra() < 4; // todas à vista: nada a contar nem a passar
    const t = `Foto ${atual() + 1} de ${fotos.length}`;
    if ($('#ct').textContent !== t) $('#ct').textContent = t;
    ant.disabled = trilho.scrollLeft < 4;
    pro.disabled = trilho.scrollLeft >= sobra() - 4;
  };
  const ir = (d) => {
    const x = trilho.getBoundingClientRect().left;
    const dist = fotos.map((f) => f.getBoundingClientRect().left - x);
    const left = d > 0 ? dist.find((v) => v > 4) : dist.findLast((v) => v < -4);
    if (left !== undefined) trilho.scrollBy({ left, behavior: suave() });
  };
  ant.onclick = () => ir(-1);
  pro.onclick = () => ir(1);
  trilho.addEventListener('scroll', contar, { passive: true });
  addEventListener('resize', contar);
  contar();
}

// ---- Simulador ----
const ent = $('#ent');
if (ent) {
  const pra = $('#pra'), jur = $('#jur');
  let espera;
  const calcular = () => {
    const juros = lerJuros(jur.value), ruim = marcar(jur, juros === null);
    const r = parcela({ preco: I.preco, entrada: Number(ent.value), anos: Number(pra.value), juros: juros ?? 0 });
    $('#oe').textContent = `${ent.value}%, ${reais(r.valorEntrada)}`;
    $('#op').textContent = `${pra.value} anos`;
    ent.setAttribute('aria-valuetext', $('#oe').textContent);
    pra.setAttribute('aria-valuetext', $('#op').textContent);
    $('#par').textContent = ruim ? 'R$ –' : reais(r.valor);
    $('#det').textContent = ruim ? '' : `por mês. Valor financiado: ${reais(r.financiado)}, em ${r.meses} parcelas.`;
    clearTimeout(espera);
    espera = setTimeout(() => {
      $('#fala-parcela').textContent = ruim ? 'Informe uma taxa entre 0 e 30. Exemplo: 11,5.' : `Parcela estimada: ${reais(r.valor)} por mês`;
    }, 700);
  };
  [ent, pra, jur].forEach((c) => c.addEventListener('input', calcular));
  marcar(jur, false);
}
