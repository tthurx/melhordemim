'use strict';
/* Aba Treino: minha semana (execução), meu plano (perfil, rotina e ficha) e acompanhamento. */

const SEC_TITULO = { aquecimento: 'Aquecimento', superior: 'Parte superior', inferior: 'Parte inferior', core: 'Core', cardio: 'Cardio e volta à calma', extra: 'Exercícios' };
const SEC_ICONE = { aquecimento: 'flame', superior: 'treino', inferior: 'treino', core: 'target', cardio: 'heart', extra: 'list' };
const SEC_ORDEM = ['aquecimento', 'superior', 'inferior', 'core', 'cardio', 'extra'];
const SEM_ORDEM = [1, 2, 3, 4, 5, 6, 0]; // segunda → domingo nos seletores de dias

function dataDoDia(dow) { const d = new Date(); d.setDate(d.getDate() + (dow - d.getDay())); return isoDe(d); }

/* ---------- peças compartilhadas ---------- */
const semVideo = n => /^(Aquecimento geral|Cardio|Volta à calma)/.test(n);
function corpoEx(e) {
  const p = [];
  if (e.equip) p.push(`<div class="eq"><span class="tag">${esc(e.equip)}</span></div>`);
  if (e.dica) p.push(`<div><b>Como fazer:</b> ${esc(e.dica)}</div>`);
  if (e.obs) p.push(`<div style="margin-top:6px"><b>Observação:</b> ${esc(e.obs)}</div>`);
  if (e.ajuste) p.push(`<div style="margin-top:6px"><b>Ajuste para você:</b> ${esc(e.ajuste)}</div>`);
  if (!semVideo(e.nome)) p.push(linksVideo(e.nome));
  return p.join('');
}
function exRow(e, feitos) {
  const feito = feitos.includes(e.id);
  const sub = e.det || [e.series && `${e.series} séries`, e.reps && `${e.reps} reps`].filter(Boolean).join(' × ') || 'sem detalhes';
  const k = 'ex:' + e.id;
  return `<details class="ex ${feito ? 'feito' : ''}" data-k="${esc(k)}" ${aberto(k) ? 'open' : ''}>
    <summary>
      <input type="checkbox" class="check" data-act="feito" data-arg="${e.id}" ${feito ? 'checked' : ''} aria-label="Marcar como feito: ${esc(e.nome)}">
      <div class="grow"><div class="t">${esc(e.nome)}</div><div class="m">${esc(sub)}${e.carga ? ` · <b>${esc(e.carga)} kg</b>` : ''}</div></div>
      ${ico('chev', 'chev')}
    </summary>
    <div class="ex-body">${e.sc ? '' : regHtml(e)}${corpoEx(e)}
      <div class="row wrap" style="margin-top:12px">
        ${e.sc ? '' : `<button class="btn alt sm" data-act="trocar" data-arg="${e.id}">${ico('refresh')}Trocar</button>`}
        <button class="btn alt sm" data-act="delEx" data-arg="${e.id}">${ico('trash')}Remover</button>
      </div>
    </div>
  </details>`;
}
function exLeitura(it, key, n, acoes) {
  return `<details class="ex" data-k="${esc(key)}" ${aberto(key) ? 'open' : ''}>
    <summary>${n ? `<span class="idx">${n}</span>` : '<span class="dot"></span>'}<div class="grow"><div class="t">${esc(it.nome)}</div><div class="m">${esc(it.det)}</div></div>${ico('chev', 'chev')}</summary>
    <div class="ex-body">${corpoEx(it)}${acoes ? `<div class="row wrap" style="margin-top:12px">${acoes}</div>` : ''}</div>
  </details>`;
}

/* ---------- MINHA SEMANA ---------- */
function heroDia(lista, feitos) {
  const info = db.treino.info[S.dia];
  const hoje = S.dia === new Date().getDay();
  const nome = Coach.DIAS_LONGOS[S.dia];
  const f = lista.filter(e => feitos.includes(e.id)).length;
  const pct = lista.length ? Math.round((f / lista.length) * 100) : 0;
  const esp = info && info.esporte ? `<span class="chip">${ico('bolt')}${esc(info.esporte)} ${esc(info.esporteHora || '')}</span>` : '';
  if (lista.length) {
    return `<div class="hero"><div class="row between"><div class="grow">
      <div class="kick">${hoje ? 'Hoje' : esc(nome)}</div>
      <div class="ttl">${esc(info && info.titulo ? info.titulo : `Treino de ${nome}`)}</div>
      <div class="row wrap" style="gap:8px">${info && info.hora ? `<span class="chip">${ico('clock')}${esc(info.hora)}</span><span class="chip">~${esc(info.min)} min</span>` : `<span class="chip">${lista.length} exercícios</span>`}${esp}</div>
    </div>${ring(pct, `${f}/${lista.length}`)}</div></div>`;
  }
  if (info && info.esporte) return `<div class="card note" style="display:flex">${ico('bolt')}<div><b>Dia de ${esc(info.esporte)} · ${esc(info.esporteHora || '')}</b>Sem musculação hoje: aproveite para recuperar o resto do dia.</div></div>`;
  if (db.treino.desde) return `<div class="card note" style="display:flex">${ico('moon')}<div><b>Dia de descanso</b>Uma caminhada leve ou alongamento são bem-vindos. Descansar também faz parte do treino.</div></div>`;
  return '';
}
function viewSemana() {
  const lista = db.treino.dias[S.dia] || [];
  const feitos = db.treino.feitos[dataDoDia(S.dia)] || [];
  const hoje = new Date().getDay();
  const strip = `<div class="week">${DIAS.map((n, i) => `<button class="wd ${i === S.dia ? 'sel' : ''} ${i === hoje ? 'hoje' : ''} ${(db.treino.dias[i] || []).length ? 'tem' : ''}" data-act="dia" data-arg="${i}" aria-label="${Coach.DIAS_LONGOS[i]}">${n}<b>${dataDeIso(dataDoDia(i)).getDate()}</b><i></i></button>`).join('')}</div>`;
  const semNada = !lista.length && !db.treino.desde && !Object.values(db.treino.dias).some(l => l.length);
  const grupos = {};
  lista.forEach(e => { const k = SEC_ORDEM.includes(e.secao) ? e.secao : 'extra'; (grupos[k] = grupos[k] || []).push(e); });
  const secoes = SEC_ORDEM.filter(k => grupos[k]).map(k => {
    const its = grupos[k], f = its.filter(e => feitos.includes(e.id)).length;
    return `<div class="sec">${ico(SEC_ICONE[k])}${SEC_TITULO[k]}<span class="mut" style="margin-left:auto">${f}/${its.length}</span></div><div class="card flush">${its.map(e => exRow(e, feitos)).join('')}</div>`;
  }).join('');
  return `${strip}
  ${semNada ? vazio('treino', 'Monte seu plano de treino', 'Conte sobre você e sua rotina (trabalho, faculdade, esporte) e eu monto a ficha completa, encaixada nos seus horários. Ou traga o treino que você já tem, em uma planilha.', `<div class="row wrap" style="justify-content:center"><button class="btn sm" data-act="subT" data-arg="plano">${ico('target')}Montar meu plano</button><button class="btn alt sm" data-act="subT" data-arg="planilha">${ico('file')}Importar planilha</button></div>`) : heroDia(lista, feitos)}
  ${secoes}
  ${pickHtml('sem')}
  <button class="btn alt" data-act="pickAdd">${ico('list')}Escolher exercício da lista</button>
  <details class="card fold" data-k="addEx" ${aberto('addEx') ? 'open' : ''}>
    <summary>${ico('plus')}Exercício personalizado${ico('chev', 'chev')}</summary>
    <form data-submit="treinoEx">
      <input name="nome" placeholder="Exercício (ex: Supino reto)" required autocomplete="off">
      <div class="fgrid"><input name="series" type="number" inputmode="numeric" placeholder="Séries"><input name="reps" placeholder="Repetições"></div>
      <input name="carga" type="number" inputmode="decimal" step="any" placeholder="Carga em kg (opcional)">
      <button class="btn sm">${ico('plus')}Adicionar</button>
    </form>
  </details>`;
}
ACT.dia = k => { S.dia = +k; return 'nosave'; };
ACT.feito = id => {
  const dt = dataDoDia(S.dia), a = db.treino.feitos[dt] || (db.treino.feitos[dt] = []);
  const i = a.indexOf(id); i < 0 ? a.push(id) : a.splice(i, 1);
};
ACT.delEx = id => {
  if (!confirm('Remover este exercício?')) return false;
  db.treino.dias[S.dia] = (db.treino.dias[S.dia] || []).filter(x => x.id !== id);
};
SUBMIT.treinoEx = (form, f) => {
  const nome = String(f.get('nome') || '').trim();
  if (!nome) return false;
  (db.treino.dias[S.dia] ||= []).push({ id: uid(), nome, series: f.get('series') || '', reps: f.get('reps') || '', carga: String(f.get('carga') || ''), secao: 'extra' });
};

/* ---------- MEU PLANO: perfil e rotina ---------- */
function compHtml(c) {
  const bind = k => `data-bind="comp" data-id="${c.id}" data-k="${k}"`;
  return `<div class="comp">
    <div class="row"><select ${bind('tipo')} aria-label="Tipo de compromisso">${Object.entries(Coach.COMPROMISSO).map(([k, v]) => `<option value="${k}" ${c.tipo === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
      <button type="button" class="x" data-act="delComp" data-arg="${c.id}" aria-label="Remover compromisso">${ico('trash')}</button></div>
    <div class="pills">${SEM_ORDEM.map(i => `<label><input type="checkbox" ${bind('dia')} data-v="${i}" ${c.dias.includes(i) ? 'checked' : ''}>${DIAS[i]}</label>`).join('')}</div>
    <div class="fgrid"><label class="lb"><span>Início</span><input type="time" ${bind('ini')} value="${esc(c.ini)}"></label><label class="lb"><span>Fim</span><input type="time" ${bind('fim')} value="${esc(c.fim)}"></label></div>
  </div>`;
}
function viewPerfil() {
  if (!S.draft) S.draft = db.perfil ? Coach.normalizar(db.perfil) : Coach.padrao();
  const d = S.draft;
  const opt = (obj, sel) => Object.entries(obj).map(([k, v]) => `<option value="${esc(k)}" ${String(k) === String(sel) ? 'selected' : ''}>${esc(typeof v === 'string' ? v : v.nome)}</option>`).join('');
  const dur = (sel, arr) => arr.map(m => `<option value="${m}" ${+sel === m ? 'selected' : ''}>${m} min</option>`).join('');
  const lb = (t, inner) => `<label class="lb"><span>${t}</span>${inner}</label>`;
  const pills = (campo, sel) => `<div class="pills">${SEM_ORDEM.map(i => `<label><input type="checkbox" data-bind="arr" data-f="${campo}" data-v="${i}" ${sel.includes(i) ? 'checked' : ''}>${DIAS[i]}</label>`).join('')}</div>`;
  const semEsp = d.esporte === 'nenhum';
  return `
  ${db.plano ? '' : `<div class="card"><h2>${ico('target')}Vamos montar seu plano</h2><p class="sub">Responda abaixo. Eu calculo seu IMC e suas metas, escolho a divisão de treino, encaixo tudo na sua rotina (trabalho, faculdade, esporte) e monto a ficha com aquecimento, parte superior, inferior, core e cardio. Seus dados ficam só neste aparelho.</p></div>`}
  ${db.perfil && !db.plano ? nota('info', 'Atualizei o coach', 'Agora ele considera trabalho, faculdade e deslocamento. Confira seus dados e gere a nova ficha.') : ''}
  ${S.erro ? nota('warn', 'Confira os dados', S.erro) : ''}
  <form data-submit="perfil">
    <div class="card"><h2>${ico('user')}Sobre você</h2>
      <div class="fgrid">
        ${lb('Idade', `<input type="number" inputmode="numeric" min="12" max="90" required data-bind="perfil" data-f="idade" value="${esc(d.idade)}" placeholder="anos">`)}
        ${lb('Sexo (opcional)', `<select data-bind="perfil" data-f="sexo">${opt({ '': 'Prefiro não dizer', m: 'Masculino', f: 'Feminino' }, d.sexo)}</select>`)}
        ${lb('Altura (cm)', `<input type="number" inputmode="numeric" min="120" max="230" required data-bind="perfil" data-f="altura" value="${esc(d.altura)}" placeholder="ex: 175">`)}
        ${lb('Peso (kg)', `<input type="number" inputmode="decimal" step="any" min="30" max="300" required data-bind="perfil" data-f="peso" value="${esc(d.peso)}" placeholder="ex: 72.5">`)}
      </div>
    </div>
    <div class="card"><h2>${ico('target')}Objetivo e experiência</h2>
      <div class="col">
        ${lb('Objetivo principal', `<select data-bind="perfil" data-f="objetivo">${opt(Coach.OBJ, d.objetivo)}</select>`)}
        ${lb('Há quanto tempo treina?', `<select data-bind="perfil" data-f="nivel">${opt(Coach.NIVEL, d.nivel)}</select>`)}
        ${lb('Onde vai treinar?', `<select data-bind="perfil" data-f="local">${opt(Coach.LOCAL, d.local)}</select>`)}
        ${lb('Divisão do treino', `<select data-bind="perfil" data-f="divisao" data-re="1">${opt(Coach.DIVISOES, d.divisao)}</select>`)}
        <div class="sub" style="margin-top:-2px">${esc(Coach.DIVISOES[d.divisao].dica)}</div>
      </div>
    </div>
    <div class="card"><h2>${ico('bolt')}Esporte</h2>
      ${lb('Pratica algum esporte?', `<select data-bind="perfil" data-f="esporte" data-re="1">${opt(Coach.ESPORTES, d.esporte)}</select>`)}
      ${semEsp ? '' : `<div class="gap"></div><div class="sub" style="margin-bottom:8px">Em quais dias?</div>${pills('espDias', d.espDias)}
        <div class="gap"></div><div class="fgrid">${lb('Horário', `<input type="time" data-bind="perfil" data-f="espHora" value="${esc(d.espHora)}">`)}${lb('Duração', `<select data-bind="perfil" data-f="espMin">${dur(d.espMin, [30, 45, 60, 90, 120, 150])}</select>`)}</div>`}
    </div>
    <div class="card"><h2>${ico('calendar')}Sua rotina</h2>
      <div class="fgrid">
        ${lb('Acordo às', `<input type="time" data-bind="perfil" data-f="acorda" value="${esc(d.acorda)}">`)}
        ${lb('Durmo às', `<input type="time" data-bind="perfil" data-f="dorme" value="${esc(d.dorme)}">`)}
        ${lb('Deslocamento (ida ou volta)', `<select data-bind="perfil" data-f="desloc">${dur(d.desloc, [0, 15, 30, 45, 60, 90]).replace('>0 min<', '>Nenhum<')}</select>`)}
        ${lb('Duração do treino', `<select data-bind="perfil" data-f="duracao">${dur(d.duracao, [30, 45, 60, 75, 90, 120])}</select>`)}
        ${lb('Prefiro treinar de', `<select data-bind="perfil" data-f="pref">${opt(Coach.PREF, d.pref)}</select>`)}
        ${lb('Horário fixo (opcional)', `<input type="time" data-bind="perfil" data-f="horaFixa" value="${esc(d.horaFixa)}">`)}
      </div>
      <div class="gap"></div>
      <label class="row between" style="padding:4px 0"><span><b>Estou de férias</b><span class="sub" style="display:block">Ignora trabalho e faculdade enquanto durar</span></span><input type="checkbox" class="switch" data-bind="perfil" data-f="ferias" ${d.ferias ? 'checked' : ''}></label>
      <div class="sec" style="margin-left:0;margin-right:0">${ico('clock')}Compromissos fixos</div>
      <div class="col">${d.compromissos.map(compHtml).join('') || '<div class="sub">Nenhum: considero todos os dias livres. Adicione trabalho, faculdade ou outros horários ocupados.</div>'}
        <button type="button" class="btn alt sm" data-act="addComp">${ico('plus')}Adicionar compromisso</button></div>
      <div class="sec" style="margin-left:0;margin-right:0">${ico('calendar')}Dias em que posso treinar</div>
      ${pills('diasTreino', d.diasTreino)}
      <div class="gap"></div>
      ${lb('Quantos dias por semana quer treinar?', `<select data-bind="perfil" data-f="freq">${[1, 2, 3, 4, 5, 6].map(n => `<option value="${n}" ${+d.freq === n ? 'selected' : ''}>${n} ${n === 1 ? 'dia' : 'dias'}</option>`).join('')}</select>`)}
    </div>
    <div class="card"><h2>${ico('shield')}Cuidados</h2>
      <div class="sub" style="margin-bottom:10px">Sente dor ou já teve lesão em algum lugar?</div>
      <div class="pills">${Object.entries(Coach.CUIDADOS).map(([k, v]) => `<label><input type="checkbox" data-bind="arr" data-f="cuidados" data-v="${k}" ${d.cuidados.includes(k) ? 'checked' : ''}>${v}</label>`).join('')}</div>
    </div>
    <button class="btn">${ico('spark')}Analisar e montar meu plano</button>
    ${db.plano ? `<button type="button" class="btn alt" data-act="cancelar">Cancelar</button>` : ''}
    <p class="sub">Regras gerais de treinamento, calculadas no seu aparelho. Não substitui avaliação de um profissional de educação física ou de um médico.</p>
  </form>`;
}
BIND.perfil = t => { S.draft[t.dataset.f] = t.type === 'checkbox' ? t.checked : t.value; return t.dataset.re ? 'render' : undefined; };
BIND.arr = t => { const v = /^\d+$/.test(t.dataset.v) ? +t.dataset.v : t.dataset.v; toggleEm(S.draft[t.dataset.f], v, t.checked); };
BIND.comp = t => {
  const c = S.draft.compromissos.find(x => x.id === t.dataset.id);
  if (!c) return;
  if (t.dataset.k === 'dia') toggleEm(c.dias, +t.dataset.v, t.checked); else c[t.dataset.k] = t.value;
};
ACT.addComp = () => { S.draft.compromissos.push({ id: uid(), tipo: S.draft.compromissos.length ? 'estudo' : 'trabalho', dias: [1, 2, 3, 4, 5], ini: S.draft.compromissos.length ? '18:30' : '08:00', fim: S.draft.compromissos.length ? '21:30' : '17:00' }); return 'nosave'; };
ACT.delComp = id => { S.draft.compromissos = S.draft.compromissos.filter(c => c.id !== id); return 'nosave'; };
SUBMIT.perfil = () => {
  const adh = Coach.aderencia(db.treino, new Date());
  const r = Coach.gerarPlano(S.draft, { evitar: adh ? adh.fracos : [] });
  if (r.erro) { S.erro = r.erro; return 'top'; }
  r.id = uid();
  db.perfil = clone(S.draft);
  db.plano = r;
  S.editar = false; S.draft = null; S.erro = ''; S.anim = true;
  return 'top';
};
ACT.editar = () => { S.editar = true; S.draft = Coach.normalizar(db.perfil); S.erro = ''; S.anim = true; return 'top'; };
ACT.cancelar = () => { S.editar = false; S.draft = null; S.erro = ''; S.anim = true; return 'top'; };
ACT.subT = k => { S.subT = k; S.editar = false; S.erro = ''; S.pick = null; S.anim = true; return 'top'; };

/* ---------- MEU PLANO: diagnóstico e ficha ---------- */
function viewFicha() {
  const pl = db.plano, p = Coach.normalizar(db.perfil), a = pl.analise;
  const adh = Coach.aderencia(db.treino, new Date());
  const aplicado = db.treino.planoId === pl.id;
  const nDias = pl.sessoes.map(s => DIAS[s.dow]).join(', ');
  const tiles = [
    stat('IMC', nf(a.imc, 1), { txt: a.imcTxt, dir: 'flat' }),
    stat('Gasto diário', `~${nf(a.gasto)} kcal`, { txt: 'com treino e esporte', dir: 'flat' }),
    stat('Meta diária', a.meta ? `~${nf(a.meta)} kcal` : '—', { txt: a.rotuloMeta, dir: 'flat' }),
    stat('Proteína', `~${a.prot} g`, { txt: 'por dia', dir: 'flat' }),
    stat('Água', `~${nf(a.agua, 1)} L`, { txt: 'por dia', dir: 'flat' }),
    stat('Musculação', `${pl.sessoes.length}× na semana`, { txt: nDias, dir: 'flat' }),
  ].join('');
  const agenda = pl.agenda.map(x => {
    const linhas = [];
    if (x.treino) linhas.push(`<div class="t">${ico('treino', 'sm')} ${esc(x.treino.titulo)}</div><div class="m">${esc(x.treino.hora)} · ~${x.treino.durEst} min</div>`);
    if (x.esporte) linhas.push(`<div class="t">${ico('bolt', 'sm')} ${esc(x.esporte.nome)} · ${esc(x.esporte.hora)}</div>`);
    linhas.push(`<div class="m">${esc(x.texto)}</div>`);
    return `<div class="li"><b class="d" style="width:40px">${DIAS[x.dow]}</b><div class="grow">${linhas.join('')}</div></div>`;
  }).join('');
  const fichas = pl.sessoes.map((s, i) => {
    const k = 'sess:' + i;
    return `<details class="card fold" data-k="${k}" ${aberto(k, i === 0) ? 'open' : ''}>
      <summary><span class="idx">${String.fromCharCode(65 + i)}</span><span class="grow">${esc(s.titulo.replace(/^Treino [A-Z] · /, ''))}<small class="sub" style="display:block;font-weight:500">${Coach.DIAS_LONGOS[s.dow]} · ${esc(s.hora)} · ~${s.durEst} min</small></span>${ico('chev', 'chev')}</summary>
      ${s.secoes.map(sec => `<div class="sec">${ico(SEC_ICONE[sec.id] || 'list')}${esc(sec.titulo)}</div><div>${sec.itens.map((it, j) => exLeitura(it, `${k}:${sec.id}:${j}`, ['superior', 'inferior', 'core'].includes(sec.id) ? j + 1 : 0, it.sc ? '' : `<button class="btn alt sm" data-act="pickPlano" data-arg="${i}:${sec.id}:${j}">${ico('refresh')}Trocar</button><button class="btn alt sm" data-act="delPlano" data-arg="${i}:${sec.id}:${j}">${ico('trash')}Remover</button>`)).join('')}</div>`).join('')}
      <button class="btn alt sm" style="margin-top:12px" data-act="pickPlano" data-arg="${i}:superior:">${ico('plus')}Adicionar exercício</button>
      ${s.avisos.length ? `<div class="notes" style="margin-top:14px">${s.avisos.map(x => nota('warn', '', x)).join('')}</div>` : ''}
      <div class="note" style="margin-top:14px">${ico('info')}<div><b>Orientações</b><ul class="bul" style="margin-top:6px">${s.dicas.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div></div>
    </details>`;
  }).join('');
  return `
  <div class="hero"><div class="kick">Plano de treino</div>
    <div class="ttl">${pl.sessoes.length} ${pl.sessoes.length === 1 ? 'treino' : 'treinos'} por semana</div>
    <div class="row wrap" style="gap:8px"><span class="chip">${esc(Coach.OBJ[p.objetivo])}</span><span class="chip">${esc(Coach.NIVEL[p.nivel].split(' (')[0])}</span><span class="chip">${esc(Coach.LOCAL[p.local])}</span>${p.divisao !== 'auto' ? `<span class="chip">${esc(Coach.DIVISOES[p.divisao].nome.split(':')[0])}</span>` : ''}${p.esporte !== 'nenhum' ? `<span class="chip">${esc(Coach.ESPORTES[p.esporte].nome)}</span>` : ''}${p.ferias ? '<span class="chip">Férias</span>' : ''}</div>
  </div>
  <div class="stats">${tiles}</div>
  ${a.meta === null || a.imc ? `<p class="sub" style="margin:-4px 6px 0">Estimativas gerais (Mifflin-St Jeor). O IMC é só uma referência e não distingue músculo de gordura.</p>` : ''}
  ${pl.perguntas.length ? `<div class="notes">${pl.perguntas.map(q => nota('info', 'Para melhorar seu plano', q, 'info')).join('')}<button class="btn alt sm" data-act="editar" style="width:auto;align-self:flex-start">${ico('edit')}Responder no perfil</button></div>` : ''}
  <div class="card"><h2>${ico('calendar')}Sua semana</h2><div class="agenda">${agenda}</div></div>
  <div class="sec">${ico('treino')}Fichas de treino</div>
  ${pickHtml('plano')}
  ${pl.editado ? nota('info', 'Você mudou a ficha', 'Para levar as trocas para a sua semana, toque em Aplicar na minha semana.', 'edit') : ''}
  ${fichas}
  ${adh ? `<div class="card"><h2>${ico('chart')}Seu acompanhamento</h2><div class="row between"><b>${adh.ok} de ${adh.plan} treinos concluídos</b><b>${adh.pct}%</b></div><div class="bar" style="margin:8px 0"><i style="width:${adh.pct}%"></i></div><div class="sub">${esc(adh.dica)}</div></div>` : ''}
  <div class="card"><h2>${ico('spark')}Por que montei assim</h2><ul class="bul">${pl.notas.map(n => `<li>${esc(n)}</li>`).join('')}</ul></div>
  <button class="btn ${aplicado && !pl.editado ? 'ok' : ''}" data-act="aplicar">${ico('check')}${aplicado && !pl.editado ? 'Aplicado na semana (aplicar de novo)' : 'Aplicar na minha semana'}</button>
  <div class="row"><button class="btn alt" data-act="copiar">${ico('copy')}Copiar ficha</button><button class="btn alt" data-act="editar">${ico('edit')}Editar perfil</button></div>
  <p class="sub">Plano gerado em ${esc(pl.criado.split('-').reverse().join('/'))}</p>`;
}
ACT.aplicar = () => {
  const pl = db.plano;
  if (Object.values(db.treino.dias).some(l => l.length) && !confirm('Isso substitui os exercícios que estão na sua semana agora. Continuar?')) return false;
  const dias = {}, info = {};
  pl.sessoes.forEach(s => {
    dias[s.dow] = s.itens.map(it => ({ id: uid(), nome: it.nome, series: it.series || '', reps: it.reps || '', carga: '', intervalo: it.intervalo ?? '', det: it.det, equip: it.equip || '', dica: it.dica || '', ajuste: it.ajuste || '', secao: it.secao, sc: !!it.sc }));
    info[s.dow] = { titulo: s.titulo, hora: s.hora, min: s.durEst };
  });
  if (pl.esporte) pl.esporte.dias.forEach(d => { (info[d] ||= {}).esporte = pl.esporte.nome; info[d].esporteHora = pl.esporte.hora; });
  db.treino.dias = dias; db.treino.info = info; db.treino.desde = isoDe(new Date()); db.treino.planoId = pl.id; pl.editado = false;
  const hoje = new Date().getDay();
  S.dia = [0, 1, 2, 3, 4, 5, 6].map(k => (hoje + k) % 7).find(d => dias[d]) ?? hoje;
  S.subT = 'semana'; S.anim = true;
  toast('Plano aplicado na sua semana');
  return 'top';
};
ACT.copiar = async () => {
  const txt = Coach.fichaTexto(db.plano, db.perfil);
  if (navigator.share) { try { await navigator.share({ title: 'Ficha de treino', text: txt }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(txt); toast('Ficha copiada'); } catch { prompt('Copie a ficha:', txt); }
  return false;
};

/* ---------- PLANILHA: importar o seu treino, baixar o modelo e exportar a semana ---------- */
const novoPl = () => ({ texto: '', nomeArq: '', folhas: null, idx: 0, res: null, grupos: null, tudo: false, erro: '' });
const MIME_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const MODO_TXT = { tabela: 'Li como uma tabela (uma linha por exercício).', colunas: 'Li como uma coluna por dia da semana.', blocos: 'Li como blocos de texto, um por dia.' };

// no celular abre a folha de compartilhar (salvar em Arquivos, enviar por WhatsApp...); no computador baixa direto
async function entregar(nome, dados, mime) {
  const arq = new File([dados], nome, { type: mime });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [arq] })) {
    try { await navigator.share({ files: [arq], title: nome }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(arq);
  const a = document.createElement('a');
  a.href = url; a.download = nome;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
const baixarPlanilha = (base, planilhas, fmt) => (fmt === 'csv'
  ? entregar(`${base}.csv`, '﻿' + Planilha.csvTexto(planilhas[0].rows), 'text/csv;charset=utf-8')
  : entregar(`${base}.xlsx`, Planilha.xlsxBytes(planilhas), MIME_XLSX));
ACT.baixarModelo = fmt => { baixarPlanilha('modelo-treino', Planilha.modeloPlanilhas(), fmt).then(() => toast('Modelo de planilha pronto')); return 'nosave'; };
ACT.exportarSemana = fmt => {
  const rows = Planilha.semanaRows(db.treino);
  if (rows.length < 2) { toast('Ainda não há treino na sua semana'); return 'nosave'; }
  const planilhas = [{ nome: 'Minha semana', rows, cabecalho: true, larguras: [13, 28, 10, 17, 34, 8, 13, 12, 14, 28, 46], colEstilo: { 6: 4 } }];
  baixarPlanilha('meu-treino', planilhas, fmt).then(() => toast('Semana exportada'));
  return 'nosave';
};

function lerFolhasPl(P, folhas) {
  const todas = folhas.map(f => ({ nome: f.nome, rows: f.rows, res: Planilha.lerTreino(f.rows) }));
  P.grupos = null; P.res = null; P.mapa = null; P.mapaAberto = false;
  P.folhas = todas.filter(f => f.res.total > 0);
  if (!P.folhas.length) {
    // nada reconhecido: mantém as linhas lidas para a pessoa indicar as colunas
    P.folhas = todas.filter(f => Planilha.linhasUteis(f.rows).length);
    P.idx = 0;
    P.erro = P.folhas.length ? 'Li a planilha, mas não reconheci as colunas. Indique abaixo qual coluna é o exercício, o dia, as séries e as repetições.' : 'A planilha está vazia ou não tem texto legível.';
    if (P.folhas.length) { P.mapa = Planilha.sugerirMapa(P.folhas[0].rows); P.mapaAberto = true; }
    return;
  }
  P.idx = P.folhas.reduce((m, f, i) => (f.res.total > P.folhas[m].res.total ? i : m), 0);
  usarFolhaPl(P);
}
function usarFolhaPl(P) {
  P.res = P.folhas[P.idx].res;
  P.erro = '';
  if (!P.res.total) { P.grupos = null; P.mapa = Planilha.sugerirMapa(P.folhas[P.idx].rows); P.mapaAberto = true; P.erro = 'Não reconheci as colunas desta aba. Indique abaixo qual coluna é cada informação.'; return; }
  P.grupos = P.res.grupos.map(g => ({ ...g, dias: g.dias.slice(), itens: g.itens.map(i => ({ ...i, inc: true })) }));
}
FILE.treinoPlan = async (file, input) => {
  const P = S.pl || (S.pl = novoPl());
  P.nomeArq = file.name; P.erro = ''; P.grupos = null; P.res = null; P.folhas = null; P.mapa = null; P.mapaAberto = false; P.lendo = true;
  render();
  const nome = file.name.toLowerCase();
  try {
    if (/\.pdf$/.test(nome)) throw new Error('PDF: abra o arquivo, selecione a tabela, copie e cole no campo abaixo. Eu não leio PDF direto.');
    if (/\.xls$/.test(nome)) throw new Error('Esse é um .xls antigo. Abra no Excel e use "Salvar como" .xlsx ou .csv.');
    if (/\.(numbers|ods|pages)$/.test(nome)) throw new Error('Exporte a planilha como Excel (.xlsx) ou CSV e escolha o arquivo exportado.');
    if (file.size > 15 * 1024 * 1024) throw new Error('Arquivo muito grande para ler aqui (mais de 15 MB).');
    const buf = await file.arrayBuffer();
    const b = new Uint8Array(buf, 0, 4);
    const ehZip = b[0] === 0x50 && b[1] === 0x4b; // "PK": é um .xlsx mesmo que o nome do arquivo venha estranho
    if (ehZip || /\.(xlsx|xlsm)$/.test(nome)) lerFolhasPl(P, await Money.lerXlsx(buf));
    else {
      P.texto = decodificar(buf);
      lerFolhasPl(P, [{ nome: file.name, rows: Money.rowsDeTexto(P.texto) || P.texto.split(/\r?\n/).map(l => [l]) }]);
    }
  } catch (e) { P.erro = ((e && e.message) || 'Não consegui ler esse arquivo.') + ' Se continuar, salve a planilha como .csv ou cole a tabela no campo abaixo.'; }
  P.lendo = false;
  if (input) input.value = ''; // permite escolher o mesmo arquivo de novo depois de corrigi-lo
  render();
};
ACT.lerPlanilha = () => {
  const P = S.pl || (S.pl = novoPl());
  if (!P.texto.trim()) { P.erro = 'Cole a tabela copiada do Excel ou do Google Sheets, ou escolha um arquivo.'; P.grupos = null; return 'nosave'; }
  try { lerFolhasPl(P, [{ nome: 'Texto colado', rows: Money.rowsDeTexto(P.texto) || P.texto.split(/\r?\n/).map(l => [l]) }]); } catch (e) { P.erro = (e && e.message) || 'Não consegui ler esse texto.'; }
  return 'nosave';
};
ACT.cancelarPl = () => { S.pl = null; return 'nosave'; };
BIND.plTexto = t => { S.pl.texto = t.value; };
BIND.plFolha = t => { S.pl.idx = +t.value; S.pl.mapa = null; S.pl.mapaAberto = false; usarFolhaPl(S.pl); return 'render'; };
BIND.plDia = t => { const g = S.pl.grupos[+t.dataset.g]; toggleEm(g.dias, +t.dataset.v, t.checked); g.dias.sort((a, b) => SEM_ORDEM.indexOf(a) - SEM_ORDEM.indexOf(b)); return 'render'; };
BIND.plIt = t => {
  const it = S.pl.grupos[+t.dataset.g].itens[+t.dataset.i];
  if (t.dataset.k === 'inc') it.inc = t.checked;
  else { it.secao = t.value; it.sc = it.secao === 'aquecimento' || it.secao === 'cardio'; }
  return 'render';
};
BIND.plOpt = t => { S.pl.tudo = t.checked; return 'render'; };
ACT.importarTreino = () => {
  const P = S.pl;
  const { dias, info } = Planilha.montarSemana(P.grupos.filter(g => g.dias.length), { id: uid });
  const lista = Object.keys(dias).map(Number);
  if (!lista.length) return false;
  const substitui = P.tudo ? Object.values(db.treino.dias).some(l => l.length) : lista.some(d => (db.treino.dias[d] || []).length);
  if (substitui && !confirm('Isso substitui os exercícios que estão hoje na sua semana. Continuar?')) return false;
  if (P.tudo) { db.treino.dias = dias; db.treino.info = info; }
  else { Object.assign(db.treino.dias, dias); lista.forEach(d => { db.treino.info[d] = { ...(db.treino.info[d] || {}), ...info[d] }; }); }
  db.treino.desde = isoDe(new Date());
  db.treino.planoId = null;
  const hoje = new Date().getDay();
  S.dia = [0, 1, 2, 3, 4, 5, 6].map(k => (hoje + k) % 7).find(d => (db.treino.dias[d] || []).length) ?? hoje;
  const nEx = Object.values(dias).reduce((s, l) => s + l.length, 0);
  S.pl = null; S.subT = 'semana'; S.anim = true;
  toast(`${nEx} exercício${nEx > 1 ? 's' : ''} em ${lista.length} dia${lista.length > 1 ? 's' : ''}`);
  return 'top';
};

function linhaPl(it, gi, ii) {
  const opcoes = Object.entries(Planilha.SECOES).map(([k, v]) => `<option value="${k}" ${it.secao === k ? 'selected' : ''}>${v}</option>`).join('');
  return `<div class="prow ${it.inc ? '' : 'off'}">
    <input type="checkbox" class="check" data-bind="plIt" data-g="${gi}" data-i="${ii}" data-k="inc" ${it.inc ? 'checked' : ''} aria-label="Importar: ${esc(it.nome)}">
    <div><div class="t">${esc(it.nome)}</div><div class="sub">${esc(it.det)}${it.carga ? ` · ${esc(it.carga)} kg` : ''}${it.reconhecido ? ' · <span class="tag">com dica de execução</span>' : ''}</div></div>
    <span></span>
    <div class="sel2" style="grid-template-columns:1fr"><select data-bind="plIt" data-g="${gi}" data-i="${ii}" data-k="secao" aria-label="Seção de ${esc(it.nome)}">${opcoes}</select></div>
  </div>`;
}
function previewTreino(P) {
  const gs = P.grupos;
  const ativos = gs.filter(g => g.dias.length && g.itens.some(i => i.inc));
  const nEx = ativos.reduce((s, g) => s + g.itens.filter(i => i.inc).length, 0);
  const dias = new Set();
  ativos.forEach(g => g.dias.forEach(d => dias.add(d)));
  const cards = gs.map((g, gi) => {
    const ok = g.itens.filter(i => i.inc).length;
    return `<div class="card">
      <b style="font-size:17px">${esc(g.titulo || 'Treino')}</b>
      <div class="sub">${g.hora ? esc(g.hora) + ' · ' : ''}${ok} de ${g.itens.length} exercício${g.itens.length > 1 ? 's' : ''}</div>
      <div class="sub" style="margin:12px 0 8px">Em quais dias?</div>
      <div class="pills">${SEM_ORDEM.map(i => `<label><input type="checkbox" data-bind="plDia" data-g="${gi}" data-v="${i}" ${g.dias.includes(i) ? 'checked' : ''}>${DIAS[i]}</label>`).join('')}</div>
      ${g.dias.length ? '' : `<div style="margin-top:10px">${nota('warn', '', 'Escolha pelo menos um dia. Sem dia, este treino não será importado.')}</div>`}
      <div style="margin-top:8px">${g.itens.map((it, ii) => linhaPl(it, gi, ii)).join('')}</div>
    </div>`;
  }).join('');
  return `
  <div class="stats three">
    ${stat('Exercícios', String(nEx), { txt: 'serão importados', dir: 'flat' })}
    ${stat('Dias', String(dias.size), { txt: [...dias].sort((a, b) => SEM_ORDEM.indexOf(a) - SEM_ORDEM.indexOf(b)).map(d => DIAS[d]).join(', ') || '—', dir: 'flat' })}
    ${stat('Treinos', String(ativos.length), { txt: `de ${gs.length} lidos`, dir: 'flat' })}
  </div>
  ${nota('info', '', MODO_TXT[P.res.modo] || 'Planilha lida.', 'file')}
  ${P.res.avisos.map(x => nota('warn', '', x)).join('')}
  ${cards}
  <div class="card"><label class="row between"><span><b>Apagar os outros dias</b><span class="sub" style="display:block">${P.tudo ? 'A semana inteira passa a ser a da planilha.' : 'Desligado: só os dias da planilha são substituídos.'}</span></span><input type="checkbox" class="switch" data-bind="plOpt" ${P.tudo ? 'checked' : ''}></label></div>
  <button class="btn" data-act="importarTreino" ${nEx ? '' : 'disabled'}>${ico('check')}Importar ${nEx} exercício${nEx === 1 ? '' : 's'}</button>
  <button class="btn alt" data-act="cancelarPl">Cancelar</button>`;
}
function viewPlanilha() {
  const P = S.pl || (S.pl = novoPl());
  const temSemana = Object.values(db.treino.dias).some(l => l.length);
  return `
  <div class="card"><h2>${ico('file')}Planilha de treino</h2>
    <p class="sub">Traga o seu treino de uma planilha (Excel, Google Sheets ou Numbers) e eu monto a sua semana com ele. Para a leitura ficar perfeita, baixe o <b>modelo</b>, preencha e importe. Também entendo planilhas em outros formatos: tabela com cabeçalho, uma coluna por dia da semana ou blocos por dia.</p>
    <div class="gap"></div>
    <div class="row wrap"><button class="btn alt sm" data-act="baixarModelo" data-arg="xlsx">${ico('down')}Modelo Excel</button><button class="btn alt sm" data-act="baixarModelo" data-arg="csv">${ico('down')}Modelo CSV</button></div>
    <div class="gap"></div>
    <label class="drop"><input type="file" data-file="treinoPlan">${ico('upload')}<b>Escolher planilha</b><span class="sub">Excel (.xlsx) ou CSV</span></label>
    ${P.lendo ? carregando('Lendo a planilha…') : ''}
    ${P.nomeArq ? `<div class="sub" style="margin-top:10px;display:flex;gap:6px;align-items:center">${ico('file', 'sm')}${esc(P.nomeArq)}</div>` : ''}
    ${P.folhas && P.folhas.length > 1 ? `<div class="gap"></div><label class="lb"><span>Aba da planilha</span><select data-bind="plFolha">${P.folhas.map((f, i) => `<option value="${i}" ${i === P.idx ? 'selected' : ''}>${esc(f.nome)} (${f.res.total} exercícios)</option>`).join('')}</select></label>` : ''}
    <div class="sec" style="margin:18px 0 8px">${ico('copy')}Ou cole a tabela</div>
    <textarea data-bind="plTexto" placeholder="Copie as células no Excel ou no Google Sheets e cole aqui.">${esc(P.texto)}</textarea>
    <div class="gap"></div>
    <button class="btn" data-act="lerPlanilha">${ico('spark')}Ler planilha</button>
  </div>
  ${P.erro ? nota('warn', 'Não consegui ler', P.erro) : ''}
  ${P.mapaAberto ? mapaHtml(P) : ''}
  ${P.grupos ? previewTreino(P) : ''}
  ${P.folhas && P.folhas.length && !P.mapaAberto ? `<button class="btn alt" data-act="abrirMapa">${ico('edit')}Indicar as colunas manualmente</button>` : ''}
  ${temSemana ? `<div class="card"><h2>${ico('copy')}Levar para a planilha</h2><p class="sub">Exporte a sua semana, com as cargas que você registrou, no mesmo formato do modelo. Dá para editar no Excel e importar de volta.</p><div class="gap"></div><div class="row wrap"><button class="btn alt sm" data-act="exportarSemana" data-arg="xlsx">${ico('down')}Exportar Excel</button><button class="btn alt sm" data-act="exportarSemana" data-arg="csv">${ico('down')}Exportar CSV</button></div></div>` : ''}`;
}

VIEWS.treino = () => seg('treino', [{ k: 'semana', t: 'Semana', icon: 'calendar' }, { k: 'plano', t: 'Plano', icon: 'target' }, { k: 'progresso', t: 'Progresso', icon: 'chart' }, { k: 'planilha', t: 'Planilha', icon: 'file' }], S.subT, 'subT')
  + (S.subT === 'semana' ? viewSemana() : S.subT === 'planilha' ? viewPlanilha() : S.subT === 'progresso' ? viewProgresso() : (!db.plano || S.editar ? viewPerfil() : viewFicha()));
