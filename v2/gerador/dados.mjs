// Lê e confere os arquivos de dados/. Se algo estiver errado, para e diz o que corrigir.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { hojeLocal, notaPreco, precoCompleto, SOB_CONSULTA, TIPOS as MAPA_TIPOS, valorPreco } from '../js/regras.js';

export class ErroDeDados extends Error {}

const STATUS = ['disponivel', 'alugado', 'vendido'];
const NEGOCIOS = ['alugar', 'comprar'];
const TIPOS = Object.keys(MAPA_TIPOS);
const CAMPOS = ['id', 'codigosAntigos', 'status', 'negocio', 'tipo', 'categoria', 'andar', 'bairro', 'publicado', 'preco', 'maisIptu', 'aceitaFinanciamento',
  'titulo', 'resumo', 'descricao', 'ficha', 'conversa', 'tituloPagina', 'descricaoPagina', 'descricaoPaginaEncerrado', 'fotos'];
const PESO_FOTO = 700 * 1024;
const ou = (l) => l.map((x) => `"${x}"`).join(', ').replace(/, ([^,]*)$/, ' ou $1');

export function lerDados(raiz) {
  const ler = (nome) => {
    try {
      return JSON.parse(readFileSync(join(raiz, 'dados', nome), 'utf8'));
    } catch (e) {
      throw new ErroDeDados(`Não consegui ler dados/${nome}. Confira vírgulas e aspas. Detalhe: ${e.message}`);
    }
  };
  return montar({
    empresa: ler('empresa.json'),
    bairros: ler('bairros.json'),
    mapa: ler('mapa.json'),
    imoveis: ler('imoveis.json'),
  }, raiz);
}

/** Confere tudo de uma vez e acrescenta os campos calculados. */
export function montar({ empresa, bairros, mapa, imoveis }, raiz) {
  const erros = [];
  const base = empresa.urlBase;
  if (typeof base !== 'string' || !/^https?:\/\/[^\s?#]+\/$/.test(base)) {
    erros.push(`empresa.json: "urlBase" precisa começar com https:// e terminar com barra. Está "${base}".`);
  }
  const vistos = new Set();
  const codigos = new Map();
  if (!Array.isArray(imoveis)) throw new ErroDeDados('imoveis.json precisa ser uma lista, entre [ e ].');

  imoveis.forEach((i, n) => {
    const nome = `imoveis.json, ${i?.id ? `imóvel "${i.id}"` : `item ${n + 1}`}`;
    const erro = (t) => erros.push(`${nome}: ${t}`);
    if (!i || typeof i !== 'object') return erro('não é um imóvel válido.');

    for (const c of Object.keys(i)) if (!CAMPOS.includes(c)) erro(`campo desconhecido "${c}". Confira se o nome está certo.`);
    for (const c of ['maisIptu', 'aceitaFinanciamento']) if (i[c] !== undefined && typeof i[c] !== 'boolean') erro(`"${c}" só aceita true ou false, sem aspas.`);
    if (typeof i.id !== 'string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(i.id)) erro('"id" só pode ter letras minúsculas sem acento, números e hífen.');
    else if (vistos.has(i.id)) erro('este id está repetido. Cada imóvel precisa de um id só dele.');
    vistos.add(i.id);

    for (const c of ['titulo', 'resumo', 'descricao', 'conversa']) {
      if (typeof i[c] !== 'string' || !i[c].trim()) erro(`falta preencher "${c}".`);
    }
    if (!STATUS.includes(i.status)) erro(`status desconhecido "${i.status}". Use ${ou(STATUS)}.`);
    if (!NEGOCIOS.includes(i.negocio)) erro(`negócio desconhecido "${i.negocio}". Use ${ou(NEGOCIOS)}.`);
    if (!TIPOS.includes(i.tipo)) erro(`tipo desconhecido "${i.tipo}". Use ${ou(TIPOS)}.`);
    if (i.tipo === 'comercial' && !i.categoria) erro('imóvel comercial precisa de "categoria", por exemplo "Sala comercial".');
    if (!dataReal(i.publicado)) erro(`"publicado" precisa ser uma data que existe, como "2026-09-16". Está "${i.publicado}".`);
    else if (i.publicado > hojeLocal()) erro(`"publicado" está no futuro (${i.publicado}).`);

    const aberto = i.status === 'disponivel';
    if ((aberto || i.preco !== undefined) && !(Number.isInteger(i.preco) && i.preco > 0) && i.preco !== SOB_CONSULTA) {
      erro(`preço inválido (${JSON.stringify(i.preco)}). Use só números, sem ponto e sem R$, como 1800, ou "${SOB_CONSULTA}".`);
    }
    if (aberto) for (const c of ['tituloPagina', 'descricaoPagina']) if (!i[c]) erro(`falta preencher "${c}".`);

    for (const c of ['titulo', 'tituloPagina', 'resumo', 'descricao', 'conversa', 'descricaoPagina', 'descricaoPaginaEncerrado']) {
      if (/R\$/.test(i[c] || '')) erro(`não escreva o preço em "${c}". ${c === 'descricaoPagina' ? 'Use {preco}: o valor entra sozinho.' : 'Ele entra sozinho onde precisa.'}`);
      const chave = (i[c] || '').replace(c === 'descricaoPagina' ? /\{preco\}/g : '', '').match(/\{.*?\}/);
      if (chave) erro(`não sei o que é "${chave[0]}" em "${c}".`);
    }

    const b = bairros.find((x) => x.id === i.bairro);
    if (!b) erro(`o bairro "${i.bairro}" não está em bairros.json.`);
    else {
      if (!mapa.bairros[i.bairro]) erro(`o bairro "${b.nome}" não tem desenho em mapa.json.`);
      if (!Array.isArray(b.placa) || b.placa.length !== 2 || !b.placa.every(Number.isFinite)) erro(`o bairro "${b.nome}" está sem posição no mapa. Preencha "placa" em bairros.json.`);
    }

    if (!i.ficha || typeof i.ficha !== 'object' || !Object.keys(i.ficha).length) erro('falta preencher "ficha".');
    else {
      for (const [k, v] of Object.entries(i.ficha)) if (typeof v !== 'string' || !v.trim()) erro(`na ficha, "${k}" precisa ser um texto entre aspas.`);
      if (['casa', 'apartamento'].includes(i.tipo) && !numero(i.ficha, /^Dormitórios?$/)) erro('a ficha precisa de "Dormitórios", porque a busca usa esse número.');
    }

    if (!Array.isArray(i.fotos) || !i.fotos.length) erro('precisa de pelo menos uma foto.');
    else i.fotos.forEach((f) => {
      const caminho = join(raiz, 'img', 'imoveis', String(f?.arquivo));
      if (!f?.arquivo || !existsSync(caminho)) return erro(`não encontrei a foto "${f?.arquivo}" em img/imoveis/.`);
      if (!f.descricao) erro(`a foto "${f.arquivo}" está sem "descricao".`);
      const b = readFileSync(caminho);
      const preparar = 'Passe a foto por: python ferramentas/preparar_foto.py';
      if (temMetadado(b)) erro(`a foto "${f.arquivo}" traz dados escondidos (local, aparelho ou data). ${preparar}`);
      if (b.length > PESO_FOTO) erro(`a foto "${f.arquivo}" pesa ${Math.round(b.length / 1024)} KB; o limite é ${PESO_FOTO / 1024} KB. ${preparar}`);
      try { medirFoto(b); } catch { erro(`a foto "${f.arquivo}" não é um JPG, PNG ou WebP que eu consiga ler.`); }
    });
    for (const c of i.codigosAntigos || []) {
      if (codigos.has(c)) erro(`o código antigo "${c}" já é usado em "${codigos.get(c)}".`);
      codigos.set(c, i.id);
    }
  });
  if (erros.length) throw new ErroDeDados(erros.join('\n'));

  const lista = imoveis.map((i) => {
    const encerrado = i.status !== 'disponivel';
    const feminino = /^a /.test(i.conversa);
    const fim = encerrado ? i.status.slice(0, -1) + (feminino ? 'a' : 'o') : '';
    return {
      ...i,
      encerrado,
      fim,
      dorm: numero(i.ficha, /^Dormitórios?$/),
      banheiros: numero(i.ficha, /^Banheiros?$/),
      vagas: numero(i.ficha, /^Garagem/),
      area: numero(i.ficha, /^Área/),
      nomeBairro: bairros.find((b) => b.id === i.bairro).nome,
      conversa: encerrado ? `${i.conversa} que já foi ${fim}` : i.conversa,
      nota: notaPreco(i),
      valor: encerrado ? '' : valorPreco(i),
      temPreco: !encerrado && i.preco !== SOB_CONSULTA,
      precoTexto: encerrado ? '' : precoCompleto(i),
      caminho: `imoveis/${i.id}/`,
      link: `${base}imoveis/${i.id}/`,
      tituloPagina: encerrado ? `${i.titulo}, Cravinhos (${fim})` : i.tituloPagina,
      descricaoPagina: encerrado
        ? i.descricaoPaginaEncerrado || `${i.titulo}, em Cravinhos. Este imóvel já foi ${i.status}. Veja os outros imóveis anunciados ou diga o que você procura.`
        : i.descricaoPagina.replace(/\bpor (?=\{preco\})/g, i.preco === SOB_CONSULTA ? 'com ' : 'por ').replace(/(^|[.!?:] )?\{preco\}/g, (_, inicio) => (inicio === undefined ? precoCompleto(i) : inicio + maiuscula(precoCompleto(i)))),
      fotos: i.fotos.map((f) => ({ ...f, src: `img/imoveis/${f.arquivo}`, ...medirFoto(readFileSync(join(raiz, 'img', 'imoveis', f.arquivo))) })),
    };
  });
  return { empresa, bairros, mapa, imoveis: lista, ativos: lista.filter((i) => !i.encerrado), antigos: Object.fromEntries(codigos) };
}

function numero(ficha, rotulo) {
  const k = Object.keys(ficha).find((x) => rotulo.test(x));
  if (!k) return 0;
  // "1.200 m²" é mil e duzentos; "70,5 m²" é setenta e meio.
  const n = ficha[k].match(/\d[\d.]*(?:,\d+)?/)?.[0] || '0';
  return Number(n.replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')) || 0;
}
const maiuscula = (t) => t[0].toUpperCase() + t.slice(1);

function dataReal(t) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return false;
  const d = new Date(`${t}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(t);
}

/** Procura EXIF, XMP, IPTC e textos dentro de JPG, PNG ou WebP. */
export function temMetadado(b) {
  const txt = (i, f) => b.toString('latin1', i, f);
  if (b[0] === 0xff && b[1] === 0xd8) {
    for (let p = 2; p + 4 <= b.length && b[p] === 0xff && b[p + 1] !== 0xda;) {
      const m = b[p + 1], n = b.readUInt16BE(p + 2);
      // APP0 (JFIF), APP2 (cor) e APP14 (Adobe) são normais; os outros APP e o comentário não.
      if (m === 0xfe || (m >= 0xe1 && m <= 0xef && ![0xe2, 0xee].includes(m)) || (m === 0xe2 && !txt(p + 4, p + 15).startsWith('ICC_PROFILE'))) return true;
      p += 2 + n;
    }
  } else if (txt(1, 4) === 'PNG') {
    for (let p = 8; p + 8 <= b.length; p += 12 + b.readUInt32BE(p)) if (['eXIf', 'tEXt', 'iTXt', 'zTXt', 'tIME'].includes(txt(p + 4, p + 8))) return true;
  } else if (txt(0, 4) === 'RIFF' && txt(8, 12) === 'WEBP') {
    for (let p = 12; p + 8 <= b.length;) {
      if (['EXIF', 'XMP '].includes(txt(p, p + 4))) return true;
      const n = b.readUInt32LE(p + 4);
      p += 8 + n + (n % 2);
    }
  }
  return false;
}

/** Largura e altura lidas do próprio arquivo, para a página reservar o espaço certo. */
export function medirFoto(b) {
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') {
    const t = b.toString('latin1', 12, 16);
    if (t === 'VP8 ') return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
    if (t === 'VP8L') { const n = b.readUInt32LE(21); return { w: (n & 0x3fff) + 1, h: ((n >>> 14) & 0x3fff) + 1 }; }
    if (t === 'VP8X') return { w: b.readUIntLE(24, 3) + 1, h: b.readUIntLE(27, 3) + 1 };
  }
  if (b.toString('latin1', 1, 4) === 'PNG') return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  if (b[0] === 0xff && b[1] === 0xd8) {
    for (let p = 2; p < b.length - 9;) {
      if (b[p] !== 0xff) break;
      const m = b[p + 1];
      if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { w: b.readUInt16BE(p + 7), h: b.readUInt16BE(p + 5) };
      p += 2 + b.readUInt16BE(p + 2);
    }
  }
  throw new Error('formato desconhecido');
}
