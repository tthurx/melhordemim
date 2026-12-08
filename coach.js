'use strict';
/*
 * Coach: motor de regras (roda no próprio aparelho, sem servidor e sem IA externa).
 * Recebe o perfil e devolve diagnóstico (IMC, gasto, metas), divisão de treino,
 * dias/horários que encaixam na rotina e os exercícios de cada sessão.
 */
(function (root) {
  const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const DIAS_LONGOS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

  const OBJ = {
    hipertrofia: 'Ganhar massa muscular',
    emagrecimento: 'Emagrecer',
    forca: 'Ganhar força',
    condicionamento: 'Saúde e condicionamento',
    esporte: 'Melhorar no meu esporte',
  };
  const NIVEL = { iniciante: 'Iniciante (< 6 meses)', intermediario: 'Intermediário (6 meses a 2 anos)', avancado: 'Avançado (> 2 anos)' };
  const LOCAL = { academia: 'Academia', halteres: 'Em casa, com halteres', corpo: 'Em casa, só peso do corpo' };
  const CUIDADOS = { joelho: 'Joelho', ombro: 'Ombro', lombar: 'Lombar' };
  const ESPORTES = {
    nenhum: { nome: 'Nenhum', foco: [], dica: '' },
    futebol: { nome: 'Futebol', foco: ['posterior', 'panturrilha', 'core'], dica: 'protege em sprints e mudanças de direção' },
    corrida: { nome: 'Corrida', foco: ['posterior', 'panturrilha', 'core'], dica: 'melhora a economia de corrida e protege joelhos e tornozelos' },
    ciclismo: { nome: 'Ciclismo', foco: ['posterior', 'costas', 'core'], dica: 'alivia a lombar e dá estabilidade na pedalada' },
    natacao: { nome: 'Natação', foco: ['costas', 'delt_post', 'core'], dica: 'sustenta a braçada e a postura na água' },
    lutas: { nome: 'Lutas / artes marciais', foco: ['costas', 'core', 'posterior'], dica: 'ajuda em clinch, estabilidade e potência' },
    volei_basquete: { nome: 'Vôlei / Basquete', foco: ['panturrilha', 'delt_post', 'core'], dica: 'protege em saltos, aterrissagens e ombros' },
    raquete: { nome: 'Tênis / Raquete', foco: ['delt_post', 'core', 'posterior'], dica: 'dá estabilidade ao ombro e potência a tronco e pernas' },
    outro: { nome: 'Outro esporte', foco: ['core', 'posterior'], dica: 'ajuda em quase todo esporte' },
  };
  const GRUPO_NOME = { posterior: 'posteriores de coxa e glúteos', panturrilha: 'panturrilha', core: 'core', costas: 'costas', delt_post: 'ombro posterior' };

  const EQ = { academia: 'a', halteres: 'h', corpo: 'c' };
  const NV = { iniciante: 'i', intermediario: 'm', avancado: 'a' };

  // eq: onde serve (a = academia, h = casa c/ halteres, c = peso do corpo) | lv: níveis (i/m/a, padrão todos)
  // av: cuidados que o exercício agrava | so: só entra se a pessoa tiver esse cuidado | comp: exercício composto | iso: isométrico
  const EX = {
    peito: [
      { n: 'Flexão com apoio elevado (mãos no banco ou sofá)', eq: 'c', lv: 'i', comp: 1 },
      { n: 'Supino reto com barra', eq: 'a', lv: 'ma', av: ['ombro'], comp: 1 },
      { n: 'Supino na máquina', eq: 'a', comp: 1 },
      { n: 'Supino com halteres', eq: 'ah', av: ['ombro'], comp: 1 },
      { n: 'Flexão de braço', eq: 'ahc', lv: 'ma', comp: 1 },
      { n: 'Supino inclinado com halteres', eq: 'ah', av: ['ombro'], comp: 1 },
      { n: 'Crucifixo na máquina (peck deck)', eq: 'a' },
    ],
    costas: [
      { n: 'Puxada na frente (polia alta)', eq: 'a', comp: 1 },
      { n: 'Remada baixa na polia', eq: 'a', comp: 1 },
      { n: 'Remada unilateral com halter', eq: 'ah', comp: 1 },
      { n: 'Remada curvada com barra', eq: 'a', lv: 'ma', av: ['lombar'], comp: 1 },
      { n: 'Barra fixa (ou barra assistida)', eq: 'a', lv: 'ma', comp: 1 },
      { n: 'Remada curvada com halteres', eq: 'ah', av: ['lombar'], comp: 1 },
      { n: 'Pullover com halter', eq: 'ah' },
      { n: 'Remada invertida (sob mesa bem firme)', eq: 'c', comp: 1 },
      { n: 'Remada com mochila carregada', eq: 'c', comp: 1 },
      { n: 'Superman (extensão de costas no chão)', eq: 'c', av: ['lombar'] },
    ],
    ombros: [
      { n: 'Desenvolvimento na máquina', eq: 'a', av: ['ombro'], comp: 1 },
      { n: 'Desenvolvimento com halteres', eq: 'ah', av: ['ombro'], comp: 1 },
      { n: 'Elevação lateral', eq: 'ah' },
      { n: 'Pike push-up (flexão em V)', eq: 'c', lv: 'ma', av: ['ombro'], comp: 1 },
      { n: "Elevação lateral com garrafas d'água", eq: 'c' },
    ],
    delt_post: [
      { n: 'Crucifixo inverso (halteres ou máquina)', eq: 'ah' },
      { n: 'Face pull na polia', eq: 'a' },
      { n: 'Elevação em Y no chão (deitado de bruços)', eq: 'c' },
    ],
    biceps: [
      { n: 'Rosca direta', eq: 'a' },
      { n: 'Rosca alternada com halteres', eq: 'ah' },
      { n: 'Rosca martelo', eq: 'ah' },
      { n: 'Rosca com mochila ou garrafas', eq: 'c' },
    ],
    triceps: [
      { n: 'Tríceps na polia (corda)', eq: 'a' },
      { n: 'Tríceps testa com halteres', eq: 'ah' },
      { n: 'Flexão fechada com joelhos no chão', eq: 'c', lv: 'i' },
      { n: 'Flexão fechada (mãos juntas)', eq: 'ahc', lv: 'ma' },
      { n: 'Tríceps coice com halter', eq: 'ah' },
      { n: 'Mergulho no banco', eq: 'hc', av: ['ombro'] },
    ],
    pernas: [
      { n: 'Agachamento livre com barra', eq: 'a', lv: 'ma', av: ['joelho', 'lombar'], comp: 1 },
      { n: 'Leg press 45°', eq: 'a', av: ['joelho'], comp: 1 },
      { n: 'Agachamento goblet (halter junto ao peito)', eq: 'ah', av: ['joelho'], comp: 1 },
      { n: 'Agachamento com peso do corpo', eq: 'c', av: ['joelho'], comp: 1 },
      { n: 'Avanço alternado', eq: 'ahc', av: ['joelho'], comp: 1 },
      { n: 'Cadeira extensora', eq: 'a', av: ['joelho'] },
      { n: 'Agachamento búlgaro', eq: 'ahc', lv: 'ma', av: ['joelho'], comp: 1 },
      { n: 'Subida no degrau (step-up)', eq: 'ahc', av: ['joelho'], comp: 1 },
      { n: 'Cadeira abdutora', eq: 'a' },
      { n: 'Abdução de quadril deitado de lado', eq: 'ahc' },
      { n: 'Sentar e levantar da cadeira (amplitude confortável)', eq: 'ahc', so: ['joelho'], comp: 1 },
    ],
    posterior: [
      { n: 'Elevação pélvica (hip thrust)', eq: 'ahc', comp: 1 },
      { n: 'Stiff com halteres', eq: 'ah', av: ['lombar'], comp: 1 },
      { n: 'Mesa flexora', eq: 'a' },
      { n: 'Stiff com barra', eq: 'a', lv: 'ma', av: ['lombar'], comp: 1 },
      { n: 'Ponte de glúteo unilateral', eq: 'ahc' },
      { n: 'Flexão de joelho deslizando (toalha no chão)', eq: 'c' },
    ],
    panturrilha: [
      { n: 'Elevação de panturrilha em pé', eq: 'ahc' },
      { n: 'Panturrilha sentado na máquina', eq: 'a' },
    ],
    core: [
      { n: 'Prancha', eq: 'ahc', iso: 1 },
      { n: 'Dead bug', eq: 'ahc' },
      { n: 'Prancha lateral (cada lado)', eq: 'ahc', iso: 1 },
      { n: 'Bird dog', eq: 'ahc' },
      { n: 'Abdominal crunch', eq: 'ahc' },
      { n: 'Elevação de pernas deitado', eq: 'ahc', av: ['lombar'] },
      { n: 'Abdominal na polia', eq: 'a' },
    ],
  };

  const FAM = { peito: 'push', ombros: 'push', triceps: 'push', costas: 'pull', biceps: 'pull', delt_post: 'pull', pernas: 'legs', posterior: 'legs', panturrilha: 'legs', core: '*' };
  const TIPOS = {
    full: { nome: 'Corpo inteiro', fam: ['push', 'pull', 'legs'] },
    upper: { nome: 'Superiores', fam: ['push', 'pull'] },
    lower: { nome: 'Inferiores', fam: ['legs'] },
    push: { nome: 'Empurrar (peito, ombro, tríceps)', fam: ['push'] },
    pull: { nome: 'Puxar (costas, bíceps)', fam: ['pull'] },
    legs: { nome: 'Pernas', fam: ['legs'] },
  };
  // ordem de prioridade dos grupos: se o tempo for curto, corta-se do fim
  const SLOTS = {
    full: [
      ['pernas', 'peito', 'costas', 'posterior', 'ombros', 'core', 'triceps', 'biceps'],
      ['posterior', 'costas', 'peito', 'pernas', 'core', 'ombros', 'biceps', 'triceps'],
      ['pernas', 'costas', 'ombros', 'peito', 'posterior', 'core', 'triceps', 'biceps'],
    ],
    upper: [
      ['peito', 'costas', 'ombros', 'costas', 'triceps', 'biceps', 'peito', 'delt_post'],
      ['costas', 'peito', 'ombros', 'peito', 'biceps', 'triceps', 'costas', 'delt_post'],
    ],
    lower: [
      ['pernas', 'posterior', 'pernas', 'panturrilha', 'core', 'posterior', 'pernas', 'core'],
      ['posterior', 'pernas', 'posterior', 'panturrilha', 'core', 'pernas', 'posterior', 'core'],
    ],
    push: [['peito', 'ombros', 'peito', 'triceps', 'ombros', 'triceps', 'peito', 'core']],
    pull: [['costas', 'costas', 'delt_post', 'biceps', 'costas', 'biceps', 'delt_post', 'core']],
  };
  SLOTS.legs = SLOTS.lower;

  // s = séries, r = repetições, d = descanso (s)
  const PRESC = {
    hipertrofia: { comp: { s: 4, r: '8-10', d: 90 }, acc: { s: 3, r: '10-12', d: 60 } },
    forca: { comp: { s: 5, r: '3-5', d: 150 }, acc: { s: 3, r: '6-8', d: 90 } },
    emagrecimento: { comp: { s: 3, r: '12-15', d: 45 }, acc: { s: 3, r: '12-15', d: 30 } },
    condicionamento: { comp: { s: 3, r: '10-12', d: 60 }, acc: { s: 2, r: '12-15', d: 45 } },
    esporte: { comp: { s: 4, r: '5-6', d: 120 }, acc: { s: 3, r: '8-10', d: 75 } },
  };
  const NOTA_OBJ = {
    hipertrofia: 'Ganho de massa: séries de 8–12 repetições perto da falha (deixe 1–2 de reserva) e descanso de 60–90 s.',
    forca: 'Força: poucos exercícios básicos com 3–5 repetições pesadas e descansos longos (2–3 min). Técnica em primeiro lugar.',
    emagrecimento: 'Emagrecimento: musculação com descansos curtos para preservar massa magra, mais cardio moderado no fim. O que mais pesa no resultado é a alimentação (déficit calórico).',
    condicionamento: 'Saúde e condicionamento: treino completo e equilibrado, com um pouco de cardio para o coração.',
    esporte: 'Desempenho: força em poucas repetições com boa técnica, core e prevenção de lesões, sem chegar ao esgotamento perto dos dias de jogo.',
  };

  /* ---------- utilitários ---------- */
  const num = x => parseFloat(String(x).replace(',', '.'));
  const juntar = a => (a.length > 1 ? a.slice(0, -1).join(', ') + ' e ' + a[a.length - 1] : a.join(''));
  const nomesDias = ds => juntar(ds.map(d => DIAS[d]));
  const arred = (x, m) => Math.round(x / m) * m;
  const toMin = s => { const m = /^(\d{1,2}):(\d{2})$/.exec(s || ''); return m ? +m[1] * 60 + +m[2] : 18 * 60; };
  const fmtDur = m => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ' ' + (m % 60) + ' min' : ''}` : `${m} min`);
  const isoData = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const tempoEx = (s, d) => (s * (45 + d)) / 60 + 1; // minutos: ~45 s de execução + descanso + troca de aparelho

  function combinacoes(arr, k) {
    const out = [];
    (function rec(ini, acc) {
      if (acc.length === k) { out.push(acc); return; }
      for (let i = ini; i < arr.length; i++) rec(i + 1, [...acc, arr[i]]);
    })(0, []);
    return out;
  }
  function permutacoes(n) {
    const out = [];
    (function rec(acc, resto) {
      if (!resto.length) { out.push(acc); return; }
      resto.forEach((x, i) => rec([...acc, x], [...resto.slice(0, i), ...resto.slice(i + 1)]));
    })([], Array.from({ length: n }, (_, i) => i));
    return out;
  }

  function padrao() {
    const disp = {};
    for (let i = 0; i < 7; i++) disp[i] = { on: [1, 3, 5].includes(i), hora: '18:00', min: 60 };
    return { idade: '', sexo: '', altura: '', peso: '', objetivo: 'hipertrofia', nivel: 'iniciante', local: 'academia', freq: 3, esporte: 'nenhum', espDias: [], espHora: '19:00', espMin: 90, cuidados: [], disp };
  }

  /* ---------- diagnóstico ---------- */
  function analisar(p, diasAtivos) {
    const h = p.altura / 100;
    const imc = p.peso / (h * h);
    const imcTxt = imc < 18.5 ? 'abaixo do peso' : imc < 25 ? 'faixa saudável' : imc < 30 ? 'sobrepeso' : 'obesidade';
    const ajusteSexo = p.sexo === 'm' ? 5 : p.sexo === 'f' ? -161 : -78; // Mifflin-St Jeor (sem sexo informado: média)
    const tmb = 10 * p.peso + 6.25 * p.altura - 5 * p.idade + ajusteSexo;
    const fator = diasAtivos <= 0 ? 1.2 : diasAtivos <= 2 ? 1.375 : diasAtivos <= 5 ? 1.55 : 1.725;
    const gasto = tmb * fator;
    let ajuste = { hipertrofia: 1.1, forca: 1.05, emagrecimento: 0.85, condicionamento: 1, esporte: 1.05 }[p.objetivo] || 1;
    const notas = [];
    if (imc >= 30 && ajuste > 1) { ajuste = 1; notas.push('Com IMC a partir de 30, a meta de calorias ficou em manutenção (ganhar músculo enquanto perde gordura) em vez de superávit.'); }
    if (imc < 18.5 && ajuste < 1) { ajuste = 1; notas.push('Seu IMC está abaixo da faixa saudável, então não recomendo déficit de calorias. Considere trocar o objetivo para ganhar massa.'); }
    let meta = gasto * ajuste;
    if (p.objetivo === 'emagrecimento') meta = Math.max(meta, tmb);
    const menor = p.idade < 18;
    if (menor) notas.push('Para menores de 18 anos não calculo meta de calorias: combine alimentação e treino com um profissional.');
    const gKg = { hipertrofia: 1.8, forca: 1.8, emagrecimento: 2, condicionamento: 1.4, esporte: 1.6 }[p.objetivo] || 1.6;
    const ref = Math.min(p.peso, 27 * h * h); // evita proteína exagerada em pesos muito altos
    const rotuloMeta = menor ? 'consulte um profissional' : ajuste > 1 ? `superávit de ${Math.round((ajuste - 1) * 100)}%` : ajuste < 1 ? `déficit de ${Math.round((1 - ajuste) * 100)}%` : 'manutenção';
    return {
      imc: Math.round(imc * 10) / 10, imcTxt,
      tmb: arred(tmb, 10), gasto: arred(gasto, 10),
      meta: menor ? null : arred(meta, 10), rotuloMeta,
      prot: arred(gKg * ref, 5), agua: Math.round(p.peso * 0.35) / 10,
      notas,
    };
  }

  /* ---------- escolha dos dias ---------- */
  function escolherDias(avail, N, esp, minutos, evitar) {
    let melhor = null;
    for (const dias of combinacoes(avail, N)) {
      const set = new Set(dias);
      let pen = 0;
      for (const d of dias) {
        if (set.has((d + 1) % 7)) pen += N <= 4 ? 3 : 1; // dias seguidos
        if (esp.has(d)) pen += 4; // mesmo dia do esporte
        if (esp.has((d + 1) % 7)) pen += 0.7; // véspera do esporte
        if (esp.has((d + 6) % 7)) pen += 0.5; // dia seguinte ao esporte
        if (evitar.includes(d)) pen += 2; // dia em que a pessoa costuma faltar
        pen -= minutos[d] / 90; // prefere dias com mais tempo
      }
      const ideal = 7 / N;
      const gaps = dias.map((d, i) => ((dias[(i + 1) % N] - d + 7) % 7) || 7);
      pen += 0.5 * gaps.reduce((s, g) => s + (g - ideal) ** 2, 0); // espaçamento uniforme
      if (!melhor || pen < melhor.pen - 1e-9) melhor = { dias, pen };
    }
    return melhor.dias;
  }

  function tiposDaSemana(N, p) {
    if (N === 1) return ['full'];
    if (N === 2) return ['full', 'full'];
    if (N === 3) return p.nivel !== 'iniciante' && (p.objetivo === 'hipertrofia' || p.objetivo === 'forca') ? ['upper', 'lower', 'full'] : ['full', 'full', 'full'];
    if (N === 4) return ['upper', 'lower', 'upper', 'lower'];
    if (N === 5) return ['push', 'pull', 'legs', 'upper', 'lower'];
    return ['push', 'pull', 'legs', 'push', 'pull', 'legs'];
  }

  const riscoEsporte = (d, esp) => (esp.has(d) ? 3 : 0) + (esp.has((d + 1) % 7) ? 2 : 0) + (esp.has((d + 6) % 7) ? 1 : 0);

  // decide qual tipo de sessão cai em cada dia: pernas longe do esporte e sem grupos repetidos em dias seguidos
  function atribuir(tipos, dias, esp) {
    const peso = t => (t === 'lower' || t === 'legs' ? 10 : t === 'full' ? 3 : 0);
    const sobrepoe = (a, b) => TIPOS[a].fam.filter(f => TIPOS[b].fam.includes(f)).length;
    let melhor = null;
    for (const perm of permutacoes(tipos.length)) {
      let custo = 0;
      perm.forEach((si, i) => { custo += peso(tipos[si]) * riscoEsporte(dias[i], esp); });
      for (let i = 0; i < dias.length; i++) {
        for (let j = 0; j < dias.length; j++) {
          if (i !== j && (dias[i] + 1) % 7 === dias[j]) custo += 1.5 * sobrepoe(tipos[perm[i]], tipos[perm[j]]);
        }
      }
      for (let i = 0; i < perm.length; i++) for (let j = i + 1; j < perm.length; j++) if (perm[i] > perm[j]) custo += 0.3;
      if (!melhor || custo < melhor.custo - 1e-9) melhor = { perm, custo };
    }
    return melhor.perm;
  }

  /* ---------- montagem das sessões ---------- */
  const permitido = (x, p) =>
    x.eq.includes(EQ[p.local] || 'a') &&
    (x.lv || 'ima').includes(NV[p.nivel] || 'i') &&
    !(x.av || []).some(c => p.cuidados.includes(c)) &&
    (!x.so || x.so.some(c => p.cuidados.includes(c)));

  function escolher(grupo, usados, v, p) {
    const lista = (EX[grupo] || []).filter(x => permitido(x, p) && !usados.has(x.n));
    if (!lista.length) return null;
    const x = lista[v % lista.length];
    usados.add(x.n);
    return x;
  }

  function comFoco(slots, tipo, foco) {
    const fam = TIPOS[tipo].fam;
    const arr = slots.slice();
    foco.filter(g => FAM[g] === '*' || fam.includes(FAM[g])).forEach((g, i) => {
      if (arr.slice(0, 4).includes(g)) return;
      arr.splice(Math.min(3 + i, arr.length), 0, g);
    });
    return arr;
  }

  const cardioMin = (obj, min) => {
    if (obj === 'emagrecimento') return min >= 75 ? 20 : min >= 60 ? 15 : min >= 45 ? 10 : 0;
    if (obj === 'condicionamento') return min >= 60 ? 15 : min >= 45 ? 10 : 0;
    return 0;
  };
  const ajustaSeries = (s, comp, nivel) => (nivel === 'iniciante' ? (comp ? Math.max(2, s - 1) : Math.min(s, 2)) : s);

  function montarSessao(tipo, variante, vRot, p, min, foco) {
    const pres = PRESC[p.objetivo] || PRESC.hipertrofia;
    const AQ = 5;
    const cardio = cardioMin(p.objetivo, min);
    const orcamento = min - AQ - cardio;
    const usados = new Set();
    const slots = comFoco(SLOTS[tipo][variante % SLOTS[tipo].length], tipo, foco);
    const exs = [];
    let total = 0;
    for (const g of slots) {
      if (exs.length >= 8) break;
      const x = escolher(g, usados, vRot, p);
      if (!x) continue;
      const base = x.comp ? pres.comp : pres.acc;
      const series = ajustaSeries(base.s, !!x.comp, p.nivel);
      const t = tempoEx(series, base.d);
      if (exs.length >= 3 && total + t > orcamento + 2) break;
      exs.push({ nome: x.n, g, series, reps: x.iso ? '30-45 s' : base.r, descanso: base.d, iso: !!x.iso });
      total += t;
    }
    let reduziu = false;
    while (total > orcamento + 2) {
      const alvo = exs.filter(i => i.series > 2).sort((a, b) => b.series - a.series)[0];
      if (!alvo) break;
      total -= (45 + alvo.descanso) / 60;
      alvo.series -= 1;
      reduziu = true;
    }
    const itens = [{ nome: 'Aquecimento', det: `${AQ} min · mobilidade e 1–2 séries leves do primeiro exercício`, sc: true }];
    exs.forEach(e => itens.push({ nome: e.nome, series: e.series, reps: e.reps, det: `${e.series} séries × ${e.reps}${e.iso ? '' : ' reps'} · descanso ${e.descanso} s` }));
    if (cardio) {
      itens.push({
        nome: p.local === 'academia' ? 'Cardio moderado (esteira, bike ou elíptico)' : 'Cardio moderado (caminhada rápida, corrida leve ou pular corda)',
        det: `${cardio} min · ritmo em que ainda dá para conversar`, sc: true,
      });
    }
    return { itens, durEst: arred(AQ + total + cardio, 5), reduziu, nEx: exs.length, grupos: exs.map(e => e.g) };
  }

  /* ---------- plano completo ---------- */
  function gerarPlano(perfil, hist) {
    const p = Object.assign({}, perfil);
    p.idade = parseInt(p.idade, 10);
    p.altura = num(p.altura);
    p.peso = num(p.peso);
    p.freq = +p.freq || 3;
    p.cuidados = p.cuidados || [];
    p.esporte = ESPORTES[p.esporte] ? p.esporte : 'nenhum';
    if (!(p.idade >= 12 && p.idade <= 90) || !(p.altura >= 120 && p.altura <= 230) || !(p.peso >= 30 && p.peso <= 300)) {
      return { erro: 'Confira os dados: idade entre 12 e 90, altura entre 120 e 230 cm e peso entre 30 e 300 kg.' };
    }
    const avail = [0, 1, 2, 3, 4, 5, 6].filter(d => p.disp && p.disp[d] && p.disp[d].on);
    if (!avail.length) return { erro: 'Marque pelo menos um dia em que você consegue treinar.' };

    const evitar = (hist && hist.evitar) || [];
    const espInfo = ESPORTES[p.esporte];
    const nomeEsp = espInfo.nome.toLowerCase();
    const esp = new Set(p.esporte !== 'nenhum' ? (p.espDias || []).map(Number) : []);
    const espMin = +p.espMin || 60;
    const notas = [];

    // quantos dias treinar
    let N = Math.min(p.freq, avail.length);
    if (N < p.freq) notas.push(`Você marcou ${avail.length} dia(s) livre(s), então o plano usa ${N} treino(s) por semana.`);
    const capNivel = { iniciante: 4, intermediario: 5, avancado: 6 }[p.nivel] || 4;
    if (N > capNivel) { N = capNivel; notas.push(`Para o seu nível, limitei a ${capNivel} treinos por semana: dá tempo de recuperar e evita abandonar por cansaço.`); }
    if (esp.size && N + esp.size > 6) {
      const c = Math.max(1, 6 - esp.size);
      if (c < N) { N = c; notas.push(`Com ${nomeEsp} em ${esp.size} dia(s), reduzi a musculação para ${N} dia(s) para sobrar pelo menos 1 dia de descanso.`); }
    }
    if (p.esporte !== 'nenhum' && !esp.size) notas.push(`Você não marcou os dias de ${nomeEsp}, então não consegui encaixar o plano em volta dele.`);

    const minutos = {};
    avail.forEach(d => { minutos[d] = +p.disp[d].min || 60; });
    const dias = escolherDias(avail, N, esp, minutos, evitar);
    const evitados = evitar.filter(d => avail.includes(d) && !dias.includes(d));
    if (evitados.length) notas.push(`Dei menos prioridade a ${nomesDias(evitados)}, porque nas últimas semanas você costuma não conseguir treinar ${evitados.length > 1 ? 'nesses dias' : 'nesse dia'}.`);

    const tipos = tiposDaSemana(N, p);
    const perm = atribuir(tipos, dias, esp);
    const chaveSlot = t => (t === 'legs' ? 'lower' : t);
    const foco = espInfo.foco;

    const sessoes = dias.map((dow, i) => {
      const idx = perm[i];
      const tipo = tipos[idx];
      const variante = tipos.slice(0, idx).filter(t => chaveSlot(t) === chaveSlot(tipo)).length;
      const disp = p.disp[dow];
      const min = +disp.min || 60;
      const s = montarSessao(chaveSlot(tipo), variante, idx, p, min, foco);
      const avisos = [];
      const ini = toMin(disp.hora);
      const fim = ini + s.durEst;
      if (esp.has(dow)) {
        const eIni = toMin(p.espHora);
        const eFim = eIni + espMin;
        const folga = ini >= eFim ? ini - eFim : eIni >= fim ? eIni - fim : -1;
        if (folga < 0) avisos.push(`Este treino bate com o horário de ${nomeEsp}. Mude o horário ou o dia.`);
        else if (folga < 180) avisos.push(`Só ${fmtDur(folga)} de intervalo entre o treino e ${nomeEsp}. Segure a intensidade para não chegar cansado ao esporte.`);
      }
      if (TIPOS[tipo].fam.includes('legs')) {
        if (esp.has((dow + 1) % 7)) avisos.push(`Amanhã tem ${nomeEsp}: faça as pernas com carga moderada e pare 2–3 repetições antes da falha.`);
        if (esp.has((dow + 6) % 7)) avisos.push(`Ontem teve ${nomeEsp}: se as pernas estiverem pesadas, tire uma série de cada exercício.`);
      }
      if (ini >= 21 * 60 + 30) avisos.push('Treino bem tarde pode atrapalhar o sono: evite estimulantes e termine com alongamento leve.');
      if (ini < 6 * 60) avisos.push('Treino bem cedo: dedique uns minutos a mais ao aquecimento.');
      if (s.reduziu) avisos.push(`Tempo curto (${min} min): reduzi séries para caber.`);
      const letra = String.fromCharCode(65 + i);
      return {
        dow, tipo, hora: disp.hora || '18:00', disponivel: min, durEst: s.durEst, nEx: s.nEx, grupos: s.grupos,
        titulo: `Treino ${letra} · ${TIPOS[tipo].nome}`, itens: s.itens, avisos,
      };
    });

    // explicações ("por que montei assim")
    const nomesTipos = juntar([...new Set(sessoes.map(s => TIPOS[s.tipo].nome.toLowerCase()))]);
    notas.push(`Divisão em ${N} dia(s): ${nomesTipos}. Treinos em ${nomesDias(dias)}${N > 1 ? ', espaçados para dar descanso aos mesmos músculos' : ''}.`);
    if (esp.size) {
      const sessPernas = sessoes.filter(s => TIPOS[s.tipo].fam.includes('legs') && s.tipo !== 'full');
      const incl = sessoes.filter(s => s.tipo === 'full');
      const alvo = sessPernas.length ? sessPernas : incl;
      if (alvo.length) {
        const semRisco = alvo.every(s => riscoEsporte(s.dow, esp) === 0);
        notas.push(semRisco
          ? `${espInfo.nome} em ${nomesDias([...esp].sort((a, b) => a - b))}: as sessões de pernas ficaram longe dele (nem no dia, nem na véspera, nem no dia seguinte).`
          : `${espInfo.nome} em ${nomesDias([...esp].sort((a, b) => a - b))}: não deu para afastar totalmente as pernas do esporte, então pegue mais leve nos dias de aviso.`);
      }
      if (espInfo.dica) {
        const presentes = foco.filter(g => sessoes.some(s => s.grupos.includes(g)));
        notas.push(presentes.length
          ? `Para ${nomeEsp}, o plano inclui ${juntar(presentes.map(g => GRUPO_NOME[g]))}: isso ${espInfo.dica}.`
          : `${espInfo.nome} pede reforço de ${juntar(foco.map(g => GRUPO_NOME[g]))}, mas seus treinos são curtos e não sobrou espaço. Se puder, aumente o tempo de algum dia.`);
      }
    }
    const curtas = sessoes.filter(s => s.disponivel <= 45).length;
    notas.push(`Ajustei o número de exercícios ao tempo de cada dia (de ${Math.min(...sessoes.map(s => s.nEx))} a ${Math.max(...sessoes.map(s => s.nEx))} por treino, mais aquecimento${p.objetivo === 'emagrecimento' || p.objetivo === 'condicionamento' ? ' e cardio' : ''}).${curtas ? ' Nos dias de pouco tempo, priorizei os exercícios que mais rendem.' : ''}`);
    notas.push(NOTA_OBJ[p.objetivo] || NOTA_OBJ.hipertrofia);
    if (p.nivel === 'iniciante') notas.push('Iniciante: usei máquinas e movimentos simples, com menos séries. Comece com cargas leves e foque na técnica; é normal sentir dor muscular nas primeiras semanas.');
    if (p.nivel === 'avancado') notas.push('Avançado: considere trocar exercícios a cada 6–8 semanas e fazer uma semana mais leve a cada 4–6 semanas.');
    if (p.cuidados.length) notas.push(`Cuidados (${juntar(p.cuidados.map(c => CUIDADOS[c].toLowerCase()))}): evitei exercícios que costumam sobrecarregar essas regiões. Se sentir dor, pare e procure um profissional.`);
    if (p.idade >= 45) notas.push('Acima de 45 anos: faça uma avaliação médica antes de intensificar e use mais tempo no aquecimento.');
    notas.push('Progressão: quando conseguir o topo das repetições em todas as séries com boa técnica, suba a carga em 2–5%. Registre a carga de cada exercício (botão ⚖️).');

    const analise = analisar(p, new Set([...dias, ...esp]).size);
    notas.unshift(...analise.notas);
    notas.push('Este plano segue regras gerais de treinamento e não substitui um profissional de educação física ou médico. Pare e procure ajuda se sentir dor forte, tontura ou falta de ar fora do normal.');

    return {
      versao: 1,
      criado: isoData(new Date()),
      analise,
      notas,
      sessoes,
      esporte: esp.size ? { tipo: p.esporte, nome: espInfo.nome, dias: [...esp].sort((a, b) => a - b), hora: p.espHora, min: espMin } : null,
    };
  }

  /* ---------- acompanhamento: aprende com o que a pessoa realmente fez ---------- */
  function aderencia(treino, hoje) {
    if (!treino || !treino.desde) return null;
    let plan = 0, ok = 0;
    const falhas = Array(7).fill(0), planejados = Array(7).fill(0);
    for (let i = 1; i <= 14; i++) {
      const d = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - i);
      const key = isoData(d);
      if (key < treino.desde) continue;
      const lista = treino.dias[d.getDay()] || [];
      if (!lista.length) continue;
      plan++; planejados[d.getDay()]++;
      const feitos = (treino.feitos[key] || []).filter(id => lista.some(x => x.id === id)).length;
      if (feitos / lista.length >= 0.6) ok++; else falhas[d.getDay()]++;
    }
    if (plan < 2) return null;
    const pct = Math.round((ok / plan) * 100);
    const fracos = [0, 1, 2, 3, 4, 5, 6].filter(d => planejados[d] >= 2 && falhas[d] === planejados[d]);
    let dica;
    if (pct < 50) dica = 'Parece puxado manter esse ritmo. Que tal reduzir um dia ou a duração e refazer o plano?';
    else if (pct < 80) dica = 'Bom ritmo. Tente proteger os horários que mais falham.';
    else dica = 'Constância excelente! Se as últimas séries estão fáceis, aumente a carga em 2–5%.';
    if (fracos.length) dica += ` Você não concluiu nenhum treino de ${juntar(fracos.map(d => DIAS_LONGOS[d]))}: talvez o horário não encaixe. Ao refazer o plano, eu dou menos prioridade a esses dias.`;
    return { plan, ok, pct, fracos, dica };
  }

  const api = { DIAS, DIAS_LONGOS, OBJ, NIVEL, LOCAL, CUIDADOS, ESPORTES, TIPOS, padrao, gerarPlano, aderencia };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Coach = api;
})(typeof self !== 'undefined' ? self : this);
