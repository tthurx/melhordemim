'use strict';
const KEY = 'organiza.v1';
const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const CATS_FIN = ['Alimentação', 'Moradia', 'Transporte', 'Saúde', 'Lazer', 'Salário', 'Outros'];
const CATS_NOTA = ['Pagar', 'Comprar', 'Estudar', 'Outros'];

let db = JSON.parse(localStorage.getItem(KEY) || 'null') || { treino: { dias: {}, feitos: {} }, fin: [], notas: [] };
const save = () => localStorage.setItem(KEY, JSON.stringify(db));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const brl = n => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const ui = { tab: 'treino', dia: new Date().getDay(), mes: new Date(), filtro: 'Todos' };

// data (yyyy-mm-dd) do dia da semana selecionado, na semana atual
function dataDoDia(dow) {
  const d = new Date();
  d.setDate(d.getDate() + (dow - d.getDay()));
  return iso(d);
}

/* ---------- TREINO ---------- */
function viewTreino() {
  const lista = db.treino.dias[ui.dia] || [];
  const data = dataDoDia(ui.dia);
  const feitos = db.treino.feitos[data] || [];
  const nFeitos = lista.filter(e => feitos.includes(e.id)).length;
  const pct = lista.length ? Math.round(nFeitos / lista.length * 100) : 0;
  const hoje = new Date().getDay();
  return `
  <div class="dias">${DIAS.map((n, i) => `<button data-dia="${i}" class="${i === ui.dia ? 'sel' : ''} ${i === hoje ? 'hoje' : ''}">${n}</button>`).join('')}</div>
  <div class="card">
    <div class="row"><b class="grow">Progresso do dia</b><span class="sub">${nFeitos}/${lista.length}</span></div>
    <div class="bar"><i style="width:${pct}%"></i></div>
  </div>
  <div class="card">
    ${lista.length ? lista.map(e => `
      <div class="item ${feitos.includes(e.id) ? 'feito' : ''}">
        <input type="checkbox" data-feito="${e.id}" ${feitos.includes(e.id) ? 'checked' : ''}>
        <div class="grow"><div class="t">${esc(e.nome)}</div>
        <div class="sub">${[e.series && esc(e.series) + ' séries', e.reps && esc(e.reps) + ' reps', e.carga && esc(e.carga) + ' kg'].filter(Boolean).join(' · ') || 'sem detalhes'}</div></div>
        <button class="x" data-del-ex="${e.id}">✕</button>
      </div>`).join('') : '<div class="vazio">Nenhum exercício neste dia (descanso?)</div>'}
  </div>
  <form class="card" id="f-treino">
    <h2>Adicionar exercício</h2>
    <input name="nome" placeholder="Exercício (ex: Supino reto)" required>
    <div class="row"><input name="series" type="number" inputmode="numeric" placeholder="Séries"><input name="reps" placeholder="Reps"><input name="carga" type="number" inputmode="decimal" step="any" placeholder="Kg"></div>
    <button class="btn">Adicionar</button>
  </form>`;
}

/* ---------- FINANÇAS ---------- */
function viewFin() {
  const ym = iso(ui.mes).slice(0, 7);
  const itens = db.fin.filter(t => t.data.startsWith(ym)).sort((a, b) => b.data.localeCompare(a.data));
  const rec = itens.filter(t => t.tipo === 'receita').reduce((s, t) => s + t.valor, 0);
  const des = itens.filter(t => t.tipo === 'despesa').reduce((s, t) => s + t.valor, 0);
  const saldo = rec - des;
  const nomeMes = ui.mes.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  return `
  <div class="mes"><button data-mes="-1">‹</button><span style="text-transform:capitalize">${nomeMes}</span><button data-mes="1">›</button></div>
  <div class="resumo">
    <div><span class="sub">Receitas</span><b class="pos">${brl(rec)}</b></div>
    <div><span class="sub">Despesas</span><b class="neg">${brl(des)}</b></div>
    <div><span class="sub">Saldo</span><b class="${saldo >= 0 ? 'pos' : 'neg'}">${brl(saldo)}</b></div>
  </div>
  <form class="card" id="f-fin">
    <div class="row"><select name="tipo"><option value="despesa">Despesa</option><option value="receita">Receita</option></select>
    <input name="valor" type="number" inputmode="decimal" step="0.01" min="0" placeholder="Valor" required></div>
    <input name="desc" placeholder="Descrição" required>
    <div class="row"><select name="cat">${CATS_FIN.map(c => `<option>${c}</option>`).join('')}</select>
    <input name="data" type="date" value="${iso(new Date())}" required></div>
    <button class="btn">Lançar</button>
  </form>
  <div class="card">
    ${itens.length ? itens.map(t => `
      <div class="item"><div class="grow"><div class="t">${esc(t.desc)}</div>
      <div class="sub">${t.data.split('-').reverse().join('/')} <span class="tag">${esc(t.cat)}</span></div></div>
      <b class="${t.tipo === 'receita' ? 'pos' : 'neg'}">${t.tipo === 'receita' ? '+' : '-'}${brl(t.valor)}</b>
      <button class="x" data-del-fin="${t.id}">✕</button></div>`).join('') : '<div class="vazio">Sem lançamentos neste mês</div>'}
  </div>`;
}

/* ---------- PESSOAL ---------- */
function viewPessoal() {
  const filtros = ['Todos', ...CATS_NOTA];
  const itens = db.notas.filter(n => ui.filtro === 'Todos' || n.cat === ui.filtro);
  const pend = itens.filter(n => !n.feito), ok = itens.filter(n => n.feito);
  const linha = n => `
    <div class="item ${n.feito ? 'feito' : ''}">
      <input type="checkbox" data-nota="${n.id}" ${n.feito ? 'checked' : ''}>
      <div class="grow t">${esc(n.texto)}</div><span class="tag">${esc(n.cat)}</span>
      <button class="x" data-del-nota="${n.id}">✕</button></div>`;
  return `
  <div class="chips">${filtros.map(f => `<button data-filtro="${f}" class="${f === ui.filtro ? 'sel' : ''}">${f}</button>`).join('')}</div>
  <form class="card" id="f-nota">
    <input name="texto" placeholder="Ex: pagar conta de luz" required>
    <div class="row"><select name="cat">${CATS_NOTA.map(c => `<option ${c === ui.filtro ? 'selected' : ''}>${c}</option>`).join('')}</select>
    <button class="btn">Adicionar</button></div>
  </form>
  <div class="card">
    ${itens.length ? pend.map(linha).join('') + ok.map(linha).join('') : '<div class="vazio">Nada por aqui ainda ✨</div>'}
  </div>
  ${ok.length ? '<button class="btn" data-limpar style="background:var(--mut)">Limpar concluídos</button>' : ''}`;
}

/* ---------- render e eventos ---------- */
const TITULOS = { treino: 'Treino', fin: 'Finanças', pessoal: 'Pessoal' };
function render() {
  document.getElementById('titulo').textContent = TITULOS[ui.tab];
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('ativo', b.dataset.tab === ui.tab));
  document.getElementById('app').innerHTML = { treino: viewTreino, fin: viewFin, pessoal: viewPessoal }[ui.tab]();
}

document.addEventListener('click', e => {
  const t = e.target.closest('button,input[type=checkbox]');
  if (!t) return;
  const d = t.dataset;
  if (d.tab) { ui.tab = d.tab; }
  else if (d.dia !== undefined) ui.dia = +d.dia;
  else if (d.feito) {
    const dt = dataDoDia(ui.dia), a = db.treino.feitos[dt] || (db.treino.feitos[dt] = []);
    const i = a.indexOf(d.feito); i < 0 ? a.push(d.feito) : a.splice(i, 1);
  }
  else if (d.delEx) {
    if (!confirm('Remover exercício?')) return;
    db.treino.dias[ui.dia] = db.treino.dias[ui.dia].filter(x => x.id !== d.delEx);
  }
  else if (d.mes) ui.mes = new Date(ui.mes.getFullYear(), ui.mes.getMonth() + +d.mes, 1);
  else if (d.delFin) { if (!confirm('Remover lançamento?')) return; db.fin = db.fin.filter(x => x.id !== d.delFin); }
  else if (d.filtro) ui.filtro = d.filtro;
  else if (d.nota) { const n = db.notas.find(x => x.id === d.nota); n.feito = !n.feito; }
  else if (d.delNota) db.notas = db.notas.filter(x => x.id !== d.delNota);
  else if (d.limpar !== undefined) db.notas = db.notas.filter(n => !(n.feito && (ui.filtro === 'Todos' || n.cat === ui.filtro)));
  else return;
  save(); render();
});

document.addEventListener('submit', e => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(e.target));
  if (e.target.id === 'f-treino') (db.treino.dias[ui.dia] ||= []).push({ id: uid(), ...f });
  if (e.target.id === 'f-fin') db.fin.push({ id: uid(), ...f, valor: parseFloat(f.valor) });
  if (e.target.id === 'f-nota') db.notas.unshift({ id: uid(), ...f, feito: false });
  save(); render();
});

render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
