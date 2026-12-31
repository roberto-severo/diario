# Guia técnico

Para instalar, publicar, entender e evoluir o código. Vale para a versão 1.5.0.

**Neste guia**

- Colocar no ar: [Onde fica cada coisa](#onde-fica-cada-coisa) · [Instalar](#instalar) · [Publicar uma mudança](#publicar-uma-mudança)
- Referência: [API](#api) · [Banco](#banco) · [Arquivo de cópia](#arquivo-de-cópia) · [Regras que não podem se perder](#regras-que-não-podem-se-perder)
- Como funciona: [Dobra da página](#como-a-página-dobra) · [Papel antigo](#papel-antigo) · [Arranjo](#arranjo-da-página) · [Fitinhas](#fitinhas) · [Retrospectiva](#retrospectiva)
- Mexer no código: [Testar no computador](#testar-no-computador) · [Acrescentar sem estranhar](#acrescentar-sem-estranhar)

## Onde fica cada coisa

No servidor, dentro de `domains/rsevero.com/`:

```
public_html/diario/     este repositório
diario-privado/         fora da área pública, nunca vai para o Git
  config.php            endereço e chave do Aut2x
  dados/                criada sozinha
    diario.sqlite       textos e ajustes
    img/                fotos
    sessoes/            sessões de login
```

| Arquivo | Papel |
|---|---|
| `index.php` | a página; decide o modo: `visita`, `talvez` (há cookie de sessão) ou `entrar` |
| `entrar.php` | abre `index.php` no modo `entrar`; o `.htaccess` atende por `/diario/entrar` |
| `api.php` | todas as ações, regras de acesso e o banco |
| `app.js` | caderno, dobra da página, editor, busca, cópias |
| `retro.js` | PDF: a retrospectiva de um período e a folha de uma lembrança só |
| `album.js` | lista de figuras, cartões (com a área do texto) e desenhos |
| `estilo.css` | aparência |
| `arte/album/`, `arte/desenhos/` | imagens do álbum e desenhos para colar |
| `arte/`, `fontes/`, `exemplos/` | capas e papel, letras, imagens das páginas de exemplo |

## Instalar

Requisitos: PHP 8 com `pdo_sqlite`, `gd`, `curl` e `mbstring`, e um Aut2x.

1. No Aut2x, crie a aplicação e copie a chave.
2. Ao lado da `public_html`, crie `diario-privado/config.php`:

```php
<?php
return array(
    'aut2x_url' => 'https://rsevero.com/aut2x',
    'aut2x_key' => 'a2x_SUA_CHAVE_AQUI',
    'dados'     => __DIR__ . '/dados',
    // 'dono'   => 'usuario',   // opcional: de quem é o caderno que as visitas veem
);
```

3. Dê ao usuário as permissões abaixo.
4. Publique o repositório em `public_html/diario` e entre por `/diario/entrar`.

Sem `dono`, vale o **primeiro usuário que entrou**. Cada usuário do Aut2x com acesso tem o próprio caderno, mas as visitas veem só o do dono.

| Permissão | Libera |
|---|---|
| `registros.ver` | abrir o próprio caderno |
| `registros.criar` | novas páginas |
| `registros.editar` | mudar páginas e ajustes, mostrar para visitas |
| `registros.excluir` | lixeira, apagar de vez, tirar exemplos |
| `dados.exportar` | botões de cópia, planilha, retrospectiva e PDF de uma lembrança (só esconde os botões; quem pode ver já recebe os dados) |
| `dados.importar` | trazer uma cópia |

Se a aplicação não usa autorização no Aut2x, tudo é permitido a quem entrar.

## Publicar uma mudança

1. Se mudou `app.js` ou `estilo.css`, aumente o `?v=` deles (vale também para `album.js` e `retro.js`) em `index.php`. Sem isso, o navegador pode usar a versão antiga.
2. Anote no `CHANGELOG.md`.
3. Envie para a branch `main`.
4. Na Hostinger, em **Advanced → Git** (Avançado → Git), faça o deploy do repositório `diario`, branch `main`, pasta `diario`. O envio ao GitHub sozinho não atualiza o site.
5. Confira: o código-fonte de `rsevero.com/diario` deve mostrar os `?v=` novos, e `api.php?acao=visita` deve responder `"ok":true`.

O deploy não toca em `diario-privado`, então as páginas e a chave continuam lá. Não edite arquivos direto no servidor: o próximo deploy desfaz.

**Voltar atrás:** desfaça o commit com `git revert`, envie e faça o deploy de novo. As colunas novas do banco podem ficar: o código anterior as ignora.

## API

Tudo em `api.php?acao=...`, com resposta em JSON. As ações por POST exigem o cabeçalho `X-CSRF`, com o valor recebido em `sessao`.

| Ação | Quem | Método |
|---|---|---|
| `visita` | qualquer pessoa: ajustes e páginas liberadas do dono | GET |
| `imagem_visita&id=` | qualquer pessoa: foto de página liberada | GET |
| `sessao` | qualquer pessoa: CSRF e, se houver login, ajustes, nomes das fitinhas e permissões | GET |
| `entrar` | qualquer pessoa: `usuario`, `senha` | POST |
| `listar`, `imagem&id=` | `registros.ver` | GET |
| `criar` | `registros.criar`: `data`, `texto`, `imagem`, `publica`, `angulo`, `arranjo`, `fitas` | POST |
| `atualizar` | `registros.editar`: `id`, `data`, `texto`, `imagem`, `tirarImagem`, `publica`, `angulo`, `fitas` | POST |
| `arranjar` | `registros.editar`: `id`, `arranjo` | POST |
| `fitas` | `registros.editar`: `nomes`, um por cor | POST |
| `ajustes` | `registros.editar`: `titulo`, `capa`, `letra` | POST |
| `excluir`, `restaurar`, `apagar` | `registros.excluir`: `id` | POST |
| `esvaziar`, `limpar_exemplos` | `registros.excluir` | POST |
| `importar` | `dados.importar`: os campos de `criar`; ignora `publica` | POST |
| `sair` | logado | POST |

Formatos:

- `data`: `2026-12-30T21:35`, no horário de São Paulo.
- `imagem`: data URL em PNG, JPG, WEBP ou GIF, com até 6 MB.
- `fitas`: lista de cores, como `["azul", "laranja"]`. Cor desconhecida é descartada. Em `atualizar`, se o campo não vier, as fitas ficam como estão.
- `nomes`: `{"azul": "trabalho", "roxa": ""}`, com até 16 caracteres cada. A cor que não vier fica sem nome, ou seja, fora de uso.

Toda resposta traz `ok`. Em erro, `mensagem` já vem em português, pronta para a tela.

| Código | Quando |
|---|---|
| 400 | dado inválido |
| 401 | sem login, ou usuário e senha errados |
| 403 | sem permissão, ou `X-CSRF` vencido |
| 404 | registro ou imagem que não existe ou é de outro usuário |
| 405 | ação de POST chamada por GET |
| 429 | tentativas demais no Aut2x |
| 500, 502 | erro interno; Aut2x fora do ar ou mal configurado |

## Banco

SQLite, em `diario-privado/dados/diario.sqlite`.

**entradas**

| Coluna | Conteúdo |
|---|---|
| `id`, `usuario` | número da lembrança e dono |
| `data` | `AAAA-MM-DDTHH:MM` |
| `texto` | até 2.000 caracteres |
| `imagem` | nome do arquivo em `dados/img`; nulo = sem foto |
| `angulo` | de -25 a 25; nulo = o caderno escolhe pelo `id` |
| `arranjo` | JSON com posições e desenhos ([formato](#arranjo-da-página)) |
| `fitas` | cores separadas por vírgula, como `azul,laranja`; nulo = nenhuma |
| `publica` | 1 = visitas veem |
| `exemplo` | 1 = página de exemplo ainda não editada |
| `excluido_em` | preenchido = está na lixeira |
| `atualizado_em` | última mudança |

**usuarios**

| Coluna | Conteúdo |
|---|---|
| `usuario` | nome no Aut2x, em minúsculas |
| `titulo`, `capa`, `letra` | aparência do caderno |
| `fitas` | JSON cor → nome; nulo = nomes de fábrica |

Tabelas e colunas novas são criadas no próprio `api.php`, na primeira visita depois do deploy. Para acrescentar uma coluna, siga o exemplo de `publica`: confira em `PRAGMA table_info` e só então use `ALTER TABLE`.

## Arquivo de cópia

`guardar uma cópia` gera, no navegador:

```json
{
  "app": "diario-vitorias",
  "versao": 1,
  "fitas": {"vinho": "família", "azul": "trabalho"},
  "entradas": [
    {"data": "2026-12-30T21:35", "texto": "...", "imagem": "data:image/png;base64,...",
     "angulo": -6, "arranjo": null, "fitas": ["azul"]}
  ]
}
```

- `imagem` e `angulo` são nulos quando não há foto.
- Cópias feitas antes da 1.4.0 não têm `fitas` e continuam valendo.
- A importação envia uma lembrança por vez. É repetida, e portanto pulada, a que tem a mesma data, o mesmo texto e a mesma situação de foto (com ou sem).
- Os nomes das fitas só são trazidos se o usuário nunca mudou os seus (`fitasDeFabrica`, em `sessao`).

## Regras que não podem se perder

- Página nova, importada ou restaurada é **privada**.
- O filtro das visitas fica no servidor (`publica=1` e fora da lixeira). O navegador nunca recebe o que não pode mostrar.
- `visita` monta a resposta campo a campo. Campo novo não sai para as visitas por acidente, e fitinhas não saem nunca: o nome pode ser íntimo.
- Toda ação de usuário logado confere sessão, permissão e dono do registro.
- Fotos são redesenhadas no servidor pelo GD e servidas por `api.php`, nunca por link direto.
- A senha vai ao Aut2x e não é guardada.
- Texto do usuário entra na tela por `textContent`, nunca como HTML.

## Como a página dobra

Em `app.js`, na seção "virar a página". A dobra é a reta que fica no meio do caminho entre o canto da folha e o ponto para onde ele foi puxado:

1. `comecarCurva` monta três camadas: a sombra embaixo, a folha que sai e a aba com o verso.
2. `dobrar` calcula a reta, corta a folha com `clip-path` e posiciona o verso com `matrix()`.
3. `soltarCurva` termina a virada ou devolve a folha. Passando de 35% do caminho, ou com um puxão rápido, ela vira.

As contas usam a distância da lombada, por isso servem para os dois lados. Com "reduzir movimento" ligado no sistema, a página troca sem animação.

## Papel antigo

Linhas, manchas, sombra da lombada e borda irregular estão nas imagens `arte/pagina-esq.webp` e `arte/pagina-dir.webp`, com transparência fora do contorno. Para mudar o papel, troque as duas imagens (880 × 1240, uma espelho da outra). `arte/papel.webp` é o fundo dos cartões e janelas.

## Arranjo da página

`arranjo` guarda o que foi arrastado, em pixels do caderno (página de 440 × 620), a partir do centro da lembrança:

```json
{"f": [40, -20], "t": [0, 15], "d": [{"n": "sol", "x": 90, "y": -60, "a": 12, "e": 1.4}]}
```

`f` = foto, `t` = texto, `d` = desenhos (`n` nome do arquivo, `a` ângulo, `e` tamanho). O servidor passa tudo por `arranjo_valido()`.

## Fitinhas

São seis cores fixas, e o usuário só muda os nomes. A lembrança guarda a **cor**, nunca o nome, por isso trocar um nome não mexe nas lembranças.

| Onde | O que há |
|---|---|
| `api.php` | `FITAS` (cores e nomes de fábrica), `fitas_validas()`, `nomes_fitas()` e a ação `fitas` |
| `app.js` | `nomesFitas()` (só as que têm nome), `temFita()`, `abasFitas()` (as fitas embaixo do caderno) |
| `estilo.css` | a cor de cada uma, em `--f`, na seção "fitinhas" |

**O filtro.** `filtro` guarda a cor aberta, ou vazio. `vivas()` devolve tudo o que está fora da lixeira; `folhas()` devolve o que o caderno mostra, já com o filtro. Use `folhas()` para o que depende das páginas e `vivas()` para busca, cópia e retrospectiva. Se o assunto aberto fica vazio, `desenhar()` desfaz o filtro.

**Folhas em branco.** Sem filtro, `vistas()` soma `EM_BRANCO` (3) para quem pode criar. O convite "o que foi bom hoje?" aparece só na próxima vaga, porque a ordem das lembranças é a da data, não a da página em que se clicou.

**Fita sem nome.** Some da tela, mas o editor a reenvia ao guardar, para a marca não se perder.

**Cor nova:** acrescente em `FITAS`, no `api.php`, e a classe com `--f`, no `estilo.css`. Quem já trocou nomes recebe a cor nova sem nome. As três primeiras ficam embaixo da página esquerda e as demais, da direita.

## Retrospectiva

Tudo acontece no navegador, em `retro.js`. Não há biblioteca de PDF, e nenhum dado passa por outro servidor.

1. `doPeriodo()` filtra `vivas()` pelas datas, com as duas pontas incluídas, e pela fita.
2. `capaRetro()` e `resumo()` criam as duas primeiras folhas.
3. Cada lembrança vira um `recorte(x, linha, true)`, o mesmo do caderno em modo **fixo**: sem clique, sem arrastar, sem "visitas veem" e com o ano na data.
4. `cortado()` compara a altura do texto com e sem o limite de linhas. Se o caderno cortaria, `esticar()` põe a lembrança em uma página inteira, volta foto e texto para o centro e diminui a letra, de 26 até 9 pixels, até caber.
5. As imagens são esperadas com `decode()`. Se alguma falha, a montagem para e avisa, em vez de gerar um PDF incompleto.
6. `salvar em PDF` troca o título da página, que vira o nome do arquivo, e chama `window.print()`.

As etapas de abrir a prévia, esperar as imagens e desfazer tudo em caso de erro ficam em `montarFolhas(nome, encher)`, usada também pelo PDF de uma lembrança.

**Uma lembrança só.** `$('umPdf')`, na tela da lembrança, cria uma folha com `recorte(x, -1, true)`. A linha `-1` quer dizer "sozinha": o centro dela é o centro da página, e o que foi arrastado mantém a distância até ele. Se o texto não couber, entra `esticar()`. O PDF usa o que está guardado; `retratoEd()` compara a tela com o estado em que ela abriu e bloqueia o PDF se houver mudança pendente. Lembrança nova não tem o botão.

**Medidas.** A página do caderno tem 440 pixels de largura, e a folha A4, 210 mm (793,7 pixels). A ampliação é `--k: 1.804`. Em tela estreita, a prévia usa `.82`, e a impressão volta para `1.804`.

**Impressão.** Em `estilo.css`, `@page` pede A4 sem margem e `@media print` esconde tudo menos `#retro`. `print-color-adjust: exact` pede ao navegador que imprima o fundo de papel.

**Permissão.** O botão depende de `dados.exportar`, mas isso só o desabilita: quem pode ver as lembranças já as recebeu no navegador.

**Limite.** Todas as folhas ficam na memória do navegador. O teste com cerca de 250 lembranças, quase todas só de texto, montou 132 folhas em menos de um segundo. Um período com muitas fotos pesa mais; se travar, divida em dois.

## Testar no computador

Crie um Aut2x de mentira em uma pasta **fora do repositório**, por exemplo `teste/aut2x/index.php`:

```php
<?php
$b = json_decode(file_get_contents('php://input'), true);
header('Content-Type: application/json');
if ($b['senha'] !== 'teste') { http_response_code(401); exit('{"ok":false}'); }
echo json_encode(['ok' => true, 'usuario' => $b['usuario']]);
```

Crie `teste/privado/config.php` com `aut2x_url` em `http://127.0.0.1:8801` e rode:

```bash
php -S 127.0.0.1:8801 teste/aut2x/index.php
DIARIO_PRIVADO=$PWD/teste/privado php -S 127.0.0.1:8800 -t diario
```

Abra `http://127.0.0.1:8800/entrar.php`. O servidor do PHP não lê o `.htaccess`, por isso o `.php` no fim.

Antes de publicar, confira no computador e no celular:

- [ ] visita sem páginas liberadas; liberar e esconder uma página
- [ ] foto privada por `imagem_visita` responde 404
- [ ] a resposta de `visita` não contém `fitas`
- [ ] virar pelos dois cantos, também com um assunto aberto
- [ ] marcar, filtrar, e mandar para a lixeira a última lembrança de um assunto
- [ ] deixar uma fita sem nome, guardar a lembrança e dar o nome de volta
- [ ] retrospectiva com foto, texto comprido e número ímpar de lembranças; abrir o PDF
- [ ] PDF de uma lembrança: com foto e desenhos arrastados, com texto comprido e com mudança não guardada
- [ ] cópia e importação em outro usuário; importar de novo não duplica

## Acrescentar sem estranhar

- **Capa nova:** imagem em `arte/capa-nome.webp`; o nome na lista de `ajustes` em `api.php`; a cor e a imagem em `estilo.css`; a opção em `index.php`.
- **Figura nova:** imagem `.webp` em `arte/album/` (720 × 510) e uma linha em `FIGURAS`, no `album.js`.
- **Cartão novo:** o mesmo, em `CARTOES`, com a área do texto.
- **Desenho novo:** `.webp` com fundo transparente em `arte/desenhos/` e o nome em `DESENHOS`. Use só letras minúsculas e hífen.
- **Cor de fitinha:** veja [Fitinhas](#fitinhas).
- **Letra nova:** arquivo em `fontes/`; o nome em `api.php`; `@font-face` e `data-letra` em `estilo.css`; a opção em `index.php`.
- **Campo novo na página:** coluna no banco, `publico()`, `criar` e `atualizar` em `api.php`; o editor em `index.php` e `app.js`. Inclua também na cópia (`expJson` e `impArq`, em `app.js`, e `importar`, na API). Só inclua em `visita` se for mesmo para todos verem.
- **Jeito de ser:** é um caderno pessoal. Sem menus, sem marca, e o que não for escrever ou ler fica no botão Aa.
