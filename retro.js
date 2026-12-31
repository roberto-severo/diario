'use strict';
// Retrospectiva: as lembranças de um período em folhas A4, montadas com os mesmos recortes do caderno.
// O PDF sai pela impressão do navegador: o texto continua texto e nada passa por outro servidor.
const dia = (s, op = { day: 'numeric', month: 'long', year: 'numeric' }) => new Date(`${s.slice(0, 10)}T12:00`).toLocaleDateString('pt-BR', op);
const doPeriodo = () => {
  const { de, ate, fita } = $('fRetro').elements;
  return vivas().filter((x) => x.data.slice(0, 10) >= de.value && x.data.slice(0, 10) <= ate.value && (!fita.value || temFita(x, fita.value)));
};
function contarPeriodo() {
  const f = $('fRetro').elements, ok = f.de.value && f.ate.value, n = ok ? doPeriodo().length : 0;
  $('retroTotal').textContent = !ok ? 'escolha as duas datas.' : f.de.value > f.ate.value ? 'a data final vem antes da inicial.'
    : n === 0 ? 'nenhuma lembrança nesse período.' : n === 1 ? '1 lembrança' : `${n} lembranças`;
  $('montar').disabled = !n;
}
function atalho(p) {
  const f = $('fRetro').elements, hoje = agora().slice(0, 10), v = vivas();
  const doze = new Date(); doze.setFullYear(doze.getFullYear() - 1); doze.setDate(doze.getDate() + 1); doze.setMinutes(doze.getMinutes() - doze.getTimezoneOffset());
  f.de.value = { mes: `${hoje.slice(0, 8)}01`, ano: `${hoje.slice(0, 4)}-01-01`, doze: doze.toISOString().slice(0, 10), tudo: v[0]?.data.slice(0, 10) || hoje }[p];
  f.ate.value = p === 'tudo' && v.length ? v.at(-1).data.slice(0, 10) : hoje;
  contarPeriodo();
}
$('verRetro').onclick = () => {
  const f = $('fRetro').elements;
  if (!f.titulo.value) f.titulo.value = eu.ajustes.titulo;
  opcoesFitas(f.fita, 'todos'); $('retroFita').hidden = !nomesFitas().length;
  if (!f.de.value) atalho('ano'); else contarPeriodo();
  $('periodo').showModal();
};
$('fRetro').oninput = contarPeriodo;
$('atalhos').onclick = (e) => { if (e.target.dataset.p) atalho(e.target.dataset.p); };

function folha(classe, ...dentro) {
  const f = el('section', 'folha'), p = el('div', `papel ${classe}`); p.append(...dentro); f.append(p); $('retroFolhas').append(f); return p;
}
function capaRetro(titulo, periodo) {
  const c = folha('capaRetro'), i = el('img'); i.src = `arte/capa-${eu.ajustes.capa}.webp`; i.alt = '';
  c.append(i, el('strong', '', titulo), el('span', '', periodo));
}
function resumo(lista, periodo) {
  const fotos = lista.filter((x) => x.temImagem).length, p = folha('pagina dir resumo');
  const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
  p.append(el('small', '', periodo), el('h2', '', plural(lista.length, 'lembrança boa', 'lembranças boas')));
  if (fotos) p.append(el('p', '', `${fotos} com foto`));
  const usadas = nomesFitas().map(([c, n]) => [c, n, lista.filter((x) => temFita(x, c)).length]).filter((u) => u[2]).sort((a, b) => b[2] - a[2]);
  if (usadas.length) {
    const u = el('ul'); for (const [c, n, q] of usadas) { const l = el('li'); l.append(el('i', `fita ${c}`), el('span', '', n), el('b', '', q)); u.append(l); } p.append(u);
  }
}
// Texto que o caderno corta ganha uma página só dele, com a letra diminuindo até caber.
function esticar(p) {
  p.classList.add('inteira');
  const r = p.querySelector('.recorte'); for (const e of r.querySelectorAll('.foto,.escrito')) mover(e, [0, 0]);
  for (let t = 26; t >= 9; t--) { r.style.fontSize = `${t}px`; if (r.scrollHeight <= r.clientHeight && r.scrollWidth <= r.clientWidth + 1) break; }
}
const cortado = (r) => [...r.querySelectorAll('.t')].some((t) => {
  const antes = t.offsetHeight; t.style.webkitLineClamp = 'none';
  const inteiro = t.offsetHeight; t.style.webkitLineClamp = ''; return inteiro > antes + 2;
});
const imagens = async (p) => {
  const r = await Promise.allSettled([...p.querySelectorAll('img')].map((i) => i.decode()));
  if (r.some((x) => x.status === 'rejected')) throw new Error('Uma imagem não abriu. Tente montar de novo.');
};
// Mostra as folhas que encher() criar; se algo falhar, fecha tudo e avisa.
async function montarFolhas(nome, encher) {
  try {
    $('retroFolhas').replaceChildren(); $('retro').hidden = false; $('retro').dataset.nome = nome;
    await document.fonts.ready; await encher(); await imagens($('retroFolhas'));
    fecharTudo(); $('retro').scrollTop = 0; document.body.classList.add('com-retro'); $('retroPdf').focus();
  } catch (err) { fecharRetro(); throw err; }
}
$('fRetro').onsubmit = tentar(async (e) => {
  e.preventDefault();
  const f = e.target.elements, lista = doPeriodo(); if (!lista.length || f.de.value > f.ate.value) return;
  const titulo = f.titulo.value.trim() || eu.ajustes.titulo, periodo = `${dia(f.de.value)} a ${dia(f.ate.value)}`;
  $('montar').disabled = true; $('retroTotal').textContent = 'montando...';
  try {
    await montarFolhas(`${titulo} - ${f.de.value} a ${f.ate.value}`, async () => {
      capaRetro(titulo, periodo); resumo(lista, periodo);
      let p = null, n = 0;
      const nova = () => { const q = folha(`pagina ${n++ % 2 ? 'dir' : 'esq'}`); q.append(el('span', 'numero', n)); return q; };
      for (const x of lista) {
        const cheia = !p || p.querySelectorAll('.recorte').length === 2; if (cheia) p = nova();
        const r = recorte(x, cheia ? 0 : 1, true); p.insertBefore(r, p.lastChild); await imagens(r);
        if (!cortado(r)) continue;
        r.remove(); if (!cheia) p = nova();
        p.insertBefore(r, p.lastChild); esticar(p); p = null;
      }
    });
  } finally { contarPeriodo(); }
});
// Uma lembrança só: uma folha, sem capa nem resumo. Vale o que está guardado, não o que está sendo digitado.
$('umPdf').onclick = async () => {
  if (retratoEd() !== comoAbriu) { $('erroEd').textContent = 'guarde as mudanças antes de salvar em PDF.'; return; }
  const x = editando;
  try {
    await montarFolhas(`${eu.ajustes.titulo} - ${x.data.slice(0, 10)}`, async () => {
      const p = folha('pagina dir sozinha'), r = recorte(x, -1, true); p.append(r); await imagens(r);
      if (cortado(r)) esticar(p);
    });
  } catch (err) { $('erroEd').textContent = err.message; }
};
function fecharRetro() { $('retro').hidden = true; $('retroFolhas').replaceChildren(); document.body.classList.remove('com-retro'); }
$('retroFecha').onclick = fecharRetro;
$('retroPdf').onclick = () => {
  const antes = document.title; document.title = $('retro').dataset.nome;            // vira o nome do arquivo
  addEventListener('afterprint', () => { document.title = antes; }, { once: true });
  print();
};
addEventListener('keydown', (e) => { if (!$('retro').hidden && !document.querySelector('dialog[open]')) { e.stopImmediatePropagation(); if (e.key === 'Escape') fecharRetro(); } }, true);
