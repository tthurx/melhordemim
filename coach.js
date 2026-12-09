'use strict';
/*
 * Coach: motor de regras (roda no próprio aparelho, sem servidor e sem IA externa).
 * Recebe o perfil e a rotina da pessoa e devolve: diagnóstico (IMC, gasto, metas), divisão de treino,
 * dias/horários que cabem na agenda (trabalho, faculdade, esporte, sono) e a ficha de cada sessão:
 * aquecimento, parte superior, inferior, core e cardio, com séries, repetições, intervalo, equipamento e dicas.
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
  const PREF = { qualquer: 'Tanto faz', manha: 'Manhã', tarde: 'Tarde', noite: 'Noite' };
  const COMPROMISSO = { trabalho: 'Trabalho', estudo: 'Faculdade / estudo', outro: 'Outro compromisso' };

  // foco: grupos que ganham destaque | ombro/salto: o esporte pede cuidado extra | nota: explicação mostrada ao usuário
  const ESPORTES = {
    nenhum: { nome: 'Nenhum', foco: [], dica: '' },
    volei: { nome: 'Vôlei', foco: ['delt_post', 'posterior', 'panturrilha', 'core'], ombro: true, salto: true, dica: 'protege ombros e joelhos e dá mais potência no salto', nota: 'No vôlei o ombro trabalha muito acima da cabeça: priorizei puxadas, remadas e ombro posterior para equilibrar e evitei empurrões pesados por cima da cabeça. Glúteos, posteriores e panturrilha ganham destaque para o salto e a aterrissagem.' },
    basquete: { nome: 'Basquete', foco: ['posterior', 'panturrilha', 'core', 'delt_post'], salto: true, dica: 'dá potência no salto e protege joelhos e tornozelos', nota: 'No basquete há muito salto e mudança de direção: reforcei posteriores, panturrilha e core para proteger joelhos e tornozelos.' },
    futebol: { nome: 'Futebol', foco: ['posterior', 'panturrilha', 'core'], dica: 'protege em sprints e mudanças de direção', nota: 'No futebol os posteriores de coxa são os mais lesionados em sprints: reforcei posteriores, panturrilha e core.' },
    corrida: { nome: 'Corrida', foco: ['posterior', 'panturrilha', 'core'], dica: 'melhora a economia de corrida e protege joelhos e tornozelos', nota: 'Na corrida, glúteos, panturrilha e core melhoram a economia e protegem joelhos e tornozelos.' },
    ciclismo: { nome: 'Ciclismo', foco: ['posterior', 'costas', 'core'], dica: 'alivia a lombar e dá estabilidade na pedalada', nota: 'No ciclismo, glúteos, costas e core aliviam a lombar e dão estabilidade.' },
    natacao: { nome: 'Natação', foco: ['costas', 'delt_post', 'core'], ombro: true, dica: 'sustenta a braçada e a postura na água', nota: 'Na natação o ombro trabalha o tempo todo: reforcei costas, ombro posterior e core e evitei empurrões pesados por cima da cabeça.' },
    lutas: { nome: 'Lutas / artes marciais', foco: ['costas', 'core', 'posterior'], dica: 'ajuda em clinch, estabilidade e potência', nota: 'Nas lutas, puxadas, core e cadeia posterior ajudam em clinch, estabilidade e potência.' },
    raquete: { nome: 'Tênis / Raquete', foco: ['delt_post', 'core', 'posterior'], ombro: true, dica: 'dá estabilidade ao ombro e potência a tronco e pernas', nota: 'Em esportes de raquete o ombro é muito exigido: reforcei ombro posterior, core e pernas.' },
    outro: { nome: 'Outro esporte', foco: ['core', 'posterior'], dica: 'ajuda em quase todo esporte', nota: '' },
  };
  // como dividir os treinos da semana
  const DIVISOES = {
    auto: { nome: 'Automática (o app escolhe)', dica: 'Escolho a divisão pelo seu nível, objetivo e número de dias.' },
    full: { nome: 'Full body', dica: 'Corpo inteiro em todos os treinos.' },
    ab: { nome: 'A/B: superiores e inferiores', dica: 'Alterna um treino de parte superior com um de parte inferior.' },
    abc: { nome: 'A/B/C: costas · peito · pernas', dica: 'A costas e bíceps · B peito, ombro e tríceps · C quadríceps e posterior. Com 4 dias entra um full body.' },
    abcd: { nome: 'A/B/C/D: costas · peito · pernas · ombros', dica: 'A costas e bíceps · B peito e tríceps · C quadríceps e posterior · D ombros e braços.' },
  };
  const GRUPO_NOME = { posterior: 'posteriores de coxa e glúteos', panturrilha: 'panturrilha', core: 'core', costas: 'costas', delt_post: 'ombro posterior' };

  const EQ = { academia: 'a', halteres: 'h', corpo: 'c' };
  const NV = { iniciante: 'i', intermediario: 'm', avancado: 'a' };

  // eq: onde serve (a = academia, h = casa c/ halteres, c = peso do corpo) | lv: níveis (i/m/a, padrão todos)
  // av: cuidados que agrava | so: só entra com esse cuidado | comp: composto | iso: isométrico | eqp: equipamento | dica: execução
  const EX = {
    peito: [
      { n: 'Flexão com apoio elevado (mãos no banco ou sofá)', eq: 'c', lv: 'i', comp: 1, eqp: 'Banco ou sofá firme', dica: 'Corpo em linha reta e cotovelos a ~45° do tronco. Desça até o peito quase tocar o apoio e empurre sem arquear a lombar.' },
      { n: 'Supino reto com barra', eq: 'a', lv: 'ma', av: ['ombro'], comp: 1, eqp: 'Barra e banco reto', dica: 'Escápulas juntas e firmes no banco, pés apoiados. Desça a barra até a linha do mamilo e suba sem tirar o quadril do banco.' },
      { n: 'Supino na máquina', eq: 'a', comp: 1, eqp: 'Máquina de supino', dica: 'Ajuste o banco para a pegada ficar na altura do peito. Empurre sem travar os cotovelos e volte em ~2 s.' },
      { n: 'Supino com halteres', eq: 'ah', av: ['ombro'], comp: 1, eqp: 'Halteres e banco', dica: 'Desça os halteres até a altura do peito com cotovelos a ~45°; suba juntando levemente sem bater um no outro.' },
      { n: 'Flexão de braço', eq: 'ahc', lv: 'ma', comp: 1, eqp: 'Peso do corpo', dica: 'Mãos um pouco mais abertas que os ombros e abdômen firme. Peito quase no chão e volta forte, sem perder o alinhamento.' },
      { n: 'Supino inclinado com halteres', eq: 'ah', av: ['ombro'], comp: 1, eqp: 'Halteres e banco inclinado (30°)', dica: 'Banco a ~30° trabalha a parte superior do peito sem sobrecarregar o ombro. Controle a descida.' },
      { n: 'Crucifixo na máquina (peck deck)', eq: 'a', eqp: 'Máquina peck deck', dica: 'Cotovelos levemente flexionados; junte os braços à frente do peito sem projetar os ombros e volte devagar.' },
    ],
    costas: [
      { n: 'Puxada na frente (polia alta)', eq: 'a', comp: 1, eqp: 'Polia alta com barra', dica: 'Puxe a barra até a altura da clavícula levando os cotovelos para baixo e para trás; peito aberto e sem balançar o tronco.' },
      { n: 'Remada baixa na polia', eq: 'a', comp: 1, eqp: 'Polia baixa com triângulo', dica: 'Tronco ereto; puxe levando os cotovelos para trás e aproxime as escápulas. Segure 1 s e volte controlando.' },
      { n: 'Remada unilateral com halter', eq: 'ah', comp: 1, eqp: 'Halter e banco', dica: 'Apoie mão e joelho no banco, coluna neutra. Puxe o halter em direção ao quadril, sem girar o tronco.' },
      { n: 'Remada curvada com barra', eq: 'a', lv: 'ma', av: ['lombar'], comp: 1, eqp: 'Barra', dica: 'Quadril para trás e tronco inclinado ~45° com coluna neutra. Puxe a barra ao abdômen, sem impulso.' },
      { n: 'Barra fixa (ou barra assistida)', eq: 'a', lv: 'ma', comp: 1, eqp: 'Barra fixa ou máquina assistida', dica: 'Comece pendurado com os ombros longe das orelhas. Suba até o queixo passar da barra e desça por completo, com controle.' },
      { n: 'Remada curvada com halteres', eq: 'ah', av: ['lombar'], comp: 1, eqp: 'Halteres', dica: 'Coluna neutra e joelhos levemente flexionados. Leve os cotovelos para trás aproximando as escápulas.' },
      { n: 'Pullover com halter', eq: 'ah', eqp: 'Halter e banco', dica: 'Braços quase estendidos; desça o halter atrás da cabeça até sentir alongar o dorso e volte pelo mesmo arco, com as costelas fechadas.' },
      { n: 'Remada invertida (sob mesa bem firme)', eq: 'c', comp: 1, eqp: 'Mesa firme ou barra baixa', dica: 'Corpo reto como uma prancha; puxe o peito em direção à borda da mesa. Teste antes se a mesa aguenta o seu peso.' },
      { n: 'Remada com mochila carregada', eq: 'c', comp: 1, eqp: 'Mochila com carga', dica: 'Incline o tronco com a coluna neutra e puxe a mochila até o abdômen, sem balançar.' },
      { n: 'Superman (extensão de costas no chão)', eq: 'c', av: ['lombar'], eqp: 'Peso do corpo', dica: 'Deitado de bruços, eleve braços e pernas juntos sem forçar o pescoço e segure 1–2 s no topo.' },
    ],
    ombros: [
      { n: 'Desenvolvimento na máquina', eq: 'a', av: ['ombro'], comp: 1, eqp: 'Máquina de desenvolvimento', dica: 'Banco na altura em que as alças ficam na linha dos ombros. Empurre sem encolher os ombros e sem arquear a lombar.' },
      { n: 'Desenvolvimento com halteres', eq: 'ah', av: ['ombro'], comp: 1, eqp: 'Halteres e banco com encosto', dica: 'Antebraços na vertical e cotovelos um pouco à frente do tronco. Suba sem bater os halteres e controle a descida.' },
      { n: 'Elevação lateral', eq: 'ah', eqp: 'Halteres', dica: 'Cotovelos levemente flexionados; eleve até a altura dos ombros (não acima), sem balançar o tronco.' },
      { n: 'Pike push-up (flexão em V)', eq: 'c', lv: 'ma', av: ['ombro'], comp: 1, eqp: 'Peso do corpo', dica: 'Quadril alto formando um "V"; desça a cabeça entre as mãos e empurre. A altura dos pés regula a dificuldade.' },
      { n: "Elevação lateral com garrafas d'água", eq: 'c', eqp: 'Garrafas de 1–2 L', dica: 'Mesma técnica da elevação lateral: movimento lento até a altura dos ombros, sem balançar.' },
    ],
    delt_post: [
      { n: 'Crucifixo inverso (halteres ou máquina)', eq: 'ah', eqp: 'Halteres ou máquina peck deck', dica: 'Tronco inclinado, braços abertos até a linha dos ombros e escápulas juntas no topo. Carga leve: o foco é a postura.' },
      { n: 'Face pull na polia', eq: 'a', eqp: 'Polia alta com corda', dica: 'Puxe a corda em direção ao rosto abrindo as mãos e girando os ombros para fora, com os cotovelos altos. Ótimo para a saúde do ombro.' },
      { n: 'Elevação em Y no chão (deitado de bruços)', eq: 'c', eqp: 'Peso do corpo', dica: 'Deitado de bruços, eleve os braços em "Y" com os polegares para cima, sem arquear a lombar. Segure 1 s.' },
    ],
    biceps: [
      { n: 'Rosca direta', eq: 'a', eqp: 'Barra reta ou W', dica: 'Cotovelos junto ao tronco, sem balançar. Suba até contrair o bíceps e desça por completo em ~2 s.' },
      { n: 'Rosca alternada com halteres', eq: 'ah', eqp: 'Halteres', dica: 'Gire o antebraço (palma para cima) ao subir; um braço por vez e sem impulso do tronco.' },
      { n: 'Rosca martelo', eq: 'ah', eqp: 'Halteres', dica: 'Pegada neutra (palmas voltadas uma para a outra) e cotovelos fixos ao lado do corpo.' },
      { n: 'Rosca com mochila ou garrafas', eq: 'c', eqp: 'Mochila ou garrafas com água', dica: 'Cotovelos parados; suba devagar e desça em ~3 s para compensar a carga leve.' },
    ],
    triceps: [
      { n: 'Tríceps na polia (corda)', eq: 'a', eqp: 'Polia alta com corda', dica: 'Cotovelos colados ao corpo; estenda e abra a corda no final, sem inclinar o tronco para a frente.' },
      { n: 'Tríceps testa com halteres', eq: 'ah', eqp: 'Halteres e banco', dica: 'Cotovelos apontando para o teto e fixos; desça os halteres ao lado da testa e estenda sem abrir os cotovelos.' },
      { n: 'Flexão fechada com joelhos no chão', eq: 'c', lv: 'i', eqp: 'Peso do corpo', dica: 'Mãos sob o peito e cotovelos rentes ao corpo; tronco alinhado dos joelhos à cabeça.' },
      { n: 'Flexão fechada (mãos juntas)', eq: 'ahc', lv: 'ma', eqp: 'Peso do corpo', dica: 'Mãos na largura dos ombros ou menos, cotovelos junto às costelas; desça devagar.' },
      { n: 'Tríceps coice com halter', eq: 'ah', eqp: 'Halter', dica: 'Tronco inclinado e cotovelo fixo na altura das costas; estenda o antebraço para trás e aperte por 1 s.' },
      { n: 'Mergulho no banco', eq: 'hc', av: ['ombro'], eqp: 'Banco firme', dica: 'Ombros longe das orelhas e quadril próximo ao banco; desça só até 90° nos cotovelos.' },
    ],
    pernas: [
      { n: 'Agachamento livre com barra', eq: 'a', lv: 'ma', av: ['joelho', 'lombar'], comp: 1, eqp: 'Barra e rack', dica: 'Pés na largura dos ombros, joelhos na direção dos pés e coluna neutra. Desça até as coxas ficarem paralelas ao chão e suba empurrando o chão.' },
      { n: 'Leg press 45°', eq: 'a', av: ['joelho'], comp: 1, eqp: 'Leg press', dica: 'Pés na largura dos ombros e lombar colada no encosto. Desça até ~90° e empurre sem travar totalmente os joelhos.' },
      { n: 'Agachamento goblet (halter junto ao peito)', eq: 'ah', av: ['joelho'], comp: 1, eqp: 'Halter ou kettlebell', dica: 'Segure o halter junto ao peito com o tronco ereto e agache entre os joelhos, com os calcanhares no chão.' },
      { n: 'Agachamento com peso do corpo', eq: 'c', av: ['joelho'], comp: 1, eqp: 'Peso do corpo', dica: 'Braços à frente para equilíbrio; quadril para trás e para baixo, com os joelhos alinhados aos pés.' },
      { n: 'Avanço alternado', eq: 'ahc', av: ['joelho'], comp: 1, eqp: 'Peso do corpo ou halteres', dica: 'Passo largo e tronco ereto; joelho da frente alinhado ao pé e o de trás quase tocando o chão. Empurre pelo calcanhar da frente.' },
      { n: 'Cadeira extensora', eq: 'a', av: ['joelho'], eqp: 'Cadeira extensora', dica: 'Ajuste o encosto para o joelho ficar alinhado ao eixo. Estenda sem "chicotear" e desça devagar.' },
      { n: 'Agachamento búlgaro', eq: 'ahc', lv: 'ma', av: ['joelho'], comp: 1, eqp: 'Banco e halteres (opcional)', dica: 'Pé de trás apoiado no banco; desça na vertical com o tronco levemente inclinado e o joelho da frente estável.' },
      { n: 'Subida no degrau (step-up)', eq: 'ahc', av: ['joelho'], comp: 1, eqp: 'Banco ou degrau firme', dica: 'Apoie o pé inteiro no degrau e suba empurrando com a perna da frente (sem impulso da de trás); desça devagar.' },
      { n: 'Cadeira abdutora', eq: 'a', eqp: 'Máquina abdutora', dica: 'Tronco ereto e movimento controlado: abra as pernas sem balançar e feche devagar.' },
      { n: 'Abdução de quadril deitado de lado', eq: 'ahc', eqp: 'Peso do corpo (mini band opcional)', dica: 'Deitado de lado com o quadril empilhado; eleve a perna de cima sem girar o quadril para trás.' },
      { n: 'Sentar e levantar da cadeira (amplitude confortável)', eq: 'ahc', so: ['joelho'], comp: 1, eqp: 'Cadeira firme', dica: 'Sente e levante com controle, empurrando pelos calcanhares, na amplitude em que não sente dor.' },
    ],
    posterior: [
      { n: 'Elevação pélvica (hip thrust)', eq: 'ahc', comp: 1, eqp: 'Banco e barra ou halter (ou só o peso do corpo)', dica: 'Costas apoiadas no banco e queixo levemente recolhido. Suba o quadril até alinhar tronco e coxas, apertando os glúteos por 1 s.' },
      { n: 'Stiff com halteres', eq: 'ah', av: ['lombar'], comp: 1, eqp: 'Halteres', dica: 'Joelhos levemente flexionados; empurre o quadril para trás com a coluna neutra e deslize os halteres perto das pernas até sentir alongar atrás da coxa.' },
      { n: 'Mesa flexora', eq: 'a', eqp: 'Mesa flexora', dica: 'Quadril colado ao banco; flexione os joelhos sem tirar o quadril e volte devagar.' },
      { n: 'Stiff com barra', eq: 'a', lv: 'ma', av: ['lombar'], comp: 1, eqp: 'Barra', dica: 'Quadril para trás com a barra rente às pernas e coluna neutra; pare quando sentir o alongamento.' },
      { n: 'Ponte de glúteo unilateral', eq: 'ahc', eqp: 'Peso do corpo', dica: 'Uma perna apoiada e a outra estendida; suba o quadril sem girar a pelve e aperte o glúteo no topo.' },
      { n: 'Flexão de joelho deslizando (toalha no chão)', eq: 'c', eqp: 'Toalha ou meia em piso liso', dica: 'Deitado, com os calcanhares sobre a toalha; deslize os pés para longe e traga de volta usando os posteriores.' },
    ],
    panturrilha: [
      { n: 'Elevação de panturrilha em pé', eq: 'ahc', eqp: 'Degrau ou chão (halteres opcional)', dica: 'Suba na ponta dos pés o máximo possível, segure 1 s e desça alongando bem no final.' },
      { n: 'Panturrilha sentado na máquina', eq: 'a', eqp: 'Máquina de panturrilha sentado', dica: 'Deixe o calcanhar descer por completo (alongamento) e faça uma pausa de 1 s no topo.' },
    ],
    core: [
      { n: 'Prancha', eq: 'ahc', iso: 1, eqp: 'Peso do corpo', dica: 'Cotovelos sob os ombros e corpo em linha reta; contraia abdômen e glúteos e não deixe a lombar cair.' },
      { n: 'Dead bug', eq: 'ahc', eqp: 'Peso do corpo', dica: 'Lombar colada ao chão; estenda braço e perna opostos devagar e volte sem perder o contato da lombar.' },
      { n: 'Prancha lateral (cada lado)', eq: 'ahc', iso: 1, eqp: 'Peso do corpo', dica: 'Cotovelo sob o ombro, quadril elevado e alinhado; respire normalmente.' },
      { n: 'Bird dog', eq: 'ahc', eqp: 'Peso do corpo', dica: 'Em quatro apoios, estenda braço e perna opostos mantendo a coluna neutra e sem girar o quadril.' },
      { n: 'Abdominal crunch', eq: 'ahc', eqp: 'Peso do corpo', dica: 'Suba só as escápulas do chão, com o queixo afastado do peito e expirando no esforço; sem puxar o pescoço.' },
      { n: 'Elevação de pernas deitado', eq: 'ahc', av: ['lombar'], eqp: 'Peso do corpo', dica: 'Lombar colada ao chão; desça as pernas só até onde conseguir manter a lombar encostada.' },
      { n: 'Abdominal na polia', eq: 'a', eqp: 'Polia alta com corda', dica: 'De joelhos, flexione o tronco "enrolando" a coluna e aproximando costelas e quadril; não puxe com os braços.' },
    ],
  };

  const FAM = { peito: 'push', ombros: 'push', triceps: 'push', costas: 'pull', biceps: 'pull', delt_post: 'pull', pernas: 'legs', posterior: 'legs', panturrilha: 'legs', core: '*' };
  const AREA = { peito: 'superior', costas: 'superior', ombros: 'superior', delt_post: 'superior', biceps: 'superior', triceps: 'superior', pernas: 'inferior', posterior: 'inferior', panturrilha: 'inferior', core: 'core' };
  const TITULO_AREA = { superior: 'Parte superior', inferior: 'Parte inferior', core: 'Core' };
  const ORDEM_AREA = ['superior', 'inferior', 'core'];
  const TIPOS = {
    full: { nome: 'Corpo inteiro', fam: ['push', 'pull', 'legs'] },
    upper: { nome: 'Superiores', fam: ['push', 'pull'] },
    lower: { nome: 'Inferiores', fam: ['legs'] },
    push: { nome: 'Peito, ombro e tríceps', fam: ['push'] },
    pull: { nome: 'Costas e bíceps', fam: ['pull'] },
    legs: { nome: 'Quadríceps e posterior', fam: ['legs'] },
    chest: { nome: 'Peito e tríceps', fam: ['push'] },
    delts: { nome: 'Ombros e braços', fam: ['push', 'pull'] },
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
  SLOTS.chest = [['peito', 'peito', 'triceps', 'peito', 'triceps', 'core', 'peito', 'triceps']];
  SLOTS.delts = [['ombros', 'delt_post', 'ombros', 'biceps', 'triceps', 'core', 'delt_post', 'ombros']];
  SLOTS.legs = SLOTS.lower;

  // s = séries, r = repetições, d = intervalo (s)
  const PRESC = {
    hipertrofia: { comp: { s: 4, r: '8-10', d: 90 }, acc: { s: 3, r: '10-12', d: 60 } },
    forca: { comp: { s: 5, r: '3-5', d: 150 }, acc: { s: 3, r: '6-8', d: 90 } },
    emagrecimento: { comp: { s: 3, r: '12-15', d: 45 }, acc: { s: 3, r: '12-15', d: 30 } },
    condicionamento: { comp: { s: 3, r: '10-12', d: 60 }, acc: { s: 2, r: '12-15', d: 45 } },
    esporte: { comp: { s: 3, r: '5-6', d: 100 }, acc: { s: 3, r: '8-10', d: 60 } },
  };
  const NOTA_OBJ = {
    hipertrofia: 'Ganho de massa: séries de 8–12 repetições perto da falha (deixe 1–2 de reserva), intervalo de 60–90 s e descida controlada (~2 s).',
    forca: 'Força: poucos exercícios básicos com 3–5 repetições pesadas e intervalos longos (2–3 min). Técnica em primeiro lugar.',
    emagrecimento: 'Emagrecimento: musculação com intervalos curtos para preservar massa magra, mais cardio moderado no fim. O que mais pesa no resultado é a alimentação (déficit calórico).',
    condicionamento: 'Saúde e condicionamento: treino completo e equilibrado, com um pouco de cardio para o coração.',
    esporte: 'Desempenho: força com poucas repetições e boa técnica (subida rápida, descida controlada), core e prevenção de lesões, sem chegar ao esgotamento perto dos dias de jogo.',
  };
  const REP_RESERVA = { iniciante: '3', intermediario: '2', avancado: '1–2' };

  /* ---------- utilitários ---------- */
  const copia = o => JSON.parse(JSON.stringify(o));
  const num = x => parseFloat(String(x).replace(',', '.'));
  const juntar = a => (a.length > 1 ? a.slice(0, -1).join(', ') + ' e ' + a[a.length - 1] : a.join(''));
  const nomesDias = ds => juntar(ds.map(d => DIAS[d]));
  const arred = (x, m) => Math.round(x / m) * m;
  const toMin = s => { const m = /^(\d{1,2}):(\d{2})$/.exec(s || ''); return m ? +m[1] * 60 + +m[2] : 18 * 60; };
  const hh = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
  const fmtDur = m => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ' ' + (m % 60) + ' min' : ''}` : `${m} min`);
  const isoData = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const tempoEx = (s, d) => (s * (45 + d)) / 60 + 1; // minutos: ~45 s de execução + intervalo + troca de aparelho
  const idCurto = () => Math.random().toString(36).slice(2, 8);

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
    return {
      idade: '', sexo: '', altura: '', peso: '',
      objetivo: 'hipertrofia', nivel: 'iniciante', local: 'academia', freq: 3,
      esporte: 'nenhum', espDias: [], espHora: '19:00', espMin: 90,
      cuidados: [],
      acorda: '06:30', dorme: '23:00', desloc: 30, ferias: false, pref: 'qualquer', horaFixa: '', duracao: 60,
      diasTreino: [0, 1, 2, 3, 4, 5, 6], compromissos: [], divisao: 'auto',
    };
  }
  // preenche o que falta e migra formatos antigos (horário manual por dia -> agenda)
  function normalizar(perfil) {
    const orig = perfil || {};
    const p = Object.assign(padrao(), copia(orig));
    if (p.esporte === 'volei_basquete') p.esporte = 'volei';
    if (!ESPORTES[p.esporte]) p.esporte = 'nenhum';
    p.espDias = (p.espDias || []).map(Number);
    p.cuidados = p.cuidados || [];
    p.compromissos = (p.compromissos || []).map(c => ({ id: c.id || idCurto(), tipo: COMPROMISSO[c.tipo] ? c.tipo : 'outro', dias: (c.dias || []).map(Number), ini: c.ini || '08:00', fim: c.fim || '17:00' }));
    if (orig.disp && !orig.diasTreino) {
      const on = Object.keys(orig.disp).filter(d => orig.disp[d] && orig.disp[d].on);
      p.diasTreino = on.map(Number);
      p.duracao = Math.max(60, ...on.map(d => +orig.disp[d].min || 60));
    }
    p.diasTreino = (p.diasTreino || []).map(Number);
    if (!DIVISOES[p.divisao]) p.divisao = 'auto';
    delete p.disp;
    return p;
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

  /* ---------- agenda: janelas livres de cada dia ---------- */
  function ocupados(p, dow, esp, nomeEsp) {
    const desloc = Math.max(0, +p.desloc || 0);
    const out = [];
    for (const c of p.compromissos) {
      if (!c.dias.includes(dow)) continue;
      if (p.ferias && (c.tipo === 'trabalho' || c.tipo === 'estudo')) continue;
      const a = toMin(c.ini);
      let b = toMin(c.fim);
      if (b <= a) b += 1440; // atravessa a meia-noite
      out.push({ a: a - desloc, b: b + desloc, txt: `${COMPROMISSO[c.tipo].split(' ')[0].toLowerCase()} ${c.ini}–${c.fim}` });
    }
    if (esp.has(dow)) {
      const a = toMin(p.espHora);
      out.push({ a: a - 30, b: a + (+p.espMin || 60) + 30, txt: `${nomeEsp} ${p.espHora}` });
    }
    return out;
  }
  function melhorJanela(p, dow, esp, nomeEsp) {
    const acorda = toMin(p.acorda);
    let dorme = toMin(p.dorme);
    if (dorme <= acorda) dorme += 1440;
    const lo = acorda + 30, hi = dorme - 60; // 30 min depois de acordar e 1 h antes de dormir
    const occ = ocupados(p, dow, esp, nomeEsp).sort((x, y) => x.a - y.a);
    const livres = [];
    let cur = lo;
    for (const o of occ) {
      if (o.a > cur) { const b = Math.min(o.a, hi); if (b > cur) livres.push([cur, b]); }
      cur = Math.max(cur, o.b);
      if (cur >= hi) break;
    }
    if (cur < hi) livres.push([cur, hi]);
    const uteis = livres.filter(([a, b]) => b - a >= 40);
    const resumo = occ.map(o => o.txt);
    if (!uteis.length) return { ok: false, ocupado: resumo };
    const dur = p.duracao;
    let fixoFalhou = false;
    if (p.horaFixa) {
      const f = toMin(p.horaFixa);
      const j = uteis.find(([a, b]) => f >= a && f + 40 <= b);
      if (j) return { ok: true, hora: hh(f), min: Math.max(30, Math.min(dur, Math.floor((j[1] - f) / 5) * 5)), janela: j, ocupado: resumo, fixo: true };
      fixoFalhou = true;
    }
    // testa vários horários de início em cada janela (de 15 em 15 min) e fica com o melhor:
    // perto do turno preferido, cabendo o treino inteiro e longe do esporte do dia
    const ancora = { manha: 450, tarde: 930, noite: 1140, qualquer: 1020 }[p.pref] ?? 1020;
    const eIni = esp.has(dow) ? toMin(p.espHora) : null;
    const eFim = eIni === null ? null : eIni + (+p.espMin || 60);
    let melhor = null;
    for (const [a, b] of uteis) {
      for (let s = Math.ceil(a / 15) * 15; s + 30 <= b; s += 15) {
        const d = Math.min(dur, Math.floor((b - s) / 5) * 5);
        let score = Math.min(b - s, dur + 10) / (dur + 10) - (0.8 * Math.abs(s - ancora)) / 720;
        const h = (s / 60) % 24;
        if (p.pref === 'manha' && h >= 5 && h < 12) score += 0.6;
        if (p.pref === 'tarde' && h >= 12 && h < 18) score += 0.6;
        if (p.pref === 'noite' && (h >= 18 || h < 5)) score += 0.6;
        if (h < 6) score -= 0.3;
        if (h >= 21) score -= 0.3;
        if (eIni !== null) {
          const folga = s >= eFim ? s - eFim : eIni >= s + d ? eIni - (s + d) : 0;
          if (folga < 180) score -= (0.6 * (180 - folga)) / 180;
        }
        if (!melhor || score > melhor.score + 1e-9) melhor = { score, s, d, j: [a, b] };
      }
    }
    if (!melhor) return { ok: false, ocupado: resumo };
    return { ok: true, hora: hh(melhor.s), min: melhor.d, janela: melhor.j, ocupado: resumo, fixo: false, fixoFalhou };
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
    if (p.divisao === 'full') return Array(N).fill('full');
    if (p.divisao === 'ab') return Array.from({ length: N }, (_, i) => (N === 1 ? 'full' : ['upper', 'lower'][i % 2]));
    if (p.divisao === 'abcd') { const ciclo = ['pull', 'chest', 'legs', 'delts']; return Array.from({ length: N }, (_, i) => ciclo[i % 4]); }
    if (p.divisao === 'abc') { const ciclo = ['pull', 'push', 'legs']; return N === 4 ? [...ciclo, 'full'] : Array.from({ length: N }, (_, i) => ciclo[i % 3]); }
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
    return min >= 45 ? 5 : 0; // volta à calma
  };
  const ajustaSeries = (s, comp, nivel) => (nivel === 'iniciante' ? (comp ? Math.max(2, s - 1) : Math.min(s, 2)) : s);

  function ajusteDe(x, p, espInfo) {
    if (espInfo.ombro && /Desenvolvimento|Pike/.test(x.n)) return `${espInfo.nome} já exige muito do ombro: use carga moderada e pare 2 repetições antes da falha.`;
    if (espInfo.salto && /Agachamento|Avanço|Leg press|degrau|búlgaro/i.test(x.n)) return 'Controle a descida e mantenha o joelho alinhado ao pé: é a mesma postura da aterrissagem dos saltos.';
    if (p.idade < 18 && /com barra/.test(x.n)) return 'Menor de 18 anos: priorize a técnica, use carga submáxima e treine com supervisão.';
    if (p.nivel === 'iniciante' && /^Flexão de braço/.test(x.n) && p.peso >= 85) return 'Se estiver pesado, use a versão com apoio elevado (mãos no banco) ou com os joelhos no chão.';
    return '';
  }

  function aquecimento(tipo, p, espInfo) {
    const fam = TIPOS[tipo].fam;
    const itens = [{ nome: 'Aquecimento geral', det: '5 min · bike, caminhada rápida ou polichinelos leves até aquecer', equip: 'Bike, esteira ou peso do corpo', dica: 'Comece leve e aumente o ritmo aos poucos: você termina levemente suado e com as articulações soltas.', sc: true }];
    let mob = 0;
    if (fam.includes('push') || fam.includes('pull')) {
      itens.push({ nome: 'Mobilidade de ombros e escápulas', det: `2 × 10 · círculos com os braços e abertura de peito${espInfo.ombro ? ' + rotação externa leve com elástico (2 × 12)' : ''}`, equip: 'Peso do corpo ou elástico', dica: 'Movimentos lentos e amplos, sem dor. Prepara o ombro para empurrar e puxar.', sc: true });
      mob += 3;
    }
    if (fam.includes('legs')) {
      itens.push({ nome: 'Mobilidade de quadril e tornozelo', det: '2 × 10 · agachamento sem carga, avanço com rotação e ponte de glúteo', equip: 'Peso do corpo', dica: 'Desça devagar com os joelhos alinhados aos pés e ative o glúteo antes de carregar peso.', sc: true });
      mob += 3;
    }
    return { itens, min: 5 + mob };
  }

  function montarSessao(tipo, variante, vRot, p, min, foco, espInfo, temEsporteHoje) {
    const pres = PRESC[p.objetivo] || PRESC.hipertrofia;
    const aq = aquecimento(tipo, p, espInfo);
    const cardio = temEsporteHoje ? 0 : cardioMin(p.objetivo, min);
    const orcamento = min - aq.min - cardio;
    const usados = new Set();
    const exs = [];
    let total = 0;
    // o core entra sempre: o tempo dele é reservado antes de escolher o resto
    const nCore = min >= 75 ? 2 : 1;
    for (let k = 0; k < nCore; k++) {
      const x = escolher('core', usados, vRot + k, p);
      if (!x) continue;
      const series = ajustaSeries(pres.acc.s, false, p.nivel);
      exs.push({ x, g: 'core', series, reps: x.iso ? '30-45 s' : pres.acc.r, descanso: pres.acc.d, iso: !!x.iso });
      total += tempoEx(series, pres.acc.d);
    }
    const slots = comFoco(SLOTS[tipo][variante % SLOTS[tipo].length], tipo, foco).filter(g => g !== 'core');
    let principais = 0;
    for (const g of slots) {
      if (principais >= 8 - nCore) break;
      const x = escolher(g, usados, vRot, p);
      if (!x) continue;
      const base = x.comp ? pres.comp : pres.acc;
      const series = ajustaSeries(base.s, !!x.comp, p.nivel);
      const t = tempoEx(series, base.d);
      if (principais >= 3 && total + t > orcamento + 2) break;
      exs.push({ x, g, series, reps: x.iso ? '30-45 s' : base.r, descanso: base.d, iso: !!x.iso });
      total += t;
      principais++;
    }
    let reduziu = false;
    while (total > orcamento + 2) {
      const alvo = exs.filter(i => i.series > 2).sort((a, b) => b.series - a.series)[0];
      if (!alvo) break;
      total -= (45 + alvo.descanso) / 60;
      alvo.series -= 1;
      reduziu = true;
    }
    const toItem = e => ({
      nome: e.x.n, series: e.series, reps: e.reps, intervalo: e.descanso, equip: e.x.eqp, dica: e.x.dica, ajuste: ajusteDe(e.x, p, espInfo), grupo: e.g,
      det: `${e.series} séries × ${e.reps}${e.iso ? '' : ' reps'} · intervalo ${e.descanso} s`,
    });
    const ordenados = exs.slice().sort((a, b) => ORDEM_AREA.indexOf(AREA[a.g]) - ORDEM_AREA.indexOf(AREA[b.g]));
    const secoes = [{ id: 'aquecimento', titulo: 'Aquecimento', icone: 'flame', itens: aq.itens }];
    ORDEM_AREA.forEach(area => {
      const its = ordenados.filter(e => AREA[e.g] === area).map(toItem);
      if (its.length) secoes.push({ id: area, titulo: TITULO_AREA[area], icone: area === 'core' ? 'target' : 'treino', itens: its });
    });
    if (cardio) {
      const academia = p.local === 'academia';
      const leve = p.objetivo !== 'emagrecimento' && p.objetivo !== 'condicionamento';
      secoes.push({
        id: 'cardio', titulo: 'Cardio', icone: 'heart',
        itens: [{
          nome: leve ? 'Volta à calma e alongamento' : 'Cardio moderado',
          det: leve ? `${cardio} min · caminhada ou bike leve, depois alongue o que trabalhou` : `${cardio} min · ritmo em que ainda dá para conversar`,
          equip: academia ? 'Esteira, bike ou elíptico' : 'Caminhada rápida, corrida leve ou pular corda',
          dica: leve ? 'Deixe os batimentos baixarem aos poucos e alongue 20–30 s cada grupo trabalhado.' : 'Mantenha um ritmo constante (cerca de 65–75% da frequência cardíaca máxima), sem transformar em tiro.',
          sc: true,
        }],
      });
    }
    const itens = secoes.flatMap(s => s.itens.map(it => ({ ...it, secao: s.id })));
    return { secoes, itens, durEst: arred(aq.min + total + cardio, 5), reduziu, nEx: exs.length, grupos: exs.map(e => e.g) };
  }

  function dicasGerais(p, espInfo) {
    const d = [`Carga: termine cada série com ${REP_RESERVA[p.nivel] || '2'} repetição(ões) na reserva e sempre com boa técnica.`, 'Respiração: expire no esforço e inspire na volta. Não prenda o ar.'];
    d.push(p.objetivo === 'forca' || p.objetivo === 'esporte' ? 'Cadência: suba de forma rápida e controlada e desça em ~2 s.' : 'Cadência: desça em ~2 s e suba de forma controlada, sem impulso.');
    if (p.nivel === 'iniciante') d.push('Se algum exercício parecer difícil demais, diminua a carga ou a amplitude. Técnica vem antes de peso.');
    if (espInfo.salto || espInfo.ombro) d.push(`Para ${espInfo.nome.toLowerCase()}: aqueça ${espInfo.ombro ? 'ombros' : 'tornozelos e joelhos'} também antes do jogo e priorize o sono.`);
    return d;
  }

  /* ---------- plano completo ---------- */
  function gerarPlano(perfilBruto, hist) {
    const p = normalizar(perfilBruto);
    p.idade = parseInt(p.idade, 10);
    p.altura = num(p.altura);
    p.peso = num(p.peso);
    p.freq = +p.freq || 3;
    p.duracao = [30, 45, 60, 75, 90, 120].includes(+p.duracao) ? +p.duracao : 60;
    if (!(p.idade >= 12 && p.idade <= 90) || !(p.altura >= 120 && p.altura <= 230) || !(p.peso >= 30 && p.peso <= 300)) {
      return { erro: 'Confira os dados: idade entre 12 e 90, altura entre 120 e 230 cm e peso entre 30 e 300 kg.' };
    }

    const evitar = (hist && hist.evitar) || [];
    const espInfo = ESPORTES[p.esporte];
    const nomeEsp = espInfo.nome.toLowerCase();
    const esp = new Set(p.esporte !== 'nenhum' ? p.espDias : []);
    const espMin = +p.espMin || 60;
    const notas = [];

    // 1) janelas livres de cada dia, a partir da agenda
    const jan = {}, avail = [], semJanela = [];
    for (let d = 0; d < 7; d++) {
      jan[d] = melhorJanela(p, d, esp, nomeEsp);
      if (!p.diasTreino.includes(d)) continue;
      if (jan[d].ok) avail.push(d); else semJanela.push(d);
    }
    if (!avail.length) {
      return { erro: p.diasTreino.length ? 'Com esses compromissos não achei nenhum horário livre (considerando deslocamento, sono e esporte). Ajuste os horários, diminua o deslocamento ou ative o modo férias.' : 'Marque pelo menos um dia em que você pode treinar.' };
    }
    if (p.ferias && p.compromissos.some(c => c.tipo !== 'outro')) notas.push('Modo férias: ignorei trabalho e faculdade. Quando voltar à rotina, desligue o modo férias e refaça o plano para ele encaixar os treinos nos horários livres.');
    if (semJanela.length) {
      const detalhe = semJanela.map(d => `${DIAS[d]} (${jan[d].ocupado.join(', ') || 'sem tempo livre'})`);
      notas.push(`Sem horário livre para treinar em ${juntar(detalhe)}: o dia está tomado ou termina perto da hora de dormir.`);
    }
    if (p.horaFixa && avail.some(d => jan[d].fixoFalhou)) notas.push(`O horário fixo ${p.horaFixa} não cabe em todos os dias, então nesses usei o melhor horário livre.`);

    // 2) quantos dias treinar
    let N = Math.min(p.freq, avail.length);
    if (N < p.freq) notas.push(`Você pediu ${p.freq} treinos por semana, mas só ${avail.length} dia(s) têm horário livre. O plano usa ${N}.`);
    const capNivel = { iniciante: 4, intermediario: 5, avancado: 6 }[p.nivel] || 4;
    if (N > capNivel) { N = capNivel; notas.push(`Para o seu nível, limitei a ${capNivel} treinos por semana: dá tempo de recuperar e evita abandonar por cansaço.`); }
    if (esp.size && N + esp.size > 6) {
      const c = Math.max(1, 6 - esp.size);
      if (c < N) { N = c; notas.push(`Com ${nomeEsp} em ${esp.size} dia(s), a musculação ficou em ${N} dia(s) para sobrar pelo menos 1 dia de descanso.`); }
    }
    if (p.esporte !== 'nenhum' && !esp.size) notas.push(`Você não marcou os dias de ${nomeEsp}, então não consegui encaixar o plano em volta dele.`);

    const minutos = {};
    avail.forEach(d => { minutos[d] = jan[d].min; });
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
      const j = jan[dow];
      const s = montarSessao(chaveSlot(tipo), variante, idx, p, j.min, foco, espInfo, esp.has(dow));
      const avisos = [];
      const ini = toMin(j.hora);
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
      if (s.reduziu) avisos.push(`Tempo curto (${j.min} min): reduzi séries para caber.`);
      return {
        dow, tipo, hora: j.hora, disponivel: j.min, janela: `${hh(j.janela[0])}–${hh(j.janela[1])}`, durEst: s.durEst, nEx: s.nEx, grupos: s.grupos,
        titulo: `Treino ${String.fromCharCode(65 + i)} · ${TIPOS[tipo].nome}`, secoes: s.secoes, itens: s.itens, avisos, dicas: dicasGerais(p, espInfo),
      };
    });

    // 3) agenda da semana (o que acontece em cada dia)
    const espDias = [...esp].sort((a, b) => a - b);
    const agenda = [0, 1, 2, 3, 4, 5, 6].map(d => {
      const s = sessoes.find(x => x.dow === d);
      const e = esp.has(d) ? { nome: espInfo.nome, hora: p.espHora, min: espMin } : null;
      let estado, texto;
      if (s) { estado = 'treino'; texto = `Livre das ${hh(jan[d].janela[0])} às ${hh(jan[d].janela[1])}${jan[d].ocupado.length ? ` · fora: ${jan[d].ocupado.join(', ')}` : ''}`; }
      else if (!p.diasTreino.includes(d)) { estado = 'descanso'; texto = 'Dia que você escolheu não treinar'; }
      else if (!jan[d].ok) { estado = 'sem-janela'; texto = `Sem horário livre${jan[d].ocupado.length ? ` · ${jan[d].ocupado.join(', ')}` : ''}`; }
      else { estado = 'livre'; texto = e ? 'Dia do esporte: sem musculação' : 'Livre: descanso e recuperação'; }
      return { dow: d, estado, texto, treino: s ? { hora: s.hora, durEst: s.durEst, titulo: s.titulo } : null, esporte: e };
    });

    // 4) explicações
    const nomesTipos = juntar([...new Set(sessoes.map(s => TIPOS[s.tipo].nome.toLowerCase()))]);
    if (p.divisao !== 'auto') notas.push(`Divisão escolhida por você: ${DIVISOES[p.divisao].nome}.${(p.divisao === 'abc' && N < 3) || (p.divisao === 'abcd' && N < 4) ? ` Com menos de ${p.divisao === 'abc' ? 3 : 4} dias o ciclo fica incompleto: aumente os dias para treinar todos os grupos.` : ''}`);
    notas.push(`Divisão em ${N} dia(s): ${nomesTipos}. Treinos em ${nomesDias(dias)}${N > 1 ? ', espaçados para dar descanso aos mesmos músculos' : ''}.`);
    notas.push(`Os horários saem da sua agenda: desconto ${p.desloc || 0} min de deslocamento em volta de cada compromisso, 30 min depois de acordar e 1 h antes de dormir${esp.size ? ', mais o tempo do esporte' : ''}.`);
    if (esp.size) {
      const sessPernas = sessoes.filter(s => TIPOS[s.tipo].fam.includes('legs') && s.tipo !== 'full');
      const alvo = sessPernas.length ? sessPernas : sessoes.filter(s => s.tipo === 'full');
      if (alvo.length) {
        const semRisco = alvo.every(s => riscoEsporte(s.dow, esp) === 0);
        notas.push(semRisco
          ? `${espInfo.nome} em ${nomesDias(espDias)}: as sessões de pernas ficaram longe dele (nem no dia, nem na véspera, nem no dia seguinte).`
          : `${espInfo.nome} em ${nomesDias(espDias)}: não deu para afastar totalmente os treinos de perna do esporte, então pegue mais leve nos dias de aviso.`);
      }
      if (espInfo.nota) notas.push(espInfo.nota);
      if (espInfo.dica) {
        const presentes = foco.filter(g => sessoes.some(s => s.grupos.includes(g)));
        notas.push(presentes.length
          ? `Para ${nomeEsp}, o plano inclui ${juntar(presentes.map(g => GRUPO_NOME[g]))}: isso ${espInfo.dica}.`
          : `${espInfo.nome} pede reforço de ${juntar(foco.map(g => GRUPO_NOME[g]))}, mas seus treinos são curtos e não sobrou espaço. Se puder, aumente o tempo de algum dia.`);
      }
    }
    notas.push(`Cada treino segue a ordem: aquecimento, parte superior, parte inferior, core e ${p.objetivo === 'emagrecimento' || p.objetivo === 'condicionamento' ? 'cardio' : 'volta à calma'} (de ${Math.min(...sessoes.map(s => s.nEx))} a ${Math.max(...sessoes.map(s => s.nEx))} exercícios, conforme o tempo de cada dia).`);
    notas.push(NOTA_OBJ[p.objetivo] || NOTA_OBJ.hipertrofia);
    if (p.nivel === 'iniciante') notas.push('Iniciante: usei máquinas e movimentos simples, com menos séries. Comece com cargas leves e foque na técnica; é normal sentir dor muscular nas primeiras semanas.');
    if (p.nivel === 'avancado') notas.push('Avançado: considere trocar exercícios a cada 6–8 semanas e fazer uma semana mais leve a cada 4–6 semanas.');
    if (p.cuidados.length) notas.push(`Cuidados (${juntar(p.cuidados.map(c => CUIDADOS[c].toLowerCase()))}): evitei exercícios que costumam sobrecarregar essas regiões. Se sentir dor, pare e procure um profissional.`);
    if (p.idade >= 45) notas.push('Acima de 45 anos: faça uma avaliação médica antes de intensificar e use mais tempo no aquecimento.');
    notas.push('Progressão: quando conseguir o topo das repetições em todas as séries com boa técnica, suba a carga em 2–5%. Registre a carga de cada exercício no botão da balança.');

    const analise = analisar(p, new Set([...dias, ...esp]).size);
    notas.unshift(...analise.notas);
    notas.push('Este plano segue regras gerais de treinamento e não substitui um profissional de educação física ou médico. Pare e procure ajuda se sentir dor forte, tontura ou falta de ar fora do normal.');

    // 5) o que falta saber para melhorar o plano
    const perguntas = [];
    if (!p.sexo) perguntas.push('Qual é o seu sexo? Uso só para estimar o gasto de calorias; sem isso calculo com uma média.');
    if (p.esporte !== 'nenhum' && !esp.size) perguntas.push(`Em quais dias você pratica ${nomeEsp}? Preciso disso para afastar as pernas do esporte.`);
    if (p.objetivo === 'esporte' && p.esporte === 'nenhum') perguntas.push('Qual esporte você quer melhorar? Escolha em "Esporte" para eu priorizar os músculos certos.');
    if ((espInfo.salto || espInfo.ombro) && !p.cuidados.length) perguntas.push(`${espInfo.nome} costuma sobrecarregar ${espInfo.ombro ? 'o ombro' : 'joelhos e tornozelos'}. Sente algum desconforto ou já teve lesão? Se sim, marque em "Cuidados".`);
    if (!p.compromissos.length && !p.ferias) perguntas.push('Você não informou compromissos (trabalho, faculdade). Se tiver, adicione para eu encaixar os horários na sua rotina real.');
    if (p.nivel !== 'iniciante' && p.objetivo === 'forca') perguntas.push('Sabe qual é a sua carga máxima nos básicos (supino, agachamento)? Registre as cargas na primeira semana para eu ajustar a progressão.');

    return {
      versao: 2, criado: isoData(new Date()), analise, notas, perguntas, sessoes, agenda,
      esporte: esp.size ? { tipo: p.esporte, nome: espInfo.nome, dias: espDias, hora: p.espHora, min: espMin } : null,
    };
  }

  /* ---------- ficha em texto (para copiar e compartilhar) ---------- */
  function fichaTexto(plano, perfil) {
    const p = perfil ? normalizar(perfil) : null;
    const L = [];
    L.push(`FICHA DE TREINO${p ? ` · ${OBJ[p.objetivo]}` : ''}`);
    if (p) L.push(`${p.idade} anos · ${p.altura} cm · ${p.peso} kg · IMC ${String(plano.analise.imc).replace('.', ',')} · ${NIVEL[p.nivel].split(' (')[0]} · ${LOCAL[p.local]}${p.esporte !== 'nenhum' ? ` · ${ESPORTES[p.esporte].nome}` : ''}`);
    plano.sessoes.forEach(s => {
      L.push('', `${s.titulo.toUpperCase()} — ${DIAS_LONGOS[s.dow]} ${s.hora} (~${s.durEst} min)`);
      s.secoes.forEach(sec => {
        L.push('', sec.titulo.toUpperCase());
        sec.itens.forEach((it, k) => {
          L.push(`${sec.id === 'aquecimento' || sec.id === 'cardio' ? '•' : (k + 1) + '.'} ${it.nome} — ${it.det}${it.equip ? ` · ${it.equip}` : ''}`);
          if (it.dica) L.push(`   Como fazer: ${it.dica}`);
          if (it.ajuste) L.push(`   Ajuste: ${it.ajuste}`);
        });
      });
      if (s.avisos.length) L.push('', ...s.avisos.map(a => `⚠ ${a}`));
    });
    L.push('', 'ORIENTAÇÕES', ...plano.sessoes[0].dicas.map(d => `• ${d}`));
    return L.join('\n');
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

  /* ---------- reconhecer exercícios de uma planilha (equipamento, como fazer e área do corpo) ---------- */
  const semAcento = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const normEx = s => semAcento(s).replace(/\(.*?\)/g, ' ').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  const PARADAS = new Set(['de', 'da', 'do', 'com', 'na', 'no', 'em', 'e', 'a', 'o', 'para', 'cada', 'lado']);
  const tokensEx = s => semAcento(s).replace(/[^a-z0-9 ]/g, ' ').split(' ').filter(t => t && !PARADAS.has(t));
  let INDICE_EX = null;
  const indiceEx = () => {
    if (!INDICE_EX) {
      INDICE_EX = [];
      Object.entries(EX).forEach(([g, lista]) => lista.forEach(x => INDICE_EX.push({ x, g, nn: normEx(x.n), t: new Set(tokensEx(x.n)) })));
    }
    return INDICE_EX;
  };
  // devolve o exercício do banco que corresponde ao nome (ou só o grupo, quando o nome é genérico como "Supino")
  function reconhecer(nome) {
    const t = tokensEx(nome), nn = normEx(nome);
    if (!t.length) return null;
    const ind = indiceEx();
    const fmt = (e, parcial) => ({ n: e.x.n, g: e.g, area: AREA[e.g], eqp: e.x.eqp, dica: e.x.dica, parcial: !!parcial });
    const exato = ind.find(e => e.nn === nn);
    if (exato) return fmt(exato);
    const cands = ind.filter(e => t.every(k => e.t.has(k)));
    if (!cands.length) return null;
    if (t.length === 1 && cands.length > 1) return cands.every(e => e.g === cands[0].g) ? fmt(cands[0], true) : null;
    const menor = Math.min(...cands.map(e => e.t.size));
    return fmt(cands.find(e => e.t.size === menor));
  }
  function areaDoNome(nome) {
    const s = normEx(nome);
    if (/aquec|mobilidade|alongamento|warm/.test(s)) return 'aquecimento';
    if (/esteira|bike|bicicleta|corrida|caminhada|cardio|eliptico|transport|hiit|pular corda|spinning|natacao|remo ergometro/.test(s)) return 'cardio';
    const rec = reconhecer(nome);
    if (rec) return rec.area;
    if (/prancha|abdominal|abdomen|\bcore\b|crunch|dead bug|bird dog|elevacao de pernas|obliquo/.test(s)) return 'core';
    if (/agacha|leg press|\bleg\b|stiff|panturrilha|gemeos|avanco|afundo|passada|extensora|flexora|gluteo|abdutora|adutora|hip thrust|pelvica|coxa|posterior|quadriceps|levantamento terra|\bterra\b|sumo|\bstep\b/.test(s)) return 'inferior';
    return 'superior';
  }

  /* ---------- escolher os exercícios de cada treino ---------- */
  const GRUPOS_ROTULO = { peito: 'Peito', costas: 'Costas', ombros: 'Ombros', delt_post: 'Ombro posterior', biceps: 'Bíceps', triceps: 'Tríceps', pernas: 'Quadríceps e pernas', posterior: 'Posterior e glúteos', panturrilha: 'Panturrilha', core: 'Core' };
  const ORDEM_GRUPOS = ['peito', 'costas', 'ombros', 'delt_post', 'biceps', 'triceps', 'pernas', 'posterior', 'panturrilha', 'core'];
  const ORDEM_SECOES = ['aquecimento', 'superior', 'inferior', 'core', 'cardio'];
  const TITULO_SECAO = { aquecimento: 'Aquecimento', superior: 'Parte superior', inferior: 'Parte inferior', core: 'Core', cardio: 'Cardio' };
  const ICONE_SECAO = { aquecimento: 'flame', superior: 'treino', inferior: 'treino', core: 'target', cardio: 'heart' };
  function avisoDe(x, p) {
    const r = [];
    if (!x.eq.includes(EQ[p.local] || 'a')) r.push('pede outro equipamento');
    if (!(x.lv || 'ima').includes(NV[p.nivel] || 'i')) r.push('mais avançado');
    const c = (x.av || []).filter(k => p.cuidados.includes(k));
    if (c.length) r.push('pesa no ' + c.join('/'));
    return r.join(' · ');
  }
  // todos os exercícios por grupo, com um aviso quando não combinam com o perfil (a pessoa decide)
  function catalogo(perfil) {
    const p = normalizar(perfil || {});
    return ORDEM_GRUPOS.map(g => ({
      g, rotulo: GRUPOS_ROTULO[g], area: AREA[g],
      itens: EX[g].filter(x => !x.so || x.so.some(c => p.cuidados.includes(c))).map(x => ({ n: x.n, eqp: x.eqp, comp: !!x.comp, aviso: perfil ? avisoDe(x, p) : '' })).sort((a, b) => !!a.aviso - !!b.aviso),
    }));
  }
  // monta um exercício do banco já com séries, repetições e intervalo do objetivo e do nível da pessoa
  function criarItem(nome, perfil) {
    const p = normalizar(perfil || {});
    p.idade = parseInt(p.idade, 10) || 30; p.peso = num(p.peso) || 70;
    let achado = null;
    for (const g of ORDEM_GRUPOS) { const x = EX[g].find(e => e.n === nome); if (x) { achado = { x, g }; break; } }
    if (!achado) return null;
    const { x, g } = achado;
    const base = (PRESC[p.objetivo] || PRESC.hipertrofia)[x.comp ? 'comp' : 'acc'];
    const series = ajustaSeries(base.s, !!x.comp, p.nivel), reps = x.iso ? '30-45 s' : base.r;
    return { nome: x.n, series, reps, intervalo: base.d, equip: x.eqp, dica: x.dica, ajuste: ajusteDe(x, p, ESPORTES[p.esporte]), grupo: g, secao: AREA[g], det: `${series} séries × ${reps}${x.iso ? '' : ' reps'} · intervalo ${base.d} s` };
  }
  function reconstruir(s) {
    s.secoes = s.secoes.filter(sec => sec.itens.length).sort((a, b) => ORDEM_SECOES.indexOf(a.id) - ORDEM_SECOES.indexOf(b.id));
    s.itens = s.secoes.flatMap(sec => sec.itens.map(it => ({ ...it, secao: sec.id })));
    s.grupos = s.itens.map(i => i.grupo).filter(Boolean);
    s.nEx = s.itens.filter(i => !i.sc).length;
    let t = 0;
    for (const i of s.itens) { if (i.sc) { const m = /(\d{1,3})\s*min/.exec(i.det || ''); t += m ? +m[1] : 3; } else t += tempoEx(+i.series || 3, +i.intervalo || 60); }
    s.durEst = Math.max(15, arred(t, 5));
    return s;
  }
  function adicionarItem(s, item) {
    let sec = s.secoes.find(x => x.id === item.secao);
    if (!sec) { sec = { id: item.secao, titulo: TITULO_SECAO[item.secao], icone: ICONE_SECAO[item.secao], itens: [] }; s.secoes.push(sec); }
    sec.itens.push(item);
    return reconstruir(s);
  }
  function removerItem(s, secId, idx) {
    const sec = s.secoes.find(x => x.id === secId);
    if (sec) sec.itens.splice(idx, 1);
    return reconstruir(s);
  }
  function trocarItem(s, secId, idx, item) {
    const sec = s.secoes.find(x => x.id === secId);
    if (sec && item.secao === secId) { sec.itens[idx] = item; return reconstruir(s); }
    removerItem(s, secId, idx);
    return adicionarItem(s, item);
  }

  // exercício composto ou isolado? (usado no cronômetro de descanso); nome desconhecido = nem um nem outro
  function infoExercicio(nome) {
    for (const g of ORDEM_GRUPOS) { const x = EX[g].find(e => e.n === nome); if (x) return { comp: !!x.comp, iso: !!x.iso, grupo: g }; }
    return { comp: false, iso: false, grupo: null };
  }

  const api = { catalogo, infoExercicio, criarItem, adicionarItem, removerItem, trocarItem, reconstruir, GRUPOS_ROTULO, TITULO_SECAO, DIAS, DIAS_LONGOS, OBJ, NIVEL, LOCAL, CUIDADOS, PREF, COMPROMISSO, ESPORTES, TIPOS, DIVISOES, padrao, normalizar, gerarPlano, fichaTexto, aderencia, melhorJanela, hh, toMin, reconhecer, areaDoNome };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Coach = api;
})(typeof self !== 'undefined' ? self : this);
