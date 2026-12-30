# Manual do usuário

## Dois endereços

| Endereço | Quem usa | O que aparece |
|---|---|---|
| `rsevero.com/diario` | visitas | o caderno, só com as páginas liberadas |
| `rsevero.com/diario/entrar` | você | o cartão de login |

Guarde o segundo nos favoritos. Depois de entrar, `rsevero.com/diario` também abre o seu caderno completo naquele navegador, até você sair ou passar 12 horas sem usar.

O endereço de entrada não é um segredo. O que protege o diário é a sua senha do Aut2x.

![Cartão de login](img/entrar.jpg)

## Abrir e folhear

- **Abrir:** clique na capa.
- **Virar a página:** pegue o **canto inferior direito** e arraste para a esquerda. Para voltar, puxe o canto inferior esquerdo para a direita.
- Se soltar cedo, a folha volta para o lugar.
- Também dá para só clicar no canto, usar as setas ← → do teclado ou deslizar o dedo no celular.
- **Fechar:** tecla Esc ou clique fora do caderno.

![Virando a página](img/virar.jpg)

## Escrever uma lembrança

1. Vá até a última página e clique em **o que foi bom hoje?**
2. Escreva. **Enter** guarda; Shift+Enter pula linha.
3. Se quiser, mude a data ou junte uma foto.

**Jeito rápido:** com o caderno aberto, cole (Ctrl+V ou ⌘V) um print ou um texto, ou arraste uma imagem para a janela.

Limites: 2.000 caracteres por página e uma foto de até 6 MB (PNG, JPG, WEBP ou GIF). Fotos grandes são reduzidas, e a cópia guardada perde a localização e os outros dados da câmera.

## Colar a foto torta

Toda foto nova já entra um pouco torta, como se tivesse sido colada na pressa. Com a foto na tela de edição:

- **arraste a barra** para inclinar para um lado ou para o outro, até 25 graus; no meio, fica reta;
- **de qualquer jeito** sorteia uma inclinação;
- clique em **guardar**.

![Fotos tortas no caderno](img/torta.jpg)

## Mudar ou arrancar

Clique na lembrança. Ali você muda texto, data e foto. **Arrancar a página** manda para a lixeira.

![Editar uma lembrança](img/editor.jpg)

## Mostrar para visitas

1. Clique na lembrança.
2. Marque **mostrar para visitas**.
3. Clique em **guardar**.

A página passa a ter um pontinho verde com "visitas veem". Para esconder, desmarque e guarde.

- Toda página nova é privada.
- Visitas veem o texto, a foto e o dia. Não veem a hora, o seu usuário, a busca nem a lixeira, e não podem mudar nada.
- O nome, a capa e a letra do caderno aparecem para todos.
- Página arrancada sai do ar na hora. Se voltar da lixeira, volta **privada**.
- **Aa → ver como visita** mostra exatamente o que os outros veem. Para sair da prévia, clique em **voltar ao meu caderno**, no alto da tela. Só você vê esse botão, e não precisa entrar de novo.

> Antes de liberar um print, veja se ele mostra nome, telefone ou mensagem de outra pessoa. Esconder depois não desfaz uma cópia que alguém já tenha feito.

## O botão Aa

![Ajustes](img/ajustes.jpg)

| Opção | O que faz |
|---|---|
| nome, capa, letra | muda a aparência do caderno e salva na hora |
| procurar | busca por palavra, período e tipo; não liga para acentos |
| lixeira | **colar de volta** recupera; **jogar fora** apaga de vez |
| guardar uma cópia | baixa um arquivo `.json` com textos e fotos |
| trazer uma cópia | recoloca as páginas do `.json`, sem duplicar as que já existem |
| planilha (CSV) | baixa data e texto para abrir no Excel; não leva fotos |
| tirar os exemplos | apaga de vez os exemplos que você não editou |
| ver como visita | abre o caderno como os outros o veem |
| sair | encerra a sessão neste navegador |

A cópia não leva a lixeira nem a marca de "visitas veem": páginas trazidas de uma cópia chegam privadas. Guarde uma cópia de tempos em tempos.

## Se algo der errado

| Mensagem ou situação | O que fazer |
|---|---|
| Usuário ou senha incorretos | confira a senha no Aut2x |
| Muitas tentativas | espere 15 minutos |
| Não foi possível entrar agora | o Aut2x está fora do ar ou a chave em `config.php` está errada |
| Seu usuário não tem essa permissão | marque a permissão no Aut2x, saia e entre de novo |
| A página expirou | recarregue a página |
| Falta o arquivo diario-privado/config.php | veja a instalação no [guia técnico](TECNICO.md) |
