# Guia técnico

Para instalar, publicar, entender e evoluir o código.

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
| `retro.js` | retrospectiva: escolhe o período, monta as folhas A4 e chama a impressão |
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
| `dados.exportar` | botões de cópia, planilha e retrospectiva (só esconde os botões; quem pode ver já recebe os dados) |
| `dados.importar` | trazer uma cópia |

Se a aplicação não usa autorização no Aut2x, tudo é permitido a quem entrar.

## Publicar uma mudança

1. Se mudou `app.js` ou `estilo.css`, aumente o `?v=` deles (vale também para `album.js` e `retro.js`) em `index.php`. Sem isso, o navegador pode usar a versão antiga.
2. Anote no `CHANGELOG.md`.
3. Envie para a branch `main`.
4. Na Hostinger, em **Avançado → Git**, faça o deploy do repositório `diario`.

O deploy não toca em `diario-privado`, então as páginas e a chave continuam lá. Não edite arquivos direto no servidor: o próximo deploy desfaz.

## API

Tudo em `api.php?acao=...`, com resposta em JSON. As ações por POST exigem o cabeçalho `X-CSRF`, com o valor recebido em `sessao`.

| Ação | Quem | Método |
|---|---|---|
| `visita` | qualquer pessoa: ajustes e páginas liberadas do dono | GET |
| `imagem_visita&id=` | qualquer pessoa: foto de página liberada | GET |
| `sessao` | qualquer pessoa: CSRF e, se houver login, ajustes e permissões | GET |
| `entrar` | qualquer pessoa: `usuario`, `senha` | POST |
| `listar`, `imagem&id=` | logado | GET |
| `criar`, `atualizar` | logado: `data`, `texto`, `imagem`, `publica`, `angulo`, `fitas` | POST |
| `fitas` | logado: `nomes`, um por cor | POST |
| `arranjar` | logado: `id`, `arranjo` | POST |
| `excluir`, `restaurar`, `apagar`, `esvaziar`, `limpar_exemplos` | logado | POST |
| `importar`, `ajustes`, `sair` | logado | POST |

## Banco

- **entradas**: `id`, `usuario`, `data`, `texto`, `imagem` (nome do arquivo), `exemplo`, `excluido_em` (preenchido = lixeira), `publica`, `angulo` (de -25 a 25; vazio = o caderno escolhe pelo `id`), `arranjo` (JSON), `fitas` (cores separadas por vírgula), `atualizado_em`
- **usuarios**: `usuario`, `titulo`, `capa`, `letra`, `fitas` (JSON cor → nome; nulo = nomes de fábrica)

Tabelas e colunas novas são criadas no próprio `api.php`, na primeira visita depois do deploy. Para acrescentar uma coluna, siga o exemplo de `publica`: confira em `PRAGMA table_info` e só então use `ALTER TABLE`.

## Regras que não podem se perder

- Página nova, importada ou restaurada é **privada**.
- O filtro das visitas fica no servidor (`publica=1` e fora da lixeira). O navegador nunca recebe o que não pode mostrar.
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

As cores são fixas (`FITAS`, em `api.php`; `--f`, em `estilo.css`) e o usuário só muda os nomes. A lembrança guarda a cor, nunca o nome. `visita` não envia fitas nem nomes, porque o nome pode ser íntimo. No `app.js`, `folhas()` é o que o caderno mostra (com o filtro) e `vivas()` é tudo fora da lixeira.

## Retrospectiva

Tudo acontece no navegador. `retro.js` usa o mesmo `recorte()` do caderno, no modo `fixo`, dentro de folhas A4 ampliadas por `--k`. O PDF sai por `window.print()`, com as regras de `@media print`: não há biblioteca de PDF. Se mudar o desenho da página, confira também o PDF.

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

Antes de publicar, confira: visita sem páginas liberadas; liberar e esconder uma página; foto privada por `imagem_visita` responde 404; virar pelos dois cantos no computador e no celular; lixeira; cópia e importação.

## Acrescentar sem estranhar

- **Capa nova:** imagem em `arte/capa-nome.webp`; o nome na lista de `ajustes` em `api.php`; a cor e a imagem em `estilo.css`; a opção em `index.php`.
- **Figura nova:** imagem `.webp` em `arte/album/` (720 × 510) e uma linha em `FIGURAS`, no `album.js`.
- **Cartão novo:** o mesmo, em `CARTOES`, com a área do texto.
- **Desenho novo:** `.webp` com fundo transparente em `arte/desenhos/` e o nome em `DESENHOS`. Use só letras minúsculas e hífen.
- **Letra nova:** arquivo em `fontes/`; o nome em `api.php`; `@font-face` e `data-letra` em `estilo.css`; a opção em `index.php`.
- **Campo novo na página:** coluna no banco, `publico()`, `criar` e `atualizar` em `api.php`; o editor em `index.php` e `app.js`. Só inclua em `visita` se for mesmo para todos verem.
- **Jeito de ser:** é um caderno pessoal. Sem menus, sem marca, e o que não for escrever ou ler fica no botão Aa.
