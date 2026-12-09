'use strict';
/* Registro de execução e progressão de carga. Módulo puro (roda no navegador e no Node para teste).
   O registro é uma lista: { d: 'AAAA-MM-DD', nome, sets: [{ r: repetições, k: kg }] }, um por exercício e dia.
   A chave é o nome do exercício (sem acento/caixa), assim o histórico continua mesmo se o plano for refeito. */
(function (root) {
  const chave = n => String(n || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s*\(.*?\)/g, '').replace(/\s+/g, ' ').trim();
  const num = x => { const v = parseFloat(String(x ?? '').replace(',', '.')); return Number.isFinite(v) ? v : NaN; };
  const arred = (v, m) => Math.round(v / m) * m;
  const r1 = v => Math.round(v * 10) / 10;

  // "8-12" → {min:8,max:12}; "12" → {min:12,max:12}; tempo ("30-45 s") e "até a falha" → null
  function faixaReps(txt) {
    const t = String(txt ?? '');
    if (/\bs\b|seg|falha|min/i.test(t)) return null;
    const m = /(\d{1,3})\s*[-–a]\s*(\d{1,3})/.exec(t) || /(\d{1,3})/.exec(t);
    if (!m) return null;
    const a = +m[1], b = m[2] ? +m[2] : a;
    return { min: Math.min(a, b), max: Math.max(a, b) };
  }

  // limpa as séries: ignora linhas sem repetição, aceita vírgula decimal, carga vazia = 0 (peso do corpo)
  function limparSets(sets) {
    return (sets || []).map(s => ({ r: Math.round(num(s.r)), k: Number.isFinite(num(s.k)) ? Math.max(0, r1(num(s.k))) : 0 }))
      .filter(s => s.r > 0 && s.r <= 999 && s.k <= 2000);
  }
  function salvar(log, { d, nome, sets }) {
    const ck = chave(nome), limpo = limparSets(sets);
    const i = log.findIndex(e => e.d === d && chave(e.nome) === ck);
    if (!limpo.length) { if (i >= 0) log.splice(i, 1); return null; }
    const e = { d, nome, sets: limpo };
    if (i >= 0) log[i] = e; else log.push(e);
    return e;
  }
  const do_exercicio = (log, nome) => { const ck = chave(nome); return log.filter(e => chave(e.nome) === ck).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0)); };
  const doDia = (log, nome, d) => do_exercicio(log, nome).find(e => e.d === d) || null;
  const ultimo = (log, nome, antesDe) => { const h = do_exercicio(log, nome).filter(e => !antesDe || e.d < antesDe); return h.length ? h[h.length - 1] : null; };

  const e1rm = s => (s.r <= 1 ? s.k : s.k * (1 + s.r / 30)); // Epley; com carga 0 não calcula
  const volume = e => e.sets.reduce((t, s) => t + s.r * s.k, 0);
  const totalReps = e => e.sets.reduce((t, s) => t + s.r, 0);
  const topo = e => e.sets.reduce((m, s) => (s.k > m.k || (s.k === m.k && s.r > m.r) ? s : m), e.sets[0]);
  const maior1rm = e => Math.max(...e.sets.map(e1rm));
  const resumoSets = e => {
    const iguais = e.sets.every(s => s.r === e.sets[0].r && s.k === e.sets[0].k);
    const kg = s => (s.k ? ` · ${String(s.k).replace('.', ',')} kg` : '');
    return iguais ? `${e.sets.length}×${e.sets[0].r}${kg(e.sets[0])}` : e.sets.map(s => `${s.r}${s.k ? '×' + String(s.k).replace('.', ',') : ''}`).join(' / ') + ' (reps×kg)';
  };

  // dupla progressão: bateu o topo da faixa em todas as séries → sobe a carga; senão mantém e busca +1 rep
  function sugestao(log, nome, repsAlvo, antesDe) {
    const u = ultimo(log, nome, antesDe);
    if (!u) return null;
    const faixa = faixaReps(repsAlvo);
    const t = topo(u), kg = String(t.k).replace('.', ',');
    if (!faixa) return { kind: 'manter', kg: t.k, texto: `Última vez: ${resumoSets(u)}. Tente superar o tempo ou a carga com boa técnica.` };
    if (!t.k) {
      const maxR = Math.max(...u.sets.map(s => s.r));
      return { kind: 'manter', kg: 0, texto: `Última vez: ${resumoSets(u)}. ${maxR >= faixa.max ? 'Chegou ao topo: acrescente carga (colete, mochila ou halter) ou uma variação mais difícil.' : `Tente chegar a ${faixa.max} repetições em todas as séries.`}` };
    }
    const todas = u.sets.every(s => s.k >= t.k && s.r >= faixa.max);
    if (todas) {
      const passo = t.k >= 60 ? 5 : t.k >= 20 ? 2.5 : t.k >= 8 ? 2 : 1;
      const novo = r1(t.k + passo);
      return { kind: 'subir', kg: novo, texto: `Última vez: ${resumoSets(u)}. Você completou ${faixa.max} reps em todas as séries: suba para ${String(novo).replace('.', ',')} kg.` };
    }
    const abaixo = u.sets.some(s => s.r < faixa.min);
    if (abaixo) return { kind: 'manter', kg: t.k, texto: `Última vez: ${resumoSets(u)}. Ficou abaixo de ${faixa.min} reps em alguma série: mantenha ${kg} kg até estabilizar na faixa ${faixa.min}-${faixa.max}.` };
    return { kind: 'manter', kg: t.k, texto: `Última vez: ${resumoSets(u)}. Mantenha ${kg} kg e tente +1 repetição por série até chegar a ${faixa.max}.` };
  }

  // evolução de um exercício: pontos por sessão (carga máxima, e1RM, volume) e variação do primeiro ao último registro
  function evolucao(log, nome) {
    const h = do_exercicio(log, nome);
    const pontos = h.map(e => ({ d: e.d, kg: topo(e).k, reps: topo(e).r, e1: maior1rm(e), vol: volume(e), series: e.sets.length, txt: resumoSets(e) }));
    if (!pontos.length) return null;
    const a = pontos[0], b = pontos[pontos.length - 1];
    const usaCarga = pontos.some(p => p.kg > 0);
    const ini = usaCarga ? a.e1 : a.reps, fim = usaCarga ? b.e1 : b.reps;
    const pct = pontos.length > 1 && ini > 0 ? (fim - ini) / ini : null;
    const melhor = pontos.reduce((m, p) => ((usaCarga ? p.e1 : p.reps) > (usaCarga ? m.e1 : m.reps) ? p : m), a);
    return { nome: h[h.length - 1].nome, pontos, sessoes: pontos.length, usaCarga, pct, melhor, atual: b, primeiro: a };
  }
  function resumo(log) {
    const nomes = new Map();
    log.forEach(e => { nomes.set(chave(e.nome), e.nome); });
    const itens = [...nomes.values()].map(n => evolucao(log, n)).filter(Boolean).sort((a, b) => (b.pct ?? -9) - (a.pct ?? -9) || b.sessoes - a.sessoes);
    const dias = new Set(log.map(e => e.d));
    return { itens, treinos: dias.size, exercicios: itens.length, series: log.reduce((t, e) => t + e.sets.length, 0), volume: log.reduce((t, e) => t + volume(e), 0) };
  }
  // PR: a sessão de hoje superou a melhor carga estimada de tudo que veio antes?
  function recorde(log, nome, d) {
    const hoje = doDia(log, nome, d), antes = do_exercicio(log, nome).filter(e => e.d < d);
    if (!hoje || !antes.length) return null;
    const usaCarga = [...antes, hoje].some(e => topo(e).k > 0);
    const v = e => (usaCarga ? maior1rm(e) : Math.max(...e.sets.map(s => s.r)));
    return v(hoje) > Math.max(...antes.map(v)) + 1e-9 ? { de: Math.max(...antes.map(v)), para: v(hoje), usaCarga } : null;
  }
  // semana ISO simples: segunda-feira da data, para agrupar o volume
  function inicioSemana(d) { const [y, m, dd] = d.split('-').map(Number), x = new Date(y, m - 1, dd), w = (x.getDay() + 6) % 7; x.setDate(x.getDate() - w); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; }
  function volumePorSemana(log, n = 8) {
    const m = {};
    log.forEach(e => { const s = inicioSemana(e.d); m[s] = (m[s] || 0) + volume(e); });
    return Object.keys(m).sort().slice(-n).map(s => ({ semana: s, volume: Math.round(m[s]) }));
  }


  /* ---------- descanso entre séries: depende das repetições feitas, da carga e do tipo de exercício ---------- */
  function descanso(reps, kg, { comp = true, iso = false, alvo = 0 } = {}) {
    const r = Math.max(1, Math.round(num(reps) || 10)), k = Math.max(0, num(kg) || 0);
    let s = r <= 3 ? 240 : r <= 5 ? 195 : r <= 8 ? 135 : r <= 12 ? 90 : r <= 20 ? 60 : 40; // série pesada gasta mais o sistema nervoso e o ATP
    if (iso) s -= 15; else if (comp) s += 20;
    if (k >= 100) s += 30; else if (k >= 60) s += 15; else if (k > 0 && k < 5) s -= 10;
    if (alvo && alvo >= 20 && r > 5) s = Math.round((s + alvo) / 2); // o intervalo da ficha entra como referência, sem mandar sozinho
    s = Math.max(30, Math.min(300, arred(s, 5)));
    const min = Math.max(20, arred(s * 0.8, 5)), max = arred(s * 1.25, 5);
    const motivo = r <= 5 ? 'série pesada: o corpo precisa de mais tempo para repetir a força' : r <= 12 ? 'faixa de hipertrofia: recupere o suficiente para manter as repetições' : 'série leve e longa: descanso curto mantém o ritmo sem perder a técnica';
    return { seg: s, min, max, motivo };
  }
  const mmss = s => `${Math.floor(s / 60)}:${String(Math.max(0, Math.round(s % 60))).padStart(2, '0')}`;

  /* ---------- rank: frequência + progressão de carga + constância viram uma nota de 0 a 100 ---------- */
  const NIVEIS = [
    { min: 0, titulo: 'Batata de Sofá', emoji: '🥔', msg: 'Todo mundo começa em algum lugar. O primeiro treino registrado já tira você do sofá.' },
    { min: 12, titulo: 'Frango de Granja', emoji: '🐥', msg: 'Já saiu do ovo! Falta criar casca grossa: apareça mais vezes e anote as cargas.' },
    { min: 28, titulo: 'Frango Assado', emoji: '🍗', msg: 'Começando a ganhar forma. A rotina está pegando: não deixe esfriar.' },
    { min: 42, titulo: 'Rato de Academia', emoji: '🐀', msg: 'Já conhecem você na academia. Agora é transformar presença em carga na barra.' },
    { min: 56, titulo: 'Marombeiro', emoji: '💪', msg: 'Treino sério e constante. A barra está subindo: continue empurrando.' },
    { min: 72, titulo: 'Bicho Solto', emoji: '🦍', msg: 'Ritmo de quem não perde treino e evolui. Falta pouco para virar lenda.' },
    { min: 86, titulo: 'Ogroooo', emoji: '👹', msg: 'AAAGRRR! Frequência alta, carga subindo e constância de ferro. Você é o terror dos anilhas!' },
  ];
  const lim = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  function rank(log, diasTreinados, { metaSemana = 3, hoje } = {}) {
    const hojeIso = hoje || (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })();
    const dt = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
    const dias = [...new Set([...(diasTreinados || []), ...log.map(e => e.d)])].filter(d => d <= hojeIso).sort();
    const diff = (a, b) => Math.round((dt(a) - dt(b)) / 864e5);
    const recentes = dias.filter(d => diff(hojeIso, d) < 28);
    const meta = Math.max(1, Math.min(7, metaSemana));
    const freq = lim(recentes.length / (meta * 4));
    // constância: semanas seguidas (terminando nesta ou na anterior) com pelo menos metade da meta
    const porSemana = {};
    dias.forEach(d => { const w = inicioSemana(d); porSemana[w] = (porSemana[w] || 0) + 1; });
    const need = Math.max(1, Math.ceil(meta / 2));
    const iso = x => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
    const voltaSemana = ws => { const x = dt(ws); x.setDate(x.getDate() - 7); return iso(x); };
    let sequencia = 0, w = inicioSemana(hojeIso);
    if ((porSemana[w] || 0) < need) w = voltaSemana(w); // a semana atual ainda pode fechar a meta
    while (sequencia < 52 && (porSemana[w] || 0) >= need) { sequencia++; w = voltaSemana(w); }
    const constancia = lim(sequencia / 6);
    const res = resumo(log);
    const comEvolucao = res.itens.filter(i => i.pct !== null);
    const mediaPct = comEvolucao.length ? comEvolucao.reduce((t, i) => t + lim(i.pct, -0.2, 0.4), 0) / comEvolucao.length : null;
    const progressao = mediaPct === null ? null : lim(mediaPct / 0.2);
    const recordes = res.itens.filter(i => i.sessoes > 1 && i.pontos.length > 1 && diff(hojeIso, i.melhor.d) <= 14 && i.melhor.d === i.atual.d && (i.usaCarga ? i.atual.e1 > i.pontos[0].e1 : true)).length;
    if (dias.length < 3) return { pronto: false, faltam: 3 - dias.length, nivel: NIVEIS[0], idx: 0, nota: 0, msg: 'Registre pelo menos 3 treinos para eu calcular seu rank.', partes: [], dicas: [], sequencia, treinos28: recentes.length, meta, recordes };
    const pesos = progressao === null ? { f: 0.6, c: 0.4, p: 0 } : { f: 0.38, c: 0.22, p: 0.4 };
    const nota = Math.round(100 * (freq * pesos.f + constancia * pesos.c + (progressao || 0) * pesos.p) + Math.min(4, recordes * 2));
    let idx = NIVEIS.reduce((m, n, i) => (nota >= n.min ? i : m), 0);
    if (idx === NIVEIS.length - 1 && !(freq >= 0.8 && (progressao || 0) >= 0.6)) idx--; // Ogroooo exige frequência e progressão altas
    if (progressao === null) idx = Math.min(idx, 4);
    const proximo = NIVEIS[idx + 1] || null;
    const partes = [
      { id: 'freq', nome: 'Frequência', valor: freq, txt: `${recentes.length} treino${recentes.length === 1 ? '' : 's'} em 4 semanas (meta ${meta * 4})` },
      { id: 'prog', nome: 'Progressão de carga', valor: progressao, txt: mediaPct === null ? 'registre o mesmo exercício em 2 treinos' : `${mediaPct >= 0 ? '+' : ''}${Math.round(mediaPct * 100)}% de força média` },
      { id: 'const', nome: 'Constância', valor: constancia, txt: sequencia ? `${sequencia} semana${sequencia === 1 ? '' : 's'} seguida${sequencia === 1 ? '' : 's'}` : 'nenhuma semana seguida ainda' },
    ];
    const dicas = [];
    const fraco = partes.filter(p => p.valor !== null).sort((a, b) => a.valor - b.valor)[0];
    if (fraco && fraco.valor < 0.8) dicas.push({ freq: 'Foque na frequência: um treino a mais por semana já muda bastante a sua nota.', const: 'Foque na constância: não passe uma semana inteira sem treinar.', prog: 'Foque na carga: quando bater o topo das repetições, suba o peso na próxima vez.' }[fraco.id]);
    if (progressao === null) dicas.push('Anote as cargas dos mesmos exercícios em pelo menos 2 treinos para liberar a nota de progressão.');
    return { pronto: true, nota, idx, nivel: NIVEIS[idx], proximo, faltam: proximo ? Math.max(1, proximo.min - nota) : 0, msg: NIVEIS[idx].msg, partes, dicas, sequencia, treinos28: recentes.length, meta, recordes };
  }

  const api = { descanso, mmss, rank, NIVEIS, chave, faixaReps, limparSets, salvar, historico: do_exercicio, doDia, ultimo, e1rm, volume, totalReps, topo, resumoSets, sugestao, evolucao, resumo, recorde, volumePorSemana, inicioSemana };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Progresso = api;
})(typeof self !== 'undefined' ? self : this);
