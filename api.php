<?php
// Diário — API. Toda ação confere sessão, permissão e dono do registro.
declare(strict_types=1);
date_default_timezone_set('America/Sao_Paulo');

$privado = getenv('DIARIO_PRIVADO') ?: dirname(__DIR__, 2) . '/diario-privado';

function sair_json(array $d, int $status = 200): void {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($d, JSON_UNESCAPED_UNICODE);
    exit;
}
function falha(string $msg, int $status = 400): void { sair_json(['ok' => false, 'mensagem' => $msg], $status); }

header('Cache-Control: no-store');
header('X-LiteSpeed-Cache-Control: no-cache');
header('X-Content-Type-Options: nosniff');

if (!is_file("$privado/config.php")) falha('Falta o arquivo diario-privado/config.php no servidor.', 500);
$cfg = require "$privado/config.php";
$dados = $cfg['dados'];
if (!is_dir("$dados/img") && !mkdir("$dados/img", 0700, true)) falha('Não consegui criar a pasta de dados.', 500);
if (!is_dir("$dados/sessoes")) mkdir("$dados/sessoes", 0700, true);

set_exception_handler(function (Throwable $e) { error_log('diario: ' . $e); falha('Erro interno.', 500); });

$db = new PDO("sqlite:$dados/diario.sqlite", null, null, [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
$db->exec('PRAGMA busy_timeout=5000');
$db->exec('CREATE TABLE IF NOT EXISTS entradas(
    id INTEGER PRIMARY KEY AUTOINCREMENT, usuario TEXT NOT NULL, data TEXT NOT NULL, texto TEXT NOT NULL DEFAULT "",
    imagem TEXT, exemplo INTEGER NOT NULL DEFAULT 0, excluido_em TEXT, atualizado_em TEXT NOT NULL)');
$db->exec('CREATE INDEX IF NOT EXISTS ix_entradas ON entradas(usuario, excluido_em, data)');
$db->exec('CREATE TABLE IF NOT EXISTS usuarios(usuario TEXT PRIMARY KEY, titulo TEXT NOT NULL DEFAULT "pequenas vitórias",
    capa TEXT NOT NULL DEFAULT "preta", letra TEXT NOT NULL DEFAULT "mansalva")');
$colunas = array_column($db->query('PRAGMA table_info(entradas)')->fetchAll(), 'name');
if (!in_array('publica', $colunas, true)) $db->exec('ALTER TABLE entradas ADD COLUMN publica INTEGER NOT NULL DEFAULT 0');
if (!in_array('angulo', $colunas, true)) $db->exec('ALTER TABLE entradas ADD COLUMN angulo INTEGER');   // nulo = o caderno escolhe
if (!in_array('arranjo', $colunas, true)) $db->exec('ALTER TABLE entradas ADD COLUMN arranjo TEXT');   // onde ficam foto, texto e desenhos
if (!in_array('fitas', $colunas, true)) $db->exec('ALTER TABLE entradas ADD COLUMN fitas TEXT');       // cores das fitinhas, separadas por vírgula
if (!in_array('fitas', array_column($db->query('PRAGMA table_info(usuarios)')->fetchAll(), 'name'), true)) $db->exec('ALTER TABLE usuarios ADD COLUMN fitas TEXT');   // nomes em JSON; nulo = os de fábrica

// Visitas: sem login e sem sessão. Só saem daqui as páginas marcadas pelo dono, fora da lixeira.
// O dono é o de config.php ('dono') ou, sem isso, o primeiro usuário que entrou.
if (in_array($_GET['acao'] ?? '', ['visita', 'imagem_visita'], true)) {
    $dono = mb_strtolower((string) ($cfg['dono'] ?? $db->query('SELECT usuario FROM usuarios ORDER BY rowid LIMIT 1')->fetchColumn()));
    if ($_GET['acao'] === 'imagem_visita') {
        $s = $db->prepare('SELECT imagem FROM entradas WHERE id=? AND usuario=? AND publica=1 AND excluido_em IS NULL');
        $s->execute([(int) ($_GET['id'] ?? 0), $dono]);
        $img = $s->fetchColumn();
        if (!$img || !is_file("$dados/img/$img")) falha('Sem imagem.', 404);
        header('Content-Type: image/png');
        header('Cache-Control: private, max-age=120');
        readfile("$dados/img/$img");
        exit;
    }
    $s = $db->prepare('SELECT titulo,capa,letra FROM usuarios WHERE usuario=?');
    $s->execute([$dono]);
    $ajustes = $s->fetch() ?: ['titulo' => 'pequenas vitórias', 'capa' => 'preta', 'letra' => 'mansalva'];
    $s = $db->prepare('SELECT id,data,texto,imagem,angulo,arranjo FROM entradas WHERE usuario=? AND publica=1 AND excluido_em IS NULL ORDER BY data, id');
    $s->execute([$dono]);
    sair_json(['ok' => true, 'ajustes' => $ajustes, 'entradas' => array_map(fn($r) => ['id' => (int) $r['id'],
        'data' => substr($r['data'], 0, 10) . 'T12:00', 'texto' => $r['texto'], 'temImagem' => (bool) $r['imagem'],
        'versao' => substr((string) $r['imagem'], 0, 8), 'angulo' => $r['angulo'] === null ? null : (int) $r['angulo'],
        'arranjo' => $r['arranjo'] ? json_decode($r['arranjo'], true) : null], $s->fetchAll())]);
}

$https = !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
ini_set('session.use_strict_mode', '1');
ini_set('session.gc_maxlifetime', '43200');
session_save_path("$dados/sessoes");
session_name('diario_sess');
session_set_cookie_params(['httponly' => true, 'samesite' => 'Strict', 'secure' => $https,
    'path' => rtrim(dirname($_SERVER['SCRIPT_NAME']), '/') . '/']);
session_start();
if (isset($_SESSION['visto']) && time() - $_SESSION['visto'] > 43200) $_SESSION = [];
$_SESSION['visto'] = time();
$_SESSION['csrf'] = $_SESSION['csrf'] ?? bin2hex(random_bytes(16));

$acao = (string) ($_GET['acao'] ?? '');
$metodo = $_SERVER['REQUEST_METHOD'];
$corpo = [];
if ($metodo === 'POST') {
    if (!hash_equals($_SESSION['csrf'], (string) ($_SERVER['HTTP_X_CSRF'] ?? ''))) falha('A página expirou. Recarregue.', 403);
    $corpo = json_decode((string) file_get_contents('php://input'), true);
    if (!is_array($corpo)) $corpo = [];
}

// Sem autorização ligada no Aut2x (campo ausente), tudo é permitido. Com ela, vale o que foi marcado.
function pode(string $c): bool {
    $p = $_SESSION['permissoes'] ?? null;
    return $p === null || in_array($c, $p, true);
}
function exigir(string $c): void { if (!pode($c)) falha('Seu usuário não tem essa permissão.', 403); }

function data_valida($v): string {
    $d = is_string($v) ? DateTime::createFromFormat('!Y-m-d\TH:i', substr($v, 0, 16)) : false;
    if (!$d || $d->format('Y-m-d\TH:i') !== substr($v, 0, 16)) falha('Data inválida.');
    return $d->format('Y-m-d\TH:i');
}
function texto_valido($v): string {
    $t = trim(is_string($v) ? $v : '');
    return mb_substr($t, 0, 2000);
}
// Fitinhas: as cores são fixas; o nome de cada uma é do usuário. Nome vazio = fita fora de uso.
const FITAS = ['vinho' => 'família', 'azul' => 'trabalho', 'laranja' => 'corrida', 'verde' => 'viagens', 'amarela' => 'amigos', 'roxa' => 'saúde'];
function fitas_validas($v): ?string {
    $r = array_values(array_filter(array_keys(FITAS), fn($c) => is_array($v) && in_array($c, $v, true)));
    return $r ? implode(',', $r) : null;
}
function nomes_fitas(?string $json): array {
    $v = $json ? json_decode($json, true) : null;
    return is_array($v) ? array_merge(array_fill_keys(array_keys(FITAS), ''), array_intersect_key($v, FITAS)) : FITAS;
}
function angulo_valido($v): ?int { return is_int($v) || is_float($v) ? (int) max(-25, min(25, round($v))) : null; }
// Arranjo da página: f = foto [x, y], t = texto [x, y], d = desenhos. Só números dentro da página e nomes simples.
function arranjo_valido($v): ?string {
    if (!is_array($v)) return null;
    $n = fn($x, $min, $max) => max($min, min($max, is_int($x) || is_float($x) ? round($x, 2) : 0));
    $r = [];
    foreach (['f', 't'] as $k) if (is_array($v[$k] ?? null)) $r[$k] = [(int) $n($v[$k][0] ?? 0, -700, 700), (int) $n($v[$k][1] ?? 0, -700, 700)];
    foreach (array_slice(is_array($v['d'] ?? null) ? array_values($v['d']) : [], 0, 30) as $d) {
        if (!is_array($d) || !is_string($d['n'] ?? null) || !preg_match('/^[a-z-]{1,24}$/', $d['n'])) continue;
        $r['d'][] = ['n' => $d['n'], 'x' => (int) $n($d['x'] ?? 0, -700, 700), 'y' => (int) $n($d['y'] ?? 0, -700, 700),
            'a' => (int) $n($d['a'] ?? 0, -360, 360), 'e' => $n($d['e'] ?? 1, .3, 3)];
    }
    return $r ? json_encode($r) : null;
}
// A imagem é sempre redesenhada pelo GD: o que não for imagem de verdade é recusado.
function guardar_imagem(string $dataUrl, string $dados): string {
    if (!preg_match('#^data:image/(png|jpeg|webp|gif);base64,#', $dataUrl, $m)) falha('Use uma imagem PNG, JPG, WEBP ou GIF.');
    $bin = base64_decode(substr($dataUrl, strlen($m[0])), true);
    if ($bin === false || strlen($bin) > 6 * 1024 * 1024) falha('Imagem grande demais (máximo 6 MB).');
    $info = @getimagesizefromstring($bin);
    if (!$info || $info[0] * $info[1] > 16000000) falha('Não consegui ler essa imagem.');
    $src = @imagecreatefromstring($bin);
    if (!$src) falha('Não consegui ler essa imagem.');
    $k = min(1, 1600 / max($info[0], $info[1]));
    $w = max(1, (int) round($info[0] * $k)); $h = max(1, (int) round($info[1] * $k));
    $dst = imagecreatetruecolor($w, $h);
    imagealphablending($dst, false); imagesavealpha($dst, true);
    imagecopyresampled($dst, $src, 0, 0, 0, 0, $w, $h, $info[0], $info[1]);
    $nome = bin2hex(random_bytes(16)) . '.png';
    if (!imagepng($dst, "$dados/img/$nome", 8)) falha('Não consegui gravar a imagem.', 500);
    return $nome;
}
function apagar_imagem(?string $nome, string $dados): void {
    if ($nome && preg_match('/^[a-f0-9]{32}\.png$/', $nome)) @unlink("$dados/img/$nome");
}
function registro(PDO $db, $id): array {
    $s = $db->prepare('SELECT * FROM entradas WHERE id=? AND usuario=?');
    $s->execute([(int) $id, $_SESSION['usuario']]);
    $r = $s->fetch();
    if (!$r) falha('Entrada não encontrada.', 404);
    return $r;
}
function publico(array $r): array {
    return ['id' => (int) $r['id'], 'data' => $r['data'], 'texto' => $r['texto'], 'temImagem' => (bool) $r['imagem'],
        'versao' => substr((string) $r['imagem'], 0, 8), 'exemplo' => (bool) $r['exemplo'], 'publica' => (bool) $r['publica'], 'angulo' => $r['angulo'] === null ? null : (int) $r['angulo'],
        'arranjo' => $r['arranjo'] ? json_decode($r['arranjo'], true) : null, 'fitas' => $r['fitas'] ? explode(',', $r['fitas']) : [], 'excluidoEm' => $r['excluido_em']];
}
function inserir(PDO $db, string $data, string $texto, ?string $img, int $exemplo = 0, ?string $excluido = null, int $publica = 0, ?int $angulo = null, ?string $arranjo = null, ?string $fitas = null): int {
    $db->prepare('INSERT INTO entradas(usuario,data,texto,imagem,exemplo,excluido_em,publica,angulo,arranjo,fitas,atualizado_em) VALUES(?,?,?,?,?,?,?,?,?,?,?)')
       ->execute([$_SESSION['usuario'], $data, $texto, $img, $exemplo, $excluido, $publica, $angulo, $arranjo, $fitas, date('c')]);
    return (int) $db->lastInsertId();
}
function semear(PDO $db, string $dados): void {
    $lista = [
        [13, null, 'comecei este caderno para lembrar das coisas boas', false],
        [11, 'mensagem.png', 'isto aqui ganhou a minha semana', false],
        [9, null, 'dormi bem e acordei sem despertador', false],
        [7, 'entrega.png', 'entreguei no prazo!', false],
        [5, null, 'toque numa lembrança para reler ou mudar', false],
        [3, 'corrida.png', '5 km, meu melhor tempo do mês', false],
        [2, null, 'cole (Ctrl+V) ou arraste um print no caderno', false],
        [1, null, 'no botão Aa: capa, letra, procurar, lixeira e cópia', false],
        [4, null, 'uma página arrancada: dá para colar de volta', true],
    ];
    foreach ($lista as [$dias, $arq, $texto, $lixo]) {
        $img = null;
        if ($arq) {
            $img = bin2hex(random_bytes(16)) . '.png';
            copy(__DIR__ . "/exemplos/$arq", "$dados/img/$img");
        }
        inserir($db, date('Y-m-d\TH:i', strtotime("-$dias days")), $texto, $img, 1, $lixo ? date('c') : null);
    }
}
function sessao_publica(PDO $db): array {
    $r = ['ok' => true, 'csrf' => $_SESSION['csrf'], 'usuario' => $_SESSION['usuario'] ?? null];
    if (!empty($_SESSION['usuario'])) {
        $s = $db->prepare('SELECT titulo,capa,letra,fitas FROM usuarios WHERE usuario=?');
        $s->execute([$_SESSION['usuario']]);
        $r['ajustes'] = $s->fetch();
        $r['fitasDeFabrica'] = $r['ajustes']['fitas'] === null;
        $r['ajustes']['fitas'] = nomes_fitas($r['ajustes']['fitas']);
        $r['pode'] = [];
        foreach (['ver', 'criar', 'editar', 'excluir'] as $p) $r['pode'][$p] = pode("registros.$p");
        $r['pode']['exportar'] = pode('dados.exportar');
        $r['pode']['importar'] = pode('dados.importar');
    }
    return $r;
}

if ($acao === 'sessao') sair_json(sessao_publica($db));

if ($acao === 'entrar' && $metodo === 'POST') {
    $ch = curl_init(rtrim($cfg['aut2x_url'], '/') . '/v1/login');
    curl_setopt_array($ch, [CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 5,
        CURLOPT_TIMEOUT => 10, CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'X-Aut2x-Key: ' . $cfg['aut2x_key']],
        CURLOPT_POSTFIELDS => json_encode(['usuario' => trim((string) ($corpo['usuario'] ?? '')), 'senha' => (string) ($corpo['senha'] ?? '')])]);
    $resp = curl_exec($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    $j = is_string($resp) ? json_decode($resp, true) : null;
    if ($status === 200 && ($j['ok'] ?? false) === true && !empty($j['usuario'])) {
        session_regenerate_id(true);
        $_SESSION['usuario'] = mb_strtolower((string) $j['usuario']);
        $_SESSION['permissoes'] = array_key_exists('permissoes', $j) ? (array) $j['permissoes'] : null;
        $_SESSION['csrf'] = bin2hex(random_bytes(16));
        $s = $db->prepare('INSERT OR IGNORE INTO usuarios(usuario) VALUES(?)');
        $s->execute([$_SESSION['usuario']]);
        if ($s->rowCount() === 1) semear($db, $dados);
        sair_json(sessao_publica($db));
    }
    if ($status === 401) falha('Usuário ou senha incorretos.', 401);
    if ($status === 429) falha('Muitas tentativas. Aguarde 15 minutos.', 429);
    error_log("diario: Aut2x respondeu HTTP $status");
    falha('Não foi possível entrar agora. Confira a configuração do Aut2x.', 502);
}

if (empty($_SESSION['usuario'])) falha('Faça login.', 401);
$eu = $_SESSION['usuario'];

if ($acao === 'imagem') {
    exigir('registros.ver');
    $r = registro($db, $_GET['id'] ?? 0);
    if (!$r['imagem'] || !is_file("$dados/img/{$r['imagem']}")) falha('Sem imagem.', 404);
    header('Content-Type: image/png');
    header('Cache-Control: private, max-age=600');
    readfile("$dados/img/{$r['imagem']}");
    exit;
}
if ($acao === 'listar') {
    exigir('registros.ver');
    $s = $db->prepare('SELECT * FROM entradas WHERE usuario=? ORDER BY data, id');
    $s->execute([$eu]);
    sair_json(['ok' => true, 'entradas' => array_map('publico', $s->fetchAll())]);
}
if ($metodo !== 'POST') falha('Ação inválida.', 405);

switch ($acao) {
    case 'sair':
        $_SESSION = [];
        session_destroy();
        setcookie(session_name(), '', ['expires' => 1] + array_diff_key(session_get_cookie_params(), ['lifetime' => 0]));
        sair_json(['ok' => true]);
    case 'criar':
    case 'importar':
        exigir($acao === 'criar' ? 'registros.criar' : 'dados.importar');
        $data = data_valida($corpo['data'] ?? '');
        $texto = texto_valido($corpo['texto'] ?? '');
        $url = (string) ($corpo['imagem'] ?? '');
        if ($texto === '' && $url === '') falha('Escreva algo ou escolha uma imagem.');
        if ($acao === 'importar') {   // não duplica o que já existe
            $s = $db->prepare('SELECT 1 FROM entradas WHERE usuario=? AND data=? AND texto=? AND (imagem IS NOT NULL)=CAST(? AS INTEGER)');
            $s->execute([$eu, $data, $texto, $url !== '' ? 1 : 0]);
            if ($s->fetch()) sair_json(['ok' => true, 'repetida' => true]);
        }
        $img = $url !== '' ? guardar_imagem($url, $dados) : null;
        sair_json(['ok' => true, 'id' => inserir($db, $data, $texto, $img, 0, null, $acao === 'criar' && ($corpo['publica'] ?? false) === true ? 1 : 0, $img ? angulo_valido($corpo['angulo'] ?? null) : null, arranjo_valido($corpo['arranjo'] ?? null), fitas_validas($corpo['fitas'] ?? null))]);
    case 'atualizar':
        exigir('registros.editar');
        $r = registro($db, $corpo['id'] ?? 0);
        $data = data_valida($corpo['data'] ?? '');
        $texto = texto_valido($corpo['texto'] ?? '');
        $nova = (string) ($corpo['imagem'] ?? '');
        $tirar = !empty($corpo['tirarImagem']);
        if ($texto === '' && $nova === '' && ($tirar || !$r['imagem'])) falha('Escreva algo ou escolha uma imagem.');
        $img = $r['imagem'];
        if ($nova !== '') $img = guardar_imagem($nova, $dados); elseif ($tirar) $img = null;
        $db->prepare('UPDATE entradas SET data=?, texto=?, imagem=?, publica=?, angulo=?, fitas=?, exemplo=0, atualizado_em=? WHERE id=? AND usuario=?')
           ->execute([$data, $texto, $img, ($corpo['publica'] ?? false) === true ? 1 : 0, $img ? angulo_valido($corpo['angulo'] ?? null) : null, array_key_exists('fitas', $corpo) ? fitas_validas($corpo['fitas']) : $r['fitas'], date('c'), $r['id'], $eu]);
        if ($img !== $r['imagem']) apagar_imagem($r['imagem'], $dados);
        sair_json(['ok' => true]);
    case 'arranjar':     // arrastou foto, texto ou desenho na página
        exigir('registros.editar');
        $r = registro($db, $corpo['id'] ?? 0);
        $db->prepare('UPDATE entradas SET arranjo=?, atualizado_em=? WHERE id=? AND usuario=?')
           ->execute([arranjo_valido($corpo['arranjo'] ?? null), date('c'), $r['id'], $eu]);
        sair_json(['ok' => true]);
    case 'excluir':      // vai para a lixeira
    case 'restaurar':
        exigir('registros.excluir');
        $r = registro($db, $corpo['id'] ?? 0);
        $db->prepare('UPDATE entradas SET excluido_em=?, publica=0 WHERE id=? AND usuario=?')
           ->execute([$acao === 'excluir' ? date('c') : null, $r['id'], $eu]);
        sair_json(['ok' => true]);
    case 'apagar':       // definitivo, só de dentro da lixeira
    case 'esvaziar':
    case 'limpar_exemplos':
        exigir('registros.excluir');
        if ($acao === 'apagar') {
            $r = registro($db, $corpo['id'] ?? 0);
            if (!$r['excluido_em']) falha('Mande para a lixeira antes.');
            $alvos = [$r];
        } else {
            $s = $db->prepare('SELECT * FROM entradas WHERE usuario=? AND ' . ($acao === 'esvaziar' ? 'excluido_em IS NOT NULL' : 'exemplo=1'));
            $s->execute([$eu]);
            $alvos = $s->fetchAll();
        }
        foreach ($alvos as $a) {
            $db->prepare('DELETE FROM entradas WHERE id=? AND usuario=?')->execute([$a['id'], $eu]);
            apagar_imagem($a['imagem'], $dados);
        }
        sair_json(['ok' => true, 'total' => count($alvos)]);
    case 'fitas':        // nomes das fitinhas
        exigir('registros.editar');
        $nomes = [];
        foreach (array_keys(FITAS) as $c) $nomes[$c] = mb_substr(trim(is_string($corpo['nomes'][$c] ?? null) ? $corpo['nomes'][$c] : ''), 0, 16);
        $db->prepare('UPDATE usuarios SET fitas=? WHERE usuario=?')->execute([json_encode($nomes, JSON_UNESCAPED_UNICODE), $eu]);
        sair_json(['ok' => true]);
    case 'ajustes':
        exigir('registros.editar');
        $titulo = mb_substr(trim((string) ($corpo['titulo'] ?? '')), 0, 40) ?: 'pequenas vitórias';
        $capa = in_array($corpo['capa'] ?? '', ['navy', 'laranja', 'preta', 'verde', 'vinho'], true) ? $corpo['capa'] : 'preta';
        $letra = in_array($corpo['letra'] ?? '', ['mansalva', 'caveat', 'patrick'], true) ? $corpo['letra'] : 'mansalva';
        $db->prepare('UPDATE usuarios SET titulo=?, capa=?, letra=? WHERE usuario=?')->execute([$titulo, $capa, $letra, $eu]);
        sair_json(['ok' => true]);
}
falha('Ação inválida.', 404);
