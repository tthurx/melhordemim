'use strict';
/* Núcleo: dados, estado, navegação, eventos e a aba Pessoal. As abas Treino e Finanças ficam em treino.js e fin.js. */
const KEY = 'organiza.v1';
const DIAS = Coach.DIAS;
const ORDEM = ['treino', 'fin', 'pessoal'];
const TITULOS = { treino: 'Treino', fin: 'Finanças', pessoal: 'Pessoal' };
const CATS_NOTA = ['Pagar', 'Comprar', 'Estudar', 'Outros'];

function carregar() {
  let d = null;
  try { d = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { d = null; }
  d = d && typeof d === 'object' ? d : {};
  d.treino = d.treino || {};
  d.treino.dias ||= {}; d.treino.feitos ||= {}; d.treino.info ||= {};
  d.treino.log = Array.isArray(d.treino.log) ? d.treino.log : []; // histórico de séries: { d, nome, sets: [{ r, k }] }
  d.fin = Array.isArray(d.fin) ? d.fin : [];
  d.notas = Array.isArray(d.notas) ? d.notas : [];
  d.finPerfil = Object.assign({ objetivo: 'organizar', metaPoupanca: 20, reservaAtual: '', reservaMeses: 6, metaNome: '', metaValor: '', metaGuardado: '', metaPrazo: '' }, d.finPerfil || {});
  if (d.plano && d.plano.versao !== 2) d.plano = null; // coach antigo: o perfil fica salvo e a ficha é refeita
  return d;
}
let db = carregar();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* armazenamento cheio ou bloqueado */ } };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

const hojeData = new Date();
const S = {
  tab: 'treino', subT: 'semana', subF: 'mes',
  dia: hojeData.getDay(), mes: new Date(hojeData.getFullYear(), hojeData.getMonth(), 1),
  filtro: 'Todos', editar: false, draft: null, erro: '', ab: {}, anim: true,
  imp: null, lanc: { tipo: 'despesa', valor: '', desc: '', cat: '', data: '' },
};
const ACT = {}, BIND = {}, SUBMIT = {}, FILE = {}, VIEWS = {};

/* ---------- render ---------- */
function render(o = {}) {
  document.body.dataset.tab = S.tab;
  const tb = document.getElementById('tabbar');
  tb.style.setProperty('--i', ORDEM.indexOf(S.tab));
  tb.querySelectorAll('button').forEach(b => { if (b.dataset.arg === S.tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  document.getElementById('titulo').textContent = TITULOS[S.tab];
  document.getElementById('subtitulo').textContent = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  const app = document.getElementById('app');
  const animar = S.anim; // a entrada animada só roda ao trocar de tela, não a cada toque
  S.anim = false;
  app.classList.remove('anim');
  app.innerHTML = VIEWS[S.tab]();
  if (animar) { void app.offsetWidth; app.classList.add('anim'); }
  animarSeg();
  if (o.top) window.scrollTo(0, 0);
}
function toast(msg) {
  let t = document.getElementById('toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(t._h);
  t._h = setTimeout(() => t.classList.remove('on'), 2600);
}

/* ---------- eventos (delegação: data-act, data-bind, data-submit, data-file) ---------- */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const fn = ACT[el.dataset.act];
  if (!fn) return;
  const r = fn(el.dataset.arg, el, e);
  if (r === false) return;
  if (r !== 'nosave') save();
  render({ top: r === 'top' });
});
document.addEventListener('input', e => {
  const t = e.target, fn = t.dataset && BIND[t.dataset.bind];
  if (fn && fn(t) === 'render') render();
});
document.addEventListener('change', e => {
  const t = e.target, fn = t.dataset && FILE[t.dataset.file];
  if (fn && t.files && t.files[0]) fn(t.files[0], t);
});
document.addEventListener('submit', e => {
  e.preventDefault();
  const fn = SUBMIT[e.target.dataset.submit];
  if (!fn) return;
  const r = fn(e.target, new FormData(e.target));
  if (r === false) return;
  if (r !== 'nosave') save();
  render({ top: r === 'top' });
});
// lembra quais seções ficaram abertas (o conteúdo é redesenhado a cada mudança)
document.addEventListener('toggle', e => { const k = e.target.dataset && e.target.dataset.k; if (k) S.ab[k] = e.target.open; }, true);

ACT.tab = k => { S.tab = k; S.anim = true; return 'top'; };

/* ---------- PESSOAL ---------- */
VIEWS.pessoal = () => {
  const itens = db.notas.filter(n => S.filtro === 'Todos' || n.cat === S.filtro);
  const pend = itens.filter(n => !n.feito), ok = itens.filter(n => n.feito);
  const conta = c => db.notas.filter(n => !n.feito && (c === 'Todos' || n.cat === c)).length;
  const linha = n => `
    <div class="li ${n.feito ? 'feito' : ''}">
      <input type="checkbox" class="check" data-act="nota" data-arg="${n.id}" ${n.feito ? 'checked' : ''} aria-label="Concluir: ${esc(n.texto)}">
      <div class="grow"><div class="t">${esc(n.texto)}</div></div>
      <span class="tag">${esc(n.cat)}</span>
      <button class="x" data-act="delNota" data-arg="${n.id}" aria-label="Remover">${ico('x')}</button>
    </div>`;
  return `
  <div class="chips">${['Todos', ...CATS_NOTA].map(f => `<button class="chip ${f === S.filtro ? 'on' : ''}" data-act="filtro" data-arg="${f}">${f}${conta(f) ? ` <small>${conta(f)}</small>` : ''}</button>`).join('')}</div>
  <form class="card" data-submit="nota">
    <input name="texto" placeholder="Ex: pagar a conta de luz" required autocomplete="off">
    <div class="row">
      <select name="cat" aria-label="Categoria">${CATS_NOTA.map(c => `<option ${c === S.filtro ? 'selected' : ''}>${c}</option>`).join('')}</select>
      <button class="btn sm">${ico('plus')}Adicionar</button>
    </div>
  </form>
  ${itens.length ? `<div class="card flush">${pend.map(linha).join('')}${ok.map(linha).join('')}</div>` : vazio('pessoal', 'Nada por aqui', 'Anote o que precisa pagar, comprar ou estudar. Tudo fica salvo só neste aparelho.')}
  ${ok.length ? `<button class="btn alt" data-act="limpar">${ico('trash')}Limpar concluídos</button>` : ''}`;
};
ACT.filtro = f => { S.filtro = f; return 'nosave'; };
ACT.nota = id => { const n = db.notas.find(x => x.id === id); if (n) n.feito = !n.feito; };
ACT.delNota = id => { db.notas = db.notas.filter(x => x.id !== id); };
ACT.limpar = () => { db.notas = db.notas.filter(n => !(n.feito && (S.filtro === 'Todos' || n.cat === S.filtro))); };
SUBMIT.nota = (form, f) => { const texto = String(f.get('texto') || '').trim(); if (!texto) return false; db.notas.unshift({ id: uid(), texto, cat: f.get('cat'), feito: false }); };

/* ---------- abertura e inicialização ---------- */
function boot() {
  const tb = document.getElementById('tabbar');
  ORDEM.forEach(k => {
    const b = document.createElement('button');
    b.dataset.act = 'tab'; b.dataset.arg = k;
    b.innerHTML = `${ico(k)}<span>${TITULOS[k]}</span>`;
    tb.appendChild(b);
  });
  iniciarTooltip();
  render();
  const splash = document.getElementById('splash');
  if (splash) {
    const sair = () => { splash.classList.add('out'); setTimeout(() => splash.remove(), 900); };
    splash.addEventListener('click', sair);
    setTimeout(sair, matchMedia('(prefers-reduced-motion: reduce)').matches ? 900 : 3000);
  }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
document.addEventListener('DOMContentLoaded', boot);
