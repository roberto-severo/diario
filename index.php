<?php
// visita: só as páginas liberadas. talvez: há um cookie de sessão, o app confere. entrar: a tela de login (entrar.php).
$modo = $modo ?? (isset($_GET['visita']) || empty($_COOKIE['diario_sess']) ? 'visita' : 'talvez');
header("Content-Security-Policy: default-src 'self'; img-src 'self' data: blob:; frame-ancestors 'none'; base-uri 'none'");
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: same-origin');
header('Cache-Control: no-store');
header('X-LiteSpeed-Cache-Control: no-cache');
?><!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>pequenas vitórias</title>
<link rel="stylesheet" href="estilo.css?v=12">
</head>
<body data-capa="preta" data-letra="mansalva" data-modo="<?= $modo ?>">
<main id="mesa">
  <div id="palco">
    <div id="cena">
      <div id="bloco"></div>
      <div id="fitas" inert></div>
      <div id="miolo">
        <div class="folhas"></div>
        <div class="pagina esq" id="pEsq"></div><div class="pagina dir" id="pDir"></div>
        <button id="ant" class="canto" aria-label="Página anterior"></button><button id="prox" class="canto" aria-label="Próxima página"></button>
        <button id="aa" type="button" aria-label="Ajustes, busca e lixeira">Aa</button>
        <button id="abaDes" type="button" aria-label="Desenhos para colar"><img src="arte/desenhos/estrela.webp" alt="" draggable="false"></button>
      </div>
      <div id="fitaMarca"></div>
      <button id="capa" type="button" aria-label="Abrir o diário"><span class="frente"><strong id="capaTitulo"></strong></span><span class="verso"></span></button>
      <div id="elastico"></div>
    </div>
  </div>

<?php if ($modo === 'entrar'): ?>
  <form id="fLogin" class="cartao" hidden>
    <h1>oi.</h1>
    <p>Este caderno é seu. Entre para abrir.</p>
    <label>usuário<input name="usuario" autocomplete="username" required></label>
    <label>senha<input name="senha" type="password" autocomplete="current-password" required></label>
    <p class="erro" id="erroLogin" role="alert"></p>
    <button class="forte">entrar</button>
  </form>
<?php endif ?>

  <div id="ola" class="cartao" hidden>
    <h1>olá.</h1>
    <p>Um caderno para os bons momentos: uma mensagem gentil, um trabalho que deu certo, uma corrida terminada. Cole ou arraste um print no caderno e ele fica preso com fita.</p>
    <button id="olaAbrir" class="forte">abrir o diário</button>
  </div>
</main>
<div id="bandeja" hidden><p>arraste para a página</p><div id="bandejaItens"></div><button id="fechaBandeja" type="button">pronto</button></div>
<p id="dica" hidden></p>
<?php if (isset($_GET['visita']) && !empty($_COOKIE['diario_sess'])): ?>
<a id="voltar" href="./" hidden>← voltar ao meu caderno</a>
<?php endif ?>

<dialog id="editor">
  <form id="fEditor">
    <h2 id="edTitulo"></h2>
    <img id="previa" alt="Imagem da lembrança" hidden>
    <div class="linha giro" id="giro" hidden><input name="angulo" type="range" min="-25" max="25" step="1" aria-label="Inclinação da foto"><button type="button" id="jogar">de qualquer jeito</button></div>
    <div id="noCartao" hidden><input id="cartaoTexto" maxlength="160" placeholder="escreva no cartão..." aria-label="Texto do cartão"></div>
    <textarea name="texto" rows="2" maxlength="2000" aria-label="O que foi bom?" placeholder="o que foi bom?"></textarea>
    <p class="erro" id="erroEd" role="alert"></p>
    <div class="linha"><input name="data" type="datetime-local" aria-label="Quando" required>
      <label class="anexo">foto<input id="arquivo" type="file" accept="image/png,image/jpeg,image/webp,image/gif"></label>
      <button type="button" id="verAlbum">álbum</button>
      <button type="button" id="tirar" hidden>sem foto</button></div>
    <div class="marcas" id="edFitas" role="group" aria-label="Fitinhas"></div>
    <label class="visitas"><input type="checkbox" name="publica"> mostrar para visitas</label>
    <div class="linha"><button class="forte" id="salvar">guardar</button><button type="button" id="cancelar">fechar</button><button type="button" id="umPdf">salvar em PDF</button><button type="button" id="excluir" class="rasga">arrancar a página</button></div>
  </form>
</dialog>

<dialog id="album">
  <h2>álbum</h2>
  <h3>cartões para escrever</h3><div class="grade" id="albCartoes"></div>
  <h3>figuras</h3><div class="grade" id="albFiguras"></div>
  <button class="fechar" data-fecha>fechar</button>
</dialog>

<dialog id="leitura">
  <img id="lerImg" alt="" hidden><p id="lerTexto"></p><small id="lerData"></small>
  <button class="fechar" data-fecha>fechar</button>
</dialog>

<dialog id="painel">
  <form id="fAjustes">
    <h2>o seu caderno</h2>
    <label>nome<input name="titulo" maxlength="40"></label>
    <div class="campo">capa<span class="opcoes">
      <label class="cor preta"><input type="radio" name="capa" value="preta"><i title="preta"></i></label>
      <label class="cor vinho"><input type="radio" name="capa" value="vinho"><i title="vinho"></i></label>
      <label class="cor verde"><input type="radio" name="capa" value="verde"><i title="verde"></i></label>
      <label class="cor laranja"><input type="radio" name="capa" value="laranja"><i title="caramelo"></i></label>
      <label class="cor navy"><input type="radio" name="capa" value="navy"><i title="azul"></i></label></span></div>
    <label>letra<select name="letra"><option value="mansalva">rabisco</option><option value="caveat">cursiva</option><option value="patrick">de forma</option></select></label>
  </form>
  <div class="linha">
    <button id="procurar">procurar</button><button id="verFitas">fitinhas</button><button id="verRetro">retrospectiva</button><button id="verLixo">lixeira</button>
    <button id="expJson">guardar uma cópia</button><button id="impBtn">trazer uma cópia</button><button id="expCsv">planilha (CSV)</button>
    <button id="limpar">tirar os exemplos</button><a class="botao" href="./?visita=1">ver como visita</a><button id="sair">sair</button>
  </div>
  <input id="impArq" type="file" accept=".json,application/json" hidden>
  <button class="fechar" data-fecha>pronto</button>
</dialog>

<dialog id="lista">
  <h2>procurar</h2>
  <input id="busca" type="search" placeholder="uma palavra..." aria-label="Buscar">
  <div class="linha"><input id="de" type="date" aria-label="De"><input id="ate" type="date" aria-label="Até">
    <select id="tipo" aria-label="Tipo"><option value="">tudo</option><option value="nota">só texto</option><option value="imagem">com foto</option></select><select id="fitaBusca" aria-label="Fitinha"></select></div>
  <p id="total"></p><div id="itens"></div>
  <button class="fechar" data-fecha>fechar</button>
</dialog>

<dialog id="fitinhas">
  <form id="fFitas">
    <h2>fitinhas</h2>
    <p>Dê um nome a cada cor. Deixe em branco a que não quiser usar.</p>
    <div id="nomes"></div>
    <div class="linha"><button class="forte">guardar</button><button type="button" data-fecha>fechar</button></div>
  </form>
</dialog>

<dialog id="periodo">
  <form id="fRetro">
    <h2>retrospectiva</h2>
    <p>As lembranças de um período, em um caderno para salvar em PDF ou imprimir.</p>
    <label>título<input name="titulo" maxlength="40"></label>
    <div class="linha"><label>de<input name="de" type="date" required></label><label>até<input name="ate" type="date" required></label></div>
    <div class="linha" id="atalhos"><button type="button" data-p="mes">este mês</button><button type="button" data-p="ano">este ano</button><button type="button" data-p="doze">12 meses</button><button type="button" data-p="tudo">tudo</button></div>
    <label id="retroFita">assunto<select name="fita"></select></label>
    <p id="retroTotal" role="status"></p>
    <div class="linha"><button class="forte" id="montar">montar</button><button type="button" data-fecha>fechar</button></div>
  </form>
</dialog>

<dialog id="lixeira">
  <h2>lixeira</h2><div id="lixo"></div>
  <div class="linha"><button id="esvaziar" class="rasga">esvaziar</button><button data-fecha>fechar</button></div>
</dialog>

<dialog id="pergunta"><p id="pTexto"></p><div class="linha"><button id="pSim" class="rasga">sim</button><button id="pNao">não</button></div></dialog>
<div id="retro" hidden>
  <div id="retroBarra"><button id="retroPdf" class="forte" type="button">salvar em PDF</button><span>na janela que abrir, escolha “Salvar como PDF”</span><button id="retroFecha" type="button">fechar</button></div>
  <div id="retroFolhas"></div>
</div>
<div id="aviso" role="status"></div>
<script src="album.js?v=1" defer></script>
<script src="app.js?v=12" defer></script>
<script src="retro.js?v=2" defer></script>
</body>
</html>
