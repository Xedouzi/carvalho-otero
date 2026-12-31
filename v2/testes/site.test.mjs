import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { ErroDeDados, lerDados, montar, temMetadado } from '../gerador/dados.mjs';
import { html, json } from '../gerador/html.mjs';
import { montarSite } from '../gerar.mjs';
import { achadosNoBairro, codigo, erroDia, lerJuros, lerSalvos, msg, ORDENS, parcela, passa, procura, reais } from '../js/regras.js';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const ler = (p) => readFileSync(join(RAIZ, p), 'utf8').replace(/\r\n/g, '\n');
const cruDe = (n) => JSON.parse(ler(`dados/${n}.json`));
const bruto = () => ({ empresa: cruDe('empresa'), bairros: cruDe('bairros'), mapa: cruDe('mapa'), imoveis: cruDe('imoveis') });
const d = lerDados(RAIZ);
const site = montarSite(d);
const paginas = Object.keys(site).filter((p) => p.endsWith('.html'));
const ficha = (id) => d.imoveis.find((i) => i.id === id);
const desfazer = (t) => t.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n));

test('o que está publicado é o que o gerador produz', () => {
  const semAno = (t) => t.replace(/© \d{4}/, '');
  for (const [arq, texto] of Object.entries(site)) assert.equal(semAno(ler(arq)), semAno(texto), `${arq} está velho: rode node gerar.mjs`);
  assert.deepEqual(readdirSync(join(RAIZ, 'imoveis')).sort(), d.imoveis.map((i) => i.id).sort());
});

test('erros de cadastro param o gerador com mensagem clara', () => {
  const casos = [
    [(b) => { b.imoveis[1].id = b.imoveis[0].id; }, /id está repetido/],
    [(b) => { b.imoveis[0].id = 'Sala Centro'; }, /minúsculas/],
    [(b) => { delete b.bairros[0].placa; }, /"Centro" está sem posição no mapa/],
    [(b) => { b.imoveis[0].bairro = 'lua'; }, /"lua" não está em bairros\.json/],
    [(b) => { b.imoveis[0].fotos[0].arquivo = 'nao-tem.webp'; }, /não encontrei a foto "nao-tem\.webp"/],
    [(b) => { b.imoveis[0].fotos = []; }, /pelo menos uma foto/],
    [(b) => { b.imoveis[0].preco = '1.300'; }, /preço inválido/],
    [(b) => { b.imoveis[0].preco = 0; }, /preço inválido/],
    [(b) => { b.imoveis[0].preco = -5; }, /preço inválido/],
    [(b) => { delete b.imoveis[0].preco; }, /preço inválido/],
    [(b) => { b.imoveis[0].status = 'reservado'; }, /status desconhecido "reservado"/],
    [(b) => { b.imoveis[0].tipo = 'chácara'; }, /tipo desconhecido/],
    [(b) => { b.imoveis[0].publicado = '16/09/2026'; }, /"publicado" precisa ser uma data/],
    [(b) => { delete b.imoveis[1].ficha['Dormitórios']; }, /precisa de "Dormitórios"/],
    [(b) => { b.imoveis[0].publicado = '2026-02-30'; }, /data que existe/],
    [(b) => { b.imoveis[0].publicado = '2099-01-01'; }, /está no futuro/],
    [(b) => { b.imoveis[0].prefo = 1300; }, /campo desconhecido "prefo"/],
    [(b) => { b.imoveis[0].maisIptu = 'sim'; }, /"maisIptu" só aceita true ou false/],
    [(b) => { b.imoveis[0].preco = 'Sob consulta'; }, /preço inválido/],
    [(b) => { b.imoveis[0].descricaoPagina = 'Sala por R$ 1.300.'; }, /não escreva o preço em "descricaoPagina"/],
    [(b) => { b.imoveis[0].descricaoPagina = 'Sala por {valor}.'; }, /não sei o que é "\{valor\}"/],
    [(b) => { b.empresa.urlBase = 'https://exemplo.com.br'; }, /terminar com barra/],
  ];
  for (const [estraga, esperado] of casos) {
    const b = bruto();
    estraga(b);
    assert.throws(() => montar(b, RAIZ), (e) => e instanceof ErroDeDados && esperado.test(e.message), String(esperado));
  }
});

test('marcar como alugado ou vendido tira preço, botões e simulador', () => {
  const b = bruto();
  b.imoveis.find((i) => i.id === 'casa-com-piscina-joao-berbel').status = 'vendido';
  const novo = montar(b, RAIZ);
  const s = montarSite(novo);
  const p = s['imoveis/casa-com-piscina-joao-berbel/index.html'];
  const corpo = p.slice(p.indexOf('<main'), p.indexOf('<section class="outros'));
  assert.match(corpo, /já foi vendido/);
  assert.match(p, /\(vendida\)/);
  assert.match(desfazer(p), /que%20j%C3%A1%20foi%20vendida/);
  assert.doesNotMatch(corpo, /R\$|Tenho interesse|Agendar visita|data-salvar|Simule|Pedir mais fotos/);
  assert.doesNotMatch(p, /"offers"/);
  assert.equal(novo.ativos.length, d.ativos.length - 1);
});

test('todo texto do cadastro é escapado', () => {
  assert.equal(String(html`<p title="${'"><b>'}">${'<script>&'}</p>`), '<p title="&#34;&#62;&#60;b&#62;">&#60;script&#62;&#38;</p>');
  assert.doesNotMatch(String(json({ a: '</script>' })), /<\/script>/);
  const b = bruto();
  b.imoveis[0].titulo = '<img src=x onerror=alert(1)>';
  b.imoveis[0].fotos[0].descricao = '" onload="alert(1)';
  for (const [arq, t] of Object.entries(montarSite(montar(b, RAIZ)))) assert.doesNotMatch(t, /<img src=x|" onload="/, arq);
});

test('links internos, âncoras e arquivos existem', () => {
  const basePath = new URL(d.empresa.urlBase).pathname;
  for (const p of paginas) {
    const t = desfazer(site[p]);
    const refs = [...t.matchAll(/\s(?:href|src)="([^"]*)"/g)].map((m) => m[1]);
    assert.ok(refs.length > 20);
    for (const r of refs) {
      if (/^(https?:|tel:|data:)/.test(r)) continue;
      const [cam, anc] = r.split('#');
      let alvo = p;
      if (cam.startsWith('/')) { assert.ok(cam.startsWith(basePath), `${p}: ${r}`); alvo = cam.slice(basePath.length); }
      else if (cam) alvo = resolve('/', dirname(p), cam).replace(/^[A-Z]:/i, '').replace(/\\/g, '/').slice(1) + (cam.endsWith('/') ? '/' : '');
      if (alvo === '' || alvo === './' || alvo.endsWith('/')) alvo = `${alvo.replace(/^\.?\/$/, '')}index.html`;
      assert.ok(existsSync(join(RAIZ, alvo)), `${p}: não existe ${r} (${alvo})`);
      if (anc) assert.match(site[alvo] ?? ler(alvo), new RegExp(`id="${anc}"`), `${p}: âncora ${r}`);
    }
  }
  for (const m of ler('css/site.css').matchAll(/url\((\.\.\/[^)]+)\)/g)) assert.ok(existsSync(join(RAIZ, 'css', m[1])));
});

test('a 404 não usa caminho relativo', () => {
  for (const [, r] of site['404.html'].matchAll(/\s(?:href|src)="([^"]*)"/g)) assert.match(r, /^(\/|#|https:|tel:)/);
});

test('trocar a URL base basta para mudar de endereço', () => {
  const b = bruto();
  b.empresa.urlBase = 'https://www.exemplo.com.br/';
  for (const [arq, t] of Object.entries(montarSite(montar(b, RAIZ)))) assert.doesNotMatch(t, /github\.io|\/carvalho-otero\//, arq);
});

test('nada é carregado de fora', () => {
  for (const p of paginas) {
    assert.doesNotMatch(site[p], /<(?:script|img|iframe|source)[^>]+src="https?:/, p);
    assert.doesNotMatch(site[p], /<link rel="(?:stylesheet|preload|preconnect|icon|modulepreload)"[^>]+href="https?:/, p);
  }
  assert.doesNotMatch(ler('css/site.css'), /url\(["']?https?:|@import/);
});

test('cada página tem título, descrição, endereço, prévia e dados estruturados próprios', () => {
  const vistos = new Set();
  for (const p of paginas) {
    const t = site[p];
    assert.match(t, /<html lang="pt-BR">/);
    assert.match(t, /<meta name="robots" content="noindex, nofollow">/, p);
    assert.equal(t.match(/<h1/g).length, 1, p);
    for (const re of [/<title>(.+?)<\/title>/, /name="description" content="(.+?)"/]) {
      const v = t.match(re)[1];
      assert.ok(!vistos.has(v), `${p}: repetido "${v}"`);
      vistos.add(v);
    }
    if (p === '404.html') continue;
    const url = d.empresa.urlBase + p.replace('index.html', '');
    assert.ok(t.includes(`<link rel="canonical" href="${url}">`), p);
    const og = t.match(/property="og:image" content="([^"]+)"/)[1];
    assert.ok(og.startsWith(d.empresa.urlBase));
    const jpg = readFileSync(join(RAIZ, og.slice(d.empresa.urlBase.length)));
    assert.deepEqual([...jpg.subarray(0, 2)], [0xff, 0xd8]);
    if (p !== 'index.html') assert.ok(og.endsWith(`${p.split('/')[1]}.jpg`), `${p} está sem imagem própria`);
    const ld = JSON.parse(t.match(/<script type="application\/ld\+json">(.+?)<\/script>/)[1]);
    assert.equal(ld['@context'], 'https://schema.org');
  }
  assert.match(readFileSync(new URL('../../v1.html', import.meta.url), 'utf8'), /name="robots" content="noindex/);
});

test('sem JavaScript: a lista, o mapa e a ficha já estão no HTML', () => {
  for (const i of d.ativos) {
    assert.ok(site['index.html'].includes(`href="imoveis/${i.id}/"`));
    const p = site[`imoveis/${i.id}/index.html`];
    for (const v of [reais(i.preco), ...Object.values(i.ficha)]) assert.ok(p.includes(v), `${i.id}: ${v}`);
  }
  assert.match(site['index.html'], /<g id="quadras"/);
});

test('simulador bate com a conta de conferência', () => {
  const conta = (preco) => reais(parcela({ preco, entrada: 20, anos: 30, juros: 11 }).valor);
  assert.equal(conta(360000), 'R$ 2.630');
  assert.equal(conta(230000), 'R$ 1.681');
  const p = parcela({ preco: 360000, entrada: 20, anos: 30, juros: 0 });
  assert.deepEqual([p.valor, p.financiado, p.meses, p.valorEntrada], [800, 288000, 360, 72000]);
  assert.deepEqual(['11', '11,5', '11.5', ' 9% ', '0', '30', '11,', '11%', '11, %'].map(lerJuros), [11, 11.5, 11.5, 9, 0, 30, 11, 11, 11]);
  for (const ruim of ['', 'abc', '-1', '31', '30,1', '1,2,3', '1e1']) assert.equal(lerJuros(ruim), null, ruim);
});

test('mensagens de WhatsApp', () => {
  const casa = ficha('casa-centro-3-dormitorios'), sala = ficha('sala-comercial-centro'), fim = ficha('casa-jardim-alvorada-iptu-incluso');
  const link = 'https://xedouzi.github.io/carvalho-otero/v2/imoveis/casa-centro-3-dormitorios/';
  assert.equal(msg.interesse(casa), `Olá! Vi no site a casa de 3 dormitórios no Centro, por R$ 1.800 por mês + IPTU, e tenho interesse. Ainda está disponível?\n${link}`);
  assert.equal(msg.visita(casa, '2027-01-05', 'manhã'), `Olá! Gostaria de visitar a casa de 3 dormitórios no Centro. Seria possível no dia 05/01/2027, no período da manhã?\n${link}`);
  assert.equal(msg.visita(casa), `Olá! Gostaria de visitar a casa de 3 dormitórios no Centro. Quais dias vocês têm disponíveis?\n${link}`);
  assert.equal(msg.maisFotos(casa), `Olá! Vi no site a casa de 3 dormitórios no Centro. Vocês podem me enviar mais fotos, por favor?\n${link}`);
  assert.equal(msg.lista([casa]), msg.interesse(casa));
  assert.equal(msg.lista([casa, sala]), `Olá! Separei estes imóveis no site e gostaria de saber mais sobre eles:\n\nCasa de 3 dormitórios no Centro, R$ 1.800 por mês + IPTU\n${link}\n\nSala comercial no Centro, R$ 1.300 por mês\n${sala.link}\n\nTodos ainda estão disponíveis?`);
  assert.equal(msg.encerrado(fim), `Olá! Vi no site a casa no Jardim Alvorada que já foi alugada. Procuro algo parecido. Vocês têm alguma opção?\n${fim.link}`);
  assert.equal(msg.avaliacao({ nome: 'Ana', fim: 'Quero vender.', tipo: 'Casa', bairro: 'Centro', area: '' }), 'Olá! Meu nome é Ana e gostaria de avaliar um imóvel. Quero vender.\n\nTipo: Casa\nBairro: Centro\n\nComo funciona a avaliação?');
  assert.match(msg.avaliacao({ nome: 'Ana', fim: '', tipo: 'Casa', bairro: 'Centro', area: '250 m²' }), /\nÁrea aproximada: 250 m²\n/);
  assert.equal(procura({ tipo: 'casa', dorm: 3, quero: 'alugar', bairro: 'Centro' }), 'uma casa de 3 ou mais dormitórios para alugar no Centro');
  assert.equal(procura({ quero: 'comprar', bairro: 'João Berbel' }), 'um imóvel para comprar no bairro João Berbel');
  const links = Object.values(site).join('').match(/https:\/\/wa\.me\/[^"]*/g);
  for (const l of links) assert.ok(l.startsWith('https://wa.me/5516993125005'));
  assert.ok(desfazer(site[`${casa.caminho}index.html`]).includes(encodeURIComponent(msg.interesse(casa))));
});

test('busca, visita e favoritos', () => {
  const conta = (f) => d.ativos.filter((i) => passa(i, f)).length;
  assert.deepEqual([conta({}), conta({ quero: 'comprar' }), conta({ tipo: 'comercial' }), conta({ dorm: 3 }), conta({ quero: 'alugar', tipo: 'apartamento' })], [6, 2, 2, 3, 0]);
  for (const ruim of ['2026-12-29', '', '30/12/2026']) assert.match(erroDia(ruim, '2026-12-30'), /a partir de hoje/, ruim);
  for (const bom of ['2026-12-30', '2027-01-03', '2027-03-30']) assert.equal(erroDia(bom, '2026-12-30'), '', bom);
  assert.match(erroDia('2027-03-31', '2026-12-30'), /próximos 90 dias/);
  assert.equal(achadosNoBairro(2, {}), '2 imóveis neste bairro');
  assert.equal(achadosNoBairro(2, { quero: 'alugar' }), '2 imóveis para alugar neste bairro');
  assert.equal(achadosNoBairro(1, { tipo: 'casa', dorm: 3, quero: 'comprar' }), '1 casa de 3 ou mais dormitórios à venda neste bairro');
  const ativos = d.ativos.map((i) => i.id);
  for (const lixo of [null, '', '{x', 'null', '7', '{"a":1}', '[1,null,{}]']) assert.deepEqual(lerSalvos(lixo, ativos), { ids: [], retirados: 0 }, String(lixo));
  assert.deepEqual(lerSalvos('["casa-centro-3-dormitorios","casa-jardim-alvorada-iptu-incluso","casa-centro-3-dormitorios"]', ativos), { ids: ['casa-centro-3-dormitorios'], retirados: 1 });
  assert.deepEqual(lerSalvos('["antigo"]', ativos, { [codigo('antigo')]: ativos[0] }), { ids: [ativos[0]], retirados: 0 });
});

test('nenhum campo por confirmar e nenhuma rua de imóvel aparece', () => {
  // O nome da rua fica só como código, para o próprio teste não revelá-lo.
  const RUA = 'k0b846';
  const fontes = ['dados/imoveis.json', 'dados/bairros.json', 'README.md', 'css/site.css', ...readdirSync(join(RAIZ, 'js')).map((x) => `js/${x}`), ...readdirSync(join(RAIZ, 'gerador')).map((x) => `gerador/${x}`)];
  const textos = [...Object.entries(site), ...fontes.map((f) => [f, ler(f)])];
  for (const [arq, t] of textos) {
    const limpo = desfazer(t);
    for (const palavra of new Set(limpo.toLowerCase().match(/[a-zà-ú]+/g))) assert.notEqual(codigo(palavra), RUA, `${arq} mostra a rua do imóvel`);
    if (arq.endsWith('.html')) assert.doesNotMatch(limpo, /a confirmar|\bTODO\b|lorem ipsum|undefined|\bNaN\b|\[object|s[áa]bado|hor[áa]rio de atendimento/i, arq);
  }
  for (const pasta of ['img/imoveis', 'img/og', 'imoveis']) for (const n of readdirSync(join(RAIZ, pasta))) for (const x of n.split(/[-.]/)) assert.notEqual(codigo(x), RUA, n);
  // Só a rua do escritório pode aparecer.
  for (const p of paginas) for (const [, r] of desfazer(site[p]).matchAll(/\b(?:Rua|Avenida|Av\.) ([^,<"]+)/g)) assert.equal(r, 'Fernando de Campos Rosa', p);
});

/** Página do primeiro imóvel depois de uma mudança no cadastro. */
function variar(muda) {
  const b = bruto();
  muda(b.imoveis, b);
  const novo = montar(b, RAIZ), s = montarSite(novo);
  const i = novo.imoveis[0], p = s[`${i.caminho}index.html`];
  return { i, s, p, inicio: s['index.html'], ld: JSON.parse(p.match(/<script type="application\/ld\+json">(.+?)<\/script>/)[1]) };
}
const ofertas = (ld) => JSON.stringify(ld).match(/"(?:price|priceSpecification)"/g);

test('mudar o preço muda a descrição, a prévia, os dados estruturados e a tela', () => {
  for (const id of d.ativos.map((i) => i.id)) {
    const { p } = variar((l) => { l.unshift(...l.splice(l.findIndex((i) => i.id === id), 1)); l[0].preco = 987654; });
    const t = desfazer(p);
    assert.match(t.match(/name="description" content="([^"]+)"/)[1], /R\$ 987\.654/, id);
    assert.match(t.match(/property="og:title" content="([^"]+)"/)[1], /R\$ 987\.654/, id);
    assert.match(t, /"price":987654/, id);
    const antigo = reais(ficha(id).preco), corpo = t.slice(0, t.indexOf('<section class="outros'));
    assert.ok(!corpo.includes(antigo), `${id} ainda mostra ${antigo}`);
  }
});

test('preço sob consulta: sem número, sem simulador e com mensagem coerente', () => {
  for (const negocio of ['alugar', 'comprar']) {
    const { i, p, ld, inicio } = variar((l) => Object.assign(l[0], { negocio, preco: 'sob consulta', maisIptu: true }));
    const t = desfazer(p), corpo = t.slice(t.indexOf('<main'), t.indexOf('<section class="outros'));
    assert.match(corpo, /Sob consulta/);
    assert.doesNotMatch(corpo, /R\$|Simule|por mês/);
    assert.equal(ofertas(ld), null);
    assert.match(t.match(/name="description" content="([^"]+)"/)[1], /com preço sob consulta/);
    assert.equal(msg.interesse(i), `Olá! Vi no site ${i.conversa} e tenho interesse. Ainda está disponível? Qual é o valor?\n${i.link}`);
    assert.match(inicio, /Sob consulta/);
  }
  const l = [{ preco: 'sob consulta', publicado: '2026-01-03' }, { preco: 5, publicado: '2026-01-01' }, { preco: 9, publicado: '2026-01-02' }];
  const ordem = (o) => [...l].sort(ORDENS[o]).map((x) => x.preco);
  assert.deepEqual([ordem('menor'), ordem('maior'), ordem('recentes')], [[5, 9, 'sob consulta'], [9, 5, 'sob consulta'], ['sob consulta', 9, 5]]);
});

test('terreno, lote e chácara entram sem dormitórios e só aparecem na busca quando existem', () => {
  assert.doesNotMatch(site['index.html'], /value="(?:terreno|lote|chacara)"/);
  for (const [tipo, nome, ldTipo] of [['terreno', 'Terreno', 'Place'], ['lote', 'Lote', 'Place'], ['chacara', 'Chácara ou sítio', 'Accommodation']]) {
    const { i, ld, inicio } = variar((l) => { Object.assign(l[0], { tipo, ficha: { Área: '1.200 m²' } }); delete l[0].categoria; delete l[0].andar; });
    assert.equal(i.area, 1200);
    assert.ok(desfazer(inicio).includes(`<option value="${tipo}">${nome}</option>`), tipo);
    const t = JSON.stringify(ld);
    assert.ok(t.includes(`"@type":"${ldTipo}"`) && t.includes('"value":1200'), tipo);
    assert.doesNotMatch(t, /numberOfBedrooms|floorSize/, tipo);
  }
  assert.equal(procura({ tipo: 'chacara', quero: 'comprar' }), 'uma chácara ou sítio para comprar');
});

test('sem nenhum imóvel anunciado não há busca nem convite para o mapa', () => {
  const { inicio } = variar((l) => l.forEach((i) => { i.status = 'alugado'; }));
  const t = desfazer(inicio);
  assert.match(t, /Nenhum imóvel anunciado no momento/);
  assert.doesNotMatch(t, /Toque em um bairro|id="busca"|0 imóveis|O mapa mostra o bairro/);
});

test('ordenar só aparece acima de 12 imóveis', () => {
  const com = (n) => variar((l) => { while (l.filter((i) => i.status === 'disponivel').length < n) l.push({ ...l[l.length % 6], id: `copia-${l.length}`, codigosAntigos: undefined }); }).inicio;
  assert.doesNotMatch(com(12), /id="ordem"/);
  assert.match(com(13), /id="ordem"/);
});

test('sem JavaScript nenhum formulário finge que envia', () => {
  for (const p of paginas) {
    const t = desfazer(site[p]);
    assert.doesNotMatch(t, /<form[^>]+action=/, p);
    for (const [f] of t.matchAll(/<form[^>]*>/g)) assert.match(f, /so-js/, p);
    if (/id="f[av]"/.test(t)) assert.match(t, /<noscript><a[^>]+wa\.me/, p);
  }
});

test('mapa creditado e textos de apoio no lugar', () => {
  const t = desfazer(site['index.html']);
  assert.match(t, /Imagem de divulgação do empreendimento/);
  assert.match(t, /O mapa mostra o bairro\. O endereço exato informamos ao agendar a visita\./);
  for (const i of d.imoveis) {
    const p = site[`${i.caminho}index.html`];
    assert.match(p, /Voltar aos imóveis/);
    assert.match(p, /class="osm" href="https:\/\/www\.openstreetmap\.org\/copyright"/);
  }
});

test('foto com dados escondidos ou pesada demais é recusada', () => {
  const jpg = (seg) => Buffer.concat([Buffer.from([0xff, 0xd8]), seg, Buffer.from([0xff, 0xda, 0, 2])]);
  const app = (m, t) => { const c = Buffer.from(t, 'latin1'), h = Buffer.from([0xff, m, 0, 0]); h.writeUInt16BE(c.length + 2, 2); return Buffer.concat([h, c]); };
  const bloco = (n, t) => { const h = Buffer.alloc(8); h.writeUInt32BE(t.length); h.write(n, 4, 'latin1'); return Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), h, Buffer.from(t), Buffer.alloc(4)]); };
  const webp = (n) => { const h = Buffer.alloc(24); h.write('RIFF', 0); h.write('WEBP', 8); h.write(n, 12); h.writeUInt32LE(4, 16); return h; };
  for (const [nome, b] of [['EXIF', jpg(app(0xe1, 'Exif\0\0'))], ['XMP', jpg(app(0xe1, 'http://ns.adobe.com/xap/1.0/\0'))], ['IPTC', jpg(app(0xed, 'Photoshop'))], ['comentário', jpg(app(0xfe, 'oi'))],
    ['PNG EXIF', bloco('eXIf', 'x')], ['PNG XMP', bloco('iTXt', 'x')], ['WebP EXIF', webp('EXIF')], ['WebP XMP', webp('XMP ')]]) assert.equal(temMetadado(b), true, nome);
  for (const b of [jpg(app(0xe0, 'JFIF\0')), jpg(app(0xe2, 'ICC_PROFILE\0')), bloco('IDAT', 'x'), webp('VP8 ')]) assert.equal(temMetadado(b), false);
  // Nenhuma imagem da versão atual traz dado escondido.
  for (const pasta of ['img/imoveis', 'img/og']) for (const n of readdirSync(join(RAIZ, pasta))) assert.equal(temMetadado(readFileSync(join(RAIZ, pasta, n))), false, n);

  const tmp = mkdtempSync(join(tmpdir(), 'fotos-'));
  try {
    mkdirSync(join(tmp, 'img'));
    cpSync(join(RAIZ, 'img/imoveis'), join(tmp, 'img/imoveis'), { recursive: true });
    const foto = join(tmp, 'img/imoveis', bruto().imoveis[0].fotos[0].arquivo), boa = readFileSync(foto);
    montar(bruto(), tmp);
    writeFileSync(foto, Buffer.concat([boa, Buffer.from('EXIF\x04\0\0\0GPS!', 'latin1')]));
    assert.throws(() => montar(bruto(), tmp), /dados escondidos .*preparar_foto\.py/);
    writeFileSync(foto, Buffer.concat([boa, Buffer.alloc(800 * 1024)]));
    assert.throws(() => montar(bruto(), tmp), /o limite é 700 KB.*preparar_foto\.py/);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
});

test('tema: página clara, sem bloquear o escuro automático do navegador', () => {
  const pagina = ler('index.html'), css = ler('css/site.css');
  assert.doesNotMatch(pagina, /darkreader-lock|name="color-scheme"/);
  assert.doesNotMatch(css, /:root\{[^}]*color-scheme/);
  assert.match(css, /\.logo,[^{]*\.carmelo,[^{]*\{color-scheme:only light\}/, 'laranja, placas e logo não podem ser invertidos');
  assert.match(pagina, /<g id="logo">/);
});
