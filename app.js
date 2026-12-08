'use strict';
const KEY = 'organiza.v1';
const DIAS = Coach.DIAS;
const CATS_FIN = ['Alimentação', 'Moradia', 'Transporte', 'Saúde', 'Lazer', 'Salário', 'Outros'];
const CATS_NOTA = ['Pagar', 'Comprar', 'Estudar', 'Outros'];

let db = JSON.parse(localStorage.getItem(KEY) || 'null') || { treino: { dias: {}, feitos: {} }, fin: [], notas: [] };
db.treino.info ||= {};
const save = () => localStorage.setItem(KEY, JSON.stringify(db));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const brl = n => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const clone = o => JSON.parse(JSON.stringify(o));
const toggle = (arr, v, on) => { const i = arr.indexOf(v); if (on && i < 0) arr.push(v); if (!on && i >= 0) arr.splice(i, 1); };

const ui = { tab: 'treino', sub: 'semana', dia: new Date().getDay(), mes: new Date(), filtro: 'Todos', editar: false, draft: null, erro: '' };

// data (yyyy-mm-dd) do dia da semana selecionado, na semana atual
function dataDoDia(dow) {
  const d = new Date();
  d.setDate(d.getDate() + (dow - d.getDay()));
  return iso(d);
}

/* ---------- TREINO: minha semana ---------- */
function viewSemana() {
  const lista = db.treino.dias[ui.dia] || [];
  const data = dataDoDia(ui.dia);
  const feitos = db.treino.feitos[data] || [];
  const nFeitos = lista.filter(e => feitos.includes(e.id)).length;
  const pct = lista.length ? Math.round(nFeitos / lista.length * 100) : 0;
  const hoje = new Date().getDay();
  const info = db.treino.info[ui.dia];
  let banner = '';
  if (info && (info.titulo || info.esporte)) {
    banner = `<div class="card info">
      ${info.titulo ? `<b>🏋️ ${esc(info.titulo)}</b><div class="sub">${esc(info.hora)} · ~${esc(info.min)} min</div>` : ''}
      ${info.esporte ? `<div ${info.titulo ? 'style="margin-top:6px"' : ''}><b>🏅 ${esc(info.esporte)}</b> <span class="sub">${esc(info.esporteHora || '')}</span></div>` : ''}
    </div>`;
  } else if (db.treino.desde) {
    banner = '<div class="card info"><b>😴 Dia de descanso</b><div class="sub">Uma caminhada leve ou alongamento são bem-vindos.</div></div>';
  }
  return `
  <div class="dias">${DIAS.map((n, i) => `<button data-dia="${i}" class="${i === ui.dia ? 'sel' : ''} ${i === hoje ? 'hoje' : ''} ${(db.treino.dias[i] || []).length ? 'tem' : ''}">${n}</button>`).join('')}</div>
  ${banner}
  <div class="card">
    <div class="row"><b class="grow">Progresso do dia</b><span class="sub">${nFeitos}/${lista.length}</span></div>
    <div class="bar"><i style="width:${pct}%"></i></div>
  </div>
  <div class="card">
    ${lista.length ? lista.map(e => {
      const partes = [e.series && `${e.series} séries`, e.reps && `${e.reps} reps`].filter(Boolean).join(' × ');
      const sub = e.det || partes || 'sem detalhes';
      return `
      <div class="item ${feitos.includes(e.id) ? 'feito' : ''}">
        <input type="checkbox" data-feito="${e.id}" ${feitos.includes(e.id) ? 'checked' : ''}>
        <div class="grow"><div class="t">${esc(e.nome)}</div>
        <div class="sub">${esc(sub)}${e.carga ? ` · <b>${esc(e.carga)} kg</b>` : ''}</div></div>
        ${e.sc ? '' : `<button class="x" data-carga="${e.id}" title="Registrar carga">⚖️</button>`}
        <button class="x" data-del-ex="${e.id}">✕</button>
      </div>`;
    }).join('') : '<div class="vazio">Nenhum exercício neste dia (descanso?)</div>'}
  </div>
  <form class="card" id="f-treino">
    <h2>Adicionar exercício</h2>
    <input name="nome" placeholder="Exercício (ex: Supino reto)" required>
    <div class="row"><input name="series" type="number" inputmode="numeric" placeholder="Séries"><input name="reps" placeholder="Reps"><input name="carga" type="number" inputmode="decimal" step="any" placeholder="Kg"></div>
    <button class="btn">Adicionar</button>
  </form>`;
}

/* ---------- TREINO: meu plano (coach) ---------- */
const durOpts = (sel, arr) => arr.map(m => `<option value="${m}" ${+sel === m ? 'selected' : ''}>${m} min</option>`).join('');
const optsObj = (obj, sel) => Object.entries(obj).map(([k, v]) => `<option value="${k}" ${String(k) === String(sel) ? 'selected' : ''}>${esc(typeof v === 'string' ? v : v.nome)}</option>`).join('');
const lb = (t, inner) => `<label class="lb"><span class="sub">${t}</span>${inner}</label>`;

function linhaDisp(i, x) {
  const off = x.on ? '' : 'disabled';
  return `<div class="drow">
    <label class="dchk"><input type="checkbox" data-disp="${i}" data-k="on" data-re="1" ${x.on ? 'checked' : ''}>${DIAS[i]}</label>
    <input type="time" data-disp="${i}" data-k="hora" value="${esc(x.hora)}" ${off}>
    <select data-disp="${i}" data-k="min" ${off}>${durOpts(x.min, [30, 45, 60, 75, 90, 120])}</select>
  </div>`;
}

function viewPerfil() {
  if (!ui.draft) ui.draft = db.perfil ? clone(db.perfil) : Coach.padrao();
  const d = ui.draft;
  const semEsp = d.esporte === 'nenhum';
  return `
  ${db.plano ? '' : '<div class="card"><h2>🎯 Vamos montar seu plano</h2><div class="sub">Responda abaixo: eu calculo seu IMC e suas metas, escolho a divisão de treino ideal e encaixo tudo na sua rotina. Seus dados ficam só neste aparelho.</div></div>'}
  ${ui.erro ? `<div class="aviso" style="margin-bottom:12px">⚠️ ${esc(ui.erro)}</div>` : ''}
  <form id="f-perfil">
    <div class="card"><h2>👤 Sobre você</h2>
      <div class="row">
        ${lb('Idade', `<input type="number" inputmode="numeric" min="12" max="90" required data-f="idade" value="${esc(d.idade)}" placeholder="anos">`)}
        ${lb('Sexo (opcional)', `<select data-f="sexo">${optsObj({ '': 'Prefiro não dizer', m: 'Masculino', f: 'Feminino' }, d.sexo)}</select>`)}
      </div>
      <div class="row" style="margin-top:8px">
        ${lb('Altura (cm)', `<input type="number" inputmode="numeric" min="120" max="230" required data-f="altura" value="${esc(d.altura)}" placeholder="ex: 175">`)}
        ${lb('Peso (kg)', `<input type="number" inputmode="decimal" step="any" min="30" max="300" required data-f="peso" value="${esc(d.peso)}" placeholder="ex: 72.5">`)}
      </div>
    </div>
    <div class="card"><h2>🎯 Objetivo e experiência</h2>
      ${lb('Objetivo principal', `<select data-f="objetivo">${optsObj(Coach.OBJ, d.objetivo)}</select>`)}
      <div style="height:8px"></div>
      ${lb('Há quanto tempo treina?', `<select data-f="nivel">${optsObj(Coach.NIVEL, d.nivel)}</select>`)}
      <div style="height:8px"></div>
      ${lb('Onde vai treinar?', `<select data-f="local">${optsObj(Coach.LOCAL, d.local)}</select>`)}
    </div>
    <div class="card"><h2>⚽ Esporte</h2>
      ${lb('Pratica algum esporte?', `<select data-f="esporte" data-re="1">${optsObj(Coach.ESPORTES, d.esporte)}</select>`)}
      ${semEsp ? '' : `
        <div class="sub" style="margin:10px 0 4px">Em quais dias?</div>
        <div class="pills">${[0, 1, 2, 3, 4, 5, 6].map(i => `<label><input type="checkbox" data-espdia="${i}" ${d.espDias.includes(i) ? 'checked' : ''}>${DIAS[i]}</label>`).join('')}</div>
        <div class="row" style="margin-top:8px">
          ${lb('Horário', `<input type="time" data-f="espHora" value="${esc(d.espHora)}">`)}
          ${lb('Duração', `<select data-f="espMin">${durOpts(d.espMin, [30, 45, 60, 90, 120, 150])}</select>`)}
        </div>`}
    </div>
    <div class="card"><h2>🗓️ Sua rotina</h2>
      ${lb('Quantos dias por semana quer treinar?', `<select data-f="freq">${[1, 2, 3, 4, 5, 6].map(n => `<option value="${n}" ${+d.freq === n ? 'selected' : ''}>${n} ${n === 1 ? 'dia' : 'dias'}</option>`).join('')}</select>`)}
      <div class="sub" style="margin:10px 0 6px">Marque os dias em que você <b>consegue</b> treinar, o horário e o tempo que tem:</div>
      ${[0, 1, 2, 3, 4, 5, 6].map(i => linhaDisp(i, d.disp[i])).join('')}
    </div>
    <div class="card"><h2>🩹 Cuidados</h2>
      <div class="sub" style="margin-bottom:8px">Sente dor ou já teve lesão em algum lugar?</div>
      <div class="pills">${Object.entries(Coach.CUIDADOS).map(([k, v]) => `<label><input type="checkbox" data-cuid="${k}" ${d.cuidados.includes(k) ? 'checked' : ''}>${v}</label>`).join('')}</div>
    </div>
    <button class="btn">🎯 Analisar e montar meu plano</button>
    ${db.plano ? '<button type="button" class="btn sec" data-cancelar style="margin-top:8px">Cancelar</button>' : ''}
    <p class="sub">Funciona com regras gerais de treinamento, direto no seu aparelho. Não substitui avaliação de um profissional de educação física ou médico.</p>
  </form>`;
}

function viewResultado() {
  const pl = db.plano, p = db.perfil, a = pl.analise;
  const adh = Coach.aderencia(db.treino, new Date());
  const porDia = {};
  pl.sessoes.forEach(s => { porDia[s.dow] = s; });
  const semana = [0, 1, 2, 3, 4, 5, 6].map(i => {
    const s = porDia[i];
    const treino = s ? `🏋️ ${esc(s.titulo)}<div class="sub">${esc(s.hora)} · ~${s.durEst} min</div>` : '';
    const esp = pl.esporte && pl.esporte.dias.includes(i) ? `🏅 ${esc(pl.esporte.nome)} · ${esc(pl.esporte.hora)}` : '';
    return `<div class="item"><b style="width:38px">${DIAS[i]}</b><div class="grow">${treino}${esp ? `<div ${treino ? 'class="sub"' : ''}>${esp}</div>` : ''}${!treino && !esp ? '<span class="sub">Descanso</span>' : ''}</div></div>`;
  }).join('');
  const detalhes = pl.sessoes.map(s => `
    <details class="card"><summary>${DIAS[s.dow]} · ${esc(s.hora)} · ${esc(s.titulo)}</summary>
      ${s.itens.map(it => `<div class="item"><div class="grow"><div class="t">${esc(it.nome)}</div><div class="sub">${esc(it.det)}</div></div></div>`).join('')}
      ${s.avisos.map(x => `<div class="aviso">⚠️ ${esc(x)}</div>`).join('')}
    </details>`).join('');
  const aplicado = db.treino.planoId === pl.id;
  return `
  <div class="card"><h2>👤 Seu perfil</h2>
    <div class="sub">${esc(p.idade)} anos · ${esc(p.altura)} cm · ${esc(p.peso)} kg<br>
    Objetivo: ${esc(Coach.OBJ[p.objetivo])}<br>Nível: ${esc(Coach.NIVEL[p.nivel])} · ${esc(Coach.LOCAL[p.local])}
    ${p.esporte !== 'nenhum' ? `<br>Esporte: ${esc(Coach.ESPORTES[p.esporte].nome)}` : ''}</div>
  </div>
  <div class="card"><h2>📊 Diagnóstico</h2>
    <div class="resumo">
      <div><span class="sub">IMC</span><b>${a.imc.toLocaleString('pt-BR')}</b><span class="sub">${esc(a.imcTxt)}</span></div>
      <div><span class="sub">Gasto diário</span><b>~${a.gasto.toLocaleString('pt-BR')}</b><span class="sub">kcal</span></div>
      <div><span class="sub">Meta diária</span><b>${a.meta ? '~' + a.meta.toLocaleString('pt-BR') : '—'}</b><span class="sub">${esc(a.rotuloMeta)}</span></div>
      <div><span class="sub">Proteína</span><b>~${a.prot} g</b><span class="sub">por dia</span></div>
      <div><span class="sub">Água</span><b>~${a.agua.toLocaleString('pt-BR')} L</b><span class="sub">por dia</span></div>
    </div>
    <div class="sub" style="margin-top:8px">Estimativas gerais (fórmula Mifflin-St Jeor). O IMC é só uma referência e não distingue músculo de gordura.</div>
  </div>
  ${adh ? `<div class="card"><h2>📈 Seu acompanhamento</h2>
    <div class="row"><b class="grow">${adh.ok} de ${adh.plan} treinos concluídos (últimos 14 dias)</b><b>${adh.pct}%</b></div>
    <div class="bar"><i style="width:${adh.pct}%"></i></div>
    <div class="sub">${esc(adh.dica)}</div></div>` : ''}
  <div class="card"><h2>🧠 Por que montei assim</h2><ul class="notas">${pl.notas.map(n => `<li>${esc(n)}</li>`).join('')}</ul></div>
  <div class="card"><h2>📅 Sua semana</h2>${semana}</div>
  <h2 style="margin:4px 2px 8px">Treinos</h2>
  ${detalhes}
  <button class="btn" data-aplicar ${aplicado ? 'style="background:var(--ok)"' : ''}>${aplicado ? '✅ Aplicado na sua semana (aplicar de novo)' : '✅ Aplicar na minha semana'}</button>
  <button class="btn sec" data-editar style="margin-top:8px">✏️ Editar perfil e refazer</button>
  <p class="sub">Plano gerado em ${esc(pl.criado.split('-').reverse().join('/'))}</p>`;
}

function aplicarPlano() {
  const pl = db.plano;
  const temAlgo = Object.values(db.treino.dias).some(l => l.length);
  if (temAlgo && !confirm('Isso substitui os exercícios que estão na sua semana agora. Continuar?')) return false;
  const dias = {}, info = {};
  pl.sessoes.forEach(s => {
    dias[s.dow] = s.itens.map(it => ({ id: uid(), nome: it.nome, series: it.series || '', reps: it.reps || '', carga: '', det: it.det, sc: !!it.sc }));
    info[s.dow] = { titulo: s.titulo, hora: s.hora, min: s.durEst };
  });
  if (pl.esporte) pl.esporte.dias.forEach(d => { (info[d] ||= {}).esporte = pl.esporte.nome; info[d].esporteHora = pl.esporte.hora; });
  db.treino.dias = dias;
  db.treino.info = info;
  db.treino.desde = iso(new Date());
  db.treino.planoId = pl.id;
  const hoje = new Date().getDay();
  ui.dia = [0, 1, 2, 3, 4, 5, 6].map(k => (hoje + k) % 7).find(d => dias[d]) ?? hoje;
  ui.sub = 'semana';
  return true;
}

function viewTreino() {
  const seg = `<div class="seg">
    <button data-sub="semana" class="${ui.sub === 'semana' ? 'sel' : ''}">Minha semana</button>
    <button data-sub="plano" class="${ui.sub === 'plano' ? 'sel' : ''}">🎯 Meu plano</button></div>`;
  if (ui.sub === 'semana') return seg + viewSemana();
  return seg + (!db.plano || ui.editar ? viewPerfil() : viewResultado());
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
  let topo = false;
  if (d.tab) { ui.tab = d.tab; topo = true; }
  else if (d.sub) { ui.sub = d.sub; ui.editar = false; ui.erro = ''; topo = true; }
  else if (d.dia !== undefined) ui.dia = +d.dia;
  else if (d.feito) {
    const dt = dataDoDia(ui.dia), a = db.treino.feitos[dt] || (db.treino.feitos[dt] = []);
    const i = a.indexOf(d.feito); i < 0 ? a.push(d.feito) : a.splice(i, 1);
  }
  else if (d.carga) {
    const it = (db.treino.dias[ui.dia] || []).find(x => x.id === d.carga);
    const v = it && prompt(`Carga usada em "${it.nome}" (kg):`, it.carga || '');
    if (!it || v === null) return;
    it.carga = v.replace(',', '.').trim();
  }
  else if (d.delEx) {
    if (!confirm('Remover exercício?')) return;
    db.treino.dias[ui.dia] = db.treino.dias[ui.dia].filter(x => x.id !== d.delEx);
  }
  else if (d.aplicar !== undefined) { if (!aplicarPlano()) return; topo = true; }
  else if (d.editar !== undefined) { ui.editar = true; ui.draft = clone(db.perfil); ui.erro = ''; topo = true; }
  else if (d.cancelar !== undefined) { ui.editar = false; ui.draft = null; ui.erro = ''; topo = true; }
  else if (d.mes) ui.mes = new Date(ui.mes.getFullYear(), ui.mes.getMonth() + +d.mes, 1);
  else if (d.delFin) { if (!confirm('Remover lançamento?')) return; db.fin = db.fin.filter(x => x.id !== d.delFin); }
  else if (d.filtro) ui.filtro = d.filtro;
  else if (d.nota) { const n = db.notas.find(x => x.id === d.nota); n.feito = !n.feito; }
  else if (d.delNota) db.notas = db.notas.filter(x => x.id !== d.delNota);
  else if (d.limpar !== undefined) db.notas = db.notas.filter(n => !(n.feito && (ui.filtro === 'Todos' || n.cat === ui.filtro)));
  else return;
  save(); render();
  if (topo) window.scrollTo(0, 0);
});

// o formulário do perfil guarda um rascunho: re-renderizar (ex: ao marcar um dia) não apaga o que foi digitado
document.addEventListener('input', e => {
  const t = e.target, d = t.dataset;
  if (!ui.draft || !t.closest('#f-perfil')) return;
  if (d.f) ui.draft[d.f] = t.value;
  else if (d.disp !== undefined) {
    const x = ui.draft.disp[d.disp];
    if (d.k === 'on') x.on = t.checked; else if (d.k === 'min') x.min = +t.value; else x[d.k] = t.value;
  }
  else if (d.espdia !== undefined) toggle(ui.draft.espDias, +d.espdia, t.checked);
  else if (d.cuid) toggle(ui.draft.cuidados, d.cuid, t.checked);
  else return;
  if (d.re) render();
});

document.addEventListener('submit', e => {
  e.preventDefault();
  if (e.target.id === 'f-perfil') {
    const adh = Coach.aderencia(db.treino, new Date());
    const r = Coach.gerarPlano(ui.draft, { evitar: adh ? adh.fracos : [] });
    if (r.erro) { ui.erro = r.erro; render(); window.scrollTo(0, 0); return; }
    r.id = uid();
    db.perfil = clone(ui.draft);
    db.plano = r;
    ui.editar = false; ui.draft = null; ui.erro = '';
    save(); render(); window.scrollTo(0, 0);
    return;
  }
  const f = Object.fromEntries(new FormData(e.target));
  if (e.target.id === 'f-treino') (db.treino.dias[ui.dia] ||= []).push({ id: uid(), ...f });
  if (e.target.id === 'f-fin') db.fin.push({ id: uid(), ...f, valor: parseFloat(f.valor) });
  if (e.target.id === 'f-nota') db.notas.unshift({ id: uid(), ...f, feito: false });
  save(); render();
});

render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
