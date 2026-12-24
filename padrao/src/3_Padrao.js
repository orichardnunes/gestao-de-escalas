/**
 * GESTÃO DE ESCALAS (padrão por catálogo) — conteúdo inicial das abas de configuração (21º GAC).
 * Só é usado para criar as abas na primeira vez. Depois disso, quem manda são as abas da planilha.
 */
var PADRAO_ = {
  Geral: [
    ['CHAVE', 'VALOR', 'PARA QUE SERVE'],
    ['TÍTULO', '21º GAC - ESCALAS DE SERVIÇO', 'Título das abas mensais'],
    ['TÍTULO DA PRÉVIA', 'PRÉVIA DA ESCALA DE SERVIÇO DO GRUPO', 'Título da prévia'],
    ['PARADA PRETA', 'PARADA DIÁRIA: 8h', 'Cabeçalho da prévia, dia preto'],
    ['PARADA VERMELHA', 'PARADA DIÁRIA: 6h30', 'Cabeçalho da prévia, dia vermelho'],
    ['FOLGA MÍNIMA (H)', 48, 'Usado ao sugerir escala: 48 = nem na véspera nem no dia seguinte']
  ],
  Escalas: [
    ['CÓDIGO', 'NOME', 'ATIVA', 'VAGAS PRETA', 'VAGAS VERMELHA', 'DIAS', 'FOLGA CONTA', 'DIAS SEGUIDOS', 'APELIDOS'],
    ['OF_DIA', 'OFICIAL DE DIA', 'SIM', 1, 1, 'TODOS', 'TODOS', '', 'OF DIA'],
    ['OF_DIA_QG', 'OFICIAL DE DIA QG AD/1', 'SIM', 1, 1, 'MARCADOS', 'DIAS DE SERVIÇO', '', 'OF DIA QG'],
    ['ADJ', 'ADJUNTO AO OFICIAL DE DIA', 'SIM', 1, 1, 'TODOS', 'TODOS', '', 'ADJ OF DIA'],
    ['CMT_GD_QG', 'CMT GD QG AD/1', 'SIM', 1, 1, 'MARCADOS', 'DIAS DE SERVIÇO', '', 'CMT GD QG'],
    ['CMT_GD', 'CMT GD', 'SIM', 1, 1, 'TODOS', 'TODOS', '', ''],
    ['CB_GD_QG', 'CB GD QG AD/1', 'SIM', 1, 1, 'MARCADOS', 'TODOS', '', 'CB GD QG'],
    ['CH_PI', 'CH PI', 'SIM', 1, 1, 'TODOS', 'TODOS', '', ''],
    ['CB_GD', 'CB GD', 'SIM', 1, 1, 'TODOS', 'TODOS', '', ''],
    ['POMN', 'POMN (PRETA) / CT ESTRADA (VERMELHA)', 'SIM', 2, 2, 'TODOS', 'TODOS', '', 'POMN;CT ESTRADA;CT ACES ESTR'],
    ['CB_DIA', 'CB DIA', 'SIM', 3, 3, 'TODOS', 'TODOS', '', ''],
    ['SD_GD_QG', 'SD GD QG AD/1', 'SIM', 3, 3, 'MARCADOS', 'TODOS', '', 'SD GD QG;SENTINELA QG'],
    ['SD_GD_QG_DES', 'SD GD QG AD/1 DESARMADO', 'NÃO', 3, 3, 'MARCADOS', 'TODOS', '', ''],
    ['AUX_PI', 'AUX PI', 'SIM', 3, 3, 'TODOS', 'CORRIDA', '', ''],
    ['PNR', 'PERMANÊNCIA PNR BRB', 'SIM', 1, 1, 'TODOS', 'CORRIDA', '', 'PERMANENCIA PNR'],
    ['SUP_IMBUHY', 'SUPERVISOR DE PRAIA IMBUHY', 'SIM', 1, 1, 'MARCADOS', 'DIAS DE SERVIÇO', '', 'SUPERVISOR DE PRAIA AO IMBUHY'],
    ['SUP_FBRB', 'SUPERVISOR DE PRAIA FBRB', 'SIM', 0, 1, 'VERMELHA', 'DIAS DE SERVIÇO', 'SAB-DOM', ''],
    ['TURISMO', 'CONDUTOR DE TURISMO', 'SIM', 2, 2, 'TER,QUA,QUI,SEX,SAB,DOM', 'DIAS DE SERVIÇO', 'TER-QUA,QUI-SEX,SAB-DOM', ''],
    ['SGT_DIA', 'SGT DIA', 'SIM', 2, 2, 'TODOS', 'TODOS', '', 'SGT DIA'],
    ['MANOBREIRO', 'MANOBREIRO', 'SIM', 1, 1, 'TODOS', 'TODOS', '', ''],
    ['MOT_DIA', 'MOTORISTA DE DIA', 'SIM', 1, 1, 'TODOS', 'TODOS', '', 'MOT DIA'],
    ['MOT_POMN', 'MOTORISTA À POMN', 'SIM', 1, 1, 'MARCADOS', 'TODOS', '', 'MOT POMN;MOT AMBU'],
    ['ATEND', 'ATENDIMENTO RP', 'SIM', 1, 2, 'TODOS', 'TODOS', 'SAB-DOM', 'ATENDIMENTO'],
    ['AUX_ATEND', 'AUXILIAR DE ATENDIMENTO', 'SIM', 0, 1, 'FDS', 'DIAS DE SERVIÇO', 'SAB-DOM', 'AUX ATENDIMENTO']
  ],
  'Ligações': [
    ['ORIGEM', 'DESTINO', 'PUXA SERVIÇO', 'PUXA AFASTAMENTO', 'O QUE ACONTECE NO DESTINO'],
    ['CMT_GD', 'CMT_GD_QG', 'SIM', 'SIM', 'Verde quando está de serviço na origem; copia férias, dispensa etc.'],
    ['SGT_DIA', 'CMT_GD_QG', 'SIM', 'SIM', ''],
    ['SUP_IMBUHY', 'CMT_GD_QG', 'SIM', 'NÃO', ''],
    ['CMT_GD_QG', 'SUP_IMBUHY', 'SIM', 'SIM', ''],
    ['CMT_GD', 'SUP_IMBUHY', 'SIM', 'SIM', ''],
    ['SGT_DIA', 'SUP_IMBUHY', 'SIM', 'SIM', ''],
    ['CMT_GD_QG', 'CMT_GD', 'SIM', 'NÃO', ''],
    ['SUP_IMBUHY', 'CMT_GD', 'SIM', 'NÃO', ''],
    ['CMT_GD_QG', 'SGT_DIA', 'SIM', 'NÃO', ''],
    ['CMT_GD', 'SGT_DIA', 'SIM', 'NÃO', ''],
    ['SUP_IMBUHY', 'SGT_DIA', 'SIM', 'NÃO', '']
  ],
  Cores: [ /* nome, tipo, amostra, puxar | fundo, fonte */
    ['NOME', 'TIPO', 'AMOSTRA', 'PUXAR', 'SIGNIFICADO'],
    ['SERVIÇO', 'SERVICO', '0', 'NÃO', 'De serviço nesta escala', '#ffff00', '#000000'],
    ['POMN 12H', 'SERVICO', '0', 'NÃO', 'De serviço, turno de 12h', '#a4c2f4', '#000000'],
    ['POMN 24H', 'SERVICO', '0', 'NÃO', 'De serviço, turno de 24h', '#1c4587', '#ffffff'],
    ['OUTRA ESCALA', 'OUTRA', '0', 'NÃO', 'De serviço em outra escala. Com anotação, preenche a vaga lá (Ref)', '#00ff00', '#000000'],
    ['DOIS SERVIÇOS', 'CONFLITO', '0', 'NÃO', 'Escalado em duas escalas no mesmo dia', '#ff0000', '#000000'],
    ['FÉRIAS', 'AFAST', '5', 'SIM', '', '#93c47d', '#000000'],
    ['MISSÃO', 'AFAST', '5', 'SIM', '', '#274e13', '#00ff00'],
    ['LICENÇA / DISPENSA / CURSO', 'AFAST', '5', 'SIM', '', '#1155cc', '#00ffff'],
    ['BAIXADO', 'AFAST', '5', 'SIM', '', '#9900ff', '#ffffff'],
    ['APRESENTAÇÃO', 'AFAST', 'A', 'SIM', '', '#999999', '#000000'],
    ['CONCURSO', 'AFAST', '5', 'NÃO', '', '#ff00ff', '#000000'],
    ['EXAME DE PAGAMENTO', 'AFAST', '5', 'NÃO', '', '#ff9900', '#783f04'],
    ['FORA DA ESCALA', 'FORA', '5', 'NÃO', 'Nunca é copiado para outra escala', '#000000', '#ffffff'],
    ['DIA PRETO', 'NEUTRA', '5', 'NÃO', 'Folga em dia preto', '#ffffff', '#000000'],
    ['DIA VERMELHO', 'NEUTRA', '5', 'NÃO', 'Folga em dia vermelho', '#f4cccc', '#000000'],
    ['SEM SERVIÇO PRETO', 'NEUTRA', '', 'NÃO', 'Dia sem serviço nesta escala (VAGAS = 0)', '#c9daf8', '#000000'],
    ['SEM SERVIÇO VERMELHO', 'NEUTRA', '', 'NÃO', 'Dia sem serviço nesta escala (VAGAS = 0)', '#ea9999', '#000000']
  ],
  Feriados: [['DATA', 'NOME', 'COR'], ['2026-12-25', 'Natal', 'VERMELHA'], ['2027-01-01', 'Confraternização Universal', 'VERMELHA'], ['2027-04-21', 'Tiradentes', 'VERMELHA'], ['2027-05-01', 'Dia do Trabalho', 'VERMELHA'], ['2027-09-07', 'Independência', 'VERMELHA'], ['2027-10-12', 'N. Sra. Aparecida', 'VERMELHA'], ['2027-11-02', 'Finados', 'VERMELHA'], ['2027-11-15', 'Proclamação da República', 'VERMELHA'], ['2027-11-20', 'Consciência Negra', 'VERMELHA'], ['2027-12-25', 'Natal', 'VERMELHA']],
  Trocas: [['DATA', 'ESCALA', 'ESTAVA', 'ASSUME', 'MARCA']],
  Ajustes: [['DATA', 'ORDEM', 'TEXTO']],
  Fontes: [
    ['ESCALA', 'PLANILHA (ID)', 'ABA', 'TÍTULO DO QUADRO', 'COL SU', 'COL GRAD', 'COL NOME', 'COR DE SERVIÇO']
  ].concat([['ADJ', 'ADJUNTO AO OFICIAL DE DIA'], ['CMT_GD_QG', 'CMT GD QG AD/1'], ['CMT_GD', 'CMT GD'], ['CB_GD_QG', 'CB GD QG AD/1'], ['CH_PI', 'CH PI'], ['CB_GD', 'CB GD'], ['POMN', 'POMN (esc preta) Ct Estrada (esc verm)'], ['CB_DIA', 'CB DIA'], ['SD_GD_QG', 'SD GD QG AD/1'], ['SD_GD_QG_DES', 'SD GD QG AD/1 DESARMADO'], ['AUX_PI', 'AUX PI'], ['PNR', 'PERMANÊNCIA PNR BRB']].map(function (x) { return [x[0], '@ESCALA', '{Mmm} Grad', x[1], '', '', '', '']; }),
    [['SUP_IMBUHY', 'SUPERVISOR DE PRAIA IMBHUY'], ['SUP_FBRB', 'SUPERVISOR DE PRAIA FBRB'], ['TURISMO', 'CONDUTOR DE TURISMO']].map(function (x) { return [x[0], '@ESCALA', '{Mmm} Cndt e Praia', x[1], '', '', '', '']; }),
    [['SGT_DIA', '@SGT', '{MES} {AA}', '', 'A', '', 'B', ''], ['ATEND', '@ATEND', '{MES} {AAAA}', 'ATENDIMENTO RP / ABORDAGEM AOS FINAIS DE SEMANA', '', 'B', 'C', ''], ['AUX_ATEND', '@ATEND', '{MES} {AAAA}', 'Missão Atendimento/Abordagem', '', 'B', 'C', ''], ['MOT_DIA', '@MOT', '{MES} {AAAA}', 'MOT DE DIA', '', 'C', 'D', '#ff9900'], ['MOT_POMN', '@MOT', '{MES} {AAAA}', 'MOT POMN', '', 'C', 'D', '#ff9900']]),
  'Prévia (linhas)': [['ORDEM', 'TIPO', 'GRUPO', 'RÓTULO', 'ESCALA', 'POSIÇÃO', 'MARCA', 'DIAS', 'SÓ SE HOUVER', 'TEXTO SEM MILITAR']]
};
(function () {
  function T(t, c, dias) { L.push(['TITULO', '', t, '', '', '', dias || 'TODOS', '', c || '']); }
  function E(g, r, esc, pos, o) { o = o || {}; L.push(['ESCALA', g, r, esc, pos || 1, o.marca || '', o.dias || 'TODOS', o.sose || '', o.t || '']); }
  function F(g, r, t, o) { o = o || {}; L.push(['TEXTO', g, r, '', '', '', o.dias || 'TODOS', o.sose || '', t]); }
  var L = [], P = 'PARADA DIÁRIA: ';
  T('SV EXTERNOS');
  F('', 'OF SP DIA GU', ''); F('', 'MOT SP DIA', ''); F('', 'OF DIA POMN', '');
  E('', 'SUPERVISOR DE PRAIA AO IMBUHY', 'SUP_IMBUHY'); E('', 'PERMANÊNCIA PNR BRB', 'PNR');
  T('SV UNIDADE');
  E('', 'OF DIA', 'OF_DIA'); E('', 'ADJ OF DIA', 'ADJ'); E('', 'MOT DIA', 'MOT_DIA'); E('', 'MANOBREIRO', 'MANOBREIRO');
  E('GUARDA', 'CMT GD', 'CMT_GD'); E('GUARDA', 'CH PI', 'CH_PI'); E('GUARDA', 'CB GD', 'CB_GD');
  E('GUARDA', 'AUX PI', 'AUX_PI', 1); E('GUARDA', 'AUX PI', 'AUX_PI', 2); E('GUARDA', 'AUX PI', 'AUX_PI', 3, { t: '1 Sd EV' });
  F('GUARDA', 'SENTINELA', 'BIA C - 12 Sd EV'); F('GUARDA', 'SENTINELA', '1ª BO - 4 Sd EV'); F('GUARDA', 'SENTINELA', 'DMSF - 2 Sd EV');
  E('RP', 'ATENDIMENTO', 'ATEND', 1); E('RP', 'ATENDIMENTO', 'ATEND', 2); E('RP', 'AUX ATENDIMENTO', 'AUX_ATEND');
  E('TURISMO', 'CONDUTOR DE TURISMO MILITAR', 'TURISMO', 1); E('TURISMO', 'CONDUTOR DE TURISMO MILITAR', 'TURISMO', 2);
  F('TURISMO', 'CONTROLE DE ACESSO A ESTRADA DO PICO', 'BIA C - 1 Sd EV', { dias: 'FDS' }); F('TURISMO', 'CONTROLE DE ACESSO A ESTRADA DO PICO', '1ª BO - 1 Sd EV', { dias: 'FDS' });
  E('PRAIA', 'SUPERVISOR', 'SUP_FBRB'); F('PRAIA', 'FISCAL DE PRAIA', 'BIA C - 2 Sd EV', { dias: 'FDS' }); F('PRAIA', 'FISCAL DE ESTACIONAMENTO', '1ª BO - 2 Sd EV', { dias: 'FDS' });
  T('SV SUBUNIDADES');
  E('1ª BO / 2ª BO', 'SGT DIA 1ª/2ª BO', 'SGT_DIA', 1); E('1ª BO / 2ª BO', 'CB DIA 2ª BO', 'CB_DIA', 1); F('1ª BO / 2ª BO', 'PLANTÃO RES MAT GP', '1ª BO - 3 Sd EV'); E('1ª BO / 2ª BO', 'CB DIA 1ª BO', 'CB_DIA', 2); F('1ª BO / 2ª BO', 'PLANTÃO ALJT 1ª BO', '1ª BO - 3 Sd EV');
  E('BIA C / DMSF', 'SGT DIA BIA C/DMSF', 'SGT_DIA', 2); E('BIA C / DMSF', 'CB DIA BIA C/DMSF', 'CB_DIA', 'U'); F('BIA C / DMSF', 'PLANTÃO ALJT BIA C', 'BIA C - 3 Sd EV');
  T('QG AD/1', P + '7h30');
  E('', 'OF DIA', 'OF_DIA_QG'); E('GUARDA QG', 'CMT GD', 'CMT_GD_QG'); E('GUARDA QG', 'CB GD', 'CB_GD_QG');
  E('GUARDA QG', 'SENTINELA (ARMADO CAL 12)', 'SD_GD_QG', 1); E('GUARDA QG', 'SENTINELA (ARMADO CAL 12)', 'SD_GD_QG', 2); E('GUARDA QG', 'SENTINELA (ARMADO CAL 12)', 'SD_GD_QG', 3);
  [['BIA C - 1 Sd EV'], ['1ª BO - 2 Sd EV'], ['1ª BO - 2 Sd EV'], ['DMSF - 3 Sd EV'], ['DMSF - 3 Sd EV'], ['DMSF - 3 Sd EV']].forEach(function (x, i) { if (i < 3) E('GUARDA QG', x[0], 'SD_GD_QG_DES', i + 1, { sose: 'SD_GD_QG', t: 'SD EV' }); else F('GUARDA QG', x[0], 'SD EV', { sose: 'SD_GD_QG' }); });
  T('POMN', P + '7h00', 'PRETA');
  E('', 'MOT AMBU GU', 'MOT_POMN', 1, { dias: 'PRETA' });
  [['PORTÃO SECUNDÁRIO 12h', 'POMN 12H', 'BIA C - 1 Sd EV'], ['PORTÃO SECUNDÁRIO 12h', 'POMN 12H', '1ª BO - 1 Sd EV'], ['PORTÃO PRIMÁRIO 24h', 'POMN 24H', ''], ['PORTÃO PRIMÁRIO 24h', 'POMN 24H', ''], ['PORTÃO PRIMÁRIO 24h', 'POMN 24H', '1ª BO - 1 Sd EV']].forEach(function (x, i) { E('GUARDA POMN', x[0], 'POMN', i + 1, { marca: x[1], dias: 'PRETA', t: x[2] }); });
  L.forEach(function (x, i) { PADRAO_['Prévia (linhas)'].push([(i + 1) * 10].concat(x)); });
})();
