'use strict';
/* Aba Treino, parte 2: registro de séries, cronômetro de descanso, escolha de exercícios, Progresso/Rank e ajuste de colunas da planilha. */

const numBR = x => { const v = parseFloat(String(x ?? '').replace(',', '.')); return Number.isFinite(v) ? v : NaN; };
const kgTxt = k => String(k).replace('.', ',');
S.dr = {};      // rascunho das séries digitadas (para não perder o que foi digitado quando a tela redesenha)
S.cron = null;  // cronômetro de descanso em andamento
S.pick = null;  // seletor de exercícios aberto
S.progEx = '';  // exercício escolhido no gráfico de progresso

/* ---------- REGISTRO DE SÉRIES (repetições e carga) ---------- */
function regHtml(e) {
  const dt = dataDoDia(S.dia), log = db.treino.log;
  const atual = Progresso.doDia(log, e.nome, dt);
  const sug = Progresso.sugestao(log, e.nome, e.reps, dt);
  const alvo = Progresso.faixaReps(e.reps);
  const unid = alvo ? 'reps' : 'seg';
  const n = Math.max(+e.series || 3, atual ? atual.sets.length : 0);
  const dr = S.dr[e.id] || {};
  const kgPadrao = sug && sug.kg ? sug.kg : (numBR(e.carga) > 0 ? numBR(e.carga) : '');
  let linhas = '';
  for (let i = 0; i < n; i++) {
    const s = atual && atual.sets[i], d = dr[i] || {};
    const r = d.r ?? (s ? s.r : ''), k = d.k ?? (s ? (s.k ? kgTxt(s.k) : '') : '');
    linhas += `<div class="setrow ${s ? 'ok' : ''}"><span class="n">${i + 1}</span>
      <label><input inputmode="numeric" data-bind="regIn" data-ex="${e.id}" data-i="${i}" data-f="r" placeholder="${alvo ? alvo.max : unid}" value="${esc(r)}" aria-label="${unid === 'reps' ? 'Repetições' : 'Segundos'} da série ${i + 1}"><small>${unid}</small></label>
      <label><input inputmode="decimal" data-bind="regIn" data-ex="${e.id}" data-i="${i}" data-f="k" placeholder="${kgPadrao ? esc(kgTxt(kgPadrao)) : 'kg'}" value="${esc(k)}" aria-label="Carga em kg da série ${i + 1}"><small>kg</small></label>
      <button type="button" class="setbtn" data-act="serie" data-arg="${e.id}:${i}" aria-label="${s ? 'Desfazer' : 'Concluir'} a série ${i + 1}">${ico('check')}</button></div>`;
  }
  const ult = Progresso.ultimo(log, e.nome, dt);
  const rec = atual ? Progresso.recorde(log, e.nome, dt) : null;
  return `<div class="reg">
    ${sug ? `<div class="sug ${sug.kind}">${ico(sug.kind === 'subir' ? 'up' : 'info')}<span>${esc(sug.texto)}</span></div>` : `<div class="sub" style="margin:2px 0 8px">Primeira vez que você registra este exercício: anote o que conseguiu em cada série.</div>`}
    <div class="sets"><div class="setrow head"><span></span><span>${unid === 'reps' ? 'Repetições' : 'Tempo (s)'}</span><span>Carga (kg)</span><span></span></div>${linhas}</div>
    <div class="row wrap" style="margin-top:10px">
      ${ult && !atual ? `<button class="btn alt sm" data-act="repetirUltima" data-arg="${e.id}">${ico('refresh')}Repetir a última vez</button>` : ''}
      <button class="btn alt sm" data-act="maisSerie" data-arg="${e.id}">${ico('plus')}Série</button>
    </div>
    ${rec ? `<div class="note ok" style="margin-top:10px">${ico('spark')}<div><b>Recorde!</b>${rec.usaCarga ? `Sua força estimada subiu de ${nf(rec.de, 1)} para ${nf(rec.para, 1)} kg.` : `Você passou de ${rec.de} para ${rec.para} repetições.`}</div></div>` : ''}
  </div>`;
}
BIND.regIn = t => { const d = (S.dr[t.dataset.ex] ||= {}); (d[t.dataset.i] ||= {})[t.dataset.f] = t.value; };

function marcarFeito(id, dt, completo) {
  const feitos = db.treino.feitos[dt] || (db.treino.feitos[dt] = []);
  const pos = feitos.indexOf(id);
  if (completo && pos < 0) feitos.push(id); else if (!completo && pos >= 0) feitos.splice(pos, 1);
}
ACT.serie = arg => {
  const [id, i] = String(arg).split(':'), idx = +i;
  const it = (db.treino.dias[S.dia] || []).find(x => x.id === id);
  if (!it) return false;
  const dt = dataDoDia(S.dia), log = db.treino.log;
  const atual = Progresso.doDia(log, it.nome, dt);
  const sets = atual ? atual.sets.map(s => ({ ...s })) : [];
  const alvo = Progresso.faixaReps(it.reps);
  let nova = null;
  if (idx < sets.length) { sets.splice(idx, 1); cronParar(); }
  else {
    const d = (S.dr[id] || {})[idx] || {};
    const sug = Progresso.sugestao(log, it.nome, it.reps, dt);
    const r = Math.round(numBR(d.r));
    const reps = r > 0 ? r : (alvo ? alvo.max : 0);
    if (!(reps > 0)) { toast('Informe quantos segundos você aguentou nesta série'); return 'nosave'; }
    let k = numBR(d.k);
    if (!Number.isFinite(k)) k = sug && sug.kg ? sug.kg : (numBR(it.carga) || 0);
    nova = { r: reps, k };
    sets.push(nova);
  }
  S.dr[id] = {};
  Progresso.salvar(log, { d: dt, nome: it.nome, sets });
  const salvo = Progresso.doDia(log, it.nome, dt);
  const total = +it.series || 3;
  marcarFeito(id, dt, !!salvo && salvo.sets.length >= total);
  if (salvo) { const t = Progresso.topo(salvo); if (t.k) it.carga = String(t.k); }
  if (nova) {
    const info = Coach.infoExercicio(it.nome);
    const d = Progresso.descanso(nova.r, nova.k, { comp: info.comp, iso: info.iso || !alvo, alvo: +it.intervalo || 0 });
    const lista = (db.treino.dias[S.dia] || []).filter(x => !x.sc), feitos = db.treino.feitos[dt] || [];
    const treinoCompleto = lista.length && lista.every(x => feitos.includes(x.id));
    if (treinoCompleto) { cronParar(); toast('Treino completo! Bom trabalho.'); }
    else cronIniciar(it.nome, d, salvo.sets.length >= total ? 'troque de exercício' : `série ${salvo.sets.length} de ${total}`);
    const rec = Progresso.recorde(log, it.nome, dt);
    if (rec && !treinoCompleto) toast('Recorde pessoal neste exercício!');
  }
};
ACT.repetirUltima = id => {
  const it = (db.treino.dias[S.dia] || []).find(x => x.id === id);
  const dt = dataDoDia(S.dia), ult = it && Progresso.ultimo(db.treino.log, it.nome, dt);
  if (!ult) return false;
  const total = +it.series || 3;
  Progresso.salvar(db.treino.log, { d: dt, nome: it.nome, sets: ult.sets.slice(0, Math.max(total, 1)) });
  marcarFeito(id, dt, ult.sets.length >= total);
  const t = Progresso.topo(ult); if (t.k) it.carga = String(t.k);
  toast('Séries da última vez registradas: ajuste se mudou algo');
};
ACT.maisSerie = id => { const it = (db.treino.dias[S.dia] || []).find(x => x.id === id); if (it) it.series = String((+it.series || 3) + 1); };

/* ---------- CRONÔMETRO DE DESCANSO ---------- */
const CRON = { h: null, ctx: null };
function cronDom() {
  let el = document.getElementById('cron');
  if (!el) { el = document.createElement('div'); el.id = 'cron'; el.className = 'cron'; el.setAttribute('role', 'timer'); document.body.appendChild(el); }
  return el;
}
function cronParar() {
  clearInterval(CRON.h); CRON.h = null; S.cron = null;
  const el = document.getElementById('cron'); if (el) el.classList.remove('on');
}
function cronIniciar(nome, d, rotulo) {
  cronParar();
  S.cron = { nome, ini: Date.now(), seg: d.seg, min: d.min, max: d.max, aviso: false };
  const el = cronDom();
  el.innerHTML = `<div class="cr-top"><div class="cr-info"><b id="cr-s"></b><span>${esc(nome)} · ${esc(rotulo)}</span></div><div class="cr-t num" id="cr-t">0:00</div></div>
    <div class="cr-bar"><i id="cr-b"></i><u id="cr-m"></u></div>
    <div class="cr-why">Descanso ideal: ${Progresso.mmss(d.min)} a ${Progresso.mmss(d.max)}. ${esc(d.motivo.charAt(0).toUpperCase() + d.motivo.slice(1))}.</div>
    <div class="row"><button type="button" data-act="cronMais">+15 s</button><button type="button" data-act="cronPular">Pular descanso</button></div>`;
  el.classList.add('on');
  try { CRON.ctx = CRON.ctx || new (window.AudioContext || window.webkitAudioContext)(); if (CRON.ctx.resume) CRON.ctx.resume(); } catch { /* sem áudio: só vibra */ }
  cronTick();
  CRON.h = setInterval(cronTick, 250);
}
function cronBeep() {
  try {
    if (navigator.vibrate) navigator.vibrate([220, 90, 220]);
    const c = CRON.ctx; if (!c) return;
    [0, 0.22].forEach(t => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(0.0001, c.currentTime + t); g.gain.exponentialRampToValueAtTime(0.25, c.currentTime + t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + t + 0.16); o.connect(g); g.connect(c.destination); o.start(c.currentTime + t); o.stop(c.currentTime + t + 0.18); });
  } catch { /* ignora */ }
}
function cronTick() {
  const c = S.cron;
  if (!c) return;
  const dec = (Date.now() - c.ini) / 1000, falta = c.seg - dec;
  const estado = dec < c.min ? ['esperar', 'Recupere: ainda é cedo'] : dec < c.seg ? ['quase', 'Quase pronto'] : dec <= c.max ? ['pronto', 'Pode fazer a próxima série'] : ['passou', 'Passou do ideal: volte ao treino'];
  const el = document.getElementById('cron');
  if (!el) return;
  el.dataset.estado = estado[0];
  const set = (id, v) => { const x = document.getElementById(id); if (x && x.textContent !== v) x.textContent = v; };
  set('cr-s', estado[1]);
  set('cr-t', falta > 0 ? Progresso.mmss(Math.ceil(falta)) : '+' + Progresso.mmss(Math.floor(-falta)));
  const b = document.getElementById('cr-b'); if (b) b.style.width = Math.min(100, (dec / c.max) * 100).toFixed(1) + '%';
  const m = document.getElementById('cr-m'); if (m) m.style.left = ((c.min / c.max) * 100).toFixed(1) + '%';
  if (dec >= c.seg && !c.aviso) { c.aviso = true; cronBeep(); }
}
ACT.cronMais = () => { if (S.cron) { S.cron.seg += 15; S.cron.min += 15; S.cron.max += 15; S.cron.aviso = false; cronTick(); } return 'nosave'; };
ACT.cronPular = () => { cronParar(); return 'nosave'; };

/* ---------- ESCOLHER EXERCÍCIOS (trocar, adicionar, remover) ---------- */
function itemSemana(item) {
  return { id: uid(), nome: item.nome, series: String(item.series), reps: item.reps, carga: '', intervalo: item.intervalo, det: item.det, equip: item.equip || '', dica: item.dica || '', ajuste: item.ajuste || '', secao: item.secao, sc: false };
}
function abrirPick(p) {
  S.pick = p; S.anim = false;
  setTimeout(() => { const el = document.getElementById('pick'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 60);
}
ACT.pickAdd = () => { abrirPick({ alvo: 'sem', g: 'peito' }); return 'nosave'; };
ACT.trocar = id => {
  const it = (db.treino.dias[S.dia] || []).find(x => x.id === id);
  if (!it) return false;
  abrirPick({ alvo: 'sem', g: it.grupo || (Coach.catalogo(db.perfil).find(c => c.itens.some(x => x.n === it.nome)) || { g: 'peito' }).g, trocar: id, de: it.nome });
  return 'nosave';
};
ACT.pickPlano = arg => { const [si, sec, j] = String(arg).split(':'); const s = db.plano.sessoes[+si]; const it = j !== undefined && j !== '' ? s.secoes.find(x => x.id === sec).itens[+j] : null; abrirPick({ alvo: 'plano', si: +si, sec, j: it ? +j : null, g: (it && it.grupo) || (s.grupos && s.grupos[0]) || 'peito', de: it ? it.nome : '' }); return 'nosave'; };
ACT.delPlano = arg => { const [si, sec, j] = String(arg).split(':'); Coach.removerItem(db.plano.sessoes[+si], sec, +j); db.plano.editado = true; };
ACT.pickG = g => { S.pick.g = g; return 'nosave'; };
ACT.pickFechar = () => { S.pick = null; return 'nosave'; };
ACT.pickOk = arg => {
  const p = S.pick;
  const [g, i] = String(arg).split('|');
  const cat = Coach.catalogo(db.perfil).find(c => c.g === g);
  const nome = cat && cat.itens[+i] && cat.itens[+i].n;
  const item = nome && Coach.criarItem(nome, db.perfil);
  if (!p || !item) return false;
  if (p.alvo === 'plano') {
    const s = db.plano.sessoes[p.si];
    if (p.j !== null && p.j !== undefined) Coach.trocarItem(s, p.sec, p.j, item); else Coach.adicionarItem(s, item);
    db.plano.editado = true;
  } else {
    const lista = (db.treino.dias[S.dia] ||= []);
    const novo = itemSemana(item);
    if (p.trocar) { const k = lista.findIndex(x => x.id === p.trocar); if (k >= 0) lista[k] = novo; else lista.push(novo); } else lista.push(novo);
  }
  S.pick = null;
  toast(p.de ? 'Exercício trocado' : 'Exercício adicionado');
};
// exercícios que o treino já tem (não aparecem de novo na lista)
function jaNoTreino(p) {
  const nomes = p.alvo === 'plano' ? db.plano.sessoes[p.si].itens.map(i => i.nome) : (db.treino.dias[S.dia] || []).map(i => i.nome);
  return new Set(nomes);
}
function pickHtml(alvo) {
  const p = S.pick;
  if (!p || p.alvo !== alvo) return '';
  const cat = Coach.catalogo(db.perfil), atual = cat.find(c => c.g === p.g) || cat[0];
  return `<div class="card pick" id="pick">
    <div class="row between"><h2 style="margin:0">${ico('list')}${p.de ? 'Trocar exercício' : 'Escolher exercício'}</h2><button class="x" data-act="pickFechar" aria-label="Fechar">${ico('x')}</button></div>
    ${p.de ? `<p class="sub">Trocando <b>${esc(p.de)}</b>. Escolha o grupo e depois o novo exercício.</p>` : '<p class="sub">Escolha o grupo muscular e depois o exercício. Eu preencho séries, repetições e descanso para o seu objetivo.</p>'}
    <div class="chips" style="margin:10px 0">${cat.map(c => `<button class="chip ${c.g === atual.g ? 'on' : ''}" data-act="pickG" data-arg="${c.g}">${esc(c.rotulo)}</button>`).join('')}</div>
    <div class="plist">${atual.itens.map((x, i) => ({ x, i })).filter(({ x }) => !jaNoTreino(p).has(x.n)).map(({ x, i }) => `<button type="button" class="pi" data-act="pickOk" data-arg="${atual.g}|${i}"><span class="grow"><b>${esc(x.n)}</b><small>${esc(x.eqp)}${x.comp ? ' · composto' : ''}</small>${x.aviso ? `<small class="aviso">${esc(x.aviso)}</small>` : ''}</span>${ico('plus')}</button>`).join('')}</div>
  </div>`;
}

/* ---------- PROGRESSO E RANK ---------- */
function linhaSvg(pts, aria, unid) {
  const W = 320, H = 170, pl = 38, pr = 10, pt = 14, pb = 26, pw = W - pl - pr, ph = H - pt - pb;
  const vs = pts.map(p => p.y), lo0 = Math.min(...vs), hi0 = Math.max(...vs);
  const folga = Math.max((hi0 - lo0) * 0.15, hi0 * 0.05, 1), lo = Math.max(0, lo0 - folga), hi = hi0 + folga;
  const x = i => pl + (pts.length === 1 ? pw / 2 : (i / (pts.length - 1)) * pw), y = v => pt + ph - ((v - lo) / (hi - lo)) * ph;
  let s = `<svg class="cols lc" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(aria)}">`;
  for (let k = 0; k <= 2; k++) { const v = lo + ((hi - lo) * k) / 2, yy = y(v); s += `<line class="${k === 0 ? 'ax' : 'g'}" x1="${pl}" x2="${W - pr}" y1="${yy}" y2="${yy}"/><text x="${pl - 6}" y="${yy + 3.5}" text-anchor="end">${nf(v)}</text>`; }
  s += `<path class="ln" d="${pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.y).toFixed(1)}`).join('')}"/>`;
  const passo = Math.ceil(pts.length / 6);
  pts.forEach((p, i) => {
    s += `<circle class="pt" cx="${x(i).toFixed(1)}" cy="${y(p.y).toFixed(1)}" r="4.5"/>`;
    if (i % passo === 0 || i === pts.length - 1) s += `<text x="${x(i).toFixed(1)}" y="${H - 8}" text-anchor="middle">${esc(p.x)}</text>`;
    s += `<circle class="hit" cx="${x(i).toFixed(1)}" cy="${y(p.y).toFixed(1)}" r="14" tabindex="0" ${tipAttr({ t: p.x, v: `${nf(p.y, 1)} ${unid}`, d: p.d || '' })} aria-label="${esc(`${p.x}: ${nf(p.y, 1)} ${unid}`)}"/>`;
  });
  return s + '</svg>';
}
const dm = iso => { const [, m, d] = iso.split('-'); return `${+d}/${+m}`; };
function diasTreinados() { return Object.keys(db.treino.feitos).filter(d => (db.treino.feitos[d] || []).length); }
function metaSemana() { const n = Object.values(db.treino.dias).filter(l => l.some(x => !x.sc)).length; return n || (db.plano ? db.plano.sessoes.length : 3) || 3; }

function viewProgresso() {
  const log = db.treino.log;
  const rk = Progresso.rank(log, diasTreinados(), { metaSemana: metaSemana() });
  const res = Progresso.resumo(log);
  const niv = rk.nivel;
  const escada = Progresso.NIVEIS.map((n, i) => `<span class="deg ${i === rk.idx ? 'on' : i < rk.idx ? 'pass' : ''}" title="${esc(n.titulo)}">${n.emoji}</span>`).join('');
  const hero = `<div class="hero rank"><div class="kick">Seu rank</div>
    <div class="row between"><div class="grow"><div class="rk-emoji" aria-hidden="true">${niv.emoji}</div><div class="ttl" style="margin:2px 0 6px">${esc(niv.titulo)}</div></div>${rk.pronto ? ring(rk.nota, String(rk.nota)) : ''}</div>
    <p class="rk-msg">${esc(rk.msg)}</p>
    <div class="degraus" aria-label="Escala de níveis">${escada}</div>
    ${rk.pronto && rk.proximo ? `<div class="chip">Faltam ${rk.faltam} pontos para ${esc(rk.proximo.titulo)} ${rk.proximo.emoji}</div>` : rk.pronto ? '<div class="chip">Nível máximo!</div>' : ''}</div>`;
  const partes = rk.pronto ? `<div class="card"><h2>${ico('chart')}Como sua nota é feita</h2>${rk.partes.map(p => `<div class="parte"><div class="row between"><b>${esc(p.nome)}</b><span class="mut">${p.valor === null ? 'sem dados' : Math.round(p.valor * 100) + '%'}</span></div>${meter(p.valor || 0, p.valor === null ? '' : p.valor >= 0.7 ? 'ok' : p.valor >= 0.4 ? '' : 'warn')}<div class="sub">${esc(p.txt)}</div></div>`).join('')}${rk.dicas.map(d => nota('info', '', d, 'spark')).join('')}</div>` : '';
  const tiles = `<div class="stats">${stat('Treinos', String(rk.treinos28), { txt: 'nas últimas 4 semanas', dir: 'flat' })}${stat('Sequência', `${rk.sequencia} sem.`, { txt: 'semanas seguidas', dir: 'flat' })}${stat('Exercícios', String(res.exercicios), { txt: 'com carga anotada', dir: 'flat' })}${stat('Volume total', `${nf(res.volume / 1000, 1)} t`, { txt: `${res.series} séries`, dir: 'flat' })}</div>`;
  if (!res.itens.length) return `${hero}${tiles}${vazio('chart', 'Sem registros ainda', 'Na aba Semana, abra um exercício e anote repetições e carga de cada série. É assim que eu acompanho sua evolução e calculo o rank.')}${partes}`;
  const evol = res.itens.filter(i => i.pct !== null && i.pct > 0).slice(0, 6);
  const rankBarra = evol.length ? `<div class="card"><h2>${ico('up')}Onde você mais evoluiu</h2>${rankBars(evol.map(i => ({ nome: i.nome, valor: i.pct * 100, txt: '+' + nf(i.pct * 100) + '%', det: i.usaCarga ? `de ${nf(i.primeiro.e1, 1)} para ${nf(i.atual.e1, 1)} kg (força estimada)` : `de ${i.primeiro.reps} para ${i.atual.reps} repetições` })))}</div>` : '';
  const sel = res.itens.find(i => Progresso.chave(i.nome) === Progresso.chave(S.progEx)) || res.itens[0];
  const pts = sel.pontos.map(p => ({ x: dm(p.d), y: sel.usaCarga ? p.kg : p.reps, d: p.txt }));
  const grafico = `<div class="card"><h2>${ico('chart')}Evolução por exercício</h2>
    <select data-bind="progEx" aria-label="Exercício">${res.itens.map(i => `<option value="${esc(i.nome)}" ${i === sel ? 'selected' : ''}>${esc(i.nome)} (${i.sessoes}×)</option>`).join('')}</select>
    <div class="gap"></div><div class="sub" style="margin-bottom:6px">${sel.usaCarga ? 'Maior carga de cada treino (kg)' : 'Maior número de repetições de cada treino'}${sel.pct !== null ? ` · <b>${sel.pct >= 0 ? '+' : ''}${nf(sel.pct * 100)}%</b> desde o primeiro registro` : ''}</div>
    ${linhaSvg(pts, `Evolução de ${sel.nome}`, sel.usaCarga ? 'kg' : 'reps')}
    ${tabela(['Data', 'Séries', 'Carga máx.', 'Volume'], sel.pontos.slice().reverse().map(p => [fmtDia(p.d), p.txt, p.kg ? kgTxt(p.kg) + ' kg' : 'peso do corpo', p.vol ? nf(p.vol) + ' kg' : '—']), 'tabProg')}</div>`;
  const vol = Progresso.volumePorSemana(log, 8);
  const volume = vol.length > 1 ? `<div class="card"><h2>${ico('weight')}Volume por semana</h2><p class="sub">Soma de repetições × carga. Subir devagar ao longo das semanas é sinal de progresso.</p>${rankBars(vol.slice().reverse().map(v => ({ nome: 'Semana de ' + dm(v.semana), valor: v.volume, txt: nf(v.volume) + ' kg' })))}</div>` : '';
  return `${hero}${tiles}${partes}${rankBarra}${grafico}${volume}`;
}
BIND.progEx = t => { S.progEx = t.value; return 'render'; };

/* ---------- PLANILHA: ajuste manual das colunas ---------- */
function mapaHtml(P) {
  const f = P.folhas && P.folhas[P.idx];
  if (!f) return '';
  const rows = Planilha.linhasUteis(f.rows), M = P.mapa || (P.mapa = Planilha.sugerirMapa(f.rows));
  const ncol = Math.min(10, Math.max(...rows.slice(0, 8).map(r => r.length), 1));
  const campos = Object.entries(Planilha.CAMPOS);
  const sel = j => { const atual = Object.keys(M.col).find(k => M.col[k] === j) || ''; return `<select data-bind="mapCol" data-j="${j}" aria-label="O que é a coluna ${j + 1}"><option value="">Ignorar</option>${campos.map(([k, v]) => `<option value="${k}" ${atual === k ? 'selected' : ''}>${v}</option>`).join('')}</select>`; };
  const cab = rows.slice(0, 8);
  return `<div class="card"><h2>${ico('edit')}Indicar as colunas</h2>
    <p class="sub">Diga o que é cada coluna e qual linha é o cabeçalho. Só a coluna <b>Exercício</b> é obrigatória.</p>
    <div class="tbl mapa"><table><thead><tr>${Array.from({ length: ncol }, (_, j) => `<th>${sel(j)}</th>`).join('')}</tr></thead>
      <tbody>${cab.map((r, i) => `<tr class="${i === M.linha ? 'cabl' : ''}">${Array.from({ length: ncol }, (_, j) => `<td>${esc(String(r[j] ?? '').slice(0, 28))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    <div class="gap"></div>
    <label class="lb"><span>Linha do cabeçalho</span><select data-bind="mapLinha"><option value="-1" ${M.linha === -1 ? 'selected' : ''}>Não tem cabeçalho (começa nos dados)</option>${cab.map((_, i) => `<option value="${i}" ${M.linha === i ? 'selected' : ''}>Linha ${i + 1}</option>`).join('')}</select></label>
    <div class="gap"></div><button class="btn" data-act="lerMapa">${ico('spark')}Ler com estas colunas</button></div>`;
}
BIND.mapCol = t => {
  const M = S.pl.mapa, j = +t.dataset.j;
  Object.keys(M.col).forEach(k => { if (M.col[k] === j) delete M.col[k]; });
  if (t.value) { Object.keys(M.col).forEach(k => { if (k === t.value) delete M.col[k]; }); M.col[t.value] = j; }
};
BIND.mapLinha = t => { S.pl.mapa.linha = +t.value; };
ACT.lerMapa = () => {
  const P = S.pl, f = P.folhas[P.idx];
  if (P.mapa.col.nome === undefined) { P.erro = 'Marque qual coluna é o Exercício.'; return 'nosave'; }
  const res = Planilha.lerTreino(f.rows, { mapa: P.mapa });
  f.res = res;
  if (!res.total) { P.erro = res.avisos[0] || 'Não saiu nenhum exercício com essas colunas.'; P.grupos = null; return 'nosave'; }
  usarFolhaPl(P);
  P.mapaAberto = false;
  toast(`${res.total} exercício${res.total > 1 ? 's' : ''} lido${res.total > 1 ? 's' : ''}`);
  return 'nosave';
};
ACT.abrirMapa = () => { S.pl.mapaAberto = !S.pl.mapaAberto; if (S.pl.mapaAberto && !S.pl.mapa) S.pl.mapa = Planilha.sugerirMapa(S.pl.folhas[S.pl.idx].rows); return 'nosave'; };
