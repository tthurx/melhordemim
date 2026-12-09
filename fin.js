'use strict';
/* Aba Finanças: mês (lançamentos), folha do mês (importação) e análise (o app estuda o que entra e o que sai). */

const FIN_OBJ = { organizar: 'Organizar o orçamento', guardar: 'Guardar dinheiro todo mês', vermelho: 'Sair do vermelho', reserva: 'Montar a reserva de emergência', meta: 'Juntar para uma meta' };
const ymAtual = () => isoDe(S.mes).slice(0, 7);
const mesCurto = ym => Money.MESES[+ym.slice(5, 7) - 1];

function navMes() {
  const bruto = S.mes.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  const nome = bruto.charAt(0).toUpperCase() + bruto.slice(1);
  return `<div class="row between"><button class="x" data-act="mes" data-arg="-1" aria-label="Mês anterior">${ico('chevL')}</button><b style="font-size:17px">${esc(nome)}</b><button class="x" data-act="mes" data-arg="1" aria-label="Próximo mês">${ico('chev')}</button></div>`;
}
function delta(atual, ant, bomSobe, rotulo) {
  if (ant === null || ant === undefined || ant === 0) return null;
  const d = atual - ant;
  if (Math.abs(d) < 0.5) return { txt: `igual a ${rotulo}`, dir: 'flat' };
  return { txt: `${d > 0 ? '+' : '−'}${brl0(Math.abs(d))} vs ${rotulo}`, dir: d > 0 ? 'up' : 'down', bom: bomSobe ? d > 0 : d < 0 };
}
ACT.mes = d => { S.mes = new Date(S.mes.getFullYear(), S.mes.getMonth() + +d, 1); return 'nosave'; };
ACT.subF = k => { S.subF = k; S.anim = true; return 'top'; };

/* ---------- MÊS ---------- */
function viewMes() {
  const ym = ymAtual();
  const a = Money.analisar(db.fin, { mes: ym, hoje: new Date(), perfil: db.finPerfil });
  const m = a.m;
  const rot = mesCurto(Money.somaMes(ym, -1));
  const lanc = db.fin.filter(l => (l.data || '').startsWith(ym)).sort((x, y) => y.data.localeCompare(x.data));
  const grupos = {};
  lanc.forEach(l => (grupos[l.data] = grupos[l.data] || []).push(l));
  const lista = Object.keys(grupos).sort().reverse().map(d => {
    const saldo = grupos[d].reduce((s, l) => s + (l.tipo === 'receita' ? l.valor : -l.valor), 0);
    return `<div class="sec">${esc(fmtDia(d))}<span class="mut num" style="margin-left:auto;text-transform:none;letter-spacing:0">${saldo >= 0 ? '+' : '−'}${brl(Math.abs(saldo))}</span></div>
    <div class="card flush">${grupos[d].map(l => `<div class="li">
      <div class="grow"><div class="t">${esc(l.desc)}</div><div class="m"><span class="tag">${esc(l.cat)}</span>${l.origem === 'folha' ? ' <span class="tag">folha</span>' : ''}</div></div>
      <b class="num ${l.tipo === 'receita' ? 'pos' : 'neg'}">${l.tipo === 'receita' ? '+' : '−'}${brl(l.valor)}</b>
      <button class="x" data-act="delLanc" data-arg="${l.id}" aria-label="Remover lançamento">${ico('x')}</button></div>`).join('')}</div>`;
  }).join('');
  const L = S.lanc, cats = L.tipo === 'receita' ? Money.CAT_REC : Money.CAT_DESP.filter(c => c !== 'Descontos em folha');
  const dEntrou = a.ant ? delta(m.rendaLiquida, a.ant.rendaLiquida, true, rot) : null;
  const dSaiu = a.ant ? delta(m.gastos, a.ant.gastos, false, rot) : null;
  const dSaldo = a.ant ? delta(m.saldo, a.ant.saldo, true, rot) : null;
  const top = (a.cats || []).slice(0, 6);
  const resto = (a.cats || []).slice(6).reduce((s, c) => s + c.valor, 0);
  const itensCat = top.map(c => ({ nome: c.cat, valor: c.valor, det: `${pctf(c.pct)} da ${m.rendaLiquida > 0 ? 'renda' : 'saída'}` })).concat(resto > 0 ? [{ nome: 'Outras categorias', valor: resto, det: '' }] : []);
  return `
  ${navMes()}
  <div class="card">
    <div class="sub">Saldo do mês</div>
    <div class="hero-fig num ${m.saldo >= 0 ? 'pos' : 'neg'}">${m.saldo < 0 ? '−' : ''}${brl0(Math.abs(m.saldo))}</div>
    ${dSaldo ? `<div class="row" style="gap:6px;margin-top:8px;font-size:13.5px;font-weight:600" ><span class="${dSaldo.dir === 'flat' ? '' : dSaldo.bom ? 'up' : 'down'} row" style="gap:4px">${dSaldo.dir === 'up' ? ico('up', 'sm') : dSaldo.dir === 'down' ? ico('down', 'sm') : ''}${esc(dSaldo.txt)}</span></div>` : ''}
  </div>
  <div class="stats three">
    ${stat('Entrou', brl0(m.rendaLiquida), dEntrou)}
    ${stat('Saiu', brl0(m.gastos), dSaiu)}
    ${stat('Poupou', m.taxa === null ? '—' : pctf(m.taxa), m.taxa === null ? null : { txt: m.taxa >= 0.2 ? 'acima de 20%' : 'da renda', dir: 'flat' })}
  </div>
  ${a.folha ? `<div class="card"><h2>${ico('file')}Folha do mês</h2>
    <div class="col">
      <div class="row between"><span class="sub">Bruto</span><b class="num">${brl(a.folha.bruto)}</b></div>
      <div class="row between"><span class="sub">Descontos (${pctf(a.folha.pctDesc)} do bruto)</span><b class="num">−${brl(a.folha.descontos)}</b></div>
      ${meter(a.folha.pctDesc)}
      <div class="row between"><span class="sub">Líquido (o que chega)</span><b class="num">${brl(a.folha.liquido)}</b></div>
    </div></div>` : ''}
  <details class="card fold" data-k="novoLanc" ${aberto('novoLanc', lanc.length === 0) ? 'open' : ''}>
    <summary>${ico('plus')}Novo lançamento${ico('chev', 'chev')}</summary>
    <form data-submit="lanc">
      ${seg('lanc', [{ k: 'despesa', t: 'Despesa' }, { k: 'receita', t: 'Receita' }], L.tipo, 'lancTipo')}
      <input name="valor" type="number" inputmode="decimal" step="0.01" min="0.01" placeholder="Valor (R$)" required data-bind="lanc" data-f="valor" value="${esc(L.valor)}">
      <input name="desc" placeholder="Descrição" required autocomplete="off" data-bind="lanc" data-f="desc" value="${esc(L.desc)}">
      <div class="fgrid"><select name="cat" aria-label="Categoria" data-bind="lanc" data-f="cat">${cats.map(c => `<option ${L.cat === c ? 'selected' : ''}>${c}</option>`).join('')}</select>
      <input name="data" type="date" required value="${esc(L.data || isoDe(new Date()))}" data-bind="lanc" data-f="data"></div>
      <button class="btn sm">${ico('plus')}Lançar</button>
    </form>
  </details>
  ${itensCat.length ? `<div class="card viz"><h2>${ico('chart')}Para onde foi</h2><p class="cap">Despesas por categoria no mês</p>${rankBars(itensCat)}
    ${tabela(['Categoria', 'Valor', '% da renda'], (a.cats || []).map(c => [c.cat, brl(c.valor), pctf(c.pct)]), 'tb-cats-mes')}
    <button class="btn ghost sm" style="margin-top:6px" data-act="subF" data-arg="analise">${ico('spark')}Ver análise completa</button></div>` : ''}
  ${lanc.length ? lista : vazio('fin', 'Sem lançamentos neste mês', 'Importe a folha do mês para eu ler o que entra e o que sai, ou adicione um lançamento.', `<button class="btn sm" data-act="subF" data-arg="folha">${ico('file')}Importar a folha do mês</button>`)}`;
}
ACT.delLanc = id => { if (!confirm('Remover este lançamento?')) return false; db.fin = db.fin.filter(l => l.id !== id); };
ACT.lancTipo = k => { S.lanc.tipo = k; S.lanc.cat = ''; return 'nosave'; };
BIND.lanc = t => { S.lanc[t.dataset.f] = t.value; };
SUBMIT.lanc = (form, f) => {
  const valor = parseFloat(f.get('valor'));
  const desc = String(f.get('desc') || '').trim();
  if (!(valor > 0) || !desc) return false;
  db.fin.push({ id: uid(), tipo: S.lanc.tipo, desc, valor, cat: f.get('cat'), data: f.get('data') || isoDe(new Date()) });
  S.lanc = { tipo: S.lanc.tipo, valor: '', desc: '', cat: '', data: '' };
  toast('Lançamento adicionado');
};

/* ---------- FOLHA DO MÊS (importação) ---------- */
const novoImp = () => ({ texto: '', nomeArq: '', planilhas: null, idx: 0, res: null, linhas: null, erro: '', dataRef: isoDe(new Date()) });
function decodificar(buf) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { return new TextDecoder('windows-1252').decode(buf); }
}
function processar(I, ler) {
  I.erro = '';
  const res = ler();
  I.res = res;
  I.linhas = res.linhas.map(l => ({ ...l, data: l.data || I.dataRef, inc: true }));
  Money.marcarDuplicados(I.linhas, db.fin);
  I.linhas.forEach(l => { if (l.dup) l.inc = false; });
  if (!res.linhas.length) I.erro = res.avisos[0] || 'Não encontrei lançamentos.';
}
FILE.folha = async (file, input) => {
  const I = S.imp || (S.imp = novoImp());
  I.nomeArq = file.name; I.erro = ''; I.res = null; I.linhas = null; I.planilhas = null; I.lendo = true;
  render();
  const nome = file.name.toLowerCase();
  try {
    if (/\.pdf$/.test(nome)) throw new Error('PDF: abra o arquivo, selecione todo o texto (Ctrl+A), copie e cole no campo abaixo. Eu não leio PDF direto para não depender de bibliotecas externas nem enviar nada para fora.');
    if (/\.xls$/.test(nome)) throw new Error('Esse é um .xls antigo. Abra no Excel e use "Salvar como" .xlsx ou .csv.');
    if (/\.(numbers|ods|pages)$/.test(nome)) throw new Error('Exporte como Excel (.xlsx) ou CSV e escolha o arquivo exportado.');
    const buf = await file.arrayBuffer();
    const b = new Uint8Array(buf, 0, 4);
    if ((b[0] === 0x50 && b[1] === 0x4b) || /\.(xlsx|xlsm)$/.test(nome)) {
      I.planilhas = await Money.lerXlsx(buf);
      if (!I.planilhas.length) throw new Error('Não encontrei dados nessa planilha.');
      I.idx = 0;
      processar(I, () => Money.lerRows(I.planilhas[0].rows));
    } else {
      I.texto = decodificar(buf);
      processar(I, () => Money.lerTexto(I.texto));
    }
  } catch (e) { I.erro = ((e && e.message) || 'Não consegui ler esse arquivo.') + ' Se continuar, salve como .csv ou cole o texto no campo abaixo.'; }
  I.lendo = false;
  if (input) input.value = '';
  render();
};
ACT.lerFolha = () => {
  const I = S.imp || (S.imp = novoImp());
  try { processar(I, () => Money.lerTexto(I.texto)); } catch (e) { I.erro = (e && e.message) || 'Não consegui ler esse texto.'; }
  return 'nosave';
};
ACT.cancelarImp = () => { S.imp = null; return 'nosave'; };
BIND.impTexto = t => { S.imp.texto = t.value; };
BIND.impData = t => { S.imp.dataRef = t.value; };
BIND.impSheet = t => { S.imp.idx = +t.value; try { processar(S.imp, () => Money.lerRows(S.imp.planilhas[S.imp.idx].rows)); } catch (e) { S.imp.erro = e.message; } return 'render'; };
BIND.imp = t => {
  const l = S.imp.linhas[+t.dataset.i], k = t.dataset.k;
  if (k === 'inc') l.inc = t.checked;
  else if (k === 'tipo') { l.tipo = t.value; l.cat = Money.categorizar(l.desc, l.tipo, { folha: S.imp.res.folha }); l.incerto = false; }
  else if (k === 'cat') l.cat = t.value;
  return 'render';
};
ACT.importar = () => {
  const I = S.imp, sel = I.linhas.filter(l => l.inc);
  if (!sel.length) return false;
  sel.forEach(l => db.fin.push({ id: uid(), tipo: l.tipo, desc: l.desc, valor: l.valor, cat: l.cat, data: l.data || isoDe(new Date()), origem: l.origem }));
  const ult = sel.map(l => l.data).sort().pop();
  if (ult) S.mes = new Date(+ult.slice(0, 4), +ult.slice(5, 7) - 1, 1);
  S.imp = null; S.subF = 'analise'; S.anim = true;
  toast(`${sel.length} lançamento${sel.length > 1 ? 's' : ''} importado${sel.length > 1 ? 's' : ''}`);
  return 'top';
};
function previewFolha(I) {
  const sel = I.linhas.filter(l => l.inc);
  const rec = sel.filter(l => l.tipo === 'receita'), des = sel.filter(l => l.tipo === 'despesa');
  const sRec = rec.reduce((s, l) => s + l.valor, 0), sDes = des.reduce((s, l) => s + l.valor, 0);
  const res = I.res;
  const linha = (l, i) => `<div class="prow ${l.inc ? '' : 'off'}">
    <input type="checkbox" class="check" data-bind="imp" data-i="${i}" data-k="inc" ${l.inc ? 'checked' : ''} aria-label="Importar este item">
    <div><div class="t">${esc(l.desc)}</div><div class="sub">${l.data ? esc(fmtDia(l.data)) : 'sem data'}${l.dup ? ' · <span class="tag">já importado</span>' : ''}${l.incerto ? ' · <span class="revisar">revisar o tipo</span>' : ''}</div></div>
    <b class="num ${l.tipo === 'receita' ? 'pos' : 'neg'}">${l.tipo === 'receita' ? '+' : '−'}${brl(l.valor)}</b>
    <div class="sel2">
      <select data-bind="imp" data-i="${i}" data-k="tipo" aria-label="Tipo"><option value="receita" ${l.tipo === 'receita' ? 'selected' : ''}>Receita</option><option value="despesa" ${l.tipo === 'despesa' ? 'selected' : ''}>Despesa</option></select>
      <select data-bind="imp" data-i="${i}" data-k="cat" aria-label="Categoria">${(l.tipo === 'receita' ? Money.CAT_REC : Money.CAT_DESP).map(c => `<option ${l.cat === c ? 'selected' : ''}>${c}</option>`).join('')}</select>
    </div></div>`;
  return `
  <div class="stats three">
    ${stat('Entra', brl0(sRec), { txt: `${rec.length} ite${rec.length === 1 ? 'm' : 'ns'}`, dir: 'flat' })}
    ${stat('Sai', brl0(sDes), { txt: `${des.length} ite${des.length === 1 ? 'm' : 'ns'}`, dir: 'flat' })}
    ${stat('Sobra', (sRec - sDes < 0 ? '−' : '') + brl0(Math.abs(sRec - sDes)), { txt: 'se tudo for importado', dir: 'flat' })}
  </div>
  ${res.confere ? nota(res.confere.ok ? 'ok' : 'warn', res.confere.ok ? 'Confere com a folha' : 'Não bate com a folha', res.confere.ok ? `Proventos menos descontos dão ${brl(res.confere.calculado)}, igual ao líquido da folha.` : `Li ${brl(res.confere.calculado)} de líquido, mas a folha informa ${brl(res.confere.informado)}. Revise a lista.`) : ''}
  ${res.avisos.filter(x => !/não bate/.test(x)).map(x => nota('warn', '', x)).join('')}
  <div class="card flush">${I.linhas.map(linha).join('')}</div>
  <button class="btn" data-act="importar" ${sel.length ? '' : 'disabled'}>${ico('check')}Importar ${sel.length} lançamento${sel.length === 1 ? '' : 's'}</button>
  <button class="btn alt" data-act="cancelarImp">Cancelar</button>`;
}
function viewFolha() {
  const I = S.imp || (S.imp = novoImp());
  return `
  <div class="card"><h2>${ico('file')}Folha do mês</h2>
    <p class="sub">Leio a sua folha (planilha ou contracheque), separo o que <b>entra</b> do que <b>sai</b> e, com isso, estudo suas finanças na aba Análise. Tudo é lido aqui no aparelho: nada é enviado para fora.</p>
    <div class="gap"></div>
    <label class="drop"><input type="file" data-file="folha">${ico('upload')}<b>Escolher arquivo</b><span class="sub">Excel (.xlsx), CSV ou texto</span></label>
    ${I.lendo ? carregando('Lendo o arquivo…') : ''}
    ${I.nomeArq ? `<div class="sub" style="margin-top:10px;display:flex;gap:6px;align-items:center">${ico('file', 'sm')}${esc(I.nomeArq)}</div>` : ''}
    ${I.planilhas && I.planilhas.length > 1 ? `<div class="gap"></div><label class="lb"><span>Planilha (aba)</span><select data-bind="impSheet">${I.planilhas.map((p, i) => `<option value="${i}" ${i === I.idx ? 'selected' : ''}>${esc(p.nome)}</option>`).join('')}</select></label>` : ''}
    <div class="sec" style="margin:18px 0 8px">${ico('copy')}Ou cole o texto</div>
    <textarea data-bind="impTexto" placeholder="Cole aqui o texto do contracheque, da planilha ou do extrato. Se for PDF: abra, selecione tudo, copie e cole.">${esc(I.texto)}</textarea>
    <div class="gap"></div>
    <label class="lb"><span>Data dos itens que vierem sem data</span><input type="date" data-bind="impData" value="${esc(I.dataRef)}"></label>
    <div class="gap"></div>
    <button class="btn" data-act="lerFolha">${ico('spark')}Ler folha</button>
  </div>
  ${I.erro ? nota('warn', 'Não consegui ler', I.erro) : ''}
  ${I.res && I.linhas && I.linhas.length ? previewFolha(I) : ''}`;
}

/* ---------- ANÁLISE ---------- */
const NIVEL_NOTA = { crit: 'crit', warn: 'warn', info: '', ok: 'ok' };
function perfilFinForm() {
  const p = db.finPerfil;
  const num = (name, label, val, ph, step = 'any') => `<label class="lb"><span>${label}</span><input name="${name}" type="number" inputmode="decimal" step="${step}" min="0" value="${esc(val)}" placeholder="${ph}"></label>`;
  return `<details class="card fold" data-k="finPerfil" ${aberto('finPerfil') ? 'open' : ''}>
    <summary>${ico('user')}Seu perfil financeiro${ico('chev', 'chev')}</summary>
    <form data-submit="finPerfil">
      <label class="lb"><span>Meu foco agora</span><select name="objetivo">${Object.entries(FIN_OBJ).map(([k, v]) => `<option value="${k}" ${p.objetivo === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <div class="fgrid">${num('metaPoupanca', 'Meta de poupança (% da renda)', p.metaPoupanca, '20')}${num('reservaMeses', 'Reserva ideal (meses)', p.reservaMeses, '6')}</div>
      ${num('reservaAtual', 'Reserva de emergência atual (R$)', p.reservaAtual, 'quanto você já tem guardado')}
      <div class="sub" style="font-weight:700">Uma meta específica (opcional)</div>
      <input name="metaNome" value="${esc(p.metaNome)}" placeholder="Ex: Notebook, viagem, entrada do carro">
      <div class="fgrid">${num('metaValor', 'Valor da meta (R$)', p.metaValor, '0')}${num('metaGuardado', 'Já guardado (R$)', p.metaGuardado, '0')}</div>
      ${num('metaPrazo', 'Prazo (meses)', p.metaPrazo, 'ex: 12', '1')}
      <button class="btn sm">${ico('check')}Salvar perfil</button>
    </form>
  </details>`;
}
SUBMIT.finPerfil = (form, f) => {
  const g = k => String(f.get(k) ?? '').trim();
  db.finPerfil = { objetivo: g('objetivo') || 'organizar', metaPoupanca: g('metaPoupanca') === '' ? 20 : +g('metaPoupanca'), reservaMeses: g('reservaMeses') === '' ? 6 : +g('reservaMeses'), reservaAtual: g('reservaAtual'), metaNome: g('metaNome'), metaValor: g('metaValor'), metaGuardado: g('metaGuardado'), metaPrazo: g('metaPrazo') };
  S.ab.finPerfil = false;
  toast('Perfil financeiro salvo');
};
function viewAnalise() {
  const ym = ymAtual();
  const a = Money.analisar(db.fin, { mes: ym, hoje: new Date(), perfil: db.finPerfil });
  if (a.vazio) {
    return `${navMes()}${vazio('spark', 'Ainda não há dados neste mês', 'Importe a folha do mês ou lance seus gastos. Com isso eu leio o que entra e o que sai e passo a estudar o seu perfil financeiro.', `<button class="btn sm" data-act="subF" data-arg="folha">${ico('file')}Importar a folha do mês</button>`)}${perfilFinForm()}`;
  }
  const m = a.m, p = db.finPerfil;
  const rot = mesCurto(Money.somaMes(ym, -1));
  const meta = Math.max(0.01, (+p.metaPoupanca || 20) / 100);
  const tomNota = { crit: 'crit', warn: 'warn', info: '', ok: 'ok' }[a.perfil.tom];
  const perfilCard = `<div class="card">
    <div class="row between"><div><div class="sub">Seu perfil neste mês</div><div style="font-size:23px;font-weight:800;letter-spacing:-.025em">${esc(a.perfil.rotulo)}</div></div>
      <span class="chip mini">${esc(FIN_OBJ[p.objetivo] || FIN_OBJ.organizar)}</span></div>
    <div class="gap"></div>
    <div class="row between sm"><span class="sub">Poupança do mês</span><b class="num">${m.taxa === null ? '—' : pctf(m.taxa, 1)} <span class="sub">de ${pctf(meta)}</span></b></div>
    <div style="margin-top:8px">${meter(m.taxa === null ? 0 : Math.max(0, m.taxa) / meta, m.taxa !== null && m.taxa >= meta ? 'ok' : m.taxa !== null && m.taxa >= 0.05 ? 'warn' : 'crit')}</div>
    <div class="stats" style="margin-top:14px">
      ${stat('Entrou (líquido)', brl0(m.rendaLiquida), a.ant ? delta(m.rendaLiquida, a.ant.rendaLiquida, true, rot) : null)}
      ${stat('Saiu', brl0(m.gastos), a.ant ? delta(m.gastos, a.ant.gastos, false, rot) : null)}
    </div></div>`;
  const insights = a.insights.length ? `<div class="sec">${ico('spark')}O que eu percebi</div><div class="notes">${a.insights.map(i => nota(NIVEL_NOTA[i.nivel], i.titulo, i.texto, i.icone)).join('')}</div>` : '';

  let bucketsHtml = '';
  if (a.buckets) {
    const b = a.buckets, nomes = { necessidades: 'Necessidades', desejos: 'Desejos', poupanca: 'Poupança' }, cls = { necessidades: 'c1', desejos: 'c2', poupanca: 'c3' }, cor = { necessidades: 'var(--s1)', desejos: 'var(--s2)', poupanca: 'var(--s3)' };
    const partes = tipo => Object.keys(nomes).map(k => ({ nome: nomes[k], valor: Math.max(0, b[tipo][k]), cls: cls[k], det: tipo === 'atual' ? brl(b.valores[k]) : `meta de ${pctf(b.ideal[k])}` }));
    bucketsHtml = `<div class="card viz"><h2>${ico('chart')}Regra 50/30/20</h2><p class="cap">Para onde vai a sua renda líquida de ${brl0(b.base)}. A meta de poupança do seu perfil é ${pctf(b.ideal.poupanca)}.</p>
      ${legenda(Object.keys(nomes).map(k => ({ nome: nomes[k], cor: cor[k] })))}
      <div class="stk"><div class="rw"><span>Atual</span>${segmentos(partes('atual'))}</div><div class="rw"><span>Ideal</span>${segmentos(partes('ideal'))}</div></div>
      ${b.atual.poupanca < 0 ? `<div style="margin-top:12px">${nota('crit', 'Gastou além da renda', `As saídas passaram da renda em ${brl(-b.valores.poupanca)}, então a poupança ficou negativa.`)}</div>` : ''}
      ${tabela(['Grupo', 'Atual', 'Ideal', 'Valor'], Object.keys(nomes).map(k => [nomes[k], pctf(b.atual[k]), pctf(b.ideal[k]), brl(b.valores[k])]), 'tb-bucket')}</div>`;
  }
  const cats = a.cats.slice(0, 8);
  const itensCat = cats.map(c => ({ nome: c.cat, valor: c.valor, sub: c.deltaPct === null || Math.abs(c.deltaPct) < 0.01 ? '' : `${c.deltaPct >= 0 ? '+' : '−'}${Math.round(Math.abs(c.deltaPct) * 100)}% vs ${rot}`, det: `${pctf(c.pct, 1)} da renda · ${c.n} lançamento${c.n > 1 ? 's' : ''}` }));
  const catsHtml = `<div class="card viz"><h2>${ico('chart')}Para onde foi o dinheiro</h2><p class="cap">Despesas por categoria, da maior para a menor</p>${rankBars(itensCat)}
    ${tabela(['Categoria', 'Valor', '% da renda', 'Mês anterior'], a.cats.map(c => [c.cat, brl(c.valor), pctf(c.pct, 1), c.ant ? brl(c.ant) : '—']), 'tb-cats')}</div>`;

  const h = a.hist, comDados = h.filter(x => x.n > 0).length;
  const sel = h[h.length - 1];
  const histHtml = comDados >= 2 ? `<div class="card viz"><h2>${ico('chart')}Evolução em 6 meses</h2><p class="cap">O que entrou (líquido) e o que saiu em cada mês</p>
    ${legenda([{ nome: 'Entrou', cor: 'var(--s1)' }, { nome: 'Saiu', cor: 'var(--s2)' }])}
    ${colunas(h.map(x => x.label), [{ nome: 'Entrou', cor: 'var(--s1)', valores: h.map(x => x.entrou) }, { nome: 'Saiu', cor: 'var(--s2)', valores: h.map(x => x.saiu) }], { aria: 'Entrou e saiu por mês, últimos 6 meses' })}
    <div class="readout">${esc(sel.label)}: entrou <b>${brl(sel.entrou)}</b> · saiu <b>${brl(sel.saiu)}</b> · saldo <b>${sel.saldo < 0 ? '−' : ''}${brl(Math.abs(sel.saldo))}</b></div>
    ${tabela(['Mês', 'Entrou', 'Saiu', 'Saldo'], h.map(x => [x.label, brl(x.entrou), brl(x.saiu), (x.saldo < 0 ? '−' : '') + brl(Math.abs(x.saldo))]), 'tb-hist')}</div>`
    : `<div class="card">${nota('info', 'Evolução', 'Importe mais meses para eu comparar o que entra e o que sai ao longo do tempo.')}</div>`;

  const habitos = [];
  if (a.semana) {
    const nomes = Coach.DIAS;
    habitos.push(`<div class="card viz"><h2>${ico('calendar')}Em que dia você gasta</h2><p class="cap">Gastos por dia da semana, últimos 90 dias</p>${semanaCols(a.semana.valores, nomes, a.semana.contagens.map(c => `${c} lançamento${c === 1 ? '' : 's'}`))}
      ${tabela(['Dia', 'Gasto', 'Lançamentos'], a.semana.valores.map((v, i) => [Money.SEMANA_LONGA[i], brl(v), String(a.semana.contagens[i])]), 'tb-sem')}</div>`);
  }
  if (a.top.length) habitos.push(`<div class="card"><h2>${ico('list')}Maiores gastos do mês</h2><div class="list">${a.top.map(l => `<div class="li"><div class="grow"><div class="t">${esc(l.desc)}</div><div class="m">${esc(fmtDia(l.data))} · <span class="tag">${esc(l.cat)}</span></div></div><b class="num neg">−${brl(l.valor)}</b></div>`).join('')}</div></div>`);
  const tiles = [];
  if (a.recorrentes.length) tiles.push(stat('Contas fixas', brl0(a.fixas), { txt: `${a.recorrentes.length} recorrente${a.recorrentes.length > 1 ? 's' : ''}`, dir: 'flat' }), stat('Variáveis', brl0(a.variaveis), { txt: 'o que você controla', dir: 'flat' }));
  if (a.assinaturas.n) tiles.push(stat('Assinaturas', brl0(a.assinaturas.total), { txt: `${a.assinaturas.n} ativa${a.assinaturas.n > 1 ? 's' : ''}`, dir: 'flat' }));
  if (a.pequenos.n >= 3) tiles.push(stat('Gastos pequenos', brl0(a.pequenos.soma), { txt: `${a.pequenos.n} abaixo de R$ 30`, dir: 'flat' }));
  const projHtml = a.projecao ? `<div class="card"><h2>${ico('clock')}Projeção do mês</h2><div class="stats">
      ${stat('Ritmo variável', `${brl0(a.projecao.ritmoDia)}/dia`, { txt: `faltam ${a.projecao.restantes} dias`, dir: 'flat' })}
      ${stat('Fecha em', brl0(a.projecao.fechamento), a.projecao.saldoProj === null ? null : { txt: a.projecao.saldoProj >= 0 ? `sobram ${brl0(a.projecao.saldoProj)}` : `faltam ${brl0(-a.projecao.saldoProj)}`, dir: a.projecao.saldoProj >= 0 ? 'up' : 'down', bom: a.projecao.saldoProj >= 0 })}
    </div>${a.pendentes.length ? `<p class="sub" style="margin-top:10px">Contas fixas do mês passado que ainda não vieram: ${esc(a.pendentes.map(x => `${x.desc} (${brl0(x.valor)})`).join(', '))}.</p>` : ''}</div>` : '';
  const R = a.reserva;
  const metasHtml = `<div class="card"><h2>${ico('shield')}Reserva e metas</h2><div class="col" style="gap:14px">
      <div><div class="row between sm"><span class="sub">Reserva de emergência (${R.meses} meses de essenciais)</span><b class="num">${R.atual == null ? '—' : brl0(R.atual)} <span class="sub">de ${brl0(R.alvo)}</span></b></div><div style="margin-top:8px">${meter(R.atual == null || !R.alvo ? 0 : R.atual / R.alvo, R.atual != null && R.atual >= R.alvo ? 'ok' : '')}</div></div>
      ${a.meta ? `<div><div class="row between sm"><span class="sub">${esc(a.meta.nome)}</span><b class="num">${brl0(a.meta.guardado)} <span class="sub">de ${brl0(a.meta.valor)}</span></b></div><div style="margin-top:8px">${meter(a.meta.valor ? a.meta.guardado / a.meta.valor : 0, a.meta.viavel === false ? 'warn' : '')}</div><p class="sub" style="margin-top:6px">${brl0(a.meta.porMes)} por mês durante ${a.meta.prazo} meses.</p></div>` : '<p class="sub">Defina uma meta em "Seu perfil financeiro" para eu acompanhar o prazo.</p>'}
    </div></div>`;
  return `${navMes()}${perfilCard}${insights}${bucketsHtml}${catsHtml}${histHtml}${habitos.join('')}${tiles.length ? `<div class="stats">${tiles.join('')}</div>` : ''}${projHtml}${metasHtml}${perfilFinForm()}
  <p class="sub">Análise automática baseada nos seus lançamentos, com regras gerais de organização financeira. Não é consultoria financeira.</p>`;
}

VIEWS.fin = () => seg('fin', [{ k: 'mes', t: 'Mês', icon: 'fin' }, { k: 'folha', t: 'Folha', icon: 'file' }, { k: 'analise', t: 'Análise', icon: 'spark' }], S.subF, 'subF')
  + (S.subF === 'mes' ? viewMes() : S.subF === 'folha' ? viewFolha() : viewAnalise());
