'use strict';
const $ = (id) => document.getElementById(id);
let csrf = '', eu = null, entradas = [], pagina = 0, editando = null, imagemNova = '', tirar = false;

async function api(acao, corpo, extra = '') {
  const r = await fetch(`api.php?acao=${acao}${extra}`, corpo === undefined ? {} :
    { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF': csrf }, body: JSON.stringify(corpo) });
  const j = await r.json().catch(() => ({ ok: false, mensagem: 'O servidor respondeu de forma inesperada.' }));
  if (!j.ok) {
    if (r.status === 401 && acao !== 'entrar' && eu) { eu = null; mostrarLogin(); }
    throw new Error(j.mensagem || 'Falhou.');
  }
  return j;
}
function avisar(t) { $('aviso').textContent = t; clearTimeout(avisar.t); avisar.t = setTimeout(() => ($('aviso').textContent = ''), 3500); }
const tentar = (fn) => async (...a) => { try { await fn(...a); } catch (e) { avisar(e.message); } };
function perguntar(texto) {
  return new Promise((ok) => {
    const d = $('pergunta'); $('pTexto').textContent = texto;
    const fim = (v) => { d.close(); ok(v); };
    $('pSim').onclick = () => fim(true); $('pNao').onclick = () => fim(false); d.oncancel = () => ok(false);
    d.showModal();
  });
}
const el = (tag, classe, texto) => { const e = document.createElement(tag); if (classe) e.className = classe; if (texto !== undefined) e.textContent = texto; return e; };
const urlImg = (x) => `api.php?acao=${eu.visita ? 'imagem_visita' : 'imagem'}&id=${x.id}&v=${x.versao}`;
const quando = (s) => new Date(s).toLocaleString('pt-BR', { dateStyle: 'medium', timeStyle: 'short' });
const vivas = () => entradas.filter((x) => !x.excluidoEm);
const agora = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };

function fecharTudo() { for (const d of document.querySelectorAll('dialog')) if (d.open) d.close(); }
function cartao(qual) {                        // o papel ao lado do caderno fechado: login, olá ou nada
  for (const id of ['fLogin', 'ola']) if ($(id)) $(id).hidden = id !== qual;
  document.body.classList.toggle('com-cartao', !!qual);
  $('dica').hidden = !!qual || aberto;
  ajustarCena();
}
function mostrarLogin() {
  if (!$('fLogin')) { location.href = 'entrar'; return; }
  fecharTudo(); abrirLivro(false); cartao('fLogin');
  entradas = []; $('pEsq').replaceChildren(); $('pDir').replaceChildren(); $('itens').replaceChildren(); $('lixo').replaceChildren();
  $('capaTitulo').textContent = 'pequenas vitórias';
}
function aplicar(s) {
  csrf = s.csrf || ''; eu = s; $('aa').hidden = !!s.visita;
  const a = s.ajustes;
  document.body.dataset.capa = a.capa; document.body.dataset.letra = a.letra;
  $('capaTitulo').textContent = document.title = a.titulo;
  for (const k of ['titulo', 'capa', 'letra']) $('fAjustes').elements[k].value = a[k];
  $('expJson').disabled = $('expCsv').disabled = !s.pode.exportar;
  $('impBtn').disabled = !s.pode.importar;
  $('limpar').disabled = $('esvaziar').disabled = !s.pode.excluir;
}
async function carregar() {
  entradas = (await api('listar')).entradas;
  desenhar(); listar(); lixeira();
}
// ---------- o diário: capa que abre, páginas que viram
let aberto = false, virando = false;
const estreito = () => innerWidth < 720;
const porVista = () => (estreito() ? 2 : 4);
const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const vistas = () => Math.max(1, Math.ceil((vivas().length + (eu.pode.criar ? 1 : 0)) / porVista()));
function ajustarCena() {
  const palco = $('palco'); if (!palco.clientWidth) return;
  const largura = aberto && !estreito() ? 880 : 440;
  const altura = document.body.classList.contains('com-cartao') && estreito() ? innerHeight * 0.45 : innerHeight - (estreito() ? 120 : 90);
  const k = Math.max(0.3, Math.min(1.15, palco.clientWidth / (largura + 50), altura / 690));
  $('cena').style.transform = `translateX(-50%) scale(${k})`;
  palco.style.height = `${690 * k}px`;
}
// Foto colada torta: o ângulo escolhido ou, sem escolha, um que depende só do número da página.
const jeito = (x) => x.angulo ?? Math.round(Math.sin(x.id * 2.4) * 10);
function entortar(e, a) { e.style.setProperty('--a', `${a}deg`); e.style.setProperty('--s', (1 / (1 + Math.abs(a) / 60)).toFixed(3)); }
function recorte(x) {
  const b = el('button', `recorte r${x.id % 4}`); b.type = 'button'; b.dataset.id = x.id; if (x.id === recem) b.classList.add('colando');
  if (x.temImagem) {
    const f = el('span', 'foto'), i = el('img'); i.src = urlImg(x); i.alt = ''; i.draggable = false;
    entortar(f, jeito(x)); f.style.setProperty('--x', `${Math.round(Math.cos(x.id * 78.233) * 16)}px`);
    f.append(i, el('span', 'adesivo'), el('span', 'adesivo b')); b.append(f);
  }
  if (x.texto) b.append(el('span', x.temImagem ? 't legenda' : 't', x.texto));
  b.append(el('small', '', new Date(x.data).toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'long' })));
  if (x.publica) b.append(el('span', 'amostra', 'visitas veem'));
  b.onclick = () => (eu.visita ? ler(x) : abrir(x));
  return b;
}
function celulas(n) {                        // as entradas da vista n
  const c = vivas().slice(n * porVista(), (n + 1) * porVista()).map(recorte);
  if (c.length < porVista() && eu.pode.criar) {
    const v = el('button', 'recorte vazio', 'o que foi bom hoje?'); v.type = 'button'; v.onclick = () => abrir(null); c.push(v);
  }
  if (!c.length && eu.visita) c.push(el('div', 'recorte branco', 'ainda não há páginas para mostrar.'));
  while (c.length < porVista()) c.push(el('div'));
  return c;
}
let recem = null; // entrada recém-guardada: entra colando, mesmo se a página for redesenhada
function desenhar() {
  if (curva) { curva.cam.remove(); curva = null; virando = false; }
  pagina = Math.min(Math.max(pagina, 0), vistas() - 1);
  const c = celulas(pagina);
  $('pEsq').replaceChildren(...(estreito() ? [] : c.slice(0, 2)));
  $('pDir').replaceChildren(...(estreito() ? c : c.slice(2)));
  cantos();
}
// ---------- virar a página: o papel dobra e acompanha o dedo ou o mouse
// Contas em "distância da lombada": x vai de 0 (lombada) a W (borda), dos dois lados do livro.
// A dobra é a mediatriz entre o canto da folha e o ponto P para onde ele foi puxado.
const W = 440, H = 620, CANTO = { x: W, y: H }, VIRADO = { x: -W, y: H };
let curva = null;
function comecarCurva(d) {
  const n = pagina + d;
  if (virando || n < 0 || n >= vistas()) return null;
  virando = true;
  const est = estreito(), volta = est && d < 0, lado = est ? 1 : d;   // no celular há uma página só: voltar é desvirar
  const novo = celulas(n), alvo = lado > 0 ? $('pDir') : $('pEsq'), antigo = [...alvo.children];
  const cam = el('div', 'curva'), baixo = el('div', 'baixo'), sai = el('div', `pagina ${lado > 0 ? 'dir' : 'esq'}`);
  const solta = el('div', 'solta'), aba = el('div', `pagina ${lado > 0 ? 'esq' : 'dir'}`);
  const sombra = el('div', 'faixa'), luz = el('div', 'faixa dobra');
  baixo.style.left = sai.style.left = lado > 0 && !est ? `${W}px` : '0'; solta.style.left = est ? '0' : `${W}px`;
  let verso = [];
  if (volta) sai.append(...novo);
  else {
    sai.append(...antigo);
    if (est) alvo.append(...novo);
    else { verso = d > 0 ? novo.slice(0, 2) : novo.slice(2); alvo.append(...(d > 0 ? novo.slice(2) : novo.slice(0, 2))); }
  }
  aba.append(...verso, luz); baixo.append(sombra); solta.append(aba); cam.append(baixo, sai, solta); $('miolo').append(cam);
  $('miolo').classList.add('virando');
  curva = { d, n, est, volta, lado, novo, antigo, verso, alvo, cam, sai, solta, aba, sombra, luz, p: volta ? VIRADO : CANTO };
  dobrar(curva, curva.p);
  return curva;
}
function dobrar(c, alvoP) {
  let { x, y } = alvoP;
  // O papel não estica: o canto não se afasta da lombada mais que a própria folha.
  for (const [cy, r] of [[H, W], [0, Math.hypot(W, H)]]) {
    const q = Math.hypot(x, y - cy); if (q > r) { x *= r / q; y = cy + (y - cy) * r / q; }
  }
  c.p = { x, y };
  let nx = W - x, ny = H - y; const q = Math.hypot(nx, ny);
  c.solta.hidden = c.sombra.hidden = q < 2;
  if (q < 2) { c.sai.style.clipPath = 'none'; return; }
  nx /= q; ny /= q;
  const mx = (W + x) / 2, my = (H + y) / 2, m = mx * nx + my * ny;
  const corte = (sinal) => {
    const cantos = [[0, 0], [W, 0], [W, H], [0, H]], r = [], f = (a) => sinal * (a[0] * nx + a[1] * ny - m);
    cantos.forEach((a, i) => {
      const b = cantos[(i + 1) % 4], fa = f(a), fb = f(b);
      if (fa >= 0) r.push(a);
      if (fa * fb < 0) { const t = fa / (fa - fb); r.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
    });
    return r;
  };
  const poli = (l, fx) => (l.length < 3 ? 'polygon(0 0,0 0,0 0)' : `polygon(${l.map((a) => `${fx(a[0]).toFixed(2)}px ${a[1].toFixed(2)}px`).join(',')})`);
  const frente = (v) => (c.lado > 0 ? v : W - v), costas = (v) => (c.lado > 0 ? W - v : v);
  c.sai.style.clipPath = poli(corte(-1), frente);
  c.aba.style.clipPath = poli(corte(1), costas);
  const r11 = 1 - 2 * nx * nx, r12 = -2 * nx * ny, r22 = 1 - 2 * ny * ny, tx = 2 * m * nx, ty = 2 * m * ny;
  const mat = c.lado > 0 ? [-r11, -r12, r12, r22, r11 * W + tx, r12 * W + ty] : [-r11, r12, -r12, r22, -tx, ty];
  c.aba.style.transform = `matrix(${mat.map((v) => v.toFixed(5)).join(',')})`;
  const faixa = (e, px, vx) => { e.style.transform = `translate(${px}px,${my}px) rotate(${Math.atan2(ny, vx)}rad)`; };
  faixa(c.sombra, frente(mx), c.lado > 0 ? nx : -nx); faixa(c.luz, costas(mx), c.lado > 0 ? -nx : nx);
}
function soltarCurva(c, completa, ms, altura) {
  const fim = () => {
    if (curva !== c) return;
    c.cam.remove(); curva = null; virando = false; $('miolo').classList.remove('virando');
    if (!completa) { c.alvo.replaceChildren(...c.antigo); return; }
    pagina = c.n;
    if (c.volta) c.alvo.replaceChildren(...c.novo);
    else if (!c.est) (c.d > 0 ? $('pEsq') : $('pDir')).replaceChildren(...c.verso);
    cantos();
  };
  if (calmo()) return fim();
  const de = c.p, para = completa !== c.volta ? VIRADO : CANTO, t0 = performance.now();
  const passo = (agora) => {
    if (curva !== c) return;
    const t = Math.min(1, Math.max(0, (agora - t0) / ms)), s = t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
    dobrar(c, { x: de.x + (para.x - de.x) * s, y: de.y + (para.y - de.y) * s - altura * Math.sin(Math.PI * s) });
    if (t < 1) requestAnimationFrame(passo); else fim();
  };
  requestAnimationFrame(passo);
}
function virar(d) { const c = comecarCurva(d); if (c) soltarCurva(c, true, 850, 120); }
function cantos() { $('ant').disabled = pagina === 0; $('prox').disabled = pagina >= vistas() - 1; }
for (const [id, d] of [['ant', -1], ['prox', 1]]) {
  const b = $(id); let c = null, ini = null, ult = null, vel = 0;
  const ponto = (e) => {
    const r = $('miolo').getBoundingClientRect(), k = r.width / $('miolo').offsetWidth;
    const x = c.lado * ((e.clientX - r.left) / k - (c.est ? 0 : W));
    return { x: c.volta ? 2 * x - W : x, y: (e.clientY - r.top) / k };
  };
  b.addEventListener('pointerdown', (e) => {
    if (e.button || c) return;
    e.stopPropagation(); c = comecarCurva(d); if (!c) return;
    b.setPointerCapture(e.pointerId); ini = [e.clientX, e.clientY]; ult = [e.clientX, e.timeStamp]; vel = 0;
  });
  b.addEventListener('pointermove', (e) => {
    if (!c || curva !== c) return;
    if (!c.puxou && Math.hypot(e.clientX - ini[0], e.clientY - ini[1]) < 5) return;
    c.puxou = true; vel = (e.clientX - ult[0]) / Math.max(1, e.timeStamp - ult[1]); ult = [e.clientX, e.timeStamp];
    dobrar(c, ponto(e));
  });
  const largar = (e) => {
    if (!c) return;
    const x = c; c = null; if (curva !== x) return;
    if (e.type === 'pointercancel') return soltarCurva(x, false, 300, 0);
    if (!x.puxou) return soltarCurva(x, true, 850, 120);                 // só clicou: vira sozinha
    if (e.timeStamp - ult[1] > 120) vel = 0;
    const feito = x.volta ? (x.p.x + W) / (2 * W) : (W - x.p.x) / (2 * W), impulso = -d * vel;
    const completa = impulso > .5 || (impulso > -.5 && feito > .35);
    soltarCurva(x, completa, 250 + 450 * (completa ? 1 - feito : feito), completa ? 30 : 0);
  };
  b.addEventListener('pointerup', largar); b.addEventListener('pointercancel', largar);
  b.onclick = (e) => { if (e.detail === 0) virar(d); };                    // teclado e leitores de tela
}
function abrirLivro(sim) {
  aberto = sim;
  $('cena').classList.toggle('aberto', sim);
  $('capa').tabIndex = sim ? -1 : 0;
  $('miolo').inert = !sim;
  $('dica').hidden = sim || document.body.classList.contains('com-cartao');
  $('dica').textContent = 'toque no caderno para abrir';
  ajustarCena();
}
function mostrarEntrada(id, nova) {
  pagina = Math.floor(vivas().findIndex((x) => x.id === id) / porVista());
  if (nova) { recem = id; setTimeout(() => { recem = null; }, 1500); }
  abrirLivro(true); desenhar();
}
// ---------- lista e lixeira
const simples = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
function item(x, botoes) {
  const d = el('div', 'item');
  if (x.temImagem) { const i = el('img'); i.src = urlImg(x); i.alt = ''; i.loading = 'lazy'; d.append(i); }
  const t = el('div', 't', x.texto || '(só imagem)'), s = el('small', 'nota', quando(x.data));
  if (x.exemplo) s.append(el('span', 'selo', 'exemplo'));
  t.append(s); d.append(t, ...botoes);
  return d;
}
function botao(rotulo, acao, classe) { const b = el('button', classe, rotulo); b.type = 'button'; b.onclick = acao; return b; }
function listar() {
  const q = simples($('busca').value.trim()), de = $('de').value, ate = $('ate').value, tipo = $('tipo').value;
  const r = vivas().filter((x) => (!q || simples(x.texto).includes(q)) && (!de || x.data.slice(0, 10) >= de)
    && (!ate || x.data.slice(0, 10) <= ate) && (!tipo || (tipo === 'imagem') === x.temImagem)).reverse();
  $('total').textContent = r.length === 1 ? '1 lembrança' : `${r.length} lembranças`;
  $('itens').replaceChildren(...r.map((x) => item(x, [botao('ver', () => { $('lista').close(); $('painel').close(); mostrarEntrada(x.id); abrir(x); })])));
}
function lixeira() {
  const r = entradas.filter((x) => x.excluidoEm);
  const acoes = (x) => eu.pode.excluir ? [
    botao('colar de volta', tentar(async () => { await api('restaurar', { id: x.id }); await carregar(); avisar('colada de volta.'); })),
    botao('jogar fora', tentar(async () => { if (await perguntar('Jogar fora de vez? Não dá para desfazer.')) { await api('apagar', { id: x.id }); await carregar(); } }), 'perigo')] : [];
  $('lixo').replaceChildren(...(r.length ? r.map((x) => item(x, acoes(x))) : [el('p', 'nota', 'nada amassado por aqui.')]));
}
// ---------- a visita só lê
function ler(x) {
  $('lerImg').hidden = !x.temImagem; if (x.temImagem) $('lerImg').src = urlImg(x); else $('lerImg').removeAttribute('src');
  $('lerTexto').textContent = x.texto; $('lerData').textContent = new Date(x.data).toLocaleDateString('pt-BR', { dateStyle: 'long' });
  $('leitura').showModal();
}
// ---------- criar e editar
function previa(src) { $('previa').hidden = $('giro').hidden = !src; if (src) $('previa').src = src; else $('previa').removeAttribute('src'); }
const sorteio = () => (Math.random() < .5 ? -1 : 1) * (4 + Math.floor(Math.random() * 12));
function girar(a) { $('fEditor').elements.angulo.value = a; entortar($('previa'), a); }
$('fEditor').elements.angulo.oninput = (e) => entortar($('previa'), +e.target.value);
$('jogar').onclick = () => girar(sorteio());
function abrir(x) {
  if (!x && !eu.pode.criar) return avisar('Seu usuário não pode criar entradas.');
  editando = x; imagemNova = ''; tirar = false;
  const f = $('fEditor'); f.reset();
  f.elements.data.value = x ? x.data : agora(); f.elements.texto.value = x ? x.texto : '';
  f.elements.publica.checked = !!(x && x.publica);
  girar(x && x.temImagem ? jeito(x) : sorteio());
  previa(x && x.temImagem ? urlImg(x) : '');
  const pode = x ? eu.pode.editar : true;
  $('edTitulo').textContent = x ? 'uma lembrança' : 'o que foi bom?';
  for (const c of [f.elements.data, f.elements.texto, f.elements.publica, f.elements.angulo, $('jogar'), $('arquivo'), $('salvar')]) c.disabled = !pode;
  $('tirar').hidden = !(pode && x && x.temImagem);
  $('excluir').hidden = !(x && eu.pode.excluir);
  $('erroEd').textContent = '';
  $('editor').showModal();
}
// Reduz no navegador antes de enviar.
async function paraDataUrl(arq) {
  if (!/^image\/(png|jpe?g|webp|gif)$/.test(arq.type)) throw new Error('Use PNG, JPG, WEBP ou GIF.');
  const bmp = await createImageBitmap(arq), k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = el('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL(arq.type === 'image/jpeg' ? 'image/jpeg' : 'image/png', 0.9);
}
const usarImagem = tentar(async (arq) => {
  if ($('arquivo').disabled) return;
  imagemNova = await paraDataUrl(arq); tirar = false; previa(imagemNova); $('tirar').hidden = false;
});
function recebeu(arq) {
  if (!eu || eu.visita || !arq) return false;
  if (!$('editor').open) { abrir(null); if (!$('editor').open) return false; }
  usarImagem(arq); return true;
}
addEventListener('paste', (e) => {
  const arq = [...e.clipboardData.files].find((f) => f.type.startsWith('image/'));
  if (arq) { if (recebeu(arq)) e.preventDefault(); return; }
  if (eu && !eu.visita && !$('editor').open && !e.target.closest('input,textarea')) {
    const t = e.clipboardData.getData('text/plain').trim();
    if (t) { e.preventDefault(); abrir(null); $('fEditor').elements.texto.value = t.slice(0, 2000); }
  }
});
addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', (e) => { e.preventDefault(); recebeu([...e.dataTransfer.files].find((f) => f.type.startsWith('image/'))); });
$('arquivo').onchange = (e) => e.target.files[0] && usarImagem(e.target.files[0]);
$('tirar').onclick = () => { imagemNova = ''; tirar = true; $('arquivo').value = ''; previa(''); $('tirar').hidden = true; };
$('editor').addEventListener('close', () => { if (aberto) desenhar(); });
$('cancelar').onclick = () => $('editor').close();
$('fEditor').elements.texto.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !$('salvar').disabled) { e.preventDefault(); $('fEditor').requestSubmit(); } };
$('fEditor').onsubmit = async (e) => {
  e.preventDefault();
  const f = e.target.elements, c = { data: f.data.value, texto: f.texto.value, imagem: imagemNova, publica: f.publica.checked, angulo: +f.angulo.value };
  $('salvar').disabled = true;
  try {
    const r = editando ? await api('atualizar', { ...c, id: editando.id, tirarImagem: tirar }) : await api('criar', c);
    const id = editando ? editando.id : r.id;
    $('editor').close(); await carregar();
    mostrarEntrada(id, !editando);
    avisar('guardado.');
  } catch (err) { $('erroEd').textContent = err.message; }
  $('salvar').disabled = false;
};
$('excluir').onclick = tentar(async () => {
  await api('excluir', { id: editando.id }); $('editor').close(); await carregar(); avisar('arrancada. está na lixeira.');
});
// ---------- exportar e importar
function baixar(nome, conteudo, tipo) {
  const a = el('a'); a.href = URL.createObjectURL(new Blob([conteudo], { type: tipo })); a.download = nome; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const lerUrl = (b) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(b); });
$('expJson').onclick = tentar(async () => {
  avisar('Preparando…');
  const out = { app: 'diario-vitorias', versao: 1, entradas: [] };
  for (const x of vivas()) {
    let imagem = null;
    if (x.temImagem) { const r = await fetch(urlImg(x)); if (!r.ok) throw new Error('Não consegui ler uma imagem. Nada foi exportado.'); imagem = await lerUrl(await r.blob()); }
    out.entradas.push({ data: x.data, texto: x.texto, imagem, angulo: x.temImagem ? jeito(x) : null });
  }
  baixar(`diario-${agora().slice(0, 10)}.json`, JSON.stringify(out), 'application/json');
});
$('expCsv').onclick = () => {
  // Apóstrofo na frente evita que a planilha execute o texto como fórmula.
  const c = (s) => `"${(/^[=+\-@\t\r]/.test(s) ? "'" + s : s).replace(/"/g, '""')}"`;
  baixar(`diario-${agora().slice(0, 10)}.csv`, '\ufeffdata;texto;tem_imagem\r\n' + vivas().map((x) => `${c(x.data)};${c(x.texto)};${x.temImagem ? 'sim' : 'não'}`).join('\r\n'), 'text/csv;charset=utf-8');
};
$('impBtn').onclick = () => { $('impArq').value = ''; $('impArq').click(); };
$('impArq').onchange = tentar(async (e) => {
  const j = JSON.parse(await e.target.files[0].text());
  if (j.app !== 'diario-vitorias' || !Array.isArray(j.entradas)) throw new Error('Este arquivo não é uma exportação do diário.');
  let novas = 0, falhas = 0;
  for (const x of j.entradas) {
    try { const r = await api('importar', { data: x.data, texto: x.texto || '', imagem: x.imagem || '', angulo: x.angulo ?? null }); if (!r.repetida) novas++; } catch { falhas++; }
  }
  await carregar(); avisar(`${novas} entradas importadas` + (falhas ? `, ${falhas} falharam.` : '.'));
});
// ---------- geral
$('limpar').onclick = tentar(async () => {
  if (await perguntar('Apagar de vez os exemplos não editados?')) { const r = await api('limpar_exemplos', {}); await carregar(); avisar(`${r.total} exemplos removidos.`); }
});
$('esvaziar').onclick = tentar(async () => {
  if (entradas.some((x) => x.excluidoEm) && await perguntar('Apagar de vez tudo o que está na lixeira?')) { await api('esvaziar', {}); await carregar(); }
});
$('fAjustes').onsubmit = (e) => e.preventDefault();
$('fAjustes').onchange = tentar(async () => { await api('ajustes', Object.fromEntries(new FormData($('fAjustes')))); aplicar(await api('sessao')); });
$('aa').onclick = () => $('painel').showModal();
$('procurar').onclick = () => { $('lista').showModal(); listar(); };
$('verLixo').onclick = () => $('lixeira').showModal();
for (const b of document.querySelectorAll('[data-fecha]')) b.onclick = () => b.closest('dialog').close();
for (const id of ['busca', 'de', 'ate', 'tipo']) $(id).oninput = listar;
$('capa').onclick = () => { if (!eu) return $('fLogin')?.elements.usuario.focus(); cartao(null); abrirLivro(true); };
addEventListener('keydown', (e) => { if (e.key === 'Escape' && aberto && !document.querySelector('dialog[open]')) abrirLivro(false); });
$('mesa').addEventListener('click', (e) => { if (aberto && (e.target === $('mesa') || e.target === $('palco') || e.target === $('cena'))) abrirLivro(false); });
$('olaAbrir').onclick = () => { try { localStorage.setItem('ola-' + eu.usuario, '1'); } catch {} $('capa').click(); };
addEventListener('keydown', (e) => {
  if (!eu || !aberto || document.querySelector('dialog[open]')) return;
  if (e.key === 'ArrowLeft') virar(-1); if (e.key === 'ArrowRight') virar(1);
});
let toque = null;
$('palco').addEventListener('pointerdown', (e) => { toque = e.clientX; });
$('palco').addEventListener('pointerup', (e) => { if (toque !== null && aberto && Math.abs(e.clientX - toque) > 60) virar(e.clientX < toque ? 1 : -1); toque = null; });
addEventListener('resize', () => { if (eu) { desenhar(); ajustarCena(); } });
async function iniciar(s) {
  aplicar(s); pagina = 0; abrirLivro(false); await carregar();
  if (sessionStorage.getItem('voltou')) { sessionStorage.removeItem('voltou'); cartao(null); return abrirLivro(true); }
  let visto = false; try { visto = !!localStorage.getItem('ola-' + s.usuario); } catch {}
  cartao(visto ? null : 'ola');
  if (document.body.dataset.modo === 'entrar') history.replaceState(null, '', './');
}
async function visitar() {
  const v = await api('visita'), nao = { ver: true, criar: false, editar: false, excluir: false, exportar: false, importar: false };
  aplicar({ visita: true, ajustes: v.ajustes, pode: nao }); entradas = v.entradas;
  pagina = 0; abrirLivro(false); desenhar(); cartao(null);
}
if ($('fLogin')) $('fLogin').onsubmit = async (e) => {
  e.preventDefault(); $('erroLogin').textContent = '';
  try { const s = await api('entrar', Object.fromEntries(new FormData(e.target))); e.target.reset(); await iniciar(s); }
  catch (err) { $('erroLogin').textContent = err.message; }
};
if ($('voltar')) $('voltar').onclick = () => { try { sessionStorage.setItem('voltou', '1'); } catch {} };   // volta já com o caderno aberto
$('sair').onclick = tentar(async () => { await api('sair', {}); location.href = './'; });
tentar(async () => {
  const modo = document.body.dataset.modo;
  if (modo === 'visita') {
    await visitar();
    if ($('voltar') && (await api('sessao')).usuario) $('voltar').hidden = false;   // só o dono, na prévia
    return;
  }
  const s = await api('sessao'); csrf = s.csrf;
  if (s.usuario) await iniciar(s); else if (modo === 'entrar') mostrarLogin(); else await visitar();
})();
