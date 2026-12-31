// Contas e textos usados pelo gerador, pelo navegador e pelos testes.

export const reais = (n) => 'R$ ' + String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '.');
export const nImoveis = (n) => (n === 1 ? '1 imóvel' : `${n} imóveis`);

/** Tipos de imóvel, na ordem em que aparecem na busca. semDorm: como dizer que não há dormitórios. */
export const TIPOS = {
  casa: { opcao: 'Casa', um: 'uma casa', n: ['casa', 'casas'] },
  apartamento: { opcao: 'Apartamento', um: 'um apartamento', n: ['apartamento', 'apartamentos'] },
  terreno: { opcao: 'Terreno', um: 'um terreno', n: ['terreno', 'terrenos'], semDorm: 'terreno' },
  lote: { opcao: 'Lote', um: 'um lote', n: ['lote', 'lotes'], semDorm: 'lote' },
  comercial: { opcao: 'Sala ou salão comercial', um: 'uma sala ou salão comercial', n: ['imóvel comercial', 'imóveis comerciais'], semDorm: 'imóvel comercial' },
  chacara: { opcao: 'Chácara ou sítio', um: 'uma chácara ou sítio', n: ['chácara ou sítio', 'chácaras ou sítios'] },
};

export const SOB_CONSULTA = 'sob consulta';
/** Complemento do preço, igual na tela e nas mensagens. */
export const notaPreco = (i) => (i.negocio === 'alugar' && i.preco !== SOB_CONSULTA ? 'por mês' + (i.maisIptu ? ' + IPTU' : '') : '');
export const valorPreco = (i) => (i.preco === SOB_CONSULTA ? 'Sob consulta' : reais(i.preco));
/** Como o preço entra no meio de uma frase. */
export const precoCompleto = (i) => (i.preco === SOB_CONSULTA ? `preço ${SOB_CONSULTA}` : `${reais(i.preco)} ${notaPreco(i)}`.trim());

/** Código curto de um endereço antigo, para redirecionar sem publicar o texto dele. */
export function codigo(texto) {
  let h = 0x811c9dc5;
  for (const c of texto) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0;
  return h.toString(36);
}

// ---- WhatsApp ----
export const linkZap = (numero, texto) => `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;

export const msg = {
  geral: () => 'Olá! Encontrei vocês pelo site e gostaria de falar sobre um imóvel.',
  // i = { conversa, precoTexto, link, titulo }
  interesse: (i) => (i.precoTexto === `preço ${SOB_CONSULTA}`
    ? `Olá! Vi no site ${i.conversa} e tenho interesse. Ainda está disponível? Qual é o valor?\n${i.link}`
    : `Olá! Vi no site ${i.conversa}, por ${i.precoTexto}, e tenho interesse. Ainda está disponível?\n${i.link}`),
  visita: (i, dia, periodo) =>
    dia
      ? `Olá! Gostaria de visitar ${i.conversa}. Seria possível no dia ${dia.split('-').reverse().join('/')}, no período da ${periodo}?\n${i.link}`
      : `Olá! Gostaria de visitar ${i.conversa}. Quais dias vocês têm disponíveis?\n${i.link}`,
  maisFotos: (i) => `Olá! Vi no site ${i.conversa}. Vocês podem me enviar mais fotos, por favor?\n${i.link}`,
  lista: (l) =>
    l.length === 1
      ? msg.interesse(l[0])
      : `Olá! Separei estes imóveis no site e gostaria de saber mais sobre eles:\n\n${l.map(msg.compartilhar).join('\n\n')}\n\nTodos ainda estão disponíveis?`,
  avaliacao: ({ nome, fim, tipo, bairro, area }) =>
    `Olá! Meu nome é ${nome} e gostaria de avaliar um imóvel. ${fim}\n\nTipo: ${tipo}\nBairro: ${bairro}${area ? `\nÁrea aproximada: ${area}` : ''}\n\nComo funciona a avaliação?`,
  avaliacaoCurta: () => 'Olá! Gostaria de avaliar um imóvel. Como funciona a avaliação?',
  lotes: () => 'Olá! Vi o Jardim Carmelo no site e gostaria de saber quais lotes estão disponíveis, os tamanhos e os valores.',
  procura: (b) => `Olá! Procurei no site e não encontrei o que preciso. Estou procurando ${procura(b)}. Vocês têm alguma opção?`,
  encerrado: (i) => `Olá! Vi no site ${i.conversa}. Procuro algo parecido. Vocês têm alguma opção?\n${i.link}`,
  compartilhar: (i) => `${i.titulo}${i.precoTexto ? `, ${i.precoTexto}` : ''}\n${i.link}`,
};

export function procura({ tipo, dorm, quero, bairro }) {
  return [
    TIPOS[tipo]?.um || 'um imóvel',
    dorm ? `de ${dorm} ou mais dormitórios` : '',
    quero === 'alugar' ? 'para alugar' : quero === 'comprar' ? 'para comprar' : '',
    bairro ? (bairro === 'Centro' ? 'no Centro' : `no bairro ${bairro}`) : '',
  ].filter(Boolean).join(' ');
}

// ---- Busca ----
/** "2 casas de 3 ou mais dormitórios para alugar neste bairro" */
export function achadosNoBairro(n, { tipo, dorm, quero }) {
  const [um, varios] = TIPOS[tipo]?.n || ['imóvel', 'imóveis'];
  return [
    n, n === 1 ? um : varios,
    dorm ? `de ${dorm} ou mais dormitórios` : '',
    quero === 'alugar' ? 'para alugar' : quero === 'comprar' ? 'à venda' : '',
    'neste bairro',
  ].filter(Boolean).join(' ');
}

const preco = (i, semPreco) => (typeof i.preco === 'number' ? i.preco : semPreco);
/** Só aparecem com mais de 12 imóveis. Quem não tem preço vai para o fim. */
export const ORDENS = {
  recentes: (a, b) => b.publicado.localeCompare(a.publicado),
  menor: (a, b) => preco(a, Infinity) - preco(b, Infinity) || 0,
  maior: (a, b) => preco(b, -1) - preco(a, -1),
};

export function passa(i, f, semBairro = false) {
  return (!f.quero || i.negocio === f.quero)
    && (!f.tipo || i.tipo === f.tipo)
    && (!f.dorm || i.dorm >= f.dorm)
    && (semBairro || !f.bairro || i.bairro === f.bairro);
}

// ---- Simulador ----
/** Lê "11,5", "11.5" ou "11%". Devolve null se não for uma taxa entre 0 e 30. */
export function lerJuros(texto) {
  const t = String(texto).trim().replace(/\s*%$/, '');
  if (!/^\d+([.,]\d*)?$/.test(t)) return null;
  const n = Number(t.replace(',', '.'));
  return n <= 30 ? n : null;
}

/** Tabela Price, com juros anuais efetivos. */
export function parcela({ preco, entrada, anos, juros }) {
  const financiado = preco * (1 - entrada / 100);
  const meses = anos * 12;
  const mensal = (1 + juros / 100) ** (1 / 12) - 1;
  const valor = mensal ? (financiado * mensal) / (1 - (1 + mensal) ** -meses) : financiado / meses;
  return { valor, financiado, meses, valorEntrada: (preco * entrada) / 100 };
}

// ---- Visita ----
export const hojeLocal = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const DIAS_VISITA = 90;
export function somarDias(dia, n) {
  const [a, m, d] = dia.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d + n)).toISOString().slice(0, 10);
}
/** Texto do erro, ou '' se o dia serve. */
export function erroDia(dia, hoje = hojeLocal()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia) || dia < hoje) return 'Escolha uma data a partir de hoje.';
  return dia > somarDias(hoje, DIAS_VISITA) ? `Escolha uma data nos próximos ${DIAS_VISITA} dias.` : '';
}

// ---- Favoritos ----
/** Aceita qualquer coisa que esteja guardada e devolve só o que ainda está anunciado. */
export function lerSalvos(guardado, ativos, antigos = {}) {
  let lista;
  try { lista = JSON.parse(guardado || '[]'); } catch { lista = []; }
  if (!Array.isArray(lista)) lista = [];
  const ids = [...new Set(lista.filter((x) => typeof x === 'string').map((x) => antigos[codigo(x)] || x))];
  const validos = ids.filter((id) => ativos.includes(id));
  return { ids: validos, retirados: ids.length - validos.length };
}
