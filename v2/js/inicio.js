// Mapa, busca e formulário de avaliação da página inicial.
import { $, $$, D, abrirZap, el, marcar, mini, suave } from './comum.js';
import { achadosNoBairro, linkZap, msg, nImoveis, ORDENS, passa, TIPOS } from './regras.js';

// Sem imóvel anunciado não há busca na página.
if ($('#busca')) ligarBusca();

function ligarBusca() {
  const mapa = $('#mapa'), busca = $('#busca'), bandeja = $('#bandeja'), topo = $('#topo');
  const placas = $$('.placa[data-b]', mapa);
  const grupos = $$('.grupo[data-bairro]').map((g) => ({ g, id: g.dataset.bairro, itens: $$('.im', g) }));
  const filtro = { quero: '', tipo: '', dorm: 0, bairro: '' };
  const PADRAO = { ...filtro };
  const ordem = $('#ordem');
  let ordenar = 'recentes';

  // ---- O filtro mora no endereço da página ----
  function lerEndereco() {
    const q = new URLSearchParams(location.search), um = (v, l) => (l.includes(v) ? v : '');
    filtro.quero = um(q.get('quero'), ['alugar', 'comprar']);
    filtro.tipo = um((q.get('tipo') || '').toLowerCase(), [...busca.tipo.options].map((o) => o.value));
    filtro.dorm = TIPOS[filtro.tipo]?.semDorm ? 0 : Number(um(q.get('dorm'), ['1', '2', '3']));
    filtro.bairro = um(q.get('bairro'), placas.map((p) => p.dataset.b));
    ordenar = (ordem && um(q.get('ordem'), ['menor', 'maior'])) || 'recentes';
  }
  function gravarEndereco(novo) {
    const q = new URLSearchParams(Object.entries(filtro).filter(([, v]) => v));
    if (ordenar !== 'recentes') q.set('ordem', ordenar);
    const url = location.pathname + (String(q) ? `?${q}` : '');
    if (url === location.pathname + location.search) return;
    history[novo ? 'pushState' : 'replaceState'](null, '', url);
  }

  function pintar(anuncia) {
    const lista = D.imoveis.filter((i) => passa(i, filtro));
    if (ordem) { lista.sort(ORDENS[ordenar]); ordem.value = ordenar; }
    const n = lista.length, comBairro = !!filtro.bairro;

    busca.quero.value = filtro.quero;
    busca.tipo.value = filtro.tipo;
    busca.dorm.value = filtro.dorm;
    busca.dorm.disabled = busca.dorm.hidden = !!TIPOS[filtro.tipo]?.semDorm;
    $('#sem-dorm').textContent = busca.dorm.hidden ? `Não se aplica a ${TIPOS[filtro.tipo].semDorm}` : '';
    $('#sem-dorm').hidden = !busca.dorm.hidden;

    for (const p of placas) {
      const b = p.dataset.b, k = D.imoveis.filter((i) => i.bairro === b && passa(i, filtro, true)).length;
      $('small', p).textContent = k ? nImoveis(k) : 'nenhum agora';
      p.disabled = !k;
      p.setAttribute('aria-pressed', filtro.bairro === b);
      $(`.b[data-b="${b}"]`, mapa).classList.toggle('off', !k || (comBairro && filtro.bairro !== b));
    }
    mapa.classList.toggle('foco', comBairro);
    topo.classList.toggle('sel', comBairro && n > 0);
    if (comBairro && n) {
      bandeja.replaceChildren(
        el('div', { class: 'cab' }, el('h2', { tabindex: -1 }, D.bairros[filtro.bairro]), el('p', {}, achadosNoBairro(n, filtro))),
        el('ul', {}, ...lista.slice(0, 3).map((i) => el('li', {}, mini(i)))),
        ...(n > 3 ? [el('a', { class: 'elo', href: '#imoveis' }, `Ver ${nImoveis(n)}`)] : []),
        ...(filtro.quero || filtro.tipo || filtro.dorm ? [el('button', { class: 'elo', type: 'button', id: 'limpa-bairro' }, 'Limpar busca')] : []),
        el('button', { class: 'elo', type: 'button', id: 'todos' }, 'Ver todos os bairros'));
    } else bandeja.replaceChildren();

    const ver = $('#ver');
    ver.textContent = n ? `Ver ${nImoveis(n)}` : 'Nenhum imóvel com estes filtros';
    ver.disabled = !n;

    const ativo = Object.values(filtro).some(Boolean);
    $('#conta').textContent = ativo ? `${n} de ${nImoveis(D.imoveis.length)}` : nImoveis(n);
    $('#limpa').hidden = !ativo;
    if (anuncia) $('#achados').textContent = n ? (n === 1 ? '1 imóvel encontrado' : `${n} imóveis encontrados`) : 'Nenhum imóvel encontrado';

    const lugar = new Map(lista.map((i, k) => [i.id, k]));
    const onde = (c) => lugar.get(c.dataset.id);
    if (ordem) {
      const primeiro = ({ itens }) => Math.min(...itens.map((c) => onde(c) ?? Infinity));
      grupos.sort((x, y) => primeiro(x) - primeiro(y) || 0);
      $('#grupos').prepend(...grupos.map(({ g }) => g));
    }
    for (const { g, itens } of grupos) {
      const vis = itens.filter((c) => lugar.has(c.dataset.id));
      if (ordem) vis.sort((x, y) => onde(x) - onde(y));
      $('.rua', g).replaceChildren(...vis);
      g.hidden = !vis.length;
      g.className = `grupo n${Math.min(vis.length, 3)}`;
      $('.g p', g).textContent = nImoveis(vis.length);
    }
    const nada = $('#nada'), passado = $('#passado');
    if (nada) nada.hidden = n > 0;
    if (passado) passado.hidden = ativo;
    if ($('#procuro')) $('#procuro').href = linkZap(D.zap, msg.procura({ ...filtro, bairro: D.bairros[filtro.bairro] }));
  }

  function mudar(novo, { historico = false } = {}) {
    Object.assign(filtro, novo);
    pintar(true);
    gravarEndereco(historico);
  }
  function limpar() {
    mudar(PADRAO, { historico: true });
    $('#t-imoveis').focus({ preventScroll: true });
  }

  /** Em tela baixa a lista do bairro abre fora da vista: rola só o necessário para ela aparecer. */
  function mostrarBandeja() {
    const r = bandeja.getBoundingClientRect(), topoTela = $('.topo').offsetHeight + 8;
    const fundo = innerHeight - (innerWidth <= 1020 ? 80 : 8); // a barra de contato pode subir
    if (!r.height || Math.min(r.bottom, fundo) - Math.max(r.top, topoTela) >= Math.min(r.height, 180)) return;
    scrollBy({ top: Math.min(r.top - topoTela, Math.max(r.bottom - fundo, 0)) || r.top - topoTela, behavior: suave() });
  }
  mapa.addEventListener('click', (e) => {
    const p = e.target.closest('.placa[data-b], .b:not(.off)');
    if (!p) return;
    mudar({ bairro: filtro.bairro === p.dataset.b ? '' : p.dataset.b }, { historico: true });
    mostrarBandeja();
  });
  bandeja.addEventListener('click', (e) => {
    if (e.target.id === 'limpa-bairro') {
      mudar({ ...PADRAO, bairro: filtro.bairro }, { historico: true });
      $('h2', bandeja).focus({ preventScroll: true });
    }
    if (e.target.id !== 'todos') return;
    const b = filtro.bairro;
    mudar({ bairro: '' }, { historico: true });
    $(`.placa[data-b="${b}"]`).focus({ preventScroll: true });
  });
  $('#limpa').onclick = limpar;
  $$('[data-limpa]').forEach((b) => { b.onclick = limpar; });
  busca.addEventListener('change', () => {
    const novo = { quero: busca.quero.value, tipo: busca.tipo.value };
    novo.dorm = TIPOS[novo.tipo]?.semDorm ? 0 : Number(busca.dorm.value);
    mudar(novo);
  });
  busca.addEventListener('submit', (e) => {
    e.preventDefault();
    $('#imoveis').scrollIntoView();
    $('#t-imoveis').focus({ preventScroll: true });
  });
  if (ordem) ordem.addEventListener('change', () => { ordenar = ordem.value; pintar(); gravarEndereco(); });
  addEventListener('popstate', () => { lerEndereco(); pintar(true); });
  // O navegador pode repor os campos sozinho ao voltar: o endereço é quem manda.
  addEventListener('pageshow', () => { lerEndereco(); pintar(); });
  lerEndereco();
  pintar();
}

// ---- Avaliação ----
const fa = $('#fa'), bolha = $('#bolha'), resumo = $('#fa-resumo');
const campos = () => ({ nome: $('#an').value.trim(), fim: fa.fim.value, tipo: $('#at').value, bairro: $('#ab').value.trim(), area: $('#aa').value.trim() });
function desenharBolha() {
  const c = campos(), partes = msg.avaliacao({ ...c, nome: c.nome || '\u0001seu nome\u0001', bairro: c.bairro || '\u0001bairro\u0001' }).split('\u0001');
  bolha.replaceChildren(...partes.map((t, n) => (n % 2 ? el('i', {}, t) : t)));
}
fa.addEventListener('input', (e) => {
  desenharBolha();
  if (e.target.value.trim() && e.target.closest('.ruim')) marcar(e.target, false);
  if (!$('.ruim', fa)) resumo.textContent = '';
});
fa.addEventListener('submit', (e) => {
  e.preventDefault();
  const ruins = [$('#ab'), $('#an')].filter((c) => marcar(c, !c.value.trim()));
  resumo.textContent = !ruins.length ? '' : ruins.length === 1 ? 'Confira 1 campo antes de continuar.' : `Confira ${ruins.length} campos antes de continuar.`;
  if (ruins.length) return ruins[0].focus();
  abrirZap(msg.avaliacao(campos()), fa);
});
desenharBolha();
