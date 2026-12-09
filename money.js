'use strict';
/*
 * Finanças: lê a "folha do mês" (planilha .xlsx/.csv ou texto colado de um contracheque/extrato) e analisa o que entra e o que sai.
 * Tudo roda no aparelho: nenhum dado sai daqui. Sem bibliotecas (o .xlsx é lido direto do ZIP).
 */
(function (root) {
  const CAT_DESP = ['Moradia', 'Contas', 'Alimentação', 'Transporte', 'Saúde', 'Educação', 'Dívidas', 'Restaurantes', 'Lazer', 'Compras', 'Assinaturas', 'Investimentos', 'Descontos em folha', 'Outros'];
  const CAT_REC = ['Salário', 'Extras', 'Rendimentos', 'Outros'];
  const BUCKET = { Moradia: 'necessidades', Contas: 'necessidades', 'Alimentação': 'necessidades', Transporte: 'necessidades', 'Saúde': 'necessidades', 'Educação': 'necessidades', 'Dívidas': 'necessidades', Restaurantes: 'desejos', Lazer: 'desejos', Compras: 'desejos', Assinaturas: 'desejos', Outros: 'desejos', Investimentos: 'poupanca' };
  const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const SEMANA_LONGA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

  const sa = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const soma = a => a.reduce((s, l) => s + l.valor, 0);
  const fmtBRL = n => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const pc = x => Math.round(x * 100) + '%';
  const nomeMes = ym => { const [y, m] = ym.split('-'); return ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'][+m - 1] + ' de ' + y; };

  /* ================= números e datas ================= */
  function parseValor(x) {
    if (typeof x === 'number') return isFinite(x) ? x : null;
    let s = String(x ?? '').trim();
    if (!s) return null;
    let neg = false;
    if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
    if (/-\s*$/.test(s)) { neg = true; s = s.replace(/-\s*$/, ''); }
    if (/^[-−–]/.test(s)) { neg = true; s = s.replace(/^[-−–]\s*/, ''); }
    s = s.replace(/R\$\s*/i, '').replace(/\s/g, '').replace(/^\+/, '');
    const dc = /([DC])$/i.exec(s);
    if (dc) { if (dc[1].toUpperCase() === 'D') neg = true; s = s.slice(0, -1); }
    let m;
    if ((m = /^(\d{1,3}(?:\.\d{3})+),(\d{1,2})$/.exec(s))) s = m[1].replace(/\./g, '') + '.' + m[2];
    else if ((m = /^(\d+),(\d{1,2})$/.exec(s))) s = m[1] + '.' + m[2];
    else if ((m = /^(\d{1,3}(?:,\d{3})+)\.(\d{1,2})$/.exec(s))) s = m[1].replace(/,/g, '') + '.' + m[2];
    else if (/^\d+(\.\d{1,2})?$/.test(s)) { /* já está em formato numérico */ }
    else if (/^\d{1,3}(?:\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    else return null;
    const v = parseFloat(s);
    return isNaN(v) ? null : neg ? -v : v;
  }
  const dataValida = (y, m, d) => {
    const dt = new Date(y, m - 1, d);
    return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d ? `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` : null;
  };
  function parseData(x, anoRef) {
    if (x instanceof Date && !isNaN(x)) return dataValida(x.getFullYear(), x.getMonth() + 1, x.getDate());
    const s = String(x ?? '').trim();
    let m;
    if ((m = /^(\d{4})-(\d{2})-(\d{2})(?:[T\s].*)?$/.exec(s))) return dataValida(+m[1], +m[2], +m[3]);
    if ((m = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})(?:\s.*)?$/.exec(s))) return dataValida(+m[3], +m[2], +m[1]);
    if ((m = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2})(?:\s.*)?$/.exec(s))) return dataValida(2000 + +m[3], +m[2], +m[1]);
    if (anoRef && (m = /^(\d{1,2})\/(\d{1,2})$/.exec(s))) return dataValida(anoRef, +m[2], +m[1]);
    return null;
  }
  const serialParaData = n => new Date(Date.UTC(1899, 11, 30) + Math.round(n) * 86400000).toISOString().slice(0, 10);

  /* ================= categorias ================= */
  const REGRAS_REC = [
    [/rendimento|juros|dividendo|cashback|resgate/, 'Rendimentos'],
    [/freela|\bextra\b|bico|venda|reembolso|restitui|comissao|premio|pix recebido|recebido de/, 'Extras'],
    [/salario|vencimento|provento|remunera|gratifica|adicional|decimo|13o|ferias|auxilio|folha|bolsa|estagio|ajuda de custo|abono|subsidio|pro.?labore|diaria/, 'Salário'],
  ];
  // [regex, categoria, soValeNaFolha]
  const REGRAS_DESP = [
    [/\binss\b|iprev|previdencia|irrf|imposto de renda|\bir\b|contribuicao|sindic|pensao|consignado|plano de saude|\bdesconto\b/, 'Descontos em folha', true],
    [/investiment|tesouro|\bcdb\b|\blci\b|\blca\b|\bfii\b|\bacoes\b|poupanca|aplicacao|reserva de emerg|cripto|bitcoin/, 'Investimentos'],
    [/emprestimo|financiamento|parcela|fatura|cartao|juros|cheque especial|consignado|divida|renegocia/, 'Dívidas'],
    [/netflix|spotify|prime video|amazon prime|disney|\bhbo\b|\bmax\b|youtube premium|apple|icloud|google one|assinatura|deezer|globoplay|paramount|crunchyroll|chatgpt|openai|claude/, 'Assinaturas'],
    [/ifood|restaurante|lanchonete|lanche|pizza|hamburguer|burger|delivery|rappi|uber ?eats|cafeteria|sorvete|acai|mcdonald|subway|churrasc|sushi/, 'Restaurantes'],
    [/mercado|supermerc|atacad|assai|carrefour|hortifruti|acougue|feira|alimenta|padaria|pao de acucar|mateus/, 'Alimentação'],
    [/aluguel|condominio|iptu|moradia|reforma|imobiliaria|diarista|faxina/, 'Moradia'],
    [/\bluz\b|energia|enel|cagece|\bagua\b|saneamento|internet|fibra|\bvivo\b|\bclaro\b|\btim\b|\boi\b|telefone|celular|recarga|\bgas\b|ultragaz/, 'Contas'],
    [/uber|99 ?pop|\b99\b|cabify|combustivel|gasolina|etanol|posto|ipva|estacionamento|onibus|metro|bilhete|passagem|pedagio|oficina|mecanico|seguro auto|licenciamento|zona azul/, 'Transporte'],
    [/farmacia|drogaria|droga ?raia|pague menos|consulta|exame|medico|dentista|plano de saude|unimed|hapvida|psicolog|academia|gympass|suplemento|whey|creatina|terapia|otica/, 'Saúde'],
    [/faculdade|universidade|mensalidade|curso|udemy|alura|livro|escola|material escolar|matricula|xerox|apostila|idioma|ingles/, 'Educação'],
    [/cinema|show|ingresso|viagem|hotel|airbnb|jogo|steam|playstation|xbox|balada|festa|clube|parque|passeio|boliche/, 'Lazer'],
    [/amazon|shopee|mercado ?livre|magalu|magazine|americanas|shein|aliexpress|loja|roupa|calcado|eletronico|presente|shopping|renner|c&a|riachuelo|zara|nike|netshoes/, 'Compras'],
  ];
  function categorizar(desc, tipo, ctx = {}) {
    const t = sa(desc);
    if (tipo === 'receita') {
      for (const [re, cat] of REGRAS_REC) if (re.test(t)) return cat;
      return ctx.folha ? 'Salário' : 'Outros';
    }
    for (const [re, cat, soFolha] of REGRAS_DESP) {
      if (soFolha && !ctx.folha) continue;
      if (re.test(t)) return cat;
    }
    return ctx.folha && ctx.secaoDesconto ? 'Descontos em folha' : 'Outros';
  }
  const mapearCategoria = (txt, tipo) => {
    const t = sa(txt).trim();
    if (!t) return null;
    const lista = tipo === 'receita' ? CAT_REC : CAT_DESP;
    return lista.find(c => sa(c) === t) || null;
  };

  /* ================= leitura de texto ================= */
  const RE_VALOR = /(?<![\w.,])([-−–(]\s?)?(?:R\$\s?)?(\d{1,3}(?:\.\d{3})+,\d{2}|\d+,\d{2}|\d{1,3}(?:,\d{3})+\.\d{2}|\d+\.\d{2})(?![\d%])(\s?[-)])?(\s?[CD](?![A-Za-z]))?/g;
  const RE_DATA_TXT = /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b|\b(\d{1,2})[.-](\d{1,2})[.-](\d{2,4})\b|\b(\d{4})-(\d{2})-(\d{2})\b/g;
  const RE_FOLHA = /proventos|vencimentos|descontos|liquido a receber|contracheque|holerite|folha de pagamento|valor liquido/;
  const RE_SEC_REC = /^(?:total de )?(proventos?|vencimentos?|rendimentos?|receitas?|entradas?|creditos?|ganhos|recebimentos?)\b/;
  const RE_SEC_DESP = /^(descontos?|despesas?|saidas?|debitos?|gastos?|pagamentos?|contas a pagar|custos?)\b/;
  const RE_TOTAL = /\b(total|subtotal|liquido|saldo final|sobra do mes|resultado do mes|bruto)\b/;
  const RE_IGNORAR = /fgts|margem|base (de )?calculo|base (irrf|inss|iprev)|dependente|competencia|matricula|\bcpf\b|cnpj|agencia|conta corrente|pagina \d/;
  const RE_PROVENTO = /salario|vencimento|provento|remunera|gratifica|adicional|decimo|13o|ferias|auxilio|abono|bonus|subsidio|ajuda de custo|comissao|pro.?labore|bolsa|estagio|rendimento|reembolso|restitui|freela|recebido/;
  const RE_DESCONTO = /\binss\b|iprev|previdencia|irrf|imposto|contribuicao|sindic|consignado|emprestimo|pensao|plano de saude|desconto|faltas|atraso/;

  function valoresNaLinha(s) {
    const out = [];
    for (const m of String(s).matchAll(RE_VALOR)) {
      const v = parseValor(m[2]);
      if (v === null) continue;
      const dc = m[4] ? m[4].trim().toUpperCase() : null;
      const neg = !!(m[1] && /[-−–(]/.test(m[1])) || !!(m[3] && /-/.test(m[3])) || dc === 'D';
      out.push({ valor: v, neg, idx: m.index });
    }
    return out;
  }
  function tiraDatas(s) {
    let primeira = null;
    const limpa = String(s).replace(RE_DATA_TXT, (m, d1, m1, y1, d2, m2, y2, y3, m3, d3) => {
      const dd = +(d1 || d2 || d3), mm = +(m1 || m2 || m3);
      if (dd < 1 || dd > 31 || mm < 1 || mm > 12) return m;
      if (!primeira) primeira = { d: dd, m: mm, y: y1 || y2 || y3 ? +(y1 || y2 || y3) : null };
      return ' ';
    });
    return { limpa, data: primeira };
  }
  const ehPercentual = v => /^\d+([.,]\d+)?\s*%$/.test(String(v).trim());
  // "VENCIMENTO BASE" vira "Vencimento base", mas siglas curtas (INSS, IRRF, FGTS) ficam como estão
  const bonita = s => (/[A-ZÀ-Ú]{4}/.test(s) && s === s.toUpperCase() && !(s.length <= 5 && !/\s/.test(s)) ? s.charAt(0) + s.slice(1).toLowerCase() : s);
  function limparDesc(s) {
    return s.replace(RE_DATA_TXT, ' ').replace(RE_VALOR, ' ').replace(/\d+[.,]?\d*\s?%/g, ' ').replace(/R\$/g, ' ')
      .replace(/^\s*\d{2,6}\s+/, '').replace(/[|;:\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim().replace(/^[-–—·•*]+\s*/, '').trim();
  }
  function registrarTotal(txt, v, totais) {
    const t = sa(txt);
    if (/liquido/.test(t)) totais.liquido = v;
    else if (/proventos|vencimentos|receitas?|rendimentos|bruto|entradas/.test(t)) totais.bruto = v;
    else if (/descontos|despesas|saidas|gastos/.test(t)) totais.descontos = v;
    else if (/saldo|sobra|resultado/.test(t)) totais.saldo = v;
  }

  // texto "solto" (ex.: copiado de um contracheque em PDF): uma linha = descrição + valor
  function lerLinhasLivres(texto, opts) {
    const ctx = { folha: RE_FOLHA.test(sa(texto)) };
    let sec = null;
    const totais = {}, brutas = [];
    const ano = opts.ano || new Date().getFullYear();
    for (const bruta of String(texto).split(/\r?\n/)) {
      const linha = bruta.replace(/\s+/g, ' ').trim();
      if (!linha) continue;
      const { limpa, data } = tiraDatas(linha);
      const s = sa(limpa);
      const vals = valoresNaLinha(limpa);
      if (!vals.length) {
        const a = RE_SEC_REC.test(s), b = RE_SEC_DESP.test(s);
        if (a && !b) sec = 'receita'; else if (b && !a) sec = 'despesa'; else if (a && b) sec = null;
        continue;
      }
      const alvo = vals[vals.length - 1];
      const desc = limparDesc(limpa);
      const sd = sa(desc);
      if (RE_TOTAL.test(s) || /^(proventos?|vencimentos?|descontos?|receitas?|despesas?)$/.test(sd)) { registrarTotal(s, alvo.valor, totais); continue; }
      if (RE_IGNORAR.test(s)) continue;
      if (!desc) continue;
      let tipo = sec, incerto = false;
      if (!tipo) {
        if (alvo.neg) tipo = 'despesa';
        else if (RE_PROVENTO.test(sd)) tipo = 'receita';
        else if (RE_DESCONTO.test(sd)) tipo = 'despesa';
        else { tipo = 'despesa'; incerto = true; }
      }
      brutas.push({ desc, valor: alvo.valor, tipo, incerto, data: data ? dataValida(data.y ? (data.y < 100 ? 2000 + data.y : data.y) : ano, data.m, data.d) : null, secaoDesconto: sec === 'despesa' });
    }
    return { brutas, totais, ctx, modo: 'texto' };
  }

  /* ================= leitura de tabelas (CSV, XLSX, texto delimitado) ================= */
  function parseCSV(texto, delim) {
    const rows = [];
    let row = [], cel = '', q = false;
    for (let i = 0; i < texto.length; i++) {
      const c = texto[i];
      if (q) { if (c === '"') { if (texto[i + 1] === '"') { cel += '"'; i++; } else q = false; } else cel += c; }
      else if (c === '"') q = true;
      else if (c === delim) { row.push(cel); cel = ''; }
      else if (c === '\n') { row.push(cel); rows.push(row); row = []; cel = ''; }
      else if (c !== '\r') cel += c;
    }
    if (cel !== '' || row.length) { row.push(cel); rows.push(row); }
    return rows.map(r => r.map(x => x.trim())).filter(r => r.some(x => x !== ''));
  }
  function detectarDelim(texto) {
    const linhas = texto.split(/\r?\n/).filter(l => l.trim()).slice(0, 25);
    if (linhas.length < 2) return null;
    const sq = l => l.replace(/"[^"]*"/g, '');
    for (const d of ['\t', ';']) {
      const com = linhas.filter(l => sq(l).split(d).length - 1 >= 1).length;
      if (com / linhas.length >= 0.6) return d;
    }
    const decimal = linhas.some(l => /\d,\d{1,2}(?!\d)/.test(sq(l)));
    const com = linhas.filter(l => sq(l).split(',').length - 1 >= 1).length;
    return !decimal && com / linhas.length >= 0.6 ? ',' : null;
  }

  function classificar(c) {
    if (c === null || c === undefined) return { k: 'vazio' };
    if (typeof c === 'number') return isFinite(c) ? { k: 'num', v: c } : { k: 'vazio' };
    const s = String(c).trim();
    if (!s) return { k: 'vazio' };
    const d = parseData(s);
    if (d) return { k: 'data', v: d };
    if (/\d/.test(s) && /^[-−–(]?\s?(?:R\$\s?)?[\d.,]+\s?[-)]?\s?[CD]?$/i.test(s)) { const v = parseValor(s); if (v !== null) return { k: 'num', v }; }
    return { k: 'txt', v: s };
  }
  const secaoDe = txt => {
    const s = sa(txt).replace(/[:\-–]+$/, '').trim();
    const a = RE_SEC_REC.test(s), b = RE_SEC_DESP.test(s);
    return a && !b ? 'receita' : b && !a ? 'despesa' : null;
  };

  const H = {
    data: /^(data|date|dt|dia|venc|vencimento|competencia|lancamento em)\b/,
    desc: /(descri|historico|lancamento|item|nome|favorecido|estabelecimento|referente|detalhe|conta|rubrica|evento|especifica)/,
    valor: /^(valor|vlr|quantia|montante|total|amount|importancia|r\$)/,
    tipo: /^(tipo|natureza|classe|d\/c|dc|operacao|movimento|nat\.?)$/,
    cat: /(categoria|categ|grupo|classifica)/,
    cred: /(credito|entrada|receita|provento|recebid|ganho)/,
    deb: /(debito|saida|despesa|desconto|pago|gasto|retirada)/,
  };
  function acharCabecalho(rows) {
    for (let i = 0; i < Math.min(rows.length, 30); i++) {
      const col = {};
      rows[i].forEach((c, j) => {
        const t = sa(c).trim();
        if (!t || typeof c === 'number') return;
        let papel = null;
        if (H.cred.test(t)) papel = 'cred'; else if (H.deb.test(t)) papel = 'deb'; else if (H.tipo.test(t)) papel = 'tipo';
        else if (H.valor.test(t)) papel = 'valor'; else if (H.data.test(t)) papel = 'data'; else if (H.cat.test(t)) papel = 'cat'; else if (H.desc.test(t)) papel = 'desc';
        if (papel && col[papel] === undefined) col[papel] = j;
      });
      const temValor = col.valor !== undefined || (col.cred !== undefined && col.deb !== undefined);
      if (temValor && (col.desc !== undefined || col.data !== undefined) && Object.keys(col).length >= 2) return { linha: i, col };
    }
    return null;
  }
  const TIPO_REC = /^(c|cr|cred|credito|receita|entrada|provento|vencimento|r)$/;
  const TIPO_DESP = /^(d|db|deb|debito|despesa|saida|desconto|pagamento|p)$/;

  function lerComCabecalho(rows, cab, ctx, ano) {
    const { col } = cab;
    const dados = rows.slice(cab.linha + 1);
    const temNeg = dados.some(r => { const c = col.valor !== undefined ? classificar(r[col.valor]) : null; return c && c.k === 'num' && c.v < 0; });
    const brutas = [], totais = {};
    for (const r of dados) {
      let desc = col.desc !== undefined ? String(r[col.desc] ?? '').trim() : '';
      if (!desc) desc = r.filter(c => classificar(c).k === 'txt').join(' ').trim();
      let data = col.data !== undefined ? classificar(r[col.data]).v : null;
      if (col.data !== undefined && !data) { const c = classificar(r[col.data]); data = c.k === 'data' ? c.v : parseData(String(r[col.data] ?? ''), ano); }
      if (data && !/^\d{4}-/.test(data)) data = null;
      let valor = null, tipo = null, incerto = false;
      if (col.valor !== undefined) {
        const c = classificar(r[col.valor]);
        if (c.k !== 'num') continue;
        valor = c.v;
      } else {
        const a = classificar(r[col.cred]), b = classificar(r[col.deb]);
        const va = a.k === 'num' ? a.v : 0, vb = b.k === 'num' ? b.v : 0;
        if (va && !vb) { valor = va; tipo = 'receita'; } else if (vb && !va) { valor = vb; tipo = 'despesa'; } else continue;
      }
      if (RE_TOTAL.test(sa(desc)) || /^(total|subtotal|saldo|liquido)/.test(sa(desc))) { registrarTotal(desc, Math.abs(valor), totais); continue; }
      if (RE_IGNORAR.test(sa(desc))) continue;
      if (col.tipo !== undefined && !tipo) {
        const t = sa(r[col.tipo]).trim();
        if (TIPO_REC.test(t)) tipo = 'receita'; else if (TIPO_DESP.test(t)) tipo = 'despesa';
      }
      if (!tipo) {
        const sd = sa(desc);
        if (temNeg) tipo = valor < 0 ? 'despesa' : 'receita';
        else if (valor < 0) tipo = 'despesa';
        else if (RE_PROVENTO.test(sd)) tipo = 'receita';
        else if (RE_DESCONTO.test(sd)) tipo = 'despesa';
        else { tipo = 'despesa'; incerto = true; }
      }
      const catTxt = col.cat !== undefined ? String(r[col.cat] ?? '') : '';
      brutas.push({ desc: desc || '(sem descrição)', valor: Math.abs(valor), tipo, incerto, data, cat: mapearCategoria(catTxt, tipo) || (catTxt ? categorizar(catTxt, tipo, ctx) : null) });
    }
    return { brutas, totais, modo: 'tabela' };
  }

  // planilha "livre": blocos de Receitas/Despesas (um embaixo do outro ou lado a lado), pares descrição → valor
  function lerLivre(rows, ctx, ano) {
    const brutas = [], totais = {};
    const secCol = [];
    const temNeg = rows.some(r => r.some(c => { const k = classificar(c); return k.k === 'num' && k.v < 0; }));
    for (const row of rows) {
      const cel = row.map(classificar);
      const numCols = cel.map((c, i) => (c.k === 'num' ? i : -1)).filter(i => i >= 0);
      if (!numCols.length) {
        const heads = [];
        cel.forEach((c, i) => { if (c.k === 'txt') { const s = secaoDe(c.v); if (s) heads.push([i, s]); } });
        heads.forEach(([i, s], h) => { const fim = h + 1 < heads.length ? heads[h + 1][0] : 200; for (let j = i; j < fim; j++) secCol[j] = s; });
        continue;
      }
      let ult = null;
      const itens = [];
      cel.forEach((c, i) => {
        if (c.k === 'txt' && !ehPercentual(c.v)) ult = { i, v: c.v };
        else if (c.k === 'num') {
          const prev = itens[itens.length - 1];
          if (ult && prev && prev.descIdx === ult.i) itens[itens.length - 1] = { descIdx: ult.i, desc: ult.v, v: c.v, col: i }; // vários números após o mesmo texto (ref., %): vale o último
          else itens.push({ descIdx: ult ? ult.i : -1, desc: ult ? ult.v : '', v: c.v, col: i });
        }
      });
      const dt = cel.find(c => c.k === 'data');
      for (const it of itens) {
        let desc = it.desc;
        if (!desc) { const dir = cel.slice(it.col + 1).find(c => c.k === 'txt' && !ehPercentual(c.v)); desc = dir ? dir.v : ''; }
        const sd = sa(desc);
        if (RE_TOTAL.test(sd) || /^(proventos?|vencimentos?|descontos?|receitas?|despesas?)$/.test(sd)) { registrarTotal(desc, Math.abs(it.v), totais); continue; }
        if (RE_IGNORAR.test(sd)) continue;
        let tipo = secCol[it.col] || null, incerto = false;
        if (!tipo) {
          if (it.v < 0) tipo = 'despesa';
          else if (RE_PROVENTO.test(sd)) tipo = 'receita';
          else if (RE_DESCONTO.test(sd)) tipo = 'despesa';
          else if (temNeg) tipo = 'receita';
          else { tipo = 'despesa'; incerto = true; }
        }
        brutas.push({ desc: desc || '(sem descrição)', valor: Math.abs(it.v), tipo, incerto, data: dt ? dt.v : null, secaoDesconto: secCol[it.col] === 'despesa' });
      }
    }
    return { brutas, totais, modo: 'planilha' };
  }

  function finalizar(res, ctx, opts) {
    const linhas = res.brutas.filter(b => b.valor > 0).map(b => {
      const cat = b.cat || categorizar(b.desc, b.tipo, { folha: ctx.folha, secaoDesconto: b.secaoDesconto });
      const origem = ctx.folha && (b.tipo === 'receita' || cat === 'Descontos em folha') ? 'folha' : 'import';
      return { desc: bonita(b.desc), valor: Math.round(b.valor * 100) / 100, tipo: b.tipo, cat, data: b.data || null, incerto: !!b.incerto, origem };
    });
    const out = { linhas, totais: res.totais, folha: ctx.folha, modo: res.modo, avisos: [], confere: null };
    if (!linhas.length) out.avisos.push('Não encontrei valores em dinheiro. Confira se o conteúdo tem números como 1.234,56 ao lado da descrição.');
    if (ctx.folha && res.totais.liquido != null) {
      const calculado = soma(linhas.filter(l => l.tipo === 'receita' && l.origem === 'folha')) - soma(linhas.filter(l => l.cat === 'Descontos em folha'));
      out.confere = { calculado: Math.round(calculado * 100) / 100, informado: res.totais.liquido, ok: Math.abs(calculado - res.totais.liquido) < 0.06 };
      if (!out.confere.ok) out.avisos.push(`A soma que li (líquido ${fmtBRL(calculado)}) não bate com o líquido informado na folha (${fmtBRL(res.totais.liquido)}). Revise a lista antes de importar.`);
    }
    if (linhas.some(l => l.incerto)) out.avisos.push('Alguns itens estão marcados "revisar": não deu para saber se são receita ou despesa. Ajuste o tipo antes de importar.');
    return out;
  }

  function lerRows(rows, opts = {}) {
    rows = rows.slice(0, 20000).map(r => r.map(c => (typeof c === 'string' ? c.trim() : c)));
    const ano = opts.ano || new Date().getFullYear();
    const todoTexto = sa(rows.map(r => r.join(' ')).join('\n'));
    const ctx = { folha: RE_FOLHA.test(todoTexto) };
    const cab = acharCabecalho(rows);
    let res = cab ? lerComCabecalho(rows, cab, ctx, ano) : null;
    if (!res || !res.brutas.length) res = lerLivre(rows, ctx, ano);
    return finalizar(res, ctx, opts);
  }
  // texto colado do Excel/Sheets (tabulado) ou CSV -> linhas de células; null quando o texto não é uma tabela
  function rowsDeTexto(texto) {
    const t = String(texto || '').replace(/ /g, ' ').replace(/^﻿/, '');
    const d = detectarDelim(t);
    return d ? parseCSV(t, d) : null;
  }
  function lerTexto(texto, opts = {}) {
    const t = String(texto || '').replace(/ /g, ' ');
    if (!t.trim()) return { linhas: [], totais: {}, folha: false, modo: 'texto', avisos: ['Cole o texto da folha ou escolha um arquivo.'], confere: null };
    const d = detectarDelim(t);
    if (d) return lerRows(parseCSV(t, d), opts);
    const res = lerLinhasLivres(t, opts);
    return finalizar(res, res.ctx, opts);
  }

  /* ================= .xlsx sem bibliotecas ================= */
  /* ---------- inflate (deflate bruto) em JS: usado quando o navegador não tem DecompressionStream (iPhones/Androids antigos) ---------- */
  const LBASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
  const LEXT = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
  const DBASE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
  const DEXT = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
  const ORD_CL = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
  function huff(lens, n) {
    const count = new Uint16Array(16), simbolo = new Uint16Array(n), offs = new Uint16Array(16);
    for (let i = 0; i < n; i++) count[lens[i]]++;
    count[0] = 0;
    for (let l = 1; l < 15; l++) offs[l + 1] = offs[l] + count[l];
    for (let i = 0; i < n; i++) if (lens[i]) simbolo[offs[lens[i]]++] = i;
    return { count, simbolo };
  }
  function inflar(src, tamanho) {
    let pos = 0, buf = 0, cnt = 0, out = new Uint8Array(Math.max(1024, tamanho || src.length * 4)), o = 0;
    const bits = n => {
      while (cnt < n) { if (pos >= src.length) throw new Error('arquivo compactado incompleto'); buf |= src[pos++] << cnt; cnt += 8; }
      const v = buf & ((1 << n) - 1); buf >>>= n; cnt -= n; return v;
    };
    const decod = h => {
      let code = 0, first = 0, index = 0;
      for (let l = 1; l <= 15; l++) {
        code |= bits(1);
        const c = h.count[l];
        if (code - c < first) return h.simbolo[index + (code - first)];
        index += c; first += c; first <<= 1; code <<= 1;
      }
      throw new Error('dados compactados inválidos');
    };
    const garantir = n => { if (o + n > out.length) { const g = new Uint8Array(Math.max(out.length * 2, o + n)); g.set(out.subarray(0, o)); out = g; } };
    const fixoL = new Uint8Array(288), fixoD = new Uint8Array(30).fill(5);
    for (let i = 0; i < 288; i++) fixoL[i] = i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8;
    let final;
    do {
      final = bits(1);
      const tipo = bits(2);
      if (tipo === 0) {
        buf = 0; cnt = 0;
        const len = src[pos] | (src[pos + 1] << 8); pos += 4;
        garantir(len); out.set(src.subarray(pos, pos + len), o); o += len; pos += len;
        continue;
      }
      let hl, hd;
      if (tipo === 1) { hl = huff(fixoL, 288); hd = huff(fixoD, 30); }
      else if (tipo === 2) {
        const nl = bits(5) + 257, nd = bits(5) + 1, nc = bits(4) + 4;
        const cl = new Uint8Array(19);
        for (let i = 0; i < nc; i++) cl[ORD_CL[i]] = bits(3);
        const hc = huff(cl, 19), lens = new Uint8Array(nl + nd);
        for (let i = 0; i < nl + nd;) {
          const sim = decod(hc);
          if (sim < 16) lens[i++] = sim;
          else {
            let rep, v = 0;
            if (sim === 16) { v = lens[i - 1]; rep = 3 + bits(2); } else if (sim === 17) rep = 3 + bits(3); else rep = 11 + bits(7);
            while (rep--) lens[i++] = v;
          }
        }
        hl = huff(lens.subarray(0, nl), nl); hd = huff(lens.subarray(nl), nd);
      } else throw new Error('dados compactados inválidos');
      for (;;) {
        const sim = decod(hl);
        if (sim < 256) { garantir(1); out[o++] = sim; }
        else if (sim === 256) break;
        else {
          const li = sim - 257;
          const len = LBASE[li] + bits(LEXT[li]);
          const di = decod(hd), dist = DBASE[di] + bits(DEXT[di]);
          if (dist > o) throw new Error('dados compactados inválidos');
          garantir(len);
          for (let k = 0; k < len; k++) { out[o] = out[o - dist]; o++; }
        }
      }
    } while (!final);
    return out.subarray(0, o);
  }
  async function descompactar(buf) {
    const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    let eocd = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error('Esse arquivo não parece um .xlsx válido.');
    const n = dv.getUint16(eocd + 10, true);
    let p = dv.getUint32(eocd + 16, true);
    const arquivos = {};
    for (let k = 0; k < n; k++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      const nlen = dv.getUint16(p + 28, true), elen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true);
      arquivos[new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nlen))] = { metodo: dv.getUint16(p + 10, true), csize: dv.getUint32(p + 20, true), usize: dv.getUint32(p + 24, true), loc: dv.getUint32(p + 42, true) };
      p += 46 + nlen + elen + clen;
    }
    const ler = async nome => {
      const e = arquivos[nome];
      if (!e) return null;
      const nl = dv.getUint16(e.loc + 26, true), el = dv.getUint16(e.loc + 28, true);
      const ini = e.loc + 30 + nl + el;
      const dados = u8.subarray(ini, ini + e.csize);
      if (e.metodo === 0) return new TextDecoder().decode(dados);
      if (e.metodo !== 8) throw new Error('Esse .xlsx usa uma compressão que não consigo ler. Salve como .csv.');
      if (typeof DecompressionStream !== 'undefined') {
        try {
          const fluxo = new Blob([dados]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
          return new TextDecoder().decode(await new Response(fluxo).arrayBuffer());
        } catch { /* cai no inflate próprio */ }
      }
      return new TextDecoder().decode(inflar(dados, e.usize));
    };
    return { nomes: Object.keys(arquivos), ler };
  }
  const xmlTxt = s => s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
  const textosT = xml => [...xml.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map(m => m[1]).join('');
  const colIdx = letras => letras.split('').reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
  const FORMATOS_DATA = new Set([14, 15, 16, 17, 22, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 50, 51, 52, 53, 54, 55, 56, 57, 58]);
  const formatoEhData = cod => { const s = String(cod).replace(/"[^"]*"|\[[^\]]*\]|\\./g, ''); return /[dmy]/i.test(s) && !/^[hms:.\s\[\]AMP/]+$/i.test(s) && /[dy]/i.test(s); };

  async function lerXlsx(buffer) {
    const z = await descompactar(buffer);
    const wb = await z.ler('xl/workbook.xml');
    if (!wb) throw new Error('Esse arquivo não parece um .xlsx válido.');
    const rels = (await z.ler('xl/_rels/workbook.xml.rels')) || '';
    const ssXml = await z.ler('xl/sharedStrings.xml');
    const ss = ssXml ? [...ssXml.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)].map(m => xmlTxt(textosT(m[1]))) : [];
    // quais estilos de célula são datas
    const st = (await z.ler('xl/styles.xml')) || '';
    const custom = {};
    for (const m of st.matchAll(/<numFmt\b[^>]*numFmtId="(\d+)"[^>]*formatCode="([^"]*)"/g)) custom[m[1]] = xmlTxt(m[2]);
    const cellXfs = /<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/.exec(st);
    const datas = new Set();
    if (cellXfs) [...cellXfs[1].matchAll(/<xf\b[^>]*?numFmtId="(\d+)"/g)].forEach((m, i) => { const id = +m[1]; if (FORMATOS_DATA.has(id) || (custom[id] && formatoEhData(custom[id]))) datas.add(String(i)); });
    const alvos = {};
    for (const m of rels.matchAll(/<Relationship\b([^>]*)\/?>/g)) {
      const id = /\bId="([^"]+)"/.exec(m[1]), tg = /\bTarget="([^"]+)"/.exec(m[1]);
      if (id && tg) alvos[id[1]] = tg[1].startsWith('/') ? tg[1].slice(1) : tg[1].startsWith('xl/') ? tg[1] : 'xl/' + tg[1].replace(/^(\.\/)+/, '');
    }
    const planilhas = [];
    for (const m of wb.matchAll(/<sheet\b([^>]*)\/?>/g)) {
      const nome = /\bname="([^"]*)"/.exec(m[1]), rid = /\br:id="([^"]+)"/.exec(m[1]) || /\bid="([^"]+)"/.exec(m[1]);
      const caminho = rid && alvos[rid[1]];
      if (!nome || !caminho) continue;
      const xml = await z.ler(caminho);
      if (!xml) continue;
      const rows = [];
      for (const rm of xml.matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
        const rnum = /\br="(\d+)"/.exec(rm[1]);
        const linha = [];
        for (const cm of (rm[2] || '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
          const ref = /\br="([A-Z]+)(\d+)"/.exec(cm[1]);
          const t = (/\bt="(\w+)"/.exec(cm[1]) || [])[1], s = (/\bs="(\d+)"/.exec(cm[1]) || [])[1];
          const inner = cm[2] || '';
          const v = (/<v\b[^>]*>([\s\S]*?)<\/v>/.exec(inner) || [])[1];
          let val = '';
          if (t === 's') val = ss[+v] ?? '';
          else if (t === 'inlineStr') val = xmlTxt(textosT(inner));
          else if (t === 'str') val = xmlTxt(v ?? '');
          else if (t === 'b') val = v === '1' ? 'VERDADEIRO' : 'FALSO';
          else if (t === 'e') val = '';
          else if (v !== undefined) { const num = parseFloat(v); val = isNaN(num) ? '' : s !== undefined && datas.has(s) ? serialParaData(num) : num; }
          const ci = ref ? colIdx(ref[1]) : linha.length;
          while (linha.length < ci) linha.push('');
          linha[ci] = val;
        }
        const ri = rnum ? +rnum[1] - 1 : rows.length;
        while (rows.length < ri) rows.push([]);
        rows[ri] = linha;
        if (rows.length > 20000) break;
      }
      const uteis = rows.filter(r => r.some(c => c !== '' && c !== null && c !== undefined));
      if (uteis.length) planilhas.push({ nome: xmlTxt(nome[1]), rows: uteis });
    }
    return planilhas;
  }

  /* ================= duplicados ================= */
  const chaveLanc = l => `${l.data || ''}|${sa(l.desc).replace(/\s+/g, ' ').trim()}|${Number(l.valor).toFixed(2)}|${l.tipo}`;
  function marcarDuplicados(linhas, existentes) {
    const set = new Set(existentes.map(chaveLanc));
    linhas.forEach(l => { l.dup = set.has(chaveLanc(l)); });
    return linhas;
  }

  /* ================= análise ================= */
  const ymDe = iso => String(iso).slice(0, 7);
  const somaMes = (ym, d) => { const [y, m] = ym.split('-').map(Number); const t = y * 12 + (m - 1) + d; return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`; };
  const diasNoMes = ym => { const [y, m] = ym.split('-').map(Number); return new Date(y, m, 0).getDate(); };
  const rotuloMes = ym => { const [y, m] = ym.split('-'); return `${MESES[+m - 1]}/${y.slice(2)}`; };
  const chaveDesc = d => sa(d).replace(/\d+/g, '').replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
  const mediana = a => { const s = a.slice().sort((x, y) => x - y); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const ehFolhaDesc = l => l.tipo === 'despesa' && l.cat === 'Descontos em folha';
  const TOL_FIXA = { Moradia: 0.1, Assinaturas: 0.1, 'Educação': 0.1, 'Dívidas': 0.1, Investimentos: 0.1, Contas: 0.35, 'Saúde': 0.35 };

  function resumoMes(arr) {
    const receitas = soma(arr.filter(l => l.tipo === 'receita'));
    const despesas = soma(arr.filter(l => l.tipo === 'despesa'));
    const descFolha = soma(arr.filter(ehFolhaDesc));
    const rendaLiquida = receitas - descFolha;
    const gastos = despesas - descFolha;
    return { receitas, despesas, descFolha, rendaLiquida, gastos, saldo: receitas - despesas, taxa: rendaLiquida > 0 ? (receitas - despesas) / rendaLiquida : null, n: arr.length };
  }

  function analisar(lancs, o = {}) {
    const hoje = o.hoje || new Date();
    const mes = o.mes || `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}`;
    const perfil = o.perfil || {};
    const todos = (lancs || []).filter(l => l && l.data && (l.tipo === 'receita' || l.tipo === 'despesa') && l.valor > 0);
    const doMes = ym => todos.filter(l => ymDe(l.data) === ym);
    const arr = doMes(mes);
    const mesAnt = somaMes(mes, -1);
    const m = resumoMes(arr);
    const ant = resumoMes(doMes(mesAnt));
    const temAnt = ant.n > 0;
    if (!arr.length) return { vazio: true, mes, nomeMes: nomeMes(mes), m, insights: [], hist: histMeses(todos, mes) };

    const desp = arr.filter(l => l.tipo === 'despesa' && !ehFolhaDesc(l));
    const base = m.rendaLiquida > 0 ? m.rendaLiquida : m.gastos;
    const porCat = {};
    desp.forEach(l => { (porCat[l.cat] = porCat[l.cat] || { cat: l.cat, valor: 0, n: 0 }); porCat[l.cat].valor += l.valor; porCat[l.cat].n++; });
    const despAnt = doMes(mesAnt).filter(l => l.tipo === 'despesa' && !ehFolhaDesc(l));
    const cats = Object.values(porCat).sort((a, b) => b.valor - a.valor).map(c => {
      const antV = soma(despAnt.filter(l => l.cat === c.cat));
      return { ...c, pct: base > 0 ? c.valor / base : 0, bucket: BUCKET[c.cat] || 'desejos', ant: antV, delta: c.valor - antV, deltaPct: antV > 0 ? (c.valor - antV) / antV : null };
    });
    const vb = b => soma(desp.filter(l => (BUCKET[l.cat] || 'desejos') === b));
    const nec = vb('necessidades'), des = vb('desejos'), inv = vb('poupanca');

    // 50/30/20 (ou com a meta de poupança do perfil)
    let buckets = null;
    if (m.rendaLiquida > 0) {
      const poup = Math.min(0.6, Math.max(0.05, (+perfil.metaPoupanca || 20) / 100));
      const idealDes = Math.max(0.1, Math.min(0.3, 1 - 0.5 - poup));
      const idealNec = 1 - poup - idealDes;
      buckets = {
        base: m.rendaLiquida,
        atual: { necessidades: nec / m.rendaLiquida, desejos: des / m.rendaLiquida, poupanca: 1 - (nec + des) / m.rendaLiquida },
        valores: { necessidades: nec, desejos: des, poupanca: m.rendaLiquida - nec - des, investido: inv },
        ideal: { necessidades: idealNec, desejos: idealDes, poupanca: poup },
      };
    }

    // histórico, hábitos
    const hist = histMeses(todos, mes);
    const fim = new Date(+mes.slice(0, 4), +mes.slice(5, 7), 0);
    const ini90 = new Date(fim.getFullYear(), fim.getMonth(), fim.getDate() - 89);
    const ult90 = todos.filter(l => l.tipo === 'despesa' && !ehFolhaDesc(l) && l.data >= isoLocal(ini90) && l.data <= isoLocal(fim));
    let semana = null;
    if (ult90.length >= 10) {
      const v = Array(7).fill(0), c = Array(7).fill(0);
      ult90.forEach(l => { const d = new Date(+l.data.slice(0, 4), +l.data.slice(5, 7) - 1, +l.data.slice(8, 10)).getDay(); v[d] += l.valor; c[d]++; });
      const tot = v.reduce((a, b) => a + b, 0), im = v.indexOf(Math.max(...v));
      semana = { valores: v, contagens: c, maxDow: im, pctMax: tot > 0 ? v[im] / tot : 0, total: tot };
    }
    const top = desp.slice().sort((a, b) => b.valor - a.valor).slice(0, 5);
    const peq = desp.filter(l => l.valor < 30);
    const pequenos = { n: peq.length, soma: soma(peq), pct: m.gastos > 0 ? soma(peq) / m.gastos : 0 };

    // recorrentes (contas fixas / assinaturas): mesma descrição em 2+ meses com valor parecido
    const grupos = new Map();
    todos.filter(l => l.tipo === 'despesa' && !ehFolhaDesc(l)).forEach(l => {
      const k = chaveDesc(l.desc);
      if (!k) return;
      if (!grupos.has(k)) grupos.set(k, []);
      grupos.get(k).push(l);
    });
    const recorrentes = [], pendentes = [], chavesRec = new Set();
    for (const [k, itens] of grupos) {
      const meses = new Set(itens.map(l => ymDe(l.data)));
      if (meses.size < 2) continue;
      const med = mediana(itens.map(l => l.valor));
      // conta fixa varia pouco; luz/água/saúde variam mais; gastos do dia a dia só contam se o valor for praticamente igual
      const tol = TOL_FIXA[itens[itens.length - 1].cat] ?? 0.03;
      if (!itens.every(l => Math.abs(l.valor - med) <= med * tol)) continue;
      chavesRec.add(k);
      const noMes = itens.filter(l => ymDe(l.data) === mes);
      if (noMes.length) recorrentes.push({ desc: noMes[0].desc, valor: soma(noMes), meses: meses.size, cat: noMes[0].cat });
      else { const noAnt = itens.filter(l => ymDe(l.data) === mesAnt); if (noAnt.length) pendentes.push({ desc: noAnt[0].desc, valor: soma(noAnt) }); }
    }
    const fixas = soma(recorrentes);
    const assin = desp.filter(l => l.cat === 'Assinaturas');
    const assinaturas = { n: new Set(assin.map(l => chaveDesc(l.desc))).size, total: soma(assin) };

    // projeção (só no mês corrente)
    let projecao = null;
    if (mes === `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}` && hoje.getDate() >= 3 && m.gastos > 0) {
      const passados = hoje.getDate(), restantes = diasNoMes(mes) - passados;
      let ritmo = Math.max(0, m.gastos - fixas) / passados;
      // no começo do mês poucas compras grandes distorcem a média: mistura o ritmo atual com o do mês anterior
      let misturado = false;
      if (temAnt) {
        const fixasAnt = soma(despAnt.filter(l => chavesRec.has(chaveDesc(l.desc))));
        const ritmoAnt = Math.max(0, ant.gastos - fixasAnt) / diasNoMes(mesAnt);
        const w = passados / diasNoMes(mes);
        ritmo = w * ritmo + (1 - w) * ritmoAnt;
        misturado = true;
      }
      const pend = soma(pendentes);
      const fechamento = m.gastos + ritmo * restantes + pend;
      projecao = { ritmoDia: ritmo, restantes, pendentes: pend, fechamento, saldoProj: m.rendaLiquida > 0 ? m.rendaLiquida - fechamento : null, cedo: passados < 10, misturado };
    }

    // reserva de emergência e meta
    const ultimos = [0, 1, 2].map(i => somaMes(mes, -i)).map(ym => ({ ym, r: resumoMes(doMes(ym)), d: doMes(ym).filter(l => l.tipo === 'despesa' && !ehFolhaDesc(l)) })).filter(x => x.r.n > 0);
    const essenciais = ultimos.length ? ultimos.reduce((s, x) => s + soma(x.d.filter(l => (BUCKET[l.cat] || 'desejos') === 'necessidades')), 0) / ultimos.length : nec;
    const saldos = ultimos.filter(x => x.r.rendaLiquida > 0).map(x => x.r.saldo);
    const saldoMedio = saldos.length ? saldos.reduce((a, b) => a + b, 0) / saldos.length : null;
    const reservaMeses = +perfil.reservaMeses || 6;
    const alvoReserva = essenciais * reservaMeses;
    const reservaAtual = perfil.reservaAtual === '' || perfil.reservaAtual == null ? null : +perfil.reservaAtual;
    const reserva = {
      essenciais, meses: reservaMeses, alvo: alvoReserva, atual: reservaAtual,
      cobertos: reservaAtual != null && essenciais > 0 ? reservaAtual / essenciais : null,
      falta: reservaAtual != null ? Math.max(0, alvoReserva - reservaAtual) : null,
      mesesParaAlvo: reservaAtual != null && saldoMedio > 0 ? Math.ceil(Math.max(0, alvoReserva - reservaAtual) / saldoMedio) : null,
    };
    let meta = null;
    if (+perfil.metaValor > 0 && +perfil.metaPrazo > 0) {
      const falta = Math.max(0, +perfil.metaValor - (+perfil.metaGuardado || 0));
      const porMes = falta / +perfil.metaPrazo;
      meta = { nome: perfil.metaNome || 'Sua meta', valor: +perfil.metaValor, guardado: +perfil.metaGuardado || 0, prazo: +perfil.metaPrazo, falta, porMes, viavel: saldoMedio != null ? saldoMedio >= porMes : null, saldoMedio };
    }

    // perfil de quem gasta
    let rotulo, tom;
    if (m.taxa === null) { rotulo = 'Sem renda registrada'; tom = 'info'; }
    else if (m.saldo < 0) { rotulo = 'No vermelho'; tom = 'crit'; }
    else if (m.taxa < 0.05) { rotulo = 'Gastando quase tudo o que ganha'; tom = 'warn'; }
    else if (m.taxa < 0.15) { rotulo = 'Equilibrado'; tom = 'info'; }
    else if (m.taxa < 0.3) { rotulo = 'Poupador'; tom = 'ok'; }
    else { rotulo = 'Super poupador'; tom = 'ok'; }

    const insights = gerarInsights({ m, ant, temAnt, cats, buckets, base, semana, pequenos, assinaturas, projecao, reserva, meta, mes, mesAnt, perfil, nec, des, arr });
    return {
      vazio: false, mes, nomeMes: nomeMes(mes), m, ant: temAnt ? ant : null, folha: arr.some(l => l.origem === 'folha') ? { bruto: soma(arr.filter(l => l.tipo === 'receita' && l.origem === 'folha')) || m.receitas, descontos: m.descFolha, liquido: m.rendaLiquida, pctDesc: m.receitas > 0 ? m.descFolha / m.receitas : 0 } : null,
      cats, buckets, hist, semana, top, pequenos, recorrentes, fixas, variaveis: Math.max(0, m.gastos - fixas), pendentes, assinaturas, projecao, reserva, meta,
      perfil: { rotulo, tom }, insights,
    };
  }
  const isoLocal = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  function histMeses(todos, mes) {
    return [5, 4, 3, 2, 1, 0].map(i => {
      const ym = somaMes(mes, -i);
      const r = resumoMes(todos.filter(l => ymDe(l.data) === ym));
      return { ym, label: rotuloMes(ym), entrou: r.rendaLiquida, saiu: r.gastos, saldo: r.saldo, n: r.n };
    });
  }

  function gerarInsights(c) {
    const { m, ant, temAnt, cats, buckets, base, semana, pequenos, assinaturas, projecao, reserva, meta, mes, mesAnt, perfil, nec, des, arr } = c;
    const out = [];
    const add = (nivel, icone, titulo, texto) => out.push({ nivel, icone, titulo, texto });
    const catV = nome => (cats.find(x => x.cat === nome) || { valor: 0 }).valor;
    const renda = m.rendaLiquida;

    if (arr.length < 6) add('info', 'info', 'Poucos lançamentos', `Neste mês há só ${arr.length} lançamento(s). Importe a folha do mês ou lance seus gastos para a análise ficar mais precisa.`);
    if (m.saldo < 0) add('crit', 'alert', `Você gastou ${fmtBRL(-m.saldo)} a mais do que entrou`, `Entraram ${fmtBRL(m.receitas)} e saíram ${fmtBRL(m.despesas)}. Comece cortando os desejos (restaurantes, compras, lazer) e renegocie contas fixas.`);
    else if (m.taxa !== null) {
      const alvo = (+perfil.metaPoupanca || 20) / 100;
      if (m.taxa >= Math.max(0.3, alvo)) add('ok', 'check', 'Poupança excelente', `Você guardou ${pc(m.taxa)} da renda (${fmtBRL(m.saldo)}). Com a reserva em dia, vale investir uma parte desse valor.`);
      else if (m.taxa >= alvo) add('ok', 'check', 'Meta de poupança batida', `Você guardou ${pc(m.taxa)} da renda (${fmtBRL(m.saldo)}), acima da sua meta de ${pc(alvo)}.`);
      else if (m.taxa >= 0.1) add('info', 'info', `Sobrou ${pc(m.taxa)} da renda`, `Para chegar a ${pc(alvo)} faltam ${fmtBRL((alvo - m.taxa) * renda)} por mês. O caminho mais fácil costuma estar nos desejos.`);
      else add('warn', 'alert', 'Sobrou muito pouco', `Só ${pc(m.taxa)} da renda sobrou. A sua meta de poupança (${pc(alvo)}) pede ${fmtBRL(alvo * renda)} por mês.`);
    }
    if (renda > 0) {
      const moradia = catV('Moradia') + catV('Contas');
      if (moradia / renda > 0.3) add('warn', 'alert', 'Moradia e contas pesadas', `Moradia e contas somam ${pc(moradia / renda)} da renda (${fmtBRL(moradia)}). O ideal é ficar perto de 30%.`);
      if (nec / renda > 0.6) add('warn', 'alert', 'Necessidades acima de 60%', `Gastos essenciais (moradia, mercado, transporte, saúde...) levam ${pc(nec / renda)} da renda. A regra 50/30/20 sugere ~50%.`);
      else if (nec / renda > 0.5) add('info', 'info', 'Necessidades um pouco acima de 50%', `Gastos essenciais levam ${pc(nec / renda)} da renda (referência: 50%).`);
      if (des / renda > 0.3) {
        const maiores = cats.filter(x => x.bucket === 'desejos').slice(0, 2).map(x => `${x.cat} (${fmtBRL(x.valor)})`).join(' e ');
        add('warn', 'alert', 'Desejos acima de 30%', `Gastos não essenciais levam ${pc(des / renda)} da renda. Os maiores: ${maiores}.`);
      }
      if (catV('Dívidas') / renda > 0.15) add('warn', 'alert', 'Parcelas e dívidas pesando', `Dívidas e parcelas somam ${pc(catV('Dívidas') / renda)} da renda (${fmtBRL(catV('Dívidas'))}). Priorize quitar as de juros mais altos.`);
      if (catV('Restaurantes') / renda > 0.1) add('warn', 'alert', 'Comer fora pesa no mês', `Restaurantes e delivery somam ${pc(catV('Restaurantes') / renda)} da renda (${fmtBRL(catV('Restaurantes'))}).`);
    }
    if (assinaturas.n >= 3) add('info', 'info', `${assinaturas.n} assinaturas ativas`, `Somam ${fmtBRL(assinaturas.total)} por mês${renda > 0 ? ` (${pc(assinaturas.total / renda)} da renda)` : ''}. Vale revisar as que você quase não usa.`);
    if (temAnt) {
      const alta = cats.filter(x => x.deltaPct !== null && x.deltaPct >= 0.3 && x.delta >= 100).sort((a, b) => b.delta - a.delta)[0];
      if (alta) add('warn', 'up', `${alta.cat} subiu ${pc(alta.deltaPct)}`, `Foram ${fmtBRL(alta.valor)} contra ${fmtBRL(alta.ant)} em ${nomeMes(mesAnt).split(' ')[0]}.`);
      if (m.saldo > ant.saldo && m.saldo - ant.saldo >= 100 && m.saldo >= 0) add('ok', 'check', 'Mês melhor que o anterior', `Seu saldo subiu ${fmtBRL(m.saldo - ant.saldo)} em relação a ${nomeMes(mesAnt).split(' ')[0]}.`);
    }
    if (m.descFolha > 0 && m.receitas > 0 && m.descFolha / m.receitas > 0.2) add('info', 'info', `Descontos em folha: ${pc(m.descFolha / m.receitas)} do bruto`, `Dos ${fmtBRL(m.receitas)} brutos, ${fmtBRL(m.descFolha)} ficam na fonte (previdência, imposto e outros). Você recebe ${fmtBRL(renda)}.`);
    if (projecao) {
      const base = `${fmtBRL(projecao.ritmoDia)} por dia em despesas variáveis${projecao.misturado ? ' (combinando este mês e o anterior)' : ''}`;
      const cedo = projecao.cedo ? ' Ainda é cedo no mês, então a projeção pode mudar bastante.' : '';
      if (renda > 0 && projecao.fechamento > renda) add('warn', 'alert', 'No ritmo atual o mês fecha no vermelho', `Estimo ${base}. Projeção de saídas: ${fmtBRL(projecao.fechamento)} contra ${fmtBRL(renda)} de renda.${cedo}`);
      else if (renda > 0) add('info', 'info', `Projeção: sobram cerca de ${fmtBRL(renda - projecao.fechamento)}`, `Estimo ${base}${projecao.pendentes > 0 ? `, mais ${fmtBRL(projecao.pendentes)} de contas fixas que ainda não vieram` : ''}. O mês fecharia com ${fmtBRL(projecao.fechamento)} em saídas.${cedo}`);
    }
    if (semana && semana.pctMax >= 0.25) add('info', 'info', `Você gasta mais ${SEMANA_LONGA[semana.maxDow]}`, `${pc(semana.pctMax)} dos seus gastos dos últimos 90 dias caem em ${SEMANA_LONGA[semana.maxDow]}. Um limite para esse dia ajuda a controlar o mês.`);
    if (pequenos.n >= 8 && pequenos.pct >= 0.1) add('info', 'info', 'Gastos pequenos somam bastante', `${pequenos.n} compras abaixo de R$ 30 somam ${fmtBRL(pequenos.soma)} (${pc(pequenos.pct)} dos gastos do mês).`);
    if (reserva.atual == null) add('info', 'shield', 'Defina sua reserva de emergência', `A meta é ${reserva.meses} meses de gastos essenciais: cerca de ${fmtBRL(reserva.alvo)}. Informe quanto você já tem em "Seu perfil financeiro".`);
    else if (reserva.cobertos !== null && reserva.cobertos < 3) add('warn', 'shield', 'Reserva de emergência baixa', `Sua reserva cobre ${nfx(reserva.cobertos)} mês(es) de gastos essenciais. Faltam ${fmtBRL(reserva.falta)} para os ${reserva.meses} meses${reserva.mesesParaAlvo ? `, o que levaria cerca de ${reserva.mesesParaAlvo} meses guardando o seu saldo médio` : ''}.`);
    else if (reserva.cobertos !== null && reserva.cobertos < reserva.meses) add('info', 'shield', 'Reserva a caminho', `Sua reserva cobre ${nfx(reserva.cobertos)} meses. Faltam ${fmtBRL(reserva.falta)} para os ${reserva.meses} meses.`);
    else if (reserva.cobertos !== null) add('ok', 'shield', 'Reserva de emergência completa', `Sua reserva cobre ${nfx(reserva.cobertos)} meses de gastos essenciais.`);
    if (meta) {
      if (meta.viavel === true) add('ok', 'target', `${meta.nome}: dá para chegar no prazo`, `Guardando ${fmtBRL(meta.porMes)} por mês você chega a ${fmtBRL(meta.valor)} em ${meta.prazo} meses. Seu saldo médio é ${fmtBRL(meta.saldoMedio)}.`);
      else if (meta.viavel === false) add('warn', 'target', `${meta.nome}: o prazo está apertado`, `São ${fmtBRL(meta.porMes)} por mês, mas seu saldo médio é ${fmtBRL(meta.saldoMedio)}. Estique o prazo ou reduza gastos.`);
    }
    const ordem = { crit: 0, warn: 1, info: 2, ok: 3 };
    return out.sort((a, b) => ordem[a.nivel] - ordem[b.nivel]);
  }
  const nfx = n => (Math.round(n * 10) / 10).toLocaleString('pt-BR');

  const api = {
    CAT_DESP, CAT_REC, BUCKET, SEMANA, SEMANA_LONGA, MESES,
    parseValor, parseData, categorizar, lerTexto, lerRows, lerXlsx, inflar, rowsDeTexto, marcarDuplicados, chaveLanc, analisar, somaMes, nomeMes, rotuloMes,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Money = api;
})(typeof self !== 'undefined' ? self : this);
