# Site da Carvalho e Otero Imóveis

Site estático, sem dependências. As páginas são geradas a partir dos arquivos em `dados/`. Precisa do Node 22 ou mais novo.

## Cadastrar um imóvel

1. Prepare cada foto. Precisa de Python com Pillow (`pip install pillow`):

```
python ferramentas/preparar_foto.py foto-do-celular.jpg casa-centro-sala
```

   Ela gira a foto para o lado certo, tira os dados escondidos (local, aparelho e data), reduz a 1600 px e salva em `img/imoveis/casa-centro-sala.webp`. O gerador recusa foto com dados escondidos ou acima de 700 KB. Confira você mesmo se não aparece placa de rua, número da porta, placa de carro ou pessoa.
2. Em `dados/imoveis.json`, copie um bloco parecido e troque os dados.
3. Rode:

```
node ferramentas/previas.mjs id-do-imovel
node gerar.mjs
node --test
```

O primeiro comando cria a imagem que aparece quando o link é enviado no WhatsApp e usa o Google Chrome.

| Campo | O que pôr |
|---|---|
| `id` | Vira o endereço da página. Minúsculas, sem acento, com hífen. Nunca o nome da rua |
| `status` | `disponivel`, `alugado` ou `vendido` |
| `negocio` | `alugar` ou `comprar` |
| `tipo` | `casa`, `apartamento`, `terreno`, `lote`, `comercial` (pede também `categoria`) ou `chacara` (chácara ou sítio). A busca só mostra os tipos anunciados |
| `bairro` | Um `id` de `dados/bairros.json` |
| `publicado` | Data do anúncio: `2026-09-16`. Não pode ser futura |
| `preco` | Só números: `1800`. Ou `"sob consulta"`: sai sem valor e sem simulador |
| `descricaoPagina` | Texto que aparece no Google. Escreva `{preco}` onde o preço entra; nunca o valor |
| `maisIptu`, `aceitaFinanciamento` | `true` quando for o caso |
| `ficha` | Casa e apartamento precisam de `Dormitórios`. Os três primeiros itens aparecem ao lado do preço; os outros, na tabela |
| `conversa` | Como o imóvel entra na mensagem: `a casa de 3 dormitórios no Centro` |
| `fotos` | Nome do arquivo e descrição do que a foto mostra. A primeira é a principal |

Campo com nome desconhecido também é erro. Se algo estiver errado, o gerador não grava nada e diz o que corrigir.

## Marcar como alugado ou vendido

Troque o `status` e rode `node gerar.mjs`. O preço, os botões e o simulador saem sozinhos.
Para retirar de vez, apague o bloco e gere de novo.

## Bairro novo

O desenho do bairro precisa existir em `dados/mapa.json`. Em `dados/bairros.json`, informe `placa`, a posição da placa em unidades do mapa,
e, se ela ficar longe do bairro, `haste`: início x, início y, comprimento e `h` ou `v`.

## Ver e testar

```
node ferramentas/servir.mjs
node --test
```

## Mudar de endereço

Troque `urlBase` em `dados/empresa.json`, com barra no fim, e gere de novo. Para liberar o site no Google, ponha `aparecerNoGoogle` como `true`.

Se mudar o `id` de um imóvel já divulgado, rode `node gerar.mjs --codigo id-antigo` e guarde o resultado em `codigosAntigos`. O link antigo `#id-antigo` leva à página nova.

## Créditos

Mapa: © colaboradores do OpenStreetMap, sob a ODbL. O limite dos bairros é aproximado. Fontes Sofia Sans, licença em `fontes/OFL.txt`.

## Endereço

Este site fica em `v2/`; a versão anterior continua na raiz. O GitHub Pages só usa a `404.html` da raiz: depois de gerar, copie `v2/404.html` para lá.
