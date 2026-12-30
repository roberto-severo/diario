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
const urlImg = (x) => `api.php?acao=imagem&id=${x.id}&v=${x.versao}`;
const quando = (s) => new Date(s).toLocaleString('pt-BR', { dateStyle: 'medium', timeStyle: 'short' });
const vivas = () => entradas.filter((x) => !x.excluidoEm);
const agora = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };

function fecharTudo() { for (const d of document.querySelectorAll('dialog')) if (d.open) d.close(); }
function cartao(qual) {                        // o papel ao lado do caderno fechado: login, olá ou nada
  for (const id of ['fLogin', 'ola']) $(id).hidden = id !== qual;
  document.body.classList.toggle('com-cartao', !!qual);
  $('dica').hidden = !!qual || aberto;
  ajustarCena();
}
function mostrarLogin() {
  fecharTudo(); abrirLivro(false); cartao('fLogin');
  entradas = []; $('pEsq').replaceChildren(); $('pDir').replaceChildren(); $('itens').replaceChildren(); $('lixo').replaceChildren();
  $('capaTitulo').textContent = 'pequenas vitórias';
}
function aplicar(s) {
  csrf = s.csrf; eu = s;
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
function recorte(x) {
  const b = el('button', `recorte r${x.id % 4}`); b.type = 'button'; b.dataset.id = x.id; if (x.id === recem) b.classList.add('colando');
  if (x.temImagem) {
    const f = el('span', 'foto'), i = el('img'); i.src = urlImg(x); i.alt = ''; i.draggable = false;
    f.append(i, el('span', 'adesivo'), el('span', 'adesivo b')); b.append(f);
  }
  if (x.texto) b.append(el('span', x.temImagem ? 't legenda' : 't', x.texto));
  b.append(el('small', '', new Date(x.data).toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'long' })));
  b.onclick = () => abrir(x);
  return b;
}
function celulas(n) {                        // as entradas da vista n
  const c = vivas().slice(n * porVista(), (n + 1) * porVista()).map(recorte);
  if (c.length < porVista() && eu.pode.criar) {
    const v = el('button', 'recorte vazio', 'o que foi bom hoje?'); v.type = 'button'; v.onclick = () => abrir(null); c.push(v);
  }
  while (c.length < porVista()) c.push(el('div'));
  return c;
}
let recem = null; // entrada recém-guardada: entra colando, mesmo se a página for redesenhada
function desenhar() {
  pagina = Math.min(Math.max(pagina, 0), vistas() - 1);
  const c = celulas(pagina);
  $('pEsq').replaceChildren(...(estreito() ? [] : c.slice(0, 2)));
  $('pDir').replaceChildren(...(estreito() ? c : c.slice(2)));
  $('ant').disabled = pagina === 0; $('prox').disabled = pagina >= vistas() - 1;
}
// Uma folha de verdade gira na lombada: a frente é a página que sai, o verso é a que chega.
function virar(d) {
  const n = pagina + d;
  if (virando || n < 0 || n >= vistas()) return;
  if (calmo()) { pagina = n; desenhar(); return; }
  virando = true;
  const novo = celulas(n), folha = el('div', `folha ${d > 0 ? 'ida' : 'volta'}`);
  const frente = el('div', 'pagina dir face'), verso = el('div', 'pagina esq face atras');
  const copia = (p) => [...p.children].map((x) => x.cloneNode(true));
  if (estreito()) {
    frente.append(...(d > 0 ? copia($('pDir')) : novo));
    if (d > 0) $('pDir').replaceChildren(...novo);
  } else if (d > 0) {
    frente.append(...copia($('pDir'))); verso.append(...novo.slice(0, 2)); $('pDir').replaceChildren(...novo.slice(2));
  } else {
    frente.append(...novo.slice(2)); verso.append(...copia($('pEsq'))); $('pEsq').replaceChildren(...novo.slice(0, 2));
  }
  folha.append(frente, verso); $('miolo').append(folha);
  const fim = () => { folha.remove(); pagina = n; virando = false; desenhar(); };
  folha.addEventListener('animationend', fim, { once: true });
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
// ---------- criar e editar
function previa(src) { $('previa').hidden = !src; if (src) $('previa').src = src; else $('previa').removeAttribute('src'); }
function abrir(x) {
  if (!x && !eu.pode.criar) return avisar('Seu usuário não pode criar entradas.');
  editando = x; imagemNova = ''; tirar = false;
  const f = $('fEditor'); f.reset();
  f.elements.data.value = x ? x.data : agora(); f.elements.texto.value = x ? x.texto : '';
  previa(x && x.temImagem ? urlImg(x) : '');
  const pode = x ? eu.pode.editar : true;
  $('edTitulo').textContent = x ? 'uma lembrança' : 'o que foi bom?';
  for (const c of [f.elements.data, f.elements.texto, $('arquivo'), $('salvar')]) c.disabled = !pode;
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
  if (!eu || !arq) return false;
  if (!$('editor').open) { abrir(null); if (!$('editor').open) return false; }
  usarImagem(arq); return true;
}
addEventListener('paste', (e) => {
  const arq = [...e.clipboardData.files].find((f) => f.type.startsWith('image/'));
  if (arq) { if (recebeu(arq)) e.preventDefault(); return; }
  if (eu && !$('editor').open && !e.target.closest('input,textarea')) {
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
  const f = e.target.elements, c = { data: f.data.value, texto: f.texto.value, imagem: imagemNova };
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
    out.entradas.push({ data: x.data, texto: x.texto, imagem });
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
    try { const r = await api('importar', { data: x.data, texto: x.texto || '', imagem: x.imagem || '' }); if (!r.repetida) novas++; } catch { falhas++; }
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
$('capa').onclick = () => { if (!eu) return $('fLogin').elements.usuario.focus(); cartao(null); abrirLivro(true); };
addEventListener('keydown', (e) => { if (e.key === 'Escape' && aberto && !document.querySelector('dialog[open]')) abrirLivro(false); });
$('mesa').addEventListener('click', (e) => { if (aberto && (e.target === $('mesa') || e.target === $('palco') || e.target === $('cena'))) abrirLivro(false); });
$('olaAbrir').onclick = () => { try { localStorage.setItem('ola-' + eu.usuario, '1'); } catch {} $('capa').click(); };
$('ant').onclick = () => virar(-1); $('prox').onclick = () => virar(1);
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
  let visto = false; try { visto = !!localStorage.getItem('ola-' + s.usuario); } catch {}
  cartao(visto ? null : 'ola');
}
$('fLogin').onsubmit = async (e) => {
  e.preventDefault(); $('erroLogin').textContent = '';
  try { const s = await api('entrar', Object.fromEntries(new FormData(e.target))); e.target.reset(); await iniciar(s); }
  catch (err) { $('erroLogin').textContent = err.message; }
};
$('sair').onclick = tentar(async () => { await api('sair', {}); eu = null; mostrarLogin(); csrf = (await api('sessao')).csrf; });
tentar(async () => { const s = await api('sessao'); csrf = s.csrf; if (s.usuario) await iniciar(s); else mostrarLogin(); })();
