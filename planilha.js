'use strict';
/*
 * Planilha de treino: lê o treino de uma planilha (tabela com cabeçalho, uma coluna por dia ou blocos por dia),
 * gera a planilha modelo e exporta a semana. O .xlsx é lido e escrito direto do ZIP, sem bibliotecas.
 * Tudo roda no aparelho.
 */
(function (root) {
  const sa = s => String(s ?? '').replace(/ª/g, 'a').replace(/º/g, 'o').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const DIAS_CURTOS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const DIAS_LONGOS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const SECOES = { aquecimento: 'Aquecimento', superior: 'Parte superior', inferior: 'Parte inferior', core: 'Core', cardio: 'Cardio' };
  const ORDEM_SEMANA = [1, 2, 3, 4, 5, 6, 0];
  const CABECALHO = ['Dia', 'Treino', 'Horário', 'Seção', 'Exercício', 'Séries', 'Repetições', 'Carga (kg)', 'Intervalo (s)', 'Equipamento', 'Observações'];
  const coach = () => root.Coach || (typeof globalThis !== 'undefined' ? globalThis.Coach : null) || null;

  /* ================= dias da semana ================= */
  const TOK_DIA = [['domingo', 0], ['dom', 0], ['segunda', 1], ['seg', 1], ['2a', 1], ['terca', 2], ['ter', 2], ['3a', 2], ['quarta', 3], ['qua', 3], ['4a', 3], ['quinta', 4], ['qui', 4], ['5a', 4], ['sexta', 5], ['sex', 5], ['6a', 5], ['sabado', 6], ['sab', 6]];
  const RE_TOK_DIA = new RegExp('\\b(' + TOK_DIA.map(t => t[0]).join('|') + ')\\b', 'g');
  const diaDoToken = tok => TOK_DIA.find(t => t[0] === tok)[1];
  const ordenaDias = ds => [...new Set(ds)].sort((a, b) => ORDEM_SEMANA.indexOf(a) - ORDEM_SEMANA.indexOf(b));

  // "Segunda", "seg", "2ª feira", "Seg/Qua/Sex", "Seg e Qui", "Segunda a Sexta", "todos os dias"
  function diasDeTexto(txt) {
    const s = sa(txt).replace(/\bfeiras?\b/g, ' ');
    if (/\b(todos os dias|todo dia|diario|diaria)\b/.test(s)) return ORDEM_SEMANA.slice();
    const ach = [...s.matchAll(RE_TOK_DIA)].map(m => ({ d: diaDoToken(m[1]), i: m.index, f: m.index + m[0].length }));
    if (!ach.length) return [];
    if (ach.length === 2 && /^\s*(a|ate|ao|-|–|—)\s*$/.test(s.slice(ach[0].f, ach[1].i))) {
      const out = [];
      for (let d = ach[0].d; out.length <= 7; d = (d + 1) % 7) { out.push(d); if (d === ach[1].d) break; }
      return ordenaDias(out);
    }
    return ordenaDias(ach.map(a => a.d));
  }
  const soDias = p => sa(p).replace(/\bfeiras?\b/g, '').replace(RE_TOK_DIA, '').replace(/[\s,;\/&+\-–—]|\be\b|\ba\b|\bate\b|\bao\b/g, '') === '';
  // tira os nomes dos dias de um título ("Segunda - Peito e tríceps" -> "Peito e tríceps")
  function tituloSemDias(txt) {
    const t = String(txt || '').replace(/\(([^)]*)\)/g, (m, dentro) => (diasDeTexto(dentro).length && soDias(dentro) ? ' ' : m));
    return t.split(/\s*[—–|·:]\s*|\s+-\s+/).map(p => p.trim()).filter(p => p && !(diasDeTexto(p).length && soDias(p))).join(' · ');
  }

  /* ================= campos do exercício ================= */
  const MESES = { jan: 1, fev: 2, mar: 3, abr: 4, mai: 5, jun: 6, jul: 7, ago: 8, set: 9, out: 10, nov: 11, dez: 12 };
  function normReps(r) {
    if (r === null || r === undefined) return '';
    if (typeof r === 'number') return String(r);
    let s = String(r).trim();
    if (!s) return '';
    let m;
    // o Excel transforma "8-10" em data (8 de outubro): devolve como estava escrito
    if ((m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s))) return `${+m[3]}-${+m[2]}`;
    if ((m = /^(\d{1,2})[-\/ ]?(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-z]*\.?$/i.exec(sa(s)))) return `${+m[1]}-${MESES[m[2]]}`;
    if (/falha/i.test(sa(s))) return 'até a falha';
    s = s.replace(/\s*[–—]\s*/g, '-').replace(/\s+(?:a|à|ate|até)\s+(?=\d)/gi, '-');
    s = s.replace(/\s*(?:reps?|repeti[cç][oõ]es)\b\.?/gi, '').trim();
    s = s.replace(/^(\d+(?:-\d+)?)\s*(?:s|seg|segundos?)$/i, '$1 s').replace(/^(\d+(?:-\d+)?)\s*(?:min|minutos?)$/i, '$1 min');
    return s.replace(/\s+/g, ' ');
  }
  function parseCarga(x) {
    if (x === null || x === undefined || x === '') return '';
    if (typeof x === 'number') return x > 0 ? String(x) : '';
    const m = /^(\d+(?:\.\d+)?)(?:\s*(?:-|–|a)\s*(\d+(?:\.\d+)?))?\s*(?:kg|k)?$/i.exec(String(x).trim().replace(',', '.'));
    return m ? (m[2] ? `${m[1]}-${m[2]}` : m[1]) : '';
  }
  function parseIntervalo(x) {
    if (x === null || x === undefined || x === '') return '';
    if (typeof x === 'number') return String(x <= 5 ? Math.round(x * 60) : Math.round(x));
    const s = sa(x).trim();
    let m;
    if ((m = /^(\d{1,2}):(\d{2})$/.exec(s))) return String(+m[1] * 60 + +m[2]);
    if ((m = /^(\d+(?:[.,]\d+)?)\s*(?:min|minutos?|m)(?:\s*(\d+)\s*(?:s|seg)?)?$/.exec(s))) return String(Math.round(parseFloat(m[1].replace(',', '.')) * 60 + (m[2] ? +m[2] : 0)));
    if ((m = /^(\d+(?:[.,]\d+)?)\s*(?:s|seg|segundos?)?$/.exec(s))) { const n = parseFloat(m[1].replace(',', '.')); return String(Math.round(/\D/.test(s) || n > 5 ? n : n * 60)); }
    return '';
  }
  const parseSeries = x => {
    if (x === null || x === undefined || x === '') return '';
    if (typeof x === 'number') return x > 0 ? String(x) : '';
    const m = /^(\d{1,2})(?:\s*(?:x|×|s[eé]ries?))?$/i.exec(String(x).trim());
    return m ? m[1] : '';
  };
  // "3x12", "4 x 8-10", "3 séries de 12"
  function parseSxR(txt) {
    const m = /^(\d{1,2})\s*(?:[x×]|s[eé]ries?\s*(?:de|x|×)?)\s*(.+)$/i.exec(String(txt ?? '').trim());
    return m ? { series: m[1], reps: normReps(m[2]) } : null;
  }
  // "Supino reto 4x10 40kg descanso 60s" -> nome + séries + reps + carga + intervalo
  function parseExercicio(texto) {
    let t = String(texto ?? '').trim();
    const r = { nome: '', series: '', reps: '', carga: '', intervalo: '' };
    t = t.replace(/(?:descanso|intervalo|pausa)\s*:?\s*(\d+(?:[.,:]\d+)?(?:\s*(?:s|seg|segundos?|min|minutos?|m)\b)?)/i, (m, v) => { r.intervalo = parseIntervalo(v); return ' '; });
    t = t.replace(/(\d{1,2})\s*(?:[x×]|s[eé]ries?\s*(?:de|x|×)?)\s*(?:até|ate)?\s*(?:a\s+)?falha/i, (m, s) => { r.series = s; r.reps = 'até a falha'; return ' '; });
    // faixa de repetições: "8-10" (colado) ou "8 a 10"; hífen com espaços ("12 - 22,5 kg") separa campos, não é faixa
    t = t.replace(/(\d{1,2})\s*(?:[x×]|s[eé]ries?\s*(?:de|x|×)?)\s*(\d{1,3}(?:(?:-|–|—)\d{1,3}|\s+(?:a|à|ate|até)\s+\d{1,3})?(?![.,]\d)(?:\s*(?:s|seg|min)\b)?)/i, (m, s, rp) => { r.series = s; r.reps = normReps(rp); return ' '; });
    t = t.replace(/(\d+(?:[.,]\d+)?)\s*kg\b/i, (m, c) => { r.carga = c.replace(',', '.'); return ' '; });
    t = t.replace(/(\d{1,3})\s*(?:min|minutos?)\b/i, (m, n) => { if (!r.reps) r.reps = `${n} min`; return ' '; });
    r.nome = t.replace(/[|;]+/g, ' ').replace(/\(\s*\)/g, ' ').replace(/\s{2,}/g, ' ').replace(/^[\s\-–—:•*·.,]+|[\s\-–—:•*·.,(]+$/g, '').trim();
    return r;
  }
  function secaoDeTexto(txt) {
    const s = sa(txt);
    if (!s.trim()) return '';
    if (/aquec|warm|mobilidade/.test(s)) return 'aquecimento';
    if (/cardio|aerobic|volta a calma|alongamento/.test(s)) return 'cardio';
    if (/\bcore\b|abdom/.test(s)) return 'core';
    if (/inferior|\blower\b|perna|quadriceps|posterior|gluteo|panturrilha/.test(s)) return 'inferior';
    if (/superior|\bupper\b|peito|costas|ombro|braco|biceps|triceps|empurr|puxar/.test(s)) return 'superior';
    return '';
  }
  const ROTULO_SECAO = /^(aquecimento|parte superior|parte inferior|superior|inferior|core|cardio|mobilidade|alongamento)$/;

  function detalhe(it) {
    const p = [];
    const temLetra = v => /[a-zà-ú]/i.test(String(v));
    if (it.series && it.reps) p.push(`${it.series} séries × ${it.reps}${temLetra(it.reps) ? '' : ' reps'}`);
    else if (it.series) p.push(`${it.series} séries`);
    else if (it.reps) p.push(temLetra(it.reps) ? it.reps : `${it.reps} reps`);
    if (it.intervalo) p.push(`intervalo ${it.intervalo} s`);
    if (!p.length && it.obs) return String(it.obs).length > 70 ? String(it.obs).slice(0, 67) + '…' : it.obs;
    return p.join(' · ') || 'sem detalhes';
  }
  // completa com o que o app já sabe (equipamento, como fazer, área do corpo) e calcula o resumo
  function completar(it) {
    const C = coach();
    const rec = C && C.reconhecer ? C.reconhecer(it.nome) : null;
    const out = { nome: String(it.nome).trim(), series: it.series || '', reps: it.reps || '', carga: it.carga || '', intervalo: it.intervalo || '', equip: it.equip || '', obs: it.obs || '', dica: '', secao: it.secao || '', reconhecido: false };
    if (rec) {
      if (!rec.parcial) { out.reconhecido = true; if (!out.equip) out.equip = rec.eqp || ''; out.dica = rec.dica || ''; }
      if (!out.secao) out.secao = rec.area;
    }
    if (!out.secao) out.secao = C && C.areaDoNome ? C.areaDoNome(out.nome) : 'superior';
    out.sc = out.secao === 'aquecimento' || out.secao === 'cardio';
    out.det = detalhe(out);
    return out;
  }

  /* ================= leitura ================= */
  const HDR = [
    ['sxr', /^(series ?x ?(reps|repeticoes)|series e (reps|repeticoes)|sxr|s ?x ?r)$/],
    ['dia', /^(dia|dias|dia da semana|semana)$/],
    ['hora', /^(horario|hora|inicio)$/],
    ['treino', /^(treino|ficha|nome do treino|divisao|foco|grupo muscular|grupamento|musculos?)$/],
    ['secao', /^(secao|parte|bloco|etapa|fase)$/],
    ['nome', /^(exercicios?|movimentos?|atividades?|nome|nome do exercicio|exercicio\/movimento|descricao)$/],
    ['series', /^(series|serie|sets|numero de series|qtd series)$/],
    ['reps', /^(repeticoes|repeticao|reps|rep|repeticoes\/tempo)$/],
    ['carga', /^(carga|peso|kg|carga atual)$/],
    ['inter', /^(intervalo|descanso|pausa|rest|tempo de descanso)$/],
    ['equip', /^(equipamento|equipamentos|aparelho|maquina|material)$/],
    ['obs', /^(observacao|observacoes|obs|dica|dicas|nota|notas|como fazer|execucao|comentario|comentarios)$/],
  ];
  const normHdr = c => sa(c).replace(/\(.*?\)/g, '').replace(/[.:]/g, '').replace(/\s+/g, ' ').trim();
  function acharCabecalho(rows) {
    for (let i = 0; i < Math.min(rows.length, 30); i++) {
      const col = {};
      rows[i].forEach((c, j) => {
        if (typeof c !== 'string') return;
        const h = normHdr(c);
        if (!h) return;
        const f = HDR.find(([k, re]) => col[k] === undefined && re.test(h));
        if (f) col[f[0]] = j;
      });
      if (col.nome !== undefined && Object.keys(col).length >= 2) return { linha: i, col };
    }
    return null;
  }
  const texto = v => (v === null || v === undefined ? '' : String(v).trim());

  function lerTabela(rows, cab) {
    const { col } = cab;
    const grupos = [];
    let g = null, secaoAtual = '';
    const novo = (dias, titulo, hora) => { g = { dias, titulo, hora: hora || '', itens: [] }; grupos.push(g); secaoAtual = ''; };
    for (const r of rows.slice(cab.linha + 1)) {
      const get = k => (col[k] === undefined ? '' : r[col[k]]);
      const nome = texto(get('nome'));
      const diaTxt = texto(get('dia')), treinoTxt = texto(get('treino')), horaTxt = texto(get('hora'));
      // novo bloco: o dia mudou (ou o nome do treino mudou no mesmo dia). Célula vazia = continua o bloco anterior (células mescladas)
      if (diaTxt) {
        const dias = diasDeTexto(diaTxt);
        const mesmo = g && g.dias.join() === dias.join() && (dias.length || g.rotulo === diaTxt);
        if (!mesmo) { novo(dias, treinoTxt || (dias.length ? '' : tituloSemDias(diaTxt) || diaTxt), horaTxt); g.rotulo = diaTxt; }
        else if (treinoTxt && treinoTxt !== g.titulo && g.itens.length) novo(dias, treinoTxt, horaTxt);
        else if (treinoTxt && !g.titulo) g.titulo = treinoTxt;
      } else if (treinoTxt && (!g || treinoTxt !== g.titulo)) {
        if (g && g.itens.length) novo(g.dias, treinoTxt, horaTxt); else if (g) g.titulo = treinoTxt; else novo([], treinoTxt, horaTxt);
      }
      if (g && horaTxt && !g.hora) g.hora = horaTxt;
      if (!nome) continue;
      const secTxt = texto(get('secao'));
      const sx = secaoDeTexto(secTxt);
      if (sx) secaoAtual = sx;
      const semDados = !texto(get('series')) && !texto(get('reps')) && !texto(get('sxr')) && !texto(get('carga')) && !texto(get('equip')) && !texto(get('obs'));
      if (semDados && ROTULO_SECAO.test(sa(nome).trim())) { secaoAtual = secaoDeTexto(nome); continue; }
      if (/^(descanso|folga|off)$/.test(sa(nome).trim())) continue;
      let e = { nome, series: '', reps: '', carga: '', intervalo: '', equip: texto(get('equip')), obs: texto(get('obs')), secao: secaoAtual };
      const sxr = parseSxR(texto(get('sxr')));
      if (sxr) { e.series = sxr.series; e.reps = sxr.reps; }
      else {
        const serieCelula = texto(get('series'));
        const junto = parseSxR(serieCelula);
        if (junto) { e.series = junto.series; e.reps = junto.reps; } else e.series = parseSeries(get('series'));
        if (!e.reps) e.reps = normReps(get('reps'));
      }
      e.carga = parseCarga(get('carga'));
      e.intervalo = parseIntervalo(get('inter'));
      if (!e.series && !e.reps && !e.carga) { const p = parseExercicio(nome); if (p.nome) e = { ...e, nome: p.nome, series: p.series, reps: p.reps, carga: p.carga, intervalo: e.intervalo || p.intervalo }; }
      if (!g) novo([], '', '');
      g.itens.push(e);
    }
    return grupos;
  }

  // uma coluna por dia da semana, com os exercícios nas células de baixo
  function acharGrade(rows) {
    for (let i = 0; i < Math.min(rows.length, 15); i++) {
      const cols = [];
      rows[i].forEach((c, j) => { if (typeof c === 'string' && c.trim() && c.trim().length <= 28) { const d = diasDeTexto(c); if (d.length) cols.push({ j, dias: d, rotulo: c.trim() }); } });
      if (cols.length >= 2) return { linha: i, cols };
    }
    return null;
  }
  function lerGrade(rows, gr) {
    const grupos = gr.cols.map(c => ({ dias: c.dias, titulo: tituloSemDias(c.rotulo), hora: '', itens: [] }));
    for (const r of rows.slice(gr.linha + 1)) {
      gr.cols.forEach((c, k) => {
        const v = texto(r[c.j]);
        if (!v) return;
        const e = parseExercicio(v);
        if (!e.nome || /^(descanso|folga|off|-)$/i.test(sa(e.nome))) return;
        grupos[k].itens.push({ ...e, equip: '', obs: '', secao: '' });
      });
    }
    return grupos.filter(g => g.itens.length);
  }

  // blocos de texto: uma linha de título ("SEGUNDA - Peito") e os exercícios logo abaixo
  function lerBlocos(rows) {
    const grupos = [];
    let g = null, secao = '';
    const novo = (dias, titulo) => { g = { dias, titulo, hora: '', itens: [] }; grupos.push(g); secao = ''; };
    for (const r of rows) {
      const cel = r.map(c => (typeof c === 'number' ? c : texto(c)));
      const cheias = cel.filter(c => c !== '');
      if (!cheias.length) continue;
      if (cheias.length === 1 && typeof cheias[0] === 'string') {
        const u = cheias[0], dias = diasDeTexto(u), p = parseExercicio(u), palavras = u.split(/\s+/).length;
        const curta = u.length <= 60 && palavras <= 8;
        if (curta && (dias.length || /^(treino|ficha|dia)\b/.test(sa(u))) && !(p.series && p.reps && !dias.length)) { novo(dias, tituloSemDias(u) || (dias.length ? '' : u)); continue; }
        if (ROTULO_SECAO.test(sa(u).trim())) { secao = secaoDeTexto(u); continue; }
        // frase solta ou título antes do primeiro treino não é exercício
        if (palavras > 7 || (!g && !(p.series || p.reps || p.carga))) continue;
      }
      const iNome = cel.findIndex(c => typeof c === 'string' && c !== '' && !/^\d+([.,]\d+)?\s*(kg|s|seg|min)?$/i.test(c) && !parseSxR(c));
      if (iNome < 0) continue;
      const e = { ...parseExercicio(cel[iNome]), equip: '', obs: '', secao };
      if (!e.nome || /^(descanso|folga|off)$/.test(sa(e.nome))) continue;
      const nums = [], extras = [];
      for (const c of cel.slice(iNome + 1)) {
        if (c === '') continue;
        const s = typeof c === 'number' ? c : String(c);
        const sx = typeof s === 'string' ? parseSxR(s) : null;
        if (sx && !e.series) { e.series = sx.series; e.reps = sx.reps; continue; }
        if (typeof s === 'string' && /kg/i.test(s) && !e.carga) { e.carga = parseCarga(s); continue; }
        if (typeof s === 'string' && /^\d+\s*(s|seg|min)\b/i.test(s) && !e.intervalo && e.reps) { e.intervalo = parseIntervalo(s); continue; }
        if (typeof s === 'number' || /^\d+([.,]\d+)?$/.test(s)) nums.push(typeof s === 'number' ? s : parseFloat(s.replace(',', '.')));
        else extras.push(s);
      }
      if (!e.series && nums.length) {
        const n = nums.slice();
        if (n[0] <= 12) e.series = String(n.shift());
        if (n.length) e.reps = e.reps || String(n.shift());
        if (n.length) e.carga = e.carga || parseCarga(n.shift());
        if (n.length) e.intervalo = e.intervalo || parseIntervalo(n.shift());
      } else {
        if (nums.length && !e.carga) e.carga = parseCarga(nums.shift());
        if (nums.length && !e.intervalo) e.intervalo = parseIntervalo(nums.shift());
      }
      e.obs = extras.join(' · ');
      if (!g) novo([], '');
      g.itens.push(e);
    }
    return grupos;
  }

  // "PEITO E TRÍCEPS" -> "Peito e tríceps"; "TREINO A" -> "Treino A"
  const bonito = s => (/[A-ZÀ-Ú]{3}/.test(s) && s === s.toUpperCase() ? (s.charAt(0) + s.slice(1).toLowerCase()).replace(/\s([a-z])$/, (m, c) => ' ' + c.toUpperCase()) : s);

  // lê as linhas de uma planilha e devolve os treinos agrupados por dia
  const CAMPOS = { dia: 'Dia', treino: 'Treino', hora: 'Horário', secao: 'Seção', nome: 'Exercício', series: 'Séries', reps: 'Repetições', sxr: 'Séries × reps (juntos)', carga: 'Carga (kg)', inter: 'Intervalo', equip: 'Equipamento', obs: 'Observações' };
  const linhasUteis = rows => (rows || []).map(r => (Array.isArray(r) ? r : [r])).filter(r => r.some(c => c !== '' && c !== null && c !== undefined)).slice(0, 5000);
  // sugestão de colunas para a tela de ajuste manual: o que o cabeçalho reconhecido indica (ou vazio)
  function sugerirMapa(rows) {
    rows = linhasUteis(rows);
    const cab = acharCabecalho(rows);
    return cab ? { linha: cab.linha, col: cab.col } : { linha: 0, col: {} };
  }
  // opts.mapa = { linha: índice da linha de cabeçalho (-1 = não tem), col: { campo: índice da coluna } }: leitura escolhida pela pessoa
  function lerTreino(rows, opts = {}) {
    rows = linhasUteis(rows);
    let grupos = [], modo = '';
    const mapa = opts.mapa && opts.mapa.col && opts.mapa.col.nome !== undefined ? { linha: opts.mapa.linha, col: opts.mapa.col } : null;
    const cab = mapa || acharCabecalho(rows);
    if (cab) { grupos = lerTabela(rows, cab); modo = mapa ? 'manual' : 'tabela'; }
    // com cabeçalho reconhecido a planilha é uma tabela: se está vazia, está vazia (não tenta os outros formatos)
    if (!cab) { const gr = acharGrade(rows); if (gr) { grupos = lerGrade(rows, gr); modo = 'colunas'; } }
    if (!cab && !grupos.some(g => g.itens.length)) { grupos = lerBlocos(rows); modo = 'blocos'; }
    grupos = grupos.filter(g => g.itens.length).map(g => ({ ...g, rotulo: undefined, titulo: bonito(g.titulo || ''), itens: g.itens.filter(i => i.nome).map(i => completar({ ...i, nome: bonito(i.nome) })) }));
    const total = grupos.reduce((s, g) => s + g.itens.length, 0);
    const avisos = [];
    if (!total) avisos.push(mapa ? 'Com essas colunas não saiu nenhum exercício. Confira qual coluna tem o nome do exercício.' : 'Não encontrei exercícios nessa planilha. Use o modelo (botão acima), cole uma tabela com as colunas Dia e Exercício ou indique as colunas manualmente.');
    if (grupos.some(g => !g.dias.length)) avisos.push('Alguns treinos ficaram sem dia da semana. Escolha os dias de cada um abaixo antes de importar.');
    return { modo, grupos, total, avisos };
  }

  /* ================= aplicar na semana ================= */
  function estimarMin(itens) {
    let t = 0;
    for (const e of itens) {
      if (e.sc) { const m = /(\d{1,3})\s*min/.exec(`${e.reps} ${e.det} ${e.obs}`); t += m ? +m[1] : 5; continue; }
      t += ((+e.series || 3) * (45 + (+e.intervalo || 60))) / 60 + 1;
    }
    return Math.max(15, Math.round(t / 5) * 5);
  }
  // opts.id: gerador de ids. Só entram os exercícios marcados e os treinos que têm dia.
  function montarSemana(grupos, opts) {
    const dias = {}, titulos = {}, horas = {};
    for (const g of grupos) {
      const its = g.itens.filter(i => i.inc !== false);
      if (!its.length) continue;
      for (const d of g.dias) {
        (dias[d] = dias[d] || []).push(...its.map(i => ({ id: opts.id(), nome: i.nome, series: i.series, reps: i.reps, carga: i.carga, intervalo: i.intervalo, det: i.det, equip: i.equip, dica: i.dica, obs: i.obs, ajuste: '', secao: i.secao, sc: !!i.sc })));
        if (g.titulo) (titulos[d] = titulos[d] || []).push(g.titulo);
        if (g.hora && !horas[d]) horas[d] = g.hora;
      }
    }
    const info = {};
    Object.keys(dias).forEach(d => { info[d] = { titulo: (titulos[d] || []).join(' + '), hora: horas[d] || '', min: estimarMin(dias[d]) }; });
    return { dias, info };
  }

  /* ================= modelo e exportação ================= */
  const num = v => (v === '' || v === null || v === undefined ? '' : isNaN(Number(v)) ? String(v) : Number(v));
  function modeloRows() {
    const d = (dia, treino, hora) => (i, sec, nome, s, r, c, iv, eq, obs) => [dia, i === 0 ? treino : '', i === 0 ? hora : '', sec, nome, num(s), r, num(c), num(iv), eq, obs];
    const seg = d('Segunda', 'Treino A · Peito e tríceps', '18:00'), qua = d('Quarta', 'Treino B · Costas e bíceps', '18:00'), sex = d('Sexta', 'Treino C · Pernas e glúteos', '18:00');
    const A = [
      ['Aquecimento', 'Aquecimento geral', '', '', '', '', 'Bike ou esteira', '5 minutos leves até aquecer'],
      ['Parte superior', 'Supino reto com barra', 4, '8-10', 40, 90, 'Barra e banco reto', 'Desça até a linha do mamilo, sem tirar o quadril do banco'],
      ['Parte superior', 'Supino inclinado com halteres', 3, '10-12', 14, 60, 'Halteres e banco inclinado', ''],
      ['Parte superior', 'Tríceps na polia (corda)', 3, '10-12', 25, 60, 'Polia alta com corda', 'Cotovelos colados ao corpo'],
      ['Core', 'Prancha', 3, '30-45 s', '', 45, 'Peso do corpo', ''],
      ['Cardio', 'Esteira', '', '15 min', '', '', 'Esteira', 'Ritmo leve para soltar as pernas'],
    ].map((l, i) => seg(i, ...l));
    const B = [
      ['Aquecimento', 'Aquecimento geral', '', '', '', '', 'Bike ou esteira', '5 minutos leves'],
      ['Parte superior', 'Puxada na frente (polia alta)', 4, '8-10', 45, 90, 'Polia alta com barra', ''],
      ['Parte superior', 'Remada baixa na polia', 3, '10-12', 40, 60, 'Polia baixa com triângulo', ''],
      ['Parte superior', 'Rosca direta', 3, '10-12', 20, 60, 'Barra reta ou W', ''],
      ['Core', 'Dead bug', 3, '10-12', '', 45, 'Peso do corpo', ''],
    ].map((l, i) => qua(i, ...l));
    const C = [
      ['Aquecimento', 'Mobilidade de quadril e tornozelo', 2, '10', '', '', 'Peso do corpo', 'Agachamento sem carga e ponte de glúteo'],
      ['Parte inferior', 'Agachamento livre com barra', 4, '8-10', 60, 120, 'Barra e rack', ''],
      ['Parte inferior', 'Leg press 45°', 3, '10-12', 120, 90, 'Leg press', ''],
      ['Parte inferior', 'Elevação pélvica (hip thrust)', 3, '10-12', 40, 60, 'Banco e barra', ''],
      ['Parte inferior', 'Elevação de panturrilha em pé', 3, '12-15', 30, 45, 'Degrau ou máquina', ''],
      ['Core', 'Prancha lateral (cada lado)', 3, '30-45 s', '', 45, 'Peso do corpo', ''],
    ].map((l, i) => sex(i, ...l));
    return [CABECALHO.slice(), ...A, ...B, ...C];
  }
  const COMO_PREENCHER = [
    'Como preencher a planilha de treino',
    '',
    'Uma linha = um exercício. Só duas colunas são obrigatórias: Dia e Exercício. O resto ajuda, mas pode ficar em branco.',
    'Dia: Segunda, Terça, Quarta... Para repetir o mesmo treino em vários dias, escreva Seg/Qua/Sex ou "Segunda a sexta".',
    'Treino e Horário: só precisam estar na primeira linha de cada dia (o nome do treino e a hora, como 18:00).',
    'Seção: Aquecimento, Parte superior, Parte inferior, Core ou Cardio. Se deixar em branco, eu descubro pelo nome do exercício.',
    'Séries e Repetições: use números (4) e faixas escritas como 8-10, 12, 30 s, 15 min ou "até a falha".',
    'Carga (kg) e Intervalo (s): só o número (40 e 90). Intervalo em segundos.',
    'Equipamento e Observações: livres. Se o exercício é um dos que eu conheço (Supino reto, Agachamento livre...), preencho o "como fazer" e o equipamento sozinho.',
    '',
    'Pode apagar as linhas de exemplo e colocar o seu treino.',
    'No app: Treino > Planilha > Escolher planilha. Antes de importar, você confere tudo e pode ajustar dias e seções.',
    'Também leio planilhas em outros formatos: tabela com cabeçalho, uma coluna por dia da semana, ou blocos de texto por dia.',
  ];
  function modeloPlanilhas() {
    return [
      {
        nome: 'Treino', rows: modeloRows(), cabecalho: true,
        larguras: [13, 28, 10, 17, 34, 8, 13, 12, 14, 28, 46],
        colEstilo: { 6: 4 }, // Repetições como texto, para o Excel não transformar "8-10" em data
        validacoes: [{ ref: 'A2:A300', lista: DIAS_LONGOS.slice(1).concat(DIAS_LONGOS[0]).join(',') }, { ref: 'D2:D300', lista: Object.values(SECOES).join(',') }],
      },
      { nome: 'Como preencher', rows: COMO_PREENCHER.map(t => [t]), larguras: [120], estiloPadrao: 3, estilos: { 0: 2 } },
    ];
  }
  const intervaloDe = det => { const m = /intervalo\s+(\d+)/.exec(String(det || '')); return m ? m[1] : ''; };
  // a semana do app no mesmo formato da planilha modelo (dá para editar no Excel e importar de volta)
  function semanaRows(treino) {
    const rows = [CABECALHO.slice()];
    for (const dow of ORDEM_SEMANA) {
      const lista = (treino.dias || {})[dow] || [];
      if (!lista.length) continue;
      const info = (treino.info || {})[dow] || {};
      lista.forEach((e, i) => rows.push([
        DIAS_LONGOS[dow], i === 0 ? info.titulo || '' : '', i === 0 ? info.hora || '' : '', SECOES[e.secao] || '', e.nome,
        num(e.series), e.reps || '', num(e.carga), num(e.intervalo !== undefined && e.intervalo !== '' ? e.intervalo : intervaloDe(e.det)),
        e.equip || '', e.obs || (e.sc ? String(e.det || '').replace(/ /g, ' ') : ''),
      ]));
    }
    return rows;
  }

  /* ---------- CSV ---------- */
  function csvTexto(rows, delim = ';') {
    const q = v => { const s = String(v ?? ''); return s.includes(delim) || /["\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    return rows.map(r => r.map(q).join(delim)).join('\r\n') + '\r\n';
  }

  /* ---------- XLSX (ZIP sem compressão + XML) ---------- */
  const tabCrc = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc32 = b => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = tabCrc[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  function zipStore(arquivos) {
    const enc = new TextEncoder();
    const partes = [], centrais = [];
    let off = 0;
    const DATA = ((2026 - 1980) << 9) | (12 << 5) | 9;
    for (const a of arquivos) {
      const nome = enc.encode(a.nome), dados = typeof a.dados === 'string' ? enc.encode(a.dados) : a.dados, crc = crc32(dados);
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(12, DATA, true);
      lh.setUint32(14, crc, true); lh.setUint32(18, dados.length, true); lh.setUint32(22, dados.length, true); lh.setUint16(26, nome.length, true);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(14, DATA, true);
      ch.setUint32(16, crc, true); ch.setUint32(20, dados.length, true); ch.setUint32(24, dados.length, true); ch.setUint16(28, nome.length, true); ch.setUint32(42, off, true);
      partes.push(new Uint8Array(lh.buffer), nome, dados);
      centrais.push(new Uint8Array(ch.buffer), nome);
      off += 30 + nome.length + dados.length;
    }
    const tamCd = centrais.reduce((s, p) => s + p.length, 0);
    const eocd = new DataView(new ArrayBuffer(22));
    eocd.setUint32(0, 0x06054b50, true); eocd.setUint16(8, arquivos.length, true); eocd.setUint16(10, arquivos.length, true); eocd.setUint32(12, tamCd, true); eocd.setUint32(16, off, true);
    const todos = [...partes, ...centrais, new Uint8Array(eocd.buffer)];
    const out = new Uint8Array(todos.reduce((s, p) => s + p.length, 0));
    let o = 0;
    for (const p of todos) { out.set(p, o); o += p.length; }
    return out;
  }
  const xml = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const colLetra = i => { let s = ''; for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s; return s; };
  const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
  const NS_R = 'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  const CAB_XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const STYLES = `${CAB_XML}<styleSheet ${NS}><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="14"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF4F46E5"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

  function folhaXml(sh, primeira) {
    const linhas = sh.rows.map((r, i) => {
      const celulas = r.map((v, j) => {
        if (v === '' || v === null || v === undefined) return '';
        const ref = colLetra(j) + (i + 1);
        const est = sh.cabecalho && i === 0 ? 1 : sh.estilos && sh.estilos[i] ? sh.estilos[i] : sh.estiloPadrao || 0;
        const s = est ? ` s="${est}"` : '';
        return typeof v === 'number' ? `<c r="${ref}"${s}><v>${v}</v></c>` : `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>`;
      }).join('');
      return `<row r="${i + 1}"${sh.cabecalho && i === 0 ? ' ht="30" customHeight="1"' : ''}>${celulas}</row>`;
    }).join('');
    const colunas = sh.larguras ? `<cols>${sh.larguras.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"${sh.colEstilo && sh.colEstilo[i] ? ` style="${sh.colEstilo[i]}"` : ''}/>`).join('')}</cols>` : '';
    const visao = sh.cabecalho
      ? `<sheetViews><sheetView${primeira ? ' tabSelected="1"' : ''} workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews>`
      : `<sheetViews><sheetView${primeira ? ' tabSelected="1"' : ''} workbookViewId="0"/></sheetViews>`;
    const valid = sh.validacoes && sh.validacoes.length
      ? `<dataValidations count="${sh.validacoes.length}">${sh.validacoes.map(v => `<dataValidation type="list" errorStyle="warning" allowBlank="1" showInputMessage="1" showErrorMessage="1" sqref="${v.ref}"><formula1>"${xml(v.lista)}"</formula1></dataValidation>`).join('')}</dataValidations>`
      : '';
    return `${CAB_XML}<worksheet ${NS}>${visao}<sheetFormatPr defaultRowHeight="15"/>${colunas}<sheetData>${linhas}</sheetData>${valid}</worksheet>`;
  }
  // planilhas: [{ nome, rows, cabecalho, larguras, colEstilo, validacoes, estiloPadrao, estilos }]
  function xlsxBytes(planilhas) {
    const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    const arquivos = [
      { nome: '[Content_Types].xml', dados: `${CAB_XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${planilhas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>` },
      { nome: '_rels/.rels', dados: `${CAB_XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
      { nome: 'xl/workbook.xml', dados: `${CAB_XML}<workbook ${NS} ${NS_R}><bookViews><workbookView xWindow="0" yWindow="0" windowWidth="24000" windowHeight="12000"/></bookViews><sheets>${planilhas.map((p, i) => `<sheet name="${xml(p.nome)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>` },
      { nome: 'xl/_rels/workbook.xml.rels', dados: `${CAB_XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${planilhas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${planilhas.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>` },
      { nome: 'xl/styles.xml', dados: STYLES },
      ...planilhas.map((p, i) => ({ nome: `xl/worksheets/sheet${i + 1}.xml`, dados: folhaXml(p, i === 0) })),
    ];
    return zipStore(arquivos);
  }

  const api = {
    DIAS_CURTOS, DIAS_LONGOS, SECOES, CABECALHO, ORDEM_SEMANA,
    diasDeTexto, tituloSemDias, parseExercicio, parseSxR, parseIntervalo, parseCarga, normReps, secaoDeTexto, detalhe, completar,
    lerTreino, linhasUteis, sugerirMapa, CAMPOS, montarSemana, estimarMin, modeloRows, modeloPlanilhas, semanaRows, csvTexto, xlsxBytes, zipStore,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Planilha = api;
})(typeof self !== 'undefined' ? self : this);
